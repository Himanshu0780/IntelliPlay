# Browser end-to-end tests

A real Chromium driving the **production build** of the frontend, against the **real FastAPI
server** and a **real PostgreSQL database**. Nothing is mocked: each test registers its own user,
plays real games through the real endpoints, and checks both what the page shows and what the API
holds afterwards.

## Run them

```bash
bash tests/e2e/run-local.sh              # build the frontend, start both servers, run ALL the tests, stop them
bash tests/e2e/run-local.sh test:flows   # just the user journeys (auth, games, settings) — about a minute
bash tests/e2e/run-local.sh test:appearance  # just contrast, theme and chess-board checks — a few minutes
bash tests/e2e/run-local.sh test:production  # just the CSP / security-header / lock-out checks
bash tests/e2e/run-local.sh screenshots  # capture every screen (dark/light, desktop/phone) for a visual review
SKIP_BUILD=1 bash tests/e2e/run-local.sh # reuse the existing frontend/dist
```

You need (Linux or macOS; on Windows use WSL):

- the backend venv (`backend/venv`) and a PostgreSQL database configured in `backend/.env`, with
  migrations applied (`alembic upgrade head`) — **use a throwaway database**: tests leave their
  users behind
- `npm install` done in `frontend/` and in `tests/e2e/`
- a browser: either set `CHROME_PATH` to a Chrome/Chromium executable
  (`CHROME_PATH=/usr/bin/google-chrome bash tests/e2e/run-local.sh`), or just let `npm install` fetch
  the bundled Chromium from the optional `@sparticuz/chromium` package

Already have the servers running? Point at them and skip the script:

```bash
cd tests/e2e && E2E_URL=http://localhost:5173 E2E_API=http://localhost:8000/api npm test
```

## What's here

| File | Journeys |
|---|---|
| `auth.test.mjs` | register through the form · wrong password · guarded page → sign in → back where you were · logout stays logged out · a dead token · phone-sized drawer |
| `tictactoe.test.mjs` | plays real games with a perfect-play minimax until it **wins**; then the toast, the dashboard, the API, the profile |
| `games.test.mjs` | Chess: move, AI reply, undo, resign · Sudoku: hint, solve, save, achievement |
| `settings.test.mjs` | default difficulty reaches every game after a reload · notifications · wrong current password · **password change signs out another device** · reset-statistics dialog |
| `accessibility.test.mjs` | **WCAG AA contrast of every text element on 14 screens in both themes**, and a visible edge on every form field |
| `theme.test.mjs` | no flash of the wrong theme · first-time visitors get dark and nothing is saved until you choose · toggle and Settings buttons · persistence · cross-tab sync |
| `chess-board.test.mjs` | the board and its 32 SVG pieces are the same in both themes — **pixel-identical** · hints and last-move shading · can't pick up the opponent's pieces |
| `production.test.mjs` | the strict Content-Security-Policy and security headers (zero violations on every screen) · nothing loaded from third parties, fonts self-hosted · the lock-out message in the real login form |
| `lib/` | the browser launcher, an API helper that seeds real data, UI helpers, and the contrast scanner (`contrast.mjs`) |
| `screenshots.mjs` | the visual-review tool |

## How they're built

- **Isolated:** every test creates its own user, so order doesn't matter and nothing depends on
  leftover data. Two "devices" are two separate browser contexts with separate storage.
- **Honest:** seeded history comes from real gameplay requests, not direct database inserts.
- **Debuggable:** when a test fails it saves a screenshot of what the browser was showing to
  `tests/e2e/screenshots/failures/`.
- **Selectors are accessible names** (`Cell 5, empty`, `e2`, a switch's label) rather than CSS
  classes, so they keep working when styling changes — and double as a check that the controls are
  properly labelled.

## Gotchas this suite has taught

- `innerText` is what the user *reads*, so CSS `text-transform: uppercase` applies
  ("ACHIEVEMENT UNLOCKED"). Compare with `ignoreCase`, or use `textContent` for the raw DOM.
- Seed browser storage **once**. Re-seeding on every page load silently undoes a logout or a
  password change at the next refresh.
- The DOM holds hidden duplicates (the desktop sidebar while on a phone). Click the first element
  that has *layout* — not the first match, and not "the first one in the viewport" (a person scrolls).
- Seed the theme **before any page script runs** (and only once per tab). Seeding after the page has started
  loading races the app's own startup, which used to overwrite it — and a "light mode" audit quietly measured
  dark mode.
- To compare rendered pixels across themes, clip to the board's interior: its rounded corners blend with the
  page colour behind them, which legitimately differs.
- Chrome keeps the router's `history.state` when you navigate to the URL you're already on, so
  "sign in on the page you were redirected to" and "reload /login" are not the same thing.
