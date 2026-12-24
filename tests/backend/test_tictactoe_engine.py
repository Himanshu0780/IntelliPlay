"""
Tests for the Tic-Tac-Toe Minimax engine itself (no HTTP layer).

The centerpiece is test_hard_ai_never_loses_against_any_human_strategy,
which doesn't spot-check a few scenarios — it recursively explores every
possible game where the human tries every legal move at every one of
their turns, and fails if the AI ever loses anywhere in that tree. This
is what "Hard mode should be effectively unbeatable" concretely means
for a solved game like Tic-Tac-Toe.
"""

import random

import pytest

from app.algorithms.tictactoe.engine import (
    AI,
    EMPTY,
    HUMAN,
    best_move,
    check_winner,
    choose_ai_move,
    is_full,
    legal_moves,
)


def test_check_winner_detects_all_eight_lines():
    lines = [
        (0, 1, 2), (3, 4, 5), (6, 7, 8),
        (0, 3, 6), (1, 4, 7), (2, 5, 8),
        (0, 4, 8), (2, 4, 6),
    ]
    for line in lines:
        board = [EMPTY] * 9
        for i in line:
            board[i] = AI
        winner, winning_line = check_winner(board)
        assert winner == AI
        assert set(winning_line) == set(line)


def test_check_winner_returns_none_for_no_winner():
    board = [HUMAN, AI, HUMAN, HUMAN, AI, AI, AI, HUMAN, HUMAN]
    winner, line = check_winner(board)
    assert winner is None
    assert line is None


def test_is_full():
    assert is_full([HUMAN, AI] * 4 + [HUMAN]) is True
    assert is_full([HUMAN, AI] * 4 + [EMPTY]) is False


def test_best_move_takes_an_immediate_win():
    # O,O,_ on the top row — AI should complete it rather than do anything else.
    board = [AI, AI, EMPTY, HUMAN, HUMAN, EMPTY, EMPTY, EMPTY, EMPTY]
    assert best_move(board) == 2


def test_best_move_blocks_an_immediate_human_win():
    # X,X,_ on the top row — AI must block at 2, or lose next turn.
    board = [HUMAN, HUMAN, EMPTY, AI, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY]
    assert best_move(board) == 2


def test_best_move_from_empty_board_is_center_or_a_corner():
    # Corners (0,2,6,8) and center (4) are the game-theoretically optimal
    # opening moves; edges (1,3,5,7) are not.
    move = best_move([EMPTY] * 9)
    assert move in {0, 2, 4, 6, 8}


def test_hard_difficulty_is_never_random():
    # A partially-filled board — hard is deterministic regardless of board
    # state, and this sidesteps the ~700ms cost of solving from a
    # completely empty board, which never happens in real play anyway
    # (the human always moves first, so the AI never faces 9 empty cells).
    board = [HUMAN, AI, HUMAN, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY]
    optimal = best_move(list(board))
    for _ in range(5):
        assert choose_ai_move(list(board), "hard") == optimal


def test_easy_difficulty_sometimes_deviates_from_optimal_play():
    random.seed(42)
    board = [HUMAN, AI, HUMAN, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY]
    optimal = best_move(list(board))
    moves_seen = {choose_ai_move(list(board), "easy") for _ in range(60)}
    assert moves_seen != {optimal}, "Easy should occasionally pick something other than the optimal move"


def test_hard_ai_never_loses_against_any_human_strategy():
    """Recursively explores every game where the human tries every legal
    move at each of their turns, with Hard-difficulty AI (0% randomness)
    responding optimally throughout. Fails immediately if the AI ever
    loses anywhere in that exhaustive tree."""

    def play(board):
        winner, _ = check_winner(board)
        if winner == HUMAN:
            pytest.fail(f"AI lost from a board state ending in: {board}")
        if winner == AI or is_full(board):
            return  # AI win or draw — both fine

        for move in legal_moves(board):
            after_human = list(board)
            after_human[move] = HUMAN

            winner, _ = check_winner(after_human)
            if winner == HUMAN:
                pytest.fail(f"AI lost from a board state ending in: {after_human}")
            if is_full(after_human):
                continue  # draw

            ai_move = best_move(list(after_human))
            after_ai = list(after_human)
            after_ai[ai_move] = AI
            play(after_ai)

    play([EMPTY] * 9)
