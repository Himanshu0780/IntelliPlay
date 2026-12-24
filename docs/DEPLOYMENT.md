# Deploying IntelliPlay

```
 Browser ──HTTPS──▶ Vercel (static React build + security headers)
    │
    └────HTTPS────▶ Render web service (FastAPI) ──▶ Render PostgreSQL
```

The frontend and the API are deployed separately. The browser loads the static app from Vercel, and the app
then calls the API on Render directly. That is why two settings must agree: `VITE_API_URL` (the frontend must
know where the API is) and `FRONTEND_URL` (the API must know which frontend may call it).

## What has — and hasn't — been verified

I could not deploy from the development environment (no Vercel/Render accounts, no outbound access), so be
clear about what is proven:

| Verified (run, with results) | **Not** verified (follow the steps and check) |
|---|---|
| The production build serves under the exact Content-Security-Policy and headers in `frontend/vercel.json`, with zero violations on every screen (`tests/e2e/production.test.mjs`) | That Vercel and Render accept these files as written (`vercel.json` and `render.yaml` are written to their documentation, not tested against the services) |
| The API in `APP_ENV=production`: HSTS and security headers sent, CORS answers only the configured frontend, `/docs` can be hidden, a weak secret or missing `FRONTEND_URL` stops it starting | The CI workflow *running on GitHub* — it passes `actionlint`, and each step's command was run locally, but it has not run on GitHub's servers |
| Rate limiting: 8 wrong passwords → 429 with `Retry-After`; registration and password-change limits | Behaviour behind Render's real proxy, and with real HTTPS |
| Migrations apply cleanly to an empty PostgreSQL database | Free-tier behaviour: cold starts, and Render's free-database expiry |
| No third-party requests: fonts are self-hosted | |

## 1. Put the code on GitHub

Push this repository. Never commit `backend/.env` (it is git-ignored).

## 2. Database and API on Render

1. Render dashboard → **New → Blueprint** → select the repository. Render reads `render.yaml` and proposes a
   PostgreSQL database (`intelliplay-db`) and a web service (`intelliplay-api`).
2. When asked for `FRONTEND_URL`, enter a placeholder for now (e.g. `https://example.com`) — you'll fix it in step 4.
3. Apply. The service builds (`pip install`), then on every start runs `alembic upgrade head` followed by
   `uvicorn`. `JWT_SECRET_KEY` is generated for you; `DATABASE_URL` is wired to the database automatically.
4. When it's live, open `https://<your-service>.onrender.com/api/health` — you should see
   `{"status":"ok", ..., "database":"connected"}`.

## 3. Frontend on Vercel

1. Vercel → **Add New → Project** → import the repository.
2. **Root Directory: `frontend`** (this is a monorepo; the default would look in the wrong place).
3. The framework (Vite), build command and output directory are read from `frontend/vercel.json`.
4. Add the environment variable **`VITE_API_URL`** = `https://<your-service>.onrender.com/api` (note the `/api`).
   It is baked into the bundle at build time, so changing it later requires a redeploy.
5. Deploy. Deep links such as `/settings` work because `vercel.json` rewrites every path to `index.html`.

## 4. Tell the API who the frontend is

On Render → `intelliplay-api` → **Environment**: set `FRONTEND_URL` to your Vercel address exactly, e.g.
`https://intelliplay.vercel.app` (no path; a trailing slash is ignored). Several addresses can be listed,
comma-separated — useful if you also want a custom domain. Save; the service restarts.

## 5. Check it end to end

```bash
API=https://<your-service>.onrender.com
curl -s  $API/api/health                                            # {"status":"ok",...,"database":"connected"}
curl -sI $API/api/health | grep -i -E "strict-transport|x-frame|nosniff"
# CORS must answer ONLY your frontend:
curl -si -X OPTIONS $API/api/health -H "Origin: https://intelliplay.vercel.app" -H "Access-Control-Request-Method: GET" | grep -i allow-origin
curl -si -X OPTIONS $API/api/health -H "Origin: https://evil.example"           -H "Access-Control-Request-Method: GET" | grep -i allow-origin   # nothing
```

Then in the browser: register, play a game, check the Dashboard, change theme, and refresh on `/profile`.

## Configuration reference

**API (Render)** — also documented in `backend/.env.example`

| Variable | Required | Meaning |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string (`postgres://` is accepted and rewritten) |
| `JWT_SECRET_KEY` | yes | ≥ 32 characters in production or the API refuses to start. Changing it signs everyone out |
| `APP_ENV` | — | `production` on Render: trusts no localhost, sends HSTS, requires `FRONTEND_URL` |
| `FRONTEND_URL` | in production | Allowed browser origin(s), comma-separated |
| `ENABLE_DOCS` | — | `false` hides `/docs` and `/openapi.json` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | — | Sign-in lifetime, default 60 |
| `RATE_LIMIT_*` | — | Tune or disable the limits (see `.env.example`) |

**Frontend (Vercel)**

| Variable | Required | Meaning |
|---|---|---|
| `VITE_API_URL` | yes | Full API address **including** `/api`, set before the build |

## Things worth knowing

- **Cold starts.** Render's free web services sleep when idle; the first request afterwards can take tens of
  seconds. The app shows its normal loading state meanwhile. A paid instance removes this.
- **Free database.** Render's free PostgreSQL is time-limited. For anything you want to keep, use a paid
  database or export it (`pg_dump`) regularly.
- **The Content-Security-Policy names the API.** `frontend/vercel.json` allows connections to
  `https://*.onrender.com`. If you move the API to your own domain, add it to `connect-src` there, or the browser
  will block every call (the symptom is a working page where nothing loads, and CSP errors in the console).
- **Rate limiting is per server process.** Right for the single instance this guide sets up. If you ever run
  several instances, an attacker's attempts are counted separately on each — move the counters to Redis first.
  Behind Render's proxy the start command's `--proxy-headers` makes the limiter see the real visitor.
- **Chess at Hard** is CPU-bound (roughly 0.3–1.4 seconds per move depending on the position, on the development
  machine; `backend/scripts/benchmark_ai.py` measures it on yours). One small instance serves a handful of simultaneous
  games comfortably; for more, add workers (`--workers 2`) or a larger instance.
- **Migrations** run on every start, so a deploy that includes a new migration upgrades the database
  automatically. They are additive; take a backup before deploying schema changes you care about.
- **Secrets.** Rotate `JWT_SECRET_KEY` if it is ever exposed. Everyone is simply asked to sign in again.

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Browser console: *blocked by CORS policy* | `FRONTEND_URL` doesn't exactly match the address in the browser's bar (http vs https, `www`, a preview URL). Fix it on Render |
| Page loads but nothing happens; console shows *Content Security Policy* errors | The API isn't covered by `connect-src` in `frontend/vercel.json` (custom API domain) |
| Every request goes to `localhost:8000` | `VITE_API_URL` wasn't set **before** the build. Set it and redeploy |
| `404` when refreshing a page like `/profile` | The Vercel project's Root Directory isn't `frontend`, so `vercel.json`'s rewrite isn't applied |
| API fails to start: *JWT_SECRET_KEY is too short* / *FRONTEND_URL is not set* | Intended: set them (see above) |
| `503 Unable to reach the database` | The database is still starting, or has expired (free plan). Check Render's database page |
| *Too many attempts* when signing in | The rate limiter: wait for the time shown (the `Retry-After`), it clears by itself |
