"""
Password hashing and JWT helpers.

Password hashing uses bcrypt directly (rather than through passlib) —
one fewer dependency, and it sidesteps a known passlib/bcrypt version
-detection incompatibility with newer bcrypt releases.

Tokens are bound to the password they were issued under (the "pwd"
claim — a short fingerprint of the stored hash). Changing the password
changes the hash, which invalidates every older token: that's how
"change password" signs out other devices without needing a
server-side session list.
"""

import hashlib
import hmac
import os
from datetime import datetime, timedelta, timezone

import bcrypt
from jose import JWTError, jwt

from app.auth.password_rules import password_within_bcrypt_limit
from app.config import MIN_PRODUCTION_SECRET_LENGTH, is_production

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))

if not JWT_SECRET_KEY:
    raise RuntimeError(
        "JWT_SECRET_KEY is not set. Copy backend/.env.example to backend/.env "
        "and set a real secret — never hardcode or commit one."
    )

if is_production() and len(JWT_SECRET_KEY) < MIN_PRODUCTION_SECRET_LENGTH:
    raise RuntimeError(
        f"JWT_SECRET_KEY is too short for production ({len(JWT_SECRET_KEY)} characters; need at least "
        f"{MIN_PRODUCTION_SECRET_LENGTH}). Generate one with: python -c \"import secrets; print(secrets.token_urlsafe(48))\""
    )


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    # A password over bcrypt's limit can't match any stored hash (none could
    # ever have been created from one), and bcrypt raises rather than
    # truncating — so report a plain mismatch instead of letting a login
    # attempt with a very long password turn into a 500.
    if not password_within_bcrypt_limit(plain_password):
        return False
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))


def password_fingerprint(hashed_password: str) -> str:
    """A short, non-reversible tag for 'which password is this'. bcrypt
    hashes are salted, so any password change produces a different one."""
    return hashlib.sha256(hashed_password.encode("utf-8")).hexdigest()[:16]


def create_access_token(subject: str, password_hash: str, expires_delta: timedelta | None = None) -> str:
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    payload = {"sub": subject, "exp": expire, "pwd": password_fingerprint(password_hash)}
    return jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str) -> dict | None:
    """Returns the token's claims if it's validly signed and unexpired, else None."""
    try:
        return jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
    except JWTError:
        return None


def token_matches_password(claims: dict, hashed_password: str) -> bool:
    """False for tokens issued before the password last changed — and for
    tokens with no 'pwd' claim at all, which this app never issues."""
    return hmac.compare_digest(str(claims.get("pwd", "")), password_fingerprint(hashed_password))
