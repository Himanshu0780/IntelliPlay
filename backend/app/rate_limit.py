"""A small in-memory sliding-window rate limiter for the endpoints an attacker would hammer:
login (password guessing), registration (account spam) and change-password.

Honest limits: the counters live in this process's memory, so with several server processes each one
counts separately, and a restart forgets everything. That is fine for a single-instance deployment
(the intended one); a multi-instance deployment should move the counters to Redis.

The limits can be tuned (or switched off for a load-test) with environment variables — see
backend/.env.example.
"""

import math
import os
import threading
import time
from collections import deque
from collections.abc import Callable

from fastapi import HTTPException, Request, status


class RateLimiter:
    """Allows at most `limit` hits per `window_seconds` for each key (a sliding window)."""

    def __init__(self, limit: int, window_seconds: float, *, clock: Callable[[], float] = time.monotonic,
                 max_keys: int = 10_000, enabled: bool = True):
        self.limit, self.window, self.clock, self.max_keys, self.enabled = limit, window_seconds, clock, max_keys, enabled
        self._hits: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def hit(self, key: str) -> float:
        """Records an attempt. Returns 0.0 if it is allowed, or how many seconds to wait if it is not.

        A refused attempt is NOT recorded, so hammering a locked key cannot extend the lock."""
        if not self.enabled:
            return 0.0
        with self._lock:
            now = self.clock()
            hits = self._hits.setdefault(key, deque())
            while hits and now - hits[0] >= self.window:
                hits.popleft()
            if len(hits) >= self.limit:
                return max(hits[0] + self.window - now, 0.001)
            hits.append(now)
            if len(self._hits) > self.max_keys:
                self._shrink(now)
            return 0.0

    def forget(self, key: str) -> None:
        with self._lock:
            self._hits.pop(key, None)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()

    def _shrink(self, now: float) -> None:
        """Keys are chosen by the client (an e-mail address), so they must not be allowed to grow without bound."""
        for key in [k for k, h in self._hits.items() if not h or now - h[-1] >= self.window]:
            del self._hits[key]
        overflow = len(self._hits) - self.max_keys
        if overflow > 0:  # still too many live keys: drop the least recently used
            for key in sorted(self._hits, key=lambda k: self._hits[k][-1])[:overflow]:
                del self._hits[key]


def _setting(name: str, default: int) -> int:
    try:
        return max(1, int(os.getenv(name, default)))
    except ValueError:
        return default


_ENABLED = os.getenv("RATE_LIMIT_ENABLED", "true").strip().lower() not in ("0", "false", "no", "off")

login_per_account = RateLimiter(_setting("RATE_LIMIT_LOGIN_PER_MINUTE", 8), 60, enabled=_ENABLED)  # per (client, e-mail)
login_per_client = RateLimiter(_setting("RATE_LIMIT_LOGIN_PER_CLIENT_PER_MINUTE", 30), 60, enabled=_ENABLED)
registrations = RateLimiter(_setting("RATE_LIMIT_REGISTER_PER_HOUR", 10), 3600, enabled=_ENABLED)
password_changes = RateLimiter(_setting("RATE_LIMIT_CHANGE_PASSWORD_PER_MINUTE", 5), 60, enabled=_ENABLED)

ALL_LIMITERS = (login_per_account, login_per_client, registrations, password_changes)


def reset_all() -> None:
    for limiter in ALL_LIMITERS:
        limiter.reset()


def too_many_requests(wait_seconds: float) -> HTTPException:
    seconds = max(1, math.ceil(wait_seconds))
    return HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail=f"Too many attempts. Please try again in {seconds} second{'' if seconds == 1 else 's'}.",
        headers={"Retry-After": str(seconds)},
    )


def client_address(request: Request) -> str:
    # Behind a proxy (Render) uvicorn's --proxy-headers makes this the real visitor, not the proxy.
    return request.client.host if request.client else "unknown"


def _account_key(request: Request, email: str) -> str:
    return f"{client_address(request)}|{email.strip().lower()}"


def check_login(request: Request, email: str) -> None:
    for limiter, key in ((login_per_client, client_address(request)), (login_per_account, _account_key(request, email))):
        wait = limiter.hit(key)
        if wait:
            raise too_many_requests(wait)


def clear_login_failures(request: Request, email: str) -> None:
    """A successful sign-in clears that account's counter, so a typo or two never counts against you later."""
    login_per_account.forget(_account_key(request, email))


def check_registration(request: Request) -> None:
    wait = registrations.hit(client_address(request))
    if wait:
        raise too_many_requests(wait)


def check_password_change(user_id: int) -> None:
    wait = password_changes.hit(str(user_id))
    if wait:
        raise too_many_requests(wait)
