#!/usr/bin/env bash
# Runs the Playwright smoke tests against the real stack (MySQL + backend via compose, seeded demo data).
# Usage: scripts/e2e.sh [extra playwright args]   (needs Docker and a .env, see .env.example)
#   scripts/e2e.sh --headed    watch the browser (add --workers=1 to run one test at a time)
#   scripts/e2e.sh --ui        Playwright's interactive UI mode
set -euo pipefail

cd "$(dirname "$0")/.."
[ -f .env ] || cp .env.example .env

docker compose -f compose.yaml -f compose.local.yaml up --build -d db backend

echo "Waiting for the backend to be healthy..."
for _ in $(seq 1 90); do
  curl -fs http://localhost:8080/actuator/health >/dev/null 2>&1 && break
  sleep 2
done
curl -fs http://localhost:8080/actuator/health >/dev/null || { echo "Backend did not become healthy" >&2; exit 1; }

bash database/seed.sh

cd frontend
[ -d node_modules ] || npm ci
npx playwright install chromium
npx playwright test "$@"
