#!/usr/bin/env bash
# Applies every migration + the seed to a throwaway Postgres, then runs the
# schema and RLS test suites. Works against a plain Postgres 16 -- no Docker,
# no Supabase CLI -- via the bootstrap shim in supabase/tests/00_bootstrap_local.sql.
set -euo pipefail

HOST="${PGHOST:-$PWD/.local-stack/socket}"
PORT="${PGPORT:-5433}"
DB="${PGDATABASE:-gbp_test}"
PSQL="psql -v ON_ERROR_STOP=1 -h $HOST -p $PORT -U postgres -q"

echo "==> resetting $DB"
dropdb   -h "$HOST" -p "$PORT" -U postgres --if-exists "$DB"
createdb -h "$HOST" -p "$PORT" -U postgres "$DB"

echo "==> bootstrap (local Supabase shim)"
$PSQL -d "$DB" -f supabase/tests/00_bootstrap_local.sql

echo "==> migrations"
for f in supabase/migrations/*.sql; do
  echo "    $(basename "$f")"
  $PSQL -d "$DB" -f "$f"
done

echo "==> seed"
$PSQL -d "$DB" -f supabase/seed.sql

echo "==> schema tests"
psql -v ON_ERROR_STOP=1 -h "$HOST" -p "$PORT" -U postgres -q -d "$DB" -f supabase/tests/01_smoke.sql

echo "==> RLS tests"
psql -v ON_ERROR_STOP=1 -h "$HOST" -p "$PORT" -U postgres -q -d "$DB" -f supabase/tests/02_rls.sql

echo
echo "PASS"
