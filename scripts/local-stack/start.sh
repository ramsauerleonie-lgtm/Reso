#!/usr/bin/env bash
# Lokaler Test-Stapel für QA/E2E (NUR lokal, fiktive Daten):
# PostgreSQL-16-Cluster + Supabase-Nachbildung + Migrationen + Seed + QA-Konten
# und ein Node-Server, der Supabase-Auth/REST nachbildet (scripts/local-stack/server.mjs).
#   bash scripts/local-stack/start.sh            – startet im Vordergrund
#   STACK_PORT=54400 DB_PORT=54339 …             – Ports anpassen
# Danach die App mit den ausgegebenen Variablen starten (siehe .env.local-stack).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PG_BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
DB_PORT="${DB_PORT:-54339}"
export STACK_PORT="${STACK_PORT:-54400}"
export STACK_JWT_SECRET="${STACK_JWT_SECRET:-local-stack-jwt-secret-only-for-tests-0123456789}"
QA_PASSWORD="${QA_PASSWORD:-Reso-QA-2026!}"
PEPPER="${STUDENT_PASSWORD_PEPPER:-e2e-only-pepper-0123456789abcdef0}"
WORK="$(mktemp -d /tmp/reso-stack.XXXXXX)"
chmod 755 "$WORK"

as_pg() { if [ "$(id -u)" = "0" ]; then su postgres -s /bin/bash -c "$*"; else bash -c "$*"; fi; }
if [ "$(id -u)" = "0" ]; then chown postgres "$WORK"; fi
cleanup() {
  [ -n "${NODE_PID:-}" ] && kill "$NODE_PID" 2>/dev/null || true
  as_pg "$PG_BIN/pg_ctl -D '$WORK/data' -m immediate stop" >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT INT TERM

as_pg "$PG_BIN/initdb -D '$WORK/data' -A trust -U postgres --locale=C.UTF-8 -E UTF8" >/dev/null
as_pg "$PG_BIN/pg_ctl -D '$WORK/data' -l '$WORK/pg.log' -w -o \"-p $DB_PORT -k $WORK -c listen_addresses=127.0.0.1\" start" >/dev/null
PSQL=(psql -X -q -h "$WORK" -p "$DB_PORT" -U postgres -d postgres -v ON_ERROR_STOP=1)
"${PSQL[@]}" -f "$ROOT/scripts/db/supabase-shim.sql" >/dev/null
for f in "$ROOT"/supabase/migrations/*.sql; do "${PSQL[@]}" -f "$f" >/dev/null; done
"${PSQL[@]}" -f "$ROOT/supabase/seed.sql" >/dev/null
"${PSQL[@]}" -v qa_password="$QA_PASSWORD" -v pepper="$PEPPER" -f "$ROOT/scripts/local-stack/fixtures.sql" >/dev/null
"${PSQL[@]}" -f "$ROOT/supabase/demo.sql" >/dev/null
echo "▸ Datenbank bereit (Port $DB_PORT)"

export STACK_DB_URL="postgresql://postgres@127.0.0.1:$DB_PORT/postgres"
node "$ROOT/scripts/local-stack/server.mjs" &
NODE_PID=$!
wait "$NODE_PID"
