# Changelog

IntelliPlay was built in 14 phases, each ending with a working, tested, packaged build. This is what each added, and
the defects found along the way (most were found by tests, measurements or simply looking — not by luck).

## Phase 14 — Final documentation
- Added the architecture, algorithms, API reference, user and deployment guides; a benchmark script; screenshots.
- **The API reference is generated** from the application's OpenAPI description, and a test fails if it goes stale or a route is missing from it.
- **Fixed — a machine solve was credited to the player.** Pressing *Solve* recorded a completed puzzle that counted toward the solved total, the average solve time and the Sudoku achievements, so "Puzzle Solver" could be earned by clicking Solve on an Expert puzzle. Only puzzles the *player* solves now count (one shared rule used by the dashboard, analytics, profile and achievements); the solver's puzzle is still recorded, labelled "Solved by solver", with no fanfare.
- **Fixed — catalog edits never reached an existing database.** Achievement seeding only inserted missing rows; it now refreshes wording and thresholds too (never deleting anything, so unlocks are safe).
- The notification bell, previously a placeholder that always said "all caught up", now lists your five most recent achievements.
- Corrected a docstring that claimed the Tic-Tac-Toe search takes "well under a millisecond" (measured: ~55 ms for a real reply, ~0.6 s from an empty board) and the deployment guide's chess timing.

## Phase 13 — Production readiness
- Strict Content-Security-Policy and security headers (`frontend/vercel.json`), verified under the real build with zero violations on every screen; fonts self-hosted, so the app makes no third-party requests.
- `APP_ENV=production`: the API refuses to start with a weak JWT secret or no `FRONTEND_URL`; CORS answers only the configured frontend; HSTS and security headers; optional hidden `/docs`.
- **Rate limiting** on sign-in, registration and password change, with clear "try again in N seconds" messages.
- `render.yaml`, a GitHub Actions workflow (passes `actionlint`), and `docs/DEPLOYMENT.md`.
- Found by the production checks: Vite inlined small fonts as `data:` URIs, which the policy forbids — fixed by never inlining fonts rather than weakening the policy.

## Phase 12 — Testing, and fixing what testing showed
- Four test layers, including a real-browser suite against the real API and PostgreSQL; backend coverage 99 %.
- **Dark and light mode fixed.** Dark (the default) flashed white on every load; 18 text elements in dark mode and 64 in light failed WCAG contrast; native controls ignored the theme. Now measured by a browser test on every screen.
- **Chess board redesigned:** permanently black and white, with drawn SVG pieces that stay distinct on both square colours.
- Found: "sign in, then return to where you were headed" had never worked; raw identifiers ("Tictactoe", "Csp") leaked into the UI; two Tic-Tac-Toe tests passed for the wrong reason.

## Phase 11 — Settings
- Default difficulty, solver speed, sound, notifications, change password (signs out other devices), reset statistics.
- Fixed: passwords over bcrypt's 72-byte limit crashed signup/login with a 500; an expired session left the UI "signed in".

## Phase 10 — Profile and Achievements
- 11 achievements that unlock from real play; match and Sudoku history with filters; win streak.
- Fixed: unlocked achievements were silently dropped from API responses; unstable "most recent first" ordering; some Expert puzzles came out easier than promised.

## Phase 9 — Analytics
- Five Chart.js charts and nine summary figures, all computed from stored history; Chart.js is lazy-loaded.

## Phase 8 — Chess
- Original Minimax engine with alpha-beta pruning, material + piece-square + mobility evaluation, three difficulties; promotion, undo, resignation, check/checkmate/stalemate/draw detection.

## Phase 7 — Sudoku
- Generator with guaranteed unique solutions; backtracking, MRV and CSP solvers; hints; step-by-step visualisation.
- Found: naive backtracking *hangs* on puzzles whose given digits already conflict — conflicts are now detected before any solver runs.

## Phase 6 — Tic-Tac-Toe
- Full minimax; difficulty through controlled randomness; Hard proven never to lose by exhaustive test.

## Phases 1–5 — Foundation
- The design system and layout; PostgreSQL, Alembic migrations, bcrypt and JWT authentication; a service layer with central error handling and a health check; the sign-in flow with route guards; the Dashboard on live data.
