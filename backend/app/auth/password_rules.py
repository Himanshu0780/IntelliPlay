"""
Password rules shared by the request schemas and the hashing helpers.

Kept free of any other imports (no settings/env needed) so schemas can
use it without pulling in the JWT configuration.
"""

# bcrypt only ever uses the first 72 *bytes* of a password, and current
# versions raise instead of silently truncating. Length limits therefore
# have to be measured in bytes — a 40-character password of accented
# letters is already 80 bytes.
MAX_PASSWORD_BYTES = 72
MIN_PASSWORD_LENGTH = 8


def password_within_bcrypt_limit(password: str) -> bool:
    return len(password.encode("utf-8")) <= MAX_PASSWORD_BYTES


def check_password_length(password: str) -> str:
    """Body for a Pydantic validator: returns the password unchanged, or
    raises a ValueError whose message is safe to show to users."""
    if not password_within_bcrypt_limit(password):
        raise ValueError(
            f"Password must be at most {MAX_PASSWORD_BYTES} bytes "
            "(accented and other non-ASCII characters take more than one)."
        )
    return password
