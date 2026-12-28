-- Sports Hub on Supabase, script 05: room for the goal scorers you type (Premier League).
-- Run once, after 04-football.sql: SQL Editor > New query > paste all of this > Run
-- Safe to run again. It only adds two empty columns: nothing you have typed is changed, moved or removed.
-- The scorers the hub looks up stay in their own columns (home_scorers, away_scorers).

alter table sports.football_matches add column if not exists my_home_scorers text;
alter table sports.football_matches add column if not exists my_away_scorers text;

-- Tell the Data API to pick up the new columns.
notify pgrst, 'reload schema';

-- Check: expect one row, new_columns = 2 and scores_typed = however many football scores you have typed so far.
select (select count(*) from information_schema.columns where table_schema = 'sports'
          and table_name = 'football_matches' and column_name in ('my_home_scorers','my_away_scorers')) as new_columns,
       (select count(*) from sports.football_matches where home_goals is not null and away_goals is not null) as scores_typed;
