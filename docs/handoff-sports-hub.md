# Sports Hub: handoff

Design doc and sketches are in Claude Docs and on the canvas (links are in the owner's chats, not here). Drops: 1 foundations and Test cricket (25 Dec 2026), 2 cricket fixes, Big Bash Insights and earlier seasons (3 Jan; Big Bash scores went live early, 23 Dec), 3 Formula E and the refresh (13 Jan), 4 football and Australia's women (29 Jan).

## Drop 1: what is built

- Address: `sports-hub/`. It replaces the front page only after the owner approves it.
- `apps/sports-hub/index.html`: colours (one block at the top: dark is look D, light is look B), menu, Today, scorebook, saving. `insights.js`: Test Insights, loaded only when opened. `sw.js`: keeps a copy of the page for no signal. `tools/build_pages.py` builds and copies all three.
- `sports-hub/tests-history.json`: packed history of the 2,652 men's Tests up to 17 Dec 2026 (from the Insights sketch). Nothing refreshes it yet, so Insights doesn't count the MCG Test.
- Database: `supabase/sports/01-schema.sql`, schema `sports`, 6 tables, own rows only, no delete. Scripts 01, 02 and 03 have all been run; the next one is `04-...`.

## How saving works (don't loosen this)

- Each keystroke goes into a queue in localStorage (`jcm-sports-queue:<user id>`) and leaves it only when the database confirms. Offline, an expired sign-in, a closed tab and a missing schema all keep the queue.
- Only the boxes typed in are sent, so a phone and laptop can fill different boxes on one line.
- Before sending, the row is read again. If the same box changed on another device, the page asks which to keep.
- A box that can't be read (`12x`) stays, marked red, and isn't sent.

## Differences from the sketch, and why

- Sundries and the total are separate boxes, because a phone's number pad has no space or slash.
- A finished "how out" folds into its scorebook line; tap it to change it.
- Cricket pages follow cricket.com.au's match centre (owner's screenshot, 23 Dec), dark by default: deep teal header, lime and yellow marks, slanted capitals, cut corners. The page is a dark teal instead of the shared charcoal. No official artwork: the team tiles are plain colours.
- The menu lists only sports that have something to open. "Find a team or player" isn't built.

- Scores are wickets first (4/278), the owner's choice, everywhere in the hub.

## Big Bash (brought forward from Drop 2, 23 Dec)

- `apps/sports-hub/bbl.js`: matches, ladder, position chart, player details. Script `supabase/sports/02-big-bash.sql` adds `t20_matches` and `t20_players` (runs, balls faced, 4s, 6s, wickets, runs conceded; strike rate shows live). The old app (`apps/cricket`, schema `cricket`) is untouched and not kept in step.
- `GAMES` holds the fixtures and the nine results to 22 Dec (ESPN, checked against Cricsheet, last one against cricket.com.au). The hub adds missing games and never writes over one. `filled` marks scores the hub put in (green outline); typing in one clears it.
- Results are worked out from the scores. A chase counts once the target is reached, all ten are out, or the overs are in. After DLS, the side batting first is credited with target minus one over the revised overs. The ladder on 22 Dec matched the sketch for every team.
- Big Bash tables load on their own, so if script 02 isn't there the Test scorebook carries on. Saving uses the same queue, unchanged.
- **Player details, second layout (24 Dec, owner's notes after the first night):** script `03-big-bash-players.sql` adds `is_out` and `did_not_bat` and allows lines 21 to 40. 11 batters a side; an Out tick (not ticked = not out, `30*`); "Did not bat" per line and for the rest; ducks when out for 0 (0 balls diamond, 1 golden, 2+ plain). Bowlers have their own list under the innings they bowled in (`side` is still the bowler's own team).
- Lines 1 to 20 are batters, 21 to 40 bowlers. The first night's layout kept both on one line: those lines are read as they are, their bowling figures shown in the bowling list, so nothing was migrated. Don't "tidy" them without a backup.
- If script 03 isn't there, the ticks and new bowling lines are locked and the rest works. Warnings about player figures show outside Details.
- **Scorecard, third layout (built 24 Dec from a mockup the owner approved):** one box per innings (`.tm`), ruled like a scorebook, with the bowlers underneath. One button per batter goes not out, Out, DNB, not out (`plstate`); it only changes `is_out` and `did_not_bat`, so typed numbers always stay (faded while DNB, and not counted). A duck covers the 0 (still stored as 0), which shows again while the box is being edited. "Rest did not bat" stays. The match score boxes are unchanged. No database change.
- Not yet: Insights, earlier seasons, filling results in from match data.

## Not built yet

- Filling gaps and checking against the match data after play (red mismatch, green filled in), fall of wickets from data, "as it stood after" slider.
- Matches are the two in `FIRST` (`index.html`); there is no "add a match" yet.
- Player names come live from ESPN's public squad list; every name can also be typed.

## A-League Men (first football competition, built 28 Dec 2026)

- **Files:** `apps/sports-hub/football.js` (every league), fixtures in `football-games.js`, script `supabase/sports/04-football.sql` (one table, `sports.football_matches`, made to hold other leagues too through `comp`), CSS and colours in `index.html`. Pages: `#aleague` (matchday, live ladder beside it on a laptop), `#aleague-scores` (every score so far on one screen), `#aleague-ladder` (ladder and position chart).
- **The owner types the scores**; the hub never fills them in. The season is being typed from matchday 1, on purpose. Tab moves on; nothing jumps by itself (the owner tried it in the mockup and it felt rushed). Once both scores are in, that game's scorers, red cards and crowd open under it, one game at a time.
- **Checking:** after full time the browser reads ESPN's monthly list (`aus.1/scoreboard?dates=YYYYMM`) and saves it in separate columns (`real_*`, scorers, red cards). It never writes to `home_goals`, `away_goals` or `crowd`. A result is never shown before the owner has typed theirs. A wrong score gets the red outline and "listed as 3–0", with no source named. Crowds missing from the feed can be typed.
- **Fixtures** came from the A-League sheet (156 games; matchdays are the owner's), with times from ESPN where the two differed (M0018, M0040, M0051, M0114). The sheet's 44 scores and all its crowds matched ESPN. ESPN gives no matchday.
- **Postponed games** stay in their own matchday, marked with `*`, and count on the ladder chart from the matchday they were really played in. A game whose date moves by more than 4 days is marked on its own.
- **Team names** are the owner's list (Western Sydney Wanderers, Auckland FC...); three-letter codes only on All scores and the chart.
- **Not done:** finals (fixtures, extra time, penalties), earlier seasons. The old app and its sheet are untouched.
- Run one part of the page tests with `node tests/sports-hub.js aLeague`; the results feed copy is `tests/fixtures-aleague.json`.

## Premier League (built 28 Dec 2026)

- **Files:** an entry in `LEAGUES` at the top of `apps/sports-hub/football.js`, fixtures under `EPL` in `football-games.js`, script `supabase/sports/05-football-scorers.sql` (two new columns, `my_home_scorers` and `my_away_scorers`). Pages: `#epl`, `#epl-scores`, `#epl-ladder`, `#epl-scorers`. Until script 05 is run, scores save and only the scorer boxes are locked.
- **The owner types scores and goal scorers**, by choice: it is how they keep up with player form. Everything else (half-time, red cards, crowd) fills in. Scorers left out are filled in, outlined green; the game just typed waits for the owner first. **The score alone is enough** (owner, 29 Dec): Tab, Enter presses "Fill in the scorers", Tab goes on to the next game; "Type my own" opens a box for each side.
- **Scorer reader** (`readScorers`): takes most website formats (`Haaland 12, 45+2p`, `(12', 45'+2' PEN)`, minute first, minute on the next line, running score, assists in brackets, own goals, headings, red cards skipped) and tidies the box to one goal a line when the owner leaves it. When a format fails, add it to the list in `premier()` in `tests/sports-hub.js` first, then fix the reader.
- **The owner's sites:** BBC Sport (its hidden screen-reader words come along when copied; `unspoken()` drops them), premierleague.com, and Google (can't be copied, so typed). All in the tests.
- **Checks:** scorer count against the score, and each goal against the listed one (surname alone is enough, one slip in a longer name is allowed, minutes may differ by one). They warn in red and never block a save.
- **Scorers page:** goals by player, from what was typed plus what was filled in. Own goals don't count. Typed names take the listed spelling when they match.
- **Fixtures:** 380, from ESPN `eng.1`, in Melbourne time. ESPN gives no matchday; each club's nth game is matchday n, which fits all 380. Dates from about matchday 28 are provisional. A move of more than 10 days counts as postponed (4 in the A-League), because television moves games.
- **Matchday page, both leagues (29 Dec):** moving to another game folds the last one (`turnTo()`, which also keeps the touched box in place); the two teams light up in the table; the table and the left menu stay in view on a laptop; the crowd sits beside the venue, with a box in the details only when it isn't listed.
- **Table:** points, goal difference, goals for. Places marked: 1-4 Champions League, 5 Europa League, 18-20 relegation (`zones`).
- **Checked:** the table worked out from the 170 results to 27 Dec matches the official one; all 475 listed goals read back the same.
- **Not done:** assists, yellow cards, line-ups, team of the season, Insights, cups, earlier seasons.
- **Logos:** uploaded 28 Dec for both leagues (Supabase bucket `logos`, folders `england-football` and `a-league`). File names are the third item in each club's entry.
- Adding another league: one entry in `LEAGUES`, one in `football-games.js`, its colours and `data-comp` in `index.html`, its pages in `route()`, a menu line, tests.

## Football Insights: the owner's ideas (29 Dec 2026, not built)

A build of its own, after the matchday changes. An earlier sketch is on the design canvas.

- **Teams:** in form and out of form (points in the last 10, winning, unbeaten and winless runs, home form); when each team scores (the half in quarters: 1-22, 23-45, 46-67, 68-90, plus each injury time); doubles (won or lost both games; no pair had met twice by 27 Dec); crowds (steady or not, bigger visitors, after a run of wins or losses; the owner expects more from lower divisions).
- **Players:** stats that suit each position, beyond top scorer and assists.
- **What the data allows:** teams, goal times, doubles and crowds all come from what is already in `football_matches`. Players need ESPN's page for each game (`summary?event=`): in the one game checked it had position, starter or substitute, saves, goals conceded, assists, shots, fouls won and conceded, and cards, but no tackles or passes by player (only by team) and no xG. That needs a new table and script.
- Only count games whose score the owner has typed, so Insights never gives a result away.

## New direction: scores in, wrap-ups out (owner, 30 Dec 2026)

- **The flow:** the owner types the scores as a round is played; the hub collects the detail; when every score in the round is in, a wrap-up of that round appears; the wrap-ups feed Insights. Typing data that can be pulled would wear thin quickly, NRL included. NRL still gets the most detail, but the hub supplies it.
- **What data exists for each competition** is in a Claude Doc the owner is marking up, "Sports Hub: what data we can get" (link in the owner's chats). Choose stats from it, not the other way round.
- **Big Bash bowling by phase is possible.** ESPN `playbyplay?contentorigin=espn&event=` (league 8044, 25 balls a page) names the bowler, batter and over the same night; `summary` notes give the powerplay and power surge overs. Cricsheet has every ball since 2011 with the same phases, about a week behind.
- **Retired hurt is not out.** ESPN marks it `dismissalCard: 'retired not out'`, `outs: 0`. Use `outs` when players fill in on their own. The warning now says so too.

### Big Bash wrap-up (sketched 30 Dec 2026)

- One wrap-up for every 8 games: 5 across the 40 league games, then one for the finals. It opens once all 8 scores are typed.
- Order: results, an optional "your player" pick that opens the rest, the story, four players, names that keep coming up (tap for every innings), bowling by phase against the average, the ladder, odd facts.
- ESPN allows the browser to read `summary` and `playbyplay` directly, so no database script is needed for the data. Cricsheet does not.
- Cricsheet lacks a few games from most early seasons, so don't quote career totals or records from it as exact.
- "Retired out" (tactical) counts as a wicket; "retired not out" (hurt) doesn't.

### Next competitions (owner, 30 Dec 2026)

- Championship, League One, League Two and National League, then NFL. NRL, AFL and F1 after about a month of refining. Other European leagues stay on their sheets until next season.
- ESPN has all 552 games for each of the four leagues (24 clubs, 46 each) and all 272 NFL regular season games.
- The owner's sheets hold goal margins (Championship, League One, League Two: one column per game played) and NFL scores by week, typed to week 12. Bring across only games they have entered, matched against ESPN; leave the rest blank so no result is given away. No National League sheet was found.

### Big Bash wrap-ups and Insights: built (30 Dec 2026)

- **File:** `apps/sports-hub/bbl-wrap.js` (loaded after `bbl.js`). Pages `#bigbash-wraps` and `#bigbash-insights`; a "Wrap-up N is ready" line shows on Matches until it is opened.
- **Data:** ESPN `summary` and `playbyplay` (`limit=400` returns a whole game in one page), read by the browser only for games whose result is typed. Boiled down once by `digest()` and kept in localStorage (`jcm-sports-bbw`, about 2.5 KB a game). No database table. The player pick (`jcm-sports-bbw-pick`) is also kept on the device only.
- **Checked:** batting lines, bowling by phase and totals for games 1 to 8 match Cricsheet exactly. Use the `over.wide/noBall/byes/legByes` fields, not `playType`: a no-ball that runs leg byes is labelled "leg bye" with the wrong value.
- **Player order** (`pts`): runs plus half of (runs − 1.3 × balls), plus 20 a wicket and the runs saved against the average for each part of the innings.
- **Pattern for other sports:** results, your pick, the story, four players, names that keep coming up, one sport-specific "who did the hard work" section, ladder with movement, short facts. The owner wants plain, short sentences.
- **English football wrap-ups (owner, 30 Dec):** one for each league, plus trying one weekend round-up with the best stories and a line for each league. Where it lives is open; Today is the suggestion.
- National League sheet: "National League", tab 26/27, same layout as the other three. The owner is happy for all four leagues to be filled in up to now.
- Run one part of the tests with `node tests/sports-hub.js wrapUps`; `tests/fixtures-bbl.json` holds games 1 to 9.

## Championship, League One, League Two, National League (built 30 Dec 2026)

- **Files:** four entries in `LEAGUES` (`football.js`, sharing `EFL`), fixtures under `ECH`, `EL1`, `EL2`, `ENL` in `football-games.js`, names and menu order in `FOOT` (`index.html`), colours by `data-comp`. Pages `#championship`, `#league-one`, `#league-two`, `#national-league`, each with `-scores`, `-ladder`, `-scorers`. No database script: `football_matches` already holds any league through `comp`.
- **Filled in up to now (owner's request, 30 Dec):** every game finished by 9am on 30 Dec 2026 Melbourne time (288, 256, 262, 290) arrives with its score. It happens once, when the game's row is first added; a row that exists is never touched, so a score the owner changes or clears stays that way. Later games are the owner's to type, as in the other leagues.
- **Matchdays:** ESPN gives none, and postponements leave clubs on different numbers of games. Each league was solved as 46 rounds of 12 with every club once a round, using dates and the owner's sheet columns. Numbers and matchdays are permanent.
- **Checked:** all four tables match the official ones, place by place, on 30 Dec. The owner's sheets matched except for four missed midweek games (Luton 3-1 Doncaster, Mansfield 1-1 Leyton Orient, Gillingham 1-1 Port Vale, Northampton 0-1 Oldham) and three margins (Wolves 1-3 Bolton, Burnley 1-2 Wolves, Sheffield Wednesday 0-1 Bradford). The sheets were not changed.
- **Points taken off:** Southampton 4 (`less`). Add any new deduction there.
- **Light on the device and network:** half-times, scorers, crowds and logos for these four are fetched the first time each league is opened, not at start-up. Football rows are kept on the device without their blanks (`slim()`).
- **Today:** folded to a line when a league has more than four games (see "The front of the app").
- **Logos:** the owner uploaded them 30 Dec 2026.
- **Not done:** play-offs, cups. Next is NFL before the playoffs in mid-January.
- Tests: `node tests/sports-hub.js lower`; `tests/fixtures-league-one.json` is the feed for League One matchdays 9 and 20.

## English football wrap-ups (built 30 Dec 2026, first called the weekend round-up)

- **Opened from the Latest Wrap-Ups panel** (its only home; each league's own one is also in the left menu). The link to the sketch is in the owner's chat. Example weekend: 18 to 21 Dec, 57 games.
- **Order:** one lead story with the game's goals in order; three more stories; late goals that changed a result (85th minute on); then each league with two short lines, the biggest climbs and a link to its own wrap-up.
- **Scores first:** a league joins only when its weekend's scores are typed. Until then it shows how many are left, and none of its results appear anywhere on the page.
- **Everything comes from data the hub already has** (goals with minutes, red cards, tables), so no new script is expected. Some red cards in the feed have no name: leave those out.
- **Files:** `apps/sports-hub/roundup.js` (loaded after `football.js`, which hands over its leagues through `HubFB.english()`). Pages `#roundup` and one for each league, `#roundup-championship` and so on, which are the league wrap-ups. Classes start with `ru`.
- **A week** runs Tuesday to Monday in England, so midweek games join the next weekend. The lead goes to the most dramatic game in any league. Both were suggested to the owner, who said "build" without changing them.
- **How it works:** `build(league, week)` works out one league's week from the typed scores: stories with points (`put(points, headline, text)`), top line, climbs, late goals, two-goal players. `choose()` picks the best; a second story from the same league has to beat the others by 4 points. To change what counts as a good story, change the points.
- **A league joins** when it has no score left to type up to the end of that week, earlier weeks included, because a gap would make the table and the runs wrong. Listed goals are used only when they add up to the typed score.
- **Kept on the device only:** which wrap-ups have been read (`jcm-sports-read`).
- **Checked** on every week from August to 28 Dec: 1,215 games, every game's goals add up to its score.
- Tests: `node tests/sports-hub.js roundUp`.
- **Logos for the four lower leagues:** the owner is naming files by full club name with dashes (`Stoke-City.svg`). Spaces, dashes and capitals all match.

## Test and Big Bash notes from the MCG Test (built 30 Dec 2026)
- **Moving a line:** `grip()`, `moveLine()` and the pointer handlers in `index.html`, for both scorebooks. The lines keep their places and what's typed in them moves, through `store.edit`, so saving, offline and two-device checks are unchanged. A line two devices disagree about can't be moved. In Big Bash, bowlers on lines 1 to 20 (typed in the first version) have no dots.
- **Anything that appears while typing must already be on the page, hidden.** `morphKids()` matches by position, so adding an element before a box swaps the box and loses what's being typed. The dots, `.bests` and the DLS reminder all use `hidden` for this.
- **Match centre:** `nowHtml()` (Right now, always the innings being played), `bests()` (top score and best bowling per innings), and a `.matchbar` that stays in view with the scores.
- **Names:** `shortNames()`: surname, and an initial when two in a side share one. Names already typed are left as they are.
- **A bowler picked in the batting card** gets a bowling line (it already did); changing your mind straight away reuses that line.
- **Insights** opens on Australia; Players opens on the captain from ESPN's team list, else the first by name.
- **Setting a target** (`target()` in `insights.js`): the lead comes from the third innings in the scorebook (`liveLead()`), overs left from the clock at 90 a day.
- **Every year:** the graphs were never stretched to their box (`viewbox` instead of `viewBox`), so they didn't line up with the years. Teams now show won, drawn and lost as columns.
- Big Bash: "Overs for the chase, if cut", and a reminder when there's a DLS target without it.
- Tests: `node tests/sports-hub.js testNotes`.
- **NFL is on hold** at the owner's request (30 Dec 2026).

## The front of the app: Today, Results, Upcoming, Latest Wrap-Ups (built 31 Dec 2026)

- **Owner's asks:** Today in sections (Today / Ongoing, Latest Results, Upcoming); Results and Upcoming also in the menu; a news-style panel on the right with the latest wrap-ups; sports in the left menu fold, only the current one open; each league has its Wrap-Up in the menu; "Wrap-Up" is the one name everywhere, whatever period it covers; capitals on every heading. Laptop first: about 90% of use.
- **File:** `apps/sports-hub/home.js` (`HubHome`), loaded last. It draws the three pages, the panel, the Test wrap-up and the "Next" button under every wrap-up. Adding a sport: a line in `COMPS`, `games(from, to)` in the sport's file (see the ones in `football.js` and `bbl.js`), `cards()` for its wrap-up, and a line in `SPORTS` in `index.html` for the menu.
- **Which section a game is in** goes by whether it's over, not only by date: English games finish around breakfast here, so last night's are results. Over means a score is typed, or it started 110 minutes ago (Big Bash 4 hours; Tests when there's a result or the last day has passed).
- **Football scores can be typed straight into Today and Results.** Same boxes and saving as the league pages. Big Bash and Tests link to their own page.
- **No running total of games to fill in** in the menu or on Today, only a small count on each group. It's not homework.
- **The panel** shows only the newest wrap-up for each competition, latest first. Older ones stay on that competition's page. Open on the front pages and wrap-ups, a thin strip inside a sport; the choice is remembered (`jcm-sports-side`). On phones it sits under the three front pages.
- **New wrap-ups:** A-League (`#roundup-aleague`, same rules as England but on Melbourne days) and Tests (`#tests-wrap`, all from the scorebook, once a Test has a result).
- **Capitals:** `title()` in `index.html` does every h1 to h3, whoever writes it. A headline ending in a full stop is a sentence and is left alone, and so is a question of more than six words. Menu items and tabs are typed with capitals; the `front` test checks them all.
- Tests: `node tests/sports-hub.js front`.

## Formula E, the pattern for motorsport (built 31 Dec 2026)

- **Owner's ask:** Formula E up now, to play with and settle the format before F1. F1 starts in Bahrain, 12 to 14 March 2027; Supercars by 5 February. Nine series in the end: F1, F2, F3, IndyCar, WRC, WEC, Formula E, Supercars, MotoGP.
- **Files:** `apps/sports-hub/motor.js` (`HubMotor`), `flags.js` (`HubFlags`, by two-letter code, from country-flag-icons, MIT), script `supabase/sports/06-motorsport.sql`. Everything particular to Formula E is in `CFG` at the top of `motor.js`.
- **Database:** ten `sports.motor_*` tables with a `series` column, so F1 needs rows, not new tables. Script 06 copies the history from `formula_e` (read only, `on conflict do nothing`) and can be run again. If something is changed later in the old app, a rerun brings only new rows. The old app is untouched but should not be typed into any more.
- **What's typed** is one text row per session in `motor_sessions`: `finish_order` "DEN GUN EVA", `outs` "BAR DNF Crash; GUN DSQ", `grid` (only where it differs from qualifying) "BAR 22", `fastest`. `readOrder()` takes codes with or without spaces, surnames, or a pasted table. `motor_results` is history and is never written by the app.
- **Entering an order:** type, tap +, drag, buttons or arrow keys. All of them change the same text.
- **Points** come from `motor_points` and `motor_seasons` (2026/27: qualifying 4-3-2-2-1-1-1-1, pole 1, fastest lap 1 if in the top ten). Manufacturers count each powertrain's best two cars.
- **Practice:** a race before its day is kept only in this browser (`jcm-sports-motor-practice`), is labelled, and never reaches the database, Today, Results or the panel. From race day the page saves for real.
- **Start time and drivers** are real even before race day: `aus_date`, `aus_time`, and `seats` ("Fortescue 30=ARO" lasts, "~ARO" is for one race). No official 2026/27 start times had been published on 31 Dec, so races show "Time TBC".
- **Checked** against the owner's 3,546 results: all 12 past champions and their points come out right.
- **Tests:** part `motor`, script 06 in `tests/sql/sports.sh`, and the four pages in the layout parts. The tests now run on a fixed date (Boxing Day 2026) unless a part sets its own; four checks had started failing by themselves once the MCG Test was over.
- **Missing:** second drivers at Fortescue and Fusion; an outside check of typed results (comes with the refresh).
- **For the next update (owner, 31 Dec 2026):** on Insights, "Over the Years" should leave a blank space for any season a driver missed (Vandoorne in 2025/26, de Vries in 2022/23). `yrs` in `insights()` lists only seasons raced, so the bars close up.
- **Still to settle for F1:** practice and sprint sessions, laps and reasons filled in from a source, points what-ifs with F1.5 and Greatest.

## Archive and the look button (31 Dec 2026)

- Old apps sit in a folding **Archive** above the Light and Refresh buttons (`ARCHIVE` in `index.html`). An old app moves there once the hub covers it.
- The look button says what a tap gives: Light, or Dark.

## Add to Brain: one game into the owner's planner (built 31 Dec 2026)

- **Owner's ask:** a quick tap that puts "5pm Knights v Broncos" on the day of the game. **Decided against:** whole fixture lists, syncing and calendar files.
- **Where:** under the time of every game still to come on Today and Upcoming. A second tap takes it off. A new sport gets it by giving `say` (the line's words) in its `games()`, and `end` if it runs over several days.
- **How:** `home.js`, "one game into The Brain". Writes one row to `brain.plan` (same Supabase project and sign-in, schema `brain`, no script needed): title "Knights v Broncos", time in its own box, category Sport, type the competition.
- **The row's id** is `sh-<game>-<date><time>` as sent. That is how other devices know a game is in, and how a moved start is put right the next time Today or Upcoming is open.
- **Safety:** only rows whose id starts `sh-` are read or changed. A row whose day or time the owner has changed is never corrected; one with notes, people, a countdown or a tick is not taken off from here.
- Not in the queue: with no signal it says so and asks for another tap.
- Knights (NRL), St Kilda (AFL) and Manchester United are the teams the owner mentioned; the first two come with their sports.
- If The Brain's `plan` table or kinds change, check this still fits. Tests: part `brain`.

## Asked about: driver photos (owner, 31 Dec 2026, not built)

- Same private bucket as the logos, never this repo. Suggested: folder `formula-e-drivers`, named by driver code (`DEN.webp`), shown on the Wrap-Up podium and at the top of Insights; entry rows and standings keep flags. The owner has to save the photos themselves.
