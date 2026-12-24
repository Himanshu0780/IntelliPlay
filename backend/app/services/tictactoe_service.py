"""
Tic-Tac-Toe game orchestration: validates the human's move, applies it,
checks for game-over, and if the game continues, times and applies the
AI's response. When the game concludes (win/loss/draw), a Match row is
written — this is the first place in the app that actually writes to
the matches table Phase 5's dashboard reads from.

Stateless by design: the frontend carries the board (and a running list
of this game's AI move times) between requests rather than the backend
tracking an in-progress "game" resource server-side. Tic-Tac-Toe is
short and single-player-vs-AI, so there's no reconnection/multiplayer
need that would justify the extra complexity of server-side sessions.
"""

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.algorithms.tictactoe.engine import AI, EMPTY, HUMAN, check_winner, choose_ai_move, is_full
from app.models.match import Match
from app.services import achievement_service
from app.utils.timing import timed_ms


class IllegalMoveError(Exception):
    pass


def _validate_board(board: list[str]) -> None:
    if len(board) != 9 or any(cell not in (EMPTY, HUMAN, AI) for cell in board):
        raise IllegalMoveError("Invalid board state.")

    x_count, o_count = board.count(HUMAN), board.count(AI)
    if x_count != o_count:
        # The human always moves via this endpoint, so an incoming board
        # should always be "waiting for X" — equal counts.
        raise IllegalMoveError("Invalid board state.")

    winner, _ = check_winner(board)
    if winner is not None or is_full(board):
        raise IllegalMoveError("This game has already ended.")


def _apply_human_move(board: list[str], position: int) -> list[str]:
    if not 0 <= position <= 8:
        raise IllegalMoveError("Move is out of bounds.")
    if board[position] != EMPTY:
        raise IllegalMoveError("That cell is already taken.")
    new_board = list(board)
    new_board[position] = HUMAN
    return new_board


def _save_match(db: Session, user_id: int, result: str, difficulty: str, started_at: datetime, ai_move_times_ms: list[float]) -> list[dict]:
    duration = max(0, round((datetime.now(timezone.utc) - started_at).total_seconds()))
    avg_time = round(sum(ai_move_times_ms) / len(ai_move_times_ms), 1) if ai_move_times_ms else None

    db.add(
        Match(
            user_id=user_id,
            game_type="tictactoe",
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


def play_move(
    db: Session,
    user_id: int,
    board: list[str],
    position: int,
    difficulty: str,
    started_at: datetime,
    ai_move_times_ms: list[float],
) -> dict:
    _validate_board(board)
    board = _apply_human_move(board, position)

    winner, line = check_winner(board)
    if winner == HUMAN:
        achievements = _save_match(db, user_id, "win", difficulty, started_at, ai_move_times_ms)
        return _response(board, "win", line, None, None, ai_move_times_ms, achievements)
    if is_full(board):
        achievements = _save_match(db, user_id, "draw", difficulty, started_at, ai_move_times_ms)
        return _response(board, "draw", None, None, None, ai_move_times_ms, achievements)

    ai_position, elapsed_ms = timed_ms(choose_ai_move, list(board), difficulty)
    board = list(board)
    board[ai_position] = AI
    updated_times = [*ai_move_times_ms, elapsed_ms]

    winner, line = check_winner(board)
    if winner == AI:
        achievements = _save_match(db, user_id, "loss", difficulty, started_at, updated_times)
        return _response(board, "loss", line, ai_position, elapsed_ms, updated_times, achievements)

    # There is deliberately no "the AI filled the board, so it's a draw" case:
    # the human always moves on an odd number of marks, so after the AI's
    # reply the board holds an even number (at most 8) and can never be full.
    # A draw can only be completed by the human's own final move, handled above.
    return _response(board, "in_progress", None, ai_position, elapsed_ms, updated_times, [])


def _response(board, status, winning_line, ai_move, ai_move_time_ms, ai_move_times_ms, newly_unlocked_achievements) -> dict:
    return {
        "board": board,
        "status": status,
        "winning_line": list(winning_line) if winning_line else None,
        "ai_move": ai_move,
        "ai_move_time_ms": ai_move_time_ms,
        "ai_move_times_ms": ai_move_times_ms,
        "newly_unlocked_achievements": newly_unlocked_achievements,
    }
