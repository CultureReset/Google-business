#!/usr/bin/env bash
# Brings up a real Postgres + PostgREST backend WITHOUT Docker.
#
# The Supabase CLI needs Docker, which plenty of machines and CI runners do not
# have. PostgREST is the same API layer Supabase serves data through, so running
# it directly against a local Postgres gives an honest backend: identical REST
# semantics, identical RLS enforcement, identical JWT claims.
#
#   scripts/local-stack.sh up     # initdb, migrate, seed, start PostgREST
#   scripts/local-stack.sh down
#   scripts/local-stack.sh token <email>   # mint a JWT for a seeded user
set -euo pipefail

PGBIN="${PGBIN:-/usr/lib/postgresql/16/bin}"
RUNDIR="${RUNDIR:-$PWD/.local-stack}"
PGDATA="$RUNDIR/pgdata"
SOCKET="$RUNDIR/socket"
PGPORT="${PGPORT:-5433}"
DB="${DB:-gbp}"
API_PORT="${API_PORT:-54321}"
PGRST_PORT="${PGRST_PORT:-54322}"
JWT_SECRET="${JWT_SECRET:-super-secret-jwt-token-with-at-least-32-characters-long}"
POSTGREST="${POSTGREST:-postgrest}"

psql_() { psql -v ON_ERROR_STOP=1 -h "$SOCKET" -p "$PGPORT" -U postgres "$@"; }

# Postgres refuses to run as root. In containers (where root is common) drop to
# the postgres system user for initdb/pg_ctl only; everything else stays as-is.
as_pg() {
  if [ "$(id -u)" = "0" ]; then
    su postgres -s /bin/sh -c "$*"
  else
    sh -c "$*"
  fi
}

up() {
  mkdir -p "$SOCKET"
  if [ "$(id -u)" = "0" ]; then chown -R postgres "$RUNDIR"; fi
  if [ ! -d "$PGDATA" ]; then
    echo "==> initdb"
    as_pg "$PGBIN/initdb -D $PGDATA -A trust -U postgres" >/dev/null
  fi
  if ! "$PGBIN/pg_isready" -h "$SOCKET" -p "$PGPORT" >/dev/null 2>&1; then
    echo "==> starting postgres on $PGPORT"
    as_pg "$PGBIN/pg_ctl -D $PGDATA -l $RUNDIR/pg.log -o '-k $SOCKET -p $PGPORT' start" >/dev/null
    sleep 1
  fi

  echo "==> resetting $DB"
  dropdb   -h "$SOCKET" -p "$PGPORT" -U postgres --if-exists "$DB"
  createdb -h "$SOCKET" -p "$PGPORT" -U postgres "$DB"

  psql_ -q -d "$DB" -f supabase/tests/00_bootstrap_local.sql
  for f in supabase/migrations/*.sql; do
    echo "    $(basename "$f")"
    psql_ -q -d "$DB" -f "$f"
  done
  psql_ -q -d "$DB" -f supabase/seed.sql
  # Grants must run after the tables exist.
  psql_ -q -d "$DB" -c "grant select, insert, update, delete on all tables in schema public to anon, authenticated;
                        grant usage, select on all sequences in schema public to anon, authenticated;
                        grant execute on all functions in schema public to anon, authenticated;"

  cat > "$RUNDIR/postgrest.conf" <<CONF
db-uri = "postgres://postgres@localhost:$PGPORT/$DB?host=$SOCKET"
db-schemas = "public"
db-anon-role = "anon"
jwt-secret = "$JWT_SECRET"
server-port = $PGRST_PORT
server-host = "127.0.0.1"
db-pool = 10
CONF

  echo "==> starting PostgREST on 127.0.0.1:$PGRST_PORT"
  nohup "$POSTGREST" "$RUNDIR/postgrest.conf" > "$RUNDIR/postgrest.log" 2>&1 &
  echo $! > "$RUNDIR/postgrest.pid"
  sleep 1

  echo "==> starting Supabase-shaped gateway on http://127.0.0.1:$API_PORT"
  PGHOST="$SOCKET" PGPORT="$PGPORT" PGDATABASE="$DB" \
  GATEWAY_PORT="$API_PORT" PGRST_URL="http://127.0.0.1:$PGRST_PORT" JWT_SECRET="$JWT_SECRET" \
  nohup node scripts/local-gateway.mjs > "$RUNDIR/gateway.log" 2>&1 &
  echo $! > "$RUNDIR/gateway.pid"
  for _ in $(seq 1 30); do
    if curl -sf "http://127.0.0.1:$API_PORT/" >/dev/null 2>&1; then break; fi
    sleep 0.5
  done
  echo
  echo "API   http://127.0.0.1:$API_PORT"
  echo "anon  $(node scripts/mint-jwt.mjs anon)"
  echo
  echo "Put these in .env.local:"
  echo "  NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:$API_PORT"
  echo "  NEXT_PUBLIC_SUPABASE_ANON_KEY=$(node scripts/mint-jwt.mjs anon)"
}

down() {
  for p in postgrest gateway; do
    [ -f "$RUNDIR/$p.pid" ] && kill "$(cat "$RUNDIR/$p.pid")" 2>/dev/null || true
    rm -f "$RUNDIR/$p.pid"
  done
  as_pg "$PGBIN/pg_ctl -D $PGDATA stop" >/dev/null 2>&1 || true
  echo "stopped"
}

# PostgREST caches the schema, so a new migration or RPC is invisible until it
# is told to look again.
reload() {
  psql_ -q -d "$DB" -c "notify pgrst, 'reload schema';"
  echo "schema cache reloaded"
}

case "${1:-up}" in
  up) up ;;
  down) down ;;
  reload) reload ;;
  token) node scripts/mint-jwt.mjs "${2:?email or 'anon' required}" ;;
  *) echo "usage: $0 {up|down|reload|token <email|anon>}"; exit 1 ;;
esac
