-- Sports Hub on Supabase, script 02: Big Bash scores and player details.
-- Run once, after 01-schema.sql: SQL Editor > New query > paste all of this > Run
-- (then "Run and enable RLS" if Supabase shows that warning: it is a false alarm, RLS is on below).
-- Safe to run again. It adds two tables to "sports" and changes nothing that is already there:
-- the Test scorebook, the old Big Bash app (cricket) and every other app are untouched.
-- The hub fills in the season's fixtures and the results so far the first time Big Bash is opened.

-- One row per game. id is permanent: BBL16-01 ... BBL16-40, finals BBL16-Q, -K, -C, -F. Times are Melbourne time.
-- *_balls and max_balls are legal balls (18.4 overs = 112). max_balls is overs a side after rain (blank = 20 overs).
-- target is the revised target when rain changed it (DLS). bat_first is 'home' or 'away'.
-- result is blank when the scores decide it; else nr, abandoned, or who won the Super Over (home, away).
-- filled: the hub put the score in, not you.
create table if not exists sports.t20_matches (
  row_id     bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  id         text not null,
  comp       text not null default 'BBL',
  season     text not null default '2026/27',
  match_no   integer,
  stage      text not null default 'League' check (stage in ('League','Qualifier','Knockout','Challenger','Final')),
  date       date,
  start_time text check (start_time is null or start_time ~ '^\d{2}:\d{2}$'),
  home       text,
  away       text,
  venue      text,
  bat_first  text check (bat_first in ('home','away')),
  home_runs  integer check (home_runs >= 0),
  home_wkts  integer check (home_wkts between 0 and 10),
  home_balls integer check (home_balls >= 0),
  away_runs  integer check (away_runs >= 0),
  away_wkts  integer check (away_wkts between 0 and 10),
  away_balls integer check (away_balls >= 0),
  max_balls  integer check (max_balls > 0),
  target     integer check (target > 0),
  result     text check (result in ('nr','abandoned','home','away')),
  filled     boolean not null default false,
  espn_event text,
  notes      text,
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

-- One row per player per game: batting (runs, balls faced, fours, sixes) and bowling (wickets, conceded). side is their team.
create table if not exists sports.t20_players (
  row_id     bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  match_id   text not null,
  side       text not null check (side in ('home','away')),
  pos        smallint not null check (pos between 1 and 20),
  name       text,
  runs       integer check (runs >= 0),
  balls      integer check (balls >= 0),
  fours      integer check (fours >= 0),
  sixes      integer check (sixes >= 0),
  wickets    integer check (wickets between 0 and 10),
  conceded   integer check (conceded >= 0),
  updated_at timestamptz not null default now(),
  unique (user_id, match_id, side, pos)
);
-- Adds balls faced if an earlier copy of this script was run without it.
alter table sports.t20_players add column if not exists balls integer check (balls >= 0);

do $$
declare
  t text;
  locked boolean := to_regprocedure('shared.is_owner()') is not null;
begin
  foreach t in array array['t20_matches','t20_players'] loop
    execute format('alter table sports.%I enable row level security', t);
    execute format('create index if not exists %I on sports.%I (user_id)', t || '_user_idx', t);
    execute format('drop trigger if exists touch on sports.%I', t);
    execute format('create trigger touch before update on sports.%I for each row execute function sports.touch()', t);
    execute format('drop policy if exists "own rows" on sports.%I', t);
    execute format('create policy "own rows" on sports.%I for all to authenticated
                    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    -- Owner only (the same restrictive policy control-room supabase/owner-only.sql adds).
    if locked then
      execute format('drop policy if exists "owner only" on sports.%I', t);
      execute format('create policy "owner only" on sports.%I as restrictive for all to authenticated
                      using ((select shared.is_owner())) with check ((select shared.is_owner()))', t);
    end if;
  end loop;
  if not locked then
    raise notice 'shared.is_owner() not found: run control-room supabase/owner-only.sql with sports in v_schemas';
  end if;
end $$;

-- Access: signed-in users only (RLS above narrows that to their own rows). No delete.
revoke all on sports.t20_matches, sports.t20_players from anon, public, authenticated;
grant select, insert, update on sports.t20_matches, sports.t20_players to authenticated;
grant usage, select on all sequences in schema sports to authenticated;

-- Tell the Data API to pick up the new tables.
notify pgrst, 'reload schema';

-- Check: expect one row, tables = 2, owner_locked = 2 (0 if owner-only.sql was never run) and balls_faced = 1.
select (select count(*) from pg_tables where schemaname = 'sports' and tablename like 't20%') as tables,
       (select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid
          join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'sports' and c.relname like 't20%' and p.polname = 'owner only') as owner_locked,
       (select count(*) from information_schema.columns
        where table_schema = 'sports' and table_name = 't20_players' and column_name = 'balls') as balls_faced;
