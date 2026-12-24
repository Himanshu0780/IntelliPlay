"""Tests for GET /api/achievements, GET /api/matches, GET /api/sudoku/history."""

from app.models.match import Match
from app.models.sudoku_history import SudokuHistory


def register_and_login(client, email="alice@example.com", username="alice"):
    client.post("/api/auth/register", json={"username": username, "email": email, "password": "correct-horse-battery"})
    login = client.post("/api/auth/login", json={"email": email, "password": "correct-horse-battery"})
    token = login.json()["access_token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    return token, me.json()["id"]


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def test_achievements_requires_auth(client):
    assert client.get("/api/achievements").status_code == 401


def test_achievements_lists_all_eleven_locked_for_a_new_user(client):
    token, _ = register_and_login(client)
    response = client.get("/api/achievements", headers=auth_headers(token))
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 11
    assert all(a["unlocked"] is False for a in data)
    assert all(a["progress"] == 0 for a in data)


def test_matches_requires_auth(client):
    assert client.get("/api/matches").status_code == 401


def test_matches_filters_by_game_type(client, db_session):
    token, user_id = register_and_login(client)
    db_session.add_all(
        [
            Match(user_id=user_id, game_type="chess", result="win", difficulty="easy", duration_seconds=1),
            Match(user_id=user_id, game_type="tictactoe", result="loss", difficulty="easy", duration_seconds=1),
        ]
    )
    db_session.commit()

    response = client.get("/api/matches", headers=auth_headers(token), params={"game_type": "chess"})
    data = response.json()
    assert len(data) == 1
    assert data[0]["game_type"] == "chess"


def test_matches_filters_by_result_and_difficulty_together(client, db_session):
    token, user_id = register_and_login(client)
    db_session.add_all(
        [
            Match(user_id=user_id, game_type="chess", result="win", difficulty="hard", duration_seconds=1),
            Match(user_id=user_id, game_type="chess", result="win", difficulty="easy", duration_seconds=1),
            Match(user_id=user_id, game_type="chess", result="loss", difficulty="hard", duration_seconds=1),
        ]
    )
    db_session.commit()

    response = client.get("/api/matches", headers=auth_headers(token), params={"result": "win", "difficulty": "hard"})
    data = response.json()
    assert len(data) == 1
    assert data[0]["result"] == "win" and data[0]["difficulty"] == "hard"


def test_matches_only_returns_the_current_users_rows(client, db_session):
    token_alice, alice_id = register_and_login(client, email="alice@example.com", username="alice")
    token_bob, _bob_id = register_and_login(client, email="bob@example.com", username="bob")
    db_session.add(Match(user_id=alice_id, game_type="chess", result="win", difficulty="easy", duration_seconds=1))
    db_session.commit()

    assert client.get("/api/matches", headers=auth_headers(token_bob)).json() == []
    assert len(client.get("/api/matches", headers=auth_headers(token_alice)).json()) == 1


def test_sudoku_history_requires_auth(client):
    assert client.get("/api/sudoku/history").status_code == 401


def test_sudoku_history_filters_by_completion_status(client, db_session):
    token, user_id = register_and_login(client)
    db_session.add_all(
        [
            SudokuHistory(user_id=user_id, difficulty="easy", solving_time_seconds=1, algorithm="manual", completion_status="completed"),
            SudokuHistory(user_id=user_id, difficulty="hard", solving_time_seconds=1, algorithm="manual", completion_status="abandoned"),
        ]
    )
    db_session.commit()

    response = client.get("/api/sudoku/history", headers=auth_headers(token), params={"completion_status": "completed"})
    data = response.json()
    assert len(data) == 1
    assert data[0]["completion_status"] == "completed"
