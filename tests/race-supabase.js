// Headless test of the Formula E page in Supabase mode (the GitHub Pages site), with a fake Supabase
// (sign-in, PostgREST tables, the private logos bucket) and a fake Google Sheet for the one-time copy.
// Never touches a real Supabase project or Google Sheet. Run: node tests/race-supabase.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { sheet } = require('./race-seed');
const DIR = path.resolve(__dirname, '..');
const pageHtml = fs.readFileSync(path.join(DIR, 'apps/race/index.html'), 'utf8');

const SB_URL = 'https://apeflgdzclpxiktaxyfk.supabase.co';
// what the real schema enforces, for the fake
const UNIQUE = { races: 'id', results: 'id', drivers: 'code', settings: 'key', seasons: 'season' };
const COLS = {
  races: 'id season round date country flag city circuit name heat status notes',
  results: 'id season race_id driver team quali_pos grid finish status pole fastest_lap points_adj notes saved_at group_fastest laps_down pit_stops out_reason penalty penalty_note investigation',
  drivers: 'code name flag nationality active notes', teams: 'team short powertrain colour1 colour2 active notes',
  lineups: 'season driver team number from_round to_round notes', circuits: 'circuit city country flag type notes', points: 'system position points notes',
  settings: 'key value about', seasons: 'season pole_bonus fastest_lap_bonus fastest_lap_top10_only group_fastest_bonus notes quali_points',
  team_lineage: 'team lineage from_season to_season notes logo', powertrains: 'season team powertrain notes'
};

function stub(opts) {
  return `<script>
(() => {
window.__REQ = []; window.__SHEET = ${JSON.stringify(opts.sheet)};
const COLS = ${JSON.stringify(Object.fromEntries(Object.entries(COLS).map(([k, v]) => [k, v.split(' ')])))};
const UNIQUE = ${JSON.stringify(UNIQUE)};
const DB = window.__DB = Object.fromEntries(Object.keys(COLS).map(t => [t, []])); let nextId = 1;
${opts.dbSeed ? `Object.assign(DB, ${JSON.stringify(opts.dbSeed)}); nextId = 100000;` : ''}
const jwt = email => 'h.' + btoa(JSON.stringify({ email })) + '.s';
const json = (b, status = 200) => new Response(b == null ? '' : JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });
function slateBlob() {
  const c = document.createElement('canvas'); c.width = c.height = 88; const g = c.getContext('2d');
  g.fillStyle = 'rgb(43,49,56)'; g.fillRect(0, 0, 88, 88); g.fillStyle = '#fff'; g.fillRect(14, 36, 60, 16);
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
const BUCKET = { '': [{ name: 'Formula-E', id: null }, { name: 'cricket', id: null }], 'Formula-E': [{ name: 'Envision.webp', id: 'a', updated_at: 't1' }, { name: 'JAGUAR.png', id: 'b', updated_at: 't1' }, { name: 'Porsche.webp', id: 'c', updated_at: 't1' }] };
const realFetch = window.fetch.bind(window);
window.fetch = async (url, o = {}) => {
  url = String(url); const method = (o.method || 'GET').toUpperCase(), h = o.headers || {};
  const body = o.body ? JSON.parse(o.body) : null;
  window.__REQ.push({ url, method, profile: h['Accept-Profile'] || '', cprofile: h['Content-Profile'] || '', body, auth: h.Authorization || '' });
  await new Promise(r => setTimeout(r, 2));
  if (url.startsWith('https://sheets.googleapis.com/')) {
    if (method !== 'GET') return json({ error: { message: 'the test sheet is read-only' } }, 403);
    const range = decodeURIComponent(url.split('/values/')[1].split('?')[0]), m = range.match(/^'?(.+?)'?!/), tab = m && m[1].replace(/''/g, "'");
    const t = window.__SHEET[tab]; if (!t) return json({ error: { message: 'Unable to parse range: ' + range } }, 400);
    return json({ range, values: t.map(r => r.map(v => v == null ? '' : String(v))) });
  }
  if (!url.startsWith('${SB_URL}')) return realFetch(url, o);
  const u = new URL(url), p = u.pathname;
  if (p.startsWith('/auth/v1/')) {
    if (p === '/auth/v1/token') {
      if (u.searchParams.get('grant_type') === 'password') return body.password === 'right' ? json({ access_token: jwt(body.email), refresh_token: 'r1', expires_in: 3600 }) : json({ msg: 'Invalid login credentials' }, 400);
      return json({ access_token: jwt('owner@example.com'), refresh_token: 'r' + Date.now(), expires_in: 3600 });
    }
    return json({});
  }
  if (!/^Bearer h\\./.test(h.Authorization || '')) return json({ message: 'JWT expired' }, 401);
  if (p.startsWith('/storage/v1/object/list/logos')) return json(BUCKET[body.prefix] || []);
  if (p.startsWith('/storage/v1/object/authenticated/logos/')) { window.__LOGODL = (window.__LOGODL || 0) + 1; return new Response(await slateBlob(), { status: 200 }); }
  if (!p.startsWith('/rest/v1/')) return json({ message: 'no route' }, 404);
  if (h['Accept-Profile'] !== 'formula_e') return json({ message: 'wrong schema' }, 406);
  const table = p.slice(9), rows = DB[table]; if (!rows) return json({ message: 'no table ' + table }, 404);
  const q = u.searchParams, eq = q.get('row_id');
  if (method === 'GET') {
    let out = rows.slice().sort((a, b) => a.row_id - b.row_id);
    const off = +(q.get('offset') || 0), lim = +(q.get('limit') || 1000);
    out = out.slice(off, off + Math.min(lim, 1000));
    const sel = (q.get('select') || '*').split(',');
    return json(out.map(r => sel[0] === '*' ? r : Object.fromEntries(sel.map(c => [c, r[c] ?? null]))));
  }
  if (method === 'POST') {
    const list = Array.isArray(body) ? body : [body];
    const keys = JSON.stringify(Object.keys(list[0] || {}).sort());
    if (list.some(r => JSON.stringify(Object.keys(r).sort()) !== keys)) return json({ message: 'All object keys must match', code: 'PGRST102' }, 400);
    const k = UNIQUE[table];
    for (const r of list) {
      const bad = Object.keys(r).filter(c => !COLS[table].includes(c)); if (bad.length) return json({ message: 'column ' + bad[0] + ' does not exist' }, 400);
      if (k && (rows.some(x => x[k] === r[k]) || list.filter(x => x[k] === r[k]).length > 1)) return json({ message: 'duplicate key value violates unique constraint', code: '23505' }, 409);
    }
    for (const r of list) rows.push({ row_id: nextId++, ...Object.fromEntries(COLS[table].map(c => [c, null])), ...r });
    return json(null, 201);
  }
  if (method === 'PATCH') {
    const id = eq && +eq.replace('eq.', ''), r = rows.find(x => x.row_id === id); if (!r) return json([]);
    Object.assign(r, body); return json([r]);
  }
  return json({ message: 'permission denied' }, 403);
};
${opts.session ? `try { localStorage.setItem('jcm-sb-session', JSON.stringify({ at: 'h.' + btoa(JSON.stringify({ email: 'owner@example.com' })) + '.s', rt: 'r0', exp: ${opts.expired ? 'Date.now() - 1000' : 'Date.now() + 3600000'}, email: 'owner@example.com' })); } catch (e) {}` : ''}
try { localStorage.setItem('race_google_token', JSON.stringify({ t: 'gtoken', exp: Date.now() + 3600000 })); } catch (e) {}
})();
</script>`;
}

(async () => {
  const browser = await chromium.launch();
  const errors = [], checks = [];
  const check = (name, ok, extra) => { checks.push([name, !!ok]); console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (extra !== undefined && !ok ? ' ' + JSON.stringify(extra) : '')); };
  let n = 0;
  const newPage = async (opts, w = 1280) => {
    const file = path.join(__dirname, `page-race-sb-${++n}.html`);
    fs.writeFileSync(file, `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">${stub(opts)}</head><body>${pageHtml}</body></html>`);
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com|accounts\.google\.com/, r => r.abort());
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
    await page.goto('file://' + file);
    page.__file = file;
    return page;
  };
  const live = page => page.waitForFunction(() => document.getElementById('status').dataset.state === 'live', null, { timeout: 15000 });
  const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const req = page => page.evaluate(() => window.__REQ.map(r => ({ url: r.url, method: r.method, profile: r.profile, body: r.body })));

  // 1. Signed out: the sign-in card, nothing else
  let page = await newPage({ sheet });
  await page.waitForSelector('#signCard:not([hidden])');
  check('signed out: the sign-in card shows and the app is hidden', await page.isVisible('#signCard') && !(await page.isVisible('#app')) && !(await page.isVisible('#setup')));
  check('signed out: no data requests were made', (await req(page)).filter(r => r.url.includes('/rest/v1/')).length === 0);
  await page.click('#scAlt'); await page.fill('#scPwEmail', 'owner@example.com'); await page.fill('#scPw', 'wrong'); await page.click('#scPwGo');
  await page.waitForFunction(() => /didn.t match/.test(document.getElementById('scMsg').textContent));
  check('a wrong password says so and stays on the card', await page.isVisible('#signCard'));
  await page.fill('#scPw', 'right'); await page.click('#scPwGo');
  await page.waitForSelector('#copyPanel:not([hidden])');
  check('signed in with an empty Supabase: the one-time copy panel shows, the app stays hidden', await page.isVisible('#copyPanel') && !(await page.isVisible('#app')) && !(await page.isVisible('#signCard')));
  check('the session is the shared jcm-sb-session key', await page.evaluate(() => !!JSON.parse(localStorage.getItem('jcm-sb-session')).rt));
  check('every data request uses the formula_e schema', (await req(page)).filter(r => r.url.includes('/rest/v1/')).every(r => r.profile === 'formula_e'));
  await page.screenshot({ path: path.join(__dirname, 'race-sb-copy-1280.png') });

  // 2. The copy: a bad link, then the real one
  await page.fill('#copyLink', 'not a link'); await page.click('#copyGo');
  check('a bad sheet link is refused', /doesn.t look like a Google Sheet link/.test(await page.textContent('#copyMsg')));
  await page.fill('#copyLink', 'https://docs.google.com/spreadsheets/d/TESTSHEETID1234567890abcdef/edit#gid=0');
  await page.click('#copyGo');
  await page.waitForFunction(() => /Copied and checked/.test(document.getElementById('copyMsg').textContent), null, { timeout: 20000 });
  const log = await page.$$eval('#copyLog li', l => l.map(x => x.textContent));
  check('the copy reads back every tab and all 11 match', log.length === 11 && log.every(l => /all match/.test(l)), log);
  const db = await page.evaluate(() => window.__DB);
  const want = Object.fromEntries(Object.entries({ races: 'Races', results: 'Results', drivers: 'Drivers', teams: 'Teams', lineups: 'Lineups', circuits: 'Circuits', points: 'Points', settings: 'App Settings', seasons: 'Seasons', team_lineage: 'Team Lineage', powertrains: 'Powertrains' })
    .map(([t, tab]) => [t, sheet[tab].length - 1]));
  check('row counts match the sheet, table for table', Object.entries(want).every(([t, k]) => db[t].length === k), Object.fromEntries(Object.keys(want).map(t => [t, db[t].length + '/' + want[t]])));
  const r1 = db.results.find(r => r.id === '1920-R01-EVA'), r2 = db.results.find(r => r.id === '2324-R03-MUE'), s23 = db.seasons.find(s => s.season === '2023/24');
  check('types come across: finish 1 as a number, pole and fastest lap true, blank flags null', r1.finish === 1 && r1.pole === true && r1.fastest_lap === true && r1.group_fastest === null, r1);
  check('a DNF keeps its status, reason text and 0 pit stops', r2.status === 'DNF' && r2.finish === null && r2.out_reason === 'Mechanical · lap 12' && r2.pit_stops === 0, r2);
  check('points adjustment -3 is a number', db.results.find(r => r.id === '1920-R01-BIR').points_adj === -3);
  check('seasons: blank bonus is null, Y is true, qualiPoints text', s23.group_fastest_bonus === null && s23.fastest_lap_top10_only === true && db.seasons.find(s => s.season === '2026/27').quali_points === 'FEQ', s23);
  check('dates are real dates; car numbers stay text', db.races.find(r => r.id === '2627-R01').date === '2026-12-10' && db.lineups[0].number === '9', db.lineups[0]);
  check('App Settings "what it does" column goes to about; keys and values kept', db.settings.find(s => s.key === 'season').value === '2026/27' && 'about' in db.settings[0]);
  check('lineage logo file names come across', db.team_lineage.find(t => t.team === 'Envision').logo === 'Envision.webp');
  let all = await req(page);
  check('the copy only ever read the sheet (no writes to Google)', all.filter(r => r.url.includes('sheets.googleapis.com')).every(r => r.method === 'GET') && all.some(r => r.url.includes('sheets.googleapis.com')));
  check('inserts send the same columns in every row (PostgREST bulk rule)', all.filter(r => r.method === 'POST' && r.url.includes('/rest/v1/')).length >= 11);
  await live(page);
  check('after the copy the app loads from Supabase', /Live from Supabase/.test(await page.textContent('#statusText')) && await page.isVisible('#app') && !(await page.isVisible('#copyPanel')));
  check('footer shows who is signed in', /owner@example\.com/.test(await page.textContent('#whoLine')));
  check('the sheet link setting is hidden on the website', !(await page.isVisible('#settingsBtn')));

  // 3. Same numbers as the sheet mode (2023/24: EVA 58, WEH 47 ...)
  await page.selectOption('#seasonSel', '2023/24');
  await page.click('#tab-standings');
  const tot = await page.$$eval('#stGrid tbody tr', r => r.map(x => x.querySelector('.cd').textContent + ' ' + x.querySelector('.tot').textContent).join(', '));
  check('2023/24 drivers\' standings are the same as from the sheet', /^EVA 58, WEH 47, BIR 45, ROW 43, CAS 42, DAC 33/.test(tot), tot);

  // 4. The position chart (drivers and teams)
  check('drivers: the championship position chart is drawn with every driver', await page.isVisible('#stPos .pc-svg') && (await page.$$eval('#stPos .pc-legend .pc-chip', c => c.length)) === 7);
  const lines = await page.$$eval('#stPos .pc-team', g => g.map(x => x.dataset.pc));
  check('one line per driver', lines.length === 7, lines);
  const evaPos = await page.$eval('#stPos .pc-team[data-pc="EVA"] polyline:last-of-type', e => e.getAttribute('points').split(' ').map(p => +p.split(',')[1]));
  check('EVA: 1st after round 1 (top line), still 1st at the end', evaPos.length === 3 && evaPos[0] === Math.min(...evaPos) && evaPos[2] === evaPos[0], evaPos);
  await page.click('#stPos .pc-chip[data-pc="EVA"]'); await page.click('#stPos .pc-chip[data-pc="ROW"]');
  const cmp = await page.$$eval('#stPos .pc-cmp tbody tr', r => r.map(x => [...x.cells].map(c => c.textContent.trim()).join('|')));
  check('picking two drivers shows a compare table (now, best, worst, top half)', cmp.length === 2 && /^Evans\|1st\|1st\|1st\|3 of 3$/.test(cmp[0]) && /^Rowland\|4th\|/.test(cmp[1]), cmp);
  check('picked lines are bold, the rest faded', (await page.$$eval('#stPos .pc-on', g => g.length)) === 2 && (await page.$$eval('#stPos .pc-off', g => g.length)) === 5);
  await page.screenshot({ path: path.join(__dirname, 'race-sb-position-drivers-1280.png'), fullPage: true });
  await page.click('#stPos .pc-chip.pc-all');
  check('Show all clears the picks', (await page.$$eval('#stPos .pc-on', g => g.length)) === 0);
  await page.click('#stSub [data-st="teams"]');
  const teamChips = await page.$$eval('#stPos .pc-legend .pc-chip', c => c.map(x => x.textContent.trim()));
  check('teams: the chart has one line per team', teamChips.length === 4 && teamChips.includes('Jaguar') && teamChips.includes('Envision'), teamChips);
  await page.click('#stPos .pc-chip[data-pc="Jaguar"]');
  check('teams: compare works the same way', (await page.$$eval('#stPos .pc-cmp tbody tr', r => r.length)) === 1);
  await page.click('#stSub [data-st="manu"]');
  check('manufacturers: no position chart', !(await page.isVisible('#stPos')));
  await page.click('#stSub [data-st="drivers"]');
  check('picks are kept per table (drivers back to none picked)', (await page.$$eval('#stPos .pc-on', g => g.length)) === 0);
  await page.selectOption('#seasonSel', '2026/27');
  check('a season without two races of results says the chart starts later', /starts once two races/.test(await page.textContent('#stPos')));

  // 5. Logos from the bucket (folder Formula-E, names matched ignoring capitals and extension)
  await page.waitForFunction(() => Object.keys(window.state ? window.state.logos : {}).length || document.querySelectorAll('.tml img').length, null, { timeout: 5000 }).catch(() => {});
  await page.selectOption('#seasonSel', '2023/24'); await page.click('#stSub [data-st="teams"]');
  const logoImgs = await page.$$eval('#stGrid .tml img', i => i.map(x => x.title));
  check('team logos come from the logos bucket (Envision, jaguar -> JAGUAR.png, Porsche; Nissan missing keeps its dot)', logoImgs.sort().join() === 'Envision,Jaguar,Porsche', logoImgs);
  check('logo requests were signed in and never went to Google Drive', (await req(page)).filter(r => r.url.includes('/storage/v1/')).length >= 2 && !(await req(page)).some(r => r.url.includes('googleapis.com/drive')));
  for (const w of [360, 390, 1280]) { await page.setViewportSize({ width: w, height: 900 }); check(`no sideways scroll on standings with the chart @${w}`, (await overflow(page)) <= 0); await page.screenshot({ path: path.join(__dirname, `race-sb-standings-teams-${w}.png`), fullPage: true }); }
  await page.setViewportSize({ width: 1280, height: 900 });

  // 6. Check against the sheet (read-only)
  await page.click('#checkBtn');
  await page.waitForFunction(() => /Every row matches|differ/.test(document.getElementById('ckMsg').textContent), null, { timeout: 15000 });
  check('Check against the sheet: every row matches straight after the copy', /Every row matches/.test(await page.textContent('#ckMsg')) && (await page.$$eval('#ckLog li', l => l.length)) === 11);
  await page.click('#ckClose');

  // 7. Entering a result writes to Supabase, in the same steps as the sheet mode
  await page.selectOption('#seasonSel', '2026/27'); await page.click('#tab-races');
  const R = '.rc[data-id="2627-R01"]';
  await page.waitForSelector(R);
  if ((await page.getAttribute(`${R} [data-act="toggle"]`, 'aria-expanded')) !== 'true') await page.click(`${R} [data-act="toggle"]`);
  await page.click(`${R} [data-act="mode"][data-mode="quali"]`);
  for (const c of ['EVA', 'CAS', 'WEH', 'DAC', 'ROW', 'BIR']) await page.click(`${R} .chipb[data-code="${c}"]`);
  await page.click(`${R} [data-act="mode"][data-mode="race"]`);
  for (const c of ['CAS', 'EVA', 'WEH', 'DAC', 'ROW']) await page.click(`${R} .ur[data-code="${c}"] [data-act="place"]`);
  await page.click(`${R} .ur[data-code="BIR"] [data-act="status"][data-status="DNF"]`);
  await page.click(`${R} .pr[data-code="CAS"] [data-act="fl"]`);
  let mark = (await req(page)).length;
  await page.click(`${R} [data-act="save"]`);
  await page.waitForFunction(() => !document.querySelector('.rc[data-id="2627-R01"]').hasAttribute('data-dirty') && /Results entered/.test(document.querySelector('.rc[data-id="2627-R01"] .rc-msg').textContent), null, { timeout: 10000 });
  let w = (await req(page)).slice(mark).filter(r => r.url.includes('/rest/v1/') && r.method !== 'GET');
  check('first save is one insert into results and nothing else', w.length === 1 && w[0].method === 'POST' && /\/rest\/v1\/results$/.test(w[0].url) && w[0].body.length === 6, w.map(x => x.method + ' ' + x.url));
  const saved = Object.fromEntries((await page.evaluate(() => window.__DB.results.filter(r => r.race_id === '2627-R01'))).map(r => [r.driver, r]));
  check('saved rows hold the right values (EVA quali 1, P2, pole; CAS P1 + fastest lap; BIR DNF)', saved.EVA.quali_pos === 1 && saved.EVA.finish === 2 && saved.EVA.pole === true && saved.CAS.finish === 1 && saved.CAS.fastest_lap === true && saved.BIR.status === 'DNF' && saved.BIR.finish === null, saved.EVA);
  check('team comes from Lineups and saved_at is stamped', saved.EVA.team === 'Jaguar' && /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(saved.EVA.saved_at), saved.EVA);
  check('the card shows the result after the reload from Supabase', /Results entered/.test(await page.textContent(`${R} .rc-msg`)));
  // change one driver: only that row's changed cells go up
  if ((await page.getAttribute(`${R} [data-act="toggle"]`, 'aria-expanded')) !== 'true') await page.click(`${R} [data-act="toggle"]`);
  await page.click(`${R} [data-act="mode"][data-mode="race"]`);
  await page.click(`${R} .pr[data-code="ROW"] [data-act="rm"]`);
  mark = (await req(page)).length;
  await page.click(`${R} [data-act="save"]`);
  await page.waitForFunction(() => !document.querySelector('.rc[data-id="2627-R01"]').hasAttribute('data-dirty'), null, { timeout: 10000 });
  w = (await req(page)).slice(mark).filter(r => r.url.includes('/rest/v1/') && r.method !== 'GET');
  const rowRow = (await page.evaluate(() => window.__DB.results.find(r => r.id === '2627-R01-ROW')));
  check('removing one driver patches only that row: finish (now blank) and saved_at', w.length === 2 && w.every(x => x.method === 'PATCH' && x.url.includes('row_id=eq.' + rowRow.row_id)) && JSON.stringify(w.map(x => Object.keys(x.body)).flat().sort()) === '["finish","saved_at"]' && rowRow.finish === null, w.map(x => x.url + ' ' + JSON.stringify(x.body)));
  check('the row was kept, not deleted', (await page.evaluate(() => window.__DB.results.filter(r => r.race_id === '2627-R01').length)) === 6);

  // 8. Edit a race: only the changed cell is sent
  await page.evaluate(() => openRaceDlg('edit', raceById('2627-R03')));
  await page.fill('#rdDate', '2027-01-16');
  mark = (await req(page)).length;
  await page.click('#rdSave');
  await page.waitForFunction(() => !document.getElementById('rdDlg').open, null, { timeout: 10000 });
  w = (await req(page)).slice(mark).filter(r => r.url.includes('/rest/v1/') && r.method !== 'GET');
  check('editing a race date patches just the date', w.length === 1 && w[0].method === 'PATCH' && JSON.stringify(w[0].body) === '{"date":"2027-01-16"}', w.map(x => JSON.stringify(x.body)));
  check('the race moved in Supabase', (await page.evaluate(() => window.__DB.races.find(r => r.id === '2627-R03').date)) === '2027-01-16');

  // 9. Driver change: closes the old Lineups row and appends the new ones (patch + insert, no delete)
  const zed = await page.evaluate(() => window.__DB.lineups.find(l => l.season === '2026/27' && l.driver === 'ZED'));
  await page.click('#dcBtn');
  await page.selectOption('#dcFrom', '2'); await page.selectOption('#dcTeam', 'Nissan'); await page.selectOption('#dcOut', 'ZED');
  await page.fill('#dcFind', 'rowl'); await page.selectOption('#dcIn', 'ROW'); await page.selectOption('#dcUntil', '2'); await page.fill('#dcNote', 'Clashes with WEC');
  mark = (await req(page)).length;
  await page.click('#dcSave');
  await page.waitForFunction(() => !document.getElementById('dcDlg').open, null, { timeout: 10000 });
  w = (await req(page)).slice(mark).filter(r => r.url.includes('/rest/v1/') && r.method !== 'GET');
  const lu = await page.evaluate(() => window.__DB.lineups.slice(-2).map(l => [l.season, l.driver, l.team, l.number, l.from_round, l.to_round, l.notes]));
  check('driver change: one patch on ZED\'s own Lineups row (to_round 1), then one insert of two rows', w.length === 2 && w[0].method === 'PATCH' && w[0].url.includes('lineups?row_id=eq.' + zed.row_id) && JSON.stringify(w[0].body) === '{"to_round":1}' && w[1].method === 'POST' && w[1].body.length === 2, w.map(x => x.method + ' ' + x.url + ' ' + JSON.stringify(x.body)));
  check('driver change: stand-in row 2-2 and return row 3-open', JSON.stringify(lu) === JSON.stringify([['2026/27', 'ROW', 'Nissan', '12', 2, 2, 'Replacement for ZED: Clashes with WEC'], ['2026/27', 'ZED', 'Nissan', '12', 3, null, 'Returns after replacement']]), lu);
  check('driver change: ZED\'s regular row now ends at round 1', (await page.evaluate(id => window.__DB.lineups.find(l => l.row_id === id).to_round, zed.row_id)) === 1);
  all = await req(page);
  check('never a DELETE, and every write went to the formula_e schema', all.every(r => r.method !== 'DELETE') && all.filter(r => r.url.includes('/rest/v1/')).every(r => r.profile === 'formula_e'));

  // 10. An expired access token refreshes quietly
  const p2 = await newPage({ sheet, session: true, expired: true, dbSeed: await page.evaluate(() => window.__DB) });
  await live(p2);
  const r2s = await req(p2);
  check('an expired token is refreshed once, then the data loads', r2s.filter(r => r.url.includes('grant_type=refresh_token')).length === 1 && /Live from Supabase/.test(await p2.textContent('#statusText')));
  check('the copy panel does not show when Supabase has data', !(await p2.isVisible('#copyPanel')));
  await p2.click('#signOutBtn');
  await p2.waitForSelector('#signCard:not([hidden])');
  check('Sign out shows the card and forgets the shared session', await p2.evaluate(() => !localStorage.getItem('jcm-sb-session')));
  await p2.context().close();

  // 11. The copy refuses a sheet with duplicate ids and writes nothing
  const dupSheet = JSON.parse(JSON.stringify(sheet)); dupSheet.Results.push(dupSheet.Results[1].slice());
  const p3 = await newPage({ sheet: dupSheet, session: true });
  await p3.waitForSelector('#copyPanel:not([hidden])');
  await p3.fill('#copyLink', 'https://docs.google.com/spreadsheets/d/TESTSHEETID1234567890abcdef/edit');
  await p3.click('#copyGo');
  await p3.waitForFunction(() => /Stopped/.test(document.getElementById('copyMsg').textContent), null, { timeout: 10000 });
  check('duplicate Result ids stop the copy before anything is written', /duplicate ids: 1920-R01-EVA/.test(await p3.textContent('#copyMsg')) && (await req(p3)).every(r => r.method !== 'POST' || !r.url.includes('/rest/v1/')), await p3.textContent('#copyMsg'));
  // and a cell that isn't what its column holds
  const badSheet = JSON.parse(JSON.stringify(sheet)); badSheet.Results[1][7] = '1st';
  await p3.evaluate(s => { window.__SHEET = s; }, badSheet);
  await p3.click('#copyGo');
  await p3.waitForFunction(() => /isn.t a number/.test(document.getElementById('copyMsg').textContent), null, { timeout: 10000 });
  check('a finish of "1st" stops the copy with the row named', /Results row 2 finish holds "1st"/.test(await p3.textContent('#copyMsg')));
  await p3.context().close();

  // 12. The claude.ai copy is read-only
  const p4 = await browser.newContext().then(c => c.newPage());
  const mcpPage = `<!doctype html><html><head><meta charset="utf-8"><script>
    const SHEET = ${JSON.stringify(sheet)};
    window.claude = { use: async () => ({ async callTool(s, tool, input) { const m = input.range.match(/^'?(.+?)'?!/); return { payload: { values: (SHEET[m[1]] || []).map(r => r.map(v => v == null ? '' : String(v))) } }; } }) };
    try { localStorage.setItem('race_settings', JSON.stringify({ sheetId: 'TESTSHEETID1234567890abcdef' })); } catch (e) {}
  </script></head><body>${pageHtml}</body></html>`;
  const f4 = path.join(__dirname, 'page-race-sb-artifact.html'); fs.writeFileSync(f4, mcpPage);
  p4.on('pageerror', e => errors.push('pageerror (artifact): ' + e.message));
  await p4.goto('file://' + f4); await live(p4);
  check('claude.ai copy: read-only, says the app moved, no entry controls', /Read-only copy/.test(await p4.textContent('#statusText')) && (await p4.$$eval('[data-act="save"]', b => b.length)) === 0);
  await p4.context().close();

  check('no page errors', errors.length === 0, errors);
  for (let i = 1; i <= n; i++) try { fs.unlinkSync(path.join(__dirname, `page-race-sb-${i}.html`)); } catch (e) {}
  try { fs.unlinkSync(f4); } catch (e) {}
  await browser.close();
  const failed = checks.filter(c => !c[1]).length;
  console.log(failed ? `\n${failed} of ${checks.length} checks FAILED` : `\nALL ${checks.length} CHECKS PASSED`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
