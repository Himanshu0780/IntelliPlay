"""Rate limiting: the limiter itself (driven by a fake clock, so no test ever sleeps) and how the
sign-in, registration and change-password endpoints use it."""

import pytest

from app import rate_limit
from app.rate_limit import RateLimiter

PASSWORD = "correct-horse-battery"


class FakeClock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now

    def advance(self, seconds):
        self.now += seconds


# --- the limiter ------------------------------------------------------------------------------


def test_allows_up_to_the_limit_then_says_how_long_to_wait():
    clock = FakeClock()
    limiter = RateLimiter(3, 60, clock=clock)
    assert [limiter.hit("a") for _ in range(3)] == [0.0, 0.0, 0.0]
    wait = limiter.hit("a")
    assert 0 < wait <= 60


def test_the_window_slides_so_the_oldest_attempt_expires_first():
    clock = FakeClock()
    limiter = RateLimiter(2, 60, clock=clock)
    limiter.hit("a")  # t = 0
    clock.advance(40)
    limiter.hit("a")  # t = 40
    assert limiter.hit("a") == pytest.approx(20)  # the first one leaves the window at t = 60
    clock.advance(20)
    assert limiter.hit("a") == 0.0  # one slot is free again — but only one
    assert limiter.hit("a") > 0


def test_a_refused_attempt_is_not_recorded_so_hammering_cannot_extend_the_lock():
    clock = FakeClock()
    limiter = RateLimiter(1, 60, clock=clock)
    limiter.hit("a")
    for _ in range(50):
        clock.advance(1)
        assert limiter.hit("a") > 0  # refused, and not counted
    clock.advance(10)  # t = 60 in total since the one real attempt
    assert limiter.hit("a") == 0.0


def test_keys_are_independent():
    limiter = RateLimiter(1, 60, clock=FakeClock())
    assert limiter.hit("alice") == 0.0
    assert limiter.hit("alice") > 0
    assert limiter.hit("bob") == 0.0


def test_forget_clears_one_key_and_reset_clears_all():
    limiter = RateLimiter(1, 60, clock=FakeClock())
    limiter.hit("a"), limiter.hit("b")
    limiter.forget("a")
    assert limiter.hit("a") == 0.0 and limiter.hit("b") > 0
    limiter.reset()
    assert limiter.hit("b") == 0.0


def test_memory_stays_bounded_even_if_clients_invent_endless_keys():
    clock = FakeClock()
    limiter = RateLimiter(5, 60, clock=clock, max_keys=100)
    for i in range(1000):
        clock.advance(0.01)
        limiter.hit(f"made-up-{i}@example.com")
    assert len(limiter._hits) <= 100


def test_stale_keys_are_swept_before_any_live_one_is_dropped():
    clock = FakeClock()
    limiter = RateLimiter(5, 60, clock=clock, max_keys=10)
    for i in range(10):
        limiter.hit(f"old-{i}")
    clock.advance(120)  # every one of those is now long past its window
    for i in range(5):
        limiter.hit(f"new-{i}")
    assert set(limiter._hits) == {f"new-{i}" for i in range(5)}


def test_a_mistyped_limit_falls_back_to_the_default_and_never_becomes_zero(monkeypatch):
    monkeypatch.setenv("RATE_LIMIT_PROBE", "banana")
    assert rate_limit._setting("RATE_LIMIT_PROBE", 8) == 8  # a typo must not stop the API starting
    monkeypatch.setenv("RATE_LIMIT_PROBE", "0")
    assert rate_limit._setting("RATE_LIMIT_PROBE", 8) == 1  # a limit of 0 would lock every visitor out
    monkeypatch.setenv("RATE_LIMIT_PROBE", "12")
    assert rate_limit._setting("RATE_LIMIT_PROBE", 8) == 12
    monkeypatch.delenv("RATE_LIMIT_PROBE")
    assert rate_limit._setting("RATE_LIMIT_PROBE", 8) == 8


def test_a_disabled_limiter_never_refuses():
    limiter = RateLimiter(1, 60, clock=FakeClock(), enabled=False)
    assert all(limiter.hit("a") == 0.0 for _ in range(20))


def test_the_default_limits_are_the_documented_ones():
    assert (rate_limit.login_per_account.limit, rate_limit.login_per_account.window) == (8, 60)
    assert (rate_limit.login_per_client.limit, rate_limit.login_per_client.window) == (30, 60)
    assert (rate_limit.registrations.limit, rate_limit.registrations.window) == (10, 3600)
    assert (rate_limit.password_changes.limit, rate_limit.password_changes.window) == (5, 60)


# --- the endpoints ----------------------------------------------------------------------------


def register(client, email="alice@example.com", username="alice"):
    return client.post("/api/auth/register", json={"email": email, "username": username, "password": PASSWORD})


def login(client, email="alice@example.com", password=PASSWORD):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def test_the_ninth_wrong_password_in_a_minute_is_refused_with_a_wait_time(client):
    register(client)
    assert [login(client, password="wrong-password").status_code for _ in range(8)] == [401] * 8
    refused = login(client, password="wrong-password")
    assert refused.status_code == 429
    assert "Too many attempts" in refused.json()["detail"]
    assert int(refused.headers["Retry-After"]) >= 1


def test_it_is_a_429_and_never_a_401_because_the_app_signs_you_out_on_401(client):
    register(client)
    for _ in range(8):
        login(client, password="wrong-password")
    assert login(client).status_code == 429  # even the CORRECT password: the lock doesn't reveal whether you guessed right


def test_one_account_being_locked_does_not_lock_another(client):
    register(client)
    register(client, email="bob@example.com", username="bob")
    for _ in range(9):
        login(client, password="wrong-password")
    assert login(client).status_code == 429
    assert login(client, email="bob@example.com").status_code == 200


def test_signing_in_successfully_wipes_the_failures(client):
    register(client)
    for _ in range(7):
        login(client, password="wrong-password")
    assert login(client).status_code == 200
    # Without the wipe, these 7 more would push the total past 8 and the last would be refused.
    assert [login(client, password="wrong-password").status_code for _ in range(7)] == [401] * 7


def test_one_address_cannot_spray_guesses_across_many_accounts(client, monkeypatch):
    monkeypatch.setattr(rate_limit.login_per_client, "limit", 3)
    codes = [login(client, email=f"user{i}@example.com", password="x-wrong-password").status_code for i in range(5)]
    assert codes == [401, 401, 401, 429, 429]


def test_registration_is_limited_per_address(client, monkeypatch):
    monkeypatch.setattr(rate_limit.registrations, "limit", 3)
    codes = [register(client, email=f"u{i}@example.com", username=f"user{i}").status_code for i in range(5)]
    assert codes == [201, 201, 201, 429, 429]
    assert "Too many attempts" in register(client, email="more@example.com", username="more").json()["detail"]


def test_a_refused_registration_creates_no_account(client, monkeypatch):
    monkeypatch.setattr(rate_limit.registrations, "limit", 1)
    register(client)
    register(client, email="bob@example.com", username="bob")  # refused
    rate_limit.reset_all()
    assert login(client, email="bob@example.com").status_code == 401  # never created


def test_change_password_is_limited_per_user(client, monkeypatch):
    monkeypatch.setattr(rate_limit.password_changes, "limit", 2)
    for email, name in (("alice@example.com", "alice"), ("bob@example.com", "bob")):
        register(client, email=email, username=name)
    alice = {"Authorization": f"Bearer {login(client).json()['access_token']}"}
    bob = {"Authorization": f"Bearer {login(client, email='bob@example.com').json()['access_token']}"}

    def attempt(headers):
        return client.post("/api/auth/change-password", headers=headers, json={"current_password": "wrong-one-here", "new_password": "a-new-password-1"})

    assert [attempt(alice).status_code for _ in range(3)] == [400, 400, 429]  # wrong current password is a 400...
    assert attempt(bob).status_code == 400  # ...and Alice being limited doesn't affect Bob
