"""
Tests for /api/chess/*.

Checkmate and stalemate fixtures were verified directly against
python-chess before being used here (see the scratch verification that
preceded this file) rather than trusted from memory — a stalemate
pattern assumed correct from memory turned out not to actually be one
when checked.
"""

import chess

from app.models.match import Match

STARTING_FEN = chess.STARTING_FEN


def register_and_login(client, email="alice@example.com", username="alice"):
    client.post("/api/auth/register", json={"username": username, "email": email, "password": "correct-horse-battery"})
    login = client.post("/api/auth/login", json={"email": email, "password": "correct-horse-battery"})
    return login.json()["access_token"]


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


def base_move_payload(fen, move, difficulty="easy"):
    return {
        "fen": fen,
        "move": move,
        "difficulty": difficulty,
        "started_at": "2026-01-01T00:00:00Z",
        "ai_move_times_ms": [],
    }


# --- game -------------------------------------------------------------------------


def test_new_game_requires_auth(client):
    assert client.post("/api/chess/game").status_code == 401


def test_new_game_returns_the_starting_position(client):
    token = register_and_login(client)
    response = client.post("/api/chess/game", headers=auth_headers(token))
    assert response.status_code == 200

    data = response.json()
    assert data["fen"] == STARTING_FEN
    assert data["turn"] == "white"
    assert data["is_check"] is False
    assert len(data["legal_moves"]) == 20  # the well-known count of legal opening moves


# --- move -----------------------------------------------------------------------


def test_move_requires_auth(client):
    assert client.post("/api/chess/move", json=base_move_payload(STARTING_FEN, "e2e4")).status_code == 401


def test_legal_move_gets_an_ai_response(client):
    token = register_and_login(client)
    response = client.post("/api/chess/move", headers=auth_headers(token), json=base_move_payload(STARTING_FEN, "e2e4"))
    assert response.status_code == 200

    data = response.json()
    assert data["status"] == "in_progress"
    assert data["human_move"] == {"uci": "e2e4", "san": "e4"}
    assert data["ai_move"] is not None
    assert data["ai_move_time_ms"] is not None
    assert len(data["ai_move_times_ms"]) == 1
    board_after = chess.Board(data["fen"])
    assert board_after.fullmove_number >= 1


def test_move_rejects_an_illegal_move(client):
    token = register_and_login(client)
    response = client.post("/api/chess/move", headers=auth_headers(token), json=base_move_payload(STARTING_FEN, "e2e5"))
    assert response.status_code == 400


def test_move_rejects_a_malformed_move_string(client):
    token = register_and_login(client)
    response = client.post("/api/chess/move", headers=auth_headers(token), json=base_move_payload(STARTING_FEN, "not-a-move"))
    assert response.status_code == 400


def test_move_rejects_playing_out_of_turn(client):
    token = register_and_login(client)
    black_to_move_fen = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"
    response = client.post(
        "/api/chess/move", headers=auth_headers(token), json=base_move_payload(black_to_move_fen, "e7e5")
    )
    assert response.status_code == 400


def test_human_checkmate_ends_the_game_and_saves_a_win(client, db_session):
    token = register_and_login(client)
    # Scholar's Mate, one move from completion — verified directly
    # against python-chess before being used here.
    fen = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4"
    response = client.post("/api/chess/move", headers=auth_headers(token), json=base_move_payload(fen, "h5f7"))
    assert response.status_code == 200

    data = response.json()
    assert data["status"] == "checkmate"
    assert data["winner"] == "human"
    assert data["is_check"] is True
    assert data["ai_move"] is None  # game ended on the human's move
    assert data["legal_moves"] == []

    match = db_session.query(Match).filter_by(game_type="chess").one()
    assert match.result == "win"


def test_stalemate_ends_the_game_and_saves_a_draw(client, db_session):
    token = register_and_login(client)
    # Verified directly against python-chess: Qb3-b6 stalemates Black's
    # lone king on a8.
    fen = "k7/8/2K5/8/8/1Q6/8/8 w - - 0 1"
    response = client.post("/api/chess/move", headers=auth_headers(token), json=base_move_payload(fen, "b3b6"))
    assert response.status_code == 200

    data = response.json()
    assert data["status"] == "stalemate"
    assert data["winner"] is None

    match = db_session.query(Match).filter_by(game_type="chess").one()
    assert match.result == "draw"


def test_resign_ends_the_game_as_a_loss_without_requiring_a_move(client, db_session):
    token = register_and_login(client)
    payload = {
        "fen": STARTING_FEN,
        "difficulty": "easy",
        "started_at": "2026-01-01T00:00:00Z",
        "ai_move_times_ms": [],
        "resign": True,
    }
    response = client.post("/api/chess/move", headers=auth_headers(token), json=payload)
    assert response.status_code == 200

    data = response.json()
    assert data["status"] == "resigned"
    assert data["winner"] == "ai"

    match = db_session.query(Match).filter_by(game_type="chess").one()
    assert match.result == "loss"


def test_match_is_saved_for_the_authenticated_user_only(client, db_session):
    token_alice = register_and_login(client, email="alice@example.com", username="alice")
    register_and_login(client, email="bob@example.com", username="bob")

    fen = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4"
    client.post("/api/chess/move", headers=auth_headers(token_alice), json=base_move_payload(fen, "h5f7"))

    match = db_session.query(Match).filter_by(game_type="chess").one()
    alice = client.get("/api/auth/me", headers=auth_headers(token_alice)).json()
    assert match.user_id == alice["id"]


# --- undo -----------------------------------------------------------------------


def test_undo_requires_auth(client):
    assert client.post("/api/chess/undo", json={"fen_history": []}).status_code == 401


def test_undo_with_no_history_returns_the_starting_position(client):
    token = register_and_login(client)
    response = client.post("/api/chess/undo", headers=auth_headers(token), json={"fen_history": []})
    assert response.status_code == 200
    assert response.json()["fen"] == STARTING_FEN


def test_undo_reverts_to_the_position_before_the_last_round(client):
    token = register_and_login(client)
    first_fen = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"
    second_fen = "rnbqkbnr/pppppppp/8/8/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2"

    response = client.post(
        "/api/chess/undo", headers=auth_headers(token), json={"fen_history": [first_fen, second_fen]}
    )
    assert response.status_code == 200
    assert response.json()["fen"] == first_fen


def test_undo_rejects_an_invalid_fen_in_history(client):
    token = register_and_login(client)
    response = client.post(
        "/api/chess/undo", headers=auth_headers(token), json={"fen_history": ["not a real fen"]}
    )
    assert response.status_code == 400


# --- restart --------------------------------------------------------------------


def test_restart_returns_a_fresh_starting_position(client):
    token = register_and_login(client)
    response = client.post("/api/chess/restart", headers=auth_headers(token))
    assert response.status_code == 200
    assert response.json()["fen"] == STARTING_FEN


def test_checkmate_surfaces_newly_unlocked_achievements(client):
    token = register_and_login(client)
    fen = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4"
    response = client.post("/api/chess/move", headers=auth_headers(token), json=base_move_payload(fen, "h5f7"))
    data = response.json()
    assert "newly_unlocked_achievements" in data
    unlocked_keys = {a["key"] for a in data["newly_unlocked_achievements"]}
    assert "first_victory" in unlocked_keys
    assert "chess_beginner" in unlocked_keys


def test_the_ai_can_checkmate_the_human_and_it_is_recorded_as_a_loss(client, db_session):
    # 1.f3 e5 2.g4?? Qh4# — Medium and Hard always find the mate (Easy does so
    # only when it isn't in its random mode, so it would make this flaky).
    token = register_and_login(client)
    fen = "rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2"
    payload = {**base_move_payload(fen, "g2g4"), "difficulty": "medium"}
    response = client.post("/api/chess/move", headers=auth_headers(token), json=payload)

    data = response.json()
    assert response.status_code == 200
    assert data["status"] == "checkmate" and data["winner"] == "ai"
    assert data["human_move"]["san"] == "g4" and data["ai_move"]["san"] == "Qh4#"
    match = db_session.query(Match).one()
    assert (match.game_type, match.result) == ("chess", "loss")


def test_a_capture_that_leaves_insufficient_material_ends_the_game_as_a_draw(client, db_session):
    # White's bishop takes Black's last pawn, leaving king + bishop against a
    # bare king — which no one can win. A draw that is neither stalemate nor
    # checkmate, so it exercises the plain "draw" outcome.
    token = register_and_login(client)
    response = client.post(
        "/api/chess/move", headers=auth_headers(token), json=base_move_payload("7k/8/8/8/8/8/4p3/K4B2 w - - 0 1", "f1e2")
    )
    data = response.json()
    assert response.status_code == 200
    assert data["status"] == "draw" and data["winner"] is None
    assert db_session.query(Match).one().result == "draw"
