"""Measures the AI engines. Run from the project root:   python backend/scripts/benchmark_ai.py

Prints Markdown tables. Absolute times depend on the machine; the *ratios* (how much alpha-beta prunes, how
much deeper search costs) are what carry over. docs/ALGORITHMS.md quotes a run of this script.
"""

import os
import signal
import statistics
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")

import chess  # noqa: E402

from app.algorithms.chess import engine as chess_engine  # noqa: E402
from app.algorithms.sudoku import backtracking, csp_solver, generator  # noqa: E402
from app.algorithms.tictactoe import engine as ttt  # noqa: E402

POSITIONS = {  # all with Black to move, because the AI always plays Black
    "Opening (after 1.e4)": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
    "Early middlegame (Two Knights)": "r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4",
    "Busy middlegame (Kiwipete)": "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R b KQkq - 0 1",
}


def perft(board, depth):
    """Leaf positions a plain (unpruned) minimax would have to evaluate."""
    if depth == 0:
        return 1
    total = 0
    for move in board.legal_moves:
        board.push(move)
        total += perft(board, depth - 1)
        board.pop()
    return total


def timed(fn, repeats):
    runs = []
    for _ in range(repeats):
        start = time.perf_counter()
        result = fn()
        runs.append((time.perf_counter() - start) * 1000)
    return statistics.median(runs), max(runs), result


class Timeout(Exception):
    pass


def with_timeout(seconds, fn):
    def handler(*_):
        raise Timeout

    signal.signal(signal.SIGALRM, handler)
    signal.setitimer(signal.ITIMER_REAL, seconds)
    try:
        start = time.perf_counter()
        fn()
        return (time.perf_counter() - start) * 1000
    except Timeout:
        return None
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0)


def chess_section():
    print("### Chess: time to choose a move (median of 3, milliseconds)\n")
    print("| Position | Easy (depth 1) | Medium (depth 2) | Hard (depth 3) |\n|---|---:|---:|---:|")
    for name, fen in POSITIONS.items():
        board = chess.Board(fen)
        assert board.is_valid(), name
        cells = []
        for level in ("easy", "medium", "hard"):
            s = chess_engine.DIFFICULTY_SETTINGS[level]
            median, worst, _ = timed(lambda s=s: chess_engine.best_move(board, s["depth"], s["use_pst"], s["use_mobility"]), 3)
            cells.append(f"{median:,.0f}")
        print(f"| {name} | " + " | ".join(cells) + " |")

    print("\n### Chess: what alpha-beta saves (leaf positions evaluated at Hard's depth 3)\n")
    print("| Position | Plain minimax would evaluate | Alpha-beta evaluated | Fewer |\n|---|---:|---:|---:|")
    real_evaluate = chess_engine.evaluate
    for name, fen in POSITIONS.items():
        board = chess.Board(fen)
        calls = 0

        def counting(*args, **kwargs):
            nonlocal calls
            calls += 1
            return real_evaluate(*args, **kwargs)

        chess_engine.evaluate = counting
        try:
            chess_engine.best_move(board, 3, True, True)
        finally:
            chess_engine.evaluate = real_evaluate
        plain = perft(board, 3)
        print(f"| {name} | {plain:,} | {calls:,} | {plain / calls:.1f}x |")


def ttt_section():
    median, _, _ = timed(lambda: ttt.best_move([ttt.EMPTY] * 9), 3)
    board = [ttt.EMPTY] * 9
    board[4] = ttt.HUMAN  # the human opens in the centre; the AI (O) must reply
    reply, _, _ = timed(lambda: ttt.best_move(board[:]), 3)
    print(f"\n### Tic-Tac-Toe: full minimax, no pruning needed\n\nSearching the entire game from an empty board: **{median:,.0f} ms**. A realistic reply after X takes the centre: **{reply:,.1f} ms**.")


def sudoku_section(samples=10):
    print(f"\n### Sudoku: generating a puzzle with a guaranteed unique solution ({samples} puzzles per level)\n")
    print("| Difficulty | Target clues | Clues obtained (min / median / max) | Generation time, median / worst (ms) |\n|---|---:|---|---:|")
    puzzles = {}
    for level, target in generator.DIFFICULTY_TARGET_CLUES.items():
        times, clues, made = [], [], []
        for _ in range(samples):
            start = time.perf_counter()
            puzzle, solution = generator.generate(level)
            times.append((time.perf_counter() - start) * 1000)
            clues.append(sum(1 for row in puzzle for v in row if v))
            made.append((puzzle, solution))
        puzzles[level] = made
        print(f"| {level.title()} | {target} | {min(clues)} / {statistics.median(clues):.0f} / {max(clues)} | {statistics.median(times):,.0f} / {max(times):,.0f} |")

    print("\n### Sudoku: solving the same puzzles with each solver (median ms; 5-second cap)\n")
    print("| Difficulty | Naive backtracking | Backtracking + MRV | CSP (forward checking + MRV) | CSP needed the fallback |\n|---|---:|---:|---:|---:|")
    for level, made in puzzles.items():
        naive, mrv, csp, fallbacks = [], [], [], 0
        for puzzle, _ in made:
            naive.append(with_timeout(5, lambda p=puzzle: backtracking.solve(p)))
            mrv.append(with_timeout(5, lambda p=puzzle: backtracking.solve_mrv(p)))
            started = time.perf_counter()
            _, _, truncated = csp_solver.solve_with_trace(puzzle)
            csp.append((time.perf_counter() - started) * 1000)
            fallbacks += truncated
        timeouts = sum(1 for t in naive if t is None)
        done = [t for t in naive if t is not None]
        naive_cell = (f"{statistics.median(done):,.0f}" if done else "—") + (f" ({timeouts} over 5 s)" if timeouts else "")
        print(f"| {level.title()} | {naive_cell} | {statistics.median([t for t in mrv if t is not None]):,.1f} | {statistics.median(csp):,.0f} | {fallbacks} of {len(made)} |")


if __name__ == "__main__":
    chess_section()
    ttt_section()
    sudoku_section()
