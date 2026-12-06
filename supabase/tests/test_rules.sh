#!/usr/bin/env bash
# The database rules on a throwaway PostgreSQL 16: supabase/migrations 0001–0004 and migration 0005
# (supabase/migrations/0005_lock_rules.sql once applied; until then docs/owner/0005_lock_rules.sql).
#
#   1. applies a stand-in for Supabase (supabase_shim.sql), then every migration twice in a row;
#   2. seeds made-up people (seed.sql) as a database with 0001–0004 can hold them, then applies 0005 twice;
#   3. checks person by person what each may do (checks.sql): waiting, blocked, approved, anonymous, administrator;
#   4. two administrators remove each other at the same moment, and block each other (audit A8a-07);
#   5. the last administrator cannot leave; 0001 and 0002 run again after 0005 keep its rules.
#
# Needs initdb, pg_ctl and psql of PostgreSQL 16. No TCP port: the server listens on a socket in the work folder.
# Run as root it uses the 'postgres' user's id inside a user namespace (PostgreSQL refuses to run as root).
#   bash supabase/tests/test_rules.sh                  → PASS/FAIL lines, then "RESULT: n passed, m failed"
#   WORK_DIR=<empty folder> bash supabase/tests/test_rules.sh     (default: a new temporary folder, removed at the end)
#   SKIP_0005=1 bash supabase/tests/test_rules.sh      → the same checks on 0001–0004 alone: shows the faults 0005 closes
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
T="$ROOT/supabase/tests"
MIG="$ROOT/supabase/migrations"
M5="$MIG/0005_lock_rules.sql"; [ -f "$M5" ] || M5="$ROOT/docs/owner/0005_lock_rules.sql"
BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"; [ -x "$BIN/initdb" ] || BIN="$(dirname "$(command -v initdb 2>/dev/null || echo /x/initdb)")"
[ -x "$BIN/initdb" ] || { echo "PostgreSQL 16 (initdb, pg_ctl) not found; set PG_BIN"; exit 2; }
if [ -n "${WORK_DIR:-}" ]; then WORK="$WORK_DIR"; mkdir -p "$WORK"; OWN=""; else WORK="$(mktemp -d)"; OWN=1; fi
AS=()
if [ "$(id -u)" = 0 ]; then
  pu=$(id -u postgres 2>/dev/null) && pg=$(id -g postgres) || { echo "run as root: a 'postgres' user is needed"; exit 2; }
  AS=(unshare --user --map-user="$pu" --map-group="$pg" --)
fi
run_as() { ${AS[@]+"${AS[@]}"} "$@"; }
run_as "$BIN/initdb" -D "$WORK/data" -A trust -U postgres --no-sync >"$WORK/initdb.log" 2>&1 || { cat "$WORK/initdb.log"; exit 2; }
mkdir -p "$WORK/sock"
run_as "$BIN/pg_ctl" -D "$WORK/data" -l "$WORK/pg.log" -o "-c listen_addresses='' -k $WORK/sock -c fsync=off" -w start >/dev/null \
  || { cat "$WORK/pg.log"; exit 2; }
cleanup() { run_as "$BIN/pg_ctl" -D "$WORK/data" -m fast -w stop >/dev/null 2>&1; [ -n "$OWN" ] && rm -rf "$WORK"; }
trap cleanup EXIT
PSQL=(psql -h "$WORK/sock" -U postgres -d postgres -X -q)

PASS=0; FAIL=0
ok()  { PASS=$((PASS+1)); echo "PASS $*"; }
bad() { FAIL=$((FAIL+1)); echo "FAIL $*"; }
apply() {   # a file must apply without an error
  if "${PSQL[@]}" -v ON_ERROR_STOP=1 -f "$1" >"$WORK/apply.log" 2>&1; then ok "applies: ${1#"$ROOT"/} ($2)"
  else bad "applies: ${1#"$ROOT"/} ($2)"; sed 's/^/    /' "$WORK/apply.log" | head -20; fi
}
q() { "${PSQL[@]}" -At -v ON_ERROR_STOP=1 -c "$1" 2>&1; }
expect() {  # expect "<what>" "<sql>" "<answer>"
  local got; got="$(q "$2")"
  if [ "$got" = "$3" ]; then ok "$1"; else bad "$1 (got: $(echo "$got" | head -3 | tr '\n' ' '))"; fi
}
checks() {  # run a file of checks and count its PASS/FAIL notices; an error outside a check counts as a failure
  "${PSQL[@]}" -v ON_ERROR_STOP=0 -f "$1" >"$WORK/checks.log" 2>&1
  while IFS= read -r line; do
    case "$line" in
      *"NOTICE:  PASS "*) ok "${line#*NOTICE:  PASS }" ;;
      *"NOTICE:  FAIL "*) bad "${line#*NOTICE:  FAIL }" ;;
      *"ERROR:"*) bad "error in $(basename "$1"): ${line#*ERROR:  }" ;;
    esac
  done <"$WORK/checks.log"
}

# ── 1–2. apply everything (each file twice), seed, then 0005 twice
apply "$T/supabase_shim.sql" "stand-in"
for f in "$MIG"/000[1-4]_*.sql; do apply "$f" "first run"; apply "$f" "second run"; done
apply "$T/seed.sql" "made-up people"
if [ -z "${SKIP_0005:-}" ]; then apply "$M5" "first run"; apply "$M5" "second run"; else echo "(0005 skipped)"; fi

# ── 3. person by person
checks "$T/checks.sql"

# ── 4. two administrators at the same moment: the first waits 2 s before it commits, the second starts meanwhile
race() {
  ( "${PSQL[@]}" -v ON_ERROR_STOP=1 -c "begin; select t.act_as('admin-a'); set local role authenticated; $1; select pg_sleep(2); commit;" \
      >"$WORK/race1.log" 2>&1 ) &
  local first=$!
  sleep 0.5
  "${PSQL[@]}" -v ON_ERROR_STOP=1 -c "begin; select t.act_as('admin-b'); set local role authenticated; $2; commit;" >"$WORK/race2.log" 2>&1
  wait "$first"
}
admins="select count(*) from public.user_roles r join public.user_access a using (user_id) where r.role = 'admin' and a.status = 'approved'"
expect "before the race: two administrators" "$admins" "2"
race "select public.admin_set_admin(t.id('admin-b'), false)" "select public.admin_set_admin(t.id('admin-a'), false)"
expect "two administrators remove each other at once: one administrator remains (A8a-07)" "$admins" "1"
grep -q "Administrators only" "$WORK/race2.log" && ok "the second removal is refused: 'Administrators only'" || bad "the second removal was not refused: $(tr '\n' ' ' <"$WORK/race2.log")"
q "select t.act_as('admin-a'); set role authenticated; select public.admin_set_admin(t.id('admin-b'), true);" >/dev/null
expect "the second administrator is back" "$admins" "2"
race "select public.admin_set_access(t.id('admin-b'), 'blocked', 'race')" "select public.admin_set_access(t.id('admin-a'), 'blocked', 'race')"
expect "two administrators block each other at once: one approved administrator remains" "$admins" "1"
expect "... and it is the first one" "select a.email from public.user_roles r join public.user_access a using (user_id) where r.role = 'admin'" "admin-a@test.invalid"

# ── 5. the last administrator cannot leave; another one can
q "select t.act_as('admin-a'); set role authenticated; select public.delete_my_account();" >"$WORK/last.log"
grep -q "without an administrator" "$WORK/last.log" && ok "the last administrator cannot delete the own account" || bad "the last administrator could leave: $(tr '\n' ' ' <"$WORK/last.log")"
q "select t.act_as('admin-a'); set role authenticated; select public.admin_set_access(t.id('admin-b'), 'approved'); select public.admin_set_admin(t.id('admin-b'), true);" >/dev/null
q "select t.act_as('admin-a'); set role authenticated; select public.delete_my_account();" >"$WORK/leave.log"
expect "with a second administrator, the first can delete the own account" "select count(*) from auth.users where email = 'admin-a@test.invalid'" "0"
expect "... and the library keeps one administrator" "$admins" "1"

# ── 5b. re-running 0001 and 0002 after 0005 keeps its rules (the order rule covers the functions)
apply "$MIG/0001_init.sql" "again after 0005"
apply "$MIG/0002_highlights.sql" "again after 0005"
expect "after the re-run: eight restrictive policies" "select count(*) from pg_policies where schemaname = 'public' and permissive = 'RESTRICTIVE'" "8"
expect "after the re-run: delete_my_data still removes highlights and the profile name" \
  "select (prosrc like '%public.highlights%' and prosrc like '%display_name = null%')::text from pg_proc where proname = 'delete_my_data'" "true"

echo
echo "RESULT: $PASS passed, $FAIL failed"
[ "$FAIL" = 0 ]
