-- Sports Hub on Supabase, script 06: motorsport (Formula E first; Formula 1 and the rest will use the same tables).
-- Run once, after 01-schema.sql: SQL Editor > New query > paste all of this > Run
-- (then "Run and enable RLS" if Supabase shows that warning: it is a false alarm, RLS is on below).
-- Safe to run again. It adds new tables to "sports" and COPIES your Formula E records into them.
-- The old Formula E app and its area "formula_e" are only read, never changed. Nothing else in "sports" is touched.

-- Races. id is permanent (2627-R03). date is the date at the track; aus_date and aus_time are when it starts in Melbourne.
-- seats: driver changes from this race on, for example "Fortescue 30=ARO"; with ~ instead of = it is for this race only.
create table if not exists sports.motor_races (
  row_id        bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  series        text not null default 'fe',
  id            text not null,
  season        text,
  round         integer check (round > 0),
  date          date,
  aus_date      date,
  aus_time      text check (aus_time is null or aus_time ~ '^\d{2}:\d{2}$'),
  country       text,
  flag          text,
  city          text,
  circuit       text,
  name          text,
  heat          integer check (heat > 0),
  status        text,
  seats         text,
  notes         text,
  updated_at    timestamptz not null default now(),
  unique (user_id, series, id)
);

-- What you type: one row per session (Q qualifying, R race; F1 will add FP1, SQ, S ...).
-- finish_order: driver codes in order, "DEN GUN EVA". outs: "BAR DNF Crash; GUN DSQ". grid: only where a car
-- started somewhere other than its qualifying place, "BAR 22". fastest: one driver code.
create table if not exists sports.motor_sessions (
  row_id        bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  series        text not null default 'fe',
  race_id       text not null,
  session       text not null,
  finish_order  text,
  outs          text,
  grid          text,
  fastest       text,
  notes         text,
  updated_at    timestamptz not null default now(),
  unique (user_id, series, race_id, session)
);

-- Past results: one row per driver per race, copied exactly as they are.
create table if not exists sports.motor_results (
  row_id        bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  series        text not null default 'fe',
  race_id       text not null,
  driver        text not null,
  season        text,
  team          text,
  quali_pos     integer,
  grid          integer,
  finish        integer,
  status        text,
  out_reason    text,
  pole          boolean,
  fastest_lap   boolean,
  group_fastest boolean,
  points_adj    integer,
  laps_down     integer,
  pit_stops     integer,
  penalty       text,
  penalty_note  text,
  investigation boolean,
  notes         text,
  saved_at      text,
  updated_at    timestamptz not null default now(),
  unique (user_id, series, race_id, driver)
);

create table if not exists sports.motor_drivers (
  row_id        bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  series        text not null default 'fe',
  code          text not null,
  name          text,
  flag          text,
  nationality   text,
  notes         text,
  updated_at    timestamptz not null default now(),
  unique (user_id, series, code)
);

create table if not exists sports.motor_teams (
  row_id        bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  series        text not null default 'fe',
  team          text not null,
  short         text,
  powertrain    text,
  colour1       text,
  colour2       text,
  notes         text,
  updated_at    timestamptz not null default now(),
  unique (user_id, series, team)
);

-- Who drove for whom, by round. src is the row it was copied from.
create table if not exists sports.motor_lineups (
  row_id        bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  series        text not null default 'fe',
  src           bigint not null,
  season        text,
  driver        text,
  team          text,
  number        text,
  from_round    integer,
  to_round      integer,
  notes         text,
  updated_at    timestamptz not null default now(),
  unique (user_id, series, src)
);

-- Team name -> the line it belongs to (Virgin and Envision are one line), and its logo file.
create table if not exists sports.motor_lineage (
  row_id        bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  series        text not null default 'fe',
  team          text not null,
  lineage       text,
  from_season   text,
  to_season     text,
  logo          text,
  notes         text,
  updated_at    timestamptz not null default now(),
  unique (user_id, series, team)
);

create table if not exists sports.motor_powertrains (
  row_id        bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  series        text not null default 'fe',
  season        text not null,
  team          text not null,
  powertrain    text,
  notes         text,
  updated_at    timestamptz not null default now(),
  unique (user_id, series, season, team)
);

create table if not exists sports.motor_points (
  row_id        bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  series        text not null default 'fe',
  system        text not null,
  position      integer not null,
  points        numeric,
  updated_at    timestamptz not null default now(),
  unique (user_id, series, system, position)
);

-- The scoring rules of each season.
create table if not exists sports.motor_seasons (
  row_id        bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  series        text not null default 'fe',
  season        text not null,
  pole_bonus    integer,
  fastest_lap_bonus integer,
  fastest_lap_top10_only boolean,
  group_fastest_bonus integer,
  quali_points  text,
  notes         text,
  updated_at    timestamptz not null default now(),
  unique (user_id, series, season)
);

do $$
declare
  t text;
  locked boolean := to_regprocedure('shared.is_owner()') is not null;
begin
  foreach t in array array['motor_races','motor_sessions','motor_results','motor_drivers','motor_teams','motor_lineups','motor_lineage','motor_powertrains','motor_points','motor_seasons'] loop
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
    -- Access: signed-in users only (RLS above narrows that to their own rows). No delete.
    execute format('revoke all on sports.%I from anon, public, authenticated', t);
    execute format('grant select, insert, update on sports.%I to authenticated', t);
  end loop;
  if not locked then
    raise notice 'shared.is_owner() not found: run control-room supabase/owner-only.sql with sports in v_schemas';
  end if;
end $$;
grant usage, select on all sequences in schema sports to authenticated;

-- The copy. "do nothing" on a row that is already there, so running this again never changes what you have typed since.
do $$
begin
  if to_regclass('formula_e.results') is null then raise notice 'No formula_e area here: tables made, nothing to copy'; return; end if;
  insert into sports.motor_races (user_id, series, id, season, round, date, country, flag, city, circuit, name, heat, status, notes)
    select user_id, 'fe', id, season, round, date, country, flag, city, circuit, name, heat, status, notes from formula_e.races order by row_id on conflict do nothing;
  insert into sports.motor_results (user_id, series, race_id, driver, season, team, quali_pos, grid, finish, status, out_reason, pole, fastest_lap, group_fastest, points_adj, laps_down, pit_stops, penalty, penalty_note, investigation, notes, saved_at)
    select user_id, 'fe', race_id, driver, season, team, quali_pos, grid, finish, status, out_reason, pole, fastest_lap, group_fastest, points_adj, laps_down, pit_stops, penalty, penalty_note, investigation, notes, saved_at from formula_e.results order by row_id on conflict do nothing;
  insert into sports.motor_drivers (user_id, series, code, name, flag, nationality, notes)
    select user_id, 'fe', code, name, flag, nationality, notes from formula_e.drivers order by row_id on conflict do nothing;
  insert into sports.motor_teams (user_id, series, team, short, powertrain, colour1, colour2, notes)
    select user_id, 'fe', team, short, powertrain, colour1, colour2, notes from formula_e.teams order by row_id on conflict do nothing;
  insert into sports.motor_lineups (user_id, series, src, season, driver, team, number, from_round, to_round, notes)
    select user_id, 'fe', row_id, season, driver, team, number, from_round, to_round, notes from formula_e.lineups order by row_id on conflict do nothing;
  insert into sports.motor_lineage (user_id, series, team, lineage, from_season, to_season, logo, notes)
    select user_id, 'fe', team, lineage, from_season, to_season, logo, notes from formula_e.team_lineage order by row_id on conflict do nothing;
  insert into sports.motor_powertrains (user_id, series, season, team, powertrain, notes)
    select user_id, 'fe', season, team, powertrain, notes from formula_e.powertrains order by row_id on conflict do nothing;
  insert into sports.motor_points (user_id, series, system, position, points)
    select user_id, 'fe', system, position, points from formula_e.points order by row_id on conflict do nothing;
  insert into sports.motor_seasons (user_id, series, season, pole_bonus, fastest_lap_bonus, fastest_lap_top10_only, group_fastest_bonus, quali_points, notes)
    select user_id, 'fe', season, pole_bonus, fastest_lap_bonus, fastest_lap_top10_only, group_fastest_bonus, quali_points, notes from formula_e.seasons order by row_id on conflict do nothing;
end $$;

-- Tell the Data API to pick up the new tables.
notify pgrst, 'reload schema';

-- Check: expect tables = 10, races = 186, results = 3546, drivers = 91 (more if you have added any since).
select (select count(*) from pg_tables where schemaname = 'sports' and tablename like 'motor\_%') as tables,
       (select count(*) from pg_policies where schemaname = 'sports' and tablename like 'motor\_%' and policyname = 'owner only') as owner_locked,
       (select count(*) from sports.motor_races) as races,
       (select count(*) from sports.motor_results) as results,
       (select count(*) from sports.motor_drivers) as drivers;
