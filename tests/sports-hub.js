// Headless test of the Sports Hub (sports-hub/, built from apps/sports-hub) against an in-memory fake of Supabase.
// Run: python3 tools/build_pages.py && node tests/sports-hub.js   (prints PASS/FAIL lines, exits 1 on any failure)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const DIR = path.resolve(__dirname, '..', 'sports-hub'), SHOTS = path.join(__dirname, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const BASE = 'https://jcm-book-library.github.io/sports-tracker/sports-hub/', SUPA = 'https://apeflgdzclpxiktaxyfk.supabase.co';
const SCHEMA = fs.readFileSync(path.join(__dirname, '../supabase/sports/01-schema.sql'), 'utf8') + fs.readFileSync(path.join(__dirname, '../supabase/sports/02-big-bash.sql'), 'utf8') + fs.readFileSync(path.join(__dirname, '../supabase/sports/04-football.sql'), 'utf8');
// Columns, defaults and keys come from the SQL file itself, so the fake can't drift from the real tables.
const DB = {};
for (const m of SCHEMA.matchAll(/create table if not exists sports\.(\w+) \(([\s\S]*?)\n\);/g)) {
  const cols = {}; for (const l of m[2].split('\n')) { const c = /^\s{2}(\w+)\s+(bigint|uuid|text|date|boolean|timestamptz|integer|smallint)(.*)$/.exec(l); if (c) cols[c[1]] = { type: c[2], nn: /not null/.test(c[3]), def: (/default '([^']*)'/.exec(c[3]) || [])[1] ?? (/default false/.test(c[3]) ? false : undefined), enum: (/in \(([^)]*)\)/.exec(c[3]) || [])[1] }; }
  DB[m[1]] = { cols, key: /unique \(user_id, ([^)]*)\)/.exec(m[2])[1].split(', ') };
}
const jwt = (sub, n = 0) => 'x.' + Buffer.from(JSON.stringify({ sub, email: sub + '@example.com', n })).toString('base64') + '.y';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
for (const c of ['my_home_scorers', 'my_away_scorers']) DB.football_matches.cols[c] = { type: 'text' };   // script 05
for (const c of ['is_out', 'did_not_bat']) DB.t20_players.cols[c] = { type: 'boolean', nn: true, def: false };   // script 03
class Store {
  constructor() { this.t = Object.fromEntries(Object.keys(DB).map(k => [k, []])); this.n = 0; this.clock = Date.parse('2026-12-20T00:00:00Z'); this.mode = 'ok'; this.writes = []; this.calls = []; this.delay = 0; }
  bad(code, message, status = 400) { return { status, body: { code, message } }; }
  check(t, r) { if (t === 't20_players' && (r.pos > (this.no03 ? 20 : 40))) return 'check pos'; for (const [k, v] of Object.entries(r)) { if (this.no03 && /^(is_out|did_not_bat)$/.test(k)) return 'no column ' + k; if (this.no05 && k.startsWith('my_')) return 'no column ' + k; const c = DB[t].cols[k]; if (!c) return `Could not find the '${k}' column`; if (v != null && /int/.test(c.type) && !Number.isInteger(v)) return `invalid integer ${k}`; if (c.enum && v != null && !/^\d/.test(c.enum) && !c.enum.includes(`'${v}'`)) return `check ${k}`; } return ''; }
  get(t, match) { return this.t[t].find(r => Object.entries(match).every(([k, v]) => String(r[k]) === String(v))); }
  handle(method, t, sp, body, prefer, uid) {
    const flt = r => r.user_id === uid && [...sp].every(([k, v]) => ['select', 'order', 'limit', 'offset', 'on_conflict'].includes(k) || String(r[k]) === v.replace(/^eq\./, ''));
    if (!DB[t] || (this.no02 && t.startsWith('t20')) || (this.no04 && t.startsWith('football'))) return this.bad('PGRST205', 'no table', 404);
    if (method === 'GET' && this.no03 && /is_out/.test(sp.get('select') || '')) return this.bad('42703', 'column t20_players.is_out does not exist');
    if (method === 'GET') { const o = +(sp.get('offset') || 0); return { status: 200, body: this.t[t].filter(flt).slice(o, o + 1000).map(r => { if (!this.no05 || t !== 'football_matches') return r; const { my_home_scorers, my_away_scorers, ...x } = r; return x; }) }; }
    this.writes.push({ method, t, body });
    const stamp = () => new Date(this.clock += 1000).toISOString();
    if (method === 'PATCH') { const e = this.check(t, body); if (e) return this.bad('23514', e); const l = this.t[t].filter(flt); l.forEach(r => Object.assign(r, body, { updated_at: stamp() })); return { status: 200, body: l }; }
    const out = [];
    for (const r of body) {
      const e = this.check(t, r); if (e) return this.bad('23514', e);
      const ex = this.t[t].find(x => x.user_id === uid && DB[t].key.every(k => String(x[k]) === String(r[k])));
      if (ex) { if (/merge-duplicates/.test(prefer)) { Object.assign(ex, r, { updated_at: stamp() }); out.push(ex); } continue; }
      const full = { row_id: ++this.n, user_id: uid }; for (const [k, c] of Object.entries(DB[t].cols)) if (!(k in full)) full[k] = r[k] !== undefined ? r[k] : c.def !== undefined ? c.def : null;
      for (const [k, c] of Object.entries(DB[t].cols)) if (c.nn && full[k] == null && k !== 'updated_at') return this.bad('23502', 'null in ' + k);
      full.updated_at = stamp(); this.t[t].push(full); out.push(full);
    }
    return { status: 201, body: /minimal/.test(prefer) ? null : out };
  }
}
const BBLF = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures-bbl.json'), 'utf8'));   // Big Bash games 1 to 9, ball by ball
const SQUADS = { rosters: [], squads: [{ team: { abbreviation: 'AUS', displayName: 'Australia' }, athletes: ['Travis Head', 'Steven Smith', 'Scott Boland', 'Pat Cummins', 'Mitchell Starc'].map(n => ({ displayName: n, lastName: n.split(' ').pop() })) }, { team: { abbreviation: 'NZ', displayName: 'New Zealand' }, athletes: ['Tom Latham', 'Matt Henry', 'Will O’Rourke', 'Tom Blundell'].map(n => ({ displayName: n, lastName: n.split(' ').pop() })) }] };
async function device(browser, store, { uid = 'u1', width = 1280, signedIn = true, now, theme } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await ctx.route('https://jcm-book-library.github.io/**', r => { const f = path.join(DIR, new URL(r.request().url()).pathname.split('/sports-hub/')[1] || 'index.html'); return fs.existsSync(f) ? r.fulfill({ status: 200, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' }[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' }); });
  await ctx.route('https://site.api.espn.com/**', r => { const low = /(eng\.[2-5])\/scoreboard\?dates=(\d+)/.exec(r.request().url()); if (low) { store.calls.push(low[1] + ' ' + low[2]); return store.noFeed ? r.abort() : r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ events: (low[1] === 'eng.3' ? FEEDL1 : []).filter(e => e.date.slice(0, 7).replace('-', '') === low[2]) }) }); } const mo = /(?:aus|(eng))\.1\/scoreboard\?dates=(\d+)/.exec(r.request().url()); if (mo) { store.calls.push('fb' + mo[2]); return store.noFeed ? r.abort() : r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ events: ((mo[1] ? store.feedPL : store.feed) || []).filter(e => e.date.slice(0, 7).replace('-', '') === mo[2]) }) }); } store.calls.push('espn'); return r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(SQUADS) }); });
  await ctx.route('https://site.api.espn.com/apis/site/v2/sports/cricket/8044/**', r => {   // a Big Bash game's pages, in ESPN's shape, from the real games kept small in fixtures-bbl.json
    const u = new URL(r.request().url()), g = BBLF[u.searchParams.get('event')], pb = /playbyplay/.test(u.pathname); if (!pb && !store.wraps) return r.fallback(); store.calls.push('bb' + u.searchParams.get('event')); if (!g || store.noFeed) return r.abort();
    const who = n => ({ displayName: n }), kv = o => [{ stats: Object.entries(o).map(([name, value]) => ({ name, value })) }];
    const body = pb ? { commentary: { pageCount: 1, items: [...g.balls.entries(), [g.balls.length - 1, g.balls[g.balls.length - 1]], [200, g.balls[200]]].map(([id, [period, number, x, scoreValue, b, bt, t, d]]) => ({ id, period, scoreValue, over: { number, wide: x[0] || 0, noBall: x[1] || 0, byes: x[2] || 0, legByes: x[3] || 0 }, bowler: { athlete: who(b), team: who(bt) }, batsman: { team: who(t) }, dismissal: { dismissal: !!d, type: d } })) } }
      : { header: { competitions: [{ status: { type: { state: 'post' } } }] }, notes: g.notes.map(text => ({ text })), rosters: [...new Set(g.bat.map(b => b[1]))].map(t => ({ team: who(t), roster: g.bat.filter(b => b[1] === t).map(([n, , period, runs, ballsFaced, fours, sixes, outs]) => ({ athlete: who(n), linescores: [{ period, linescores: [{ statistics: { categories: kv({ batted: 1, runs, ballsFaced, fours, sixes, outs }) } }] }] })) })) };
    return r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await ctx.route(SUPA + '/**', async r => {
    const q = r.request(), u = new URL(q.url()); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
    if (store.mode === 'offline') return r.abort('internetdisconnected');
    if (u.pathname.startsWith('/auth/')) { if (store.mode === 'expired') return r.fulfill({ status: 400, headers: CORS, body: '{"error_code":"refresh_token_not_found"}' }); return r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ access_token: jwt(uid, 1), refresh_token: 'rt2', expires_in: 3600 }) }); }
    if (u.pathname.startsWith('/storage/')) return r.fulfill({ status: 200, headers: CORS, contentType: /list/.test(u.pathname) ? 'application/json' : 'image/svg+xml', body: /list/.test(u.pathname) ? JSON.stringify(store.logos || []) : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path d="M0 0h9v9z"/></svg>' });
    const h = q.headers(), who = JSON.parse(Buffer.from((h.authorization || '').split('.')[1] || 'e30=', 'base64')).sub;
    if (store.mode === 'expired') return r.fulfill({ status: 401, headers: CORS, body: '{}' });
    if (store.mode === 'noschema') return r.fulfill({ status: 406, headers: CORS, body: '{"code":"PGRST106","message":"Invalid schema: sports"}' });
    if ((h['accept-profile'] || h['content-profile']) !== 'sports') return r.fulfill({ status: 406, headers: CORS, body: '{"code":"PGRST106"}' });
    if (store.delay) await new Promise(x => setTimeout(x, store.delay));
    const res = store.handle(q.method(), u.pathname.split('/').pop(), u.searchParams, q.postData() ? JSON.parse(q.postData()) : null, h.prefer || '', who);
    if (store.mode === 'lostreply' && q.method() !== 'GET') return r.abort('connectionreset');   // saved, but the answer never arrives
    r.fulfill({ status: res.status, headers: CORS, contentType: 'application/json', body: res.body == null ? '' : JSON.stringify(res.body) }).catch(() => {});
  });
  await ctx.addInitScript(({ s, th }) => { if (s && !sessionStorage.t) { sessionStorage.t = 1; localStorage.setItem('jcm-sb-session', JSON.stringify(s)); } if (th) localStorage.setItem('jcm-sports-theme', th); }, { s: signedIn ? { at: jwt(uid), rt: 'rt', exp: Date.now() + 3e9, email: uid + '@example.com' } : null, th: theme });
  const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message));
  if (now) await page.clock.setFixedTime(new Date(now));
  return page;
}
let pass = 0, fail = 0;
const ok = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  got: ' + JSON.stringify(x))); };
const K = (t, inn, pos, col) => `[data-key="cricket_${t}|test-1528713|${inn}${pos ? '|' + pos : ''}"][data-col="${col}"]`;
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 60)); } return false; };
const saved = p => until(async () => (await p.locator('.save').first().textContent()) === 'Saved');
const saveTxt = p => p.locator('.save').first().textContent();
const wide = p => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const openTests = async p => { await p.goto(BASE + '#tests'); await p.waitForSelector('section.bat'); };

async function play(browser) {
  { // sign-in
    const s = new Store(), p = await device(browser, s, { signedIn: false }); await p.goto(BASE);
    ok('signed out: sign-in card, no hub', await p.isVisible('#signCard') && !(await p.isVisible('#shell')));
    ok('signed out: the database is never asked', !s.writes.length);
    await p.click('#scAlt'); await p.fill('#scPwEmail', 'u1@example.com'); await p.fill('#scPw', 'x'); await p.click('#scPwGo');
    ok('password sign-in opens the hub', await until(() => p.isVisible('.game')));
    ok('the two Tests are added once', await until(() => s.t.cricket_matches.length === 2));
    await p.reload(); await p.waitForSelector('.game'); await saved(p); ok('and not added again', s.t.cricket_matches.length === 2);
    ok('dark by default', await p.evaluate(() => document.documentElement.dataset.theme) === 'dark');
    await p.click('[data-act=theme]'); await p.reload(); ok('light look is remembered', await p.evaluate(() => document.documentElement.dataset.theme) === 'light');
    ok('no page errors', !p.errs.length, p.errs);
  }
  const s = new Store(), p = await device(browser, s, { now: '2026-12-26T02:00:00Z' }); await openTests(p); await saved(p);
  { // a day's play
    ok('opens on the MCG Test', /Melbourne Cricket Ground/.test(await p.textContent('#view')));
    await p.click('[data-act=fold]'); await p.selectOption('[data-col=toss_winner]', 'AUS'); await p.selectOption('[data-col=toss_decision]', 'bat');
    ok('toss sets who is batting', /AUS BATTING/.test(await p.textContent('section.bat')) && /NZ BOWLING/.test(await p.textContent('section.bowl')));
    ok('toss saved', await until(() => s.get('cricket_matches', { id: 'test-1528713' }).toss_decision === 'bat'));
    ok('names to pick from', await until(async () => (await p.locator('#batNames option').count()) === 5));
    const type = async (sel, v) => { await p.click(sel); await p.keyboard.type(v); };
    await type(K('batting', 1, 1, 'name'), 'Head'); await type(K('batting', 1, 1, 'runs'), '64'); await type(K('batting', 1, 1, 'balls'), '80'); await type(K('batting', 1, 1, 'fours'), '7'); await type(K('batting', 1, 1, 'sixes'), '1');
    await p.selectOption(K('batting', 1, 1, 'how'), 'c'); await type(K('batting', 1, 1, 'fielder'), 'Latham'); await p.selectOption(K('batting', 1, 1, 'bowler'), 'Henry');
    ok('picking a bowler gives them a line', await until(async () => (await p.inputValue(K('bowling', 1, 1, 'name'))) === 'Henry'));
    await type(K('batting', 1, 2, 'name'), 'Smith'); await type(K('batting', 1, 2, 'runs'), '20');
    ok('how out is written up', (await p.textContent('.line')) === 'c Latham b Henry', await p.textContent('.line'));
    ok('strike rate', /80\.0/.test(await p.textContent('section.bat .row')));
    await type(K('innings', 1, 0, 'byes'), '4'); await type(K('innings', 1, 0, 'no_balls'), '2');
    await type(K('innings', 1, 0, 'runs'), '91'); await type(K('innings', 1, 0, 'wickets'), '1'); await type(K('innings', 1, 0, 'balls'), '24.3');
    ok('wrong total is flagged', /make 90/.test(await p.textContent('.sum.total')) && await p.locator('.sum.total.wrong').count() === 1);
    await p.fill(K('innings', 1, 0, 'runs'), '90'); ok('right total adds up', /Adds up/.test(await p.textContent('.sum.total')));
    await type(K('bowling', 1, 1, 'balls'), '24.3'); await type(K('bowling', 1, 1, 'maidens'), '3'); await type(K('bowling', 1, 1, 'runs'), '80'); await type(K('bowling', 1, 1, 'wickets'), '1');
    ok('bowlers checked without byes', /make 80, should be 86/.test(await p.textContent('section.bowl')));
    await p.fill(K('bowling', 1, 1, 'runs'), '86'); ok('bowlers add up', /Adds up/.test(await p.textContent('section.bowl')));
    await p.fill(K('batting', 1, 1, 'fours'), '17'); ok('too many boundaries flagged', /4s and 6s make 74/.test(await p.textContent('section.bat'))); await p.fill(K('batting', 1, 1, 'fours'), '7');
    ok('all saved', await saved(p), await saveTxt(p));
    const b = s.get('cricket_batting', { inn: 1, pos: 1 }), w = s.get('cricket_bowling', { inn: 1, pos: 1 }), i = s.get('cricket_innings', { inn: 1 });
    ok('batter row is right', b.name === 'Head' && b.runs === 64 && b.how === 'c' && b.bowler === 'Henry' && b.fielder === 'Latham' && b.fours === 7, b);
    ok('overs stored as balls', w.balls === 147 && i.balls === 147 && i.runs === 90 && i.byes === 4, i);
    ok('score line', /Australia 1\/90 after 24.3 overs/.test(await p.textContent('.state')), await p.textContent('.state'));
    await p.click(K('bowling', 1, 1, 'name')); await p.fill(K('bowling', 1, 1, 'name'), 'O’Rourke'); await p.keyboard.press('Tab');
    ok('renaming a bowler renames the wicket', await until(() => s.get('cricket_batting', { inn: 1, pos: 1 }).bowler === 'O’Rourke'));
    await p.click('[data-act=addbat]'); ok('next batter opens ready to type', await p.evaluate(() => document.activeElement.dataset.col + document.activeElement.dataset.key.slice(-2)) === 'name|3');
    await p.keyboard.type('Green'); await p.keyboard.press('Tab');
    await p.fill(K('batting', 1, 3, 'balls'), '12x'); await p.waitForTimeout(1500);
    ok('an unreadable box is kept, marked and not sent', await p.inputValue(K('batting', 1, 3, 'balls')) === '12x' && s.get('cricket_batting', { inn: 1, pos: 3 }).balls === null && /to fix/.test(await saveTxt(p)), await saveTxt(p));
    await p.fill(K('batting', 1, 3, 'balls'), ''); ok('fixed', await saved(p));
  }
  { // typing while a slow save is on its way
    s.delay = 500; await p.click(K('batting', 1, 2, 'runs')); await p.keyboard.press('Control+A');
    for (const c of '123') { await p.keyboard.type(c); await p.waitForTimeout(1100); }
    ok('typing through slow saves keeps every digit', await p.inputValue(K('batting', 1, 2, 'runs')) === '123'); s.delay = 0;
    ok('and the last value is what is saved', await saved(p) && s.get('cricket_batting', { inn: 1, pos: 2 }).runs === 123, s.get('cricket_batting', { inn: 1, pos: 2 }).runs);
    await p.fill(K('batting', 1, 2, 'runs'), '20'); await saved(p);
  }
  { // no connection
    s.mode = 'offline'; await p.fill(K('batting', 1, 2, 'runs'), '45'); await p.fill(K('batting', 1, 2, 'balls'), '70');
    ok('offline: says so', await until(async () => /No connection\. 2 changes waiting, kept on this device/.test(await saveTxt(p))), await saveTxt(p));
    await p.reload(); await p.waitForSelector('section.bat');
    ok('offline: typing survives closing the page', await p.inputValue(K('batting', 1, 2, 'runs')) === '45' && await p.inputValue(K('batting', 1, 1, 'name')) === 'Head');
    ok('offline: nothing reached the database', s.get('cricket_batting', { inn: 1, pos: 2 }).runs === 20);
    s.mode = 'ok'; await p.evaluate(() => window.dispatchEvent(new Event('online')));
    ok('back online: it sends itself', await saved(p) && s.get('cricket_batting', { inn: 1, pos: 2 }).runs === 45);
    s.mode = 'lostreply'; await p.fill(K('batting', 1, 2, 'runs'), '46'); await until(() => s.get('cricket_batting', { inn: 1, pos: 2 }).runs === 46); await p.fill(K('batting', 1, 2, 'runs'), '50'); await p.waitForTimeout(300);
    s.mode = 'ok'; await p.evaluate(() => window.dispatchEvent(new Event('online')));
    ok('a lost reply is not mistaken for another device', await saved(p) && s.get('cricket_batting', { inn: 1, pos: 2 }).runs === 50 && !/other device/.test(await p.textContent('#view')), await saveTxt(p));
  }
  { // sign-in runs out during play
    s.mode = 'expired'; await p.fill(K('batting', 1, 2, 'runs'), '51');
    ok('expired sign-in: asks, keeps the page', await until(async () => /Signed out\. 1 change waiting/.test(await saveTxt(p))) && await p.isVisible('section.bat'), await saveTxt(p));
    await p.fill(K('batting', 1, 2, 'runs'), '52'); await p.click('[data-act=signin]'); ok('sign-in offers the way back', await p.isVisible('#scLater'));
    s.mode = 'ok'; await p.click('#scAlt'); await p.fill('#scPwEmail', 'u1@example.com'); await p.fill('#scPw', 'x'); await p.click('#scPwGo');
    ok('after signing in, the typing is sent', await until(() => s.get('cricket_batting', { inn: 1, pos: 2 }).runs === 52) && await saved(p));
  }
  { // two devices
    const p2 = await device(browser, s, { width: 390, now: '2026-12-26T02:00:00Z' }); await openTests(p2); await saved(p2);
    ok('second device shows the same card', await p2.inputValue(K('batting', 1, 2, 'runs')) === '52');
    await p2.fill(K('batting', 1, 2, 'balls'), '99'); await saved(p2); await p.fill(K('batting', 1, 2, 'runs'), '55'); await saved(p);
    const r = s.get('cricket_batting', { inn: 1, pos: 2 }); ok('different boxes on one line: both kept', r.balls === 99 && r.runs === 55, r);
    await p2.fill(K('batting', 1, 2, 'runs'), '60');
    ok('same box on both: asks instead of overwriting', await until(async () => /60 here, 55 on your other device/.test(await p2.textContent('#view'))) && s.get('cricket_batting', { inn: 1, pos: 2 }).runs === 55);
    await p2.click('[data-act=mine]'); ok('keep mine', await until(() => s.get('cricket_batting', { inn: 1, pos: 2 }).runs === 60));
    await p.fill(K('batting', 1, 2, 'runs'), '61'); await until(async () => /other device/.test(await p.textContent('#view'))); await p.click('[data-act=theirs]');
    ok('use theirs', await saved(p) && await p.inputValue(K('batting', 1, 2, 'runs')) === '60'); ok('phone: no page errors', !p2.errs.length, p2.errs); await p2.context().close();
    const p3 = await device(browser, s, { uid: 'u2' }); await openTests(p3); ok('another account sees none of it', await p3.inputValue(K('batting', 1, 1, 'name')) === ''); await p3.context().close();
  }
  { // the rest of a match, worked out
    const put = (t, inn, pos, o) => s.handle('POST', 'cricket_' + t, new URLSearchParams(), [{ match_id: 'test-1528713', inn, ...(pos ? { pos } : {}), ...o }], 'merge-duplicates', 'u1');
    put('innings', 1, 0, { runs: 300, wickets: 10 }); put('innings', 2, 0, { runs: 200, wickets: 10 }); const st = async () => { await p.click('nav [data-act=refresh]'); await p.waitForTimeout(250); return p.textContent('.state'); };
    ok('second innings: trail', /New Zealand trail by 100/.test(await st()), await st());
    put('innings', 3, 0, { runs: 150, wickets: 4, declared: true }); ok('third innings: Australia lead', /Australia lead by 250/.test(await st()), await st());
    put('innings', 3, 0, { team: 'NZ', runs: 90, wickets: 10, declared: false }); ok('followed on and lost by an innings', /Australia win by an innings and 10 runs/.test(await st()), await st());
    put('innings', 3, 0, { team: null, runs: 150, wickets: 4, declared: true }); put('innings', 4, 0, { runs: 180, wickets: 6 }); ok('chase', /New Zealand need 71 more runs, 4 wickets left/.test(await st()), await st());
    put('innings', 4, 0, { runs: 251, wickets: 6 }); ok('chased down', /New Zealand win by 4 wickets/.test(await st()), await st());
    put('innings', 4, 0, { runs: 250, wickets: 10 }); ok('tie', /Scores level/.test(await st()), await st());
    put('innings', 4, 0, { runs: 200, wickets: 10 }); ok('won by runs', /Australia win by 50 runs/.test(await st()), await st());
    if (!(await p.isVisible('[data-col=winner]'))) await p.click('[data-act=fold]');
    await p.selectOption('[data-col=winner]', 'AUS'); ok('result saved, margin worked out', await saved(p) && /Australia won by 50 runs/.test(await p.textContent('.state')));
    await p.selectOption('[data-col=winner]', ''); for (const i of [2, 3, 4]) put('innings', i, 0, { runs: null, wickets: null, declared: false }); put('innings', 1, 0, { runs: 130, wickets: 1 }); await saved(p); await st();
  }
  { // Insights
    await p.click('.tabs a[href="#insights"]'); ok('Insights opens on the history', await until(async () => /While you’re watching/.test(await p.textContent('#insights')), 30000), (await p.textContent('#view')).slice(0, 200));
    ok('opens on Australia', /^Australia$/.test(await p.textContent('#insights h2'))); await p.click('#insights >> text=Players'); ok('players open on the first Australian by name, with no captain listed', /Boland/.test(await p.textContent('#insights h2')), await p.textContent('#insights h2'));
    const n = await p.locator('#insights section').count(); await p.click('#insights >> text=Teams'); ok('scores are wickets first', await p.locator('#insights button[title] b').evaluateAll(l => { const t = l.map(b => b.textContent).join(' '), s = t.match(/\d+\/\d+/g) || []; return s.length > 0 && s.every(x => +x.split('/')[0] < 10); }));
    ok('teams view', /Can they win from here/.test(await p.textContent('#insights')) && n > 8, n);
    await p.locator('#insights select').first().selectOption({ label: 'New Zealand' }); ok('pick a team', /New Zealand/.test(await p.textContent('#insights h2')));
    const tap = p.locator('#insights section[aria-label="Test by Test"] button[title]').first(); await tap.click(); await p.fill('#insights textarea', 'Couch, all five days'); await p.click('#insights >> text=Save'); await p.check('#insights input[type=checkbox]');
    ok('a note and I was there are saved', await until(() => s.t.notes[0] && s.t.notes[0].body === 'Couch, all five days' && s.t.notes[0].was_there === true), s.t.notes);
    await p.click('.tabs a[href="#tests"]'); await p.locator('[data-act=now]', { hasText: 'Smith' }).click();
    ok('Right now jumps to the batter', await until(async () => /Smith/.test(await p.textContent('#insights h2'))), await p.textContent('#insights h2'));
    ok('with the score from the scorebook', await p.inputValue('#insights input[inputmode=numeric]') === '60', await p.inputValue('#insights input[inputmode=numeric]'));
    ok('no page errors', !p.errs.length, p.errs);
  }
  await p.context().close();
}
/* The owner's notes from the Boxing Day Test: moving lines, best per innings, who's in now, setting a target, the yearly chart. */
async function testNotes(browser) {
  const s = new Store(), M1 = 'test-1528713', put = (t, rows) => s.handle('POST', t, new URLSearchParams(), rows.map(r => ({ match_id: M1, ...r })), 'merge-duplicates', 'u1');
  put('cricket_innings', [{ inn: 1, team: 'AUS', runs: 318, wickets: 10 }, { inn: 2, team: 'NZ', runs: 290, wickets: 10 }, { inn: 3, team: 'AUS', runs: 259, wickets: 4 }]);
  put('cricket_batting', [['Head', 104], ['Smith', 64], ['Green', 12]].map(([name, runs], i) => ({ inn: 1, pos: i + 1, name, runs, how: 'b', bowler: 'Henry' })).concat([{ inn: 2, pos: 1, name: 'Latham', runs: 88, how: 'lbw', bowler: 'Boland' }, { inn: 3, pos: 1, name: 'Head', runs: 40, how: 'b', bowler: 'Henry' }, { inn: 3, pos: 2, name: 'Green', runs: 71, balls: 90, how: 'no' }, { inn: 3, pos: 3, name: 'Carey', runs: 20, how: 'no' }]));
  put('cricket_bowling', [{ inn: 1, pos: 1, name: 'Henry', balls: 120, runs: 67, wickets: 4 }, { inn: 1, pos: 2, name: 'O’Rourke', runs: 80, wickets: 1 }, { inn: 2, pos: 1, name: 'Boland', runs: 45, wickets: 5 }, { inn: 3, pos: 1, name: 'Henry', runs: 50, wickets: 2 }]);
  const p = await device(browser, s, { now: '2026-12-30T00:30:00Z' }); await openTests(p); await until(async () => /318/.test(await p.textContent('.comphead'))); const v = () => p.textContent('#view');
  const best = await p.locator('.bests section').allTextContents(); ok('TN: best with bat and ball in each innings', best.length === 3 && /Australia.*1st innings.*Head 104.*Henry 4\/67/.test(best[0]) && /New Zealand.*1st innings.*Latham 88.*Boland 5\/45/.test(best[1]) && /Australia.*2nd innings.*Green 71\*.*Henry 2\/50/.test(best[2]), best);
  ok('TN: Right now is in the match centre', /Right now.*Green 71\*.*Carey 20\*.*Henry 2\/50/.test(await p.textContent('.comphead .rn-now')), await p.textContent('.comphead'));
  await p.click('[data-act=inn][data-n="1"]'); ok('TN: and stays on the innings being played', /Green 71/.test(await p.textContent('.rn-now')));
  await p.setViewportSize({ width: 1280, height: 600 }); await p.evaluate(() => scrollTo(0, 700)); ok('TN: the score stays in view', await p.evaluate(() => { const b = document.querySelector('.matchbar').getBoundingClientRect(); return b.top >= -1 && b.top < 5; }) && /lead by 287/.test(await p.textContent('.matchbar'))); await p.setViewportSize({ width: 1280, height: 900 }); await p.evaluate(() => scrollTo(0, 0));
  // drag the third batter to the top
  const names = async (inn, t = 'batting') => { const o = []; for (let i = 1; i <= 3; i++) o.push(await p.locator(K(t, inn, i, 'name')).count() ? await p.inputValue(K(t, inn, i, 'name')) : ''); return o.join(); };
  const pull = async (q, from, to, after) => { const a = await q.locator(from).boundingBox(), b = await q.locator(to).boundingBox(); await q.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await q.mouse.down(); await q.mouse.move(a.x + 8, (a.y + b.y) / 2, { steps: 4 }); await q.mouse.move(b.x + 8, b.y + b.height / 2 + (b.y > a.y ? 8 : -8), { steps: 4 }); if (after) await after(); await q.mouse.up(); };
  const g = (inn, i, t = 'batting') => `[data-k="cricket_${t}|${M1}|${inn}|${i}"] [data-grip]`; await p.locator('section.bat').scrollIntoViewIfNeeded(); await p.evaluate(() => scrollBy(0, 200));
  await pull(p, g(1, 3), g(1, 1), async () => { await p.evaluate(() => paint()); ok('TN: a save finishing mid-drag doesn’t drop the line', await p.locator('.lift').count() === 1); });
  ok('TN: dragging moves the line', await names(1) === 'Green,Head,Smith', await names(1)); ok('TN: everything on it moves and saves', await until(() => { const r = i => s.get('cricket_batting', { inn: 1, pos: i }); return r(1).name === 'Green' && r(1).runs === 12 && r(1).bowler === 'Henry' && r(2).name === 'Head' && r(2).runs === 104 && r(3).name === 'Smith' && r(3).runs === 64; }) && await saved(p), s.t.cricket_batting.filter(r => r.inn === 1));
  ok('TN: nothing doubled or lost', s.t.cricket_batting.filter(r => r.inn === 1 && r.name).length === 3); await pull(p, g(1, 1, 'bowling'), g(1, 2, 'bowling')); ok('TN: bowlers move too, overs and all', await until(() => { const r = s.get('cricket_bowling', { inn: 1, pos: 2 }); return r.name === 'Henry' && r.balls === 120 && r.wickets === 4; }));
  await p.locator(g(1, 1)).focus(); await p.keyboard.press('ArrowDown'); ok('TN: arrow keys move it, and stay with it', await names(1) === 'Head,Green,Smith' && await p.evaluate(() => document.activeElement.closest('[data-k]').dataset.k.endsWith('|2')), await names(1));
  s.mode = 'offline'; await p.keyboard.press('ArrowDown'); await p.reload(); await p.waitForSelector('section.bat'); await p.click('[data-act=inn][data-n="1"]'); ok('TN: a move with no signal is kept', await names(1) === 'Head,Smith,Green', await names(1)); s.mode = 'ok'; await p.evaluate(() => window.dispatchEvent(new Event('online'))); ok('TN: and sent later', await saved(p) && s.get('cricket_batting', { inn: 1, pos: 3 }).name === 'Green');
  ok('TN: the dots are not in the Tab order', await p.locator('[data-grip]:not([tabindex="-1"])').count() === 0);
  // a bowler chosen in the batting card
  await p.click('[data-act=inn][data-n="3"]'); await p.click('[data-act=addbat]'); await p.keyboard.type('Webster'); await p.selectOption(K('batting', 3, 4, 'how'), 'b'); await p.selectOption(K('batting', 3, 4, 'bowler'), 'Latham'); ok('TN: a wicket puts the bowler in the bowling card', await names(3, 'bowling') === 'Henry,Latham,' , await names(3, 'bowling'));
  await p.selectOption(K('batting', 3, 4, 'bowler'), 'O’Rourke'); ok('TN: a slip of the list doesn’t leave a stray bowler', /^Henry,O’Rourke,$/.test(await names(3, 'bowling')), await names(3, 'bowling')); await saved(p);
  // setting a target
  await p.click('.tabs a[href="#insights"]'); await until(async () => /Setting a target/.test(await p.textContent('#insights')), 30000); const T = await p.textContent('section[aria-label="Setting a target"]');
  ok('TN: the lead and the clock are filled in', await p.inputValue('[aria-label="Lead"]') === '287' && await p.inputValue('[aria-label="Overs left"]') === '75' && /New Zealand would need 288, at 3\.8 an over/.test(T) && /from your scorebook/.test(T), [await p.inputValue('[aria-label="Lead"]'), await p.inputValue('[aria-label="Overs left"]'), T.slice(0, 300)]);
  const hist = JSON.parse(fs.readFileSync(path.join(DIR, 'tests-history.json'), 'utf8')), ch = hist.m.filter(m => m[10][3]).map(m => { const I = m[10], c = I[3][0]; return { y: +m[1].slice(0, 4), t: I.slice(0, 3).reduce((n, i) => n + (i[0] === c ? -i[1] : i[1]), 1), w: m[5] === m[2 + c] }; }).filter(x => x.t > 0), band = ch.filter(x => x.y >= 2000 && x.t >= 250 && x.t <= 299), all = ch.filter(x => x.t >= 288);
  ok('TN: counts match the records', T.includes(`250–299${band.filter(x => x.w).length} of ${band.length}`) && T.includes(`From ${all.length.toLocaleString('en-AU')} tries`), T); await p.click('[aria-label="Lead more"]'); ok('TN: change the lead', /would need 298/.test(await p.textContent('section[aria-label="Setting a target"]')));
  await p.evaluate(m => { state.caps[m] = { AUS: 'Mitchell Starc' }; }, M1); await p.click('#insights >> text=Players'); ok('TN: players open on the captain', /Starc/.test(await p.textContent('#insights h2')), await p.textContent('#insights h2')); await p.click('#insights >> text=Teams');
  // the yearly chart
  ok('TN: 1977 reads 5 won, 3 drawn, 5 lost', await p.locator('section[aria-label="Every year"] button[aria-label="1977: 5 won, 3 drawn, 5 lost"]').count() === 1);
  ok('TN: columns sit under their years', await p.evaluate(() => { const S = document.querySelector('section[aria-label="Every year"]'), svg = S.querySelector('svg'), b = S.querySelector('button[aria-label^="1977"]').getBoundingClientRect(), r = svg.getBoundingClientRect(), i = [...S.querySelectorAll('button')].indexOf(S.querySelector('button[aria-label^="1977"]')); const n = S.querySelectorAll('button').length, x = 1000 / n * (i + .5); return svg.viewBox.baseVal.width === 1000 && Math.abs(r.left + x / 1000 * r.width - (b.left + b.width / 2)) < 1.5; }));
  ok('TN: no page errors', !p.errs.length, p.errs);
  ok('TN: same surname, an initial each', JSON.stringify(await p.evaluate(() => [shortNames([{ displayName: 'Ben Manenti', lastName: 'Manenti' }, { displayName: 'Harry Manenti', lastName: 'Manenti' }, { displayName: 'Adam Zampa', lastName: 'Zampa' }]), shortNames([{ displayName: 'Jamie Overton', lastName: 'Overton' }, { displayName: 'Jack Overton', lastName: 'Overton' }])])) === JSON.stringify([['B Manenti', 'H Manenti', 'Zampa'], ['Jamie Overton', 'Jack Overton']])); await p.context().close();
  // Big Bash, on a phone
  const pl = (side, pos, o) => s.handle('POST', 't20_players', new URLSearchParams(), [{ match_id: 'BBL16-12', side, pos, ...o }], 'merge-duplicates', 'u1'); [['Smith', 61], ['Philippe', 0], ['Silk', 14]].forEach(([name, runs], i) => pl('home', i + 1, { name, runs, balls: 20, is_out: i === 1 })); pl('away', 21, { name: 'Bartlett', wickets: 3, conceded: 28 }); pl('away', 22, { name: 'Kuhnemann', wickets: 1, conceded: 35 });
  const q = await device(browser, s, { width: 390, now: '2026-12-26T09:00:00Z' }); await q.goto(BASE + '#bigbash'); await until(() => q.locator('[data-game="BBL16-12"]').count()); await q.click('[data-game="BBL16-12"] .toggle'); await q.waitForSelector('.pls'); const h = (side, n) => `[data-k="t20_players|BBL16-12|${side}|${n}"] [data-grip]`;
  ok('TN: Big Bash label for a cut chase', /Overs for the chase, if cut/.test(await q.textContent('[data-game="BBL16-12"]'))); await q.locator(h('home', 2)).scrollIntoViewIfNeeded(); await pull(q, h('home', 1), h('home', 3)); ok('TN: Big Bash batters move, outs and all', await until(() => { const r = i => s.get('t20_players', { side: 'home', pos: i }); return r(1).name === 'Philippe' && r(1).is_out === true && r(1).runs === 0 && r(3).name === 'Smith' && r(3).runs === 61 && !r(3).is_out; }), s.t.t20_players);
  await q.locator(h('away', 22)).scrollIntoViewIfNeeded(); await pull(q, h('away', 22), h('away', 21)); ok('TN: Big Bash bowlers move', await until(() => { const r = s.get('t20_players', { side: 'away', pos: 21 }); return r.name === 'Kuhnemann' && r.conceded === 35; }));
  await q.fill('[data-game="BBL16-12"] [data-col="target"]', '150'); ok('TN: a DLS target asks for the overs', await until(async () => /DLS target, but no overs for the chase/.test(await q.textContent('[data-game="BBL16-12"]')))); ok('TN: phone: no page errors', !q.errs.length, q.errs); await q.context().close();
}
async function bigBash(browser) {
  const s = new Store(), p = await device(browser, s, { now: '2026-12-23T09:00:00Z', width: 390 }); await p.goto(BASE + '#bigbash'); await until(() => s.t.t20_matches.length === 44);
  ok('BBL: 44 games added once', s.t.t20_matches.length === 44, s.t.t20_matches.length); await until(() => p.locator('[data-game="BBL16-10"]').count());
  const M = (id, col) => `[data-key="t20_matches|${id}"][data-col="${col}"]`, row = id => s.t.t20_matches.find(m => m.id === id), text = id => p.textContent(`[data-game="${id}"]`);
  ok('BBL: tonight is first', await p.locator('.bb').first().getAttribute('data-game') === 'BBL16-10'); ok('BBL: tonight at 7:15pm', /Wed 23 Dec 26, 7:15pm/.test(await text('BBL16-10')), await text('BBL16-10'));
  const want = { '01': 'Scorchers won by 4 wickets', '02': 'Sixers won by 56 runs', '03': 'Strikers won by 18 runs', '04': 'Heat won by 5 wickets', '05': 'Stars won by 5 wickets', '06': 'Thunder won by 5 runs (DLS)', '07': 'Scorchers won by 6 wickets', '08': 'Heat won by 5 wickets', '09': 'Renegades won by 25 runs' };
  for (const [n, w] of Object.entries(want)) ok(`BBL: game ${n}: ${w}`, await until(async () => (await text('BBL16-' + n)).includes(w)), await text('BBL16-' + n));
  ok('BBL: filled-in scores have the green outline', await p.locator('[data-game="BBL16-09"] .f.fill').count() === 6 && await p.locator('[data-game="BBL16-10"] .f.fill').count() === 0);
  const lad = async () => { await p.goto(BASE + '#bigbash-ladder'); await p.waitForSelector('.lad'); const r = await p.locator('.lad:not(.lh)').evaluateAll(l => l.map(x => [...x.children].map(c => c.textContent).slice(1).join(' '))); await p.goto(BASE + '#bigbash'); await p.waitForSelector('.bb'); return r; };
  const L = await lad(); ok('BBL: ladder with run rate', JSON.stringify(L) === JSON.stringify(['Scorchers 2 2 0 0 4 +2.04', 'Heat 3 2 1 0 4 −0.52', 'Sixers 3 1 2 0 2 +0.46', 'Strikers 2 1 1 0 2 +0.25', 'Renegades 2 1 1 0 2 −0.01', 'Stars 2 1 1 0 2 −0.26', 'Thunder 2 1 1 0 2 −0.35', 'Hurricanes 2 0 2 0 0 −1.50']), L);
  // tonight, typed as it happens
  await p.fill(M('BBL16-10', 'home_wkts'), '5'); await p.fill(M('BBL16-10', 'home_runs'), '180'); await p.fill(M('BBL16-10', 'away_wkts'), '8'); await p.fill(M('BBL16-10', 'away_runs'), '171');
  ok('BBL: asks who batted first', /Who batted first/.test(await text('BBL16-10'))); await p.click('[data-game="BBL16-10"] [data-act=bf][data-v=home]');
  ok('BBL: not finished until the overs are in', /Thunder need 10/.test(await text('BBL16-10')) && !/won/.test(await text('BBL16-10')), await text('BBL16-10'));
  await p.fill(M('BBL16-10', 'home_balls'), '20'); await p.fill(M('BBL16-10', 'away_balls'), '20'); ok('BBL: result', /Strikers won by 9 runs/.test(await text('BBL16-10')));
  ok('BBL: saved', await saved(p) && row('BBL16-10').home_runs === 180 && row('BBL16-10').away_balls === 120 && row('BBL16-10').bat_first === 'home', row('BBL16-10')); ok('BBL: ladder moves', /Strikers 3 2 1 0 4/.test((await lad()).join('|')));
  // rain
  await p.click('[data-game="BBL16-10"] [data-act=fold]'); await p.fill(M('BBL16-10', 'max_balls'), '15'); await p.fill(M('BBL16-10', 'target'), '160'); await p.fill(M('BBL16-10', 'away_balls'), '14'); ok('BBL: DLS chase', /Thunder won by 2 wickets \(DLS\)/.test(await text('BBL16-10')), await text('BBL16-10'));
  await p.selectOption(M('BBL16-10', 'result'), 'nr'); ok('BBL: no result', /No result/.test(await text('BBL16-10')) && await saved(p) && row('BBL16-10').result === 'nr'); ok('BBL: no result gives a point each', /Strikers 3 1 1 1 3/.test((await lad()).join('|')));
  if (!(await p.locator(M('BBL16-10', 'target')).count())) await p.click('[data-game="BBL16-10"] [data-act=fold]');
  await p.selectOption(M('BBL16-10', 'result'), ''); await p.fill(M('BBL16-10', 'target'), ''); await p.fill(M('BBL16-10', 'max_balls'), ''); await p.fill(M('BBL16-10', 'away_runs'), '180'); await p.fill(M('BBL16-10', 'away_balls'), '20'); ok('BBL: tie asks for the Super Over', /Super Over/.test(await text('BBL16-10')));
  await p.selectOption(M('BBL16-10', 'result'), 'away'); ok('BBL: Super Over winner', /Thunder won the Super Over/.test(await text('BBL16-10')));
  // players
  const P = (side, n, col) => `[data-key="t20_players|BBL16-10|${side}|${n}"][data-col="${col}"]`;
  await p.fill(P('home', 1, 'name'), 'Carey'); await p.fill(P('home', 1, 'runs'), '70'); await p.fill(P('home', 1, 'fours'), '8'); await p.fill(P('home', 1, 'sixes'), '7'); ok('BBL: 4s and 6s checked', /make 74, more than 70/.test(await text('BBL16-10'))); await p.fill(P('home', 1, 'sixes'), '2');
  const sr = () => p.locator('[data-game="BBL16-10"] .pl.on .pr:not(.ph) .sr1').first().textContent();
  ok('BBL: strike rate blank without balls', await sr() === ''); await p.fill(P('home', 1, 'balls'), '0'); ok('BBL: and with 0 balls', await sr() === ''); await p.fill(P('home', 1, 'balls'), '49'); ok('BBL: strike rate as you type', await sr() === '142.9', await sr());
  const G = '[data-game="BBL16-10"]', on = G + ' .pl.on ', act = (a, side, n) => `${G} [data-act=${a}][data-key="t20_players|BBL16-10|${side}|${n}"]`, prow = (side, n) => s.get('t20_players', { match_id: 'BBL16-10', side, pos: n }) || {};
  ok('BBL: 11 batters each side', await p.locator(G + ' .pl.on [data-act=plstate]').count() === 11);
  ok('BBL: not out has an asterisk', await p.locator(on + '.mk b').count() === 1); await p.click(act('plstate', 'home', 1)); ok('BBL: ticking out removes it', await p.locator(on + '.mk b').count() === 0 && await until(() => prow('home', 1).is_out === true));
  const duck = async (r, bl) => { await p.fill(P('home', 2, 'runs'), r); await p.fill(P('home', 2, 'balls'), bl); return (await p.locator(on + '.dk').count()) ? p.locator(on + '.dk').getAttribute('aria-label') : ''; };
  await p.fill(P('home', 2, 'name'), 'Short'); ok('BBL: 0 not out is no duck', await duck('0', '3') === ''); await p.click(act('plstate', 'home', 2));
  ok('BBL: duck', await duck('0', '3') === 'Duck'); ok('BBL: golden duck', await duck('0', '1') === 'Golden duck'); ok('BBL: diamond duck', await duck('0', '0') === 'Diamond duck'); ok('BBL: no balls yet, no duck', await duck('0', '') === ''); ok('BBL: runs, no duck', await duck('4', '1') === '');
  await duck('0', '2'); ok('BBL: a duck is stored as 0', await until(() => prow('home', 2).runs === 0 && prow('home', 2).balls === 2) && await p.inputValue(P('home', 2, 'runs')) === '0');
  const ink = () => p.locator(P('home', 2, 'runs')).evaluate(e => getComputedStyle(e).color), CLEAR = 'rgba(0, 0, 0, 0)';
  await p.locator(P('home', 2, 'name')).focus(); ok('BBL: the duck covers the 0', await ink() === CLEAR && await p.isVisible(on + '.dk')); await p.click(on + '.dk', { force: true });
  ok('BBL: tapping the duck shows the 0 to edit', await ink() !== CLEAR && !(await p.isVisible(on + '.dk')) && await p.evaluate(() => document.activeElement.dataset.col) === 'runs');
  await p.fill(P('home', 3, 'name'), 'Green'); await p.fill(P('home', 3, 'runs'), '9'); const st3 = act('plstate', 'home', 3), is3 = (o, d) => until(() => prow('home', 3).is_out === o && prow('home', 3).did_not_bat === d), lab = () => p.textContent(st3);
  ok('BBL: not out to start', await lab() === 'not out'); await p.click(st3); ok('BBL: first tap is out', await lab() === 'Out' && await is3(true, false)); await p.click(st3); ok('BBL: second tap is did not bat', await lab() === 'DNB' && await is3(false, true));
  ok('BBL: did not bat keeps typed numbers', await p.inputValue(P('home', 3, 'runs')) === '9' && prow('home', 3).runs === 9); await p.click(st3); ok('BBL: third tap is not out again', await lab() === 'not out' && await is3(false, false) && prow('home', 3).runs === 9);
  for (let n = 0; n < 5; n++) await p.click(st3); ok('BBL: quick taps end on the last one', await lab() === 'DNB' && await is3(false, true)); await p.click(st3);
  ok('BBL: the box shows the total', /5\/180/.test(await p.textContent(on + '.thd')), await p.textContent(on + '.thd'));
  await p.fill(P('home', 3, 'runs'), '12'); await until(() => prow('home', 3).runs === 12); await p.click(on + '[data-act=plrest]'); ok('BBL: rest did not bat', await p.locator(on + '.dnb').count() === 8 && await saved(p) && prow('home', 11).did_not_bat === true && !prow('home', 3).did_not_bat, await p.locator(on + '.dnb').count());
  s.handle('POST', 't20_players', new URLSearchParams(), [{ match_id: 'BBL16-10', side: 'home', pos: 3, did_not_bat: true }], 'merge-duplicates', 'u1'); await p.reload(); await p.waitForSelector('.bb'); await saved(p); await p.click(G + ' [data-act=fold]'); await until(() => p.locator(on + '.dnb').count().then(n => n === 9)); await p.click(act('plstate', 'home', 3)); ok('BBL: turning it off brings the numbers back', await p.inputValue(P('home', 3, 'runs')) === '12');
  // bowling: the other team's bowlers, under this innings
  ok('BBL: one empty bowling line to start', await p.locator(on + '[aria-label^="Thunder bowler"]').count() === 1); await p.click(P('away', 21, 'name')); await p.keyboard.type('Sams');
  ok('BBL: the next line appears, typing carries on', await p.locator(on + '[aria-label^="Thunder bowler"]').count() === 2 && await p.inputValue(P('away', 21, 'name')) === 'Sams'); await p.fill(P('away', 21, 'wickets'), '2'); await p.fill(P('away', 21, 'conceded'), '31');
  ok('BBL: bowling saved on its own line', await saved(p) && prow('away', 21).wickets === 2 && prow('away', 21).conceded === 31, prow('away', 21));
  await p.fill(P('away', 21, 'wickets'), '7'); await p.click(G + ' [data-act=fold]'); ok('BBL: warnings show with Details shut', /Thunder bowlers have 7 wickets, only 5 fell/.test(await text('BBL16-10')), await text('BBL16-10')); await p.click(G + ' [data-act=fold]'); await p.fill(P('away', 21, 'wickets'), '2');
  ok('BBL: one team at a time on a phone', !(await p.isVisible(P('away', 1, 'name')))); await p.click(G + ' [data-act=plside][data-v=away]'); ok('BBL: other innings', await p.isVisible(P('away', 1, 'name')) && !(await p.isVisible(P('home', 1, 'name')))); await saved(p);
  // offline, and changing a filled-in score
  s.mode = 'offline'; await p.fill(M('BBL16-09', 'home_runs'), '204'); await p.waitForTimeout(1100); await p.reload(); await p.waitForSelector('.bb'); ok('BBL: typing survives no signal and a closed page', await p.inputValue(M('BBL16-09', 'home_runs')) === '204');
  s.mode = 'ok'; await p.evaluate(() => window.dispatchEvent(new Event('online'))); ok('BBL: sent when back, no longer green', await saved(p) && row('BBL16-09').home_runs === 204 && row('BBL16-09').filled === false && await p.locator('[data-game="BBL16-09"] .f.fill').count() === 0, row('BBL16-09'));
  await p.reload(); await p.waitForSelector('.bb'); await saved(p); ok('BBL: reopening never overwrites a typed score', row('BBL16-09').home_runs === 204 && s.t.t20_matches.length === 44);
  await p.goto(BASE + '#tests'); await p.waitForSelector('section.bat'); ok('BBL games stay out of the Test scorebook', await p.locator('#matchSel option').count() === 2 && !s.t.cricket_batting.length);
  await p.click('#menuBtn'); await p.click('nav [data-act=refresh]'); await p.waitForTimeout(400); await p.goto(BASE + '#bigbash'); ok('BBL: still there after a refresh from the Tests page', await p.inputValue(M('BBL16-10', 'home_runs')) === '180'); ok('BBL: no page errors', !p.errs.length, p.errs); await p.context().close();
  // script 02 not run yet: the Test scorebook carries on
  const s3 = new Store(); s3.no02 = true; const q = await device(browser, s3); await q.goto(BASE + '#bigbash'); ok('BBL: says to run script 02', await until(async () => /02-big-bash\.sql/.test(await q.textContent('#view')))); ok('BBL: boxes locked until then', await q.locator('.bb .f').first().isDisabled());
  await openTests(q); await q.fill(K('batting', 1, 1, 'name'), 'Head'); ok('and the Test scorebook still saves', await until(() => (s3.get('cricket_batting', { pos: 1 }) || {}).name === 'Head') && await saved(q)); await q.context().close();
}
/* Last night's typing, in the first layout: batting and bowling on one line. */
async function wrapUps(browser) {
  const s = new Store(); s.wraps = true; const p = await device(browser, s, { now: '2026-12-22T02:00:00Z' }), v = () => p.textContent('#view'); await p.goto(BASE + '#bigbash');
  ok('WU: Matches says it is ready', await until(async () => /Wrap-up 1 is ready/.test(await v()))); await p.click('.bwready');
  ok('WU: asks for your player first', await until(async () => /who was your player/.test(await v())) && !/The story/.test(await v()) && await p.locator('.bwres>div').count() === 8);
  ok('WU: only the eight games are fetched', new Set(s.calls.filter(c => /^bb/.test(c))).size === 8 && !s.calls.includes('bb1545506'), s.calls);
  const n = await p.locator('.bwpick .chip').allTextContents(); ok('WU: names in surname order, so the top four aren’t given away', n.length === 9 && JSON.stringify(n.slice(0, 8).map(x => x.split(' ').pop())) === JSON.stringify(n.slice(0, 8).map(x => x.split(' ').pop()).sort()), n);
  await p.click('.bwpick .chip:has-text("Haris Rauf")'); const t = await v();
  ok('WU: opens with the story', /Scorchers were 4 for 27 after four overs, and still won\./.test(t) && /Ashton Turner made 63\* off 35\./.test(t), await p.textContent('.bwstory')); ok('WU: your pick against the numbers', /Your pick: Haris Rauf/.test(t) && /The numbers agree/.test(t));
  ok('WU: closest and biggest', /Closest game: Thunder beat Sixers by 5 runs \(DLS\)\./.test(t) && /Form: Scorchers are the only side unbeaten\. Hurricanes are still without a win\./.test(t) && /Biggest win: (Sixers beat Heat by 56 runs|Scorchers beat Hurricanes)/.test(t), await p.textContent('.bwstory')); ok('WU: facts', /5 wickets in 12 balls\. Haris Rauf, in the last four overs against Thunder/.test(t) && /Peter Siddle, two ways\. 2\.0 an over in the middle, 17\.0 in the surge/.test(t), await p.textContent('.bwfacts'));
  const bars = () => p.locator('.bwbar').evaluateAll(l => l.map(x => x.textContent)); let b = await bars(); ok('WU: surge bowling', /Jhye Richardson2\.0 0 wkts/.test(b[0]) && /Ben Dwarshuis18\.0 2 wkts/.test(b[5]) && /Average: 11\.4/.test(t), b); await p.click('[data-act=bwph][data-v=last]'); b = await bars(); ok('WU: last overs', /Haris Rauf4\.5 5 wkts/.test(b[0]), b);
  const lad = await p.locator('.bwlad tbody tr').evaluateAll(l => l.map(x => x.textContent)); ok('WU: ladder as it stood after game 8', /^1Scorchers2204\+2\.04/.test(lad[0]) && /Renegades1010/.test(lad.join()), lad);
  await p.click('.bwp button:has-text("Haris Rauf")'); ok('WU: a name opens every game', /5\/32/.test(await p.textContent('.bwp .in')) && /v Thunder, 16 Dec/.test(await p.textContent('.bwp .in')), await p.textContent('.bwp .in'));
  await p.click('.bwnav .chip >> nth=1'); ok('WU: the next one waits for its scores', /7 scores to go/.test(await v()) && await p.locator('.bwstory').count() === 0, await v());
  await p.goto(BASE + '#bigbash-insights'); ok('WU: Insights counts every typed game', await until(async () => /From 9 games/.test(await v())), await v()); const row = async h => p.locator(`section[data-k="${h}"] .bwp`).first().textContent();
  ok('WU: most runs', /Josh Philippe/.test(await row('Batting')), await row('Batting')); await p.click('[data-act=bwbat][data-v=duck]'); ok('WU: ducks', /duck/.test(await row('Batting'))); await p.click('[data-act=bwbowl][data-v=last]'); ok('WU: wickets in the last overs', /Haris Rauf/.test(await row('Bowling')), await row('Bowling'));
  await p.click('[data-bwfind]'); await p.keyboard.type('philippe'); ok('WU: find a player while typing', await p.inputValue('[data-bwfind]') === 'philippe' && /Josh Philippe/.test(await p.textContent('section[data-k="Find a player"]')));
  ok('WU: nothing is saved to the database', !s.writes.some(w => w.method === 'PATCH') && !s.t.t20_players.length); s.calls.length = 0; await p.reload(); await until(async () => /From 9 games/.test(await v())); ok('WU: kept on the device, not fetched twice', !s.calls.some(c => /^bb/.test(c))); await p.goto(BASE + '#bigbash'); await p.waitForSelector('.bb'); ok('WU: the notice goes once opened', !(await p.locator('.bwready').count())); ok('WU: no page errors', !p.errs.length, p.errs); await p.context().close();
  // no signal to the match pages: it says so, and tries again
  const s2 = new Store(); s2.wraps = s2.noFeed = true; const q = await device(browser, s2, { now: '2026-12-22T02:00:00Z' }); await q.goto(BASE + '#bigbash-wraps'); ok('WU: says when the detail can’t be fetched', await until(async () => /Couldn’t collect the detail for 8 games/.test(await q.textContent('#view')))); s2.noFeed = false; await q.click('[data-act=bwagain]'); ok('WU: try again works', await until(async () => /who was your player/.test(await q.textContent('#view')))); await q.context().close();
}
async function oldPlayers(browser) {
  const s = new Store(), id = 'BBL16-10', put = (side, pos, o) => s.handle('POST', 't20_players', new URLSearchParams(), [{ match_id: id, side, pos, ...o }], 'merge-duplicates', 'u1');
  put('home', 1, { name: 'Short', runs: 40, balls: 22, fours: 5, sixes: 2 }); put('home', 2, { name: 'Overton', runs: 9, balls: 7, wickets: 2, conceded: 27 }); put('home', 3, { name: 'Rauf', wickets: 1, conceded: 33 }); put('home', 4, { name: 'Boyce' }); put('away', 1, { name: 'Sams', runs: 0, balls: 1, wickets: 0, conceded: 41 });
  const before = JSON.stringify(s.t.t20_players), p = await device(browser, s, { width: 1280, now: '2026-12-24T00:00:00Z' });
  // typing from the old page still waiting on this device
  await p.addInitScript(() => { if (!localStorage.q1) { localStorage.q1 = 1; localStorage.setItem('jcm-sports-queue:u1', JSON.stringify({ 't20_players|BBL16-10|home|5': { c: { name: { v: 'Pope', b: null }, wickets: { v: '3', b: null }, conceded: { v: '19', b: null } } }, 't20_players|BBL16-10|home|2': { c: { conceded: { v: '28', b: 27 } } } })); } });
  const P = (side, n, col) => `[data-key="t20_players|${id}|${side}|${n}"][data-col="${col}"]`, G = `[data-game="${id}"]`, inn = k => p.locator(G + ' .pl').nth(k);
  s.no03 = true; await p.goto(BASE + '#bigbash'); await until(async () => /03-big-bash-players\.sql/.test(await p.textContent('#view'))); await p.click(G + ' [data-act=fold]');
  const names = async (k, l) => (await inn(k).locator(`input[aria-label*="${l}"][data-col=name]`).evaluateAll(x => x.map(i => i.value))).filter(Boolean).join();
  const check = async w => { ok(`old rows ${w}: batters`, await names(0, 'batter') === 'Short,Overton,Boyce' && await names(1, 'batter') === 'Sams', [await names(0, 'batter'), await names(1, 'batter')]);
    ok(`old rows ${w}: bowlers, under the innings they bowled in`, await names(1, 'bowler') === 'Overton,Rauf,Pope' && await names(0, 'bowler') === 'Sams', await names(1, 'bowler'));
    ok(`old rows ${w}: every figure`, await p.inputValue(`${G} .pl:nth-child(2) ${P('home', 2, 'conceded')}`) === '28' && await p.inputValue(`${G} .pl:nth-child(1) ${P('home', 2, 'runs')}`) === '9' && await p.inputValue(P('home', 5, 'wickets')) === '3' && await p.inputValue(P('away', 1, 'conceded')) === '41'); };
  await check('before script 03'); ok('before script 03: ticks locked', await p.locator(G + ' [data-act=plstate]').first().isDisabled());
  await p.fill(P('home', 1, 'runs'), '41'); ok('before script 03: runs still save, old queue sent', await saved(p) && s.get('t20_players', { side: 'home', pos: 1 }).runs === 41 && s.get('t20_players', { side: 'home', pos: 5 }).wickets === 3 && s.get('t20_players', { side: 'home', pos: 2 }).conceded === 28); await p.fill(P('home', 1, 'runs'), '40'); await saved(p);
  s.no03 = false; await p.click('.notice [data-act=bbload]'); await until(async () => !(await p.locator(G + ' [data-act=plstate]').first().isDisabled())); await check('after script 03');
  ok('old rows: only what was typed changed', JSON.stringify(s.t.t20_players.slice(0, 5).map(({ updated_at, ...r }) => r)) === JSON.stringify(JSON.parse(before).map(({ updated_at, ...r }) => r.name === 'Overton' ? { ...r, conceded: 28 } : r)));
  await p.fill(`${G} .pl:nth-child(1) ${P('home', 2, 'runs')}`, ''); await p.fill(`${G} .pl:nth-child(1) ${P('home', 2, 'balls')}`, ''); ok('old rows: clearing a score to retype keeps the line', await names(0, 'batter') === 'Short,Overton,Boyce'); await p.fill(`${G} .pl:nth-child(1) ${P('home', 2, 'runs')}`, '9'); await saved(p);
  await p.click(`${G} [data-act=plstate][data-key="t20_players|${id}|away|1"]`); ok('old rows: golden duck once ticked', await p.locator(G + ' .dk.golden').count() === 1); ok('old rows: no page errors', !p.errs.length, p.errs); await p.context().close();
}
/* A-League Men. The results feed is a trimmed copy of the real one: the 49 games finished by 27 Dec 2026. */
const FEED = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures-aleague.json'), 'utf8'));
const FEEDPL = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures-epl.json'), 'utf8'));   // the 170 finished by 27 Dec 2026
const FEEDL1 = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures-league-one.json'), 'utf8'));   // League One matchdays 9 and 20
const alm = s => s.t.football_matches.filter(m => m.id.startsWith('ALM')), epl = s => s.t.football_matches.filter(m => m.id.startsWith('EPL'));
const typeSeason = (s, feed = FEED) => { for (const e of feed) { const r = s.t.football_matches.find(m => m.espn_event === e.id), sc = h => +e.competitions[0].competitors.find(c => c.homeAway === h).score; if (r) Object.assign(r, { home_goals: sc('home'), away_goals: sc('away'), updated_at: new Date(s.clock += 1000).toISOString() }); } };
async function aLeague(browser) {
  const s = new Store(); s.feed = FEED; const p = await device(browser, s, { now: '2026-12-28T06:00:00Z' }); p.setDefaultTimeout(8000); await p.goto(BASE + '#aleague');
  ok('AL: 156 games added once', await until(() => alm(s).length === 156), alm(s).length); const row = n => s.t.football_matches.find(m => m.id === 'ALM27-' + String(n).padStart(3, '0')), M = (n, col) => `[data-key="football_matches|ALM27-${String(n).padStart(3, '0')}"][data-col="${col}"]`, G = n => `[data-game="ALM27-${String(n).padStart(3, '0')}"]`, view = () => p.textContent('#view');
  ok('AL: real results fetched into their own columns', await until(() => alm(s).filter(m => m.real_home != null).length === 49) && alm(s).every(m => m.home_goals == null && m.away_goals == null && m.crowd == null), alm(s).filter(m => m.real_home != null).length);
  await until(async () => /49 games to catch up on/.test(await view())); ok('AL: counts what is left to type', /49 games to catch up on/.test(await view())); ok('AL: opens on this matchday', await p.inputValue('#alSel') === '10');
  ok('AL: a result never shows before you type yours', !/HT|Borrello|match/.test(await p.textContent(G(47))) && await p.inputValue(M(47, 'home_goals')) === '', await p.textContent(G(47)));
  const names = await p.locator('.alside td.l').evaluateAll(l => l.map(x => x.textContent).sort().join()); ok('AL: full team names', names === 'Adelaide United,Auckland FC,Brisbane Roar,Central Coast Mariners,Macarthur FC,Melbourne City,Melbourne Victory,Newcastle Jets,Perth Glory,Sydney FC,Wellington Phoenix,Western Sydney Wanderers', names);
  // typing: Tab moves on, nothing jumps
  await p.click(M(47, 'home_goals')); await p.keyboard.type('4'); const at = () => p.evaluate(() => document.activeElement.dataset.key + ' ' + document.activeElement.dataset.col); ok('AL: typing stays in the box', /047 home_goals/.test(await at()), await at());
  await p.keyboard.press('Tab'); ok('AL: Tab to the away score', /047 away_goals/.test(await at()), await at()); await p.keyboard.type('2'); ok('AL: still there', /047 away_goals/.test(await at()));
  ok('AL: scorers, half-time and crowd open once the score is in', /B\. Borrello 4'/.test(await p.textContent(G(47))) && /HT 2–1/.test(await p.textContent(G(47))) && /Ferreyra 12' \(OG\)/.test(await p.textContent(G(47))) && await p.isVisible(M(47, 'crowd')), await p.textContent(G(47)));
  await p.keyboard.press('Tab'); ok('AL: Tab to the next game', /048 home_goals/.test(await at()), await at()); await p.keyboard.type('3'); await p.keyboard.press('Enter'); ok('AL: Enter works too', /048 away_goals/.test(await at()), await at()); await p.keyboard.type('1');
  ok('AL: one game open at a time', !/Borrello/.test(await p.textContent(G(47))) && await p.locator('.agd').count() === 1); ok('AL: wrong score has a red outline', await p.locator(G(48) + ' .f.bad').count() === 1 && /Doesn’t match: listed as 3–0/.test(await p.textContent(G(48))), await p.textContent(G(48))); ok('AL: and is counted', /1 doesn’t match/.test(await view()));
  ok('AL: saved, wrong or not', await saved(p) && row(47).home_goals === 4 && row(47).away_goals === 2 && row(48).away_goals === 1 && row(48).real_away === 0, row(48)); await p.fill(M(48, 'away_goals'), '0'); ok('AL: fixed, no outline', await p.locator(G(48) + ' .f.bad').count() === 0 && !/match/.test(await p.textContent(G(48))));
  await p.click(G(47) + ' .agi'); await p.fill(M(47, 'crowd'), '8,165'); ok('AL: a missing crowd can be typed', await saved(p) && row(47).crowd === 8165, row(47).crowd); ok('AL: ladder moves as you type', /Western Sydney Wanderers11003/.test((await p.textContent('.alside')).replace(/[^\w ]|(?<=\d)\s/g, '')) || /Wanderers1100\+23/.test(await p.textContent('.alside')), await p.textContent('.alside'));
  await p.fill(M(51, 'home_goals'), 'x'); ok('AL: a letter is not saved, and says so', /can’t be saved/.test(await p.textContent(G(51))) && row(51).home_goals === null); await p.fill(M(51, 'home_goals'), ''); await saved(p);
  // postponed
  await p.selectOption('#alSel', 'p'); ok('AL: postponed list', /Adelaide United/.test(await p.textContent(G(6))) && /Postponed/.test(await p.textContent(G(6))) && await p.locator('.ag').count() === 1); await p.selectOption('#alSel', '1'); ok('AL: postponed game stays in matchday 1', await p.locator('.ag').count() === 6 && /Tue 15 Dec/.test(await p.textContent(G(6))) && /Matchday 1 \*/.test(await p.textContent('#alSel')));
  // all scores, then the whole season against the official ladder
  await p.click('.altabs a[href="#aleague-scores"]'); await p.waitForSelector('.alall'); ok('AL: all scores has every matchday so far', await p.locator('.alall section').count() === 10 && await p.locator('.aa').count() === 52, [await p.locator('.alall section').count(), await p.locator('.aa').count()]); await p.click(M(1, 'home_goals')); await p.keyboard.type('0'); await p.keyboard.press('Tab'); await p.keyboard.type('0'); await p.keyboard.press('Tab'); ok('AL: Tab runs down the scores', /002 home_goals/.test(await at()), await at()); ok('AL: saved from here too', await saved(p) && row(1).home_goals === 0 && row(1).away_goals === 0);
  await p.click('[data-act=fball]'); ok('AL: coming up shows the rest', await p.locator('.aa').count() === 156); typeSeason(s); await p.click('nav [data-act=refresh]'); await p.goto(BASE + '#aleague-ladder'); const want = 'Western Sydney Wanderers 9 5 2 2 19 14 +5 17|Wellington Phoenix 8 5 1 2 17 8 +9 16|Sydney FC 8 4 3 1 12 7 +5 15|Macarthur FC 8 4 2 2 11 8 +3 14|Melbourne City 8 4 2 2 10 8 +2 14|Brisbane Roar 7 4 2 1 7 6 +1 14|Auckland FC 9 3 3 3 13 15 −2 12|Melbourne Victory 8 1 6 1 10 10 0 9|Perth Glory 8 2 1 5 9 9 0 7|Central Coast Mariners 9 1 3 5 9 18 −9 6|Adelaide United 9 1 2 6 10 17 −7 5|Newcastle Jets 7 0 3 4 8 15 −7 3';
  const lad = () => p.locator('.alt tbody tr').evaluateAll(l => l.map(r => [...r.children].slice(1).map(c => c.textContent).join(' ')).join('|')); await until(async () => await lad() === want); ok('AL: ladder matches the official one', await lad() === want, await lad());
  ok('AL: position chart', await p.locator('.pc-team').count() === 12); await p.click('.pc-chip >> nth=0'); await p.click('.pc-chip >> nth=1'); ok('AL: compare teams', await p.locator('.pc-cmp tbody tr').count() === 2 && /Western Sydney Wanderers\s*1st/.test(await p.textContent('.pc-cmp')), await p.textContent('.pc-cmp'));
  await p.goto(BASE + '#aleague'); await p.waitForSelector('.ag'); await p.selectOption('#alSel', '10'); ok('AL: all caught up', /All caught up/.test(await view()) && !/match<|don’t match/.test(await view())); 
  // no signal; and what you typed is never overwritten by the check
  s.mode = 'offline'; await p.fill(M(47, 'home_goals'), '5'); await p.waitForTimeout(1100); await p.reload(); await p.waitForSelector('.ag'); ok('AL: typing survives no signal and a closed page', await p.inputValue(M(47, 'home_goals')) === '5'); s.mode = 'ok'; await p.evaluate(() => { localStorage.removeItem('jcm-sports-al-asked'); window.dispatchEvent(new Event('online')); }); ok('AL: sent when back', await saved(p) && row(47).home_goals === 5); await p.reload(); await p.waitForSelector('.ag'); await p.waitForTimeout(400); ok('AL: the check never changes your score', row(47).home_goals === 5 && row(47).real_home === 4 && row(47).crowd === 8165 && alm(s).length === 156);
  await p.goto(BASE + '#today'); await until(async () => /A-League Men/.test(await view())); ok('AL: on the Today page', /Sydney FC/.test(await view()) && /Macarthur FC/.test(await view())); await p.click('a.game[href="#aleague"]'); ok('AL: opens its matchday', await until(() => p.locator('.ag').count().then(n => n === 6)));
  await p.goto(BASE + '#tests'); await p.waitForSelector('section.bat'); ok('AL: stays out of the scorebook', !s.t.cricket_batting.length && s.t.t20_matches.length === 44); ok('AL: no page errors', !p.errs.length, p.errs); await p.context().close();
  // a game moved by weeks is marked postponed, and logos replace the dots
  const s2 = new Store(); s2.feed = [{ ...FEED[0], id: '401892113', date: '2027-02-10T08:00Z', competitions: [{ ...FEED[0].competitions[0], status: { type: { name: 'STATUS_SCHEDULED', completed: false } }, details: [] }] }]; s2.logos = [{ id: 1, name: 'Melbourne City.png' }, { id: 2, name: 'SYD.svg' }, { id: 3, name: 'HEA.svg' }, { id: 4, name: 'STR.svg' }]; const q = await device(browser, s2, { now: '2027-02-08T06:00:00Z' }); await q.goto(BASE + '#aleague'); const mv = () => s2.t.football_matches.find(m => m.id === 'ALM27-050');
  ok('AL: a moved game is marked postponed on its new date', await until(() => mv() && mv().postponed && mv().date === '2027-02-10') && mv().matchday === 10, mv()); await q.selectOption('#alSel', '10'); ok('AL: logos show when uploaded, dots until then', await until(() => q.locator('.ag img.lg').count().then(n => n === 2)) && await q.locator('.ag .dot').count() === 10, [await q.locator('.ag img.lg').count(), await q.locator('.ag .dot').count()]);
  await q.goto(BASE + '#bigbash-ladder'); ok('BBL: logos show when uploaded, dots until then', await until(() => q.locator('.lad img.lg').count().then(n => n === 2)) && await q.locator('.lad .dot').count() === 6, [await q.locator('.lad img.lg').count(), await q.locator('.lad .dot').count()]); await q.context().close();
  // script 04 not run, and no results feed: the cricket carries on, and scores still save
  const s3 = new Store(); s3.no04 = true; s3.noFeed = true; const r = await device(browser, s3, { now: '2026-12-28T06:00:00Z' }); await r.goto(BASE + '#aleague'); ok('AL: says to run script 04', await until(async () => /04-football\.sql/.test(await r.textContent('#view')))); ok('AL: boxes locked until then', await r.locator('.ag .f').first().isDisabled()); await openTests(r); await r.fill(K('batting', 1, 1, 'name'), 'Head'); ok('AL: scorebook still saves without script 04', await until(() => (s3.get('cricket_batting', { pos: 1 }) || {}).name === 'Head') && await saved(r));
  s3.no04 = false; await r.goto(BASE + '#aleague'); await r.click('[data-act=fbload]'); await until(async () => !(await r.locator('.ag .f').first().isDisabled())); await r.fill(M(47, 'home_goals'), '1'); await r.fill(M(47, 'away_goals'), '0'); ok('AL: scores save with no results feed', await saved(r) && s3.t.football_matches.find(m => m.id === 'ALM27-047').home_goals === 1 && /Scorers appear after full time/.test(await r.textContent(G(47)))); ok('AL: no page errors without the feed', !r.errs.length, r.errs); await r.context().close();
}
async function premier(browser) {
  const s = new Store(); s.feedPL = FEEDPL; const p = await device(browser, s, { now: '2026-12-28T06:00:00Z' }); p.setDefaultTimeout(8000); await p.goto(BASE + '#epl');
  ok('PL: 380 games added once, 10 a matchday', await until(() => epl(s).length === 380) && Array.from({ length: 38 }, (_, i) => epl(s).filter(m => m.matchday === i + 1)).every(l => l.length === 10 && new Set(l.flatMap(m => [m.home, m.away])).size === 20), epl(s).length);
  ok('PL: real results kept apart', await until(() => epl(s).filter(m => m.real_home != null).length === 170) && epl(s).every(m => m.home_goals == null && m.my_home_scorers == null)); const view = () => p.textContent('#view'); await until(async () => /170 games to catch up on/.test(await view())); ok('PL: opens on this matchday', await p.inputValue('#alSel') === '17');
  // television moves a game six days: a new date, not a postponement; three weeks is one
  const [tv, late] = epl(s).filter(m => m.matchday === 18).map(m => ({ ...m })), mv = (m, days) => ({ id: m.espn_event, date: new Date(Date.parse(m.date + 'T20:00:00Z') + (days - 1) * 864e5).toISOString().replace(':00.000', ''), competitions: [{ timeValid: true, status: { type: { name: 'STATUS_SCHEDULED', completed: false } }, competitors: ['home', 'away'].map((h, i) => ({ homeAway: h, score: '0', team: { id: String(i) } })) }] }), day = m => s.t.football_matches.find(x => x.id === m.id);
  s.feedPL = [...FEEDPL, mv(tv, 6), mv(late, 21)]; await p.evaluate(() => localStorage.removeItem('jcm-sports-epl-asked')); await p.click('nav [data-act=refresh]');
  ok('PL: moved for television is not postponed', await until(() => day(tv).date !== tv.date) && !day(tv).postponed, day(tv)); ok('PL: moved three weeks is', await until(() => day(late).postponed), day(late));
  // the reader, on every way of writing it
  const H = "Haaland 12'|Haaland 45+2' (pen)|Foden 30'", rd = t => p.evaluate(x => { const r = HubFB.tidyScorers(x); return r == null ? 'BAD' : r.split('\n').join('|'); }, t);
  for (const [n, t, w = H] of [['short', 'Haaland 12, 45+2p, Foden 30'], ['lower case', 'haaland 12 45+2p foden 30', H.toLowerCase().replace('(pen)', '(pen)')], ['brackets', "Haaland (12, 45+2 pen)\nFoden (30)"], ['ESPN', "Haaland (12', 45'+2' PEN), Foden (30')"], ['minute first', "12' Haaland\n45+2' Haaland (P)\n30' Foden"], ['minute on the next line', "Haaland\n12'\n45'+2' (pen)\nFoden\n30'"], ['minute above the name', "12'\nHaaland\n45+2'\nHaaland (pen)\n30'\nFoden"], ['assists in brackets', "Haaland 12' (Doku)\nHaaland 45+2' (pen)\nFoden 30' (assist: Rodri)"], ['running score', "1-0 Haaland 12'\n2-0 Haaland 45+2' pen\n3-0 Foden 30'"], ['headings, numbers, balls', "Manchester City\nGoals:\n1. ⚽ Haaland 12’\n2. Haaland 45+2’ (Penalty)\n3. Foden 30’\nRed card: Rodri 60'"],
    ['BBC, as copied by the owner', "Y. Tielemans (47')Goal 47 minutes\nM. Rashford (51')", "Y. Tielemans 47'|M. Rashford 51'"], ['BBC, every kind', "E. Haaland (12', 45'+2 pen)Goal 12 minutes, Penalty 45 minutes plus 2\nM. Keane (33' og)Own Goal 33 minutes\nP. Foden (60')Penalty 60 minutes", "E. Haaland 12'|E. Haaland 45+2' (pen)|M. Keane 33' (OG)|P. Foden 60' (pen)"], ['BBC, words on their own line', "Y. Tielemans (47')\nGoal 47 minutes", "Y. Tielemans 47'"], ['minutes in words only', 'Haaland penalty 12 minutes', "Haaland 12' (pen)"], ['premierleague.com', "* Tielemans 47'\n* Rashford 51'", "Tielemans 47'|Rashford 51'"],
    ['own goals', "Keane 33' (Own Goal); Dunk 40 og", "Keane 33' (OG)|Dunk 40' (OG)"], ['names', "O’Reilly 9; K. Dewsbury-Hall 10, Ødegaard 11 and João Pedro 90'+4'", "O'Reilly 9'|K. Dewsbury-Hall 10'|Ødegaard 11'|João Pedro 90+4'"], ['initial after a minute', "Haaland 12, P Foden 30, P. Neto 31", "Haaland 12'|P Foden 30'|P. Neto 31'"], ['no minutes', 'Haaland, Foden', 'Haaland|Foden'], ['nonsense', '12 34', 'BAD'], ['minute too big', 'Haaland 450', 'BAD']]) { const g = await rd(t); ok('PL reader: ' + n, g === w, g); }
  const real = epl(s).flatMap(m => [m.home_scorers, m.away_scorers]).filter(Boolean), back = await p.evaluate(l => l.filter(t => HubFB.readScorers(t).goals.length !== t.split('; ').length || HubFB.tidyScorers(t).split('\n').join('; ') !== t || HubFB.compareGoals(HubFB.readScorers(t.replace(/(^|; )[^;]*?(\S+)(?= \d)/g, '$1$2')).goals, HubFB.readScorers(t).goals).some(g => g.flag)), real);
  ok(`PL reader: all ${real.join('; ').split('; ').length} real goals read back the same, and by surname alone`, real.join('; ').split('; ').length === 475 && !back.length, [real.join('; ').split('; ').length, back.slice(0, 5)]);
  // typing a game: the first one played with two or more goals for the home side and one or more away
  const g = epl(s).filter(m => m.real_home >= 2 && m.real_away >= 1 && !/OG|\+/.test(m.home_scorers + m.away_scorers)).pop(), M = c => `[data-key="football_matches|${g.id}"][data-col="${c}"]`, G = `[data-game="${g.id}"]`, row = () => s.t.football_matches.find(m => m.id === g.id), txt = () => p.textContent(G), at = () => p.evaluate(() => document.activeElement.dataset.col);
  const sur = t => t.split('; ').map(x => x.replace(/^.*?(\S+)(?= \d)/, '$1').replace(/'/g, '').replace(' (pen)', 'p')).join(', ');
  await p.selectOption('#alSel', String(g.matchday)); await p.click(M('home_goals')); await p.keyboard.type(String(g.real_home)); await p.keyboard.press('Tab'); await p.keyboard.type(String(g.real_away)); ok('PL: the score is enough: no boxes, scorers on request', await p.locator(G + ' textarea').count() === 0 && await p.locator(G + ' [data-act=fbfill]').count() === 1 && !(await txt()).includes(g.home_scorers.split('; ')[0]), await txt());
  ok('PL: crowd beside the venue', g.real_crowd == null || (await p.textContent(G + ' .agi')).includes(`${g.venue} · Crowd ${g.real_crowd.toLocaleString('en-AU')}`), await p.textContent(G + ' .agi')); ok('PL: both teams lit up in the table', await p.locator('.alside .hl').count() === 2);
  await p.screenshot({ path: path.join(__dirname, 'shots', 'epl-ask.png') }); await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); ok('PL: Tab, Enter fills them in', await p.locator(G + ' .fillin').count() === 2, await txt()); await p.screenshot({ path: path.join(__dirname, 'shots', 'epl-filled.png') }); await p.keyboard.press('Tab'); ok('PL: then Tab to the next game', await at() === 'home_goals' && await p.locator('.agd').count() === 0 && await p.locator('.ag.on').getAttribute('data-game') !== g.id, await at());
  // folding away a long game above never moves the box you clicked, and the menu and table stay in view
  await p.setViewportSize({ width: 1280, height: 620 }); await p.click(G + ' .agi'); const nextUp = '.ag:has(.agd) + .ag input'; if (await p.locator(nextUp).count()) { await p.locator(nextUp).first().scrollIntoViewIfNeeded(); await p.evaluate(() => scrollBy(0, 60)); const y = async () => (await p.locator(`[data-key="${nk}"]`).first().boundingBox()).y, nk = await p.locator(nextUp).first().getAttribute('data-key'), y0 = await y(); await p.locator(nextUp).first().click(); await p.waitForTimeout(150); const y1 = await y(); ok('PL: the next game folds this one and stays put', await p.locator('.agd').count() === 0 && (Math.abs(y1 - y0) < 3 || await p.evaluate(() => scrollY === 0)), [y0, y1]); }
  await p.evaluate(() => scrollTo(0, 9999)); await p.waitForTimeout(100); const tops = await p.evaluate(() => [scrollY, document.querySelector('nav.menu').getBoundingClientRect().top, document.querySelector('.alside').getBoundingClientRect().top, document.querySelector('.alside table').getBoundingClientRect().bottom]); ok('PL: menu and table stay in view when scrolled', tops[0] > 100 && Math.abs(tops[1]) < 1 && tops[2] >= 0 && tops[2] < 40 && tops[3] <= 620, tops); await p.setViewportSize({ width: 1280, height: 900 }); await p.evaluate(() => scrollTo(0, 0));
  if (!(await p.locator(G + ' .agd').count())) await p.click(G + ' .agi'); await p.click(G + ' [data-act=fbmine][data-v=home]'); ok('PL: Type my own opens the box', await at() === 'my_home_scorers', await at()); await p.keyboard.type('Zz'); ok('PL: no nagging while you type', !/✕/.test(await txt())); await p.fill(M('my_home_scorers'), sur(g.home_scorers)); await p.keyboard.press('Tab'); ok('PL: then the away scorers', await at() === 'my_away_scorers', await at());
  ok('PL: tidied when you leave the box, one a line', (await p.inputValue(M('my_home_scorers'))).split('\n').length === g.real_home && /'/.test(await p.inputValue(M('my_home_scorers'))), await p.inputValue(M('my_home_scorers'))); await p.keyboard.type(sur(g.away_scorers)); await p.keyboard.press('Tab'); await p.waitForTimeout(100); ok('PL: right scorers, nothing red', !/✕/.test(await txt()) && await p.locator(G + ' .bad').count() === 0, await txt()); ok('PL: Tab on to the next game', await at() === 'home_goals', await at());
  ok('PL: scorers saved as typed', await saved(p) && row().my_home_scorers.split('\n').length === g.real_home && row().home_scorers === g.home_scorers, row());
  await p.click(G + ' .agi'); await p.fill(M('my_home_scorers'), 'Nobody 3'); await p.locator('#alSel').focus(); await p.waitForTimeout(100); await p.screenshot({ path: path.join(__dirname, 'shots', 'epl-typing.png') }); ok('PL: too few and wrong ones are pointed out', new RegExp(`1 scorer for ${g.real_home} goals`).test(await txt()) && /Nobody 3': (not listed|listed as)/.test(await txt()) && await p.locator(G + ' textarea.bad').count() === 1, await txt()); ok('PL: and counted', /1 doesn’t match/.test(await view())); await p.click(G + ' .agi'); ok('PL: warning stays when folded', /1 scorer for/.test(await txt()) && await p.locator(G + ' textarea').count() === 0); await p.click(G + ' .agi');
  // leaving them out
  await p.fill(M('my_home_scorers'), ''); await p.locator('#alSel').focus(); await until(async () => await p.locator(G + ' .fillin').count()); ok('PL: left out, filled in green', await p.locator(G + ' .fillin').count() === 1 && (await p.textContent(G + ' .fillin')).includes(g.home_scorers.split('; ')[0]) && await saved(p) && !row().my_home_scorers, await txt()); await p.click(G + ' [data-act=fbmine]'); ok('PL: or type your own after all', await at() === 'my_home_scorers'); await p.keyboard.type(sur(g.home_scorers)); await p.keyboard.press('Tab'); await saved(p);
  // the whole season against the official table
  typeSeason(s, FEEDPL); await p.click('nav [data-act=refresh]'); await p.goto(BASE + '#epl-ladder'); const want = 'Arsenal 17 11 5 1 29 15 +14 38|Manchester City 17 10 4 3 34 22 +12 34|Brighton & Hove Albion 17 10 3 4 36 11 +25 33|Liverpool 17 8 6 3 24 17 +7 30|Aston Villa 17 7 7 3 31 23 +8 28|Leeds United 17 7 6 4 22 14 +8 27|Brentford 17 6 8 3 29 17 +12 26|Chelsea 17 8 2 7 33 30 +3 26|Hull City 17 6 7 4 23 17 +6 25|Newcastle United 17 7 4 6 26 23 +3 25|Tottenham Hotspur 17 6 5 6 18 17 +1 23|Bournemouth 17 6 5 6 22 23 −1 23|Nottingham Forest 17 4 6 7 17 23 −6 18|Everton 17 4 6 7 18 25 −7 18|Sunderland 17 4 5 8 16 25 −9 17|Coventry City 17 5 1 11 18 37 −19 16|Manchester United 17 3 5 9 23 35 −12 14|Fulham 17 2 7 8 15 27 −12 13|Crystal Palace 17 3 4 10 23 39 −16 13|Ipswich Town 17 3 4 10 18 35 −17 13', lad = () => p.locator('.alt tbody tr').evaluateAll(l => l.map(r => [...r.children].slice(1, 10).map(c => c.textContent).join(' ')).join('|')); await until(async () => await lad() === want); ok('PL: table matches the official one', await lad() === want, await lad());
  ok('PL: last five, zones and position chart', await p.locator('.run').first().locator('i').count() === 5 && await p.locator('.z-cl').count() === 4 && await p.locator('.z-rel').count() === 3 && await p.locator('.pc-team').count() === 20); await p.goto(BASE + '#epl-scorers'); await p.waitForSelector('.top');
  const cnt = {}; for (const e of FEEDPL) for (const d of e.competitions[0].details) if (d.scoringPlay && !d.ownGoal) { const n = d.athletesInvolved[0].displayName; cnt[n] = (cnt[n] || 0) + 1; } await p.click('[data-act=fbtop]'); const top = await p.locator('.top tbody tr').evaluateAll(l => l.map(r => [r.querySelector('.pn').firstChild.textContent, +r.children[2].textContent])); ok('PL: every scorer counted once, typed or filled in', top.length === Object.keys(cnt).length && top.every(([n, c]) => cnt[n] === c) && top[0][0] === 'Erling Haaland', [top.length, Object.keys(cnt).length, top.filter(([n, c]) => cnt[n] !== c).slice(0, 5)]);
  // no signal, reopening, and the A-League next door
  await p.goto(BASE + '#epl'); await p.waitForSelector('.ag'); await p.selectOption('#alSel', String(g.matchday)); s.mode = 'offline'; if (!(await p.locator(M('my_home_scorers')).count())) await p.click(G + ' .agi'); await p.fill(M('my_home_scorers'), 'Haaland 1'); await p.waitForTimeout(1100); s.mode = 'ok'; await p.evaluate(() => window.dispatchEvent(new Event('online'))); ok('PL: scorers survive no signal', await until(() => row().my_home_scorers && /Haaland 1/.test(row().my_home_scorers)), row().my_home_scorers); ok('PL: A-League untouched', alm(s).length === 156 && alm(s).every(m => m.home_goals == null)); ok('PL: no page errors', !p.errs.length, p.errs); await p.context().close();
  // script 05 not run yet: scores save in both leagues, scorer boxes wait
  const s2 = new Store(); s2.no05 = true; s2.feedPL = FEEDPL; const q = await device(browser, s2, { now: '2026-12-28T06:00:00Z' }); q.setDefaultTimeout(8000); await q.goto(BASE + '#epl'); ok('PL: says to run script 05', await until(async () => /05-football-scorers\.sql/.test(await q.textContent('#view')))); await until(() => epl(s2).filter(m => m.real_home != null).length === 170); await q.selectOption('#alSel', String(g.matchday)); await q.fill(M('home_goals'), '2'); await q.fill(M('away_goals'), '1'); await q.click(G + ' [data-act=fbmine]'); ok('PL: scorer boxes locked until then', await q.locator(G + ' textarea').first().isDisabled()); ok('PL: scores save without script 05', await saved(q) && s2.t.football_matches.find(m => m.id === g.id).home_goals === 2);
  await q.goto(BASE + '#aleague'); await q.waitForSelector('.ag'); ok('PL: A-League needs no new script', !/05-football/.test(await q.textContent('#view'))); s2.no05 = false; await q.goto(BASE + '#epl'); await q.click('[data-act=fbload]'); ok('PL: unlocked once it is run', await until(async () => !(await q.locator(G + ' textarea').first().isDisabled()))); ok('PL: no page errors before script 05', !q.errs.length, q.errs); await q.context().close();
}
async function notReady(browser) {
  { // database not ready
    const s2 = new Store(); s2.mode = 'noschema'; const q = await device(browser, s2); await openTests(q);
    ok('says which step is missing', await until(async () => /Exposed schemas/.test(await q.textContent('#view'))));
    await q.fill(K('batting', 1, 1, 'name'), 'Head'); await q.waitForTimeout(1300); s2.mode = 'ok'; await q.click('.notice [data-act=refresh]');
    ok('typing before then is kept and sent', await until(() => (s2.get('cricket_batting', { inn: 1, pos: 1 }) || {}).name === 'Head')); await q.context().close();
  }
}
/* A real-looking first day, for the pictures and the layout checks. */
function dayOne() {
  const s = new Store(), put = (t, pos, o) => s.handle('POST', 'cricket_' + t, new URLSearchParams(), [{ match_id: 'test-1528713', inn: 1, ...(pos ? { pos } : {}), ...o }], 'merge-duplicates', 'u1');
  [['Head', 'c', 'Henry', 'Latham', 64, 80, 7, 1], ['Renshaw', 'lbw', 'Henry', null, 12, 41, 1, 0], ['Clayton', 'cb', 'O’Rourke', null, 101, 188, 12, 0], ['Smith', 'ro', null, 'Phillips', 33, 70, 4, 0], ['Green', 'no', null, null, 45, 77, 5, 1], ['Rocchiccioli', 'no', null, null, 8, 20, 1, 0]]
    .forEach(([name, how, bowler, fielder, runs, balls, fours, sixes], i) => put('batting', i + 1, { name, how, bowler, fielder, runs, balls, fours, sixes }));
  [['Henry', 132, 5, 71, 2], ['O’Rourke', 126, 3, 80, 1], ['Jamieson', 120, 4, 62, 0], ['Phillips', 96, 1, 53, 0]].forEach(([name, balls, maidens, runs, wickets], i) => put('bowling', i + 1, { name, balls, maidens, runs, wickets }));
  put('innings', 0, { team: 'AUS', byes: 4, leg_byes: 8, wides: 1, no_balls: 2, runs: 278, wickets: 4, balls: 474 }); return s;
}
/* Championship, League One, League Two, National League: filled in up to 30 Dec 2026, then typed. */
const OFFICIAL = {"ECH": "MID48 STK45 WOL44 WBA43 BIR39 WHU38 SWA37 NOR36 SHU36 SOU35 WRE35 QPR34 BOL33 BLA32 CAR31 MIL30 POR30 CHA28 WAT22 LIN22 DER21 BUR20 BRC20 PNE19", "EL1": "STO43 HUD43 OXF40 LUT38 BRA37 REA34 MKD34 LEI33 CAM33 SHW32 NCO29 PLY29 LEY28 WYC27 DON26 BRT25 WIG24 STE22 MAN22 PET22 WIM20 BAR18 BRO18 BLP15", "EL2": "BAR40 SAL39 CHF37 WAL36 GRI35 TRA35 PTV35 GIL34 FLE32 CRE32 YOR31 EXE31 NPC29 ACC28 CHT28 ROC28 SHR25 OLD24 COL24 NOR23 SWI23 BRR20 CRA19 ROT17", "ENL": "BOW59 SOU48 CRL44 HGT43 YEO42 WOR42 FYL42 ALT40 BRW39 HAL38 WOK36 FGR33 HPL33 KID32 EAS32 ALD30 WEA29 SUT29 HOR29 SOL28 TAM22 SCU18 BOS18 GAT11"};   // clubs and points, in order, from the official tables on 30 Dec 2026
async function lower(browser) {
  const s = new Store(); let p = await device(browser, s, { now: '2026-12-30T00:00:00Z' }); p.setDefaultTimeout(8000); await p.goto(BASE + '#today'); const of = c => s.t.football_matches.filter(m => m.comp === c), PG = { ECH: 'championship', EL1: 'league-one', EL2: 'league-two', ENL: 'national-league' }, G = { ECH: 288, EL1: 256, EL2: 262, ENL: 290 };
  await until(() => s.t.football_matches.length === 2744);
  for (const c in PG) {
    ok(c + ': 552 games, 46 matchdays of 12, every club once', of(c).length === 552 && Array.from({ length: 46 }, (_, i) => of(c).filter(m => m.matchday === i + 1)).every(l => l.length === 12 && new Set(l.flatMap(m => [m.home, m.away])).size === 24));
    ok(c + ': scores filled in up to now, none after', of(c).filter(m => m.home_goals != null && m.away_goals != null).length === G[c] && of(c).every(m => m.home_goals == null || `${m.date} ${m.start_time}` < '2026-12-30 09:00'));
  }
  ok('lower: the other leagues are left for the owner', [...alm(s), ...epl(s)].every(m => m.home_goals == null)); ok('lower: nothing fetched until a league is opened', !s.calls.some(c => /^eng\./.test(c)), s.calls);
  await until(async () => /National League/.test(await p.textContent('#view'))); const td = await p.locator('[data-k=lower] a').allTextContents(); ok('lower: one line each on Today, nothing to catch up on', td.length === 4 && !td.some(t => /catch up/.test(t)), td);
  for (const c in PG) {
    await p.goto(BASE + '#' + PG[c] + '-ladder'); await p.waitForSelector('.alt.full tbody tr'); const pts = await p.locator('.alt.full tbody tr').evaluateAll(l => l.map(t => +t.lastElementChild.previousElementSibling.textContent)), codes = OFFICIAL[c].split(' ').map(x => [x.slice(0, 3), +x.slice(3)]);
    const names = await p.locator('.alt.full tbody td.l').allTextContents(); ok(c + ': points match the official table, place by place', pts.join() === codes.map(x => x[1]).join(), [pts.join(), codes.map(x => x[1]).join()]);
    ok(c + ': zones and position chart', await p.locator('.zkey span').count() === 3 && await p.locator('.alcols svg').count() >= 1); if (c === 'ECH') ok('ECH: says Southampton lost 4 points', /Southampton: 4 points taken off/.test(await p.textContent('#view')) && names[9] === 'Southampton', names);
  }
  // League One: details arrive by themselves, the filled scores agree with the feed, a new game is typed
  await p.goto(BASE + '#league-one'); const l1 = () => of('EL1'), real = () => l1().filter(m => m.real_home != null); ok('EL1: details fill in on opening', await until(() => real().length === 23), real().length); ok('EL1: filled scores agree with the feed', real().every(m => m.real_home === m.home_goals && m.real_away === m.away_goals));
  ok('EL1: opens on the latest matchday, no logos by code', /Matchday/.test(await p.textContent('#view')) && await p.locator('#view .lg').count() === 0); await p.selectOption('#alSel', '9'); await p.waitForSelector('.ag'); await p.locator('button.agi').first().click(); ok('EL1: scorers and crowd shown', await until(async () => /\d'/.test(await p.textContent('.agd')) && /Crowd [\d,]+/.test(await p.textContent('#view')))); ok('EL1: postponed games marked', await p.locator('#view').getByText('Postponed', { exact: true }).count() >= 6);
  await p.goto(BASE + '#league-one-scorers'); ok('EL1: leading scorers, full names, own goals left out', await until(async () => await p.locator('.top tbody tr').count() > 5) && /^\S+ \S+/.test(await p.locator('.top .pn').first().textContent()));
  const g = l1().find(m => m.home_goals == null && !m.postponed), K = c => `[data-key="football_matches|${g.id}"][data-col="${c}"]`; await p.goto(BASE + '#league-one'); await p.selectOption('#alSel', String(g.matchday)); await p.fill(K('home_goals'), '3'); await p.fill(K('away_goals'), '1'); ok('EL1: a new score saves', await saved(p) && l1().find(m => m.id === g.id).home_goals === 3);
  // a filled score can be corrected or cleared, and is never put back
  const f = l1().find(m => m.matchday === 1), F = c => `[data-key="football_matches|${f.id}"][data-col="${c}"]`; await p.selectOption('#alSel', '1'); await p.fill(F('home_goals'), ''); await saved(p); await p.fill(F('away_goals'), '9'); await saved(p); await p.click('nav [data-act=refresh]'); await p.reload(); await until(async () => await p.locator('.ag').count()); await p.selectOption('#alSel', '1');
  const now = l1().find(m => m.id === f.id); ok('EL1: a changed or cleared score stays that way', now.home_goals === null && now.away_goals === 9 && await p.inputValue(F('home_goals')) === '' && await p.inputValue(F('away_goals')) === '9', now);
  const kb = await p.evaluate(() => Math.round(Object.entries(localStorage).reduce((n, [k, v]) => n + k.length + v.length, 0) / 1000)); ok('lower: room left on the device (under 2,000 of 5,000 KB)', kb < 2000, kb); const ms = await p.evaluate(() => { const t = performance.now(); for (let i = 0; i < 10; i++) paint(); return Math.round((performance.now() - t) / 10); }); ok('lower: a page draws in under 120 ms', ms < 120, ms); console.log('device KB', kb, 'draw ms', ms);
  await p.goto(BASE + '#today'); await p.waitForSelector('[data-k=lower]'); console.log('today ms', await p.evaluate(() => { const t = performance.now(); for (let i = 0; i < 5; i++) paint(); return Math.round((performance.now() - t) / 5); })); ok('lower: no page errors', !p.errs.length, p.errs); await p.context().close();
  const s3 = new Store(); s3.mode = 'offline'; p = await device(browser, s3, { now: '2026-12-30T00:00:00Z' }); await p.goto(BASE + '#today'); await p.waitForSelector('[data-k=lower]'); ok('lower: nothing claimed before the games are in', !/catch up/.test(await p.textContent('[data-k=lower]'))); await p.context().close();
  // someone already using the hub: their typed scores are untouched when the four leagues arrive
  const s2 = new Store(); s2.handle('POST', 'football_matches', new URLSearchParams(), [{ id: 'EPL27-001', comp: 'EPL', home_goals: 4, away_goals: 0 }, { id: 'ECH27-001', comp: 'ECH', home: 'x', home_goals: 7 }], '', 'u1'); p = await device(browser, s2, { now: '2026-12-30T00:00:00Z' }); await p.goto(BASE + '#today'); await until(() => s2.t.football_matches.length === 2744); const e1 = s2.get('football_matches', { id: 'EPL27-001' }), c1 = s2.get('football_matches', { id: 'ECH27-001' }); ok('lower: nothing already saved is changed', e1.home_goals === 4 && e1.away_goals === 0 && c1.home_goals === 7 && c1.away_goals === null, [e1, c1]); await p.context().close();
}
/* The English weekend round-up, on the weekend of 19 Dec 2026. League One's goals and cards are the real ones. */
async function roundUp(browser) {
  const s = new Store(); s.feedPL = FEEDPL; const p = await device(browser, s, { now: '2026-12-29T22:30:00Z' }); p.setDefaultTimeout(8000); await p.goto(BASE + '#today'); const v = () => p.textContent('#view'), L1 = () => s.t.football_matches.filter(m => m.comp === 'EL1');
  ok('RU: a card on Today, with the Premier League still to come', await until(async () => /Your weekend round-up is ready/.test(await v()) && /Four leagues are in, one to come/.test(await v()))); await until(() => epl(s).filter(m => m.real_home != null).length === 170);
  await p.click('.rucard'); await until(async () => /Weekend round/i.test(await v())); await until(() => L1().filter(m => m.real_home != null).length === 23); await p.click('[aria-label="Week before"]'); await until(async () => /15 to 21 December/.test(await v()));
  ok('RU: the best story leads', await until(async () => /Bottom club Barnsley led leaders Huddersfield Town 2–0, and lost 4–3 in the 96th minute\./.test(await p.textContent('.rulead .big'))), await p.textContent('.ru'));
  ok('RU: its text', /Rylan Brownlie scored twice, then was sent off before half-time\. Barnsley got back to 3–3 in the 85th minute\./.test(await p.textContent('.rulead'))); const g = await p.locator('.rutl .g').allTextContents(); ok('RU: seven goals and one red card in order, none without a name', g.length === 8 && /13'/.test(g[0]) && /Red card: Rylan Brownlie/.test(g[3]) && /90\+6'/.test(g[7]) && !/Unknown/.test(g.join()), g);
  ok('RU: season’s first defeat', /Boreham Wood finally lose\.They went 21 games unbeaten\. Altrincham beat them 1–0\./.test(await v())); const late = await p.locator('.rulate > div').allTextContents(); ok('RU: late goals, earliest first', late.length === 3 && /Cambridge United beat Stevenage 1–0/.test(late[0]) && /Huddersfield Town won 4–3 at Barnsley/.test(late[late.length - 1]), late);
  const pl = await p.textContent('.rulg.ruc-epl'); ok('RU: nothing of a league that isn’t typed', /\d+ scores to type/.test(pl) && !/Arsenal|Manchester|Newcastle/.test(await v()) && await p.locator('.rulg').count() === 5, pl);
  typeSeason(s, FEEDPL); await p.click('nav [data-act=refresh]'); ok('RU: it joins once typed', await until(async () => /Arsenal are six points clear at the top\./.test(await p.textContent('.rulg.ruc-epl')))); ok('RU: Manchester United are bottom', /Manchester United are bottom\. ?They lost 3–2 to Arsenal, and Crystal Palace climbed above them\./.test(await v()), await p.textContent('.rust'));
  await p.click('.ruc-league-one a[href="#roundup-league-one"]'); await until(() => p.locator('.rures .r').count()); ok('RU: one league: results, table line, two goals or more', await p.locator('.rures .r').count() === 15 && /Huddersfield Town are a point clear at the top\./.test(await v()) && /Jack Diamond/.test(await v()) && !/Boreham Wood/.test(await v()), await p.locator('.rures .r').count());
  // your score decides: when the listed goals don't explain it, the goal-by-goal goes; a cleared score takes the league out
  const b = L1().find(m => m.date === '2026-12-19' && m.home === 'BAR'); Object.assign(b, { home_goals: 4, away_goals: 4, updated_at: new Date(s.clock += 9e6).toISOString() }); await p.click('nav [data-act=refresh]'); ok('RU: goals that don’t fit your score are left out', await until(async () => /4–4/.test(await p.textContent('.rures'))) && !/96th minute/.test(await v()));
  Object.assign(b, { home_goals: null, away_goals: null, updated_at: new Date(s.clock += 9e6).toISOString() }); await p.click('nav [data-act=refresh]'); ok('RU: one missing score holds the league back', await until(async () => /Not ready yet/.test(await v()) && /1 score to type/.test(await v()))); ok('RU: no score of it shown', !/\d–\d/.test(await v()));
  await p.goto(BASE + '#today'); await p.waitForSelector('.rucard'); await p.click('.rucard'); await until(async () => /to 28 December/.test(await v())); await p.goto(BASE + '#today'); await p.waitForSelector('.rucard'); ok('RU: the card is quiet once opened', !/is ready/.test(await p.textContent('.rucard')), await p.textContent('.rucard'));
  ok('RU: no page errors', !p.errs.length, p.errs); await p.context().close();
}
async function layout(browser, width, theme) {
  const s = dayOne(); s.feed = FEED; s.feedPL = FEEDPL; s.wraps = true;
const pl = (side, pos, o) => s.handle('POST', 't20_players', new URLSearchParams(), [{ match_id: 'BBL16-12', side, pos, ...o }], 'merge-duplicates', 'u1');
  s.handle('POST', 't20_matches', new URLSearchParams(), [{ id: 'BBL16-12', match_no: 12, date: '2026-12-26', start_time: '18:05', home: 'SIX', away: 'HEA', venue: 'SCG', bat_first: 'home', home_runs: 171, home_wkts: 6, home_balls: 120 }], 'merge-duplicates', 'u1');
  [['Smith', 61, 38, 6, 3, 1], ['Philippe', 0, 1, 0, 0, 1], ['Henriques', 0, 0, 0, 0, 1], ['Silk', 0, 4, 0, 0, 1], ['Rocchiccioli', 104, 55, 9, 4, 0], ['Abbott', 3, 5, 0, 0, 0]].forEach(([name, runs, balls, fours, sixes, o], i) => pl('home', i + 1, { name, runs, balls, fours, sixes, is_out: !!o }));
  pl('home', 7, { name: 'Dwarshuis', did_not_bat: true }); pl('home', 8, { name: 'Murphy', did_not_bat: true }); pl('away', 21, { name: 'Bartlett', wickets: 3, conceded: 28 }); pl('away', 22, { name: 'Kuhnemann', wickets: 1, conceded: 35 });
  {
    const q = await device(browser, s, { width, theme, now: '2026-12-26T02:00:00Z' });
    for (const pg of ['today', 'tests', 'insights', 'bigbash', 'bigbash-wraps', 'bigbash-insights', 'bigbash-ladder', 'aleague', 'aleague-scores', 'aleague-ladder', 'epl', 'epl-scores', 'epl-ladder', 'epl-scorers', 'championship', 'championship-ladder', 'league-one', 'league-one-scores', 'league-one-scorers', 'league-two', 'national-league', 'national-league-ladder', 'roundup', 'roundup-league-one']) {
      await q.goto(BASE + '#' + pg); await q.waitForSelector('#view > *'); if (pg === 'insights') await until(async () => /While you’re watching/.test(await q.textContent('#insights')), 30000); await saved(q);
      if (pg === 'aleague' || pg === 'epl') { await until(() => s.t.football_matches.length === 2744); typeSeason(s, pg === 'epl' ? FEEDPL : FEED); if (width < 861) await q.click('#menuBtn'); await q.click('nav [data-act=refresh]'); if (width < 861) await q.click('#menuBtn'); await until(async () => /All caught up/.test(await q.textContent('#view'))); await q.click('.agi >> nth=0'); }
      if (pg === 'today' || pg === 'tests') { const n = await q.locator('img.fl, img.flag').evaluateAll(l => l.filter(i => i.complete && i.naturalWidth && i.getBoundingClientRect().width > 20).length); ok(`${width} ${theme || ''} ${pg}: national flags show`, pg === 'today' ? n >= 4 : n >= 2, n); }
      if (pg.startsWith('roundup')) { await until(() => q.locator('.ru').count()); while (!/(19|21) December/.test(await q.textContent('.ruhead'))) await q.click('[aria-label="Week before"]'); await until(() => q.locator('.rutl').count()); }
      if (pg === 'bigbash-wraps') { await until(() => q.locator('.bwpick .chip').count()); await q.locator('.bwpick .chip').first().click(); await q.locator('.bwp button').first().click(); } if (pg === 'bigbash-insights') await until(() => q.locator('.bwph').count());
      if (pg === 'tests') { await q.click('[data-act=fold]'); await q.locator('[data-act=how]').first().click(); }
      if (pg === 'bigbash') { await until(() => q.locator('.bb').count()); await q.locator('[data-act=fold]').first().click(); }
      const over = await wide(q); ok(`${width} ${theme} ${pg}: no sideways scrolling`, over <= 0, over);
      await q.screenshot({ path: path.join(SHOTS, `${pg}-${width}-${theme}.png`), fullPage: pg !== 'insights' });
      if (pg === 'insights') await q.screenshot({ path: path.join(SHOTS, `insights-full-${width}-${theme}.png`), fullPage: true });
    }
    ok(`${width} ${theme}: no page errors`, !q.errs.length, q.errs); await q.context().close();
  }
}
(async () => {
  const browser = await chromium.launch(), jobs = [play, bigBash, wrapUps, oldPlayers, aLeague, premier, lower, roundUp, testNotes, notReady, ...[360, 390, 1280].flatMap(w => ['dark', 'light'].map(th => Object.defineProperty(b => layout(b, w, th), 'name', { value: `layout${w}${th}` })))].filter(j => !process.argv[2] || j.name.startsWith(process.argv[2]));   // node tests/sports-hub.js aLeague runs one part
  const each = async () => { while (jobs.length) await jobs.shift()(browser); };   // a few at a time; no part depends on another
  await Promise.all([1, 2, 3, 4].map(each));
  await browser.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
