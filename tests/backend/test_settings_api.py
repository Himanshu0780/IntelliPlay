"""Tests for /api/settings and POST /api/settings/reset-statistics."""

from app.models.match import Match
from app.models.settings import UserSettings
from app.models.sudoku_history import SudokuHistory
from app.services import achievement_service, settings_service

DEFAULTS = {
    "default_difficulty": "medium",
    "animation_speed": "normal",
    "sound_enabled": False,
    "achievement_notifications": True,
}


def register_and_login(client, email="alice@example.com", username="alice"):
    client.post("/api/auth/register", json={"username": username, "email": email, "password": "correct-horse-battery"})
    token = client.post("/api/auth/login", json={"email": email, "password": "correct-horse-battery"}).json()["access_token"]
    user_id = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"}).json()["id"]
    return token, user_id


def auth(token):
    return {"Authorization": f"Bearer {token}"}


# --- settings ------------------------------------------------------------------------


def test_settings_endpoints_require_auth(client):
    assert client.get("/api/settings").status_code == 401
    assert client.put("/api/settings", json={"sound_enabled": True}).status_code == 401
    assert client.post("/api/settings/reset-statistics").status_code == 401


def test_a_new_user_gets_the_defaults_and_reading_does_not_write(client, db_session):
    token, _ = register_and_login(client)
    response = client.get("/api/settings", headers=auth(token))
    assert response.status_code == 200
    assert response.json() == DEFAULTS
    assert db_session.query(UserSettings).count() == 0


def test_update_changes_only_the_fields_sent_and_persists(client):
    token, _ = register_and_login(client)
    response = client.put("/api/settings", headers=auth(token), json={"default_difficulty": "hard", "sound_enabled": True})
    assert response.status_code == 200
    assert response.json() == {**DEFAULTS, "default_difficulty": "hard", "sound_enabled": True}

    # A second, separate update must not reset what the first one set.
    client.put("/api/settings", headers=auth(token), json={"animation_speed": "fast"})
    assert client.get("/api/settings", headers=auth(token)).json() == {
        "default_difficulty": "hard",
        "animation_speed": "fast",
        "sound_enabled": True,
        "achievement_notifications": True,
    }


def test_update_rejects_values_that_are_not_allowed(client):
    token, _ = register_and_login(client)
    for bad in ({"default_difficulty": "expert"}, {"animation_speed": "warp"}, {"sound_enabled": "maybe"}):
        assert client.put("/api/settings", headers=auth(token), json=bad).status_code == 422


def test_update_rejects_unknown_fields_instead_of_silently_ignoring_them(client):
    token, _ = register_and_login(client)
    assert client.put("/api/settings", headers=auth(token), json={"sound": True}).status_code == 422


def test_update_rejects_an_explicit_null(client):
    token, _ = register_and_login(client)
    assert client.put("/api/settings", headers=auth(token), json={"sound_enabled": None}).status_code == 422


def test_settings_are_per_user(client):
    alice, _ = register_and_login(client, "alice@example.com", "alice")
    bob, _ = register_and_login(client, "bob@example.com", "bob")
    client.put("/api/settings", headers=auth(alice), json={"default_difficulty": "hard"})
    assert client.get("/api/settings", headers=auth(bob)).json()["default_difficulty"] == "medium"


def test_two_racing_first_saves_resolve_instead_of_failing(client, db_session, monkeypatch):
    token, user_id = register_and_login(client)
    client.put("/api/settings", headers=auth(token), json={"sound_enabled": True})  # the row now exists

    real_get_row = settings_service._get_row
    calls = {"n": 0}

    def looks_like_no_row_the_first_time(db, uid):
        calls["n"] += 1
        return None if calls["n"] == 1 else real_get_row(db, uid)

    monkeypatch.setattr(settings_service, "_get_row", looks_like_no_row_the_first_time)

    result = settings_service.update_settings(db_session, user_id, {"animation_speed": "fast"})

    assert result["animation_speed"] == "fast"
    assert result["sound_enabled"] is True  # the other writer's change survived
    assert db_session.query(UserSettings).filter_by(user_id=user_id).count() == 1


# --- reset statistics -----------------------------------------------------------------


def seed_history(db_session, user_id, matches=2, sudoku=2):
    for i in range(matches):
        db_session.add(Match(user_id=user_id, game_type="chess", result="win" if i == 0 else "loss", difficulty="hard", duration_seconds=60))
    for _ in range(sudoku):
        db_session.add(SudokuHistory(user_id=user_id, difficulty="easy", solving_time_seconds=60, algorithm="manual", completion_status="completed"))
    db_session.commit()
    achievement_service.check_and_unlock(db_session, user_id)


def unlocked_count(client, token):
    return sum(1 for a in client.get("/api/achievements", headers=auth(token)).json() if a["unlocked"])


def test_reset_deletes_only_my_history_and_keeps_earned_achievements(client, db_session):
    alice, alice_id = register_and_login(client, "alice@example.com", "alice")
    bob, bob_id = register_and_login(client, "bob@example.com", "bob")
    seed_history(db_session, alice_id, matches=2, sudoku=2)
    seed_history(db_session, bob_id, matches=1, sudoku=1)
    alice_unlocked = unlocked_count(client, alice)
    assert alice_unlocked > 0

    response = client.post("/api/settings/reset-statistics", headers=auth(alice), json={})
    assert response.status_code == 200
    assert response.json() == {"matches_deleted": 2, "sudoku_sessions_deleted": 2, "achievements_reset": 0}

    assert client.get("/api/matches", headers=auth(alice)).json() == []
    assert client.get("/api/sudoku/history", headers=auth(alice)).json() == []
    assert unlocked_count(client, alice) == alice_unlocked  # earned achievements kept

    assert len(client.get("/api/matches", headers=auth(bob)).json()) == 1  # Bob is untouched
    assert len(client.get("/api/sudoku/history", headers=auth(bob)).json()) == 1


def test_reset_can_also_relock_achievements_when_asked(client, db_session):
    token, user_id = register_and_login(client)
    seed_history(db_session, user_id)
    earned = unlocked_count(client, token)

    response = client.post("/api/settings/reset-statistics", headers=auth(token), json={"include_achievements": True})
    assert response.json()["achievements_reset"] == earned
    assert unlocked_count(client, token) == 0


def test_reset_works_with_no_request_body(client, db_session):
    token, user_id = register_and_login(client)
    seed_history(db_session, user_id)
    assert client.post("/api/settings/reset-statistics", headers=auth(token)).status_code == 200


def test_reset_leaves_analytics_and_profile_honestly_empty(client, db_session):
    token, user_id = register_and_login(client)
    seed_history(db_session, user_id)
    client.post("/api/settings/reset-statistics", headers=auth(token), json={})

    assert client.get("/api/statistics", headers=auth(token)).json()["summary"]["games_played"] == 0
    profile = client.get("/api/profile", headers=auth(token)).json()
    assert profile["games_played"] == 0 and profile["current_streak"] == 0


def test_reset_on_an_account_with_no_history_is_a_harmless_zero(client):
    token, _ = register_and_login(client)
    response = client.post("/api/settings/reset-statistics", headers=auth(token), json={})
    assert response.status_code == 200
    assert response.json() == {"matches_deleted": 0, "sudoku_sessions_deleted": 0, "achievements_reset": 0}


def test_reset_does_not_touch_the_users_settings(client, db_session):
    token, user_id = register_and_login(client)
    client.put("/api/settings", headers=auth(token), json={"default_difficulty": "hard"})
    seed_history(db_session, user_id)
    client.post("/api/settings/reset-statistics", headers=auth(token), json={"include_achievements": True})
    assert client.get("/api/settings", headers=auth(token)).json()["default_difficulty"] == "hard"
