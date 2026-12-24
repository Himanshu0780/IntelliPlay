"""Tests for GET/PUT /api/profile."""

from datetime import datetime, timedelta, timezone

from app.models.match import Match


def register_and_login(client, email="alice@example.com", username="alice"):
    client.post("/api/auth/register", json={"username": username, "email": email, "password": "correct-horse-battery"})
    login = client.post("/api/auth/login", json={"email": email, "password": "correct-horse-battery"})
    token = login.json()["access_token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    return token, me.json()["id"]


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def test_profile_requires_auth(client):
    assert client.get("/api/profile").status_code == 401


def test_profile_for_a_new_user_is_honest_about_having_no_activity(client):
    token, _ = register_and_login(client)
    response = client.get("/api/profile", headers=auth_headers(token))
    assert response.status_code == 200
    data = response.json()
    assert data["games_played"] == 0
    assert data["current_streak"] == 0
    assert data["achievement_level"] == "Newcomer"
    assert data["achievements_unlocked"] == 0
    assert data["achievements_total"] == 11


def test_current_streak_counts_consecutive_wins_from_most_recent(client, db_session):
    """Explicit, strictly-increasing timestamps — bulk-inserted rows in a
    single commit can otherwise share the same created_at value (a real
    bug this test originally caught: ordering by created_at alone isn't
    stable without a tiebreaker, which profile_service now addresses
    with a compound created_at+id sort). This test stays independent of
    that tiebreaker by giving every row an unambiguous timestamp."""
    token, user_id = register_and_login(client)
    base = datetime(2026, 1, 1, tzinfo=timezone.utc)
    # Oldest to newest: loss, win, win, win — streak should be 3, not 4.
    db_session.add_all(
        [
            Match(user_id=user_id, game_type="chess", result="loss", difficulty="easy", duration_seconds=1, created_at=base),
            Match(user_id=user_id, game_type="chess", result="win", difficulty="easy", duration_seconds=1, created_at=base + timedelta(minutes=1)),
            Match(user_id=user_id, game_type="chess", result="win", difficulty="easy", duration_seconds=1, created_at=base + timedelta(minutes=2)),
            Match(user_id=user_id, game_type="chess", result="win", difficulty="easy", duration_seconds=1, created_at=base + timedelta(minutes=3)),
        ]
    )
    db_session.commit()

    response = client.get("/api/profile", headers=auth_headers(token))
    assert response.json()["current_streak"] == 3


def test_update_username_succeeds(client):
    token, _ = register_and_login(client)
    response = client.put("/api/profile", headers=auth_headers(token), json={"username": "newname"})
    assert response.status_code == 200
    assert response.json()["username"] == "newname"


def test_update_username_rejects_a_taken_name(client):
    register_and_login(client, email="bob@example.com", username="bob")
    token, _ = register_and_login(client, email="alice@example.com", username="alice")
    response = client.put("/api/profile", headers=auth_headers(token), json={"username": "bob"})
    assert response.status_code == 409


def test_update_email_succeeds_and_the_new_address_is_what_logs_in(client):
    token, _ = register_and_login(client)
    response = client.put("/api/profile", headers=auth_headers(token), json={"email": "alice.new@example.com"})
    assert response.status_code == 200
    assert response.json()["email"] == "alice.new@example.com"

    login = lambda email: client.post("/api/auth/login", json={"email": email, "password": "correct-horse-battery"})
    assert login("alice.new@example.com").status_code == 200
    assert login("alice@example.com").status_code == 401
    # Changing the email doesn't touch the password, so this session is still good.
    assert client.get("/api/auth/me", headers=auth_headers(token)).status_code == 200


def test_update_email_rejects_one_already_in_use(client):
    register_and_login(client, email="bob@example.com", username="bob")
    token, _ = register_and_login(client, email="alice@example.com", username="alice")
    response = client.put("/api/profile", headers=auth_headers(token), json={"email": "bob@example.com"})
    assert response.status_code == 409
    assert "email" in response.json()["detail"]


def test_update_rejects_a_malformed_email(client):
    token, _ = register_and_login(client)
    assert client.put("/api/profile", headers=auth_headers(token), json={"email": "not-an-email"}).status_code == 422


def test_saving_your_own_current_values_is_a_harmless_no_op(client):
    token, _ = register_and_login(client)
    response = client.put("/api/profile", headers=auth_headers(token), json={"username": "alice", "email": "alice@example.com"})
    assert response.status_code == 200
    assert (response.json()["username"], response.json()["email"]) == ("alice", "alice@example.com")
