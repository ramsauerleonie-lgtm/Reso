#!/usr/bin/env bash
# pgTAP-Sicherheitstests gegen ein echtes Supabase-Projekt (über die Management-API).
# Jede Testdatei läuft in EINER Transaktion, die am Ende absichtlich mit einem Fehler
# abgebrochen wird: nichts bleibt zurück (auch nicht pgTAP oder die Test-Hilfsfunktionen).
#
#   SUPABASE_PROJECT_REF=<ref> SUPABASE_ACCESS_TOKEN=<sbp_…> npm run db:test:remote
#
# Nur gegen Test-/Staging-Projekte mit fiktiven Daten verwenden. Das Token nie einchecken.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
REF="${SUPABASE_PROJECT_REF:?SUPABASE_PROJECT_REF fehlt}"
TOKEN="${SUPABASE_ACCESS_TOKEN:?SUPABASE_ACCESS_TOKEN fehlt}"
API="https://api.supabase.com/v1/projects/$REF/database/query"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

total=0
failed=0
for f in "$ROOT"/supabase/tests/database/[0-9]*.sql; do
  case "$(basename "$f")" in 000-*) continue ;; esac
  {
    echo "begin;"
    echo "create extension if not exists pgtap with schema extensions;"
    # Hilfsfunktionen ohne deren eigenen Selbsttest
    sed '/^select plan(1);/,$d' "$ROOT/supabase/tests/database/000-setup-helpers.sql"
    echo
    grep -vE '^(begin|rollback);[[:space:]]*$' "$f"
    echo
    echo "reset role;"
    cat <<'SQL'
do $x$ begin
  raise exception 'TAPRESULT total=% failed=%', extensions._get('curr_test'), extensions.num_failed();
end $x$;
SQL
  } > "$WORK/t.sql"
  node -e 'process.stdout.write(JSON.stringify({ query: require("fs").readFileSync(process.argv[1], "utf8") }))' \
    "$WORK/t.sql" > "$WORK/body.json"
  msg=$(curl -sS -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -X POST "$API" \
    --data-binary @"$WORK/body.json" --max-time 300 |
    node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log((JSON.parse(s).message||s).slice(0,600))}catch{console.log(s.slice(0,600))}})')
  if [[ "$msg" =~ TAPRESULT\ total=([0-9]+)\ failed=([0-9]+) ]]; then
    total=$((total + BASH_REMATCH[1]))
    failed=$((failed + BASH_REMATCH[2]))
    echo "$(basename "$f"): ${BASH_REMATCH[1]} Tests, ${BASH_REMATCH[2]} fehlgeschlagen"
  else
    echo "$(basename "$f"): FEHLER: $msg"
    failed=$((failed + 1))
  fi
done
echo "Gesamt: $total Tests, $failed fehlgeschlagen"
[ "$failed" = 0 ]
