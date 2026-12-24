"""
Business logic for registration and login.

Kept separate from app/api/auth.py so routes stay thin (parse request,
call service, translate the result into an HTTP response) and the
actual logic is testable and reusable independent of FastAPI.
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.security import hash_password, verify_password
from app.models.user import User
from app.schemas.user import UserCreate


class DuplicateUserError(Exception):
    """Raised when the requested username or email is already taken."""

    def __init__(self, field: str):
        self.field = field
        super().__init__(f"An account with that {field} already exists.")


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.execute(select(User).where(User.email == email)).scalar_one_or_none()


def get_user_by_username(db: Session, username: str) -> User | None:
    return db.execute(select(User).where(User.username == username)).scalar_one_or_none()


def register_user(db: Session, payload: UserCreate) -> User:
    """Creates a new user, or raises DuplicateUserError if the email or
    username is already taken."""
    if get_user_by_email(db, payload.email) is not None:
        raise DuplicateUserError("email")
    if get_user_by_username(db, payload.username) is not None:
        raise DuplicateUserError("username")

    user = User(
        username=payload.username,
        email=payload.email,
        hashed_password=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, email: str, password: str) -> User | None:
    """Returns the User if the credentials are correct, else None."""
    user = get_user_by_email(db, email)
    if user is None or not verify_password(password, user.hashed_password):
        return None
    return user


class IncorrectPasswordError(Exception):
    """Raised when the 'current password' supplied for a change is wrong."""

    def __init__(self):
        super().__init__("Current password is incorrect.")


class PasswordUnchangedError(Exception):
    """Raised when the new password is the same as the current one."""

    def __init__(self):
        super().__init__("New password must be different from your current password.")


def change_password(db: Session, user: User, current_password: str, new_password: str) -> User:
    if not verify_password(current_password, user.hashed_password):
        raise IncorrectPasswordError()
    if verify_password(new_password, user.hashed_password):
        raise PasswordUnchangedError()

    user.hashed_password = hash_password(new_password)
    db.commit()
    db.refresh(user)
    return user
