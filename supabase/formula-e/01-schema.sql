-- Formula E on Supabase: tables, access, Row Level Security.
-- Run once in Supabase: SQL Editor > New query > paste all of this > Run
-- (then "Run and enable RLS" if Supabase shows that warning: it is a false alarm, RLS is on below).
-- Safe to run again: it only creates what is missing and resets the access rules.
--
-- One table per tab of the old Formula E Google Sheet, column for column (the app reads them back in the
-- sheet's shape, so its screens did not change). The owner's hand-built season tabs (14/15 ... 27) and
-- Records stay in the Sheet only.
-- Same pattern as Big Bash: every row carries user_id (filled in from whoever is signed in), RLS lets a
-- signed-in user see and change only their own rows, signed-out visitors get nothing, and if
-- shared.is_owner() exists (control-room supabase/owner-only.sql) every table is locked to the owner.
-- Nothing is ever deleted from the app: it has no delete grant. Fix a row by editing it.
-- The same file with formula_e replaced by f1 will serve Formula 1 (the race app takes its schema from a setting).

create schema if not exists formula_e;

-- Races (sheet tab Races). id is permanent (2627-R01 ...); round and date can change when a calendar moves.
-- heat: 1, 2 ... for the races of a double-header. status: blank, Cancelled ...
create table if not exists formula_e.races (
  row_id     bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  id         text not null,
  season     text not null check (season ~ '^\d{4}/\d{2}$'),
  round      integer check (round is null or round > 0),
  date       date,
  country    text,
  flag       text,
  city       text,
  circuit    text,
  name       text,
  heat       integer check (heat is null or heat > 0),
  status     text,
  notes      text,
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

-- Results (tab Results): one row per driver per race. id = raceId-driver (2627-R01-EVA).
-- saved_at is the sheet's updatedAt column ("2026-10-13 Wikipedia import", "2027-01-16 21:04").
create table if not exists formula_e.results (
  row_id        bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  id            text not null,
  season        text not null,
  race_id       text not null,
  driver        text not null,
  team          text,
  quali_pos     integer check (quali_pos is null or quali_pos > 0),
  grid          integer check (grid is null or grid > 0),
  finish        integer check (finish is null or finish > 0),
  status        text,
  pole          boolean,
  fastest_lap   boolean,
  points_adj    integer,
  notes         text,
  saved_at      text,
  group_fastest boolean,
  laps_down     integer check (laps_down is null or laps_down >= 0),
  pit_stops     integer check (pit_stops is null or pit_stops >= 0),
  out_reason    text,
  penalty       text,
  penalty_note  text,
  investigation boolean,
  updated_at    timestamptz not null default now(),
  unique (user_id, id)
);
create index if not exists results_race_idx on formula_e.results (user_id, race_id);

-- Drivers (tab Drivers): code is the 3-letter code the app shows.
create table if not exists formula_e.drivers (
  row_id      bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  code        text not null,
  name        text,
  flag        text,
  nationality text,
  active      boolean,
  notes       text,
  updated_at  timestamptz not null default now(),
  unique (user_id, code)
);

-- Teams (tab Teams): this season's teams, colours and powertrain.
create table if not exists formula_e.teams (
  row_id     bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  team       text not null,
  short      text,
  powertrain text,
  colour1    text,
  colour2    text,
  active     boolean,
  notes      text,
  updated_at timestamptz not null default now()
);

-- Lineups (tab Lineups): who drove for whom, by round. Blank rounds = the whole season.
create table if not exists formula_e.lineups (
  row_id     bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  season     text not null,
  driver     text not null,
  team       text,
  number     text,
  from_round integer,
  to_round   integer,
  notes      text,
  updated_at timestamptz not null default now()
);

-- Circuits (tab Circuits).
create table if not exists formula_e.circuits (
  row_id     bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  circuit    text not null,
  city       text,
  country    text,
  flag       text,
  type       text,
  notes      text,
  updated_at timestamptz not null default now()
);

-- Points (tab Points): points per position for each system (FE race points, FEQ qualifying points).
create table if not exists formula_e.points (
  row_id     bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  system     text not null,
  position   integer not null,
  points     numeric,
  notes      text,
  updated_at timestamptz not null default now()
);

-- App Settings (tab App Settings): key | value | what it does (here "about").
create table if not exists formula_e.settings (
  row_id     bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  key        text not null,
  value      text,
  about      text,
  updated_at timestamptz not null default now(),
  unique (user_id, key)
);

-- Seasons (tab Seasons): the scoring rules of each season.
create table if not exists formula_e.seasons (
  row_id                 bigint generated always as identity primary key,
  user_id                uuid not null default auth.uid() references auth.users on delete cascade,
  season                 text not null,
  pole_bonus             integer,
  fastest_lap_bonus      integer,
  fastest_lap_top10_only boolean,
  group_fastest_bonus    integer,
  notes                  text,
  quali_points           text,
  updated_at             timestamptz not null default now(),
  unique (user_id, season)
);

-- Team Lineage (tab Team Lineage): team name -> the line it belongs to, and its logo file in the
-- private bucket "logos", folder formula-e.
create table if not exists formula_e.team_lineage (
  row_id      bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  team        text not null,
  lineage     text,
  from_season text,
  to_season   text,
  notes       text,
  logo        text,
  updated_at  timestamptz not null default now()
);

-- Powertrains (tab Powertrains): which powertrain each team used, by season (2023/24 on).
create table if not exists formula_e.powertrains (
  row_id     bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  season     text not null,
  team       text not null,
  powertrain text,
  notes      text,
  updated_at timestamptz not null default now()
);

-- Keep updated_at current on every change.
create or replace function formula_e.touch() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

do $$
declare
  t text;
  locked boolean := to_regprocedure('shared.is_owner()') is not null;
begin
  foreach t in array array['races','results','drivers','teams','lineups','circuits','points','settings','seasons','team_lineage','powertrains'] loop
    execute format('alter table formula_e.%I enable row level security', t);
    execute format('create index if not exists %I on formula_e.%I (user_id)', t || '_user_idx', t);
    execute format('drop trigger if exists touch on formula_e.%I', t);
    execute format('create trigger touch before update on formula_e.%I for each row execute function formula_e.touch()', t);
    execute format('drop policy if exists "own rows" on formula_e.%I', t);
    execute format('create policy "own rows" on formula_e.%I for all to authenticated
                    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    -- Owner only (the same restrictive policy control-room supabase/owner-only.sql adds).
    if locked then
      execute format('drop policy if exists "owner only" on formula_e.%I', t);
      execute format('create policy "owner only" on formula_e.%I as restrictive for all to authenticated
                      using ((select shared.is_owner())) with check ((select shared.is_owner()))', t);
    end if;
    -- Live sync, if Supabase's publication is there.
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
       and not exists (select 1 from pg_publication_tables
                       where pubname = 'supabase_realtime' and schemaname = 'formula_e' and tablename = t) then
      execute format('alter publication supabase_realtime add table formula_e.%I', t);
    end if;
  end loop;
  if not locked then
    raise notice 'shared.is_owner() not found: run control-room supabase/owner-only.sql with formula_e in v_schemas';
  end if;
end $$;

-- Access: signed-in users only (RLS above narrows that to their own rows). No delete.
revoke all on schema formula_e from anon, public;
revoke all on all tables in schema formula_e from anon, public;
grant usage on schema formula_e to authenticated;
revoke delete on all tables in schema formula_e from authenticated;
grant select, insert, update on all tables in schema formula_e to authenticated;
grant usage, select on all sequences in schema formula_e to authenticated;
revoke execute on function formula_e.touch() from public, anon, authenticated;

-- Tell the Data API to pick up the new tables.
notify pgrst, 'reload schema';

-- Check: expect one row, tables = 11 and owner_locked = 11 (0 if owner-only.sql was never run).
select (select count(*) from pg_tables where schemaname = 'formula_e') as tables,
       (select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid
          join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'formula_e' and p.polname = 'owner only') as owner_locked;
