# Architecture

IntelliPlay is a conventional three-tier web application, built so that each layer can be understood — and tested — on its own.

```mermaid
flowchart LR
    subgraph Browser["Browser — React 19 single-page app"]
        UI["Pages and components<br/>Tailwind design tokens, dark/light"]
        STATE["Contexts and hooks<br/>Auth · Theme · Settings"]
        API["Axios client<br/>adds the token, signs you out on 401"]
        UI --> STATE --> API
    end
    subgraph Server["FastAPI (Python 3.12)"]
        R["Routers<br/>HTTP, validation, auth"]
        S["Services<br/>business rules, transactions"]
        A["Algorithms<br/>chess · tic-tac-toe · sudoku (pure)"]
        R --> S --> A
    end
    DB[("PostgreSQL<br/>6 tables")]
    API -- "HTTPS · JSON · Bearer token" --> R
    S -- "SQLAlchemy ORM" --> DB
```

## Layers and their rules

| Layer | Lives in | Responsible for | Must **not** |
|---|---|---|---|
| **Routers** | `backend/app/api/` | URLs, status codes, reading the token, request/response schemas, rate limiting | contain business rules |
| **Schemas** | `backend/app/schemas/` | Pydantic models: what a valid request and response look like | touch the database |
| **Services** | `backend/app/services/` | Business rules, database reads and writes, achievement unlocking | know about HTTP |
| **Algorithms** | `backend/app/algorithms/` | Chess search and evaluation, Tic-Tac-Toe minimax, Sudoku generation and solvers | touch the database or HTTP (so they're testable and benchmarkable on their own) |
| **Models** | `backend/app/models/` | SQLAlchemy tables | contain logic |

Errors are handled **centrally** (`backend/app/main.py`): an unreachable database becomes a clean `503`, and any unexpected error becomes a `500` that leaks nothing. Configuration comes only from environment variables (`backend/app/config.py`, `backend/.env.example`).

## One request, end to end

Making a chess move shows how the layers cooperate:

```mermaid
sequenceDiagram
    autonumber
    participant B as React client
    participant R as Router
    participant S as chess_service
    participant E as Chess engine
    participant D as PostgreSQL
    B->>R: POST /api/chess/move {fen, move, difficulty}
    R->>R: verify token (bound to password), validate body
    R->>S: play_move(...)
    S->>S: is the move legal? (python-chess)
    S->>E: choose_ai_move(board, difficulty)
    E-->>S: reply move (minimax + alpha-beta)
    opt the game just ended
        S->>D: INSERT match
        S->>D: unlock any achievements that now qualify
    end
    S-->>R: new position, status, newly unlocked achievements
    R-->>B: 200 JSON
    B->>B: redraw the board, play a sound, show the achievement toast
```

## Data model

Six tables. Every foreign key points at `users` (or `achievements`) with `ON DELETE CASCADE`, so deleting an account removes all of its data. `user_achievements` has a **unique pair `(user_id, achievement_id)`**, so the *database itself* makes a duplicate unlock impossible, even under a race. (Generated from the SQLAlchemy models.)

```mermaid
erDiagram
    users ||--o{ matches : "plays"
    users ||--o{ sudoku_history : "solves"
    users ||--o| settings : "has one"
    users ||--o{ user_achievements : "unlocks"
    achievements ||--o{ user_achievements : "is unlocked as"
    achievements {
        int id PK
        string key UK
        string title
        string description
        string category
        int threshold
    }
    users {
        int id PK
        string username UK
        string email UK
        string hashed_password
        datetime created_at
    }
    matches {
        int id PK
        int user_id FK
        string game_type
        string opponent
        string result
        string difficulty
        int duration_seconds
        int ai_move_count
        float avg_ai_move_time_ms
        datetime created_at
    }
    settings {
        int id PK
        int user_id FK, UK
        string default_difficulty
        string animation_speed
        boolean sound_enabled
        boolean achievement_notifications
        datetime updated_at
    }
    sudoku_history {
        int id PK
        int user_id FK
        string difficulty
        int solving_time_seconds
        string algorithm
        string completion_status
        datetime created_at
    }
    user_achievements {
        int id PK
        int user_id FK
        int achievement_id FK
        datetime unlocked_at
    }
```

Nothing is stored that can be derived. **Statistics, win streaks, achievement progress and every chart are computed from `matches` and `sudoku_history` on demand** — which is why resetting your statistics is just deleting those rows, and why an empty account honestly shows empty states instead of placeholder numbers. Schema changes happen only through Alembic migrations (`backend/alembic/versions/`, currently four), and the initial migration applies cleanly to an empty database.

## Authentication and sessions

```mermaid
sequenceDiagram
    autonumber
    participant L as Laptop
    participant P as Phone
    participant API as API
    L->>API: POST /auth/login
    API-->>L: token {sub: user id, exp, pwd: fingerprint of the password hash}
    P->>API: POST /auth/login
    API-->>P: token (same pwd fingerprint)
    L->>API: POST /auth/change-password
    API->>API: store the new bcrypt hash — the fingerprint changes
    API-->>L: fresh token with the NEW fingerprint
    P->>API: any request with the old token
    API->>API: fingerprint no longer matches the stored hash
    API-->>P: 401
    P->>P: the app hears the 401 and signs out
```

- Passwords are stored only as **bcrypt** hashes. bcrypt reads at most 72 *bytes*, so longer passwords are rejected up front rather than silently truncated.
- A sign-in token is a signed JWT (`HS256`) carrying `sub`, `exp` and `pwd` — a 16-character fingerprint of the stored password hash. **Changing the password changes the hash, which kills every older token**: "sign out my other devices" with no server-side session list to maintain.
- A *wrong current password* when changing it is a `400`, not a `401`, because the app signs you out on any `401`.
- Sign-in, registration and password change are **rate limited** (in memory; see `docs/DEPLOYMENT.md` for the single-instance caveat).
- The token is kept in `localStorage`. That trades some XSS exposure for simplicity across two separate hosts; the strict Content-Security-Policy (no inline or `eval` scripts, nothing from other origins) is the mitigation.

## The game APIs are stateless

The client sends the **whole position** with each move — a FEN string for chess, the nine cells for Tic-Tac-Toe, the grid for Sudoku — and the server answers with the new position. Only **results** are saved. This keeps the server free of per-game session state (so any instance can answer, and a refresh can't desynchronise anything), at the cost of trusting the client to describe the position. The server never trusts it blindly — it re-validates every move for legality, rejects impossible boards and conflicting puzzles — and since the data a player can corrupt is only their own history, that is an acceptable trade for a single-player game.

## The front end

```
frontend/src/
  pages/        one component per route
  components/   ui/ (Button, Modal, Switch, …), common/ (route guards), layout/, dashboard/, games/ (SVG chess board and pieces), charts/, profile/, settings/
  context/      AuthContext, ThemeContext, SettingsProvider
  hooks/        data fetching (useStatistics, useProfile, useAchievements, …), useSound, useAchievementToasts
  services/     the Axios client (adds the token; announces a 401 so the app can sign out)
  utils/        pure helpers: chess FEN parsing and click logic, validation rules, labels, sound
```

| Concern | How it's done |
|---|---|
| **Routing** | React Router. `RequireAuth` guards the app (and remembers where you were headed); `RequireGuest` guards sign-in. Profile, Settings and Analytics are lazy-loaded, and Chart.js loads only with Analytics |
| **Theming** | Colours are CSS variables (`index.css`) exposed as Tailwind tokens. A tiny script, `public/theme-init.js`, applies the saved theme **before the first paint**, so there's no flash. Every text/background pair is measured against WCAG AA by a browser test |
| **The chess board** | SVG pieces drawn as data (`chessPieces.js`) on a **permanently black-and-white** board that deliberately ignores the theme |
| **Settings** | Loaded before the app renders so games start on your preferred difficulty; changes apply instantly and **roll back** if the save fails |
| **Accessibility** | Every control is labelled (the chess squares read "e2, white pawn"), dialogs trap and restore focus, form fields have visible edges, motion respects the user's setting |
| **Third parties** | None at runtime: fonts are self-hosted, so the Content-Security-Policy can forbid every other origin |

## Deployment topology

```mermaid
flowchart LR
    U(("Browser")) -- "static files + security headers" --> V["Vercel<br/>React build, SPA rewrite, CSP"]
    U -- "HTTPS /api" --> RN["Render web service<br/>Uvicorn + FastAPI"]
    RN -- "SQL" --> PG[("Render PostgreSQL")]
    GH["GitHub Actions CI<br/>tests · lint · build · browser tests"] -. "on every push" .-> RN
```

The two halves are deployed separately, so two settings must agree: `VITE_API_URL` (the front end must know where the API is) and `FRONTEND_URL` (the API must know which front end may call it). Step by step: [`DEPLOYMENT.md`](DEPLOYMENT.md).

## How it is tested

| Layer | Tool | What it proves |
|---|---|---|
| Backend | pytest | Routes, services, algorithms (including an exhaustive proof that Tic-Tac-Toe Hard never loses), 99 % line coverage |
| Front-end utilities | Node's test runner | Pure logic: validation, labels, chess click logic, sound |
| Front-end components | Vitest + Testing Library | Components in a simulated browser, especially failure paths |
| End to end | puppeteer + real Chromium | The real app against the real API and PostgreSQL: journeys, WCAG contrast, themes, the Content-Security-Policy |

Details, counts and the habit of *breaking the code on purpose to prove the tests can fail*: [`tests/README.md`](../tests/README.md).

## Decisions, trade-offs and limits

- **Classical AI over a neural network or an external engine.** Transparent, deterministic, explainable, and fast enough on a small server — at the price of strength (see [`ALGORITHMS.md`](ALGORITHMS.md)).
- **Library for chess rules, original code for chess intelligence.** Rules are risky and uninteresting; search and evaluation are the point of the project.
- **Stateless game APIs** (above): simple and robust, trusting only the player's own data.
- **Derived, never stored, statistics.** Always consistent with history; costs a query per page, which is negligible at this scale.
- **In-memory rate limiting.** Correct for one instance; several instances would each count separately and need a shared store such as Redis.
- **Chess at Hard is CPU-bound** (0.3–1.4 s a move, measured), so a busy deployment wants more workers or a larger instance.
- **Token in `localStorage`** rather than an `HttpOnly` cookie: simpler across two hosts, mitigated by the CSP, but not immune to XSS.
