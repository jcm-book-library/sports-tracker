# Formula E: handoff

Read `docs/START-HERE.md` and `CLAUDE.md` first. This file is where the Formula E work stands.

## Now in the Sports Hub (31 Dec 2026)

Formula E is in the Sports Hub; new work happens there (`docs/handoff-sports-hub.md`, "Formula E, the pattern for motorsport"). This app and its `formula_e` tables stay as they are, as the archive.

## Supabase (30 Nov 2026): read this first

**Switched over 30 Nov:** schema run and exposed, sheet copied (all 11 tabs matched on read-back), logos uploaded to `logos/formula-e`. Still to do: add `formula_e` to control-room's `v_schemas`.

- **Data is in Supabase**, schema `formula_e` (`supabase/formula-e/01-schema.sql`, tested by `tests/sql/formula-e.sh`): one table per old sheet tab, column for column (camelCase headers become snake_case; `updatedAt` is `saved_at`; App Settings `what it does` is `about`). Y/N cells are true/false, numbers are numbers, car numbers stay text. Owner-only lock, no delete grant.
- **Data layer:** `sbSheet` in `apps/race/index.html` answers the same three calls the app made to the sheet (read a range, change cells in one row, append rows), so the screens and the find-then-write checks are unchanged. A "row number" maps to `row_id` from the latest read of that tab; every write path re-reads first.
- **One-time copy:** with Supabase empty, the app shows **Copy sheet into Supabase** (Google sign-in, reads all 11 tabs, refuses on duplicate ids, unknown columns or bad cells, inserts, reads back and compares every row). **Check against the sheet** in the footer re-runs the comparison, read-only. After that the sheet is an archive and falls behind as results are entered.
- **claude.ai copy** still reads the old sheet and is read-only (`state.frozen`). The website is the app.
- **Logos:** private bucket `logos`, folder `formula-e`, file names from `team_lineage.logo`. Background removal and the browser cache as before. The Drive loader remains only for the frozen claude.ai copy.
- **Position chart** (drivers and teams) under the Standings grid: position after each race with results, running points, ties split by the final table's order.
- **Calendar fixed 30 Nov** (FIA update of 12 Nov): Mexico City 16 Jan is round 1; Austin 2, Miami 3, São Paulo 4, Sanya 5 (3 Apr), Jeddah 6–7 (16–17 Apr). Race ids are permanent, so Jeddah keeps `2627-R01`/`R02` with rounds 6/7. Backup tab `Races backup 2026-11-30`.
- **Tests:** `tests/race.js` (Sheets mode, 265, uses `window.__RACE_SHEET_WRITES` to lift the read-only lock), `tests/race-supabase.js` (Supabase mode, copy, check, saves, driver change, logos, chart; 58), seed shared in `tests/race-seed.js`.
- **F1:** same app; copy the SQL with `formula_e` replaced by `f1`, and make `SB.schema` / `SB.logos` follow the competition.

## Where things stood (1 Nov 2026)

- **App built (Stage 1)**: `apps/race/index.html`, Pages copy `formula-e/`, test `tests/race.js`. Pages: Races, Standings (Drivers / Teams / Manufacturers), Stats (Drivers / Teams), History, with a season switcher (past seasons read-only).
- **Sheet filled for 2026/27** from Wikipedia: 21-round calendar (first race of each double-header is the 30-minute "E-Prix Unleashed"), 19 drivers with numbers (Jaguar's second seat, Lola and the unnamed Porsche customer team still TBA), powertrains, placeholder team colours. Backups of `Races`, `Teams`, `Lineups`, `Seasons` were made first (`… backup 2026-11-01`).
- **New tabs**: `Team Lineage` (team name → line, e.g. Dragon → DS Penske → Fortescue) and `Powertrains` (2023/24 on). **New column**: `Seasons.qualiPoints`. New `Points` system `FEQ`.
- **2026/27 rules**: qualifying points 4-3-2-2-1-1-1-1 plus 1 for pole; fastest lap 1 point, top 10 only; manufacturers count each powertrain's two best cars, re-ranked, race points only.
- **Evans 2024/25 resolved**: R13 pole points not awarded (shortened qualifying), `pointsAdj` -3, total 74 as Wikipedia.
- The owner's hand-built season tabs (`14/15` … `27`) and `Records` are untouched and must stay that way.

## Stage 2 (2 Nov 2026)

- Race cards: collapse per card and Collapse all (finished races start folded, the next race open); orange "under investigation" banner outside the fold; tags under each driver (DNF/DNS/DSQ/NC with reason, penalty with note, laps down, investigation); Pits column.
- Entry: chips grouped in sixes by championship order before the race (round 1 uses last season's final order); a More panel per driver for penalty, investigation, laps down, pit stops and out reason; Paste results (laptop) with a preview, nothing saved until Save.
- Compare tab: drivers / teams / manufacturers (2–4 picks: stat table, head-to-head for two, points-by-round SVG chart) and races side by side (same season by default, other seasons can be added; older seasons only have basic data).
- Sheet: `Results` gained `lapsDown | pitStops | outReason | penalty | penaltyNote | investigation` (backup `Results backup 2026-11-02`), and the missing `groupFastest` header was added to column O.
- Owner's idea for later: from 2027/28, compare a race with the same race in the previous season once both have full detail.

## Driver changes (2 Nov 2026)

- **Driver change** button on each current-season race card (and under the Races list). Temporary: set an until-round; the app closes the regular driver's `Lineups` row at the round before and appends the stand-in row plus a return row. Permanent: leave until blank. New drivers are appended to `Drivers` in the same step (code suggested, must be unique).
- Safety: re-reads `Lineups` and `Drivers` first, needs exactly one matching `Lineups` row, stops on a code clash or a `Rounds 1,2,3` style row, never deletes.
- Stand-in tag shows only for temporary replacements (row has "Replacement for" and an end round).

## Decisions the owner made

- Full results live inside each race card (Details fold), entered by tapping drivers in order. Paste-in (from a results page) is wanted later; they mostly enter on a laptop.
- Standings as a driver × round grid like their own season tabs; podium colours, P and FL badges.
- Team lineage is wanted for F1 too.
- Everything stays sheet-driven, season to season. At the end of 2026/27 the season should appear in History like the others (it does automatically, since History reads the same tabs).

## Open items

- Check `Team Lineage` (especially Lola as the continuation of Audi/ABT) and the Opel = Stellantis assumption in `Powertrains`.
- Replace placeholder team colours once Gen4 liveries are known; fill the TBA seats in `Lineups` when announced.
- Logos: done for 10 teams (folder id in `App Settings` `logoFolder`, file per team name in the `logo` column of `Team Lineage`). The app removes each file's dark square background (`keyOutBackground`). Opel and Fortescue files still to come. Drive lists only ~5 files per page: the loader follows `nextPageToken` (the A-League loader does not yet).
- Stage 2: paste-in results, circuit records, team-mate head-to-head, form guide. Then F1 (needs sprint races: likely a session type on `Races`).
- Not yet checked live: points totals in the app against the official season tables (the engine follows the rules above; the previous import was checked by script).
