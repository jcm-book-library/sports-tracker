-- Sports Hub on Supabase, script 04: football (A-League Men first).
-- Run once, after 01-schema.sql: SQL Editor > New query > paste all of this > Run
-- (then "Run and enable RLS" if Supabase shows that warning: it is a false alarm, RLS is on below).
-- Safe to run again. It adds one table to "sports" and changes nothing that is already there:
-- cricket, Big Bash, the old A-League app and its Google Sheet are untouched.
-- The hub fills in the season's fixtures the first time A-League is opened. The scores are yours to type.

-- One row per game. id is permanent: ALM27-001 ... ALM27-156. Times are Melbourne time.
-- home_goals, away_goals and crowd are what you type. The real_ columns, scorers and red cards are filled in
-- by the hub after full time, to check your score against: they are kept apart, so they never touch your typing.
create table if not exists sports.football_matches (
  row_id        bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  id            text not null,
  comp          text not null default 'ALM',
  season        text not null default '2026/27',
  matchday      integer check (matchday between 1 and 60),
  stage         text not null default 'Regular',
  date          date,
  start_time    text check (start_time is null or start_time ~ '^\d{2}:\d{2}$'),
  home          text,
  away          text,
  venue         text,
  postponed     boolean not null default false,
  home_goals    integer check (home_goals between 0 and 99),
  away_goals    integer check (away_goals between 0 and 99),
  crowd         integer check (crowd >= 0),
  real_home     integer check (real_home >= 0),
  real_away     integer check (real_away >= 0),
  real_ht_home  integer check (real_ht_home >= 0),
  real_ht_away  integer check (real_ht_away >= 0),
  real_crowd    integer check (real_crowd > 0),
  home_scorers  text,
  away_scorers  text,
  home_reds     text,
  away_reds     text,
  espn_event    text,
  notes         text,
  updated_at    timestamptz not null default now(),
  unique (user_id, id)
);

do $$
declare
  t text := 'football_matches';
  locked boolean := to_regprocedure('shared.is_owner()') is not null;
begin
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
  else
    raise notice 'shared.is_owner() not found: run control-room supabase/owner-only.sql with sports in v_schemas';
  end if;
end $$;

-- Access: signed-in users only (RLS above narrows that to their own rows). No delete.
revoke all on sports.football_matches from anon, public, authenticated;
grant select, insert, update on sports.football_matches to authenticated;
grant usage, select on all sequences in schema sports to authenticated;

-- Tell the Data API to pick up the new table.
notify pgrst, 'reload schema';

-- Check: expect one row, tables = 1 and owner_locked = 1 (0 if owner-only.sql was never run).
select (select count(*) from pg_tables where schemaname = 'sports' and tablename = 'football_matches') as tables,
       (select count(*) from pg_policy p join pg_class c on c.oid = p.polrelid
          join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'sports' and c.relname = 'football_matches' and p.polname = 'owner only') as owner_locked;
