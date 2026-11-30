# Sports Tracker: handover

Last rewritten: 30 Nov 2026. **Rewrite this file at the end of each session; don't add to the bottom.** Keep it under 800 words. Reference material goes in `docs/` (start with `docs/START-HERE.md`).

## Owner: to finish the Formula E move (about 10 minutes, once the pull request is merged)
1. Supabase, **SQL Editor**, **New query**: paste `supabase/formula-e/01-schema.sql`, **Run**. Expect `tables 11, owner_locked 11`.
2. **Integrations**, **Data API**, **Settings**, **Exposed schemas**: add `formula_e`, **Save**.
3. Open the Formula E site, sign in, paste the Formula E sheet link, press **Copy sheet into Supabase**. Expect "every row matches".
4. Logos: download the 10 files from the Drive folder `formula-e` and upload them to the bucket **logos**, folder `formula-e` (Storage in Supabase).
5. control-room: add `formula_e` and `cricket` to `v_schemas` in `supabase/owner-only.sql` and run it again.

## Where things stand
- Live on GitHub Pages from `main`: the hub, **A-League Men** (`apps/team-match`), **Rugby League World Cup** (`apps/tournament`, finished), **Formula E** (`apps/race`, see `docs/handoff-formula-e.md`) and **Big Bash League** (`apps/cricket`, see `docs/handoff-cricket.md`).
- **Formula E is on Supabase** (schema `formula_e`), waiting for the steps above; details in its handoff. The claude.ai copy is now read-only.
- **Formula E calendar fixed** in the sheet (FIA update, 12 Nov): Mexico City 16 Jan is round 1; Sanya 3 Apr; Jeddah 16–17 Apr (rounds 6–7, ids `2627-R01`/`R02` kept).
- **Big Bash** is on Supabase (schema `cricket`); BBL|16 starts 12 Dec.
- **Ladder position chart** is live in Big Bash, A-League and Formula E (drivers and teams). It is the standard for every ladder (`CLAUDE.md`).
- **NRL and NRLW** (opens 28 Feb, Las Vegas): plan in `docs/plan-nrl.md`, waiting for the owner to tick stats.
- Tests: A-League 80, Big Bash 84, Formula E 265 + 58 (Supabase) + 20 SQL.

## Decisions the owner has made (and why)
- **New apps start on Supabase**, not a Sheet (control-room STANDARDS A7). Existing apps move over the same way.
- **Doing away with Sheets:** the owner prefers no Sheets at all and doesn't remember weekly backups, so Formula E has no copy-back button. The sheet is an archive from the copy on. An automatic backup (for example a scheduled export) is still an open idea for control-room.
- **Logos for Supabase apps** live in the private bucket `logos`, one folder per pool named like the Drive folders. Names are matched ignoring capitals. SVG is preferred.
- **Look:** each season the owner shares a screenshot of the competition's website and the app is restyled to match.
- **Position chart:** the whole ladder always shown, and you pick one or more teams to compare (wanted especially for NRL).
- **Women's A-League: shelved.** Don't propose it again.
- **Scorers are text on the match row**, matched by name. **World Cup has no scorer lists.**
- `main` is live; every change reaches it by a pull request the owner merges.

## Next steps (in order)
1. **Owner steps above**, then a quick look: enter nothing until Mexico City (16 Jan).
2. **NRL:** owner ticks the stats in `docs/plan-nrl.md`; build on Supabase (schema `nrl`) in January, with the position chart and NRLW switch.
3. **Formula E look:** restyle to the official site from a screenshot at the season start; Opel and Fortescue logos; TBA seats in `lineups`.
4. Owner keeps pasting A-League scorers; fix anything the reader gets wrong.
5. Tidy to `STANDARDS.md`: trim `CLAUDE.md` (limit 400 words; it is well over), add `audience` and `standards` to `project.json`.
6. AFL, then F1 (race app with schema `f1`), European football from August 2027.

## Gotchas
- A new session sees only merged `main`. Re-attach the repo; reinstall tools (`python3 -m pip install beautifulsoup4`).
- Claude can't sign in to Supabase or see the bucket: the owner runs SQL and uploads files. SQL is tested on a local Postgres with a stand-in for `auth` (`tests/sql/formula-e.sh`).
- PostgREST caps reads at 1000 rows; bulk inserts need the same keys in every row.
- Sandbox blocks CDNs (use `npm pack`). Wikipedia works via `index.php?action=render` with a User-Agent. Cricsheet works. The official league sites, Cricinfo and fixturedownload.com are blocked.
- If the branch's pull request merged, restart the branch from `main`.
- Shared files across sessions: `apps/hub/index.html`, `tools/build_pages.py`, `README.md`, `CLAUDE.md`. Change only your own part.

## Open questions for the owner
- NRL: which team stats, player stats or not, which fixture source was used before the apps, and how much history.
- Big Bash tie-break order (points, wins, NRR) to check against the BBL|16 playing conditions.
- PNG v Fiji half-time (women's World Cup)?

## Files that matter
- `CLAUDE.md`, `docs/START-HERE.md`, `docs/handoff-*.md`, `docs/plan-nrl.md`.
- Build: `tools/build_pages.py`. Icons: `tools/make_icons.py`.
- Supabase SQL: `supabase/<app>/01-schema.sql`, `supabase/storage/01-logos.sql`.
- Tests: `tests/*.js`, `tests/sql/formula-e.sh`.

## Start the next session with
> Repo: sports-tracker. Task: [next step]. Read CLAUDE.md and HANDOVER.md first.
