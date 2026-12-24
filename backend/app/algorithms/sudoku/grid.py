"""
Shared Sudoku grid utilities.

A grid is a 9x9 list of lists of ints, 0 meaning empty. Peer sets (every
cell sharing a row, column, or 3x3 box) are precomputed once at import
time — there are only 81 of them, and they're looked up constantly
during solving.
"""

SIZE = 9
BOX = 3


def _compute_peers(row, col):
    seen = set()
    for c in range(SIZE):
        if c != col:
            seen.add((row, c))
    for r in range(SIZE):
        if r != row:
            seen.add((r, col))
    box_row, box_col = (row // BOX) * BOX, (col // BOX) * BOX
    for r in range(box_row, box_row + BOX):
        for c in range(box_col, box_col + BOX):
            if (r, c) != (row, col):
                seen.add((r, c))
    return seen


PEERS = {(r, c): _compute_peers(r, c) for r in range(SIZE) for c in range(SIZE)}


def peers(row, col):
    return PEERS[(row, col)]


def candidates_for(grid, row, col):
    """Legal values (1-9) for an empty cell, given current placements.
    Empty set for an already-filled cell."""
    if grid[row][col] != 0:
        return set()
    used = {grid[r][c] for (r, c) in peers(row, col) if grid[r][c] != 0}
    return set(range(1, 10)) - used


def find_conflicts(grid):
    """The set of (r, c) cells that participate in a row/column/box
    duplicate — used for Validate's error highlighting."""
    conflicts = set()
    for row in range(SIZE):
        for col in range(SIZE):
            value = grid[row][col]
            if value == 0:
                continue
            for (r, c) in peers(row, col):
                if grid[r][c] == value:
                    conflicts.add((row, col))
                    conflicts.add((r, c))
    return conflicts


def empty_cells(grid):
    return [(r, c) for r in range(SIZE) for c in range(SIZE) if grid[r][c] == 0]


def is_complete(grid):
    return not empty_cells(grid)


def is_solved(grid):
    return is_complete(grid) and not find_conflicts(grid)


def copy_grid(grid):
    return [row[:] for row in grid]
