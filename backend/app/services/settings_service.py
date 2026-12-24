"""Per-user settings: read (defaults until first save) and partial update."""

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.settings import UserSettings

DEFAULTS = {
    "default_difficulty": "medium",
    "animation_speed": "normal",
    "sound_enabled": False,
    "achievement_notifications": True,
}
FIELDS = tuple(DEFAULTS)


def _get_row(db: Session, user_id: int) -> UserSettings | None:
    return db.execute(select(UserSettings).where(UserSettings.user_id == user_id)).scalar_one_or_none()


def _as_dict(row: UserSettings) -> dict:
    return {field: getattr(row, field) for field in FIELDS}


def get_settings(db: Session, user_id: int) -> dict:
    """Reading never writes: a user who has never saved anything just gets
    the defaults."""
    row = _get_row(db, user_id)
    return _as_dict(row) if row else dict(DEFAULTS)


def update_settings(db: Session, user_id: int, changes: dict) -> dict:
    unknown = set(changes) - set(FIELDS)
    if unknown:
        raise ValueError(f"Unknown settings: {sorted(unknown)}")

    row = _get_row(db, user_id)
    if row is None:
        row = UserSettings(user_id=user_id, **DEFAULTS)
        db.add(row)
        try:
            db.flush()
        except IntegrityError:
            # Two first-time saves raced and the other one won — apply our
            # changes to the row it created instead of failing.
            db.rollback()
            row = _get_row(db, user_id)
            if row is None:
                raise

    for field, value in changes.items():
        setattr(row, field, value)
    db.commit()
    db.refresh(row)
    return _as_dict(row)
