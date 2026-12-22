-- Sports Hub on Supabase, script 01: the hub's foundations and the Test cricket scorebook.
-- Run once in Supabase: SQL Editor > New query > paste all of this > Run
-- (then "Run and enable RLS" if Supabase shows that warning: it is a false alarm, RLS is on below).
-- Safe to run again: it only creates what is missing and resets the access rules.
-- It makes a new area called "sports" and touches nothing in cricket, formula_e or any other app.
--
-- The same pattern as the other apps: every row carries user_id (filled in from whoever is signed in),
-- "own rows" lets a signed-in user see and change only their own rows, signed-out visitors get nothing,
-- and if shared.is_owner() exists every table is also locked to the owner.
-- Nothing is ever deleted from the hub: there is no delete grant. A row is cleared by blanking it.

create schema if not exists sports;

-- Hub settings: key | value.
create table if not exists sports.settings (
  row_id     bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  key        text not null,
  value      text,
  updated_at timestamptz not null default now(),
  unique (user_id, key)
);

-- Your notes and "I was there" ticks, for every sport. A note hangs off a match, player, team or season:
-- kind says which, ref is its id (a men's Test is its Test number, for example 2653).
create table if not exists sports.notes (
  row_id     bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  sport      text not null,
  kind       text not null check (kind in ('match','player','team','season')),
  ref        text not null,
  date       date,
  body       text,
  was_there  boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, sport, kind, ref)
);

-- Matches with a scorebook. id is permanent (test-1528713). Dates and times are local to the ground.
-- winner: a team code, 'draw', 'tie' or 'nr' (no result). Blank = still being played.
create table if not exists sports.cricket_matches (
  row_id          bigint generated always as identity primary key,
  user_id         uuid not null default auth.uid() references auth.users on delete cascade,
  id              text not null,
  format          text not null default 'Test' check (format in ('Test','ODI','T20I','T20')),
  season          text not null,
  series          text,
  title           text,
  test_no         integer,
  home            text not null,
  away            text not null,
  venue           text,
  city            text,
  start_date      date,
  end_date        date,
  start_time      text check (start_time is null or start_time ~ '^\d{2}:\d{2}$'),
  toss_winner     text,
  toss_decision   text check (toss_decision is null or toss_decision in ('bat','bowl')),
  winner          text,
  margin          text,
  player_of_match text,
  espn_event      text,
  espn_league     text,
  notes           text,
  updated_at      timestamptz not null default now(),
  unique (user_id, id)
);

-- One row per innings: sundries, total and overs. balls is legal balls (70.2 overs = 422).
create table if not exists sports.cricket_innings (
  row_id     bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  match_id   text not null,
  inn        smallint not null check (inn between 1 and 4),
  team       text,
  byes       integer check (byes >= 0),
  leg_byes   integer check (leg_byes >= 0),
  wides      integer check (wides >= 0),
  no_balls   integer check (no_balls >= 0),
  penalties  integer check (penalties >= 0),
  runs       integer check (runs >= 0),
  wickets    integer check (wickets between 0 and 10),
  declared   boolean not null default false,
  balls      integer check (balls >= 0),
  fow        text,
  updated_at timestamptz not null default now(),
  unique (user_id, match_id, inn)
);

-- One row per batter per innings; pos is the line in the scorebook.
-- how: no (not out), b, c, cb (caught and bowled), lbw, st, ro (run out), hw (hit wicket), rh (retired hurt), oth.
create table if not exists sports.cricket_batting (
  row_id     bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  match_id   text not null,
  inn        smallint not null check (inn between 1 and 4),
  pos        smallint not null check (pos between 1 and 20),
  name       text,
  how        text not null default 'no' check (how in ('no','b','c','cb','lbw','st','ro','hw','rh','oth')),
  bowler     text,
  fielder    text,
  runs       integer check (runs >= 0),
  balls      integer check (balls >= 0),
  fours      integer check (fours >= 0),
  sixes      integer check (sixes >= 0),
  updated_at timestamptz not null default now(),
  unique (user_id, match_id, inn, pos)
);

-- One row per bowler per innings. inn is the innings they bowled in. balls is legal balls (17.3 overs = 105).
create table if not exists sports.cricket_bowling (
  row_id     bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  match_id   text not null,
  inn        smallint not null check (inn between 1 and 4),
  pos        smallint not null check (pos between 1 and 20),
  name       text,
  balls      integer check (balls >= 0),
  maidens    integer check (maidens >= 0),
  runs       integer check (runs >= 0),
  wickets    integer check (wickets between 0 and 10),
  updated_at timestamptz not null default now(),
  unique (user_id, match_id, inn, pos)
);

-- Keep updated_at current on every change.
create or replace function sports.touch() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

do $$
declare
  t text;
  locked boolean := to_regprocedure('shared.is_owner()') is not null;
begin
  foreach t in array array['settings','notes','cricket_matches','cricket_innings','cricket_batting','cricket_bowling'] loop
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
revoke all on schema sports from anon, public;
revoke all on all tables in schema sports from anon, public;
grant usage on schema sports to authenticated;
revoke all on all tables in schema sports from authenticated;
grant select, insert, update on all tables in schema sports to authenticated;
grant usage, select on all sequences in schema sports to authenticated;
revoke execute on function sports.touch() from public, anon, authenticated;

-- Tell the Data API to pick up the new tables.
notify pgrst, 'reload schema';

-- Check: expect one row, tables = 6 and owner_locked = 6 (0 if owner-only.sql was never run).
select (select count(*) from pg_tables where schemaname = 'sports') as tables,
       (select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid
          join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'sports' and p.polname = 'owner only') as owner_locked;
