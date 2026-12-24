"""A puzzle the Solve button finished is recorded in the history — but it is NOT the player's solve.

Before this was fixed, pressing Solve counted as solving the puzzle, so "Puzzle Solver" could be earned by clicking
Solve on an Expert puzzle. These tests pin the rule through the real API, across every place a solve is counted.
"""

import pytest

PASSWORD = "correct-horse-battery"
SUDOKU_ACHIEVEMENTS = {"sudoku_starter", "sudoku_master", "puzzle_solver"}


def register_and_login(client, email="alice@example.com", username="alice"):
    client.post("/api/auth/register", json={"username": username, "email": email, "password": PASSWORD})
    return client.post("/api/auth/login", json={"email": email, "password": PASSWORD}).json()["access_token"]


def headers(token):
    return {"Authorization": f"Bearer {token}"}


def finish_a_puzzle(client, token, *, algorithm, difficulty="easy"):
    """Generates a puzzle, gets its solution, and reports it finished the way the front end does."""
    puzzle = client.post("/api/sudoku/generate", headers=headers(token), json={"difficulty": difficulty}).json()["puzzle"]
    solution = client.post("/api/sudoku/solve", headers=headers(token), json={"puzzle": puzzle, "algorithm": "backtracking"}).json()["solution"]
    response = client.post(
        "/api/sudoku/validate", headers=headers(token),
        json={"grid": solution, "difficulty": difficulty, "started_at": "2026-01-01T00:00:00Z", "algorithm": algorithm},
    )
    assert response.status_code == 200
    return response.json()


def find(data, key):
    """The value of `key` wherever it sits in a nested response (so these tests don't care about the layout)."""
    if isinstance(data, dict):
        if key in data:
            return data[key]
        for value in data.values():
            found = find(value, key)
            if found is not None:
                return found
    return None


def solved_totals(client, token):
    """The same number as shown by the dashboard, the analytics page, and the profile."""
    return {
        "dashboard": client.get("/api/dashboard", headers=headers(token)).json()["statistics"]["sudoku_solved"],
        "analytics": client.get("/api/statistics", headers=headers(token)).json()["summary"]["sudoku_solved"],
        "profile": find(client.get("/api/profile", headers=headers(token)).json(), "sudoku_solved"),
    }


def unlocked_sudoku_achievements(client, token):
    achievements = client.get("/api/achievements", headers=headers(token)).json()
    return {a["key"] for a in achievements if a["unlocked"] and a["key"] in SUDOKU_ACHIEVEMENTS}


@pytest.mark.parametrize("algorithm", ["backtracking", "csp"])
def test_a_puzzle_the_solver_finished_is_recorded_but_unlocks_nothing(client, algorithm):
    token = register_and_login(client)
    result = finish_a_puzzle(client, token, algorithm=algorithm)
    assert result["is_solved"] is True
    assert result["history_saved"] is True  # the record of what happened is kept...
    assert result["newly_unlocked_achievements"] == []  # ...but it earns nothing
    assert unlocked_sudoku_achievements(client, token) == set()


@pytest.mark.parametrize("algorithm", ["backtracking", "csp"])
def test_a_solver_solve_is_not_counted_in_any_total(client, algorithm):
    token = register_and_login(client)
    finish_a_puzzle(client, token, algorithm=algorithm)
    assert solved_totals(client, token) == {"dashboard": 0, "analytics": 0, "profile": 0}


def test_the_history_still_shows_what_happened(client):
    token = register_and_login(client)
    finish_a_puzzle(client, token, algorithm="backtracking")
    history = client.get("/api/sudoku/history", headers=headers(token)).json()
    sessions = history["items"] if isinstance(history, dict) else history
    assert [(s["algorithm"], s["completion_status"]) for s in sessions] == [("backtracking", "completed")]


def test_the_players_own_solve_counts_everywhere_and_unlocks_the_achievement(client):
    token = register_and_login(client)
    result = finish_a_puzzle(client, token, algorithm="manual")
    assert {a["key"] for a in result["newly_unlocked_achievements"]} == {"sudoku_starter"}
    assert solved_totals(client, token) == {"dashboard": 1, "analytics": 1, "profile": 1}


def test_only_the_players_puzzle_counts_when_both_kinds_are_in_the_history(client):
    token = register_and_login(client)
    finish_a_puzzle(client, token, algorithm="backtracking")
    finish_a_puzzle(client, token, algorithm="manual")
    finish_a_puzzle(client, token, algorithm="csp")
    assert solved_totals(client, token) == {"dashboard": 1, "analytics": 1, "profile": 1}


def test_puzzle_solver_needs_the_player_to_solve_an_expert_puzzle_not_the_solver(client):
    token = register_and_login(client)
    machine = finish_a_puzzle(client, token, algorithm="backtracking", difficulty="expert")
    assert "puzzle_solver" not in {a["key"] for a in machine["newly_unlocked_achievements"]}
    assert "puzzle_solver" not in unlocked_sudoku_achievements(client, token)

    player = finish_a_puzzle(client, token, algorithm="manual", difficulty="expert")
    assert "puzzle_solver" in {a["key"] for a in player["newly_unlocked_achievements"]}


def test_sudoku_master_counts_ten_solves_by_the_player_not_ten_clicks_of_solve(client):
    token = register_and_login(client)
    for _ in range(10):
        finish_a_puzzle(client, token, algorithm="backtracking")
    assert "sudoku_master" not in unlocked_sudoku_achievements(client, token)
