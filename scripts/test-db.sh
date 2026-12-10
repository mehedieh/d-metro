#!/usr/bin/env bash
# Applies migrations + seed to a PostgreSQL+PostGIS database and runs the RLS test suite.
# Usage: DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres scripts/test-db.sh
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL is required}"
cd "$(dirname "$0")/.."
PSQL=(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -f supabase/tests/supabase_shim.sql
for f in supabase/migrations/*.sql; do echo "→ $f"; "${PSQL[@]}" -f "$f"; done
echo "→ supabase/seed.sql"; "${PSQL[@]}" -f supabase/seed.sql
out=$("${PSQL[@]}" -f supabase/tests/rls_test.sql 2>&1) || { echo "$out"; echo "::error::RLS test script failed"; exit 1; }
echo "$out" | grep -E "OK|count|\|" || true
expected=5
got=$(echo "$out" | grep -c "NOTICE:  OK" || true)
if [ "$got" -ne "$expected" ]; then echo "::error::RLS tests passed $got/$expected"; echo "$out"; exit 1; fi
echo "Database tests passed ($got/$expected RLS checks)."
