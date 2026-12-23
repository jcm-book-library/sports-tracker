-- Sports Hub on Supabase, script 03: Big Bash "out" ticks, "did not bat", and room for a separate bowling list.
-- Run once, after 02-big-bash.sql: SQL Editor > New query > paste all of this > Run
-- Safe to run again. It only adds: nothing you have typed is changed, moved or removed.

alter table sports.t20_players add column if not exists is_out boolean not null default false;
alter table sports.t20_players add column if not exists did_not_bat boolean not null default false;

-- Lines 1 to 20 are batters, in batting order; 21 to 40 are bowlers.
alter table sports.t20_players drop constraint if exists t20_players_pos_check;
alter table sports.t20_players add constraint t20_players_pos_check check (pos between 1 and 40);

-- Tell the Data API to pick up the new columns.
notify pgrst, 'reload schema';

-- Check: expect one row, new_columns = 2 and player_rows = however many player lines you have typed so far.
select (select count(*) from information_schema.columns where table_schema = 'sports'
          and table_name = 't20_players' and column_name in ('is_out','did_not_bat')) as new_columns,
       (select count(*) from sports.t20_players) as player_rows;
