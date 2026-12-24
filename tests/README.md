# Tests

IntelliPlay is checked at four layers. Each is aimed at a kind of mistake the others
can't see — and the later layers exist because the earlier ones demonstrably missed things
(see [What the tests found](#what-the-tests-found)).

| Layer | What it checks | Tooling | Tests | Run it |
|---|---|---|---|---|
| **Backend** | the API, services, algorithms, and database rules | pytest, in-memory SQLite | **246** (245 pass, 1 skipped on purpose) | `pytest` |
| **Frontend utilities** | pure logic: password rules, labels, chess click logic, the chess pieces and board colours, sound | Node's built-in test runner | **38** | `cd frontend && npm run test:utils` |
| **Frontend components** | components and hooks in a simulated browser — especially failure paths | Vitest + Testing Library (jsdom) | **82** | `cd frontend && npm run test:components` |
| **Browser end-to-end** | the real app, in real Chromium, against the real API and PostgreSQL — journeys, **accessibility**, **appearance** and **production** | puppeteer-core | **31** | `bash tests/e2e/run-local.sh` |

`cd frontend && npm test` runs both frontend layers. **397 automated checks in all.**

## Backend (`tests/backend/`)

Run from the project root, with the backend's virtual environment set up:

```bash
cd backend && pip install -r requirements.txt -r requirements-dev.txt && cd ..
pytest
pytest --cov=app --cov-report=term-missing   # with coverage
```

`pyproject.toml` at the root points pytest at `tests/` and puts `backend/` on the path. Tests run
against an isolated in-memory SQLite database (`conftest.py`'s `client` and `db_session`
fixtures), seeded with the achievement catalog, never the real PostgreSQL.

| File | Tests | Covers |
|---|---:|---|
| `test_auth.py` | 12 | registration, login, JWT issuance, `/auth/me` |
| `test_change_password_api.py` | 14 | change-password (a wrong current password is a 400, never a 401), session revocation across devices, tokens must carry a password binding, the bcrypt 72-byte limit |
| `test_health.py` | 4 | the DB-aware health check and the central error handlers |
| `test_startup_and_errors.py` | 16 | startup refuses to run without its secrets, `postgres://` URLs are rewritten, unexpected errors leak nothing — and **production configuration**: a short JWT secret or a missing `FRONTEND_URL` stops the API starting, CORS answers *only* the configured frontend (never localhost), HSTS and the security headers, the docs can be hidden (config checks run in clean **subprocesses**) |
| `test_rate_limit.py` | 18 | the limiter on a fake clock (sliding window, refused attempts aren't counted, bounded memory, stale-key sweep, mistyped settings) and the real endpoints: the 9th wrong password in a minute → `429` + `Retry-After`; even the right password is refused while locked; one account's lock never affects another's; a good sign-in wipes the failures; registration and password-change limits |
| `test_dashboard.py` / `test_statistics_api.py` | 5 / 4 | honest empty states, real aggregation with hand-checked math, per-user isolation |
| `test_profile_api.py` | 9 | profile shape, win streaks, username *and email* changes and conflicts |
| `test_achievements_matches_history_api.py` | 8 | achievements, match/Sudoku history, filtering, isolation |
| `test_settings_api.py` | 14 | defaults without writing, partial updates, validation, the first-save race, reset-statistics scoping |
| `test_tictactoe_engine.py` / `_api.py` | 9 / 15 | an exhaustive proof Hard never loses; every rejection tested for the *right* reason; the normal move-and-reply path |
| `test_chess_engine.py` / `_api.py` | 17 / 19 | evaluation, Minimax/Alpha-Beta, mate-in-one at every difficulty, Easy's deliberate randomness; checkmate (both sides), stalemate, insufficient-material draws, resign, undo |
| `test_sudoku_algorithms.py` / `_api.py` | 31 / 28 | both solvers cross-checked, generator correctness, the CSP step-budget fallback, unsolvable puzzles |
| `test_service_defenses.py` | 11 | defensive checks the HTTP layer normally shields, tested directly (and the database's own `UNIQUE` on achievement unlocks); the achievement catalog reaching an existing database without losing unlocks or deleting rows |
| `test_player_solves_only.py` | 9 | a puzzle the **Solve** button finished is recorded but credited to nobody: no achievement, and not counted by the dashboard, analytics *or* profile; the player's own solve counts everywhere; Puzzle Solver and Sudoku Master can't be earned by clicking Solve |
| `test_api_docs.py` | 3 | `docs/API.md` (generated from the code) is never stale, and no route can be missing from it |

### Coverage: 99%

1,641 statements, 8 not seen. All eight **are** tested — they are the startup refusals (no secret, weak secret,
no database, no frontend URL), the `postgres://` rewrite and the production-only HSTS header, which the tests above
exercise in subprocesses that in-process coverage can't observe. So the honest
reading is "everything is exercised", with the caveat that coverage only says code *ran*:
see [How the tests were checked](#how-the-tests-were-checked) for what says it was *verified*.

### Notes on test design

- **Verify fixtures before trusting them.** Every chess position and Sudoku grid used as a
  fixture was first checked against `python-chess` / the real engines in a scratch script.
  One assumed stalemate pattern turned out not to be a stalemate; one "Easy AI misses mate
  in one" worry turned out to be Easy's deliberate 35% random-move behavior (now pinned by
  tests rather than "fixed"). Fixtures that guard a fallback (the CSP step-budget puzzle)
  carry a test proving they still trigger it.
- **The Sudoku hang.** Writing `test_sudoku_algorithms.py` surfaced a real product bug: naive
  backtracking can't see that two *given* cells conflict, so a puzzle with two given 5s in a
  row didn't return a wrong answer — it **hung**. The fix is `find_conflicts()` before any
  solver is reached, with regression tests at the layer where the fix lives. An early
  assumption that the MRV-ordered solver would also cure the hang was disproven by testing it;
  the intentionally skipped test `test_neither_solver_independently_detects_conflicting_given_values` documents that, rather than silently
  deleting the lesson.
- **Fast by design.** The Tic-Tac-Toe "Hard never loses" proof uses partially filled boards:
  minimax's worst case is the empty board (~9! nodes), which real play never reaches, and using
  it repeatedly made the suite 20× slower while proving nothing extra (32s → 1.6s).

## Frontend

```bash
cd frontend
npm test                  # both layers
npm run test:utils        # Node's own runner — no dependencies
npm run test:components   # Vitest + Testing Library
```

**Utilities** (`tests/frontend/*.test.mjs`, 38 tests) — pure functions, so they need nothing
but Node: `validation` (the client-side password rule mirrors the server's: 8 characters
minimum, 72 *bytes* maximum, characters counted the way the server counts them), `sound`
(against a fake Web Audio API: right notes in order, a failing audio device never throws, one
`AudioContext` reused, **no sound above a volume cap**), `chess` (FEN parsing, and the click
logic — including **pawn promotion**, which can't be reached from a browser because the UI can't set
up a board), `labels` (no "Tictactoe", no "Csp"; a machine-solved puzzle is never shown as the player's "Completed"), and `chessPieces` (all six pieces are drawn, stay on the grid and share a baseline; the board is plain black and white; **every piece is defined on both square colours** and the move-hint green clears 3:1 on both — checked by computing the contrast, not by eye).

**Components** (`frontend/tests/components/`, 82 tests) — in a simulated browser, aimed at what is
hard to reach in a real one:

- `Modal` — Escape and backdrop close it, Tab stays inside (both directions), focus goes to the
  safe button first and **returns to whatever opened it**, the page behind can't scroll
- `SettingsProvider` — holds the app back until settings arrive; falls back to defaults if they
  can't load; saves optimistically; on a failed save puts back **only the field that failed**
- `ChangePasswordForm` — five kinds of client-side mistake caught before the server is asked;
  success adopts the fresh token; a wrong current password keeps the session *and* what was typed
- `ResetStatisticsSection` — says exactly what will be lost (right plurals), Cancel deletes nothing,
  a ticked "lock achievements" box never leaks into the next time it opens, failures promise
  "nothing was deleted"
- `SettingsSections`, `useAchievementToasts` — failed saves are reported; notifications off means no
  pop-up *and* no chime
- `ChessBoard`, `PromotionDialog` — 64 named squares with White at the bottom, 32 SVG pieces, the board's colours **don't change with the theme**, hints/selection/last-move/check markers (check glows on *only* the king in check), the promotion picker sends the letter the API expects
- `NotificationsPanel` (the bell) — loading, error and empty states, only *unlocked* achievements, newest first with a stable tie-break, at most five; `RecentSudokuList` labels a solver's puzzle "Solved by solver"
- `AuthForms` — login and registration say plainly when you're **locked out** (a `429`) and never call it an incorrect password; so do the change-password form and its siblings
- `AuthFlow` — an expired or revoked session signs you out; the sign-in guard sends you back to
  where you were headed (regression test for a real bug)

## Browser end-to-end (`tests/e2e/`)

31 tests drive real Chromium through the production build, against the real FastAPI server and
a real PostgreSQL database. Each test makes its own user, plays real games, and checks both what
is **on screen** and what the **API** holds. See [`e2e/README.md`](e2e/README.md) to run them.
They cover sign-up and sign-in, guarded pages, logout, phone layout, playing and **winning**
Tic-Tac-Toe against the AI (with a small perfect-play minimax), Chess (move, reply, undo, resign),
Sudoku (Solve is recorded but credited to nobody; playing a puzzle yourself, cell by cell, earns the achievement), every Settings control, **changing your password on one
device and finding another signed out**, and the reset-statistics dialog.

12 are about **how it looks**:

- **`accessibility.test.mjs`** measures the real WCAG contrast of *every piece of text* on *every screen* in *both themes* (14 screens × 2), computed from what the browser actually paints — through every translucent layer — and checks that every form field has a visible edge (3:1). Any regression fails the build and names the exact text, colours and ratio.
- **`theme.test.mjs`** — the saved theme is painted **before the app's JavaScript has even loaded** (no white flash; checked by holding the scripts back), a first-time visitor gets dark and nothing is saved until they choose, the top-bar toggle and the Settings buttons both work and survive a reload, and a change in one tab reaches your other tabs.
- **`chess-board.test.mjs`** — the board's colours and 32 drawn pieces are the same in both themes, **its pixels are identical in dark and light mode**, hints and last-move shading behave, and you can't pick up the opponent's pieces.

## What the tests found

| Layer / phase | Finding |
|---|---|
| Backend, Ph. 7 | Naive Sudoku backtracking **hangs** on conflicting given cells |
| Backend, Ph. 10 | Unlocked achievements were silently **dropped from API responses** (FastAPI discards fields a schema doesn't declare) |
| Backend, Ph. 10 | "Most recent first" ordering was unstable for rows with identical timestamps |
| Backend, Ph. 10 | ~5% of "Expert" Sudoku puzzles came out much easier than promised |
| Backend, Ph. 11 | Passwords over 72 **bytes** crashed signup and login with a 500 (since Phase 2) |
| Frontend, Ph. 11 | An expired or revoked session left the UI "signed in" while every request failed |
| Coverage, Ph. 12 | Two Tic-Tac-Toe tests **passed for the wrong reason** (they sent invalid boards, so the check they were named for never ran); the normal "move, AI replies" path had no test at all; one branch was unreachable and was removed |
| Browser, Ph. 12 | "Sign in, then land where you were headed" **had never worked** — the sign-in guard always sent you to the dashboard |
| Looking at it, Ph. 12 | In light mode the **"off" switch was almost invisible**; lists showed "Tictactoe" and "Csp" instead of "Tic-Tac-Toe" and "CSP" |
| Measuring it, Ph. 12 | **Dark mode, the default, flashed white on every page load** (the theme class was only added after React started), native controls never followed the theme, and the contrast scan found **18 failing text elements in dark mode and 64 in light** — e.g. white text on the primary button was 2.98:1 in dark mode |
| Looking closer, Ph. 14 | **A machine solve was credited to the player.** Pressing *Solve* counted as solving the puzzle — in the solved total, the average solve time and the achievements — so "Puzzle Solver" could be earned by clicking Solve on an Expert puzzle. (The old end-to-end test even asserted it: "Solve… unlocks an achievement".) Only the player's own solves count now, by one shared rule |
| Reading the code, Ph. 14 | Achievement **seeding only inserted** missing rows, so editing the catalog's wording would never have reached an existing database. It now refreshes wording and thresholds, never deleting anything |
| Measuring, Ph. 14 | A comment claimed the Tic-Tac-Toe search takes "well under a millisecond"; measured, it is ~55 ms for a real reply and ~0.6 s from an empty board. The deployment guide's chess timing was also loose (measured: 0.3–1.4 s at Hard) |
| Test harness, Ph. 14 | A `beforeEach(() => mock.reset())` **returns** the mock, and Vitest runs a returned function as cleanup — so a *rejecting* mock failed the test it belonged to. (Two older files had the same latent slip.) And the contrast audit once sampled the bell panel **mid-fade-in** and reported contrast failures that weren't real; it now waits for animations to settle, and was shown still to catch a genuinely faint colour |
| Production test, Ph. 13 | Under the strict Content-Security-Policy the browser **blocked fonts served as `data:` URIs** — Vite inlines files under 4 KB into the CSS, and some of the tiny language-subset fonts qualified. A deployed app would have silently lost them. Fixed by never inlining fonts (rather than weakening the policy) |
| Reading the coverage, Ph. 13 | The new rate limiter's **stale-key sweep** (what keeps its memory bounded) and its **mistyped-setting fallback** had no test; the *development default* for an unset `FRONTEND_URL` neither. Tests added; the limiter is now at 100% |
| Looking at it, Ph. 12 | White and black **chess pieces were nearly indistinguishable** (Unicode glyphs coloured by theme, differing by 20% opacity) and the board's squares changed with the theme |

The browser suite also caught several mistakes **in the tests themselves**, which is the point of
running them: a harness that re-signed-in the user on every page load, a click helper that picked
hidden duplicate buttons, text compared before CSS `uppercase` was accounted for, and one false
alarm — a "toasts are broken" conclusion drawn from evidence that couldn't tell *never shown* from
*shown, then auto-dismissed*. It was checked, found wrong, and retracted before anything was
changed.

## How the tests were checked

Passing tests prove little if they can't fail. So the important behaviors were **deliberately
broken, one at a time**, and each break was confirmed to fail exactly the test written for it
before the code was restored — 48 breakages in all (13 of them in Phase 14: the bell's filter, limit, ordering, tie-break and error state; each of the four places that count a solved puzzle; a stale API reference and an undocumented route; seeding going back to insert-only; and a too-faint colour on the new panel. 11 the phase before: every rate limit, the wipe-on-success rule, "refused attempts aren't counted", the production secret check, localhost trusted in production, the security headers, and the 429 message in each of three forms): token/password binding, the over-long-password
guard, the byte-length validator, the sound volume cap, `AudioContext` reuse, the occupied-cell
and game-already-ended checks, the sign-out event, default difficulty, the redirect-back fix,
failed-save rollback, token adoption, focus restoration, the dialog's checkbox reset, **the dark-mode
text colour and the light-mode muted text** (the contrast audit must name them), **the pre-paint theme
script and the cross-tab listener**, and five chess-board behaviours — including **making the board follow
the theme again**, which both the component test and the real-browser pixel comparison catch.

## Known gaps

- **Chromium only.** No Firefox or Safari runs; layout and behavior there are untested.
- **Accessibility is audited for contrast and form-field edges, not everything.** There's no axe-style scan
  of keyboard order, ARIA correctness or reading order; icons, charts (canvas) and the Sudoku grid lines aren't
  contrast-checked; and text on gradients (the avatar) can't be measured from computed colours, so those
  were checked by arithmetic on the token pair instead.
- **The theme doesn't follow your operating system's light/dark setting.** Dark is the default until you choose.
- **Charts** are checked for their data and empty states, not for how the canvas looks.
- **Sound is verified against a fake audio device**, never heard.
- **Screenshots are for human review** (`bash tests/e2e/run-local.sh screenshots`), not compared
  automatically.
- **The CI workflow has never run on GitHub.** `.github/workflows/ci.yml` passes `actionlint` and each step's commands were run locally (with the one difference that no system Chrome was available here), but a first run may still need a tweak.
- **The browser suite leaves test users in the database** it runs against (they're unique, so
  runs never collide); point it at a throwaway database.

## Writing new tests

Make each test its own user and its own data; assert on the *reason* for a rejection (the
message), not just a status code; check a new fixture against the real engine before trusting it;
and when a test passes the first time, break the code on purpose to see that it can fail.
