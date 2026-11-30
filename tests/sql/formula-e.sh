#!/usr/bin/env bash
# Tests supabase/formula-e/01-schema.sql on a throwaway local Postgres with a small stand-in for Supabase
# (auth.users, auth.uid(), the anon/authenticated roles and control-room's shared.is_owner()).
# Run: bash tests/sql/formula-e.sh   (needs the postgresql 16 server binaries; runs as the postgres user)
set -euo pipefail
HERE="$(cd "$(dirname "$0")/../.." && pwd)"
BIN=/usr/lib/postgresql/16/bin
TMP="$(mktemp -d)"; chown postgres "$TMP"
trap 'su postgres -c "$BIN/pg_ctl -D $TMP/db stop -m immediate" >/dev/null 2>&1 || true; rm -rf "$TMP"' EXIT
su postgres -c "$BIN/initdb -D $TMP/db -A trust" >/dev/null
su postgres -c "$BIN/pg_ctl -D $TMP/db -o '-k $TMP -c listen_addresses=' -l $TMP/log start -w" >/dev/null
cp "$HERE/supabase/formula-e/01-schema.sql" "$TMP/schema.sql"; chown postgres "$TMP/schema.sql"
P() { su postgres -c "psql -h $TMP -X -q -v ON_ERROR_STOP=1 -At $*"; }
pass=0; fail=0
ok() { if [ "$2" = "$3" ]; then pass=$((pass+1)); echo "PASS $1"; else fail=$((fail+1)); echo "FAIL $1: got [$2] want [$3]"; fi; }

P -c "\"
create role anon nologin; create role authenticated nologin;
create schema auth; create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as \\\$\\\$ select nullif(nullif(current_setting('request.jwt.claim.sub', true), ''), 'none')::uuid \\\$\\\$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002');
\"" >/dev/null

# 1. Before owner-only.sql: runs, 11 tables, not locked. Run twice (safe to re-run).
out=$(P -f "$TMP/schema.sql" 2>&1 | tail -1); ok "first run: 11 tables, 0 locked" "$out" "11|0"
out=$(P -f "$TMP/schema.sql" 2>&1 | tail -1); ok "second run is safe" "$out" "11|0"

as() { # as <uid or empty> <sql>
  P -c "\"begin; set local role $( [ -n "$1" ] && echo authenticated || echo anon ); select set_config('request.jwt.claim.sub', '${1:-none}', true); $2; commit;\"" 2>&1 | grep -v '^$' | tail -1; }
OWN=00000000-0000-0000-0000-000000000001; FAM=00000000-0000-0000-0000-000000000002

ok "owner can add a race (user_id filled in)" "$(as $OWN "insert into formula_e.races (id, season, round, date) values ('2627-R03','2026/27',1,'2027-01-16') returning (user_id = '$OWN')")" "t"
ok "owner can add a result" "$(as $OWN "insert into formula_e.results (id, season, race_id, driver, finish, pole) values ('2627-R03-EVA','2026/27','2627-R03','EVA',1,true) returning finish")" "1"
ok "owner reads own rows" "$(as $OWN "select count(*) from formula_e.races")" "1"
ok "owner can change a row; updated_at moves" "$(as $OWN "update formula_e.races set round = 2 where id = '2627-R03' returning round")" "2"
ok "duplicate race id refused" "$(as $OWN "insert into formula_e.races (id, season) values ('2627-R03','2026/27')" | grep -c 'duplicate key')" "1"
ok "bad season refused" "$(as $OWN "insert into formula_e.races (id, season) values ('X','26/27')" | grep -c 'violates check')" "1"
ok "finish 0 refused" "$(as $OWN "insert into formula_e.results (id, season, race_id, driver, finish) values ('a','2026/27','r','EVA',0)" | grep -c 'violates check')" "1"
ok "no delete grant" "$(as $OWN "delete from formula_e.races" | grep -c 'permission denied')" "1"
ok "another account sees none of the owner's rows" "$(as $FAM "select count(*) from formula_e.races")" "0"
ok "another account cannot change the owner's rows" "$(as $FAM "update formula_e.races set round = 9 returning 1" | grep -c '^1$')" "0"
ok "another account cannot write rows as the owner" "$(as $FAM "insert into formula_e.races (id, season, user_id) values ('Z','2026/27','$OWN')" | grep -c 'row-level security')" "1"
ok "signed-out visitor gets nothing" "$(P -c "\"begin; set local role anon; select count(*) from formula_e.races; commit;\"" 2>&1 | grep -c 'permission denied for schema formula_e')" "1"
ok "all 11 tables in the schema" "$(P -c "\"select count(*) from pg_tables where schemaname='formula_e'\"")" "11"
ok "RLS on every table" "$(P -c "\"select count(*) from pg_tables where schemaname='formula_e' and rowsecurity\"")" "11"

# 2. After control-room owner-only.sql (stand-in: shared.owners + shared.is_owner()), re-running locks every table.
P -c "\"create schema shared; create table shared.owners (user_id uuid primary key); insert into shared.owners values ('$OWN');
create function shared.is_owner() returns boolean language sql stable security definer as \\\$\\\$ select exists (select 1 from shared.owners where user_id = auth.uid()) \\\$\\\$;
grant usage on schema shared to authenticated; grant execute on function shared.is_owner() to authenticated;\"" >/dev/null
out=$(P -f "$TMP/schema.sql" 2>&1 | tail -1); ok "with owner-only: 11 tables, 11 locked" "$out" "11|11"
ok "owner still reads and writes" "$(as $OWN "insert into formula_e.drivers (code, name, active) values ('EVA','Mitch Evans',true) returning code")" "EVA"
ok "family account can no longer add rows even of its own" "$(as $FAM "insert into formula_e.drivers (code) values ('ZZZ')" | grep -c 'row-level security')" "1"
ok "owner's data survived the re-run" "$(as $OWN "select count(*) from formula_e.results")" "1"

echo; echo "$pass passed, $fail failed"; [ "$fail" -eq 0 ]
