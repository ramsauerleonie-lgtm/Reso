#!/usr/bin/env bash
# Lokaler Datenbanktest ohne Supabase/Docker:
# startet einen temporären PostgreSQL-16-Cluster, spielt die Supabase-Nachbildung,
# alle Migrationen und den Demo-Seed ein und führt die pgTAP-Tests aus.
#   npm run db:test            – alles
#   KEEP_DB=1 npm run db:test  – Cluster nach dem Lauf weiterlaufen lassen
#   npm run db:types           – statt der Tests TypeScript-Typen erzeugen
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PG_BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
PORT="${DB_TEST_PORT:-54329}"
WORK="$(mktemp -d /tmp/reso-db.XXXXXX)"
chmod 755 "$WORK"

as_pg() {
  if [ "$(id -u)" = "0" ]; then su postgres -s /bin/bash -c "$*"; else bash -c "$*"; fi
}
if [ "$(id -u)" = "0" ]; then chown postgres "$WORK"; fi

cleanup() {
  if [ "${KEEP_DB:-0}" = "1" ]; then
    echo "Datenbank läuft weiter: psql -h $WORK -p $PORT -U postgres"
    return
  fi
  as_pg "$PG_BIN/pg_ctl -D '$WORK/data' -m immediate stop" >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

as_pg "$PG_BIN/initdb -D '$WORK/data' -A trust -U postgres --locale=C.UTF-8 -E UTF8" >/dev/null
as_pg "$PG_BIN/pg_ctl -D '$WORK/data' -l '$WORK/pg.log' -w -o \"-p $PORT -k $WORK -c listen_addresses=127.0.0.1\" start" >/dev/null

PSQL=(psql -X -q -h "$WORK" -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1)

echo "▸ Supabase-Nachbildung"
"${PSQL[@]}" -f "$ROOT/scripts/db/supabase-shim.sql" >/dev/null

echo "▸ Migrationen"
shopt -s nullglob
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "  $(basename "$f")"
  "${PSQL[@]}" -f "$f" >/dev/null
done

if [ -f "$ROOT/supabase/seed.sql" ]; then
  echo "▸ Seed (fiktive Demo-Daten)"
  "${PSQL[@]}" -f "$ROOT/supabase/seed.sql" >/dev/null
fi

if [ "${1:-}" = "types" ]; then
  echo "▸ TypeScript-Typen"
  OUT="$ROOT/src/lib/supabase/database.types.ts"
  {
    echo "// Automatisch erzeugt mit \`npm run db:types\` – nicht von Hand bearbeiten."
    SUPABASE_TELEMETRY_DISABLED=1 npx --no-install supabase gen types --lang typescript \
      --remote "postgresql://postgres@127.0.0.1:$PORT/postgres?sslmode=disable" --schema public 2>/dev/null
  } > "$OUT"
  npx --no-install prettier --log-level warn --write "$OUT"
  exit 0
fi

echo "▸ pgTAP-Tests"
pg_prove -h "$WORK" -p "$PORT" -U postgres -d postgres --ext .sql -r "$ROOT/supabase/tests"
