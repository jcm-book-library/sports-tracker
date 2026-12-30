/* Sports Hub: motorsport. Formula E first; the same file is meant to serve F1 and the rest, so everything that belongs to one
   series sits in CFG (its sessions, this season's cars, names for new drivers).
   What you type is one row per session (motor_sessions): the finishing order as text, "DEN GUN EVA". The text is the source: points,
   grid, standings, wrap-up and insights are all worked out from it. Past seasons (motor_results) are read only.
   A race that hasn't started yet is practice: its results stay on this device and never reach the database or the front pages. */
(() => {
'use strict';
const CFG = {
  id: 'fe', page: 'formula-e', name: 'Formula E', season: '2026/27', logos: 'formula-e', script: '06-motorsport.sql',
  sessions: [['Q', 'Qualifying'], ['R', 'Race']],
  // this season's cars, from the entry list. Driver changes are kept on the race they start from (motor_races.seats).
  cars: [['Porsche', 1, 'WEH'], ['Porsche', 51, 'MUE'], ['Cupra Kiro', 3, 'MAR'], ['Cupra Kiro', 33, 'HUG'], ['Opel', 4, 'EVA'], ['Opel', 12, 'POU'], ['Jaguar', 5, 'VAN'], ['Jaguar', 13, 'DAC'], ['Envision', 7, 'GUN'], ['Envision', 15, 'OSU'],
    ['Lola', 11, 'FIT'], ['Lola', 35, 'SHW'], ['Fortescue', 20, 'TIC'], ['Fortescue', 30, ''], ['Mahindra', 21, 'DEV'], ['Mahindra', 48, 'MOR'], ['Nissan', 22, 'MAL'], ['Nissan', 23, 'ROW'], ['Citroën', 25, 'JEV'], ['Citroën', 37, 'CAS'], ['Fusion', 26, ''], ['Fusion', 90, 'GUV'], ['Andretti', 27, 'DEN'], ['Andretti', 28, 'DRU']],
  people: { FIT: ['Enzo Fittipaldi', 'BR'], SHW: ['Robert Shwartzman', 'IL'], GUV: ['Ayhancan Güven', 'TR'] },
  also: { MUL: 'MUE', GUE: 'GUV', VER: 'JEV', WEE: 'WEH' },
  colours: { Fusion: '#b06cff', Techeetah: '#c9a227', McLaren: '#ff8000', Trulli: '#3f86d8' }, power: { Fusion: 'Porsche' }
};
const SID = CFG.id, OUTS = ['DNF', 'DSQ', 'DNS'], WHY = ['Contact', 'Crash', 'Mechanical', 'Other'], NOSTART = new Set(['DNS', 'WD', 'DNP']);
const TR = 'motor_races', TS = 'motor_sessions', TD = 'motor_drivers', DAY = 864e5;
Object.assign(TABLES, {
  [TR]: { key: ['series', 'id'], cols: { aus_date: 't', aus_time: 't', seats: 't' } },
  [TS]: { key: ['series', 'race_id', 'session'], cols: { finish_order: 't', outs: 't', grid: 't', fastest: 't' } },
  [TD]: { key: ['series', 'code'], cols: { name: 't', flag: 't', nationality: 't' } }
});
const M = { season: CFG.season, race: '', ses: '', seg: 'drivers', sel: [], who: '', bar: '', span: 'all', stat: 'wins', tstat: 'wins', champs: false, once: true, adding: false, drag: null, logos: {}, problem: '', ready: false, loading: false, D: null, dv: 0 };
const PK = 'jcm-sports-motor-practice', CK = () => 'jcm-sports-motor:' + store.uid;
const ordn = n => n + ((n % 100 >= 11 && n % 100 <= 13) ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'), plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
const list = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1], Word = n => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n] || String(n);

/* ---------- loading ---------- */
const SMALL = ['motor_teams', 'motor_lineage', 'motor_powertrains', 'motor_points', 'motor_seasons'];
const data = () => { if (M.duid !== store.uid) { M.duid = store.uid; M.D = LS.get(CK(), null); M.dv++; M.ready = !!M.D; } return M.D || { results: [], teams: [], lineage: [], powertrains: [], points: [], seasons: [] }; };
const trim = r => Object.fromEntries(Object.entries(r).filter(([k, v]) => v != null && v !== '' && v !== false && !['row_id', 'user_id', 'updated_at', 'saved_at', 'series', 'season'].includes(k) || k === 'season'));
async function load() {
  if (M.loading || !store.uid || !sb.signedIn()) return;
  M.loading = true; const uid = store.uid; data();
  try {
    const [races, ses, drivers, results, ...rest] = await Promise.all([TR, TS, TD, 'motor_results', ...SMALL].map(t => pull(t)));
    if (store.uid === uid) {
      for (const [t, l] of [[TR, races], [TS, ses], [TD, drivers]]) for (const r of l) { const k = rowKey(t, r), had = store.rows[k]; if (!had || !(Date.parse(had.updated_at) > Date.parse(r.updated_at))) store.rows[k] = r; }
      store.keepRows(); M.D = { results: results.filter(r => r.series === SID).map(trim) }; SMALL.forEach((t, i) => { M.D[t.slice(6)] = rest[i].filter(r => r.series === SID).map(trim); });
      LS.set(CK(), M.D); M.dv++; M.ready = true; M.problem = '';
    }
  } catch (e) { M.problem = e && e.code === 'sb_signin' ? 'signin' : notReady(e) || 'offline'; }
  M.loading = false; paint();
  if (M.ready && !M.problem) logos();
}
async function logos() {
  if (M.logosFor === store.uid) return; M.logosFor = store.uid;
  try {
    const h = { apikey: SB.key, Authorization: 'Bearer ' + await sb.token() }, r = await xfetch(`${SB.url}/storage/v1/object/list/logos`, { method: 'POST', headers: { ...h, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: CFG.logos, limit: 200, offset: 0 }) });
    const files = r.ok ? await r.json() : []; if (!Array.isArray(files)) return;
    const now = new Set(CFG.cars.map(c => c[0]));   // this season's teams can also be named by their first three letters (CIT.webp)
    const want = Object.fromEntries(data().lineage.map(l => [l.team, l.logo || l.team])); for (const [t] of CFG.cars) want[t] = want[t] || t;
    await Promise.all(Object.entries(want).map(async ([team, n]) => {
      const f = files.find(x => x.id && /\.(png|svg|webp)$/i.test(x.name) && [n.replace(/\.\w+$/, ''), team, now.has(team) ? plain(team).slice(0, 3) : team].some(y => plain(y) === plain(x.name.replace(/\.\w+$/, '')))); if (!f) return;
      const x = await xfetch(`${SB.url}/storage/v1/object/authenticated/logos/${CFG.logos}/${encodeURIComponent(f.name)}`, { headers: h }); if (x.ok) M.logos[team] = URL.createObjectURL(await x.blob());
    }));
    paint();
  } catch (e) { M.logosFor = ''; }
}

/* ---------- names, flags, teams ---------- */
const iso = s => { const l = [...String(s || '')].map(c => c.codePointAt(0) - 0x1F1E6); return l.length === 2 && l.every(n => n >= 0 && n < 26) ? String.fromCharCode(...l.map(n => n + 65)) : /^[A-Z]{2}$/.test(s || '') ? s : ''; };
const emoji = c => String.fromCodePoint(...[...c].map(x => x.charCodeAt(0) - 65 + 0x1F1E6));
const flag = (c, cls = 'fl') => { c = iso(c); return c && (window.HubFlags || {})[c] ? `<img class="${cls}" alt="" src="data:image/svg+xml,${encodeURIComponent(HubFlags[c])}">` : ''; };
const drow = c => ({ name: (CFG.people[c] || [])[0], flag: (CFG.people[c] || [])[1], ...(store.rows[keyOf(TD, SID, c)] || {}), ...typedDriver(c) });
const typedDriver = c => { const e = store.q()[keyOf(TD, SID, c)]; return e ? Object.fromEntries(Object.entries(e.c).map(([k, v]) => [k, v.v])) : {}; };
let names = new Map(), nameFor = '';
const person = c => { const k = M.dv + '|' + store.uid + '|' + (M.nv || 0); if (nameFor !== k) { names = new Map(); nameFor = k; } if (!names.has(c)) names.set(c, drow(c)); return names.get(c); };
const full = c => person(c).name || c;
const SMALLS = /^(de|van|der|di|da|du|del|von|la|le|dos|félix)$/i;
const last = c => { const w = full(c).split(/\s+/); if (w.length < 2) return w[0]; let i = w.length - 1; if (/^jr\.?$/i.test(w[i]) && i > 1) i--; while (i > 1 && SMALLS.test(w[i - 1])) i--; return w.slice(i).join(' '); };
const lineOf = t => (data().lineage.find(l => l.team === t) || {}).lineage || t;
const colour = t => { const T = data().teams, f = n => (T.find(x => x.team === n) || {}).colour1 || CFG.colours[n]; return f(t) || f(lineOf(t)) || '#8b949e'; };
/* A line in the team's colour that can still be seen: white on a white page, or black on a dark one, turns grey. */
const seen = c => { const n = parseInt(c.slice(1), 16), y = (.3 * (n >> 16) + .59 * (n >> 8 & 255) + .11 * (n & 255)) / 255, light = document.documentElement.dataset.theme === 'light'; return light && y > .8 ? '#6b7280' : !light && y < .16 ? '#8b949e' : c; };
/* Two drivers in one team: the second gets a lighter (or darker) shade, so their lines can be told apart. */
const shade = c => { const n = parseInt(c.slice(1), 16), v = [n >> 16, n >> 8 & 255, n & 255], to = .3 * v[0] + .59 * v[1] + .11 * v[2] > 150 ? 40 : 255; return '#' + v.map(x => Math.round(x + (to - x) * .45).toString(16).padStart(2, '0')).join(''); };
const bar = t => `<i class="mob" style="background:${esc(colour(t))}" aria-hidden="true"></i>`;
const logo = t => M.logos[t] ? `<img class="mlg" alt="" src="${M.logos[t]}">` : '';
const power = (s, t) => (data().powertrains.find(p => p.season === s && p.team === t) || {}).powertrain || CFG.power[t] || '';

/* ---------- the races and what was typed ---------- */
const practice = () => M.P || (M.P = LS.get(PK, {})), keepP = () => LS.set(PK, M.P);
const raceRows = () => { const q = store.q(), l = []; for (const [k, r] of Object.entries(store.rows)) if (k.startsWith(TR + '|' + SID + '|')) l.push({ ...r, ...Object.fromEntries(['aus_date', 'aus_time', 'seats'].map(c => [c, store.raw(k, c, q)])) }); return l.sort((a, b) => a.season.localeCompare(b.season) || (a.round || 99) - (b.round || 99) || String(a.date).localeCompare(String(b.date))); };
const when = r => r.aus_date || r.date || '', started = r => today() >= when(r);   // practice until the day of the race
const west = r => ['MX', 'US', 'CA', 'BR', 'AR', 'CL', 'UY'].includes(iso(r.flag));
const skey = (id, s) => keyOf(TS, SID, id, s);
const cell = (r, s, col) => started(r) ? store.raw(skey(r.id, s), col) : ((practice()[r.id] || {})[s] || {})[col] || '';
function put(r, s, col, v) { if (started(r)) store.edit(skey(r.id, s), col, v); else { const p = practice(); ((p[r.id] = p[r.id] || {})[s] = p[r.id][s] || {})[col] = v; keepP(); } }
/* Who is in each car: the entry list, then every change up to this race. "=" lasts, "~" is one race only. */
const swaps = t => String(t || '').split(';').map(x => /^\s*(.+?)\s+(\d+)([=~])([A-Z]{3}|-)\s*$/.exec(x)).filter(Boolean).map(m => ({ team: m[1], no: +m[2], once: m[3] === '~', code: m[4] === '-' ? '' : m[4] }));
function seatsOf(r, races, without) {
  const S = CFG.cars.map(([team, no, code]) => ({ team, no, code }));
  for (const x of races.filter(x => x.season === r.season && x.round <= r.round)) for (const w of swaps(x.seats)) if (x.id === r.id ? !without : !w.once) { const s = S.find(y => y.team === w.team && y.no === w.no); if (s) s.code = w.code; }
  return S;
}
/* Reads a typed or pasted order: three-letter codes with or without spaces, or surnames. */
function readOrder(text, codes) {
  const out = [], twice = [], bad = [], by = new Map(codes.flatMap(c => [[c, c], [plain(last(c)).toUpperCase(), c], [plain(full(c).split(' ').pop()).toUpperCase(), c]])); for (const [a, c] of Object.entries(CFG.also)) if (codes.includes(c) && !by.has(a)) by.set(a, c);
  const add = c => out.includes(c) ? twice.push(c) : out.push(c);
  const pasted = /\d/.test(text), words = String(text || '').normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toUpperCase().split(/[^A-Z]+/).filter(Boolean);
  for (const w of words) {
    const bits = w.match(/.{1,3}/g);
    if (by.has(w)) { const c = by.get(w); if (pasted && out.includes(c)) continue; add(c); }
    else if (w.length > 3 && bits.filter(b => by.has(b)).length * 2 > bits.length) bits.forEach(b => by.has(b) ? add(by.get(b)) : bad.push(b));
    else if (!pasted) bad.push(w);   // in a pasted table, first names and team names are skipped
  }
  return { out, twice, bad };
}
const readOuts = t => { const o = {}; for (const x of String(t || '').split(';')) { const m = /^\s*([A-Z]{3}) (DNF|DSQ|DNS)(?: (\w+))?/.exec(x); if (m) o[m[1]] = { st: m[2], why: m[3] || '' }; } return o; };
const outText = o => Object.entries(o).map(([c, x]) => `${c} ${x.st}${x.why ? ' ' + x.why : ''}`).join('; ');
const readGrid = t => Object.fromEntries([...String(t || '').matchAll(/([A-Z]{3}) (\d+)/g)].map(m => [m[1], +m[2]]));

/* ---------- points ---------- */
const table = sys => { const o = {}; for (const p of data().points) if (p.system === sys) o[p.position] = Number(p.points) || 0; return o; };
function rules(season) { const r = data().seasons.find(s => s.season === season) || {}; return { race: table('FE'), quali: r.quali_points ? table(r.quali_points) : {}, pole: r.pole_bonus || 0, fl: r.fastest_lap_bonus || 0, top10: !!r.fastest_lap_top10_only, grp: r.group_fastest_bonus || 0 }; }
const score = (e, R) => ((e.fin && e.st !== 'DSQ' && R.race[e.fin]) || 0) + (e.pole ? R.pole : 0) + ((e.q && R.quali[e.q]) || 0) + (e.fl && (!R.top10 || (e.fin && e.fin <= 10)) ? R.fl : 0) + (e.grp ? R.grp : 0) + (e.adj || 0);
/* A race built from what you typed. */
function typedRace(r, races, R) {
  const seats = seatsOf(r, races), teamOf = Object.fromEntries(seats.filter(s => s.code).map(s => [s.code, s.team])), codes = Object.keys(teamOf);
  const Q = readOrder(cell(r, 'Q', 'finish_order'), codes), F = readOrder(cell(r, 'R', 'finish_order'), codes), outs = readOuts(cell(r, 'R', 'outs')), set = readGrid(cell(r, 'R', 'grid')), fl = cell(r, 'R', 'fastest');
  F.out = F.out.filter(c => !outs[c]);
  const grid = {}, taken = new Set(Object.values(set)); let n = 1; for (const c of codes) if (set[c]) grid[c] = set[c];   // the rest close up, in qualifying order
  for (const c of Q.out) if (!grid[c]) { while (taken.has(n)) n++; grid[c] = n++; }
  const E = codes.map(c => { const e = { d: c, team: teamOf[c], q: Q.out.indexOf(c) + 1 || 0, grid: grid[c] || 0, fin: F.out.indexOf(c) + 1 || 0, st: outs[c] ? outs[c].st : '', why: outs[c] ? outs[c].why : '', pole: Q.out[0] === c, fl: fl === c }; e.pts = score(e, R); return e; });
  return { E, Q, F, outs, set, cars: seats, codes, typed: true, ran: F.out.length > 0 || Object.keys(outs).length > 0, some: Q.out.length > 0 || F.out.length > 0 || Object.keys(outs).length > 0 };
}
let hist = null, histV = -1;
function history() {
  data(); if (histV === M.dv && hist) return hist; histV = M.dv; hist = new Map(); const R = {};
  for (const x of data().results) { const e = { d: x.driver, team: x.team || '', q: x.quali_pos || 0, grid: x.grid || 0, fin: x.finish || 0, st: x.status || '', why: x.out_reason || '', pole: !!x.pole, fl: !!x.fastest_lap, grp: !!x.group_fastest, adj: x.points_adj || 0 }; const r = R[x.season] = R[x.season] || rules(x.season); e.pts = score(e, r); if (!hist.has(x.race_id)) hist.set(x.race_id, []); hist.get(x.race_id).push(e); }
  return hist;
}
/* Every race with its entries. real = leave practice out (for the front pages and the wrap-ups panel). */
function all(real) {
  const H = history(), races = raceRows(), R = rules(CFG.season);
  return races.map(r => {
    const old = H.get(r.id);
    if (r.season === CFG.season && !(real && !started(r))) { const t = typedRace(r, races, R); if (t.some || !old) return { ...r, ...t, prac: !started(r) && t.some }; }
    return { ...r, E: old || [], ran: !!old && old.some(e => e.fin || e.st), done: true };
  }).filter(r => r.status !== 'Cancelled');
}
const by = (a, b) => b.pts - a.pts || count(a, b), count = (a, b) => { for (let i = 1; i < 30; i++) if ((a.n[i] || 0) !== (b.n[i] || 0)) return (b.n[i] || 0) - (a.n[i] || 0); return 0; };
/* The championship after these races. */
function standing(l, upto) {
  const D = new Map(), T = new Map(), P = new Map(), add = (m, k, r, e, pts, name) => { let x = m.get(k); if (!x) m.set(k, x = { k, name, pts: 0, n: {}, per: {}, team: e.team }); x.pts += pts; x.team = e.team; if (e.fin && e.st !== 'DSQ') x.n[e.fin] = (x.n[e.fin] || 0) + 1; return x; }, R = rules(l[0] ? l[0].season : CFG.season);
  for (const r of upto == null ? l : l.slice(0, upto)) {
    if (!r.E.some(e => e.fin || e.st || e.pts)) continue;
    for (const e of r.E) { add(D, e.d, r, e, e.pts, full(e.d)).per[r.id] = e; if (e.team) { const t = add(T, e.team, r, e, e.pts, e.team); t.per[r.id] = (t.per[r.id] || 0) + e.pts; } }
    if (!r.ran) continue;
    const seen = {}; let n = 0;   // makers: the best two cars on each powertrain, renumbered, race points only
    for (const e of r.E) { const p = power(r.season, e.team); if (p && !P.has(p)) P.set(p, { k: p, name: p, pts: 0, n: {}, per: {}, team: e.team }); }
    for (const e of r.E.filter(e => e.fin && e.st !== 'DSQ').sort((a, b) => a.fin - b.fin)) { const p = power(r.season, e.team); if (!p || (seen[p] || 0) >= 2) continue; seen[p] = (seen[p] || 0) + 1; n++; const x = P.get(p), v = R.race[n] || 0; x.pts += v; x.n[n] = (x.n[n] || 0) + 1; x.per[r.id] = (x.per[r.id] || 0) + v; }
  }
  const sort = m => [...m.values()].sort((a, b) => by(a, b) || a.name.localeCompare(b.name));
  return { drivers: sort(D), teams: sort(T), makers: sort(P) };
}
const label = r => r.city + (r.heat ? ' ' + r.heat : ''), shortLabel = r => (r.city || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^New York City$/, 'NYC').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() + (r.heat || '');
const seasons = l => [...new Set(l.map(r => r.season))].sort().reverse(), inSeason = (l, s) => l.filter(r => r.season === s);
function current(l) {   // the race to show: the one picked, else one just run, else the next
  const S = inSeason(l, M.season); let r = S.find(x => x.id === M.race);
  if (!r) { const T = today(), past = S.filter(x => when(x) <= T), p = past[past.length - 1]; r = p && (Date.parse(T) - Date.parse(when(p)) < 5 * DAY || !S.some(x => when(x) > T)) ? p : S.find(x => when(x) > T) || S[0]; }
  return r;
}

/* ---------- the page ---------- */
const TABS = [['', 'Weekend'], ['-standings', 'Standings'], ['-wrap', 'Wrap-Up'], ['-insights', 'Insights']];
const opt = (v, t, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(t)}</option>`;
const pick = (what, label, opts) => `<select class="f mosel" data-mpick="${what}" aria-label="${label}">${opts}</select>`;
const time = r => r.aus_time ? fmtTime(r.aus_time) : '';
function head(tab, l) {
  const T = today(), next = l.find(r => r.season === CFG.season && when(r) >= T && !(r.ran && !r.prac));
  return `<header class="mohead"><div class="cut" aria-hidden="true"></div><div class="in"><div><div class="kick">MOTORSPORT · ${esc(CFG.season)}</div><h1>${CFG.name}</h1></div>${saveHtml()}${next ? `<button class="monext" data-act="mogo" data-v="${esc(next.id)}"><b>NEXT RACE</b><strong>${esc(label(next))}</strong><span>${esc(fmtDate(when(next)).replace(/ \d\d$/, ''))}${time(next) ? ', ' + time(next) : ''}</span></button>` : ''}
    <div class="btabs">${TABS.map(([h, n]) => `<a href="#${CFG.page}${h}"${tab === CFG.page + h ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</div></div></header>`;
}
const problem = () => M.problem === 'tables' || M.problem === 'schema' ? `<div class="notice"><span><b>Run the motorsport script.</b> In Supabase: SQL Editor, New query, paste ${CFG.script}, Run. It copies your Formula E history in.</span><button class="btn" data-act="moload">Try again</button></div>` : '';
const pracBar = (l, p) => p !== CFG.page && l.some(r => r.prac) ? `<div class="mopr"><span><b>Practice results are included.</b> They stay on this device and are never saved to your records.</span><button class="btn small" data-act="moclear">Clear practice</button></div>` : '';
function page(p) {
  const l = all(), H = head(p, l) + problem();
  if (!l.length) return H + (M.problem ? (M.problem === 'offline' ? '<p class="q">No connection. Press Refresh to try again.</p>' : '') : '<p class="q">Loading Formula E…</p>');
  return H + `<div class="mo">${pracBar(l, p)}${p.endsWith('-standings') ? standings(l) : p.endsWith('-insights') ? insights(l) : p.endsWith('-wrap') ? wrapUp(l) : weekend(l)}</div>`;
}

/* ---------- Weekend: typing the results ---------- */
const box = n => `<span class="mopos p${n && n < 4 ? n : 0}">${n || '–'}</span>`;
const who = (e, extra = '') => `<span class="mowho">${bar(e.team)}${flag(person(e.d).flag)}<span><b>${esc(full(e.d))}</b><small>${esc(e.team)}${extra}</small></span></span>`;
const moved = e => { const d = e.grid && e.fin ? e.grid - e.fin : null; return d == null ? '<span class="mv"></span>' : `<span class="mv${d > 0 ? ' up' : d < 0 ? ' dn' : ''}">${d > 0 ? '+' + d : d < 0 ? '−' + -d : '0'}</span>`; };
const tag = e => `${e.pole ? '<i class="motag">POLE</i>' : ''}${e.fl ? '<i class="motag f">FASTEST</i>' : ''}`;
function raceNav(l, r) {
  const S = inSeason(l, M.season), i = S.indexOf(r), go = (x, t, n) => `<button class="btn" data-act="mogo" data-v="${x ? esc(x.id) : ''}" aria-label="${n}"${x ? '' : ' disabled'}>${t}</button>`;
  return `<div class="monav">${pick('season', 'Season', seasons(l).map(s => opt(s, s, s === M.season)).join(''))}<div>${go(S[i - 1], '‹', 'Race before')}${pick('race', 'Race', S.map(x => opt(x.id, `${x.round}. ${label(x)}${x.ran ? ' ✓' : ''}`, x === r)).join(''))}${go(S[i + 1], '›', 'Next race')}</div></div>`;
}
function weekend(l) {
  const r = current(l); if (!r) return '<p class="q">No races.</p>'; M.showing = r.id;
  const S = inSeason(l, r.season), tm = time(r), T = `<div class="motitle"><h2>${flag(r.flag, 'fl big')}${esc(r.name || label(r))}</h2><p>${esc(r.circuit || '')} · ${esc(fmtDate(r.date))}${r.typed ? ` · <b>${tm ? `${esc(fmtDate(when(r)).replace(/ \d\d$/, ''))}, ${tm} Melbourne` : 'start time not in yet'}</b>` : ''}</p></div>`;
  return raceNav(l, r) + T + `<div class="mocols"><div>${r.typed ? entry(r, l) : r.ran ? past(r) : '<p class="q">No result for this race.</p>'}</div>${beside(S, r)}</div>`;
}
const rowsOf = E => [...E.filter(e => e.fin).sort((a, b) => a.fin - b.fin), ...E.filter(e => !e.fin)];
const past = r => `<h3 class="sec">Result</h3><div class="molist ro">${rowsOf(r.E).map(e => `<div class="mor">${box(e.fin)}${who(e)}<span class="tags">${tag(e)}</span>${moved(e)}<span class="st">${e.fin && e.st !== 'DSQ' ? '' : esc(e.st + (e.why ? ', ' + e.why : ''))}</span><b class="pt">${e.pts || ''}</b></div>`).join('')}</div>`;
function beside(S, r) {
  const i = S.indexOf(r) + 1, now = standing(S, i), was = standing(S, i - 1), pos = new Map(was.drivers.map((d, n) => [d.k, n + 1])), top = (now.drivers[0] || {}).pts || 1;
  return `<aside class="moside"><h3 class="sec">${now.drivers.length ? 'Drivers After This Race' : 'Drivers'}</h3>${now.drivers.length ? `<div class="most">${now.drivers.map((d, n) => { const m = pos.has(d.k) ? pos.get(d.k) - n - 1 : 0; return `<button data-act="mowho" data-v="${d.k}"><span class="n">${n + 1}</span>${bar(d.team)}<span class="nm2">${esc(full(d.k))}</span><span class="mv${m > 0 ? ' up' : m < 0 ? ' dn' : ''}">${m > 0 ? '▲' + m : m < 0 ? '▼' + -m : ''}</span><i class="ln"><i style="width:${Math.max(0, 100 * d.pts / top)}%"></i></i><b>${d.pts}</b></button>`; }).join('')}</div>` : '<p class="q">The table fills in as you type.</p>'}</aside>`;
}
function entry(r, l) {
  const prac = !started(r), ses = M.ses && CFG.sessions.some(s => s[0] === M.ses) ? M.ses : !r.Q.out.length || (r.Q.out.length < r.codes.length && !r.ran) ? 'Q' : 'R', isR = ses === 'R', A = isR ? r.F : r.Q; M.now = ses;
  const full_ = s => s === 'Q' ? r.Q.out.length === r.codes.length : r.E.every(e => e.fin || e.st);
  let order = A.out; if (M.drag && M.drag.race === r.id) order = M.drag.order;
  const E = new Map(r.E.map(e => [e.d, e])), out = isR ? Object.keys(r.outs).filter(c => E.has(c)) : [], rest = r.codes.filter(c => !order.includes(c) && !out.includes(c));
  if (isR) rest.sort((a, b) => (E.get(a).grid || 99) - (E.get(b).grid || 99));
  const text = cell(r, ses, 'finish_order'), bad = [...A.bad.map(x => `${x} isn’t in this race`), ...A.twice.map(x => `${x} is there twice`)];
  const K = started(r) ? `data-key="${esc(skey(r.id, ses))}" data-col="finish_order"` : 'data-mtext="1"';
  const row = (c, i, kind) => {
    const e = E.get(c), n = kind === 'in' ? i + 1 : 0, o = r.outs[c];
    return `<div class="mor${kind === 'rest' ? ' rest' : ''}${M.drag && M.drag.code === c ? ' lift' : ''}" data-mrow="${kind === 'in' ? c : ''}">${kind === 'rest' ? `<button class="moput" data-act="moput" data-v="${c}" aria-label="Put ${esc(full(c))} ${ordn(order.length + 1)}">+</button>` : box(n)}
      <span class="mogr${kind === 'in' ? '' : ' off'}"><button class="gp" data-mg="${c}" aria-label="Move ${esc(full(c))}: drag, or use the up and down arrows" title="Drag to move"><svg viewBox="0 0 8 14" aria-hidden="true"><path d="M1 1h2v2H1zM5 1h2v2H5zM1 6h2v2H1zM5 6h2v2H5zM1 11h2v2H1zM5 11h2v2H5z"/></svg></button><button class="ar" data-act="moup" data-v="${c}" tabindex="-1" aria-label="Up">▲</button><button class="ar" data-act="modn" data-v="${c}" tabindex="-1" aria-label="Down">▼</button></span>
      ${who(e, `<em> ${c}</em>`)}${isR ? `<label class="gd"><input class="f n" inputmode="numeric" maxlength="2" data-mgrid="${c}" value="${r.set[c] || ''}" placeholder="${e.grid || ''}" aria-label="${esc(full(c))} grid"></label>${M.drag ? '<span class="mv"></span>' : moved(e)}
      <span class="mst${o ? ' isout' : ''}"><span>${[['', 'Finished'], ...OUTS.map(x => [x, x])].map(([v, t]) => `<button data-act="most" data-v="${c}" data-s="${v}" aria-pressed="${kind === 'in' ? v === '' : !!o && o.st === v}">${t}</button>`).join('')}</span><span class="why"${o && o.st !== 'DNS' ? '' : ' hidden'}>${WHY.map(w => `<button data-act="mowhy" data-v="${c}" data-s="${w}" aria-pressed="${!!o && o.why === w}">${w}</button>`).join('')}</span></span>` : ''}</div>`;
  };
  return `${prac ? `<div class="mopr"><span><b>Practice.</b> This race hasn’t started, so play with it as much as you like: nothing here is saved to your records.</span><button class="btn small" data-act="mofake">Make up a result</button>${l.some(x => x.prac) ? '<button class="btn small" data-act="moclear">Clear practice</button>' : ''}</div>` : ''}
    <div class="moses"><div class="bwseg">${CFG.sessions.map(([s, n]) => `<button data-act="moses" data-v="${s}" aria-pressed="${s === ses}">${n}${full_(s) ? ' ✓' : ''}</button>`).join('')}</div></div>
    <label class="moty"><span>Type the order</span><textarea class="f${bad.length ? ' bad' : ''}" rows="2" ${K} autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="DEN GUN EVA …">${esc(text)}</textarea></label>
    <p class="q mohint">${bad.length ? `<b class="bad-t">${esc(bad.join('. '))}.</b>` : 'Three letters each, first to last. Or tap + to place them, then drag or use the arrows.'}</p>
    ${isR ? `<label class="mofl"><span>Fastest lap</span><select class="f" data-mfl="1" aria-label="Fastest lap">${opt('', 'Not set', !cell(r, 'R', 'fastest'))}${r.codes.map(c => opt(c, full(c), cell(r, 'R', 'fastest') === c)).join('')}</select></label>` : ''}
    <div class="molist ${isR ? 'r' : 'qf'}" data-molist="1"><div class="mor hd"><span>POS</span><span></span><span>DRIVER</span>${isR ? '<span>GRID</span><span>+/−</span><span>STATUS</span>' : ''}</div>
    ${order.map((c, i) => row(c, i, 'in')).join('')}${out.map(c => row(c, 0, 'out')).join('')}${rest.length && isR && order.length ? `<div class="morest"><button class="btn small" data-act="modnf">The other ${rest.length} didn’t finish</button></div>` : ''}${rest.map(c => row(c, 0, 'rest')).join('')}</div>
    ${setup(r, l)}`;
}
/* Start time and driver changes, folded away under the result. */
function setup(r, l) {
  const k = 'mo|' + r.id, open = state.open.has(k), races = raceRows(), all_ = [...new Set([...r.cars.map(s => s.code), ...Object.keys(CFG.people), ...Object.keys(store.rows).filter(x => x.startsWith(`${TD}|${SID}|`)).map(x => x.split('|')[2]), ...Object.keys(store.q()).filter(x => x.startsWith(`${TD}|${SID}|`)).map(x => x.split('|')[2])])].filter(Boolean).sort((a, b) => last(a).localeCompare(last(b)));
  const empty = r.cars.filter(s => !s.code).length, rk = keyOf(TR, SID, r.id);
  return `<div class="moset"><button class="toggle" data-act="fold" data-key="${esc(k)}" aria-expanded="${open}">${open ? 'Hide' : 'Start Time and Drivers'}${empty && !open ? ` <span class="q">· ${plural(empty, 'empty seat')}</span>` : ''}</button>${open ? `
    <div class="mowhen"><label>Melbourne date<input class="f" type="date" data-key="${esc(rk)}" data-col="aus_date" value="${esc(r.aus_date || '')}"></label><label>Melbourne time<input class="f" type="time" data-key="${esc(rk)}" data-col="aus_time" value="${esc(r.aus_time || '')}"></label></div>
    <p class="q">${west(r) ? 'Usually the morning after the date at the track.' : 'Blank uses the date at the track.'} These are saved, even while the result is practice.</p>
    <h3 class="sec">Drivers</h3><div class="bwseg two2"><button data-act="moonce" data-v="1" aria-pressed="${M.once}">This race only</button><button data-act="moonce" data-v="" aria-pressed="${!M.once}">From this race on</button></div>
    <div class="moseats">${r.cars.map((s, i) => `<label><span>${bar(s.team)}<b>${s.no}</b> ${esc(s.team)}</span><select class="f" data-mseat="${i}" aria-label="${esc(s.team)} ${s.no}">${opt('', 'Nobody yet', !s.code)}${all_.map(c => opt(c, `${full(c)} (${c})`, s.code === c)).join('')}</select></label>`).join('')}</div>
    <div class="monew">${M.adding ? `<label>Name<input class="f" id="moName" autocomplete="off"></label><label>Letters<input class="f" id="moCode" maxlength="3" autocapitalize="characters" autocomplete="off"></label><label>Country<select class="f" id="moFlag">${Object.keys(window.HubFlags || {}).map(c => [c, new Intl.DisplayNames(['en-AU'], { type: 'region' }).of(c)]).sort((a, b) => a[1].localeCompare(b[1])).map(([c, n]) => opt(c, n)).join('')}</select></label><button class="btn main" data-act="moadd">Add driver</button><span class="bad-t" id="moMsg" role="alert"></span>` : '<button class="btn dash" data-act="monew">Add a new driver</button>'}</div>` : ''}</div>`;
}
function setSeat(r, i, code) {
  const races = raceRows(), base = seatsOf(r, races, true)[i], mine = swaps(r.seats).filter(w => !(w.team === base.team && w.no === base.no)), other = r.seatsNow.findIndex((s, j) => j !== i && s.code === code && code);
  if (other >= 0) { const o = r.seatsNow[other]; mine.splice(0, mine.length, ...mine.filter(w => !(w.team === o.team && w.no === o.no)), { ...o, once: M.once, code: '' }); }   // a driver can only be in one car
  if (code !== base.code) mine.push({ team: base.team, no: base.no, once: M.once, code });
  store.edit(keyOf(TR, SID, r.id), 'seats', mine.map(w => `${w.team} ${w.no}${w.once ? '~' : '='}${w.code || '-'}`).join('; '));
}

/* ---------- Standings ---------- */
function standings(l) {
  const S = inSeason(l, M.season), run = S.filter(r => r.ran || r.E.some(e => e.pts)), W = standing(S), kinds = [['drivers', 'Drivers'], ['teams', 'Teams'], ...(W.makers.length ? [['makers', 'Manufacturers']] : [])], seg = kinds.some(k => k[0] === M.seg) ? M.seg : 'drivers', L = W[seg], dr = seg === 'drivers';
  const nav = `<div class="monav">${pick('season', 'Season', seasons(l).map(s => opt(s, s, s === M.season)).join(''))}<div class="bwseg">${kinds.map(([k, n]) => `<button data-act="moseg" data-v="${k}" aria-pressed="${k === seg}">${n}</button>`).join('')}</div></div>`;
  if (!run.length) return nav + `<p class="q">Nothing yet for ${esc(M.season)}. It starts with the first result, or a practice one on the Weekend page.</p>`;
  const td = (r, x) => { const e = x.per[r.id]; if (e == null) return '<td></td>'; if (!dr) return `<td>${e || '·'}</td>`; const v = e.fin && e.st !== 'DSQ' ? e.fin : (e.st || '·').replace('DNF', 'Out'); return `<td class="${e.fin && e.fin < 4 ? 'p' + e.fin : e.fin && e.fin <= 10 ? 'pts' : ''}">${v}${e.pole || e.fl ? `<sup>${e.pole ? 'P' : ''}${e.fl ? 'F' : ''}</sup>` : ''}</td>`; };
  const steps = run.map(r => ({ label: String(r.round), tip: label(r), order: standing(S, S.indexOf(r) + 1)[seg].map(x => x.k) })), had = new Set(), col = x => { const c = seen(colour(x.team)); if (!dr || !had.has(x.team)) { had.add(x.team); return c; } return shade(c); };
  return nav + `<div class="mogrid" tabindex="0" role="region" aria-label="Standings, race by race"><table><thead><tr><th class="l">${dr ? 'Driver' : seg === 'teams' ? 'Team' : 'Manufacturer'}</th><th>Pts</th>${S.map(r => `<th title="${esc(label(r))}">${flag(r.flag)}<span>${esc(shortLabel(r))}</span></th>`).join('')}</tr></thead><tbody>${L.map((x, i) => `<tr><th class="l"><span><i>${i + 1}</i>${bar(x.team)}${dr ? `<button class="lnk" data-act="mowho" data-v="${x.k}"><span class="w">${esc(full(x.k))}</span><span class="s">${esc(last(x.k))}</span></button>` : `${seg === 'teams' ? logo(x.k) : ''}<span>${esc(x.name)}</span>`}</span></th><td class="t">${x.pts}</td>${S.map(r => td(r, x)).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="q">${dr ? 'P pole, F fastest lap. Tap a driver for their career.' : seg === 'makers' ? 'The two best cars on each powertrain, race points only.' : 'Points each team scored at each race.'}</p>
    <section><h2 class="sec">Position After Each Race</h2>${HubBBL.posChart(steps, L.map(x => ({ code: x.k, short: dr ? x.k : x.name.slice(0, 3).toUpperCase(), name: dr ? last(x.k) : x.name, colour: col(x) })), M.sel).replace('Tap teams', dr ? 'Tap drivers' : 'Tap teams').replace('<th class="l">Team', `<th class="l">${dr ? 'Driver' : 'Team'}`)}</section>`;
}

/* ---------- Insights ---------- */
const PTS = e => e.pts > 0 && e.fin > 0 && e.fin <= 10, STATS = [['wins', 'Wins', e => e.fin === 1, 'Races won'], ['pods', 'Podiums', e => e.fin && e.fin < 4, 'Top three finishes'], ['pts', 'Points Finishes', PTS, 'Top ten finishes'], ['poles', 'Poles', e => e.pole, 'Pole positions'], ['fls', 'Fastest Laps', e => e.fl, 'Fastest laps'], ['starts', 'Starts', e => !NOSTART.has(e.st), 'Races started'], ['titles', 'Titles', null, 'Championships']];
const raced = l => l.filter(r => r.ran), complete = (l, s) => { const S = inSeason(l, s); return S.length > 0 && S.every(r => r.ran); };
let champV = '', champL = [];
const champions = l => { const k = M.dv + '|' + JSON.stringify(practice()).length + '|' + l.filter(r => r.ran).length; if (champV !== k) { champV = k; champL = seasons(l).filter(s => complete(l, s)).map(s => { const W = standing(inSeason(l, s)); return { s, d: W.drivers[0].k, team: W.drivers[0].team, t: W.teams[0].k, pts: W.drivers[0].pts, by: W.drivers[0].pts - W.drivers[1].pts }; }); } return champL; };
const barRow = (name, sub, n, max, on, act) => `<${act ? `button data-act="mowho" data-v="${act}"` : 'div'} class="mobar${on ? ' on' : ''}"><span><b>${esc(name)}</b>${sub ? ` <small>${esc(sub)}</small>` : ''}</span><b>${n}</b><i><i style="width:${100 * n / (max || 1)}%"></i></i></${act ? 'button' : 'div'}>`;
function insights(l) {
  const run = raced(l), C = champions(l), people = [...new Set(run.flatMap(r => r.E.map(e => e.d)))].sort((a, b) => last(a).localeCompare(last(b)));
  if (!people.length) return '<p class="q">No results yet.</p>';
  const nowS = run[run.length - 1].season; if (!people.includes(M.who)) M.who = standing(inSeason(l, nowS)).drivers[0].k;
  const c = M.who, mine = run.map(r => ({ r, e: r.E.find(e => e.d === c) })).filter(x => x.e && !NOSTART.has(x.e.st)), n = f => mine.filter(x => f(x.e)).length, W = n(STATS[0][2]), P = n(STATS[1][2]), fins = mine.filter(x => x.e.fin && x.e.st !== 'DSQ'), best = Math.min(...fins.map(x => x.e.fin)), lastBest = fins.filter(x => x.e.fin === best).pop(), end = mine[mine.length - 1], T = C.filter(x => x.d === c);
  const yrsDone = seasons(run).filter(s => complete(l, s) && mine.some(x => x.r.season === s)), since = lastBest ? mine.length - 1 - mine.indexOf(lastBest) : 0, on = (r, y) => `${label(r)}, ${fmtDay(r.date)} ${r.date.slice(0, 4)}`, active = inSeason(l, CFG.season).some(r => r.E.some(e => e.d === c));
  let run10 = 0, top10 = 0; for (const x of mine) { run10 = x.e.fin && x.e.fin <= 10 ? run10 + 1 : 0; top10 = Math.max(top10, run10); }
  const cards = [['Wins', W, `from ${plural(mine.length, 'race')}${W ? `, one in ${(mine.length / W).toFixed(1).replace(/\.0$/, '')}` : ''}`], ['Podiums', P, mine.length ? `${Math.round(100 * P / mine.length)}% of races` : ''], ['Best Finish', fins.length ? ordn(best) : '–', lastBest ? `last at ${on(lastBest.r)}` : ''], ['Since That Finish', lastBest ? plural(since, 'race') : '–', lastBest ? (since ? `since ${fmtDay(lastBest.r.date)} ${lastBest.r.date.slice(0, 4)}` : 'it was the last one') : ''],
    ['Last Race', end ? (end.e.fin ? ordn(end.e.fin) : 'Out') : '–', end ? on(end.r) : ''], ['Average Finish', fins.length ? (fins.reduce((s, x) => s + x.e.fin, 0) / fins.length).toFixed(1) : '–', fins.length ? `when finishing, ${mine[0].r.season} to ${end.r.season}` : ''], ['Top Tens in a Row', top10, run10 > 1 && active ? `longest run, ${run10} right now` : 'longest run'], ['Titles', T.length, T.length ? T.map(x => x.s).reverse().join(', ') : `best season ${ordn(Math.min(...(yrsDone.length ? yrsDone : seasons(run)).map(s => standing(inSeason(l, s)).drivers.findIndex(d => d.k === c) + 1).filter(Boolean)))}`]];
  const yrs = [...new Set(mine.map(x => x.r.season))].map(s => { const f = mine.filter(x => x.r.season === s), g = f.filter(x => x.e.fin && x.e.st !== 'DSQ'), pos = standing(inSeason(l, s)).drivers.findIndex(d => d.k === c) + 1; return { s, f, pos, avg: g.length ? g.reduce((a, x) => a + x.e.fin, 0) / g.length : 0, title: T.some(t => t.s === s) }; }), by_ = yrs.find(y => y.s === M.bar) || yrs[yrs.length - 1];
  const years = `<div class="moyrs">${yrs.map(y => `<button data-act="mobar" data-v="${y.s}" aria-pressed="${y === by_}" class="${y.title ? 'title' : ''}" aria-label="${y.s}: ${ordn(y.pos)} in the championship"><span>${ordn(y.pos)}</span><i style="height:${Math.max(6, 92 - (Math.min(24, y.pos) - 1) * 3.8)}px"></i><small>${y.s.slice(2)}</small></button>`).join('')}</div><p class="q">Championship position each season. Lime is a title. Tap a bar to see its races.</p>
    <h3>${by_.s}: ${plural(by_.f.length, 'race')}, ${plural(by_.f.filter(x => x.e.fin === 1).length, 'win')}, ${esc(by_.f[by_.f.length - 1].e.team)}</h3><div class="moraces">${by_.f.map(({ r, e }) => `<button data-act="mogo" data-v="${esc(r.id)}"><small>${fmtDay(r.date)}</small><span>${esc(label(r))}</span><b class="mochip p${e.fin && e.fin < 4 ? e.fin : 0}">${e.fin && e.st !== 'DSQ' ? ordn(e.fin) : e.st === 'DSQ' ? 'DSQ' : 'Out'}</b></button>`).join('')}</div>`;
  // the leaders
  const st = STATS.find(s => s[0] === M.stat), scope = M.span === 'now' ? run.filter(r => r.season === nowS) : run, tally = new Map(), hit = (k, d, s) => { const x = tally.get(k) || { d, s, n: 0 }; x.n++; tally.set(k, x); };
  if (st[2]) for (const r of scope) for (const e of r.E) { if (st[2](e)) hit(M.span === 'best' ? e.d + r.season : e.d, e.d, r.season); } else for (const x of C) if (M.span !== 'now' || x.s === nowS) hit(x.d, x.d, x.s);
  const top = [...tally.values()].sort((a, b) => b.n - a.n || last(a.d).localeCompare(last(b.d))).slice(0, 10), ts = STATS.find(s => s[0] === M.tstat), lines = new Map();
  for (const r of run) for (const e of r.E) if (e.team) { const k = lineOf(e.team), x = lines.get(k) || { k, n: 0, names: [] }; if (ts[2](e)) x.n++; if (!x.names.includes(e.team)) x.names.push(e.team); lines.set(k, x); }
  const tt = [...lines.values()].filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 10), W2 = run.filter(r => r.season === nowS).map(r => ({ r, w: r.E.find(e => e.fin === 1) })).filter(x => x.w), chip = (act, v, t, cur) => `<button class="chip" data-act="${act}" data-v="${v}" aria-pressed="${cur}">${t}</button>`;
  return `<div class="mowhos"><h2>${flag(person(c).flag, 'fl big')}${esc(full(c))}</h2>${pick('who', 'Driver', people.map(p => opt(p, full(p), p === c)).join(''))}</div>
    <div class="mocards">${cards.map(([a, b, t]) => `<div><small>${a}</small><b>${b}</b><span>${esc(t)}</span></div>`).join('')}</div>
    <section><h2 class="sec">${esc(last(c))} Over the Years</h2>${years}</section>
    <section><h2 class="sec">Leading Drivers</h2><div class="bwseg mo3">${[['now', nowS], ['best', 'Best Seasons'], ['all', 'Careers']].map(([v, t]) => `<button data-act="mospan" data-v="${v}" aria-pressed="${M.span === v}">${t}</button>`).join('')}</div><div class="chips">${STATS.map(([v, t]) => chip('mostat', v, t, M.stat === v)).join('')}</div><p class="q">${st[3]}${M.span === 'now' ? ` in ${nowS}` : M.span === 'best' ? ' in one season' : ' since the first race in 2014'}.</p>
      <div class="mobars">${top.map(x => barRow(full(x.d), M.span === 'best' && st[2] ? x.s : '', x.n, top[0].n, x.d === c, x.d)).join('') || '<p class="q">None yet.</p>'}</div></section>
    <section><h2 class="sec">Leading Teams</h2><div class="chips">${STATS.slice(0, 4).map(([v, t]) => chip('motstat', v, t, M.tstat === v)).join('')}</div><p class="q">Each team’s earlier names are counted together.</p><div class="mobars">${tt.map(x => barRow(x.k, x.names.length > 1 ? 'with ' + x.names.filter(n => n !== x.k).join(', ') : '', x.n, tt[0].n)).join('')}</div></section>
    <section><h2 class="sec">${nowS} Winners</h2><div class="mowin">${W2.map(({ r, w }) => `<button data-act="mogo" data-v="${esc(r.id)}"><small>${fmtDay(r.date)}</small>${flag(person(w.d).flag)}<span><b>${esc(full(w.d))}</b> <small>${esc(label(r))}</small></span></button>`).join('')}</div></section>
    <section><h2 class="sec">Past Champions</h2><div class="mowin">${(M.champs ? C : C.slice(0, 8)).map(x => `<button data-act="mowho" data-v="${x.d}"><small>${x.s}</small>${flag(person(x.d).flag)}<span><b>${esc(full(x.d))}</b> <small>${esc(x.team)}, by ${x.by}</small></span></button>`).join('')}</div>${C.length > 8 ? `<button class="btn" data-act="mochamps" style="margin-top:10px">${M.champs ? 'Show fewer' : `Show all ${C.length}`}</button>` : ''}</section>`;
}

/* ---------- Wrap-Up ---------- */
const sat = r => r.E.filter(e => e.fin && e.fin < 4).sort((a, b) => a.fin - b.fin), done = r => r.ran && sat(r).length === 3;
function story(l, r) {
  const run = l.filter(done), i = run.indexOf(r), before = run.slice(0, i), S = inSeason(l, r.season), at = S.indexOf(r), now = standing(S, at + 1), was = standing(S, at), P = sat(r), w = P[0], out = [], N = last(w.d);
  const wins = before.filter(x => x.E.some(e => e.d === w.d && e.fin === 1)), starts = before.filter(x => x.E.some(e => e.d === w.d && !NOSTART.has(e.st))), lw = wins[wins.length - 1], gap = lw ? starts.length - starts.indexOf(lw) : 0;
  const how = w.grid === 1 ? 'From pole. ' : w.grid ? `From ${ordn(w.grid)} on the grid. ` : w.pole ? 'From pole. ' : '', back = P[1] ? `${last(P[1].d)} was second and ${last(P[2].d)} third.` : '';
  out.push(!lw ? [`${N} wins for the first time.`, `${how}It took ${plural(starts.length + 1, 'race')}. ${back}`] : gap >= 10 ? [`${N} is back on top.`, `${how}The first win since ${label(lw)} in ${lw.date.slice(0, 4)}, ${gap} races ago. ${back}`] : before[before.length - 1] === lw ? [`${N} makes it ${(k => { let n = 1; for (let j = before.length - 1; j >= 0 && before[j].E.some(e => e.d === w.d && e.fin === 1); j--) n++; return n === 2 ? 'two' : Word(n).toLowerCase(); })()} in a row.`, `${how}${back}`] : [`${N} wins in ${r.city}.`, `${how}That’s career win ${wins.length + 1}. ${back}`]);
  const L = now.drivers, led = was.drivers[0], lead = L[0], g = L[1] ? lead.pts - L[1].pts : 0;
  if (L[1]) out.push(led && led.k !== lead.k ? [`${last(lead.k)} takes the championship lead.`, `${lead.pts} points, ${g ? `${g} ahead of` : 'level with'} ${last(L[1].k)}. ${last(led.k)} led before this race.`] : [`${last(lead.k)} leads by ${g}.`, `${lead.pts} points to ${last(L[1].k)}’s ${L[1].pts}${was.drivers[1] ? `. The gap was ${was.drivers[0].pts - was.drivers[1].pts} before this race` : ''}.`]);
  if (P[0].team && P[0].team === P[1].team) { const k = before.filter(x => { const q = sat(x); return q[0].team === q[1].team && lineOf(q[0].team) === lineOf(P[0].team); }).pop(); out.push([`One and two for ${P[0].team}.`, k ? `The last time was ${label(k)}, ${k.date.slice(0, 4)}.` : 'For the first time.']); }
  const climb = r.E.filter(e => e.fin && e.grid && e.grid - e.fin >= 5).sort((a, b) => (b.grid - b.fin) - (a.grid - a.fin))[0], drop = r.E.filter(e => e.fin && e.grid && e.fin - e.grid >= 7).sort((a, b) => (b.fin - b.grid) - (a.fin - a.grid))[0];
  if (climb) out.push([`${last(climb.d)} gained ${plural(climb.grid - climb.fin, 'place')}.`, `From ${ordn(climb.grid)} to ${ordn(climb.fin)}, the most of anyone.`]);
  if (drop) out.push([`${last(drop.d)} went backwards.`, `Started ${ordn(drop.grid)}, finished ${ordn(drop.fin)}.`]);
  for (const e of P.slice(1)) if (!before.some(x => sat(x).some(y => y.d === e.d))) out.push([`A first podium for ${last(e.d)}.`, `${ordn(e.fin)} for ${e.team}.`]);
  const trio = x => sat(x).map(e => e.d).sort().join(), seen = new Set(before.map(trio)), had = before.filter(x => trio(x) === trio(r)); out.push(had.length ? [`That podium has happened before.`, `The same three at ${list(had.map(x => `${label(x)} ${x.date.slice(0, 4)}`))}.`] : ['Never the same three before.', `${list(P.map(e => last(e.d)))} are podium trio number ${seen.size + 1} in ${run.length ? i + 1 : 1} races.`]);
  const gone = r.E.filter(e => e.st === 'DNF'); if (gone.length > 3) out.push([`${Word(gone.length)} didn’t finish.`, list(gone.map(e => last(e.d))) + '.']);
  const up = L.map((d, n) => ({ d, m: was.drivers.findIndex(x => x.k === d.k) - n })).filter(x => was.drivers.length > 5 && x.m >= 4).sort((a, b) => b.m - a.m)[0]; if (up) out.push([`${last(up.d.k)} climbs ${up.m} places.`, `Now ${ordn(L.indexOf(up.d) + 1)} in the championship on ${up.d.pts} points.`]);
  return { out, now, was };
}
function wrapUp(l) {
  const run = l.filter(done); if (!run.length) return '<div class="tw"><p class="big">Not ready yet.</p><p class="q">It opens when a race has a top three.</p></div>';
  let r = run.find(x => x.id === M.wrap) || run[run.length - 1]; const S = run.filter(x => x.season === r.season), i = run.indexOf(r), { out, now, was } = story(l, r), pos = new Map(was.drivers.map((d, n) => [d.k, n])), Q = r.E.filter(e => e.q && e.q < 6).sort((a, b) => a.q - b.q), pole = r.E.find(e => e.pole);
  const go = (x, t, n) => `<button class="btn" data-act="mowrap" data-v="${x ? esc(x.id) : ''}" aria-label="${n}"${x ? '' : ' disabled'}>${t}</button>`;
  return `<div class="monav">${pick('wseason', 'Season', seasons(run).map(s => opt(s, s, s === r.season)).join(''))}<div>${go(run[i - 1], '‹', 'Race before')}${pick('wrap', 'Race', S.map(x => opt(x.id, `${x.round}. ${label(x)}`, x === r)).join(''))}${go(run[i + 1], '›', 'Race after')}</div></div>
  <div class="tw"><div><p class="q">${esc(r.name || label(r))}, ${esc(fmtDate(r.date))}</p><p class="big">${esc(out[0][0])}</p><p>${esc(out[0][1])}</p></div>
    <section><h2 class="sec">On the Podium</h2><div class="mopod">${sat(r).map(e => `<div>${box(e.fin)}<span>${flag(person(e.d).flag)}<b>${esc(full(e.d))}</b></span><small>${esc(e.team)}${e.grid ? `, from ${ordn(e.grid)}` : ''}</small>${logo(e.team)}</div>`).join('')}</div>${pole ? `<p class="q" style="margin-top:10px">Pole: ${esc(full(pole.d))}.${r.E.some(e => e.fl) ? ` Fastest lap: ${esc(full(r.E.find(e => e.fl).d))}.` : ''}</p>` : ''}</section>
    <section><h2 class="sec">Worth Knowing</h2><div class="rust">${out.slice(1).map(([h, t]) => `<div><h3>${esc(h)}</h3><p>${esc(t)}</p></div>`).join('')}</div></section>
    <div class="ru3"><section><h2 class="sec">Drivers</h2>${now.drivers.slice(0, 6).map((d, n) => tline(n, d, pos.get(d.k), full(d.k))).join('')}</section><section><h2 class="sec">Teams</h2>${now.teams.slice(0, 6).map((d, n) => tline(n, d, was.teams.findIndex(x => x.k === d.k), d.k)).join('')}</section>${Q.length ? `<section><h2 class="sec">Qualifying</h2>${Q.map((e, n) => `<div class="p"><span>${n + 1} ${bar(e.team)}<b>${esc(full(e.d))}</b></span><span></span></div>`).join('')}</section>` : ''}</div></div>`;
}
const tline = (n, d, p, name) => { const m = p == null || p < 0 ? 0 : p - n; return `<div class="p"><span>${n + 1} ${bar(d.team)}<b>${esc(name)}</b></span><span><b>${d.pts}</b><small class="mv${m > 0 ? ' up' : m < 0 ? ' dn' : ''}">${m > 0 ? '▲' + m : m < 0 ? '▼' + -m : ''}</small></span></div>`; };
/* The Latest Wrap-Ups panel: the last race, for about two months. Never practice. */
function cards() { if (!M.ready && !data().results.length) return []; const l = all(true), r = l.filter(done).pop(); if (!r || Date.parse(today()) - Date.parse(when(r)) > 60 * DAY) return []; const [h, t] = story(l, r).out[0]; return [{ page: CFG.page + '-wrap', name: `${CFG.name}, ${label(r)}`, key: r.id, end: when(r), head: h, text: t.trim() }]; }
const showing = () => { const run = all(true).filter(done); return M.wrap || (run[run.length - 1] || {}).id || ''; };

/* ---------- Today, Results, Upcoming ---------- */
function games(a, b) {
  if (!store.uid) return []; const at = m => new Date(Date.now() - m * 6e4).toLocaleString('sv-SE', { timeZone: 'Australia/Melbourne' }).slice(0, 16);
  if (!raceRows().some(r => when(r) >= a && when(r) <= b)) return [];
  return all(true).filter(r => when(r) >= a && when(r) <= b).map(r => {
    const k = `${when(r)} ${r.aus_time || '23:59'}`, late = r.aus_time ? k < at(100) : when(r) < today(), pod = done(r) ? sat(r) : [], over = pod.length > 0 || late;
    return { page: CFG.page, id: r.id, date: when(r), time: r.aus_time || '', over, owed: late && !pod.length, live: !over && !!r.aus_time && k <= at(0), say: `${CFG.name}: ${r.name || label(r)}`, race: { flag: flag(r.flag), name: r.name || label(r), round: r.round, pod: pod.map(e => ({ n: e.fin, name: last(e.d), bar: bar(e.team) })) } };
  });
}

/* ---------- typing, tapping, dragging ---------- */
const mine = () => state.page.startsWith(CFG.page);
const shown = () => { const l = all(), r = current(l); if (r) r.seatsNow = r.cars; return r; };
const listFor = r => [...(M.now === 'R' ? r.F : r.Q).out];
function setOrder(r, l) { const A = M.now === 'R' ? r.F : r.Q; put(r, M.now, 'finish_order', [...l, ...A.bad].join(' ')); }
function setOut(r, c, st, why) { const o = { ...r.outs }; if (st) o[c] = { st, why: why ?? (o[c] || {}).why ?? '' }; else delete o[c]; put(r, 'R', 'outs', outText(o)); }
function shift(r, c, d) { const l = listFor(r), i = l.indexOf(c), j = i + d; if (i < 0 || j < 0 || j >= l.length) return; l.splice(i, 1); l.splice(j, 0, c); setOrder(r, l); paint(); }
function fake(r) {   // a made-up qualifying and race, weighted so the front stays roughly the front
  const luck = c => (c.charCodeAt(0) * 7 + c.charCodeAt(1) * 3 + c.charCodeAt(2)) % 13, mix = (base, k) => base.map((c, i) => [c, i + Math.random() * k]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  const q = mix([...r.codes].sort((a, b) => luck(a) - luck(b)), 14), f = mix(q, 11), outs = {}; for (const c of f.slice().sort(() => Math.random() - .5).slice(0, 1 + Math.floor(Math.random() * 4))) outs[c] = { st: 'DNF', why: WHY[Math.floor(Math.random() * 3)] };
  const left = f.filter(c => !outs[c]); practice()[r.id] = { Q: { finish_order: q.join(' ') }, R: { finish_order: left.join(' '), outs: outText(outs), fastest: left[Math.floor(Math.random() * 8)] } }; keepP(); M.ses = 'R';
}
function open(id, l) { const r = (l || raceRows()).find(x => x.id === id); if (!r) return; M.season = r.season; M.race = id; M.ses = ''; M.adding = false; }
document.addEventListener('click', e => {
  const g = e.target.closest('[data-mrace]'); if (g) open(g.dataset.mrace);
  if (!mine()) return;
  const p = e.target.closest('[data-pc]'); if (p) { M.sel = HubBBL.pcToggle(M.sel, p.dataset.pc); paint(); return; }
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; const { act, v, s } = b.dataset; if (!/^mo/.test(act)) return;
  if (act === 'mogo') { open(v); if (state.page !== CFG.page) { location.hash = '#' + CFG.page; return; } }
  else if (act === 'moload') load();
  else if (act === 'moclear') { M.P = {}; keepP(); }
  else if (act === 'moses') M.ses = v;
  else if (act === 'moseg') { M.seg = v; M.sel = []; }
  else if (act === 'mowho') { M.who = v; M.bar = ''; if (!state.page.endsWith('-insights')) { location.hash = `#${CFG.page}-insights`; return; } paint(); window.scrollTo(0, 0); return; }
  else if (act === 'mobar') M.bar = v; else if (act === 'mospan') M.span = v; else if (act === 'mostat') M.stat = v; else if (act === 'motstat') M.tstat = v; else if (act === 'mochamps') M.champs = !M.champs; else if (act === 'mowrap') M.wrap = v;
  else if (act === 'moonce') M.once = !!v; else if (act === 'monew') M.adding = true;
  else {
    const r = shown(); if (!r || !r.typed) return; M.ses = M.now;
    if (act === 'mofake') fake(r);
    else if (act === 'moput') setOrder(r, [...listFor(r), v]);
    else if (act === 'moup') return shift(r, v, -1); else if (act === 'modn') return shift(r, v, 1);
    else if (act === 'most') { if (s) { setOrder(r, listFor(r).filter(c => c !== v)); setOut(r, v, s, s === 'DNS' ? '' : undefined); } else if (!r.F.out.includes(v)) { setOut(r, v, ''); setOrder(r, [...listFor(r), v]); } }
    else if (act === 'mowhy') setOut(r, v, r.outs[v].st, r.outs[v].why === s ? '' : s);
    else if (act === 'modnf') { const o = { ...r.outs }; for (const x of r.E) if (!x.fin && !x.st) o[x.d] = { st: 'DNF', why: '' }; put(r, 'R', 'outs', outText(o)); }
    else if (act === 'moadd') {
      const name = $('moName').value.trim(), code = $('moCode').value.trim().toUpperCase(), f = $('moFlag').value, msg = t => { $('moMsg').textContent = t; };
      if (!name) return msg('Type a name.'); if (!/^[A-Z]{3}$/.test(code)) return msg('Three letters, please.'); if (person(code).name) return msg(`${code} is ${full(code)}.`);
      const k = keyOf(TD, SID, code); store.edit(k, 'name', name); store.edit(k, 'flag', emoji(f)); M.nv = (M.nv || 0) + 1; M.adding = false;
    }
  }
  paint();
});
view.addEventListener('input', e => {
  if (!mine()) return; const t = e.target, d = t.dataset;
  if (d.mtext) { const r = shown(); put(r, M.now, 'finish_order', t.value); M.ses = M.now; paint(); }
  else if (d.col === 'finish_order') M.ses = M.now;
  else if (d.mgrid) { const r = shown(), g = readGrid(cell(r, 'R', 'grid')), n = parseInt(t.value, 10); if (n > 0) g[d.mgrid] = n; else delete g[d.mgrid]; put(r, 'R', 'grid', Object.entries(g).map(x => x.join(' ')).join(', ')); paint(); }
});
view.addEventListener('change', e => {
  if (!mine()) return; const t = e.target, d = t.dataset;
  if (d.mfl) { put(shown(), 'R', 'fastest', t.value); M.ses = 'R'; }
  else if (d.mseat) setSeat(shown(), +d.mseat, t.value);
  else if (d.mpick === 'season') { M.season = t.value; M.race = ''; M.ses = ''; M.sel = []; }
  else if (d.mpick === 'race') open(t.value);
  else if (d.mpick === 'who') { M.who = t.value; M.bar = ''; }
  else if (d.mpick === 'wrap') M.wrap = t.value;
  else if (d.mpick === 'wseason') M.wrap = (all().filter(r => done(r) && r.season === t.value).pop() || {}).id || '';
  else return;
  paint();
});
document.addEventListener('pointerdown', e => {
  const g = mine() && e.target.closest('[data-mg]'); if (!g || e.button || M.drag) return; e.preventDefault(); g.focus();
  const r = shown(); M.ses = M.now; M.drag = { race: r.id, code: g.dataset.mg, order: listFor(r), was: listFor(r).join(), id: e.pointerId, r }; paint();
});
document.addEventListener('pointermove', e => {
  const D = M.drag; if (!D || e.pointerId !== D.id) return; e.preventDefault();
  const rows = [...view.querySelectorAll('[data-mrow]')].filter(x => x.dataset.mrow); let to = rows.findIndex(x => e.clientY < x.getBoundingClientRect().bottom); if (to < 0) to = rows.length - 1;
  const from = D.order.indexOf(D.code); if (to === from) return; D.order.splice(from, 1); D.order.splice(to, 0, D.code); paint();
}, { passive: false });
const drop = keep => e => { const D = M.drag; if (!D || e.pointerId !== D.id) return; M.drag = null; if (keep && D.order.join() !== D.was) setOrder(D.r, D.order); paint(); };
document.addEventListener('pointerup', drop(true)); document.addEventListener('pointercancel', drop(false));
document.addEventListener('keydown', e => { const g = mine() && e.target.closest && e.target.closest('[data-mg]'), d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!g || !d) return; e.preventDefault(); const c = g.dataset.mg; M.ses = M.now; shift(shown(), c, d); const n = view.querySelector(`[data-mg="${c}"]`); if (n) n.focus(); });

window.HubMotor = { page, load, games, cards, showing, latest: () => { M.wrap = ''; }, PAGES: TABS.map(([h]) => CFG.page + h), test: { all, standing, champions, readOrder, inSeason, M } };
})();
