"""
Tests for /api/sudoku/*.

test_solve_rejects_a_puzzle_with_conflicting_given_values and
test_hint_rejects_a_puzzle_with_conflicting_given_values are the
regression tests for a real bug found while writing this suite: naive
backtracking would hang (not just return a wrong answer) on a puzzle
with two conflicting given values, since neither solver checks whether
the *given* values are mutually consistent on its own. The fix is an
explicit find_conflicts() check before any solver runs — if that
regresses, these two tests would hang instead of cleanly fail, which is
itself informative.
"""

import pytest

from app.algorithms.sudoku.backtracking import solve_mrv
from app.algorithms.sudoku.csp_solver import solve_with_trace
from app.algorithms.sudoku.grid import is_solved
from app.models.sudoku_history import SudokuHistory


def register_and_login(client, email="alice@example.com", username="alice"):
    client.post("/api/auth/register", json={"username": username, "email": email, "password": "correct-horse-battery"})
    login = client.post("/api/auth/login", json={"email": email, "password": "correct-horse-battery"})
    return login.json()["access_token"]


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


CONFLICTING_PUZZLE = [[0] * 9 for _ in range(9)]
CONFLICTING_PUZZLE[0][0] = 5
CONFLICTING_PUZZLE[0][1] = 5


# --- generate -----------------------------------------------------------------


def test_generate_requires_auth(client):
    assert client.post("/api/sudoku/generate", json={"difficulty": "easy"}).status_code == 401


def test_generate_returns_a_puzzle_matching_the_requested_difficulty(client):
    token = register_and_login(client)
    response = client.post("/api/sudoku/generate", headers=auth_headers(token), json={"difficulty": "hard"})
    assert response.status_code == 200

    data = response.json()
    assert data["difficulty"] == "hard"
    assert len(data["puzzle"]) == 9
    assert all(len(row) == 9 for row in data["puzzle"])
    clue_count = sum(1 for row in data["puzzle"] for v in row if v != 0)
    assert clue_count == data["clue_count"]


def test_generate_defaults_to_medium_difficulty(client):
    token = register_and_login(client)
    response = client.post("/api/sudoku/generate", headers=auth_headers(token), json={})
    assert response.status_code == 200
    assert response.json()["difficulty"] == "medium"


# --- solve ----------------------------------------------------------------------


def test_solve_requires_auth(client):
    puzzle = [[0] * 9 for _ in range(9)]
    assert client.post("/api/sudoku/solve", json={"puzzle": puzzle}).status_code == 401


def test_solve_returns_a_correct_solution_respecting_the_given_clues(client):
    token = register_and_login(client)
    gen = client.post("/api/sudoku/generate", headers=auth_headers(token), json={"difficulty": "easy"}).json()

    response = client.post(
        "/api/sudoku/solve",
        headers=auth_headers(token),
        json={"puzzle": gen["puzzle"], "algorithm": "backtracking"},
    )
    assert response.status_code == 200
    solution = response.json()["solution"]
    assert is_solved(solution)
    for r in range(9):
        for c in range(9):
            if gen["puzzle"][r][c] != 0:
                assert solution[r][c] == gen["puzzle"][r][c]


def test_solve_with_csp_algorithm_includes_a_real_step_trace(client):
    token = register_and_login(client)
    gen = client.post("/api/sudoku/generate", headers=auth_headers(token), json={"difficulty": "medium"}).json()

    response = client.post(
        "/api/sudoku/solve",
        headers=auth_headers(token),
        json={"puzzle": gen["puzzle"], "algorithm": "csp", "include_steps": True},
    )
    data = response.json()
    assert is_solved(data["solution"])
    assert data["steps"] is not None
    assert len(data["steps"]) > 0
    assert any(step["type"] == "checking" for step in data["steps"])


def test_solve_without_include_steps_omits_the_trace(client):
    token = register_and_login(client)
    gen = client.post("/api/sudoku/generate", headers=auth_headers(token), json={"difficulty": "easy"}).json()

    response = client.post(
        "/api/sudoku/solve",
        headers=auth_headers(token),
        json={"puzzle": gen["puzzle"], "algorithm": "csp", "include_steps": False},
    )
    assert response.json()["steps"] is None


def test_solve_rejects_a_malformed_grid_shape(client):
    token = register_and_login(client)
    response = client.post(
        "/api/sudoku/solve",
        headers=auth_headers(token),
        json={"puzzle": [[0] * 8 for _ in range(9)]},  # 8 columns, not 9
    )
    assert response.status_code == 422


def test_solve_rejects_a_puzzle_with_conflicting_given_values(client):
    """Regression test for the hang described in this file's docstring."""
    token = register_and_login(client)
    response = client.post(
        "/api/sudoku/solve",
        headers=auth_headers(token),
        json={"puzzle": CONFLICTING_PUZZLE},
    )
    assert response.status_code == 400


# --- validate -------------------------------------------------------------------


def test_validate_requires_auth(client):
    grid = [[0] * 9 for _ in range(9)]
    assert client.post("/api/sudoku/validate", json={"grid": grid}).status_code == 401


def test_validate_detects_a_conflict(client):
    token = register_and_login(client)
    grid = [[0] * 9 for _ in range(9)]
    grid[0][0] = 7
    grid[0][5] = 7

    response = client.post("/api/sudoku/validate", headers=auth_headers(token), json={"grid": grid})
    data = response.json()
    assert data["valid"] is False
    assert [0, 0] in data["conflicts"]
    assert [0, 5] in data["conflicts"]
    assert data["is_solved"] is False


def test_validate_reports_a_correct_incomplete_grid_as_valid_but_not_solved(client):
    token = register_and_login(client)
    grid = [[0] * 9 for _ in range(9)]
    grid[0][0] = 1

    response = client.post("/api/sudoku/validate", headers=auth_headers(token), json={"grid": grid})
    data = response.json()
    assert data["valid"] is True
    assert data["is_complete"] is False
    assert data["is_solved"] is False


def test_validate_saves_history_when_grid_is_solved_and_tracking_fields_are_present(client, db_session):
    token = register_and_login(client)
    gen = client.post("/api/sudoku/generate", headers=auth_headers(token), json={"difficulty": "easy"}).json()
    solved = client.post(
        "/api/sudoku/solve",
        headers=auth_headers(token),
        json={"puzzle": gen["puzzle"], "algorithm": "backtracking"},
    ).json()["solution"]

    response = client.post(
        "/api/sudoku/validate",
        headers=auth_headers(token),
        json={
            "grid": solved,
            "difficulty": "easy",
            "started_at": "2026-01-01T00:00:00Z",
            "algorithm": "manual",
        },
    )
    data = response.json()
    assert data["is_solved"] is True
    assert data["history_saved"] is True

    history = db_session.query(SudokuHistory).one()
    assert history.difficulty == "easy"
    assert history.algorithm == "manual"
    assert history.completion_status == "completed"


def test_validate_does_not_save_history_without_tracking_fields(client, db_session):
    token = register_and_login(client)
    gen = client.post("/api/sudoku/generate", headers=auth_headers(token), json={"difficulty": "easy"}).json()
    solved = client.post(
        "/api/sudoku/solve",
        headers=auth_headers(token),
        json={"puzzle": gen["puzzle"], "algorithm": "backtracking"},
    ).json()["solution"]

    # No difficulty/started_at/algorithm — an incidental validate call
    # (e.g. live error-checking while the player types) shouldn't record
    # a history entry just because the grid happens to already be solved.
    response = client.post("/api/sudoku/validate", headers=auth_headers(token), json={"grid": solved})
    assert response.json()["history_saved"] is False
    assert db_session.query(SudokuHistory).count() == 0


def test_validate_does_not_save_history_for_an_incomplete_grid_even_with_tracking_fields(client, db_session):
    token = register_and_login(client)
    grid = [[0] * 9 for _ in range(9)]
    grid[0][0] = 1

    client.post(
        "/api/sudoku/validate",
        headers=auth_headers(token),
        json={"grid": grid, "difficulty": "easy", "started_at": "2026-01-01T00:00:00Z", "algorithm": "manual"},
    )
    assert db_session.query(SudokuHistory).count() == 0


# --- hint -----------------------------------------------------------------------


def test_hint_requires_auth(client):
    puzzle = [[0] * 9 for _ in range(9)]
    assert client.post("/api/sudoku/hint", json={"puzzle": puzzle, "current": puzzle}).status_code == 401


def test_hint_reveals_a_correct_cell(client):
    token = register_and_login(client)
    gen = client.post("/api/sudoku/generate", headers=auth_headers(token), json={"difficulty": "easy"}).json()
    solution = client.post(
        "/api/sudoku/solve",
        headers=auth_headers(token),
        json={"puzzle": gen["puzzle"], "algorithm": "backtracking"},
    ).json()["solution"]

    response = client.post(
        "/api/sudoku/hint",
        headers=auth_headers(token),
        json={"puzzle": gen["puzzle"], "current": gen["puzzle"]},
    )
    assert response.status_code == 200
    hint = response.json()
    assert gen["puzzle"][hint["row"]][hint["col"]] == 0  # was actually empty
    assert hint["value"] == solution[hint["row"]][hint["col"]]  # matches the true solution


def test_hint_rejects_a_puzzle_with_conflicting_given_values(client):
    """Regression test for the hang described in this file's docstring."""
    token = register_and_login(client)
    response = client.post(
        "/api/sudoku/hint",
        headers=auth_headers(token),
        json={"puzzle": CONFLICTING_PUZZLE, "current": CONFLICTING_PUZZLE},
    )
    assert response.status_code == 400


def test_hint_rejects_an_already_full_grid(client):
    token = register_and_login(client)
    gen = client.post("/api/sudoku/generate", headers=auth_headers(token), json={"difficulty": "easy"}).json()
    solution = client.post(
        "/api/sudoku/solve",
        headers=auth_headers(token),
        json={"puzzle": gen["puzzle"], "algorithm": "backtracking"},
    ).json()["solution"]

    response = client.post(
        "/api/sudoku/hint",
        headers=auth_headers(token),
        json={"puzzle": gen["puzzle"], "current": solution},
    )
    assert response.status_code == 400


def test_solving_surfaces_newly_unlocked_achievements(client):
    token = register_and_login(client)
    gen = client.post("/api/sudoku/generate", headers=auth_headers(token), json={"difficulty": "easy"}).json()
    solved = client.post(
        "/api/sudoku/solve", headers=auth_headers(token), json={"puzzle": gen["puzzle"], "algorithm": "backtracking"}
    ).json()["solution"]

    response = client.post(
        "/api/sudoku/validate",
        headers=auth_headers(token),
        json={"grid": solved, "difficulty": "easy", "started_at": "2026-01-01T00:00:00Z", "algorithm": "manual"},
    )
    data = response.json()
    assert "newly_unlocked_achievements" in data
    unlocked_keys = {a["key"] for a in data["newly_unlocked_achievements"]}
    assert "sudoku_starter" in unlocked_keys


# --- the CSP solver's step budget, and puzzles with no solution --------------------------

# A real Expert puzzle on which the CSP solver exhausts its step budget before
# finishing (found by generating puzzles until solve_with_trace truncated).
TRUNCATING_PUZZLE = [
    [0, 3, 0, 0, 0, 0, 0, 2, 9],
    [0, 0, 0, 2, 0, 0, 5, 0, 7],
    [8, 0, 0, 0, 1, 0, 0, 0, 0],
    [0, 0, 4, 0, 7, 0, 0, 0, 6],
    [0, 7, 0, 0, 0, 6, 0, 1, 0],
    [9, 0, 0, 0, 0, 0, 0, 0, 4],
    [4, 0, 0, 0, 6, 1, 0, 0, 0],
    [6, 8, 3, 0, 9, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 5, 0],
]

# Row 1 holds 1-8, and column 9 already has a 9 — so cell (1, 9) has no legal
# value at all. No two given digits clash, so this isn't caught as a conflict;
# it is simply unsolvable.
UNSOLVABLE_BUT_CONFLICT_FREE = [[1, 2, 3, 4, 5, 6, 7, 8, 0]] + [[0] * 8 + [9]] + [[0] * 9 for _ in range(7)]


def test_the_truncation_fixture_really_does_exhaust_the_csp_step_budget():
    """Guards the next test: if the step budget ever changes so this puzzle no
    longer truncates, that test would silently stop testing the fallback."""
    solution, _steps, truncated = solve_with_trace(TRUNCATING_PUZZLE)
    assert solution is None and truncated


def test_csp_falls_back_to_the_mrv_solver_when_its_own_trace_is_truncated(client):
    token = register_and_login(client)
    response = client.post(
        "/api/sudoku/solve",
        headers=auth_headers(token),
        json={"puzzle": TRUNCATING_PUZZLE, "algorithm": "csp", "include_steps": True},
    )
    data = response.json()
    assert response.status_code == 200
    assert data["truncated"] is True  # the trace was cut short...
    assert is_solved(data["solution"])  # ...but the answer is still complete and correct
    assert data["solution"] == solve_mrv(TRUNCATING_PUZZLE)
    for r in range(9):
        for c in range(9):
            if TRUNCATING_PUZZLE[r][c]:
                assert data["solution"][r][c] == TRUNCATING_PUZZLE[r][c]  # every clue preserved


@pytest.mark.parametrize("algorithm", ["backtracking", "csp"])
def test_solve_reports_a_puzzle_with_no_solution_as_a_400(client, algorithm):
    token = register_and_login(client)
    response = client.post(
        "/api/sudoku/solve", headers=auth_headers(token), json={"puzzle": UNSOLVABLE_BUT_CONFLICT_FREE, "algorithm": algorithm}
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "This puzzle has no solution."


def test_hint_reports_a_puzzle_with_no_solution_as_a_400(client):
    token = register_and_login(client)
    response = client.post(
        "/api/sudoku/hint",
        headers=auth_headers(token),
        json={"puzzle": UNSOLVABLE_BUT_CONFLICT_FREE, "current": UNSOLVABLE_BUT_CONFLICT_FREE},
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "This puzzle has no solution."


@pytest.mark.parametrize("bad_value", [10, -1])
def test_validate_rejects_cell_values_outside_0_to_9(client, bad_value):
    token = register_and_login(client)
    grid = [[0] * 9 for _ in range(9)]
    grid[4][4] = bad_value
    assert client.post("/api/sudoku/validate", headers=auth_headers(token), json={"grid": grid}).status_code == 422


def test_sudoku_history_can_be_filtered_by_difficulty(client, db_session):
    token = register_and_login(client)
    user_id = client.get("/api/auth/me", headers=auth_headers(token)).json()["id"]
    db_session.add_all(
        [
            SudokuHistory(user_id=user_id, difficulty="easy", solving_time_seconds=1, algorithm="manual", completion_status="completed"),
            SudokuHistory(user_id=user_id, difficulty="expert", solving_time_seconds=1, algorithm="manual", completion_status="completed"),
        ]
    )
    db_session.commit()
    response = client.get("/api/sudoku/history", headers=auth_headers(token), params={"difficulty": "expert"})
    assert [s["difficulty"] for s in response.json()] == ["expert"]
