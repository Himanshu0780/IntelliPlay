"""
Authentication routes: register, login, change password, and the
current-user lookup.

Routes stay thin — request/response handling only. The actual logic
lives in app/services/auth_service.py.
"""

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app import rate_limit
from app.auth.security import create_access_token
from app.database.session import get_db
from app.models.user import User
from app.schemas.user import ChangePasswordRequest, Token, UserCreate, UserLogin, UserResponse
from app.services import auth_service
from app.services.auth_service import DuplicateUserError, IncorrectPasswordError, PasswordUnchangedError

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new account",
    responses={
        409: {"description": "The email or username is already taken."},
        422: {"description": "Validation failed (e.g. password under 8 characters, or over 72 bytes)."},
        429: {"description": "Too many registrations from this address; wait for the time in Retry-After."},
    },
)
def register(payload: UserCreate, request: Request, db: Session = Depends(get_db)):
    rate_limit.check_registration(request)
    try:
        return auth_service.register_user(db, payload)
    except DuplicateUserError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


@router.post(
    "/login",
    response_model=Token,
    summary="Exchange email + password for a JWT",
    responses={
        401: {"description": "Incorrect email or password."},
        429: {"description": "Too many sign-in attempts; wait for the time in Retry-After."},
    },
)
def login(payload: UserLogin, request: Request, db: Session = Depends(get_db)):
    rate_limit.check_login(request, payload.email)
    user = auth_service.authenticate_user(db, payload.email, payload.password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
        )
    rate_limit.clear_login_failures(request, payload.email)
    return Token(access_token=create_access_token(subject=str(user.id), password_hash=user.hashed_password))


@router.post(
    "/change-password",
    response_model=Token,
    summary="Change the current user's password",
    description="Returns a fresh token for this session. Every token issued before the change — "
    "on this or any other device — stops working.",
    responses={
        400: {"description": "The current password is wrong, or the new one is the same as the old one."},
        401: {"description": "Missing, invalid, or expired token."},
        422: {"description": "The new password is too short, or over 72 bytes."},
        429: {"description": "Too many attempts; wait for the time in Retry-After."},
    },
)
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rate_limit.check_password_change(current_user.id)
    # A wrong *current* password is a 400, deliberately not a 401: the
    # frontend treats any 401 as "your session is gone" and signs you out.
    try:
        user = auth_service.change_password(db, current_user, payload.current_password, payload.new_password)
    except IncorrectPasswordError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except PasswordUnchangedError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return Token(access_token=create_access_token(subject=str(user.id), password_hash=user.hashed_password))


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get the currently authenticated user",
    responses={401: {"description": "Missing, invalid, or expired token."}},
)
def read_current_user(current_user: User = Depends(get_current_user)):
    return current_user
