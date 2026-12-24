"""
Minimax search with Alpha-Beta pruning.

Alpha-beta doesn't change which move is chosen versus plain minimax —
it's a pure performance optimization (it prunes branches that provably
can't affect the result) — so it's applied at every difficulty rather
than reserved for Hard. What actually differentiates difficulty is
search depth and evaluation complexity (see DIFFICULTY_SETTINGS), plus
Easy's added move randomness, matching the "shallow search, simplified
evaluation, optional controlled randomness" vs "deeper search, stronger
evaluation" split the brief describes.

Move ordering (captures searched before quiet moves) is a standard,
simple technique that measurably improves how many branches alpha-beta
can prune, since strong moves are more likely to be tried early.
"""

import math
import random

import chess

from app.algorithms.chess.evaluation import evaluate

DIFFICULTY_SETTINGS = {
    "easy": {"depth": 1, "use_pst": False, "use_mobility": False, "randomness": 0.35},
    "medium": {"depth": 2, "use_pst": True, "use_mobility": False, "randomness": 0.0},
    "hard": {"depth": 3, "use_pst": True, "use_mobility": True, "randomness": 0.0},
}


def _ordered_moves(board):
    """Captures first (favors alpha-beta pruning efficiency), then quiet moves."""
    moves = list(board.legal_moves)
    moves.sort(key=lambda m: 0 if board.is_capture(m) else 1)
    return moves


def _minimax(board, depth, alpha, beta, maximizing, use_pst, use_mobility):
    if depth == 0 or board.is_game_over():
        return evaluate(board, use_pst, use_mobility)

    if maximizing:
        best = -math.inf
        for move in _ordered_moves(board):
            board.push(move)
            best = max(best, _minimax(board, depth - 1, alpha, beta, False, use_pst, use_mobility))
            board.pop()
            alpha = max(alpha, best)
            if beta <= alpha:
                break  # alpha-beta cutoff
        return best
    else:
        best = math.inf
        for move in _ordered_moves(board):
            board.push(move)
            best = min(best, _minimax(board, depth - 1, alpha, beta, True, use_pst, use_mobility))
            board.pop()
            beta = min(beta, best)
            if beta <= alpha:
                break
        return best


def best_move(board, depth, use_pst=True, use_mobility=False):
    """The Minimax-optimal move for the side to move on this board."""
    maximizing = board.turn == chess.WHITE
    best_score = -math.inf if maximizing else math.inf
    chosen = None

    for move in _ordered_moves(board):
        board.push(move)
        score = _minimax(board, depth - 1, -math.inf, math.inf, not maximizing, use_pst, use_mobility)
        board.pop()

        if maximizing and score > best_score:
            best_score, chosen = score, move
        elif not maximizing and score < best_score:
            best_score, chosen = score, move

    return chosen


def choose_ai_move(board, difficulty):
    """Picks the AI's move for this board, respecting difficulty."""
    settings = DIFFICULTY_SETTINGS.get(difficulty, DIFFICULTY_SETTINGS["medium"])

    if settings["randomness"] and random.random() < settings["randomness"]:
        return random.choice(list(board.legal_moves))

    return best_move(board, settings["depth"], settings["use_pst"], settings["use_mobility"])
