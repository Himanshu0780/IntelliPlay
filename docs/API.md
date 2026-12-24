# IntelliPlay API reference

> **Generated** from the application's OpenAPI description by `backend/scripts/generate_api_docs.py` — do not edit by hand.
> A backend test fails if this file is out of date. When the API changes, run the script and commit the result.

27 endpoints. The interactive version lives at `/docs` on a running server (unless `ENABLE_DOCS=false`).

## Conventions

- **Base address:** `http://localhost:8000` in development. All routes except `/` are under `/api`.
- **Authentication:** sign in with `POST /api/auth/login`, then send `Authorization: Bearer <access_token>` on every request marked *Bearer token*. A token stops working when it expires, **or when the account's password is changed** (that signs every other device out).
- **Errors** are JSON: `{"detail": "…"}` (validation errors, `422`, carry a list instead). A wrong *current* password on change-password is a `400`, deliberately not a `401`, because the app signs you out on any `401`.
- **Rate limits:** sign-in, registration and change-password answer `429 Too Many Requests` with a `Retry-After` header (seconds) when called too often. See `docs/DEPLOYMENT.md` and `backend/.env.example`.
- **A database outage** answers `503` rather than crashing.
- **Game APIs are stateless:** the client sends the whole position (FEN for chess, the board for Tic-Tac-Toe, the grid for Sudoku) with each request, and the server only records *results*.

## Contents

- [Service](#service) — 1 endpoint
- [Health](#health) — 1 endpoint
- [Accounts and sessions](#accounts-and-sessions) — 4 endpoints
- [Dashboard](#dashboard) — 1 endpoint
- [Analytics](#analytics) — 1 endpoint
- [Profile](#profile) — 2 endpoints
- [Achievements](#achievements) — 1 endpoint
- [Match history](#match-history) — 1 endpoint
- [Settings](#settings) — 3 endpoints
- [Tic-Tac-Toe](#tic-tac-toe) — 3 endpoints
- [Sudoku](#sudoku) — 5 endpoints
- [Chess](#chess) — 4 endpoints

## Service

### `GET /`

Root.

**Auth:** none (public)

**Responses**

- `200` Successful Response

## Health

### `GET /api/health`

Health Check.

**Auth:** none (public)

**Responses**

- `200` Successful Response

## Accounts and sessions

### `POST /api/auth/change-password`

Change the current user's password.

**Auth:** Bearer token required

**Request body** — `ChangePasswordRequest`

| Field | Type | Required | Notes |
|---|---|---|---|
| `current_password` | string | yes |  |
| `new_password` | string | yes | min length `8`; max length `72` |

**Responses**

- `200` Successful Response — `Token`
- `400` The current password is wrong, or the new one is the same as the old one.
- `401` Missing, invalid, or expired token.
- `422` The new password is too short, or over 72 bytes.
- `429` Too many attempts; wait for the time in Retry-After.

`Token`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `access_token` | string | yes |  |
| `token_type` | string | no | default `bearer` |

### `POST /api/auth/login`

Exchange email + password for a JWT.

**Auth:** none (public)

**Request body** — `UserLogin`

| Field | Type | Required | Notes |
|---|---|---|---|
| `email` | string (email) | yes |  |
| `password` | string | yes |  |

**Responses**

- `200` Successful Response — `Token`
- `401` Incorrect email or password.
- `429` Too many sign-in attempts; wait for the time in Retry-After.
- `422` Validation Error

`Token`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `access_token` | string | yes |  |
| `token_type` | string | no | default `bearer` |

### `GET /api/auth/me`

Get the currently authenticated user.

**Auth:** Bearer token required

**Responses**

- `200` Successful Response — `UserResponse`
- `401` Missing, invalid, or expired token.

`UserResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | integer | yes |  |
| `username` | string | yes |  |
| `email` | string (email) | yes |  |
| `created_at` | string (date-time) | yes |  |

### `POST /api/auth/register`

Register a new account.

**Auth:** none (public)

**Request body** — `UserCreate`

| Field | Type | Required | Notes |
|---|---|---|---|
| `username` | string | yes | min length `3`; max length `32`; pattern `^[a-zA-Z0-9_]+$` |
| `email` | string (email) | yes |  |
| `password` | string | yes | min length `8`; max length `72` |

**Responses**

- `201` Successful Response — `UserResponse`
- `409` The email or username is already taken.
- `422` Validation failed (e.g. password under 8 characters, or over 72 bytes).
- `429` Too many registrations from this address; wait for the time in Retry-After.

`UserResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | integer | yes |  |
| `username` | string | yes |  |
| `email` | string (email) | yes |  |
| `created_at` | string (date-time) | yes |  |

## Dashboard

### `GET /api/dashboard`

Get the current user's dashboard data.

**Auth:** Bearer token required

**Responses**

- `200` Successful Response — `DashboardResponse`

`DashboardResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `statistics` | `app__schemas__dashboard__StatisticsResponse` | yes |  |
| `ai_performance` | `AIPerformanceResponse` | yes |  |
| `recent_games` | list of `RecentGameResponse` | yes |  |
| `recent_sudoku` | list of `RecentSudokuResponse` | yes |  |

## Analytics

### `GET /api/statistics`

Get the current user's full analytics dataset.

**Auth:** Bearer token required

**Responses**

- `200` Successful Response — `app__schemas__statistics__StatisticsResponse`

`app__schemas__statistics__StatisticsResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `summary` | `StatisticsSummary` | yes |  |
| `games_by_type` | `GamesByType` | yes |  |
| `ai_response_time_series` | list of `AiResponseTimePoint` | yes |  |
| `sudoku_performance_series` | list of `SudokuPerformancePoint` | yes |  |
| `difficulty_distribution` | `DifficultyDistribution` | yes |  |

## Profile

### `GET /api/profile`

Get the current user's profile, stats, win streak, and achievement level.

**Auth:** Bearer token required

**Responses**

- `200` Successful Response — `ProfileResponse`

`ProfileResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | integer | yes |  |
| `username` | string | yes |  |
| `email` | string | yes |  |
| `created_at` | string (date-time) | yes |  |
| `games_played` | integer | yes |  |
| `win_rate` | number | yes |  |
| `sudoku_solved` | integer | yes |  |
| `current_streak` | integer | yes |  |
| `achievement_level` | string | yes |  |
| `achievements_unlocked` | integer | yes |  |
| `achievements_total` | integer | yes |  |

### `PUT /api/profile`

Update username and/or email.

**Auth:** Bearer token required

**Request body** — `ProfileUpdateRequest`

| Field | Type | Required | Notes |
|---|---|---|---|
| `username` | string (may be null) | no |  |
| `email` | string (email) (may be null) | no |  |

**Responses**

- `200` Successful Response — `ProfileResponse`
- `409` That username or email is already taken.
- `422` Validation Error

`ProfileResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | integer | yes |  |
| `username` | string | yes |  |
| `email` | string | yes |  |
| `created_at` | string (date-time) | yes |  |
| `games_played` | integer | yes |  |
| `win_rate` | number | yes |  |
| `sudoku_solved` | integer | yes |  |
| `current_streak` | integer | yes |  |
| `achievement_level` | string | yes |  |
| `achievements_unlocked` | integer | yes |  |
| `achievements_total` | integer | yes |  |

## Achievements

### `GET /api/achievements`

Get every achievement with this user's unlock status and progress.

**Auth:** Bearer token required

**Responses**

- `200` Successful Response — list of `AchievementStatus`

`AchievementStatus`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `key` | string | yes |  |
| `title` | string | yes |  |
| `description` | string | yes |  |
| `unlocked` | boolean | yes |  |
| `unlocked_at` | string (date-time) (may be null) | yes |  |
| `progress` | integer | yes |  |
| `threshold` | integer | yes |  |

## Match history

### `GET /api/matches`

Get the current user's match history, with optional filters.

**Auth:** Bearer token required

**Query parameters** (all optional unless marked)

| Name | Type | Required |
|---|---|---|
| `game_type` | `chess` / `tictactoe` (may be null) | no |
| `result` | `win` / `loss` / `draw` (may be null) | no |
| `difficulty` | `easy` / `medium` / `hard` (may be null) | no |

**Responses**

- `200` Successful Response — list of `MatchResponse`
- `422` Validation Error

`MatchResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | integer | yes |  |
| `game_type` | string | yes |  |
| `opponent` | string | yes |  |
| `result` | string | yes |  |
| `difficulty` | string | yes |  |
| `duration_seconds` | integer | yes |  |
| `created_at` | string (date-time) | yes |  |

## Settings

### `GET /api/settings`

Get the current user's preferences (defaults until they first save).

**Auth:** Bearer token required

**Responses**

- `200` Successful Response — `SettingsResponse`

`SettingsResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `default_difficulty` | `easy` / `medium` / `hard` | yes |  |
| `animation_speed` | `slow` / `normal` / `fast` | yes |  |
| `sound_enabled` | boolean | yes |  |
| `achievement_notifications` | boolean | yes |  |

### `PUT /api/settings`

Update preferences — only the fields you send are changed.

**Auth:** Bearer token required

**Request body** — `SettingsUpdateRequest`

| Field | Type | Required | Notes |
|---|---|---|---|
| `default_difficulty` | `easy` / `medium` / `hard` | no | default `medium` |
| `animation_speed` | `slow` / `normal` / `fast` | no | default `normal` |
| `sound_enabled` | boolean | no | default `False` |
| `achievement_notifications` | boolean | no | default `True` |

**Responses**

- `200` Successful Response — `SettingsResponse`
- `422` An unknown field, or a value that isn't allowed.

`SettingsResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `default_difficulty` | `easy` / `medium` / `hard` | yes |  |
| `animation_speed` | `slow` / `normal` / `fast` | yes |  |
| `sound_enabled` | boolean | yes |  |
| `achievement_notifications` | boolean | yes |  |

### `POST /api/settings/reset-statistics`

Permanently delete the current user's match and Sudoku history.

**Auth:** Bearer token required

**Request body** — `None`


**Responses**

- `200` Successful Response — `ResetStatisticsResponse`
- `422` Validation Error

`ResetStatisticsResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `matches_deleted` | integer | yes |  |
| `sudoku_sessions_deleted` | integer | yes |  |
| `achievements_reset` | integer | yes |  |

## Tic-Tac-Toe

### `POST /api/tictactoe/game`

Start a new Tic-Tac-Toe game.

**Auth:** Bearer token required

**Responses**

- `200` Successful Response — `app__schemas__tictactoe__NewGameResponse`

`app__schemas__tictactoe__NewGameResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `board` | list of string | yes |  |
| `current_turn` | string | yes |  |
| `started_at` | string (date-time) | yes |  |

### `POST /api/tictactoe/move`

Play a move — the AI responds immediately if the game continues.

**Auth:** Bearer token required

**Request body** — `app__schemas__tictactoe__MoveRequest`

| Field | Type | Required | Notes |
|---|---|---|---|
| `board` | list of string | yes |  |
| `position` | integer | yes | min `0.0`; max `8.0` |
| `difficulty` | `easy` / `medium` / `hard` | yes |  |
| `started_at` | string (date-time) | yes |  |
| `ai_move_times_ms` | list of number | no |  |

**Responses**

- `200` Successful Response — `app__schemas__tictactoe__MoveResponse`
- `400` Illegal move (cell taken, out of bounds, or the game already ended).
- `422` Validation Error

`app__schemas__tictactoe__MoveResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `board` | list of string | yes |  |
| `status` | `in_progress` / `win` / `loss` / `draw` | yes |  |
| `winning_line` | list of integer (may be null) | yes |  |
| `ai_move` | integer (may be null) | yes |  |
| `ai_move_time_ms` | number (may be null) | yes |  |
| `ai_move_times_ms` | list of number | yes |  |
| `newly_unlocked_achievements` | list of `AchievementUnlock` | no |  |

### `POST /api/tictactoe/restart`

Restart — equivalent to starting a new game.

**Auth:** Bearer token required

**Responses**

- `200` Successful Response — `app__schemas__tictactoe__NewGameResponse`

`app__schemas__tictactoe__NewGameResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `board` | list of string | yes |  |
| `current_turn` | string | yes |  |
| `started_at` | string (date-time) | yes |  |

## Sudoku

### `POST /api/sudoku/generate`

Generate a new puzzle at the given difficulty.

**Auth:** Bearer token required

**Request body** — `GenerateRequest`

| Field | Type | Required | Notes |
|---|---|---|---|
| `difficulty` | `easy` / `medium` / `hard` / `expert` | no | default `medium` |

**Responses**

- `200` Successful Response — `GenerateResponse`
- `422` Validation Error

`GenerateResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `puzzle` | list of list of integer | yes |  |
| `difficulty` | `easy` / `medium` / `hard` / `expert` | yes |  |
| `clue_count` | integer | yes |  |

### `POST /api/sudoku/hint`

Reveal the correct value for the most-constrained empty cell.

**Auth:** Bearer token required

**Request body** — `HintRequest`

| Field | Type | Required | Notes |
|---|---|---|---|
| `puzzle` | list of list of integer | yes |  |
| `current` | list of list of integer | yes |  |

**Responses**

- `200` Successful Response — `HintResponse`
- `400` The puzzle has no valid solution, or is already full.
- `422` Validation Error

`HintResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `row` | integer | yes |  |
| `col` | integer | yes |  |
| `value` | integer | yes |  |

### `GET /api/sudoku/history`

Get the current user's Sudoku session history, with optional filters.

**Auth:** Bearer token required

**Query parameters** (all optional unless marked)

| Name | Type | Required |
|---|---|---|
| `difficulty` | `easy` / `medium` / `hard` / `expert` (may be null) | no |
| `completion_status` | `completed` / `abandoned` (may be null) | no |

**Responses**

- `200` Successful Response — list of `SudokuHistoryResponse`
- `422` Validation Error

`SudokuHistoryResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `id` | integer | yes |  |
| `difficulty` | string | yes |  |
| `solving_time_seconds` | integer | yes |  |
| `algorithm` | string | yes |  |
| `completion_status` | string | yes |  |
| `created_at` | string (date-time) | yes |  |

### `POST /api/sudoku/solve`

Solve a puzzle — optionally including a step-by-step trace for visualization.

**Auth:** Bearer token required

**Request body** — `SolveRequest`

| Field | Type | Required | Notes |
|---|---|---|---|
| `puzzle` | list of list of integer | yes |  |
| `algorithm` | `backtracking` / `csp` | no | default `backtracking` |
| `include_steps` | boolean | no | default `False` |

**Responses**

- `200` Successful Response — `SolveResponse`
- `400` The puzzle has no valid solution.
- `422` Validation Error

`SolveResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `solution` | list of list of integer | yes |  |
| `algorithm` | `backtracking` / `csp` | yes |  |
| `steps` | list of free-form object (may be null) | yes |  |
| `truncated` | boolean | yes |  |
| `solve_time_ms` | number | yes |  |

### `POST /api/sudoku/validate`

Check a grid for rule violations; records a completed session to history if fully solved.

**Auth:** Bearer token required

**Request body** — `ValidateRequest`

| Field | Type | Required | Notes |
|---|---|---|---|
| `grid` | list of list of integer | yes |  |
| `difficulty` | `easy` / `medium` / `hard` / `expert` (may be null) | no |  |
| `started_at` | string (date-time) (may be null) | no |  |
| `algorithm` | `manual` / `backtracking` / `csp` (may be null) | no |  |

**Responses**

- `200` Successful Response — `ValidateResponse`
- `422` Validation Error

`ValidateResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `valid` | boolean | yes |  |
| `conflicts` | list of list of integer | yes |  |
| `is_complete` | boolean | yes |  |
| `is_solved` | boolean | yes |  |
| `history_saved` | boolean | yes |  |
| `newly_unlocked_achievements` | list of `AchievementUnlock` | no |  |

## Chess

### `POST /api/chess/game`

Start a new Chess game — the human always plays White.

**Auth:** Bearer token required

**Responses**

- `200` Successful Response — `app__schemas__chess__NewGameResponse`

`app__schemas__chess__NewGameResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `fen` | string | yes |  |
| `turn` | string | yes |  |
| `legal_moves` | list of string | yes |  |
| `is_check` | boolean | yes |  |
| `started_at` | string (date-time) | yes |  |

### `POST /api/chess/move`

Play a move (or resign) — the AI responds immediately if the game continues.

**Auth:** Bearer token required

**Request body** — `app__schemas__chess__MoveRequest`

| Field | Type | Required | Notes |
|---|---|---|---|
| `fen` | string | yes |  |
| `move` | string (may be null) | no |  |
| `difficulty` | `easy` / `medium` / `hard` | no | default `medium` |
| `started_at` | string (date-time) | yes |  |
| `ai_move_times_ms` | list of number | no |  |
| `resign` | boolean | no | default `False` |

**Responses**

- `200` Successful Response — `app__schemas__chess__MoveResponse`
- `400` Illegal move, or a malformed board position.
- `422` Validation Error

`app__schemas__chess__MoveResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `fen` | string | yes |  |
| `status` | `in_progress` / `checkmate` / `stalemate` / `draw` / `resigned` | yes |  |
| `winner` | `human` / `ai` (may be null) | yes |  |
| `human_move` | `MoveInfo` (may be null) | yes |  |
| `ai_move` | `MoveInfo` (may be null) | yes |  |
| `is_check` | boolean | yes |  |
| `legal_moves` | list of string | yes |  |
| `ai_move_time_ms` | number (may be null) | yes |  |
| `ai_move_times_ms` | list of number | yes |  |
| `newly_unlocked_achievements` | list of `AchievementUnlock` | no |  |

### `POST /api/chess/restart`

Restart — equivalent to starting a new game.

**Auth:** Bearer token required

**Responses**

- `200` Successful Response — `app__schemas__chess__NewGameResponse`

`app__schemas__chess__NewGameResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `fen` | string | yes |  |
| `turn` | string | yes |  |
| `legal_moves` | list of string | yes |  |
| `is_check` | boolean | yes |  |
| `started_at` | string (date-time) | yes |  |

### `POST /api/chess/undo`

Revert to the position before the last completed round.

**Auth:** Bearer token required

**Request body** — `UndoRequest`

| Field | Type | Required | Notes |
|---|---|---|---|
| `fen_history` | list of string | no |  |

**Responses**

- `200` Successful Response — `UndoResponse`
- `400` The FEN history contains an invalid position.
- `422` Validation Error

`UndoResponse`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `fen` | string | yes |  |
| `legal_moves` | list of string | yes |  |
| `is_check` | boolean | yes |  |
