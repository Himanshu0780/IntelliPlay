"""
Tests for GET /api/dashboard.

Match/SudokuHistory rows are inserted directly via db_session (there's
no game engine yet to create them through the API) — this tests the
aggregation logic and data isolation independent of Phases 6-8.
"""

from app.models.match import Match
from app.models.sudoku_history import SudokuHistory


def register_and_login(client, email="alice@example.com", username="alice"):
    client.post("/api/auth/register", json={"username": username, "email": email, "password": "correct-horse-battery"})
    login = client.post("/api/auth/login", json={"email": email, "password": "correct-horse-battery"})
    token = login.json()["access_token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    return token, me.json()["id"]


def test_dashboard_requires_auth(client):
    response = client.get("/api/dashboard")
    assert response.status_code == 401


def test_dashboard_is_honestly_empty_for_a_new_user(client):
    token, _ = register_and_login(client)

    response = client.get("/api/dashboard", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200

    data = response.json()
    assert data["statistics"] == {
        "games_played": 0,
        "wins": 0,
        "losses": 0,
        "draws": 0,
        "win_rate": 0.0,
        "sudoku_solved": 0,
    }
    assert data["ai_performance"] == {
        "avg_ai_move_time_ms": None,
        "total_ai_moves": 0,
        "avg_game_duration_seconds": None,
    }
    assert data["recent_games"] == []
    assert data["recent_sudoku"] == []


def test_dashboard_aggregates_real_match_data(client, db_session):
    token, user_id = register_and_login(client)

    db_session.add_all(
        [
            Match(user_id=user_id, game_type="chess", result="win", difficulty="medium", duration_seconds=300, ai_move_count=20, avg_ai_move_time_ms=150.0),
            Match(user_id=user_id, game_type="chess", result="loss", difficulty="hard", duration_seconds=400, ai_move_count=25, avg_ai_move_time_ms=300.0),
            Match(user_id=user_id, game_type="tictactoe", result="draw", difficulty="easy", duration_seconds=60, ai_move_count=5, avg_ai_move_time_ms=50.0),
        ]
    )
    db_session.commit()

    response = client.get("/api/dashboard", headers={"Authorization": f"Bearer {token}"})
    data = response.json()

    assert data["statistics"]["games_played"] == 3
    assert data["statistics"]["wins"] == 1
    assert data["statistics"]["losses"] == 1
    assert data["statistics"]["draws"] == 1
    assert data["statistics"]["win_rate"] == round(1 / 3, 4)

    assert data["ai_performance"]["total_ai_moves"] == 50
    assert data["ai_performance"]["avg_ai_move_time_ms"] == round((150.0 + 300.0 + 50.0) / 3, 1)

    assert len(data["recent_games"]) == 3


def test_dashboard_aggregates_real_sudoku_data(client, db_session):
    token, user_id = register_and_login(client)

    db_session.add_all(
        [
            SudokuHistory(user_id=user_id, difficulty="easy", solving_time_seconds=120, algorithm="manual", completion_status="completed"),
            SudokuHistory(user_id=user_id, difficulty="hard", solving_time_seconds=600, algorithm="csp", completion_status="abandoned"),
        ]
    )
    db_session.commit()

    response = client.get("/api/dashboard", headers={"Authorization": f"Bearer {token}"})
    data = response.json()

    # Only the completed session counts toward "solved" ...
    assert data["statistics"]["sudoku_solved"] == 1
    # ... but both still show up in recent activity.
    assert len(data["recent_sudoku"]) == 2


def test_dashboard_only_shows_the_current_users_data(client, db_session):
    token_alice, alice_id = register_and_login(client, email="alice@example.com", username="alice")
    token_bob, _bob_id = register_and_login(client, email="bob@example.com", username="bob")

    db_session.add(Match(user_id=alice_id, game_type="chess", result="win", difficulty="medium", duration_seconds=300))
    db_session.commit()

    bob_response = client.get("/api/dashboard", headers={"Authorization": f"Bearer {token_bob}"})
    assert bob_response.json()["statistics"]["games_played"] == 0

    alice_response = client.get("/api/dashboard", headers={"Authorization": f"Bearer {token_alice}"})
    assert alice_response.json()["statistics"]["games_played"] == 1
