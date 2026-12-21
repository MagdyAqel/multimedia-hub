#!/usr/bin/env bash
# -----------------------------------------------------------------------------
# Database test runner.
#
# Spins up a throw-away PostgreSQL cluster, loads a minimal Supabase shim,
# applies every migration in supabase/migrations, the demo seed, and then runs
# supabase/tests/*.test.sql. Any failed assertion aborts with a non-zero exit.
#
# Requirements: PostgreSQL 15+ server binaries (initdb, pg_ctl) and psql.
# Set PG_BIN to point at the binaries if they are not on PATH.
# -----------------------------------------------------------------------------
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TESTS="$ROOT/supabase/tests"

if [[ -z "${PG_BIN:-}" ]]; then
  if command -v initdb >/dev/null 2>&1; then
    PG_BIN="$(dirname "$(command -v initdb)")"
  else
    PG_BIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -n1 || true)"
  fi
fi
if [[ -z "${PG_BIN}" || ! -x "$PG_BIN/initdb" ]]; then
  echo "PostgreSQL server binaries not found. Install PostgreSQL or set PG_BIN." >&2
  exit 1
fi

WORK="$(mktemp -d "${TMPDIR:-/tmp}/mmhub-pgtest.XXXXXX")"
PORT="${PGTEST_PORT:-54329}"

# initdb refuses to run as root: delegate to the postgres user when needed.
RUN=()
if [[ "$(id -u)" == "0" ]]; then
  chown postgres "$WORK"
  RUN=(runuser -u postgres --)
fi

cleanup() {
  "${RUN[@]}" "$PG_BIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

"${RUN[@]}" "$PG_BIN/initdb" -D "$WORK/data" -U postgres -A trust >/dev/null
"${RUN[@]}" "$PG_BIN/pg_ctl" -D "$WORK/data" -l "$WORK/log" -w \
  -o "-p $PORT -k $WORK -c listen_addresses=''" start >/dev/null

PSQL=(psql -X -q -h "$WORK" -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1)

echo "▶ Loading Supabase shim"
"${PSQL[@]}" -f "$TESTS/supabase_shim.sql"

for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "▶ Migration $(basename "$f")"
  "${PSQL[@]}" -f "$f"
done

echo "▶ Seed (demo data)"
"${PSQL[@]}" -f "$ROOT/supabase/seed.sql"
# Seed must be idempotent
"${PSQL[@]}" -f "$ROOT/supabase/seed.sql"

status=0
for t in "$TESTS"/*.test.sql; do
  echo "▶ Test $(basename "$t")"
  if ! "${PSQL[@]}" -o /dev/null -f "$t" 2>&1 | sed 's/^psql:[^ ]* NOTICE:  /  /'; then
    status=1
  fi
done

if [[ $status -ne 0 ]]; then
  echo "✖ Database tests failed" >&2
  exit 1
fi
echo "✔ All database tests passed"
