"""Tests for GET /api/statistics."""

from app.models.match import Match
from app.models.sudoku_history import SudokuHistory


def register_and_login(client, email="alice@example.com", username="alice"):
    client.post("/api/auth/register", json={"username": username, "email": email, "password": "correct-horse-battery"})
    login = client.post("/api/auth/login", json={"email": email, "password": "correct-horse-battery"})
    token = login.json()["access_token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    return token, me.json()["id"]


def test_statistics_requires_auth(client):
    assert client.get("/api/statistics").status_code == 401


def test_statistics_is_honestly_empty_for_a_new_user(client):
    token, _ = register_and_login(client)
    response = client.get("/api/statistics", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200

    data = response.json()
    assert data["summary"]["games_played"] == 0
    assert data["summary"]["win_rate"] == 0.0
    assert data["summary"]["avg_ai_move_time_ms"] is None
    assert data["games_by_type"] == {"chess": 0, "tictactoe": 0, "sudoku": 0}
    assert data["ai_response_time_series"] == []
    assert data["sudoku_performance_series"] == []
    assert data["difficulty_distribution"] == {"easy": 0, "medium": 0, "hard": 0, "expert": 0}


def test_statistics_aggregates_across_all_activity_types(client, db_session):
    token, user_id = register_and_login(client)

    db_session.add_all(
        [
            Match(user_id=user_id, game_type="chess", result="win", difficulty="hard", duration_seconds=600, ai_move_count=30, avg_ai_move_time_ms=200.0),
            Match(user_id=user_id, game_type="tictactoe", result="loss", difficulty="easy", duration_seconds=30, ai_move_count=3, avg_ai_move_time_ms=5.0),
            SudokuHistory(user_id=user_id, difficulty="expert", solving_time_seconds=900, algorithm="manual", completion_status="completed"),
            SudokuHistory(user_id=user_id, difficulty="easy", solving_time_seconds=120, algorithm="backtracking", completion_status="abandoned"),
        ]
    )
    db_session.commit()

    response = client.get("/api/statistics", headers={"Authorization": f"Bearer {token}"})
    data = response.json()

    assert data["summary"]["games_played"] == 2
    assert data["summary"]["wins"] == 1
    assert data["summary"]["losses"] == 1
    assert data["summary"]["sudoku_solved"] == 1  # abandoned session excluded
    assert data["summary"]["avg_ai_move_time_ms"] == round((200.0 + 5.0) / 2, 1)

    assert data["games_by_type"] == {"chess": 1, "tictactoe": 1, "sudoku": 1}

    assert len(data["ai_response_time_series"]) == 2
    assert len(data["sudoku_performance_series"]) == 1  # only the completed session

    # hard(chess) + easy(tictactoe) + expert(sudoku, completed) + easy(sudoku, abandoned)
    # — difficulty distribution counts every session regardless of completion status.
    assert data["difficulty_distribution"] == {"easy": 2, "medium": 0, "hard": 1, "expert": 1}


def test_statistics_only_reflects_the_current_users_data(client, db_session):
    token_alice, alice_id = register_and_login(client, email="alice@example.com", username="alice")
    token_bob, _bob_id = register_and_login(client, email="bob@example.com", username="bob")

    db_session.add(Match(user_id=alice_id, game_type="chess", result="win", difficulty="medium", duration_seconds=300))
    db_session.commit()

    bob_response = client.get("/api/statistics", headers={"Authorization": f"Bearer {token_bob}"})
    assert bob_response.json()["summary"]["games_played"] == 0

    alice_response = client.get("/api/statistics", headers={"Authorization": f"Bearer {token_alice}"})
    assert alice_response.json()["summary"]["games_played"] == 1
