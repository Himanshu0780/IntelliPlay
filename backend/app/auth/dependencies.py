"""FastAPI dependency for protecting routes with a JWT bearer token."""

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.auth.security import decode_access_token, token_matches_password
from app.database.session import get_db
from app.models.user import User

# tokenUrl points at the login route so /docs renders a working "Authorize" flow.
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


def get_current_user(
    token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    credentials_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if token is None:
        raise credentials_error

    claims = decode_access_token(token)
    if claims is None:
        raise credentials_error

    try:
        user_id = int(claims["sub"])
    except (KeyError, TypeError, ValueError):
        raise credentials_error from None

    user = db.get(User, user_id)
    if user is None or not token_matches_password(claims, user.hashed_password):
        raise credentials_error

    return user
