"""
Tests for the chess evaluation function and Minimax/Alpha-Beta engine
(no HTTP layer).

Board positions here are either well-known chess facts (the starting
position is exactly symmetric) or constructed with just enough pieces
to verify programmatically (via board.legal_moves / is_check, not by
manually reasoning through a full position) — a full hand-written FEN
turned out to be wrong during development (an intended "free capture"
wasn't even a legal move), so positions are kept minimal and their
key properties are asserted directly rather than assumed.
"""

import math
import random

import chess
import pytest

from app.algorithms.chess.engine import DIFFICULTY_SETTINGS, _minimax, best_move, choose_ai_move
from app.algorithms.chess.evaluation import evaluate


def two_king_position(white_piece, white_square, black_piece, black_square, turn=chess.WHITE):
    board = chess.Board(None)
    board.set_piece_at(chess.E1, chess.Piece(chess.KING, chess.WHITE))
    board.set_piece_at(chess.E8, chess.Piece(chess.KING, chess.BLACK))
    if white_piece:
        board.set_piece_at(white_square, chess.Piece(white_piece, chess.WHITE))
    if black_piece:
        board.set_piece_at(black_square, chess.Piece(black_piece, chess.BLACK))
    board.turn = turn
    return board


# --- evaluation.py --------------------------------------------------------------


def test_starting_position_is_exactly_symmetric():
    board = chess.Board()
    assert evaluate(board, use_piece_square_tables=False) == 0
    assert evaluate(board, use_piece_square_tables=True) == 0


def test_material_advantage_is_scored_positively_for_white():
    # White has an extra queen relative to the start position.
    board = chess.Board("rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1")
    assert evaluate(board, use_piece_square_tables=False) > 800  # roughly a queen's worth


def test_checkmate_is_scored_as_decisive():
    board = chess.Board()
    for uci in ["f2f3", "e7e5", "g2g4", "d8h4"]:  # fool's mate
        board.push(chess.Move.from_uci(uci))
    assert board.is_checkmate()
    assert evaluate(board) < -50000  # white (to move, and mated) is losing decisively


def test_stalemate_is_scored_as_a_draw():
    board = chess.Board("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1")
    assert board.is_stalemate()
    assert evaluate(board) == 0


# --- engine.py: alpha-beta correctness -------------------------------------------


def _plain_minimax(board, depth, maximizing, use_pst=True):
    """Unpruned reference implementation, used only to cross-check that
    alpha-beta produces identical scores — it must, by the fundamental
    correctness property of alpha-beta pruning, but this is verified
    directly rather than assumed."""
    if depth == 0 or board.is_game_over():
        return evaluate(board, use_pst)
    scores = []
    for move in board.legal_moves:
        board.push(move)
        scores.append(_plain_minimax(board, depth - 1, not maximizing, use_pst))
        board.pop()
    return max(scores) if maximizing else min(scores)


@pytest.mark.parametrize(
    "fen",
    [
        chess.STARTING_FEN,
        "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
        "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
    ],
)
def test_alpha_beta_matches_plain_minimax(fen):
    maximizing = chess.Board(fen).turn == chess.WHITE
    plain = _plain_minimax(chess.Board(fen), 2, maximizing)
    pruned = _minimax(chess.Board(fen), 2, -math.inf, math.inf, maximizing, True, False)
    assert plain == pruned


# --- engine.py: tactical sanity checks -------------------------------------------


def test_ai_takes_a_genuinely_free_piece():
    # Queen can capture an undefended knight far from the black king —
    # verified safe afterward (no black move can recapture on that square).
    board = two_king_position(chess.QUEEN, chess.A4, chess.KNIGHT, chess.A5)
    capture = chess.Move.from_uci("a4a5")
    assert capture in board.legal_moves

    after = chess.Board(board.fen())
    after.push(capture)
    assert not any(m.to_square == chess.A5 for m in after.legal_moves)  # queen is safe

    assert best_move(chess.Board(board.fen()), depth=1, use_pst=False) == capture
    assert best_move(chess.Board(board.fen()), depth=2, use_pst=True) == capture


def test_ai_avoids_a_capture_that_loses_more_material_than_it_gains():
    """
    This position was discovered by accident during development: a queen
    capturing a knight on d7 gives check, but walks into a square the
    black king can immediately recapture on (Kxd7) — netting Black a
    queen for a knight. A search with any lookahead should avoid this
    "poisoned" capture even though it looks like free material one ply
    deep. Depth 2+ should see it.
    """
    board = two_king_position(chess.QUEEN, chess.D4, chess.KNIGHT, chess.D7)
    poisoned_capture = chess.Move.from_uci("d4d7")
    assert poisoned_capture in board.legal_moves

    after = chess.Board(board.fen())
    after.push(poisoned_capture)
    assert chess.Move.from_uci("e8d7") in after.legal_moves  # king recaptures the queen

    depth2_choice = best_move(chess.Board(board.fen()), depth=2, use_pst=False)
    assert depth2_choice != poisoned_capture


def test_hard_is_never_random():
    board = two_king_position(chess.QUEEN, chess.A4, chess.KNIGHT, chess.A5)
    capture = chess.Move.from_uci("a4a5")
    for _ in range(5):
        assert choose_ai_move(chess.Board(board.fen()), "hard") == capture


def test_easy_randomness_rate_is_close_to_configured():
    board = two_king_position(chess.QUEEN, chess.A4, chess.KNIGHT, chess.A5)
    capture = chess.Move.from_uci("a4a5")
    expected_take_rate = 1 - DIFFICULTY_SETTINGS["easy"]["randomness"]

    trials = 200
    took_it = sum(1 for _ in range(trials) if choose_ai_move(chess.Board(board.fen()), "easy") == capture)
    observed_rate = took_it / trials

    assert abs(observed_rate - expected_take_rate) < 0.15  # generous margin for a 200-sample estimate


def test_difficulty_settings_use_increasing_depth():
    depths = [DIFFICULTY_SETTINGS[d]["depth"] for d in ("easy", "medium", "hard")]
    assert depths == sorted(depths)
    assert depths[0] < depths[-1]


# --- taking a checkmate in one ---------------------------------------------------------

# 1.f3 e5 2.g4?? — after which Black has the fastest mate in chess, Qh4#.
FOOLS_MATE_FEN = "rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2"


def board_after_the_blunder():
    board = chess.Board(FOOLS_MATE_FEN)
    board.push_uci("g2g4")
    return board


@pytest.mark.parametrize("difficulty", ["medium", "hard"])
def test_medium_and_hard_always_take_a_checkmate_in_one(difficulty):
    board = board_after_the_blunder()
    assert board.san(choose_ai_move(board, difficulty)) == "Qh4#"


def test_easy_also_sees_a_mate_in_one_whenever_it_is_not_playing_randomly(monkeypatch):
    # Easy plays a random legal move some of the time on purpose (so a lone
    # sample can miss a mate and look like a blind spot — it isn't one). With
    # the dice pinned above that threshold it is searching, and it finds it.
    monkeypatch.setattr(random, "random", lambda: 0.99)
    board = board_after_the_blunder()
    assert board.san(choose_ai_move(board, "easy")) == "Qh4#"


def test_easy_plays_a_random_legal_move_when_its_randomness_triggers(monkeypatch):
    monkeypatch.setattr(random, "random", lambda: 0.0)  # below any randomness threshold
    monkeypatch.setattr(random, "choice", lambda moves: moves[-1])
    board = board_after_the_blunder()
    assert choose_ai_move(board, "easy") == list(board.legal_moves)[-1]


def test_only_easy_is_random():
    assert 0 < DIFFICULTY_SETTINGS["easy"]["randomness"] < 1
    assert DIFFICULTY_SETTINGS["medium"]["randomness"] == 0
    assert DIFFICULTY_SETTINGS["hard"]["randomness"] == 0
