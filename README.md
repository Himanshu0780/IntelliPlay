# IntelliPlay — Intelligent Gaming & Puzzle Suite

> Play **Chess**, **Tic-Tac-Toe** and **Sudoku** against AI built on classical, explainable algorithms — Minimax with alpha-beta pruning, and constraint satisfaction — in a full-stack web app that keeps an honest record of everything you do.

**Status: complete — all 14 phases.** Fully built and tested (397 automated checks); configured for deployment but **not yet deployed** (see [Honest limits](#honest-limits--please-read)).

| | |
|:--:|:--:|
| ![The dashboard](docs/images/dashboard-dark.png)<br>**Dashboard** — live statistics, quick-play, recent activity | ![Chess](docs/images/chess.png)<br>**Chess** — original Minimax + alpha-beta engine, drawn SVG pieces |
| ![Sudoku](docs/images/sudoku.png)<br>**Sudoku** — unique-solution puzzles, hints, a step-by-step CSP visualiser | ![Analytics](docs/images/analytics.png)<br>**Analytics** — five charts, all computed from your real history |
| ![Light theme](docs/images/dashboard-light.png)<br>**Light theme** — WCAG-AA contrast, measured on every screen | ![Phone](docs/images/mobile.png)<br>**Responsive** — the same app on a phone |

## What it is

- **Three games, three real AIs.** A chess engine (Minimax + alpha-beta, material/position/mobility evaluation, three genuinely different difficulty levels); a Tic-Tac-Toe opponent whose Hard level is *proven* by an exhaustive test never to lose; a Sudoku generator that guarantees one solution, with backtracking and constraint-satisfaction solvers you can watch step by step. → [`docs/ALGORITHMS.md`](docs/ALGORITHMS.md)
- **Accounts you can trust.** bcrypt-hashed passwords; session tokens bound to the password, so changing it signs out every other device; per-user data isolation; rate limiting; a strict Content-Security-Policy.
- **Nothing is faked.** Every statistic, chart, streak and achievement is computed from stored results. A new account shows empty states, not sample data. A puzzle the *Solve* button finished is recorded but is **not** credited to you.
- **Polish that is measured, not claimed.** Dark and light themes with every text/background pair checked against WCAG AA by a browser test; a permanently black-and-white chess board; self-hosted fonts and no third-party requests; keyboard- and screen-reader-friendly controls.

## Tech stack

| Layer | Technology |
|---|---|
| Front end | React 19, Vite 8, Tailwind CSS 3, React Router 7, Framer Motion, Chart.js, Axios |
| Back end | Python 3.12, FastAPI, Pydantic 2, SQLAlchemy 2, Alembic, bcrypt, JWT (python-jose) |
| Chess rules | [python-chess](https://python-chess.readthedocs.io) — *rules only*; the search and evaluation are original |
| Database | PostgreSQL |
| Testing | pytest · Node's test runner · Vitest + Testing Library · puppeteer (real Chromium) |
| Deployment | Vercel (front end) · Render (API + database) · GitHub Actions (CI) |

## Quick start

You need **Python 3.12**, **Node 22** and **PostgreSQL**.

```bash
# 1. Database: create an empty PostgreSQL database and user, then:
cd backend
python -m venv venv && source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env      # fill in DATABASE_URL and JWT_SECRET_KEY (instructions inside)
alembic upgrade head      # creates the tables
uvicorn app.main:app --reload                            # API on http://localhost:8000  (docs at /docs)

# 2. Front end (a second terminal)
cd frontend
npm install
npm run dev                                              # app on http://localhost:5173
```

Register an account and play. Every setting is documented in [`backend/.env.example`](backend/.env.example).

## Project structure

```
IntelliPlay/
├── backend/
│   ├── app/
│   │   ├── api/          routers: auth, dashboard, statistics, profile, achievements, matches, settings, chess, tictactoe, sudoku
│   │   ├── services/     business rules and database access
│   │   ├── algorithms/   chess/, tictactoe/, sudoku/ — pure code: no database, no HTTP
│   │   ├── models/       SQLAlchemy tables          schemas/  Pydantic request/response models
│   │   ├── auth/         password hashing and rules, tokens
│   │   ├── config.py     deployment settings        rate_limit.py   the rate limiter
│   │   └── main.py       the app, CORS, security headers, central error handling
│   ├── alembic/          the four database migrations
│   └── scripts/          generate_api_docs.py (writes docs/API.md), benchmark_ai.py
├── frontend/
│   ├── src/              pages/, components/, context/, hooks/, services/, utils/
│   ├── public/           theme-init.js (applies the theme before first paint)
│   ├── tests/            component tests          vercel.json   headers, CSP, SPA routing
├── tests/
│   ├── backend/          pytest        frontend/  utility tests        e2e/  real-browser tests
├── docs/                 the guides below, images/, and a Postman collection
├── render.yaml           Render blueprint           .github/workflows/ci.yml   CI
└── CHANGELOG.md          what each phase added and fixed
```

## Documentation

| | |
|---|---|
| [**User guide**](docs/USER_GUIDE.md) | How to use everything; the achievements; common questions |
| [**Architecture**](docs/ARCHITECTURE.md) | Layers, data model, authentication, the front end, deployment — with diagrams |
| [**Algorithms**](docs/ALGORITHMS.md) | How each engine works, with **measured** performance and honest limits |
| [**API reference**](docs/API.md) | All 27 endpoints — *generated from the code; a test fails if it goes stale* |
| [**Deployment guide**](docs/DEPLOYMENT.md) | Vercel + Render step by step, every setting, troubleshooting |
| [**Testing**](tests/README.md) | The four test layers, what testing found, and how the tests themselves were tested |
| [**Changelog**](CHANGELOG.md) | The 14 phases and the defects found along the way |

## Testing

```bash
pytest                              # backend, from the project root
pytest --cov=app --cov-report=term-missing
cd frontend && npm test             # front-end utilities + components
bash tests/e2e/run-local.sh         # real browser, real API, real PostgreSQL (use a throwaway database)
```

**397 automated checks:** 246 backend (**99 % coverage**), 38 + 82 front end, and 31 that drive real Chromium through the production build. The suite also checks what is easy to miss: every screen's text contrast in both themes, the Content-Security-Policy, that nothing is loaded from another website, and that the API reference matches the code.

The tests were tested too: **48 deliberate breakages**, each confirmed to fail exactly the test written for it. And some tests failed on first sight of the code — which is how several real defects were found. [`tests/README.md`](tests/README.md) tells that story.

## Deployment

Written for **Vercel** (front end) and **Render** (API + PostgreSQL); [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) walks through it and lists every setting. The API in production mode refuses to start with a weak secret or without a configured front-end address, answers browsers only from that front end, and sends HSTS and the security headers.

## Honest limits — please read

- **It has not been deployed.** I couldn't reach Vercel or Render from the development environment. `render.yaml` and `frontend/vercel.json` follow their documentation but are **untested against the services**, and the CI workflow **has never run on GitHub** (it passes `actionlint`; its commands were run locally). `docs/DEPLOYMENT.md` lists exactly what is verified and what isn't. Expect to adjust something on the first real deploy.
- **The chess engine is intermediate, not strong.** No iterative deepening, transposition table, quiescence search or opening book (details in `docs/ALGORITHMS.md`). Hard takes 0.3–1.4 s a move, so a busy deployment wants more workers.
- **Rate limiting is per server process** — right for one instance; use a shared store (e.g. Redis) before running several.
- **Free-tier realities:** Render's free web service sleeps when idle and its free database is time-limited.
- **Tested in Chromium only** — not Firefox or Safari.
- **The accessibility audit covers text contrast and form-field edges.** It is not a full axe-style scan, and can't measure text on gradients, icons or chart canvases.
- **The theme doesn't follow the operating system's setting** — dark is the default until you choose.
- **Sound has never been heard** (tested against a fake audio device), and the charts are tested for their data, not their pixels.
- **The token lives in `localStorage`** rather than an `HttpOnly` cookie — simpler across two hosts and mitigated by the CSP, but not immune to XSS.
- The Postman collection doesn't yet include the `429` rate-limit responses.
- **No licence has been chosen.** Add a `LICENSE` file before you publish (MIT is a common default for a portfolio project).

## Credits

Fonts: **Inter** and **Plus Jakarta Sans**, bundled via [Fontsource](https://fontsource.org) under the SIL Open Font License 1.1. Chess *rules* come from python-chess; the search, evaluation and piece artwork are original.
#   I n t e l l i P l a y  
 