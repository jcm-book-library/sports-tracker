#!/usr/bin/env bash
# Tests supabase/sports/01-schema.sql on a throwaway local Postgres with a small stand-in for Supabase
# (auth.users, auth.uid(), the anon/authenticated roles and control-room's shared.is_owner()).
# Run: bash tests/sql/sports.sh   (needs the postgresql 16 server binaries; runs as the postgres user)
set -euo pipefail
HERE="$(cd "$(dirname "$0")/../.." && pwd)"
BIN=/usr/lib/postgresql/16/bin
TMP="$(mktemp -d)"; chown postgres "$TMP"
trap 'su postgres -c "$BIN/pg_ctl -D $TMP/db stop -m immediate" >/dev/null 2>&1 || true; rm -rf "$TMP"' EXIT
su postgres -c "$BIN/initdb -D $TMP/db -A trust" >/dev/null
su postgres -c "$BIN/pg_ctl -D $TMP/db -o '-k $TMP -c listen_addresses=' -l $TMP/log start -w" >/dev/null
cp "$HERE/supabase/sports/01-schema.sql" "$TMP/schema.sql"; chown postgres "$TMP/schema.sql"
cp "$HERE/supabase/sports/02-big-bash.sql" "$TMP/two.sql"; chown postgres "$TMP/two.sql"
cp "$HERE/supabase/sports/03-big-bash-players.sql" "$TMP/three.sql"; chown postgres "$TMP/three.sql"
cp "$HERE/supabase/sports/04-football.sql" "$TMP/four.sql"; chown postgres "$TMP/four.sql"
cp "$HERE/supabase/sports/05-football-scorers.sql" "$TMP/five.sql"; chown postgres "$TMP/five.sql"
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

# 1. Before owner-only.sql: runs, 6 tables, not locked. Run twice (safe to re-run).
out=$(P -f "$TMP/schema.sql" 2>&1 | tail -1); ok "first run: 6 tables, 0 locked" "$out" "6|0"
out=$(P -f "$TMP/schema.sql" 2>&1 | tail -1); ok "second run is safe" "$out" "6|0"

as() { # as <uid or empty> <sql>
  P -c "\"begin; set local role $( [ -n "$1" ] && echo authenticated || echo anon ); select set_config('request.jwt.claim.sub', '${1:-none}', true); $2; commit;\"" 2>&1 | grep -v '^$' | tail -1; }
OWN=00000000-0000-0000-0000-000000000001; FAM=00000000-0000-0000-0000-000000000002
BAT="insert into sports.cricket_batting (match_id, inn, pos"

ok "owner can add a match (user_id filled in)" "$(as $OWN "insert into sports.cricket_matches (id, season, home, away) values ('test-1','2026/27','AUS','NZ') returning (user_id = '$OWN')")" "t"
ok "owner can add a batter" "$(as $OWN "$BAT, name, runs) values ('test-1',1,1,'Head',12) returning how")" "no"
ok "sending one box changes only that box" "$(as $OWN "$BAT, balls) values ('test-1',1,1,30) on conflict (user_id, match_id, inn, pos) do update set balls = excluded.balls returning name || runs || '/' || balls")" "Head12/30"
ok "duplicate line refused without upsert" "$(as $OWN "$BAT) values ('test-1',1,1)" | grep -c 'duplicate key')" "1"
ok "unknown way of getting out refused" "$(as $OWN "$BAT, how) values ('test-1',1,2,'zz')" | grep -c 'violates check')" "1"
ok "eleven wickets refused" "$(as $OWN "insert into sports.cricket_innings (match_id, inn, wickets) values ('test-1',1,11)" | grep -c 'violates check')" "1"
ok "no delete grant" "$(as $OWN "delete from sports.cricket_batting" | grep -c 'permission denied')" "1"
ok "another account sees none of the owner's rows" "$(as $FAM "select count(*) from sports.cricket_batting")" "0"
ok "another account cannot change the owner's rows" "$(as $FAM "update sports.cricket_batting set runs = 9 returning 1" | grep -c '^1$')" "0"
ok "another account cannot write rows as the owner" "$(as $FAM "$BAT, user_id) values ('test-1',1,3,'$OWN')" | grep -c 'row-level security')" "1"
for t in settings notes cricket_matches cricket_innings cricket_batting cricket_bowling; do
  ok "signed-out visitor gets nothing from $t" "$(P -c "\"begin; set local role anon; select count(*) from sports.$t; commit;\"" 2>&1 | grep -c 'permission denied for schema sports')" "1"
done
ok "RLS on every table" "$(P -c "\"select count(*) from pg_tables where schemaname='sports' and rowsecurity\"")" "6"

# 2. After control-room owner-only.sql (stand-in: shared.owners + shared.is_owner()), re-running locks every table.
P -c "\"create schema shared; create table shared.owners (user_id uuid primary key); insert into shared.owners values ('$OWN');
create function shared.is_owner() returns boolean language sql stable security definer as \\\$\\\$ select exists (select 1 from shared.owners where user_id = auth.uid()) \\\$\\\$;
grant usage on schema shared to authenticated; grant execute on function shared.is_owner() to authenticated;\"" >/dev/null
out=$(P -f "$TMP/schema.sql" 2>&1 | tail -1); ok "with owner-only: 6 tables, 6 locked" "$out" "6|6"
ok "owner still reads and writes" "$(as $OWN "insert into sports.notes (sport, kind, ref, was_there) values ('cricket','match','2653',true) returning ref")" "2653"
ok "family account can no longer add rows even of its own" "$(as $FAM "insert into sports.settings (key) values ('x')" | grep -c 'row-level security')" "1"
ok "owner's data survived the re-run" "$(as $OWN "select runs from sports.cricket_batting")" "12"

# 3. Script 02 (Big Bash) on top of 01 with data already in it.
out=$(P -f "$TMP/two.sql" 2>&1 | tail -1); ok "script 02: 2 tables, 2 locked" "$out" "2|2|1"
out=$(P -f "$TMP/two.sql" 2>&1 | tail -1); ok "script 02 is safe to run again" "$out" "2|2|1"
P -c "\"alter table sports.t20_players drop column balls\"" >/dev/null; out=$(P -f "$TMP/two.sql" 2>&1 | tail -1); ok "adds balls faced where the first copy had been run" "$out" "2|2|1"
ok "scorebook rows untouched by 02" "$(as $OWN "select runs from sports.cricket_batting")" "12"
ok "owner can add a game" "$(as $OWN "insert into sports.t20_matches (id, home, away, max_balls, target) values ('BBL16-06','THU','SIX',102,169) returning season")" "2026/27"
ok "one box changes only that box" "$(as $OWN "insert into sports.t20_matches (id, home_runs) values ('BBL16-06',163) on conflict (user_id, id) do update set home_runs = excluded.home_runs returning home || home_runs || target")" "THU163169"
ok "owner can add a player" "$(as $OWN "insert into sports.t20_players (match_id, side, pos, name, wickets) values ('BBL16-06','home',1,'Sams',2) returning wickets")" "2"
ok "bad result refused" "$(as $OWN "update sports.t20_matches set result = 'zz'" | grep -c 'violates check')" "1"
ok "no delete grant on games" "$(as $OWN "delete from sports.t20_matches" | grep -c 'permission denied')" "1"
ok "another account sees no games" "$(as $FAM "select count(*) from sports.t20_matches")" "0"
ok "another account can't add games" "$(as $FAM "insert into sports.t20_matches (id) values ('x')" | grep -c 'row-level security')" "1"
ok "signed-out visitor gets no games" "$(P -c "\"begin; set local role anon; select count(*) from sports.t20_matches; commit;\"" 2>&1 | grep -c 'permission denied for schema sports')" "1"
ok "RLS on all 8 tables" "$(P -c "\"select count(*) from pg_tables where schemaname='sports' and rowsecurity\"")" "8"

# 4. Script 03 on top of players already typed in the first layout.
B4="$(P -c "\"select md5(string_agg(row(row_id,match_id,side,pos,name,runs,balls,fours,sixes,wickets,conceded,updated_at)::text, '|' order by row_id)) from sports.t20_players\"")"
ok "line 21 refused before script 03" "$(as $OWN "insert into sports.t20_players (match_id, side, pos) values ('BBL16-06','home',21)" | grep -c 'violates check')" "1"
out=$(P -f "$TMP/three.sql" 2>&1 | tail -1); ok "script 03: 2 columns" "$out" "2|1"
out=$(P -f "$TMP/three.sql" 2>&1 | tail -1); ok "script 03 is safe to run again" "$out" "2|1"
ok "everything typed before is exactly as it was" "$(P -c "\"select md5(string_agg(row(row_id,match_id,side,pos,name,runs,balls,fours,sixes,wickets,conceded,updated_at)::text, '|' order by row_id)) from sports.t20_players\"")" "$B4"
ok "old rows are not out, not DNB" "$(as $OWN "select count(*) from sports.t20_players where not is_out and not did_not_bat")" "1"
ok "a bowler on line 21" "$(as $OWN "insert into sports.t20_players (match_id, side, pos, name, wickets) values ('BBL16-06','home',21,'Sams',1) returning pos")" "21"
ok "line 41 refused" "$(as $OWN "insert into sports.t20_players (match_id, side, pos) values ('BBL16-06','home',41)" | grep -c 'violates check')" "1"
out=$(P -f "$TMP/two.sql" 2>&1 | tail -1); ok "running 02 again after 03 does no harm" "$out" "2|2|1"
ok "another account still sees no players" "$(as $FAM "select count(*) from sports.t20_players")" "0"

# 5. Script 04 (football) on top of everything above.
ALL="$(P -c "\"select md5((select string_agg(x::text, '|' order by row_id) from sports.t20_players x) || (select string_agg(x::text, '|' order by row_id) from sports.t20_matches x) || (select string_agg(x::text, '|' order by row_id) from sports.cricket_batting x))\"")"
out=$(P -f "$TMP/four.sql" 2>&1 | tail -1); ok "script 04: 1 table, locked" "$out" "1|1"
ok "owner can add a football game" "$(as $OWN "insert into sports.football_matches (id, matchday, home, away) values ('ALM27-001',1,'SYD','WSW') returning comp || season")" "ALM2026/27"
ok "one score changes only that box" "$(as $OWN "insert into sports.football_matches (id, home_goals) values ('ALM27-001',2) on conflict (user_id, id) do update set home_goals = excluded.home_goals returning home || home_goals || away")" "SYD2WSW"
ok "the checker leaves your score alone" "$(as $OWN "insert into sports.football_matches (id, real_home, real_away) values ('ALM27-001',0,0) on conflict (user_id, id) do update set real_home = excluded.real_home, real_away = excluded.real_away returning home_goals || '-' || real_home")" "2-0"
out=$(P -f "$TMP/four.sql" 2>&1 | tail -1); ok "script 04 is safe to run again" "$out" "1|1"
ok "your score survived the re-run" "$(as $OWN "select home_goals from sports.football_matches")" "2"
ok "a silly score refused" "$(as $OWN "update sports.football_matches set home_goals = 100" | grep -c 'violates check')" "1"
ok "no delete grant on football" "$(as $OWN "delete from sports.football_matches" | grep -c 'permission denied')" "1"
ok "another account sees no football" "$(as $FAM "select count(*) from sports.football_matches")" "0"
ok "another account can't add football" "$(as $FAM "insert into sports.football_matches (id) values ('x')" | grep -c 'row-level security')" "1"
ok "signed-out visitor gets no football" "$(P -c "\"begin; set local role anon; select count(*) from sports.football_matches; commit;\"" 2>&1 | grep -c 'permission denied for schema sports')" "1"
ok "RLS on all 9 tables" "$(P -c "\"select count(*) from pg_tables where schemaname='sports' and rowsecurity\"")" "9"
ok "cricket and Big Bash rows untouched by 04" "$(P -c "\"select md5((select string_agg(x::text, '|' order by row_id) from sports.t20_players x) || (select string_agg(x::text, '|' order by row_id) from sports.t20_matches x) || (select string_agg(x::text, '|' order by row_id) from sports.cricket_batting x))\"")" "$ALL"

# 6. Script 05 (scorers you type) on top of scores already typed.
FB="$(P -c "\"select md5(string_agg(row(row_id,id,home,away,home_goals,away_goals,crowd,real_home,home_scorers,updated_at)::text, '|' order by row_id)) from sports.football_matches\"")"
out=$(P -f "$TMP/five.sql" 2>&1 | tail -1); ok "script 05: 2 columns" "$out" "2|0"
out=$(P -f "$TMP/five.sql" 2>&1 | tail -1); ok "script 05 is safe to run again" "$out" "2|0"
ok "football rows exactly as they were" "$(P -c "\"select md5(string_agg(row(row_id,id,home,away,home_goals,away_goals,crowd,real_home,home_scorers,updated_at)::text, '|' order by row_id)) from sports.football_matches\"")" "$FB"
ok "owner can add scorers" "$(as $OWN "insert into sports.football_matches (id, my_home_scorers) values ('ALM27-001','Smith 9') on conflict (user_id, id) do update set my_home_scorers = excluded.my_home_scorers returning my_home_scorers || home_goals")" "Smith 92"
out=$(P -f "$TMP/four.sql" 2>&1 | tail -1); ok "running 04 again after 05 does no harm" "$out" "1|1"
ok "another account sees no scorers" "$(as $FAM "select count(my_home_scorers) from sports.football_matches")" "0"

echo; echo "$pass passed, $fail failed"; [ "$fail" -eq 0 ]
