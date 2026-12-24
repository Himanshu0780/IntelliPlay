"""
Tests for /api/tictactoe/*.

The win/loss/draw scenarios use hand-constructed "one move from over"
board states rather than simulating full games — this keeps each test
focused and deterministic. Preconditions (no existing winner, correct
turn) are asserted explicitly so a mistake in constructing the fixture
board fails loudly instead of silently testing the wrong thing.
"""

from app.algorithms.tictactoe.engine import check_winner
from app.models.match import Match


def register_and_login(client, email="alice@example.com", username="alice"):
    client.post("/api/auth/register", json={"username": username, "email": email, "password": "correct-horse-battery"})
    login = client.post("/api/auth/login", json={"email": email, "password": "correct-horse-battery"})
    return login.json()["access_token"]


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def test_new_game_requires_auth(client):
    assert client.post("/api/tictactoe/game").status_code == 401


def test_new_game_returns_an_empty_board(client):
    token = register_and_login(client)
    response = client.post("/api/tictactoe/game", headers=auth_headers(token))
    assert response.status_code == 200
    data = response.json()
    assert data["board"] == [""] * 9
    assert data["current_turn"] == "human"
    assert "started_at" in data


def test_move_requires_auth(client):
    response = client.post(
        "/api/tictactoe/move",
        json={"board": [""] * 9, "position": 0, "difficulty": "medium", "started_at": "2026-01-01T00:00:00Z"},
    )
    assert response.status_code == 401


def test_move_rejects_an_occupied_cell(client):
    token = register_and_login(client)
    # A balanced, in-progress board (one X, one O) — so the ONLY thing wrong
    # with this request is that cell 0 is already taken. (An earlier version
    # sent a lone X, which was rejected as an unbalanced board before the
    # occupied-cell check ever ran: it passed, but for the wrong reason.)
    board = ["X", "", "", "", "O", "", "", "", ""]
    response = client.post(
        "/api/tictactoe/move",
        headers=auth_headers(token),
        json={"board": board, "position": 0, "difficulty": "medium", "started_at": "2026-01-01T00:00:00Z"},
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "That cell is already taken."


def test_move_rejects_a_board_with_unequal_marks(client):
    token = register_and_login(client)
    board = ["X"] + [""] * 8  # X has moved twice as often as O — can't be "waiting for X"
    response = client.post(
        "/api/tictactoe/move",
        headers=auth_headers(token),
        json={"board": board, "position": 4, "difficulty": "medium", "started_at": "2026-01-01T00:00:00Z"},
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "Invalid board state."


def test_a_normal_move_gets_an_ai_reply_and_the_game_continues(client, db_session):
    """The most common thing that happens in the game — and the one path no
    test asserted on until coverage showed it was never reached."""
    token = register_and_login(client)
    response = client.post(
        "/api/tictactoe/move",
        headers=auth_headers(token),
        json={"board": [""] * 9, "position": 4, "difficulty": "hard", "started_at": "2026-01-01T00:00:00Z"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "in_progress"
    assert data["board"][4] == "X"
    assert data["board"].count("X") == 1 and data["board"].count("O") == 1
    assert data["ai_move"] is not None and data["board"][data["ai_move"]] == "O"
    assert len(data["ai_move_times_ms"]) == 1
    assert data["winning_line"] is None
    assert data["newly_unlocked_achievements"] == []
    assert db_session.query(Match).count() == 0  # an unfinished game saves nothing


def test_move_rejects_out_of_bounds_position(client):
    token = register_and_login(client)
    response = client.post(
        "/api/tictactoe/move",
        headers=auth_headers(token),
        json={"board": [""] * 9, "position": 9, "difficulty": "medium", "started_at": "2026-01-01T00:00:00Z"},
    )
    assert response.status_code == 422  # caught by Pydantic's Field(le=8) before it even reaches the service


def test_move_rejects_a_malformed_board(client):
    token = register_and_login(client)
    response = client.post(
        "/api/tictactoe/move",
        headers=auth_headers(token),
        json={"board": ["Z"] * 9, "position": 0, "difficulty": "medium", "started_at": "2026-01-01T00:00:00Z"},
    )
    assert response.status_code == 422


def test_move_rejects_a_game_that_already_ended(client):
    token = register_and_login(client)
    # O has won, and the marks are balanced (3 X, 3 O) — the only way a
    # finished board can still look like "X to move". Everything else about
    # the request is valid, so "the game is over" is the only possible reason.
    finished_board = ["X", "X", "", "O", "O", "O", "X", "", ""]
    assert check_winner(finished_board)[0] == "O"  # sanity-check the fixture itself

    response = client.post(
        "/api/tictactoe/move",
        headers=auth_headers(token),
        json={"board": finished_board, "position": 2, "difficulty": "medium", "started_at": "2026-01-01T00:00:00Z"},
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "This game has already ended."


def test_winning_move_ends_the_game_and_saves_a_win(client, db_session):
    token = register_and_login(client)
    # X,X,_ on the top row; O has two unrelated cells. Completing position 2 wins immediately.
    board = ["X", "X", "", "O", "O", "", "", "", ""]
    assert check_winner(board) == (None, None)  # sanity-check: no winner yet

    response = client.post(
        "/api/tictactoe/move",
        headers=auth_headers(token),
        json={"board": board, "position": 2, "difficulty": "hard", "started_at": "2026-01-01T00:00:00Z"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "win"
    assert set(data["winning_line"]) == {0, 1, 2}
    assert data["ai_move"] is None  # game ended on the human's move; AI never got a turn

    match = db_session.query(Match).filter_by(game_type="tictactoe").one()
    assert match.result == "win"
    assert match.difficulty == "hard"
    assert match.ai_move_count == 0


def test_ai_wins_when_human_fails_to_block_a_threat(client, db_session):
    token = register_and_login(client)
    # O,O,_ on the middle row (positions 3,4,5) — an immediate AI win if
    # unblocked. Human plays an unrelated cell (1) instead of blocking.
    board = ["X", "", "", "O", "O", "", "X", "", ""]
    assert check_winner(board) == (None, None)

    response = client.post(
        "/api/tictactoe/move",
        headers=auth_headers(token),
        # Hard difficulty (0% randomness) guarantees the AI takes the win deterministically.
        json={"board": board, "position": 1, "difficulty": "hard", "started_at": "2026-01-01T00:00:00Z"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "loss"
    assert data["ai_move"] == 5
    assert set(data["winning_line"]) == {3, 4, 5}
    assert data["ai_move_time_ms"] is not None

    match = db_session.query(Match).filter_by(game_type="tictactoe").one()
    assert match.result == "loss"
    assert match.ai_move_count == 1
    assert match.avg_ai_move_time_ms is not None


def test_final_move_completing_a_full_board_with_no_winner_is_a_draw(client, db_session):
    token = register_and_login(client)
    # One cell (8) short of the classic draw board X O X / X O O / O X _.
    board = ["X", "O", "X", "X", "O", "O", "O", "X", ""]
    assert check_winner(board) == (None, None)

    response = client.post(
        "/api/tictactoe/move",
        headers=auth_headers(token),
        json={"board": board, "position": 8, "difficulty": "medium", "started_at": "2026-01-01T00:00:00Z"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "draw"
    assert data["ai_move"] is None  # board was already full after the human's move

    match = db_session.query(Match).filter_by(game_type="tictactoe").one()
    assert match.result == "draw"


def test_match_is_saved_for_the_authenticated_user_only(client, db_session):
    token_alice = register_and_login(client, email="alice@example.com", username="alice")
    register_and_login(client, email="bob@example.com", username="bob")

    board = ["X", "X", "", "O", "O", "", "", "", ""]
    client.post(
        "/api/tictactoe/move",
        headers=auth_headers(token_alice),
        json={"board": board, "position": 2, "difficulty": "hard", "started_at": "2026-01-01T00:00:00Z"},
    )

    match = db_session.query(Match).filter_by(game_type="tictactoe").one()
    alice = client.get("/api/auth/me", headers=auth_headers(token_alice)).json()
    assert match.user_id == alice["id"]


def test_restart_returns_a_fresh_board(client):
    token = register_and_login(client)
    response = client.post("/api/tictactoe/restart", headers=auth_headers(token))
    assert response.status_code == 200
    assert response.json()["board"] == [""] * 9


def test_winning_move_surfaces_newly_unlocked_achievements(client):
    """Regression test: response_model silently drops undeclared fields
    in Pydantic/FastAPI, so it's not enough for the service to unlock
    achievements — the schema has to declare the field too, or the
    unlock happens in the database but never reaches the client."""
    token = register_and_login(client)
    board = ["X", "X", "", "O", "O", "", "", "", ""]
    response = client.post(
        "/api/tictactoe/move",
        headers=auth_headers(token),
        json={"board": board, "position": 2, "difficulty": "hard", "started_at": "2026-01-01T00:00:00Z", "ai_move_times_ms": []},
    )
    data = response.json()
    assert "newly_unlocked_achievements" in data
    unlocked_keys = {a["key"] for a in data["newly_unlocked_achievements"]}
    assert "first_victory" in unlocked_keys
    assert all({"key", "title", "description"} <= a.keys() for a in data["newly_unlocked_achievements"])
