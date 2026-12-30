/* Sports Hub: Big Bash scores and ladder (BBL|16).
   Uses the hub's own parts from index.html: store (your typing, kept on the device first), sb, readRow, readLines, box, sel, notes.
   Kept apart from the Test scorebook: its tables load on their own, so a problem here can't get in the way there. */
(() => {
'use strict';
const T = { HEA: ['Heat', 'Brisbane Heat', '#12a5b8'], HUR: ['Hurricanes', 'Hobart Hurricanes', '#6b2c91'], REN: ['Renegades', 'Melbourne Renegades', '#d51515'], SCO: ['Scorchers', 'Perth Scorchers', '#ef660b'],
  SIX: ['Sixers', 'Sydney Sixers', '#d917a5'], STA: ['Stars', 'Melbourne Stars', '#12a34a'], STR: ['Strikers', 'Adelaide Strikers', '#0b8fd6'], THU: ['Thunder', 'Sydney Thunder', '#7fb50a'] };
const sn = c => (T[c] || [])[0] || c || '';
/* The season's games. Results up to 22 Dec 2026 were checked against ball-by-ball records or the league's own site.
   The hub adds any game that isn't in the database yet; it never writes over one that is. */
const GAMES = [
  {'id': 'BBL16-01', 'match_no': 1, 'stage': 'League', 'date': '2026-12-12', 'start_time': '20:50', 'home': 'REN', 'away': 'SCO', 'venue': 'Chennai', 'espn_event': '1545498', 'bat_first': 'home', 'home_runs': 163, 'home_wkts': 6, 'home_balls': 120, 'away_runs': 164, 'away_wkts': 6, 'away_balls': 105, 'filled': true},
  {'id': 'BBL16-02', 'match_no': 2, 'stage': 'League', 'date': '2026-12-15', 'start_time': '19:15', 'home': 'HEA', 'away': 'SIX', 'venue': 'Gabba', 'espn_event': '1545499', 'bat_first': 'away', 'home_runs': 169, 'home_wkts': 10, 'home_balls': 112, 'away_runs': 225, 'away_wkts': 4, 'away_balls': 120, 'filled': true},
  {'id': 'BBL16-03', 'match_no': 3, 'stage': 'League', 'date': '2026-12-16', 'start_time': '19:15', 'home': 'THU', 'away': 'STR', 'venue': 'Manuka Oval', 'espn_event': '1545500', 'bat_first': 'away', 'home_runs': 205, 'home_wkts': 8, 'home_balls': 120, 'away_runs': 223, 'away_wkts': 3, 'away_balls': 120, 'filled': true},
  {'id': 'BBL16-04', 'match_no': 4, 'stage': 'League', 'date': '2026-12-17', 'start_time': '19:15', 'home': 'HUR', 'away': 'HEA', 'venue': 'Bellerive Oval', 'espn_event': '1545501', 'bat_first': 'home', 'home_runs': 157, 'home_wkts': 8, 'home_balls': 120, 'away_runs': 158, 'away_wkts': 5, 'away_balls': 116, 'filled': true},
  {'id': 'BBL16-05', 'match_no': 5, 'stage': 'League', 'date': '2026-12-18', 'start_time': '19:15', 'home': 'STA', 'away': 'STR', 'venue': 'MCG', 'espn_event': '1545502', 'bat_first': 'away', 'home_runs': 157, 'home_wkts': 5, 'home_balls': 116, 'away_runs': 155, 'away_wkts': 5, 'away_balls': 120, 'filled': true},
  {'id': 'BBL16-06', 'match_no': 6, 'stage': 'League', 'date': '2026-12-19', 'start_time': '19:15', 'home': 'THU', 'away': 'SIX', 'venue': 'Sydney Showground', 'espn_event': '1545503', 'bat_first': 'home', 'home_runs': 163, 'home_wkts': 6, 'home_balls': 102, 'away_runs': 163, 'away_wkts': 7, 'away_balls': 102, 'filled': true, 'max_balls': 102, 'target': 169},
  {'id': 'BBL16-07', 'match_no': 7, 'stage': 'League', 'date': '2026-12-20', 'start_time': '19:15', 'home': 'SCO', 'away': 'HUR', 'venue': 'Perth Stadium', 'espn_event': '1545504', 'bat_first': 'away', 'home_runs': 131, 'home_wkts': 4, 'home_balls': 84, 'away_runs': 130, 'away_wkts': 10, 'away_balls': 112, 'filled': true},
  {'id': 'BBL16-08', 'match_no': 8, 'stage': 'League', 'date': '2026-12-21', 'start_time': '19:15', 'home': 'STA', 'away': 'HEA', 'venue': 'Junction Oval', 'espn_event': '1545505', 'bat_first': 'home', 'home_runs': 149, 'home_wkts': 10, 'home_balls': 119, 'away_runs': 152, 'away_wkts': 5, 'away_balls': 109, 'filled': true},
  {'id': 'BBL16-09', 'match_no': 9, 'stage': 'League', 'date': '2026-12-22', 'start_time': '19:15', 'home': 'SIX', 'away': 'REN', 'venue': 'SCG', 'espn_event': '1545506', 'bat_first': 'away', 'home_runs': 203, 'home_wkts': 8, 'home_balls': 120, 'away_runs': 228, 'away_wkts': 9, 'away_balls': 120, 'filled': true},
  {'id': 'BBL16-10', 'match_no': 10, 'stage': 'League', 'date': '2026-12-23', 'start_time': '19:15', 'home': 'STR', 'away': 'THU', 'venue': 'Adelaide Oval', 'espn_event': '1545507'},
  {'id': 'BBL16-11', 'match_no': 11, 'stage': 'League', 'date': '2026-12-24', 'start_time': '19:15', 'home': 'REN', 'away': 'HUR', 'venue': 'Junction Oval', 'espn_event': '1545508'},
  {'id': 'BBL16-12', 'match_no': 12, 'stage': 'League', 'date': '2026-12-26', 'start_time': '18:05', 'home': 'SIX', 'away': 'HEA', 'venue': 'SCG', 'espn_event': '1545509'},
  {'id': 'BBL16-13', 'match_no': 13, 'stage': 'League', 'date': '2026-12-26', 'start_time': '21:15', 'home': 'SCO', 'away': 'STA', 'venue': 'Perth Stadium', 'espn_event': '1545510'},
  {'id': 'BBL16-14', 'match_no': 14, 'stage': 'League', 'date': '2026-12-27', 'start_time': '19:15', 'home': 'THU', 'away': 'REN', 'venue': 'Sydney Showground', 'espn_event': '1545511'},
  {'id': 'BBL16-15', 'match_no': 15, 'stage': 'League', 'date': '2026-12-28', 'start_time': '19:15', 'home': 'HEA', 'away': 'STR', 'venue': 'Gabba', 'espn_event': '1545512'},
  {'id': 'BBL16-16', 'match_no': 16, 'stage': 'League', 'date': '2026-12-29', 'start_time': '19:15', 'home': 'HUR', 'away': 'STA', 'venue': 'Bellerive Oval', 'espn_event': '1545513'},
  {'id': 'BBL16-17', 'match_no': 17, 'stage': 'League', 'date': '2026-12-30', 'start_time': '19:15', 'home': 'SCO', 'away': 'THU', 'venue': 'Perth Stadium', 'espn_event': '1545514'},
  {'id': 'BBL16-18', 'match_no': 18, 'stage': 'League', 'date': '2026-12-31', 'start_time': '19:15', 'home': 'STR', 'away': 'STA', 'venue': 'Adelaide Oval', 'espn_event': '1545515'},
  {'id': 'BBL16-19', 'match_no': 19, 'stage': 'League', 'date': '2027-01-01', 'start_time': '16:00', 'home': 'REN', 'away': 'SIX', 'venue': 'MCG', 'espn_event': '1545516'},
  {'id': 'BBL16-20', 'match_no': 20, 'stage': 'League', 'date': '2027-01-01', 'start_time': '19:15', 'home': 'HEA', 'away': 'HUR', 'venue': 'Gabba', 'espn_event': '1545517'},
  {'id': 'BBL16-21', 'match_no': 21, 'stage': 'League', 'date': '2027-01-02', 'start_time': '19:15', 'home': 'THU', 'away': 'SCO', 'venue': 'Sydney Showground', 'espn_event': '1545518'},
  {'id': 'BBL16-22', 'match_no': 22, 'stage': 'League', 'date': '2027-01-03', 'start_time': '19:15', 'home': 'SIX', 'away': 'STR', 'venue': 'Manuka Oval', 'espn_event': '1545519'},
  {'id': 'BBL16-23', 'match_no': 23, 'stage': 'League', 'date': '2027-01-04', 'start_time': '18:05', 'home': 'STA', 'away': 'REN', 'venue': 'MCG', 'espn_event': '1545520'},
  {'id': 'BBL16-24', 'match_no': 24, 'stage': 'League', 'date': '2027-01-04', 'start_time': '21:15', 'home': 'SCO', 'away': 'HEA', 'venue': 'Perth Stadium', 'espn_event': '1545521'},
  {'id': 'BBL16-25', 'match_no': 25, 'stage': 'League', 'date': '2027-01-05', 'start_time': '19:15', 'home': 'HUR', 'away': 'THU', 'venue': 'Bellerive Oval', 'espn_event': '1545522'},
  {'id': 'BBL16-26', 'match_no': 26, 'stage': 'League', 'date': '2027-01-06', 'start_time': '19:15', 'home': 'STR', 'away': 'REN', 'venue': 'Adelaide Oval', 'espn_event': '1545523'},
  {'id': 'BBL16-27', 'match_no': 27, 'stage': 'League', 'date': '2027-01-07', 'start_time': '19:15', 'home': 'STA', 'away': 'SIX', 'venue': 'MCG', 'espn_event': '1545524'},
  {'id': 'BBL16-28', 'match_no': 28, 'stage': 'League', 'date': '2027-01-08', 'start_time': '19:15', 'home': 'HEA', 'away': 'SCO', 'venue': 'Gabba', 'espn_event': '1545525'},
  {'id': 'BBL16-29', 'match_no': 29, 'stage': 'League', 'date': '2027-01-09', 'start_time': '19:15', 'home': 'HUR', 'away': 'STR', 'venue': 'Launceston', 'espn_event': '1545526'},
  {'id': 'BBL16-30', 'match_no': 30, 'stage': 'League', 'date': '2027-01-10', 'start_time': '14:10', 'home': 'SIX', 'away': 'SCO', 'venue': 'SCG', 'espn_event': '1545527'},
  {'id': 'BBL16-31', 'match_no': 31, 'stage': 'League', 'date': '2027-01-10', 'start_time': '19:15', 'home': 'REN', 'away': 'HEA', 'venue': 'Junction Oval', 'espn_event': '1545528'},
  {'id': 'BBL16-32', 'match_no': 32, 'stage': 'League', 'date': '2027-01-11', 'start_time': '19:15', 'home': 'THU', 'away': 'STA', 'venue': 'Manuka Oval', 'espn_event': '1545529'},
  {'id': 'BBL16-33', 'match_no': 33, 'stage': 'League', 'date': '2027-01-12', 'start_time': '19:15', 'home': 'STR', 'away': 'HUR', 'venue': 'Adelaide Oval', 'espn_event': '1545530'},
  {'id': 'BBL16-34', 'match_no': 34, 'stage': 'League', 'date': '2027-01-13', 'start_time': '19:15', 'home': 'SCO', 'away': 'REN', 'venue': 'Perth Stadium', 'espn_event': '1545531'},
  {'id': 'BBL16-35', 'match_no': 35, 'stage': 'League', 'date': '2027-01-14', 'start_time': '19:15', 'home': 'STA', 'away': 'HUR', 'venue': 'MCG', 'espn_event': '1545532'},
  {'id': 'BBL16-36', 'match_no': 36, 'stage': 'League', 'date': '2027-01-15', 'start_time': '19:15', 'home': 'SIX', 'away': 'THU', 'venue': 'SCG', 'espn_event': '1545533'},
  {'id': 'BBL16-37', 'match_no': 37, 'stage': 'League', 'date': '2027-01-16', 'start_time': '16:00', 'home': 'STR', 'away': 'SCO', 'venue': 'Adelaide Oval', 'espn_event': '1545534'},
  {'id': 'BBL16-38', 'match_no': 38, 'stage': 'League', 'date': '2027-01-16', 'start_time': '19:15', 'home': 'REN', 'away': 'STA', 'venue': 'MCG', 'espn_event': '1545535'},
  {'id': 'BBL16-39', 'match_no': 39, 'stage': 'League', 'date': '2027-01-17', 'start_time': '13:40', 'home': 'HUR', 'away': 'SIX', 'venue': 'Bellerive Oval', 'espn_event': '1545536'},
  {'id': 'BBL16-40', 'match_no': 40, 'stage': 'League', 'date': '2027-01-17', 'start_time': '19:15', 'home': 'HEA', 'away': 'THU', 'venue': 'Gabba', 'espn_event': '1545537'},
  {'id': 'BBL16-Q', 'stage': 'Qualifier', 'date': '2027-01-19', 'start_time': '19:30', 'espn_event': '1545538'},
  {'id': 'BBL16-K', 'stage': 'Knockout', 'date': '2027-01-20', 'start_time': '19:30', 'espn_event': '1545539'},
  {'id': 'BBL16-C', 'stage': 'Challenger', 'date': '2027-01-23', 'start_time': '19:30', 'espn_event': '1545540'},
  {'id': 'BBL16-F', 'stage': 'Final', 'date': '2027-01-26', 'start_time': '19:30', 'espn_event': '1545541'}
];
const COLS = ['bat_first', 'home_runs', 'home_wkts', 'home_balls', 'away_runs', 'away_wkts', 'away_balls', 'max_balls', 'target', 'result', 'filled'], PCOLS = ['name', 'runs', 'balls', 'fours', 'sixes', 'wickets', 'conceded', 'is_out', 'did_not_bat'];
const opp = s => s === 'home' ? 'away' : 'home';
const B = { ready: false, v3: false, loading: false, problem: '', side: {}, all: false, sel: [], names: {} };

/* ---------- loading ---------- */
async function load() {
  if (B.loading || !store.uid || !sb.signedIn()) return;
  B.loading = true; const uid = store.uid;
  try {
    let ms = await pull('t20_matches');
    const miss = GAMES.filter(g => !ms.some(m => m.id === g.id));
    if (miss.length) {
      const keys = [...new Set(GAMES.flatMap(Object.keys))], full = miss.map(g => Object.fromEntries(keys.map(k => [k, g[k] ?? (k === 'filled' ? false : null)])));
      await sb.api('t20_matches?on_conflict=user_id,id', { method: 'POST', body: full, prefer: 'resolution=ignore-duplicates,return=minimal' }); ms = await pull('t20_matches');
    }
    const ps = await pull('t20_players');
    // Has script 03 been run? Without it the new ticks and bowling lines stay locked, and everything else works.
    let v3 = true; try { await sb.api('t20_players?select=is_out,did_not_bat&limit=1'); } catch (e) { if (e && e.status === 400) v3 = false; else throw e; }
    if (store.uid === uid) {
      for (const [t, l] of [['t20_matches', ms], ['t20_players', ps]]) for (const r of l) { const k = rowKey(t, r), had = store.rows[k]; if (!had || !(Date.parse(had.updated_at) > Date.parse(r.updated_at))) store.rows[k] = r; }
      store.keepRows(); B.ready = true; B.v3 = v3; LS.set('jcm-sports-bbl3', v3); B.problem = ''; logos();
    }
  } catch (e) { B.problem = e && e.code === 'sb_signin' ? 'signin' : notReady(e) || 'offline'; }
  B.loading = false; paint();
}
const have = () => Object.keys(store.rows).some(k => k.startsWith('t20_matches|'));

/* ---------- one game, worked out ---------- */
function game(g, q) {
  const r = { ...g, ...readRow('t20_matches', [g.id], COLS, q) }, full = r.max_balls || 120;
  const S = Object.fromEntries(['home', 'away'].map(s => [s, { runs: r[s + '_runs'], wkts: r[s + '_wkts'], balls: r[s + '_balls'] }]));
  r.S = S; r.full = full; r.typed = S.home.runs != null || S.away.runs != null; r.out = null; r.text = ''; r.ask = '';
  if (r.result === 'nr' || r.result === 'abandoned') { r.out = 'nr'; r.text = r.result === 'nr' ? 'No result' : 'Abandoned'; return r; }
  if (S.home.runs == null || S.away.runs == null) return r;
  // who batted first: what was picked, else the side that won with balls or wickets to spare must have chased
  const chased = s => S[s].runs > S[opp(s)].runs && S[s].wkts != null && S[s].wkts < 10 && S[s].balls != null && S[s].balls < full;
  const bf = r.bat_first || (chased('home') ? 'away' : chased('away') ? 'home' : ''); r.bf = bf;
  if (!bf) { r.ask = 'Who batted first?'; return r; }
  const a = S[bf], b = S[opp(bf)], T1 = r.target || a.runs + 1, dls = r.target ? ' (DLS)' : ''; r.T1 = T1;
  const over = b.runs >= T1 || b.wkts === 10 || (b.balls != null && b.balls >= full) || r.result;
  if (!over) { r.text = `${nameOf(r, opp(bf))} need ${T1 - b.runs}`; r.ask = b.balls == null ? `Add ${nameOf(r, opp(bf))}’ overs to finish it` : ''; return r; }
  if (b.runs === T1 - 1 || r.result) { if (!r.result) { r.ask = 'Scores level: pick who won the Super Over, under Details'; r.text = 'Tied'; return r; } r.out = r.result; r.text = `${nameOf(r, r.result)} won the Super Over`; }
  else if (b.runs >= T1) { r.out = opp(bf); r.text = `${nameOf(r, r.out)} won${b.wkts == null ? '' : ` by ${plural(10 - b.wkts, 'wicket')}`}${dls}`; if (b.balls == null) r.ask = `Add ${nameOf(r, r.out)}’ overs for the run rate`; }
  else { r.out = bf; r.text = `${nameOf(r, bf)} won by ${plural(T1 - 1 - b.runs, 'run')}${dls}`; }
  /* Net run rate: all out counts as every over. After a revised target, the side batting first is credited with one less than the target, over the revised overs. */
  if (b.balls != null || b.wkts === 10 || r.out === bf) r.nrr = { [bf]: [r.target ? T1 - 1 : a.runs, r.target || a.wkts === 10 || a.balls == null ? full : a.balls], [opp(bf)]: [b.runs, b.wkts === 10 || b.balls == null ? full : b.balls] };
  return r;
}
const nameOf = (g, s) => sn(g[s]);

/* ---------- ladder ---------- */
function ladder(list, upTo) {
  const L = Object.fromEntries(Object.keys(T).map(c => [c, { c, p: 0, w: 0, l: 0, nr: 0, pts: 0, f: 0, fb: 0, a: 0, ab: 0 }]));
  for (const g of list) {
    if (g.stage !== 'League' || !g.out || (upTo && g.date > upTo)) continue;
    for (const s of ['home', 'away']) {
      const t = L[g[s]]; t.p++;
      if (g.out === 'nr') { t.nr++; t.pts++; } else if (g.out === s) { t.w++; t.pts += 2; } else t.l++;
      if (g.nrr) { const [r, b] = g.nrr[s], [r2, b2] = g.nrr[opp(s)]; t.f += r; t.fb += b; t.a += r2; t.ab += b2; }
    }
  }
  const out = Object.values(L); for (const t of out) t.nrr = t.fb && t.ab ? 6 * t.f / t.fb - 6 * t.a / t.ab : 0;
  return out.sort((x, y) => y.pts - x.pts || y.w - x.w || y.nrr - x.nrr || sn(x.c).localeCompare(sn(y.c)));
}
/* Finals teams fill in once the games before them are done. */
const SLOTS = { Qualifier: ['1st', '2nd'], Knockout: ['3rd', '4th'], Challenger: ['Loser of Qualifier', 'Winner of Knockout'], Final: ['Winner of Qualifier', 'Winner of Challenger'] };
function season() {
  const q = store.q(), rows = GAMES.map(g => ({ ...g, ...(store.rows[keyOf('t20_matches', g.id)] || {}) })), list = rows.filter(g => g.stage === 'League').map(g => game(g, q));
  const L = list.every(g => g.out) ? ladder(list) : null, F = {}, won = (n, lose) => { const g = F[n]; return g && g.out && g.out !== 'nr' ? g[lose ? opp(g.out) : g.out] : null; };
  for (const g of rows.filter(x => x.stage !== 'League')) {
    const [h, a] = { Qualifier: () => L ? [L[0].c, L[1].c] : [], Knockout: () => L ? [L[2].c, L[3].c] : [], Challenger: () => [won('Qualifier', true), won('Knockout')], Final: () => [won('Qualifier'), won('Challenger')] }[g.stage]();
    list.push(F[g.stage] = game({ ...g, home: g.home || h, away: g.away || a, slots: SLOTS[g.stage] }, q));
  }
  return list;
}

/* ---------- drawing ---------- */
const LOGO = { map: {}, uid: '' }, plainFile = s => String(s).toLowerCase().replace(/\.\w+$/, '').replace(/[^a-z]/g, '');
const dot = c => LOGO.map[c] ? `<img class="lg" src="${esc(LOGO.map[c])}" alt="">` : `<i class="dot" style="background:${(T[c] || [])[2] || 'var(--axis)'}"></i>`;
/* Team logos from the private Supabase bucket "logos", folder "cricket" (HEA.svg, or the team's name). The colour dots stay until a file is there. */
async function logos() {
  if (!store.uid || LOGO.uid === store.uid) return; LOGO.uid = store.uid;
  try {
    const h = { apikey: SB.key, Authorization: 'Bearer ' + await sb.token() }, r = await xfetch(`${SB.url}/storage/v1/object/list/logos`, { method: 'POST', headers: { ...h, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: 'cricket', limit: 500, offset: 0 }) });
    const files = r.ok ? await r.json() : []; if (!Array.isArray(files)) return;
    await Promise.all(Object.keys(T).map(async c => {
      const f = files.find(x => x.id && /\.(png|svg|webp)$/i.test(x.name) && [c, T[c][0], T[c][1]].some(n => plainFile(n) === plainFile(x.name))); if (!f) return;
      const x = await xfetch(`${SB.url}/storage/v1/object/authenticated/logos/cricket/${encodeURIComponent(f.name)}`, { headers: h }); if (x.ok) LOGO.map[c] = URL.createObjectURL(await x.blob());
    }));
    paint();
  } catch (e) { LOGO.uid = ''; }
}
const LAB = { bat_first: 'batted first', home_runs: 'runs', home_wkts: 'wickets', home_balls: 'overs', away_runs: 'runs', away_wkts: 'wickets', away_balls: 'overs', max_balls: 'overs for the chase', target: 'revised target', result: 'result', filled: 'filled in', conceded: 'runs conceded' };
for (const k in LAB) if (!LABEL[k]) LABEL[k] = LAB[k];
function sideHtml(g, s) {
  const nm = g[s] ? sn(g[s]) : g.slots[s === 'home' ? 0 : 1], off = B.ready || have() ? '' : 'disabled', f = g.filled ? ' fill' : '', num = 'inputmode="numeric" ' + off;
  return `<div class="bs ${s}${g.out === s ? ' won' : ''}"><span class="t">${g[s] ? dot(g[s]) : ''}${esc(nm)}</span><span class="sc">${box(g, s + '_wkts', nm + ', wickets', 'n b w' + f, num)}<i>/</i>${box(g, s + '_runs', nm + ', runs', 'n b r' + f, num)}<label>ov${box(g, s + '_balls', nm + ', overs', 'n o' + f, 'inputmode="decimal" ' + off)}</label></span></div>`;
}
function bfHtml(g) { return `<div class="chips mid" role="group" aria-label="Batted first"><span class="q">Batted first</span>${['home', 'away'].map(s => `<button class="chip" data-act="bf" data-key="${esc(g.key)}" data-v="${s}" aria-pressed="${(g.bat_first || g.bf) === s}">${esc(nameOf(g, s))}</button>`).join('')}</div>`; }
/* Players. Lines 1 to 20 are batters in batting order, 21 to 40 bowlers (side = the player's own team).
   The first version kept both on one line, so an old line with bowling figures shows its figures in the bowling list:
   nothing had to be moved, and typing still waiting from that version lands in the right place. */
const FIG = ['runs', 'balls', 'fours', 'sixes'], seen = { bat: new Set(), bowl: new Set() };
function index(q) {   // which player lines exist, per game and side: one pass over everything stored
  const ix = new Map();
  for (const k of new Set([...Object.keys(store.rows), ...Object.keys(q)])) if (k.startsWith('t20_players|')) { const [, id, s, n] = k.split('|'), at = id + '|' + s; if (!ix.has(at)) ix.set(at, new Set()); ix.get(at).add(+n); }
  return ix;
}
const line = (g, s, n, q) => ({ pos: n, ...readRow('t20_players', [g.id, s, n], PCOLS, q) });
function batters(g, s, q, ix, all) {
  const at = ix.get(g.id + '|' + s) || new Set(), want = Math.max(11, state.extra[keyOf('t20_players', g.id, s)] || 0), out = [];
  for (let n = 1; n <= 20; n++) {
    if (!at.has(n)) { if (all && out.length < want) out.push(line(g, s, n, q)); continue; }
    const r = line(g, s, n, q); r.fig = FIG.some(c => r.raw[c] !== ''); const bat = r.fig || r.is_out || r.did_not_bat;
    if (bat) seen.bat.add(r.key); else if ((r.raw.wickets !== '' || r.raw.conceded !== '') && !seen.bat.has(r.key)) continue;   // only bowled: belongs in the bowling list
    if (all ? out.length < want || !r.blank : !r.blank) out.push(r);
  }
  return out;
}
function bowlers(g, s, q, ix, all) {
  const at = [...(ix.get(g.id + '|' + s) || [])].sort((x, y) => x - y), out = []; let top = 20;
  for (const n of at) { const r = line(g, s, n, q), has = r.raw.wickets !== '' || r.raw.conceded !== '';
    if (n <= 20) { if (has) seen.bowl.add(r.key); if (has || seen.bowl.has(r.key)) out.push(r); } else if (!r.blank) { for (let i = top + 1; all && i < n; i++) out.push(line(g, s, i, q)); out.push(r); top = n; } }
  if (all && top < 40 && B.v3) out.push(line(g, s, top + 1, q));   // always one empty line ready
  return out;
}
const DUCKS = { diamond: ['Diamond duck', 'diamond'], golden: ['Golden duck', 'golden'], yellow: ['Duck', 'duck'] };
const duckOf = p => p.is_out && p.runs === 0 && p.balls != null ? (p.balls === 0 ? 'diamond' : p.balls === 1 ? 'golden' : 'yellow') : '';
/* The same duck three ways, told apart by shape as well as colour: on a gem, on a medal, on its own. */
const BIRD = 'M4.5 13.2c2 .9 4.2.6 5.6-.7.9-.9.7-1.9.3-3A4 4 0 1 1 18 8.300l2.600 1-2.500 1.200c-.3 1-.9 1.500-.9 2.400 0 3.300-2.600 5.300-6.200 5.300-3.700 0-6.100-1.900-6.500-5z';
const duckSvg = k => `<svg class="dk ${k}" viewBox="0 0 24 24" role="img" aria-label="${DUCKS[k][0]}"><title>${DUCKS[k][0]}</title>${k === 'diamond' ? '<path class="bk" d="M6 1.500h12l5 6.500-11 14.500L1 8z"/>' : k === 'golden' ? '<circle class="bk" cx="12" cy="12" r="10.700"/><circle class="rim" cx="12" cy="12" r="10.700"/>' : ''}<g transform="${k === 'yellow' ? 'translate(-1.500 -1) scale(1.120)' : k === 'golden' ? 'translate(3.200 2.900) scale(.720)' : 'translate(4 1.200) scale(.660)'}"><path class="bird" d="${BIRD}"/><circle class="eye" cx="14.600" cy="7.300" r="1"/></g></svg>`;
function checks(g, s, bat, bowl) {   // soft: they never stop anything saving
  const t = [], on = bat.filter(p => !p.did_not_bat), sum = add(on, p => p.runs), tot = g.S[s].runs, fell = g.S[s].wkts, out = on.filter(p => p.is_out).length, w = add(bowl, p => p.wickets), con = add(bowl, p => p.conceded), n = nameOf(g, s), o = nameOf(g, opp(s));
  if (tot != null && sum > tot) t.push(`${n} batters make ${sum}, more than ${tot}`);
  if (fell != null && out > fell) t.push(`${n}: ${out} ticked out, only ${plural(fell, 'wicket')} fell. Anyone who retired hurt is “not out”`);
  if (fell != null && w > fell) t.push(`${o} bowlers have ${plural(w, 'wicket')}, only ${fell} fell`);
  if (tot != null && con > tot) t.push(`${o} bowlers gave up ${con}, more than ${tot}`);
  for (const p of on) { const b = (p.fours || 0) * 4 + (p.sixes || 0) * 6; if (p.runs != null && b > p.runs) t.push(`${p.name || 'Batter ' + p.pos}: 4s and 6s make ${b}, more than ${p.runs}`); }
  return t;
}
const num = 'inputmode="numeric"', nameBox = (p, l, ph, c) => box(p, 'name', l, 'b', `placeholder="${ph}" list="bb-${esc(c)}" autocapitalize="words" spellcheck="false"`);
/* One button, three taps: not out, out, did not bat, and round again. The typed numbers are never touched. */
const STATE = { idle: 'not out', in: 'not out', out: 'Out', dnb: 'DNB' };
function batRow(g, s, p, i) {
  const who = p.name || 'Batter ' + (i + 1), off = B.v3 ? '' : 'disabled', k = esc(p.key), d = duckOf(p), nb = nameBox(p, `${nameOf(g, s)} batter ${i + 1}`, 'Batter ' + (i + 1), g[s]);
  const cell = (c, l) => box(p, c, `${who}, ${l}`, 'n', num), fig = FIG.some(c => p.raw[c] !== ''), st = p.did_not_bat ? 'dnb' : p.is_out ? 'out' : fig ? 'in' : 'idle';
  const sr = p.did_not_bat ? (fig ? 'kept' : '') : d ? DUCKS[d][1] : p.balls && p.runs != null ? (100 * p.runs / p.balls).toFixed(1) : '', under = p.did_not_bat ? (fig ? 'Numbers kept' : '') : d ? DUCKS[d][0] : sr && 'SR ' + sr;
  return `<div class="${st}" data-k="${k}"><div class="pr"><div class="nm">${grip(p, who)}${nb}<span class="un" aria-hidden="true">${under}</span></div><button class="st" data-act="plstate" data-key="${k}" aria-label="${esc(who)}: ${STATE[st]}. Tap to change" ${off}><i>${STATE[st]}</i></button>
    <span class="rn${d ? ' ducked' : ''}">${box(p, 'runs', who + ', runs', 'n b', num)}<span class="mk">${d ? duckSvg(d) : B.v3 && !p.is_out && !p.did_not_bat && p.runs != null ? '<b title="Not out">*</b>' : ''}</span></span>${cell('balls', 'balls faced')}${cell('fours', 'fours')}${cell('sixes', 'sixes')}<span class="sr1">${sr}</span></div>${notes(p, [])}</div>`;
}
function players(g, s, q, ix) {
  const bat = batters(g, s, q, ix, true), o = opp(s), bowl = bowlers(g, o, q, ix, true), idle = bat.filter(p => !p.did_not_bat && !p.is_out && !FIG.some(c => p.raw[c] !== '')), rest = idle.length && idle.length < bat.length, full = bat.length < 20 && bat.every(p => !p.blank);
  return `<div class="pl${(B.side[g.id] || 'home') === s ? ' on' : ''}"><div class="tm"><div class="thd">${dot(g[s])}<span>${esc(nameOf(g, s))}</span>${g.S[s].runs == null ? '' : `<b>${g.S[s].wkts ?? '?'}/${g.S[s].runs}${g.raw[s + '_balls'] ? ` <small>${esc(g.raw[s + '_balls'])} ov</small>` : ''}</b>`}</div>
    <div class="pr ph"><span>Batting</span><span></span><span>R</span><span>B</span><span>4s</span><span>6s</span><span>SR</span></div>
    <div data-lines>${bat.map((p, i) => batRow(g, s, p, i)).join('')}</div>
    ${rest || full ? `<div class="tft">${rest ? `<button class="btn small" data-act="plrest" data-id="${esc(g.id)}" data-v="${s}" ${B.v3 ? '' : 'disabled'}>Rest did not bat</button>` : ''}${full ? `<button class="btn small" data-act="addpl" data-id="${esc(g.id)}" data-v="${s}">+ Batter</button>` : ''}</div>` : ''}
    <div class="bw ph"><span>${dot(g[o])} ${esc(nameOf(g, o))} bowling</span><span>W</span><span>Runs</span></div>
    <div data-lines>${bowl.map((p, i) => `<div data-k="${esc(p.key)}"><div class="bw"><div class="nm">${grip(p, p.name || 'Bowler ' + (i + 1), p.pos <= 20)}${nameBox(p, `${nameOf(g, o)} bowler ${i + 1}`, 'Bowler', g[o])}</div>${box(p, 'wickets', `${p.name || 'Bowler ' + (i + 1)}, wickets`, 'n b', num)}${box(p, 'conceded', `${p.name || 'Bowler ' + (i + 1)}, runs conceded`, 'n', num)}</div>${notes(p, [])}</div>`).join('')}</div></div></div>`;
}
function card(g, q, ix) {
  const both = ['home', 'away'], any = both.some(s => ix.has(g.id + '|' + s)), warn = any ? both.flatMap(s => checks(g, s, batters(g, s, q, ix), bowlers(g, opp(s), q, ix))) : [];
  const mineQ = any ? Object.keys(q).filter(k => k.startsWith(`t20_players|${g.id}|`)) : [], stuck = mineQ.some(k => q[k].err || Object.values(q[k].c).some(c => c.x || c.bad));
  const fk = 'bbl|' + g.id, open = state.open.has(fk), when = `${fmtDate(g.date)}, ${fmtTime(g.start_time)}${g.venue ? ' · ' + g.venue : ''}`, two = g[ 'home'] && g.away;
  return `<article class="bb" data-k="${esc(g.id)}" data-game="${esc(g.id)}"><div class="two">${sideHtml(g, 'home')}${sideHtml(g, 'away')}</div>
    <p class="line1">${g.stage === 'League' ? '' : `<b>${esc(g.stage)}</b> · `}${esc(when)}${g.text ? ` · <b>${esc(g.text)}</b>` : ''}${g.filled ? ' · <span class="good-t">filled in for you</span>' : ''}</p>
    ${g.ask ? `<p class="line1 bad-t">${esc(g.ask)}</p>` : ''}${g.ask === 'Who batted first?' ? bfHtml(g) : ''}${notes(g, [])}${warn.map(t => `<p class="line1 bad-t">✕ ${esc(t)}</p>`).join('')}
    ${two ? `<button class="toggle" data-act="fold" data-key="${esc(fk)}" aria-expanded="${open}">Details ${open ? '▴' : '▾'}${stuck ? '<span class="bad-t">● to fix</span>' : mineQ.length ? '<span title="Not saved yet">●</span>' : ''}</button>` : ''}
    ${open && two ? `<div class="more">${bfHtml(g)}<div class="facts">
      <label>Overs for the chase, if cut${box(g, 'max_balls', 'Overs for the chase', '', 'inputmode="decimal" placeholder="20"')}</label>
      <label>DLS target${box(g, 'target', 'DLS target', '', 'inputmode="numeric" placeholder="None"')}</label>
      <label>Result${sel(g, 'result', 'Result', opt('', 'From the scores', g.result || '') + opt('nr', 'No result', g.result) + opt('abandoned', 'Abandoned', g.result) + opt('home', nameOf(g, 'home') + ' won Super Over', g.result) + opt('away', nameOf(g, 'away') + ' won Super Over', g.result))}</label></div><p class="line1 bad-t"${g.target && !g.max_balls ? '' : ' hidden'}>DLS target, but no overs for the chase. Was it cut?</p>
      <div class="chips mid pick" role="group" aria-label="Innings">${['home', 'away'].map(s => `<button class="chip" data-act="plside" data-id="${esc(g.id)}" data-v="${s}" aria-pressed="${(B.side[g.id] || 'home') === s}">${esc(nameOf(g, s))}</button>`).join('')}</div>
      <div class="pls">${players(g, 'home', q, ix)}${players(g, 'away', q, ix)}</div></div>` : ''}</article>`;
}
function ladderHtml(list) {
  const L = ladder(list), days = [...new Set(list.filter(g => g.stage === 'League' && g.out).map(g => g.date))].sort(), steps = days.map(d => ({ label: fmtDay(d), tip: 'After ' + fmtDay(d), order: ladder(list, d).map(t => t.c) }));
  return `<section><h2 class="sec">Ladder</h2><div class="lad lh"><span></span><span>Team</span><span>P</span><span>W</span><span>L</span><span>NR</span><span>Pts</span><span>NRR</span></div>
    ${L.map((t, i) => `<div class="lad${i === 4 ? ' cut' : ''}"><span class="q">${i + 1}</span><span class="t">${dot(t.c)}${esc(sn(t.c))}</span><span>${t.p}</span><span>${t.w}</span><span>${t.l}</span><span>${t.nr}</span><b>${t.pts}</b><span>${(t.nrr >= 0 ? '+' : '−') + Math.abs(t.nrr).toFixed(2)}</span></div>`).join('')}
    <p class="q" style="font-size:12px;margin-top:8px">Top four make the finals.</p></section>
    <section><h2 class="sec">Position after each match day</h2>${posChart(steps, L.map(t => ({ code: t.c, short: t.c, name: sn(t.c), colour: T[t.c][2] })), B.sel)}</section>`;
}
const problem = () => B.ready && !B.v3 ? `<div class="notice"><span><b>Run the new Big Bash script.</b> In Supabase: SQL Editor, New query, paste 03-big-bash-players.sql, Run. Until then, the out ticks and new bowling lines are locked.</span><button class="btn" data-act="bbload">Try again</button></div>` : B.problem === 'tables' || B.problem === 'schema' ? `<div class="notice"><span><b>Run the Big Bash script.</b> In Supabase: SQL Editor, New query, paste 02-big-bash.sql, Run.</span><button class="btn" data-act="bbload">Try again</button></div>` : '';
function page(tab) {
  const list = season(), q = store.q(), ix = index(q), d = today(), day = list.filter(g => g.date === d), past = list.filter(g => g.date < d).reverse(), next = list.filter(g => g.date > d), soon = B.all ? next : next.slice(0, 4);
  const head = `<header class="bbhead"><div class="art" aria-hidden="true"></div><div class="in"><div class="kick">CRICKET · BBL|16</div><h1>Big Bash</h1>${saveHtml()}<div class="btabs">${[['bigbash', 'Matches'], ['bigbash-wraps', 'Wrap-Up'], ['bigbash-insights', 'Insights'], ['bigbash-ladder', 'Ladder']].map(([h, l]) => `<a href="#${h}"${h === tab ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</div></div><div class="stripe"></div></header>`;
  const sec = (t, l) => l.length ? `<section data-k="${t}"><h2 class="sec">${t}</h2><div style="height:8px"></div>${l.map(g => card(g, q, ix)).join('')}</section>` : '';
  if (tab === 'bigbash-ladder') return head + problem() + ladderHtml(list);
  if (tab !== 'bigbash') return head + problem() + (window.HubBBW ? window.HubBBW.page(tab, list) : '<p class="q">Loading…</p>');
  return head + problem() + (window.HubBBW ? window.HubBBW.notice(list) : '') + sec('Today', day) + sec('Results', past) + sec('Coming up', soon) + (next.length > 4 ? `<button class="btn" data-act="bball">${B.all ? 'Show fewer' : `Show all ${next.length} games`}</button>` : '')
    + Object.keys(T).map(c => `<datalist id="bb-${c}">${(B.names[c] || []).map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist>`).join('');
}
/* For Today, Results and Upcoming: the games between two dates, in the shape home.js draws. The score is typed on the Big Bash page. */
function games(a, b) {
  const at = min => new Date(Date.now() - min * 6e4).toLocaleString('sv-SE', { timeZone: 'Australia/Melbourne' }).slice(0, 16);
  return season().filter(g => g.date >= a && g.date <= b).map(g => {
    const k = `${g.date} ${g.start_time || '00:00'}`, late = k < at(240), over = !!g.out || late, any = ['home', 'away'].some(s => g.S[s].runs != null), sc = s => `<b>${g.S[s].runs == null ? '–' : `${g.S[s].wkts ?? '?'}/${g.S[s].runs}`}</b>`;
    const side = (s, i, h) => `<a class="t${h ? ' h' : ''}" href="#bigbash" tabindex="-1">${h ? '' : dot(g[s])}${esc(sn(g[s]) || g.slots[i])}${h ? dot(g[s]) : ''}</a>`;
    return { page: 'bigbash', id: g.id, date: g.date, time: g.start_time || '', over, owed: late && !g.out, live: !over && k <= at(0), h: side('home', 0, true), a: side('away', 1), say: `${sn(g.home) || g.slots[0]} v ${sn(g.away) || g.slots[1]}`, tbc: g.slots && g.slots[0] ? g.slots.slice(0, 2).join(' v ') : '', mid: any ? sc('home') + sc('away') : late && !g.out ? '<a class="btn small" href="#bigbash">Enter score</a>' : '', under: g.text || '' };
  });
}

/* Player names from ESPN's public squad list, when a game's Details are opened. Every name can also be typed. */
async function squad(id) {
  const g = season().find(x => x.id === id); if (!g || !g.espn_event || !g.home || (B.names[g.home] && B.names[g.away])) return;
  try {
    const r = await xfetch(`https://site.api.espn.com/apis/site/v2/sports/cricket/8044/summary?event=${encodeURIComponent(g.espn_event)}`); if (!r.ok) return; const d = await r.json();
    for (const c of [g.home, g.away]) {
      const is = x => x.team && x.team.displayName === T[c][1], side = (d.rosters || []).find(is), sq = (d.squads || []).find(is);
      let l = ((side && side.roster) || []).map(p => p.athlete); if (l.length < 11) l = (sq && sq.athletes) || l;
      const n = shortNames(l).sort((x, y) => x.localeCompare(y)); if (n.length) B.names[c] = n;
    }
    paint();
  } catch (e) { /* names can be typed */ }
}

/* ---------- typing and tapping ---------- */
const view = document.getElementById('view');
/* A score the hub filled in stops being "filled in" once you change it. */
const mine = e => { const el = e.target, k = el.dataset && el.dataset.key; if (!k || !el.dataset.col || !k.startsWith('t20_matches|')) return; if (store.raw(k, 'filled') === 'true') store.edit(k, 'filled', ''); };
view.addEventListener('input', mine, true); view.addEventListener('change', mine, true);
view.addEventListener('click', e => {
  const p = state.page.startsWith('bigbash') && e.target.closest('[data-pc]'); if (p) { B.sel = pcToggle(B.sel, p.dataset.pc); paint(); return; }
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
  if (a === 'bf') { store.edit(b.dataset.key, 'bat_first', b.dataset.v); paint(); }
  else if (a === 'plside') { B.side[b.dataset.id] = b.dataset.v; paint(); }
  else if (a === 'plstate') {
    const k = b.dataset.key, on = c => store.raw(k, c) === 'true', out = on('is_out'), dnb = on('did_not_bat'), set = (c, v) => { if (on(c) !== v) store.edit(k, c, v ? 'true' : ''); };
    set('is_out', !out && !dnb); set('did_not_bat', out && !dnb); paint();
  }
  else if (a === 'plrest') { const { id, v } = b.dataset, q = store.q(); batters({ id }, v, q, index(q), true).filter(p => !p.did_not_bat && !p.is_out && !FIG.some(c => p.raw[c] !== '')).forEach(p => store.edit(p.key, 'did_not_bat', 'true')); paint(); }
  else if (a === 'bball') { B.all = !B.all; paint(); }
  else if (a === 'bbload') load();
  else if (a === 'fold' && b.dataset.key.startsWith('bbl|')) squad(b.dataset.key.split('|')[1]);
  else if (a === 'addpl') {
    const { id, v } = b.dataset, q = store.q(), l = batters({ id }, v, q, index(q), true); state.extra[keyOf('t20_players', id, v)] = l.length + 1; paint();
    const now = batters({ id }, v, q, index(q), true).pop(), el = view.querySelector(`[data-key="${now.key}"][data-col="name"]`); if (el) el.focus();
  }
});
/* ---------- Ladder position through the season (shared pattern: same code in every app with a ladder) ----------
   posChart(steps, teams, sel): steps = [{ label, tip, order: [code, ...] }] (the ladder after each round or match day,
   1st first); teams = [{ code, short, colour }]; sel = the codes picked to compare ([] = none). Returns an inline SVG plus a legend.
   1st sits at the top. Every team is always drawn; tap teams in the legend (or their lines) to pick one or more and compare them. */
function posChart(steps, teams, sel) {
  if (steps.length < 2 || !teams.length) return '<div class="pc-empty">The chart starts once two rounds have results.</div>';
  sel = (sel || []).filter(c => teams.some(t => t.code === c));
  const isOn = c => sel.includes(c), any = sel.length > 0;
  const n = teams.length, W = 360, padL = 22, padR = 40, padT = 10, rowH = n > 12 ? 16 : 22, H = padT * 2 + rowH * (n - 1) + 18;
  const xw = (W - padL - padR) / (steps.length - 1), X = i => padL + i * xw, Y = p => padT + (p - 1) * rowH;
  const posOf = code => steps.map(s => s.order.indexOf(code) + 1);
  const every = Math.max(1, Math.ceil(steps.length / 8));
  let g = '';
  for (let p = 1; p <= n; p++) g += `<line x1="${padL}" x2="${W - padR}" y1="${Y(p)}" y2="${Y(p)}" class="pc-grid"/><text x="${padL - 6}" y="${Y(p) + 3.5}" class="pc-ax" text-anchor="end">${p}</text>`;
  const lastI = steps.length - 1;
  steps.forEach((s, i) => { if (i === lastI || (i % every === 0 && lastI - i >= Math.ceil(every * 0.75))) g += `<text x="${X(i)}" y="${H - 3}" class="pc-ax" text-anchor="middle">${esc(s.label)}</text>`; });
  const ordered = [...teams].sort((a, b) => isOn(a.code) - isOn(b.code));   // picked teams drawn last, on top
  for (const t of ordered) {
    const ps = posOf(t.code), on = isOn(t.code), pts = ps.map((p, i) => p ? `${X(i).toFixed(1)},${Y(p)}` : null).filter(Boolean).join(' ');
    if (!pts) continue;
    const last = ps[ps.length - 1];
    g += `<g class="pc-team${any ? (on ? ' pc-on' : ' pc-off') : ''}" data-pc="${esc(t.code)}"><polyline points="${pts}" fill="none" stroke="transparent" stroke-width="12" pointer-events="stroke"/><polyline points="${pts}" fill="none" stroke="${esc(t.colour)}" stroke-width="${on ? 3 : 1.8}" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (on) ps.forEach((p, i) => { if (p) g += `<circle cx="${X(i).toFixed(1)}" cy="${Y(p)}" r="3.2" fill="${esc(t.colour)}"><title>${esc(t.name || t.short)}, ${esc(steps[i].tip || steps[i].label)}: ${p}${ord(p)}</title></circle>`; });
    if (last) g += `<text x="${W - padR + 6}" y="${Y(last) + 3.5}" class="pc-lab" fill="${!any || on ? esc(t.colour) : 'currentColor'}">${esc(t.short)}</text>`;
    g += '</g>';
  }
  const legend = teams.map(t => `<button type="button" class="pc-chip${isOn(t.code) ? ' on' : ''}" data-pc="${esc(t.code)}" aria-pressed="${isOn(t.code)}"><span style="background:${esc(t.colour)}"></span>${esc(t.name || t.short)}</button>`).join('')
    + (any ? '<button type="button" class="pc-chip pc-all" data-pc="">Show all</button>' : '');
  // Picked teams side by side: where they are now, their best and worst, and the most rounds spent in the top half.
  const cmp = !any ? '<div class="pc-hint">Tap teams to compare them.</div>' : `<table class="pc-cmp"><thead><tr><th class="l">Team</th><th>Now</th><th>Best</th><th>Worst</th><th>Top ${Math.ceil(n / 2)}</th></tr></thead><tbody>${
    sel.map(c => { const t = teams.find(x => x.code === c), ps = posOf(c).filter(Boolean), now = ps[ps.length - 1];
      return `<tr><td class="l"><span class="pc-dot" style="background:${esc(t.colour)}"></span>${esc(t.name || t.short)}</td><td>${now}${ord(now)}</td><td>${Math.min(...ps)}${ord(Math.min(...ps))}</td><td>${Math.max(...ps)}${ord(Math.max(...ps))}</td><td>${ps.filter(p => p <= Math.ceil(n / 2)).length} of ${ps.length}</td></tr>`; }).join('')}</tbody></table>`;
  return `<svg class="pc-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ladder position after each ${esc(steps.kind || 'round')}">${g}</svg><div class="pc-legend">${legend}</div>${cmp}`;
}
/* Tap handler: a team chip or line adds or removes that team; "Show all" clears the picks. */
const pcToggle = (sel, code) => code === '' ? [] : (sel || []).includes(code) ? sel.filter(c => c !== code) : [...(sel || []), code];
const ord = p => (p % 100 >= 11 && p % 100 <= 13) ? 'th' : ['th', 'st', 'nd', 'rd'][p % 10] || 'th';
B.v3 = LS.get('jcm-sports-bbl3', false);
/* Lines were moved: which list each belongs in is worked out again. */
const moved = keys => keys.forEach(k => { seen.bat.delete(k); seen.bowl.delete(k); });
window.HubBBL = { load, moved, season, page, games, posChart, pcToggle, T, sn, dot, ladder };
})();
