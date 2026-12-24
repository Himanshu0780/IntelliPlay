# The algorithms

IntelliPlay's opponents are **classical, inspectable algorithms** — no machine learning, no external engine — so every behaviour can be explained and every claim tested. This document says what each one does, why, how fast it is (measured), and where it is deliberately simple.

| Game | Algorithm | Code |
|---|---|---|
| Chess | Minimax with alpha-beta pruning; material + piece-square + mobility evaluation | `backend/app/algorithms/chess/` |
| Tic-Tac-Toe | Full minimax | `backend/app/algorithms/tictactoe/engine.py` |
| Sudoku (generate) | Randomised backtracking fill, then clue removal with a uniqueness check | `…/sudoku/generator.py` |
| Sudoku (solve) | Naive backtracking · backtracking with MRV · CSP with forward checking and a step trace | `…/sudoku/backtracking.py`, `csp_solver.py` |

The algorithm packages are **pure**: no database, no HTTP. The service layer (`backend/app/services/`) calls them and records the results. That is what makes them easy to test exhaustively and to benchmark.

---

## Chess

**Rules versus intelligence.** Move generation, legality (including castling, en passant, promotion), and the detection of check, checkmate, stalemate and insufficient material come from the [python-chess](https://python-chess.readthedocs.io) library. Re-implementing the rules would add risk and teach nothing about AI. **The search and the evaluation are original code.** The human always plays White; the AI plays Black.

### Search: minimax with alpha-beta pruning

Minimax assumes both players choose their best move: White picks the move that maximises the evaluation, Black the one that minimises it. The engine looks `depth` half-moves ahead (a *ply* is one player's move), scores the positions it reaches with the evaluation function, and passes the scores back up the tree.

```
minimax(position, depth, alpha, beta, maximizing):
    if depth == 0 or game over:  return evaluate(position)
    for move in ordered_moves(position):                  # captures first
        score = minimax(after(move), depth - 1, alpha, beta, not maximizing)
        update the running best, and alpha (if maximizing) or beta (if minimizing)
        if beta <= alpha:  stop looking at this node's remaining moves   # the cutoff
    return best
```

**Alpha-beta pruning** skips branches that provably cannot change the answer: if one reply already refutes a move, there is no need to see how *badly* it fails. It returns exactly the move plain minimax would, only faster — so it is used at **every** difficulty. It works best when good moves are tried first, so moves are **ordered with captures before quiet moves** (a simple rule, cheaper and cruder than ranking captures by victim and attacker value).

### Evaluation

Positions are scored in **centipawns** (100 = one pawn) from White's point of view:

| Term | Meaning |
|---|---|
| **Material** | pawn 100 · knight 320 · bishop 330 · rook 500 · queen 900 (the king isn't counted: both sides always have one) |
| **Piece-square tables** | a small bonus or penalty for *where* a piece stands (knights like the centre, pawns like to advance). Black reads the same tables mirrored vertically. These are the widely published "simplified evaluation function" values — a common baseline, not original research |
| **Mobility** *(Hard only)* | (your legal moves − the opponent's) × 2 centipawns |
| **Checkmate** | ±99,999, so it outweighs any material or positional score |
| **Stalemate, insufficient material** | 0 |

### Difficulty

Difficulty is a genuine difference in the algorithm, not a label:

| Level | Search depth | Evaluation | Randomness |
|---|---:|---|---|
| **Easy** | 1 ply | material only | **35 %** of the time it plays a random legal move instead of searching |
| **Medium** | 2 ply | material + piece-square tables | none |
| **Hard** | 3 ply | material + piece-square tables + mobility | none |

### Measured performance

*Measured with `python backend/scripts/benchmark_ai.py` on the development machine (median of 3 runs). Absolute times vary with hardware; the ratios carry over.*

| Position (Black to move) | Easy | Medium | Hard |
|---|---:|---:|---:|
| Opening, after 1.e4 | 1 ms | 27 ms | 292 ms |
| Early middlegame (Two Knights) | 1 ms | 45 ms | 490 ms |
| Busy middlegame ("Kiwipete") | 2 ms | 103 ms | 1,374 ms |

Each extra ply costs roughly 10× more time, which is why Hard stops at three. How much alpha-beta saves at Hard's depth:

| Position | Plain minimax would evaluate | Alpha-beta evaluated | Fewer |
|---|---:|---:|---:|
| Opening | 13,160 | 2,217 | 5.9× |
| Early middlegame | 30,614 | 3,004 | 10.2× |
| Busy middlegame | 86,923 | 7,073 | 12.3× |

Pruning helps most in complicated positions, where there are the most branches to cut.

### What it deliberately does *not* do

It is an **intermediate, transparent** opponent, not a competitive engine. It has **no iterative deepening, no transposition table, no quiescence search, no opening book and no endgame tables**, so it suffers from the *horizon effect* (it can't see a capture one ply past its depth). Two consequences worth knowing:

- Each root move is searched with a full alpha-beta window, which is simpler and gives an exact score for every move, but prunes less than passing the best score found so far down.
- Checkmate scores are **not adjusted for how soon the mate arrives**, so among several winning mates it plays the first it finds, not necessarily the fastest. It will not *miss* a mate inside its horizon.

Easy's randomness is deliberate: it is what makes Easy beatable by a beginner. Tests pin it down (`random.random` and `random.choice` are patched), so "Easy once missed a mate in one" is understood as designed behaviour, not a flaw.

---

## Tic-Tac-Toe

Tic-Tac-Toe is small enough to search **completely** on every move, so the engine is plain **minimax with no pruning**. Terminal scores are `10 − depth` for an AI win, `depth − 10` for a human win and `0` for a draw, which makes the AI prefer *faster* wins and *slower* losses.

Because the game is **solved** (perfect play by both sides is a draw), difficulty can't come from search depth. It comes from **randomness**: with probability 75 % (Easy), 40 % (Medium) or 0 % (Hard) the AI plays a random legal move instead of the minimax-optimal one.

**Hard never loses** — and that is *proven*, not sampled: `tests/backend/test_tictactoe_engine.py` plays the Hard AI against every possible sequence of human moves and asserts that none of them wins.

*Measured:* the AI's real first reply (after X opens) takes about **55 ms**; searching the entire game from an empty board takes about **0.6 s**, which never happens in play because the human moves first.

---

## Sudoku

A grid is a 9×9 list of lists with `0` for an empty cell. Rows, columns and 3×3 boxes must each contain 1–9 once. Each cell's 20 **peers** (the other cells in its row, column and box) are precomputed.

### Generating a puzzle with exactly one solution

1. **Fill a complete grid** by randomised backtracking: candidate digits are shuffled at each cell, which is what makes every puzzle different.
2. **Remove clues** one at a time in random order. After each removal, count the puzzle's solutions with an **early exit at 2**. If a second solution appeared, **put the clue back**. Stop at the difficulty's clue target or when every cell has been tried.

Uniqueness matters: a puzzle with two solutions makes "solved" ambiguous. The solution counter uses minimum-remaining-values ordering (below), which keeps generation fast.

| Difficulty | Target clues |
|---|---:|
| Easy | 40 |
| Medium | 32 |
| Hard | 28 |
| Expert | 24 |

Clue count is only a proxy for difficulty, so a few Expert attempts used to come out easier than promised (28 clues). The generator now **retries up to 5 times** until it lands within 2 clues of the target, and otherwise keeps the best attempt — still uniquely solvable.

*Measured, 10 puzzles per level:*

| Difficulty | Clues obtained (min / median / max) | Generation time, median / worst |
|---|---|---:|
| Easy | 40 / 40 / 40 | 27 ms / 35 ms |
| Medium | 32 / 32 / 32 | 61 ms / 68 ms |
| Hard | 28 / 28 / 28 | 105 ms / 149 ms |
| Expert | 24 / 24 / 26 | 247 ms / 764 ms |

### Solving

| Solver | Idea |
|---|---|
| **Naive backtracking** | Take the first empty cell in reading order, try 1–9, recurse, undo on failure |
| **Backtracking + MRV** | Same, but always branch on the empty cell with the **fewest remaining candidates** (*minimum remaining values*, or "fail first"), so dead ends are discovered early |
| **CSP solver** | Treats the puzzle as a constraint-satisfaction problem. Every empty cell is a variable, its domain is 1–9 minus its peers' values, **recomputed from the live board before every choice** (forward checking), with MRV ordering. It records every step so the front end can replay it |

The CSP solver's trace is a list of steps — `checking` (which cell, which candidates), `trying`, `placed`, `violation`, `backtrack`, `solved` — which the **Visualize (CSP)** button animates. A **step budget of 1,500** keeps responses bounded; if it runs out, the trace is flagged `truncated` and the service falls back to plain backtracking for a guaranteed answer (the visualisation then shows the partial trace honestly).

*Measured on the same puzzles (median):*

| Difficulty | Naive backtracking | Backtracking + MRV | CSP | CSP hit its step budget |
|---|---:|---:|---:|---:|
| Easy | 1 ms | 1.8 ms | 2 ms | 0 of 10 |
| Medium | 6 ms | 2.5 ms | 4 ms | 0 of 10 |
| Hard | 40 ms | 5.3 ms | 6 ms | 0 of 10 |
| Expert | 81 ms | 9.8 ms | 9 ms | 1 of 10 |

MRV is about **8× faster** than naive ordering on Expert puzzles. (Ten puzzles per level is a small sample: treat the medians as indicative and the budget-exhaustion rate as roughly 10 % on the hardest puzzles, not as a precise figure.)

### Hints

A hint finds the empty cell in your **current** grid with the fewest candidates — the one where you have the least room to go wrong on your own — and fills it with the correct value from the solution.

### The bug that shaped the design

Naive backtracking cannot see that two *given* cells already conflict (two 5s in one row, say). On such an input it doesn't return a wrong answer — it **never returns**. The fix is `find_conflicts()` *before* any solver runs, so a contradictory puzzle is rejected with a clear message instead of hanging the server. The MRV solver does not cure this by itself; an early assumption that it would was disproven by test (see the intentionally skipped test in `tests/backend/test_sudoku_algorithms.py`, which documents it).

---

## Reproducing these numbers

```bash
python backend/scripts/benchmark_ai.py
```

It prints the tables above. The two sample-size caveats apply: three repetitions for chess timings, ten puzzles per Sudoku level.
