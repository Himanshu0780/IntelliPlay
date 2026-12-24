# database/

Schema documentation and migration notes for IntelliPlay's PostgreSQL
database. The actual schema lives in `backend/app/models/` (SQLAlchemy)
and `backend/alembic/versions/` (migrations) — this folder documents it.

## Current schema (as of Phase 11)

```
users
├── id                 PK
├── username           unique, indexed
├── email              unique, indexed
├── hashed_password    bcrypt, never plaintext
└── created_at

matches                                sudoku_history
├── id                 PK               ├── id                    PK
├── user_id            FK -> users.id   ├── user_id               FK -> users.id
├── game_type          chess|tictactoe  ├── difficulty             easy|medium|hard|expert
├── opponent           default "AI"     ├── solving_time_seconds
├── result             win|loss|draw    ├── algorithm              backtracking|csp
├── difficulty                          ├── completion_status      completed|abandoned
├── duration_seconds                    └── created_at             indexed
├── ai_move_count      nullable
├── avg_ai_move_time_ms nullable
└── created_at         indexed
```

`matches` and `sudoku_history` were added in Phase 5 so the dashboard
has something real to aggregate. Both get real rows written to them
now: Tic-Tac-Toe and Chess (Phases 6, 8) write to `matches`
(`game_type` distinguishes them), Sudoku (Phase 7) writes to
`sudoku_history`. Both cascade-delete with their user.

`sudoku_history.algorithm` is `"manual"` when the player solved the
grid themselves (with or without hints), or `"backtracking"`/`"csp"`
when they used the Solve button — recorded honestly based on how the
puzzle actually got completed, not defaulted to one value.

`statistics` isn't a table: `GET /api/dashboard` computes aggregates
live via `GROUP BY`/`AVG`/`SUM` queries rather than maintaining a cache
(see `app/services/dashboard_service.py`). Worth revisiting once there's
enough real history for that to matter.

`settings` and `achievements`/`user_achievements` are added starting
Phase 10-11, alongside the features that populate them.

## Running migrations

From `backend/`, with the virtual environment active and `DATABASE_URL`
set in `.env`:

```bash
alembic upgrade head       # apply all pending migrations
alembic revision --autogenerate -m "describe the change"   # after editing a model
alembic downgrade -1        # roll back one migration
```

Migrations are generated with `--autogenerate`, which diffs the models
in `app/models/` against the live database — always review the
generated file in `alembic/versions/` before applying it.

## Achievements (Phase 10)

`achievements` is the fixed catalog (key, title, description, category,
threshold), seeded idempotently at app startup from
`ACHIEVEMENT_DEFINITIONS` in `app/services/achievement_service.py` — adding a
new achievement to that list seeds itself in on the next boot, no data
migration needed. `user_achievements` records one row per user per unlock, with
a database-level `UNIQUE(user_id, achievement_id)` so a duplicate unlock is
impossible no matter what the application code does. Both cascade-delete with
their user / achievement.

Progress toward an achievement is *derived* from `matches` / `sudoku_history`
on demand, never stored — so it can't drift out of sync with the real history.

## Settings (Phase 11)

`settings` holds one row per user: `default_difficulty`, `animation_speed`,
`sound_enabled`, `achievement_notifications`, and an auto-updating
`updated_at`. `user_id` is `UNIQUE` (one row per user, enforced by the
database) and cascade-deletes with the user.

Rows are created *lazily*, on the first save. Until then `GET /api/settings`
just reports the defaults without writing anything, so registering doesn't
need to know settings exist. Two first-time saves racing each other are
resolved (the loser updates the winner's row) rather than failing — see
`test_two_racing_first_saves_resolve_instead_of_failing`.

The dark/light theme is deliberately *not* here: it's a per-device choice
stored in the browser, not an account preference.

## Passwords and sessions (Phase 11)

Passwords are bcrypt-hashed. bcrypt only uses the first **72 bytes** and
newer versions raise on more, so the limit is enforced in bytes (not
characters) at the API boundary. JWTs carry a short fingerprint of the
password hash they were issued under; changing the password changes the
hash, which invalidates every older token without any server-side session
table. Tokens issued before Phase 11 have no fingerprint and are rejected,
so everyone signs in once more after upgrading.
