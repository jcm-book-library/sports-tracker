-- Logos on Supabase: one private bucket for every app's team and competition logos.
-- Run once in Supabase: SQL Editor > New query > paste all of this > Run. Safe to run again.
--
-- The bucket is PRIVATE: logos belong to the clubs, and the repo and website are public, so only you
-- (signed in) can read them. The apps fetch each file with your sign-in, the same way they read data.
--
-- Folders mirror the Google Drive "Sports Tracker Logos" layout, one per club pool:
--   cricket/          Big Bash: one file per team code (STR.png, HEA.png ...), league.png for the BBL itself
--   nrl/, afl/ ...    later apps, same idea
--   england-football/ shared pool, files named by club slug (burnley.png)
-- Upload in the dashboard: Storage > logos > open the folder > Upload files (drag and drop works).
-- PNG with a transparent background, 256px or larger, or SVG.
--
-- Access: you can read, add and replace files (the apps may offer an upload button later). Nobody can
-- delete from an app; delete in the dashboard if you need to. Needs shared.is_owner() from
-- control-room supabase/owner-only.sql, which has already been run.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', false, 2097152, array['image/png', 'image/svg+xml', 'image/webp', 'image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "logos: owner reads" on storage.objects;
create policy "logos: owner reads" on storage.objects for select to authenticated
  using (bucket_id = 'logos' and (select shared.is_owner()));

drop policy if exists "logos: owner adds" on storage.objects;
create policy "logos: owner adds" on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and (select shared.is_owner()));

drop policy if exists "logos: owner replaces" on storage.objects;
create policy "logos: owner replaces" on storage.objects for update to authenticated
  using (bucket_id = 'logos' and (select shared.is_owner()))
  with check (bucket_id = 'logos' and (select shared.is_owner()));

-- Check: expect one row, public = false and policies = 3.
select b.public, (select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects'
                  and policyname like 'logos:%') as policies
from storage.buckets b where b.id = 'logos';
