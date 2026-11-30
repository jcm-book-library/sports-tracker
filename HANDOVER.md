# Sports Tracker: handover

Last rewritten: 30 Nov 2026. **Rewrite this file at the end of each session; don't add to the bottom.** Keep it under 800 words. Reference material goes in `docs/` (start with `docs/START-HERE.md`).

## Where things stand
- Live on GitHub Pages from `main`: the hub, **A-League Men** (`apps/team-match`), **Rugby League World Cup** (`apps/tournament`, finished), **Formula E** (`apps/race`, see `docs/handoff-formula-e.md`) and **Big Bash League** (`apps/cricket`, see `docs/handoff-cricket.md`).
- **Big Bash is the first sports app on Supabase** (schema `cricket`): set up, history loaded, logos showing from the private bucket `logos` (folder `Cricket`), restyled to the BBL website. BBL|16 starts 12 Dec in Chennai.
- **Ladder position chart** is live in Big Bash and A-League and is a standard for every ladder (`CLAUDE.md`). Whole ladder drawn; tap teams to compare.
- **NRL and NRLW** (opens 28 Feb, Las Vegas): plan in `docs/plan-nrl.md`, waiting for the owner to tick stats.
- The owner's three tracking categories (Cat 1 heavy, Cat 2 moderate, Cat 3 results only) are in `docs/START-HERE.md`.
- Tests: A-League 80, Big Bash 84, World Cup and Formula E as before.

## Decisions the owner has made (and why)
- **New apps start on Supabase**, not a Sheet (control-room STANDARDS A7). Big Bash proved the pattern: schema SQL pasted by the owner, seed file loaded from the app, no delete grant, owner-only lock.
- **Logos for Supabase apps** live in the private bucket `logos`, one folder per pool named like the Drive folders. Folder and file names are matched ignoring capitals. SVG is preferred.
- **Look:** at the start of each season the owner shares a screenshot of each competition's website, and the app is restyled to match (Big Bash done 30 Nov).
- **Position chart:** whole ladder always shown, pick one or more teams to compare (wanted especially for NRL).
- **Women's A-League: shelved.** Don't propose it again.
- **Scorers are text on the match row**, players matched by name, no player list.
- **World Cup has no scorer lists.** Crowd figures are entered by the owner (austadiums.com is blocked; don't try it).
- `main` is live; every change reaches it by a pull request the owner merges.

## Next steps (in order)
1. **Formula E to Supabase, in its own session, before its first race.** A November report says Jeddah moved to 16–17 April, making Mexico City (16 Jan) the opener; confirm against the official calendar and fix the `Races` tab. F1 reuses the race app from March and must start on Supabase, so the race app needs a Supabase mode anyway. Follow `plans/SUPABASE.md` section 2 in control-room (scan, schema `formula_e`, data layer, copy and check, switch over); move the Drive logos to the `logos` bucket folder `formula-e`; add the position chart (drivers and teams).
2. **NRL:** owner ticks the stats in `docs/plan-nrl.md`; build on Supabase (schema `nrl`) in January, with the position chart and NRLW switch.
3. **control-room:** add `cricket` to `v_schemas` in `supabase/owner-only.sql` and note it in `plans/SUPABASE.md` (the schema already locks itself).
4. Owner keeps pasting A-League scorers; fix anything the reader gets wrong.
5. Tidy to `STANDARDS.md`: trim `CLAUDE.md` (limit 400 words; it is well over), add `audience` and `standards` to `project.json`.
6. AFL, then F1 (race app on Supabase), European football from August 2027.

## Gotchas
- A new session sees only merged `main`. Re-attach the repo; reinstall tools (`python3 -m pip install beautifulsoup4`).
- Claude can't sign in to Supabase or see the bucket: the owner runs SQL and uploads files. Test SQL on a local Postgres with a stand-in for `auth` and `storage` (see how `supabase/cricket/01-schema.sql` was tested in its handoff).
- Supabase API: PostgREST caps reads at 1000 rows (page with limit/offset); bulk inserts need the same keys in every row.
- Tests block Google Fonts; for a true-to-life screenshot, `npm pack @fontsource/<font>` and route the font requests to it.
- Sandbox blocks CDNs (use `npm pack`). Wikipedia works via `index.php?action=render` with a User-Agent. Cricsheet works. The official league sites, Cricinfo and fixturedownload.com are blocked.
- Force-push is blocked. If the branch's pull request merged, restart the branch from `main`.
- Shared files across sessions: `apps/hub/index.html`, `tools/build_pages.py`, `README.md`, `CLAUDE.md`. Change only your own part.

## Open questions for the owner
- NRL: which team stats, player stats or not, which fixture source was used before the apps, and how much history.
- Big Bash tie-break order (points, wins, NRR) to check against the BBL|16 playing conditions.
- Fill the PNG v Fiji half-time in the women's World Cup? Cosmetic.

## Files that matter
- `CLAUDE.md`, `docs/START-HERE.md`, `docs/handoff-*.md`, `docs/plan-nrl.md`.
- Apps: `apps/team-match`, `apps/tournament`, `apps/race`, `apps/cricket`, `apps/hub`. Build: `tools/build_pages.py`. Icons: `tools/make_icons.py`.
- Supabase: `supabase/cricket/01-schema.sql`, `supabase/storage/01-logos.sql`. Seed: `cricket/bbl-seed.json` from `tools/cricket_seed.py`.
- Tests: `tests/run.js`, `tests/tournament.js`, `tests/race.js`, `tests/cricket.js`.

## Start the next session with
> Repo: sports-tracker. Task: [next step]. Read CLAUDE.md and HANDOVER.md first.
