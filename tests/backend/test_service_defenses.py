"""
Defensive branches the HTTP layer normally shields — checked directly at the
service layer, because "normally unreachable" is not "never reachable": a
second caller, a refactor, or a request that slips past a schema change would
land here, and these are the checks that stop it.
"""

from datetime import datetime, timezone

import pytest
from sqlalchemy.exc import IntegrityError

from app.models.achievement import Achievement, UserAchievement
from app.models.match import Match
from app.services import achievement_service, settings_service, tictactoe_service
from app.services.tictactoe_service import IllegalMoveError

NOW = datetime(2026, 1, 1, tzinfo=timezone.utc)


def register(client, email="alice@example.com", username="alice"):
    client.post("/api/auth/register", json={"username": username, "email": email, "password": "correct-horse-battery"})
    token = client.post("/api/auth/login", json={"email": email, "password": "correct-horse-battery"}).json()["access_token"]
    return client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"}).json()["id"]


def play(db, board, position):
    return tictactoe_service.play_move(
        db=db, user_id=1, board=board, position=position, difficulty="easy", started_at=NOW, ai_move_times_ms=[]
    )


# --- Tic-Tac-Toe: the service re-checks what the request schema already checks ------------


@pytest.mark.parametrize("position", [9, -1])
def test_a_position_off_the_board_is_refused_by_the_service_itself(db_session, position):
    with pytest.raises(IllegalMoveError, match="out of bounds"):
        play(db_session, [""] * 9, position)


@pytest.mark.parametrize("board", [[""] * 8, [""] * 10, ["Z"] + [""] * 8])
def test_a_malformed_board_is_refused_by_the_service_itself(db_session, board):
    with pytest.raises(IllegalMoveError, match="Invalid board state"):
        play(db_session, board, 0)


# --- settings ---------------------------------------------------------------------------------


def test_update_settings_refuses_field_names_it_does_not_know(db_session):
    with pytest.raises(ValueError, match="Unknown settings"):
        settings_service.update_settings(db_session, 1, {"colour": "red"})


def test_a_unique_violation_that_is_not_a_race_is_re_raised_not_swallowed(client, db_session, monkeypatch):
    user_id = register(client)
    client.put(
        "/api/settings",
        headers={"Authorization": "Bearer " + client.post("/api/auth/login", json={"email": "alice@example.com", "password": "correct-horse-battery"}).json()["access_token"]},
        json={"sound_enabled": True},
    )  # the row exists...
    monkeypatch.setattr(settings_service, "_get_row", lambda db, uid: None)  # ...but we can never find it
    with pytest.raises(IntegrityError):
        settings_service.update_settings(db_session, user_id, {"sound_enabled": False})


# --- achievements -----------------------------------------------------------------------------


def test_check_and_unlock_never_unlocks_the_same_achievement_twice(client, db_session):
    user_id = register(client)
    db_session.add(Match(user_id=user_id, game_type="chess", result="win", difficulty="hard", duration_seconds=1))
    db_session.commit()

    first = achievement_service.check_and_unlock(db_session, user_id)
    second = achievement_service.check_and_unlock(db_session, user_id)

    assert {a.key for a in first} == {"first_victory", "chess_beginner", "perfect_victory"}
    assert second == []
    assert db_session.query(UserAchievement).filter_by(user_id=user_id).count() == len(first)


def test_the_database_itself_refuses_a_duplicate_unlock(client, db_session):
    """The README claims a UNIQUE(user_id, achievement_id) at the database
    level, so that a duplicate unlock is impossible whatever the app code does.
    This is the test that makes that claim true rather than just stated."""
    user_id = register(client)
    achievement = db_session.query(Achievement).first()
    db_session.add(UserAchievement(user_id=user_id, achievement_id=achievement.id))
    db_session.commit()

    db_session.add(UserAchievement(user_id=user_id, achievement_id=achievement.id))
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()


# --- the achievement catalog reaches an existing database ----------------------------------------------------------


def test_seeding_refreshes_changed_wording_and_keeps_every_unlock(db_session):
    """Editing a description or threshold in the catalog must not need a hand-edit of the database — or lose anyone's unlocks."""
    from sqlalchemy import select

    from app.models.achievement import Achievement, UserAchievement
    from app.models.user import User
    from app.services import achievement_service

    achievement_service.seed_achievements(db_session)
    starter = db_session.execute(select(Achievement).where(Achievement.key == "sudoku_starter")).scalar_one()
    user = User(username="alice", email="alice@example.com", hashed_password="x")
    db_session.add(user)
    db_session.flush()
    db_session.add(UserAchievement(user_id=user.id, achievement_id=starter.id))
    starter.description, starter.threshold = "an out-of-date description", 99  # how an old database looks
    db_session.commit()

    achievement_service.seed_achievements(db_session)
    db_session.refresh(starter)
    assert "yourself" in starter.description and starter.threshold == 1  # refreshed from the catalog
    assert db_session.execute(select(UserAchievement)).scalars().all()  # the unlock survived


def test_seeding_never_deletes_an_achievement_it_no_longer_lists(db_session):
    from sqlalchemy import select

    from app.models.achievement import Achievement
    from app.services import achievement_service

    db_session.add(Achievement(key="retired", title="Retired", description="gone from the catalog", category="total_wins", threshold=1))
    db_session.commit()
    achievement_service.seed_achievements(db_session)
    assert db_session.execute(select(Achievement).where(Achievement.key == "retired")).scalar_one_or_none() is not None
