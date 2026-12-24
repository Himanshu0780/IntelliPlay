"""
Chess game orchestration.

Stateless, same philosophy as tictactoe_service.py and sudoku_service.py:
the frontend carries the FEN (and this game's running AI-move-time
list) between requests. FEN captures the entire position — piece
placement, whose turn, castling rights, en passant target, and the
halfmove/fullmove counters — so there's nothing extra to persist
server-side between moves.

The human always plays White in this design.
"""

from datetime import datetime, timezone

import chess
from sqlalchemy.orm import Session

from app.algorithms.chess.engine import choose_ai_move
from app.models.match import Match
from app.services import achievement_service
from app.utils.timing import timed_ms


class IllegalMoveError(Exception):
    pass


def _load_board(fen: str) -> chess.Board:
    try:
        return chess.Board(fen)
    except ValueError as exc:
        raise IllegalMoveError("Invalid board position.") from exc


def _outcome(board: chess.Board) -> tuple[str, str | None]:
    """Returns (status, winner). winner is 'human' | 'ai' | None."""
    if not board.is_game_over(claim_draw=True):
        return "in_progress", None
    outcome = board.outcome(claim_draw=True)
    if outcome.termination == chess.Termination.STALEMATE:
        return "stalemate", None
    if outcome.winner is None:
        return "draw", None
    return "checkmate", "human" if outcome.winner == chess.WHITE else "ai"


def _match_result_for(winner: str | None) -> str:
    if winner == "human":
        return "win"
    if winner == "ai":
        return "loss"
    return "draw"


def _save_match(db: Session, user_id: int, result: str, difficulty: str, started_at: datetime, ai_move_times_ms: list[float]) -> list[dict]:
    duration = max(0, round((datetime.now(timezone.utc) - started_at).total_seconds()))
    avg_time = round(sum(ai_move_times_ms) / len(ai_move_times_ms), 1) if ai_move_times_ms else None

    db.add(
        Match(
            user_id=user_id,
            game_type="chess",
            opponent="AI",
            result=result,
            difficulty=difficulty,
            duration_seconds=duration,
            ai_move_count=len(ai_move_times_ms),
            avg_ai_move_time_ms=avg_time,
        )
    )
    db.commit()

    newly_unlocked = achievement_service.check_and_unlock(db, user_id)
    return [{"key": a.key, "title": a.title, "description": a.description} for a in newly_unlocked]


def new_game() -> dict:
    board = chess.Board()
    return {
        "fen": board.fen(),
        "turn": "white",
        "legal_moves": [m.uci() for m in board.legal_moves],
        "is_check": False,
        "started_at": datetime.now(timezone.utc),
    }


def play_move(
    db: Session,
    user_id: int,
    fen: str,
    move_uci: str | None,
    difficulty: str,
    started_at: datetime,
    ai_move_times_ms: list[float],
    resign: bool = False,
) -> dict:
    board = _load_board(fen)

    if resign:
        achievements = _save_match(db, user_id, "loss", difficulty, started_at, ai_move_times_ms)
        return _response(board, "resigned", "ai", None, None, None, ai_move_times_ms, achievements)

    if board.turn != chess.WHITE:
        raise IllegalMoveError("It isn't your turn.")

    try:
        move = chess.Move.from_uci(move_uci)
    except (ValueError, TypeError) as exc:
        raise IllegalMoveError("Malformed move.") from exc
    if move not in board.legal_moves:
        raise IllegalMoveError("That move is not legal in this position.")

    human_san = board.san(move)
    board.push(move)
    human_move = {"uci": move.uci(), "san": human_san}

    status, winner = _outcome(board)
    if status != "in_progress":
        achievements = _save_match(db, user_id, _match_result_for(winner), difficulty, started_at, ai_move_times_ms)
        return _response(board, status, winner, human_move, None, None, ai_move_times_ms, achievements)

    ai_move, elapsed_ms = timed_ms(choose_ai_move, board, difficulty)
    ai_san = board.san(ai_move)
    board.push(ai_move)
    ai_move_info = {"uci": ai_move.uci(), "san": ai_san}
    updated_times = [*ai_move_times_ms, elapsed_ms]

    status, winner = _outcome(board)
    achievements = []
    if status != "in_progress":
        achievements = _save_match(db, user_id, _match_result_for(winner), difficulty, started_at, updated_times)

    return _response(board, status, winner, human_move, ai_move_info, elapsed_ms, updated_times, achievements)


def undo(fen_history: list[str]) -> dict:
    for f in fen_history:
        _load_board(f)  # raises IllegalMoveError on anything unparsable

    target_fen = fen_history[-2] if len(fen_history) >= 2 else chess.STARTING_FEN
    board = chess.Board(target_fen)
    return {
        "fen": target_fen,
        "legal_moves": [m.uci() for m in board.legal_moves],
        "is_check": board.is_check(),
    }


def _response(board, status, winner, human_move, ai_move, ai_move_time_ms, ai_move_times_ms, newly_unlocked_achievements) -> dict:
    return {
        "fen": board.fen(),
        "status": status,
        "winner": winner,
        "human_move": human_move,
        "ai_move": ai_move,
        "is_check": board.is_check(),
        "legal_moves": [m.uci() for m in board.legal_moves],
        "ai_move_time_ms": ai_move_time_ms,
        "ai_move_times_ms": ai_move_times_ms,
        "newly_unlocked_achievements": newly_unlocked_achievements,
    }
