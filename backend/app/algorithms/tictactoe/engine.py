"""
Tic-Tac-Toe Minimax engine.

Difficulty is expressed through move randomness rather than search
depth: the full game tree is only ~9! nodes, small enough to search
completely on every move (about 55 ms for the AI's real first reply,
about 0.6 s from an empty board, measured with
backend/scripts/benchmark_ai.py) — so limiting search depth wouldn't
meaningfully weaken play the way it does in Chess.
Instead, each difficulty sets a probability of ignoring the minimax-
optimal move in favor of a random legal one. Hard uses 0% randomness,
so play is always optimal — Tic-Tac-Toe is a solved game (a forced
draw with perfect play from both sides), which is exactly why Hard is
"effectively unbeatable": a human can force a draw against it, but
never a win. See tests/backend/test_tictactoe_engine.py for an
exhaustive proof, not just a spot-check.
"""

import math
import random

HUMAN = "X"
AI = "O"
EMPTY = ""

WINNING_LINES = (
    (0, 1, 2), (3, 4, 5), (6, 7, 8),  # rows
    (0, 3, 6), (1, 4, 7), (2, 5, 8),  # columns
    (0, 4, 8), (2, 4, 6),             # diagonals
)

RANDOMNESS_BY_DIFFICULTY = {
    "easy": 0.75,
    "medium": 0.40,
    "hard": 0.0,
}


def check_winner(board):
    """Returns (winning_mark, winning_line) or (None, None)."""
    for line in WINNING_LINES:
        a, b, c = line
        if board[a] != EMPTY and board[a] == board[b] == board[c]:
            return board[a], line
    return None, None


def is_full(board):
    return EMPTY not in board


def legal_moves(board):
    return [i for i, cell in enumerate(board) if cell == EMPTY]


def _minimax(board, depth, is_ai_turn):
    winner, _ = check_winner(board)
    if winner == AI:
        return 10 - depth
    if winner == HUMAN:
        return depth - 10
    if is_full(board):
        return 0

    if is_ai_turn:
        best = -math.inf
        for i in legal_moves(board):
            board[i] = AI
            best = max(best, _minimax(board, depth + 1, False))
            board[i] = EMPTY
        return best
    else:
        best = math.inf
        for i in legal_moves(board):
            board[i] = HUMAN
            best = min(best, _minimax(board, depth + 1, True))
            board[i] = EMPTY
        return best


def best_move(board):
    """The minimax-optimal move for the AI (O) to play on this board."""
    best_score = -math.inf
    move = None
    for i in legal_moves(board):
        board[i] = AI
        score = _minimax(board, 1, False)
        board[i] = EMPTY
        if score > best_score:
            best_score = score
            move = i
    return move


def choose_ai_move(board, difficulty):
    """Picks the AI's move for this board, respecting difficulty."""
    randomness = RANDOMNESS_BY_DIFFICULTY.get(difficulty, 0.0)
    if randomness and random.random() < randomness:
        return random.choice(legal_moves(board))
    return best_move(board)
