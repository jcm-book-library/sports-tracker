# Notes for Claude

**Read the house rules first:** [HOUSE-RULES.md](https://github.com/jcm-book-library/control-room/blob/main/HOUSE-RULES.md) in `control-room` (plain text: https://raw.githubusercontent.com/jcm-book-library/control-room/main/HOUSE-RULES.md). They cover Google Sheet safety, branches and pull requests into `main`, using cheaper models to save usage credits, and the build template. The notes below are this repo's own; where they are more specific, they win. The project charter is `project.json`.

**Current state:** read `HANDOVER.md` at the repo root before anything else.

**Start here:** `docs/START-HERE.md` (map of the repo, how to add a competition, working in several sessions, copy-and-paste session prompts). Per-competition handoffs are `docs/handoff-*.md`; update yours before a session ends.

Personal sports tracker for one user (no coding experience, ADHD: put their action items first, keep steps short). See README.md for layout, sheet tabs and safety rules.

## Every new competition build: remind the user about logos

Club, league and team logos are kept privately in the user's Google Drive, never in this repo (it is public, and the Pages site is public). When building or extending any competition, end the reply with a reminder to add its logos, unless the table below already says they're done:

- Drive folder **Sports Tracker Logos**, with subfolders as in the table. Logos belong to clubs, not competitions: a subfolder can be a shared pool used by several competitions (e.g. `england-football` serves the Premier League, Championship, League One, League Two and the cups, so promotion and relegation never mean moving files).
- Small, fixed competitions: one file per team, named by the team code the app uses (`MCY.png`, `AUS.png`); the competition's own logo is `league.png`.
- Shared pools: files named by club slug, lowercase with dashes (`burnley.png`, `man-city.png`), because 3-letter codes clash across 90+ clubs. Each competition's Teams tab gets a `logo` column holding the slug. A rebranded crest is saved as `burnley-2024.png` and that season's Teams tab points at it, so older seasons keep the old crest. Competition logos sit in the pool too (`premier-league.png`, `fa-cup.png`).
- PNG with a transparent background, 256px or larger, or SVG.
- Once a folder is filled, ask for the folder link and wire the app to it (logos load only after Google sign-in; the colour dots or flags stay as the fallback, and nothing breaks if a file is missing).

| Competition | Drive subfolder | Logos |
|---|---|---|
| A-League Men | `a-league` (folder id `1XQnuJ0VcjqrCoDRR3_lkkQtDQ7uA5BMB`) | Done, wired up. Files are named by club (`Melbourne City.png`); the Teams tab's `logo` column holds each file name and App Settings `logoFolder` holds the folder id |
| Sports Hub: A-League Men | Supabase bucket `logos`, folder `a-league` | Done (uploaded 28 Dec 2026, PNG), wired up: named by club (`Melbourne City.png`) or code (`MCY.png`) |
| Rugby League World Cup 2026 (men's and women's) | `world-cup` | Not yet (flags already built in; logos optional) |
| Formula E | Supabase bucket `logos`, folder `formula-e` (the Drive folder of the same name is the old copy) | Done for 10 teams (uploaded 30 Nov), wired up: files are WebP wordmarks on a dark slate square; the app removes the background. The `logo` column of `team_lineage` maps each team name to its file (`Cupra Kiro` → `Kiro.webp`). Still missing: Opel, Fortescue |
| Sports Hub: Formula E | Same bucket folder, `formula-e` | Wired up: team logos on Standings (Teams) and the Wrap-Up podium, national flags for drivers. Done for all 12 teams of 2026/27 (the owner re-uploaded them 31 Dec 2026, WebP, named by the first three letters: `CIT.webp`, `OPE.webp`); full team names work too |
| Big Bash League | Supabase bucket `logos`, folder `cricket` (not Drive) | Files ready (30 Dec 2026, SVG, named by team code: `STR.svg`, `HEA.svg` …); uploaded to the folder `cricket` (30 Dec 2026). Wired up in the old cricket app and the Sports Hub |
| Sports Hub: Test cricket | None needed | National flags are built into the app (`FLAGS` in `apps/sports-hub/index.html`, from flag-icons, MIT). Add a country there when its first Test is added. The owner prefers flags to badges for international teams and motorsport drivers |
| Sports Hub: Premier League | Supabase bucket `logos`, folder `england-football` (shared pool for every English league and cup) | Done (uploaded 28 Dec 2026, SVG), wired up: named by club slug (`man-utd.svg`; the full list is in `LEAGUES` in `apps/sports-hub/football.js`) or code |
| Sports Hub: Championship, League One, League Two, National League | Supabase bucket `logos`, folder `england-football` (shared pool) | Done (the owner uploaded them 30 Dec 2026, SVG), wired up: named by club (`Stoke-City.svg`); 3-letter codes are not matched here because they clash. The full list is in `LEAGUES` in `apps/sports-hub/football.js` |

Add a row for each new competition and update it when the user says a folder is done.

**Apps on Supabase** keep logos in the private Supabase bucket `logos` instead of Drive, one folder per pool with the same names as the Drive subfolders (`supabase/storage/01-logos.sql`; the app code is `loadLogos()` in `apps/cricket/index.html`). Same file rules.

Google accounts: the logo folders and sports sheets belong to the owner's main Google account. The Google Drive connector in Claude is signed in as the owner's second Google account, so each logo folder must be shared with that second account (Editor) before Claude or the claude.ai artifacts can read it. The GitHub Pages apps read Drive with the user's own Google sign-in (drive.readonly scope).

## Every app gets its own icon

So the owner can tell 20-30 trackers apart in tabs, the browser sidebar and on the phone, each app has its own icon: two or three letters (FE, NRL, AFL) in a ring, on the competition's colours. Add a line to `APPS` in `tools/make_icons.py` for each new competition, run it, check `tools/icon-preview.png`, then run `tools/build_pages.py`. Pick a background and ring colour that differ from the existing apps. No official logos in icons (the site is public). After a new icon goes live, the owner re-adds that app to their browser sidebar or home screen, since those keep the icon they first saw.

## Sports Hub (one app for every sport, from Dec 2026)

`apps/sports-hub` is replacing the separate apps drop by drop: read `docs/handoff-sports-hub.md`. Existing apps and sheets stay untouched until the hub has replaced each one and the numbers match.

## Matchday card convention (all competitions)

The owner keeps adding detail to each sport, so every matchday/round card follows one pattern:

- **Always visible:** the teams, the score, the half-time pair, the date/time/venue line, and the footer (Edit fixture left, result or status centre, Save result right).
- **Folded under a centred "Details" toggle:** everything else (cards, attendance, referee, tries, kicking, discipline, extra time and so on). New fields go in there.
- Warnings about hidden fields (for example "breakdown adds to 18, score is 20") stay visible outside the fold, and the toggle shows a dot when there are unsaved changes inside it.
- Which cards are open is remembered while the page is open (`state.open`), so saving never snaps them shut.
- Keep layouts symmetrical (home left, away right, labels centred) and test at 360px, 390px and 1280px with no sideways scrolling.

## Every ladder gets a position chart (owner's standard, 28 Nov 2026)

Any competition with a ladder or championship table shows **ladder position after each round** (or match day, or race) as a line graph: 1st at the top, every team always drawn in its colours; tap one or more teams to pick them, which bolds their lines and shows a compare table (now, best, worst, rounds in the top half). Copy `posChart()` and `lineColour()` from `apps/cricket/index.html` (plain SVG, no library) and add a test. Live in Big Bash, A-League and Formula E (drivers and teams, under the Standings grid).

## Goal scorers and other event lists (A-League first, NRL next)

- Scorers are kept as plain text on the Matches row (`homeScorers`, `awayScorers`), one tidy line per side, pasted from the competition website. The app reads them with `parseScorers()`; saving writes the cleaned-up text, so one cell edit fixes a mistake and nothing is ever deleted.
- Players are matched by name only (`nameKey()`: initial + surname, accents ignored). The same name at two clubs counts as one player. If a real clash ever turns up, add a small exceptions tab rather than a full player list.
- Soft checks only: scorer count v score, first-half goals v half-time score, and near-miss name hints. Only an unreadable line blocks a save.
- If the list ever needs pivoting in Sheets, convert the text into a Goals tab (one row per goal) in one safe pass; the text is the source, so nothing is lost.
- For NRL, reuse the same reader for try scorers and goal kickers (for example `Walsh 2/4`), and use the tries and kicking totals already entered as the check.
- The World Cup apps deliberately have no scorer lists: the owner doesn't want that level of detail for a one-off event.

## Shipping changes

`main` is the live GitHub Pages site. Work on a branch, run `python3 tools/build_pages.py` after any app change, and open a pull request into `main` for the user to merge.
