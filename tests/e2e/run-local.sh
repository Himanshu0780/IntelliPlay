#!/usr/bin/env bash
# Starts the REAL backend (against your configured database) and a production
# build of the frontend, runs an E2E npm script against them, then shuts both down.
#
#   bash tests/e2e/run-local.sh              # run the test suite
#   bash tests/e2e/run-local.sh screenshots  # capture screenshots for a visual review
#   SKIP_BUILD=1 bash tests/e2e/run-local.sh # reuse the existing frontend/dist
#
# Needs: the backend venv (backend/venv), the database from backend/.env with
# migrations applied, `npm install` done in frontend/ and tests/e2e/, and a
# browser (see tests/e2e/README.md).
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SCRIPT="${1:-test}"
shift 2>/dev/null || true # anything after the script name is passed through, e.g. --test-name-pattern "login"
PIDS=()
cleanup() { for pid in "${PIDS[@]}"; do kill "$pid" 2>/dev/null; done; wait 2>/dev/null; }
trap cleanup EXIT

if [ "${SKIP_BUILD:-0}" != "1" ]; then
  (cd "$ROOT/frontend" && npm run build >/dev/null 2>&1) || { echo "frontend build failed"; exit 1; }
fi

(cd "$ROOT/backend" && RATE_LIMIT_REGISTER_PER_HOUR=1000 RATE_LIMIT_LOGIN_PER_CLIENT_PER_MINUTE=300 exec ./venv/bin/uvicorn app.main:app --port 8000 >/tmp/intelliplay-e2e-backend.log 2>&1) &
PIDS+=($!)
(cd "$ROOT/frontend" && exec ./node_modules/.bin/vite preview --port 5173 --strictPort >/tmp/intelliplay-e2e-frontend.log 2>&1) &
PIDS+=($!)

wait_for() { # url, text the response must contain
  for _ in $(seq 1 40); do curl -sf "$1" 2>/dev/null | grep -q "$2" && return 0; sleep 1; done
  echo "timed out waiting for $1 (logs: /tmp/intelliplay-e2e-*.log)"; return 1
}
wait_for http://localhost:8000/api/health '"database":"connected"' || exit 1
wait_for http://localhost:5173/ 'root' || exit 1

cd "$ROOT/tests/e2e" && npm run "$SCRIPT" -- "$@"
