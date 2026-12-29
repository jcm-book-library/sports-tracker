/* Sports Hub: football. One set of parts for every league; each league is an entry in LEAGUES, its fixtures are in football-games.js.
   You type the score (and, in the Premier League, the scorers). The hub checks it after full time and adds the half-time score, red cards and crowd.
   Uses the hub's own parts from index.html: store (your typing, kept on the device first), sb, readRow, box, notes; and the position chart from bbl.js.
   Its table loads on its own, so a problem here can't get in the way of the cricket. */
(() => {
'use strict';
const TB = 'football_matches', COLS = ['home_goals', 'away_goals', 'crowd', 'my_home_scorers', 'my_away_scorers'];
const REAL = ['real_home', 'real_away', 'real_ht_home', 'real_ht_away', 'real_crowd', 'home_scorers', 'away_scorers', 'home_reds', 'away_reds'];
Object.assign(LABEL, { home_goals: 'home goals', away_goals: 'away goals', crowd: 'crowd', my_home_scorers: 'home scorers', my_away_scorers: 'away scorers' });

/* ---------- the leagues ----------
   teams: code: [name, colour, logo file]. page: its address. feed: ESPN's name for the league. type: 'scorers' when the owner types those too.
   cuts: a line above this place. zones: a coloured edge from place to place. order: what splits teams on equal points.
   moved: more days than this from the first date counts as postponed (4 unless given; the Premier League moves games for television). */
/* The four leagues below the Premier League: you type scores only, the rest fills in when the league is opened. brief: one line on Today. top: a page of leading scorers.
   less: points taken off by the league. Their scores up to 30 Dec 2026 came filled in, at the owner's request (the last two numbers of each game in football-games.js). */
const EFL = { kick: 'FOOTBALL · 2026/27', word: 'Table', logos: 'england-football', type: 'score', top: true, brief: true, order: ['gd', 'f'], moved: 10, foot: '' };
const LEAGUES = [
  { comp: 'EPL', id: 'EPL27-', page: 'epl', name: 'Premier League', kick: 'FOOTBALL · 2026/27', word: 'Table', feed: 'eng.1', asked: 'jcm-sports-epl-asked', logos: 'england-football', type: 'scorers', order: ['gd', 'f'], moved: 10,
    zones: [[1, 4, 'cl', 'Champions League'], [5, 5, 'el', 'Europa League'], [18, 20, 'rel', 'Relegation']], foot: '',
    teams: { ARS: ['Arsenal', '#ef0107', 'arsenal'], AVL: ['Aston Villa', '#a3324f', 'aston-villa'], BOU: ['Bournemouth', '#d9363e', 'bournemouth'], BRE: ['Brentford', '#ff6b6b', 'brentford'], BHA: ['Brighton & Hove Albion', '#2f7de1', 'brighton'],
      CHE: ['Chelsea', '#1f4fd8', 'chelsea'], COV: ['Coventry City', '#7cc4ee', 'coventry'], CRY: ['Crystal Palace', '#7a5cc9', 'crystal-palace'], EVE: ['Everton', '#3557b7', 'everton'], FUL: ['Fulham', '#a9adb5', 'fulham'],
      HUL: ['Hull City', '#f5a12d', 'hull'], IPS: ['Ipswich Town', '#4a78d0', 'ipswich'], LEE: ['Leeds United', '#e8c70a', 'leeds'], LIV: ['Liverpool', '#c8102e', 'liverpool'], MCI: ['Manchester City', '#6cabdd', 'man-city'],
      MUN: ['Manchester United', '#e03a2f', 'man-utd'], NEW: ['Newcastle United', '#8a8f98', 'newcastle'], NFO: ['Nottingham Forest', '#e2445c', 'nottingham-forest'], SUN: ['Sunderland', '#f0524f', 'sunderland'], TOT: ['Tottenham Hotspur', '#8e9cc9', 'tottenham'] } },
  { ...EFL, comp: 'ECH', id: 'ECH27-', page: 'championship', name: 'Championship', feed: 'eng.2', asked: 'jcm-sports-ech-asked', less: { SOU: 4 },
    zones: [[1, 2, 'cl', 'Promotion'], [3, 8, 'el', 'Play-offs'], [22, 24, 'rel', 'Relegation']],
    teams: { BIR: ['Birmingham City', '#2f6fe0', 'birmingham-city'], BLA: ['Blackburn Rovers', '#4b8fe8', 'blackburn-rovers'], BOL: ['Bolton Wanderers', '#8fa3c4', 'bolton-wanderers'], BRC: ['Bristol City', '#e23b3b', 'bristol-city'], BUR: ['Burnley', '#9c3a5e', 'burnley'], CAR: ['Cardiff City', '#1f62d0', 'cardiff-city'], CHA: ['Charlton Athletic', '#f0453f', 'charlton-athletic'], DER: ['Derby County', '#a9adb5', 'derby-county'], LIN: ['Lincoln City', '#d9404a', 'lincoln-city'], MID: ['Middlesbrough', '#e0312f', 'middlesbrough'], MIL: ['Millwall', '#3a5fb0', 'millwall'], NOR: ['Norwich City', '#f2dc1e', 'norwich-city'], POR: ['Portsmouth', '#3b6fd6', 'portsmouth'], PNE: ['Preston North End', '#b9c3d6', 'preston-north-end'], QPR: ['Queens Park Rangers', '#4a86e0', 'queens-park-rangers'], SHU: ['Sheffield United', '#ec4a4a', 'sheffield-united'], SOU: ['Southampton', '#dc3545', 'southampton'], STK: ['Stoke City', '#e8505b', 'stoke-city'], SWA: ['Swansea City', '#8e949e', 'swansea-city'], WAT: ['Watford', '#fbe122', 'watford'], WBA: ['West Bromwich Albion', '#5a7bd0', 'west-bromwich-albion'], WHU: ['West Ham United', '#a34a63', 'west-ham-united'], WOL: ['Wolverhampton Wanderers', '#fdb913', 'wolverhampton-wanderers'], WRE: ['Wrexham', '#e5383b', 'wrexham'] } },
  { ...EFL, comp: 'EL1', id: 'EL127-', page: 'league-one', name: 'League One', feed: 'eng.3', asked: 'jcm-sports-el1-asked',
    zones: [[1, 2, 'cl', 'Promotion'], [3, 6, 'el', 'Play-offs'], [21, 24, 'rel', 'Relegation']],
    teams: { WIM: ['AFC Wimbledon', '#3f6fe0', 'afc-wimbledon'], BAR: ['Barnsley', '#e0393e', 'barnsley'], BLP: ['Blackpool', '#ff7f2a', 'blackpool'], BRA: ['Bradford City', '#d99a2b', 'bradford-city'], BRO: ['Bromley', '#8d939c', 'bromley'], BRT: ['Burton Albion', '#f4d21f', 'burton-albion'], CAM: ['Cambridge United', '#f0b323', 'cambridge-united'], DON: ['Doncaster Rovers', '#e4433f', 'doncaster-rovers'], HUD: ['Huddersfield Town', '#4a96e6', 'huddersfield-town'], LEI: ['Leicester City', '#2f62d8', 'leicester-city'], LEY: ['Leyton Orient', '#d8323c', 'leyton-orient'], LUT: ['Luton Town', '#f78f1e', 'luton-town'], MAN: ['Mansfield Town', '#f2c81a', 'mansfield-town'], MKD: ['MK Dons', '#b8a06a', 'mk-dons'], NCO: ['Notts County', '#a7abb3', 'notts-county'], OXF: ['Oxford United', '#e6c619', 'oxford-united'], PET: ['Peterborough United', '#3d7de0', 'peterborough-united'], PLY: ['Plymouth Argyle', '#2f9e6e', 'plymouth-argyle'], REA: ['Reading', '#3f74d8', 'reading'], SHW: ['Sheffield Wednesday', '#4b84e6', 'sheffield-wednesday'], STE: ['Stevenage', '#e25555', 'stevenage'], STO: ['Stockport County', '#5a8ff0', 'stockport-county'], WIG: ['Wigan Athletic', '#2f78e0', 'wigan-athletic'], WYC: ['Wycombe Wanderers', '#7cb8e8', 'wycombe-wanderers'] } },
  { ...EFL, comp: 'EL2', id: 'EL227-', page: 'league-two', name: 'League Two', feed: 'eng.4', asked: 'jcm-sports-el2-asked',
    zones: [[1, 3, 'cl', 'Promotion'], [4, 7, 'el', 'Play-offs'], [23, 24, 'rel', 'Relegation']],
    teams: { ACC: ['Accrington Stanley', '#e23a3a', 'accrington-stanley'], BAR: ['Barnet', '#f5a01f', 'barnet'], BRR: ['Bristol Rovers', '#4a86e0', 'bristol-rovers'], CHT: ['Cheltenham Town', '#e5484d', 'cheltenham-town'], CHF: ['Chesterfield', '#4f7fe0', 'chesterfield'], COL: ['Colchester United', '#3f7bd8', 'colchester-united'], CRA: ['Crawley Town', '#dc3a34', 'crawley-town'], CRE: ['Crewe Alexandra', '#ea5455', 'crewe-alexandra'], EXE: ['Exeter City', '#d93b4b', 'exeter-city'], FLE: ['Fleetwood Town', '#ee4a4a', 'fleetwood-town'], GIL: ['Gillingham', '#3a70dc', 'gillingham'], GRI: ['Grimsby Town', '#9ba1ab', 'grimsby-town'], NPC: ['Newport County', '#f3b61f', 'newport-county'], NOR: ['Northampton Town', '#a14463', 'northampton-town'], OLD: ['Oldham Athletic', '#4c8df0', 'oldham-athletic'], PTV: ['Port Vale', '#e8b53a', 'port-vale'], ROC: ['Rochdale', '#5570c9', 'rochdale'], ROT: ['Rotherham United', '#e0404a', 'rotherham-united'], SAL: ['Salford City', '#e6503c', 'salford-city'], SHR: ['Shrewsbury Town', '#f0c420', 'shrewsbury-town'], SWI: ['Swindon Town', '#e43f46', 'swindon-town'], TRA: ['Tranmere Rovers', '#a9bddb', 'tranmere-rovers'], WAL: ['Walsall', '#dd3b55', 'walsall'], YOR: ['York City', '#e14b43', 'york-city'] } },
  { ...EFL, comp: 'ENL', id: 'ENL27-', page: 'national-league', name: 'National League', feed: 'eng.5', asked: 'jcm-sports-enl-asked',
    zones: [[1, 1, 'cl', 'Promotion'], [2, 7, 'el', 'Play-offs'], [21, 24, 'rel', 'Relegation']],
    teams: { FYL: ['AFC Fylde', '#8fb7ee', 'afc-fylde'], HOR: ['AFC Hornchurch', '#d8433f', 'afc-hornchurch'], ALD: ['Aldershot Town', '#e2473f', 'aldershot-town'], ALT: ['Altrincham', '#e8504a', 'altrincham'], BRW: ['Barrow', '#4a86e6', 'barrow'], BOW: ['Boreham Wood', '#a9adb5', 'boreham-wood'], BOS: ['Boston United', '#f2a61d', 'boston-united'], CRL: ['Carlisle United', '#3f7ee6', 'carlisle-united'], EAS: ['Eastleigh', '#4f97e0', 'eastleigh'], HAL: ['FC Halifax Town', '#3b6bd6', 'fc-halifax-town'], FGR: ['Forest Green Rovers', '#7ed321', 'forest-green-rovers'], GAT: ['Gateshead', '#8f959f', 'gateshead'], HGT: ['Harrogate Town', '#f4d01c', 'harrogate-town'], HPL: ['Hartlepool United', '#4d8fe8', 'hartlepool-united'], KID: ['Kidderminster Harriers', '#dd3f44', 'kidderminster-harriers'], SCU: ['Scunthorpe United', '#9a4a68', 'scunthorpe-united'], SOL: ['Solihull Moors', '#f0c52a', 'solihull-moors'], SOU: ['Southend United', '#3a63c8', 'southend-united'], SUT: ['Sutton United', '#e6b02e', 'sutton-united'], TAM: ['Tamworth', '#e34545', 'tamworth'], WEA: ['Wealdstone', '#5b8def', 'wealdstone'], WOK: ['Woking', '#e0393c', 'woking'], WOR: ['Worthing', '#ef4444', 'worthing'], YEO: ['Yeovil Town', '#2fa866', 'yeovil-town'] } },
  { comp: 'ALM', id: 'ALM27-', page: 'aleague', name: 'A-League Men', kick: 'FOOTBALL · 2026/27', word: 'Ladder', feed: 'aus.1', asked: 'jcm-sports-al-asked', logos: 'a-league', type: 'score', order: ['gd', 'f', 'w'], cut: 6, foot: 'Top six make the finals.', postponed: [6],
    teams: { ADL: ['Adelaide United', '#e8382f', 'Adelaide'], AKL: ['Auckland FC', '#2a5bff', 'Auckland'], BRI: ['Brisbane Roar', '#f58220', 'Brisbane'], CCM: ['Central Coast Mariners', '#ffd200', 'Central Coast'],
  MAC: ['Macarthur FC', '#b8965a', 'Macarthur'], MCY: ['Melbourne City', '#8cc4ea', 'Melbourne City'], MVC: ['Melbourne Victory', '#3558a8', 'Melbourne Victory'], NEW: ['Newcastle Jets', '#c8102e', 'Newcastle'],
  PER: ['Perth Glory', '#7d4fb5', 'Perth'], SYD: ['Sydney FC', '#3f8fe0', 'Sydney FC'], WEL: ['Wellington Phoenix', '#e9d700', 'Wellington'], WSW: ['Western Sydney Wanderers', '#d2203a', 'Western Sydney'] } }
];
const DB = { ready: false, v5: LS.get('jcm-sports-fb5', false), loading: false, problem: '' };
/* Melbourne date and time, some minutes ago, written so it can be compared with a kick-off */
const clock = (min = 0) => new Date(Date.now() - min * 6e4).toLocaleString('sv-SE', { timeZone: 'Australia/Melbourne' }).slice(0, 16);
const kick = g => `${g.date} ${g.start_time || '00:00'}`;
const have = () => Object.keys(store.rows).some(k => k.startsWith(TB + '|'));
/* Kept on the device without the blanks, so 2,700 games take little room there. */
const NOKEEP = new Set(['row_id', 'user_id', 'comp', 'season']), slim = r => Object.fromEntries(Object.entries(r).filter(([k, v]) => v != null && !NOKEEP.has(k)));
const keep = l => { for (const r of l || []) { const k = rowKey(TB, r), had = store.rows[k]; if (!had || !(Date.parse(had.updated_at) > Date.parse(r.updated_at))) store.rows[k] = slim(r); } store.keepRows(); };

/* ---------- reading goal scorers ----------
   Websites all write them differently, so this reads the text as a stream of names, minutes and marks (pen, own goal), whatever is around them:
   Haaland 12, 45+2p · Erling Haaland (12', 45'+2' PEN) · 12' Haaland · a name on one line and the minute on the next · 1-0 Haaland 12' (Foden) */
const plainName = t => String(t || '').toLowerCase().replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ł/g, 'l').replace(/[đð]/g, 'd').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f'’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const CLUBS = new Set(LEAGUES.flatMap(l => Object.entries(l.teams).flatMap(([c, t]) => [c, t[0], t[0] + ' FC', t[2].replace(/-/g, ' ')])).map(plainName));
const SKIP = /^(goals?|goal ?scorers?|scorers?|home|away|ht|ft|half ?time|full ?time)\s*:?$/i, CARD = /\b(red|yellow) cards?\b|\bsent off\b|\bsecond yellow\b|\u{1F7E5}|\u{1F7E8}/iu;
const TAGS = { pen: 'pen', pens: 'pen', penalty: 'pen', pk: 'pen', p: 'pen', og: 'og', o: 'og', own: 'og' };
/* The BBC repeats each goal in words made for screen readers: Y. Tielemans (47')Goal 47 minutes. The words go when that minute is already there; an own goal or penalty said only in the words is kept. */
const SPOKEN = /,?\s*\b(own goal|penalty(?: goal)?|goal)\s+(\d{1,3})\s+minutes?(?:\s+plus\s+(\d{1,2}))?/gi;
const unspoken = text => {
  const bare = text.replace(SPOKEN, ' '), at = (m, x) => new RegExp(`(?<!\\d)${m}(?!\\d)'?${x ? `\\s*\\+\\s*${x}(?!\\d)` : "(?!\\s*\\+)"}'?`);
  return text.split('\n').map(line => {
    const said = []; let out = line.replace(SPOKEN, (all, kind, m, x) => { if (!at(m, x).test(bare)) return all; said.push([kind, m, x]); return ' '; });
    for (const [kind, m, x] of said) if (!/^goal/i.test(kind)) out = out.replace(new RegExp(at(m, x).source + '(?!\\s*(?:p|pens?|penalty|og|own)\\b)', 'i'), t => t + (/^own/i.test(kind) ? ' og' : ' pen'));
    return out;
  }).join('\n');
};
const seenText = new Map();
function readScorers(text) {
  const key = String(text || ''), had = seenText.get(key); if (had) return had;
  const goals = [], bad = [], all = [];
  for (const raw of unspoken(key.replace(/[’′‘`´]/g, "'")).split(/\r?\n|;/)) {
    if (CARD.test(raw)) continue;
    const line = raw.replace(/\p{Extended_Pictographic}|\uFE0F/gu, ' ').replace(/\b(assist(ed)?( by)?|assists?)\b.*?(?=[)\]]|$)/gi, ' ')
      .replace(/^\s*\d{1,2}[.)]\s+(?=\D)/, '').replace(/(\d{1,3})\s*'?\s*\+\s*(\d{1,2})/g, '$1+$2').replace(/(^|[\s(\[])\d{1,2}\s*[-–:]\s*\d{1,2}(?=[\s)\]]|$)/g, '$1 ')
      .replace(/\bown[\s-]goals?\b/gi, ' og ').replace(/\bo\.\s?g\.?/gi, ' og ')
      .replace(/[(\[]([^)\]]*)[)\]]/g, (m, x) => { const t = x.trim(); return /\d/.test(t) ? ` ${x} ` : /^(pens?|penalty|pk|p|og|o)\.?$/i.test(t) ? ` \u0001${TAGS[t.toLowerCase().replace('.', '')]} ` : ' '; });   // words in brackets are the assist
    if (!line.trim() || SKIP.test(line.trim()) || CLUBS.has(plainName(line))) continue;
    // minute (with a p or og stuck to it) | mark | separator | name
    const re = /(\d{1,3})(?:\+(\d{1,2}))?\s*(?:'|min(?:ute)?s?\b|th\b|st\b|nd\b|rd\b)*((?:pens?|pk|p|og)\b|\s*(?:pens?|pk|og|p(?!\.|'|\s+\p{L}))\b)?|\u0001(pen|og)|\b(pens?|penalty|pk|og)\b\.?|([,&\/|•·]|\s[-–—]\s|\band\b)|((?:\p{L}|(?<=\p{L})')[\p{L}\p{M}'.-]*(?:\s+(?!(?:and|pens?|penalty|pk|og)\b)\p{L}[\p{L}\p{M}'.-]*)*)/giu;
    let m, n = 0; const toks = [];
    while ((m = re.exec(line))) {
      if (m[1] != null) { toks.push({ k: 'min', min: +m[1], extra: +m[2] || 0, tag: m[3] ? TAGS[m[3].trim().toLowerCase()] : '' }); n++; }
      else if (m[4] || m[5]) toks.push({ k: 'tag', tag: m[4] || TAGS[m[5].toLowerCase()] });
      else if (m[6]) toks.push({ k: 'sep' }); else if (m[7] && /\p{L}{2}/u.test(m[7])) { toks.push({ k: 'name', name: m[7].replace(/[\s.-]+$/, '').replace(/\s+/g, ' ') }); n++; }
    }
    if (!n) { bad.push(raw.trim()); continue; }
    toks.forEach(t => { t.raw = raw.trim(); }); all.push(...toks, { k: 'eol' });
  }
  const first = all.find(t => t.k === 'min' || t.k === 'name'), early = first && first.k === 'min';   // minute first, or name first
  const put = (name, t, tag) => { if (t && t.min > 130) { if (!bad.includes(t.raw)) bad.push(t.raw); return null; } const g = { name, min: t ? t.min : null, extra: t ? t.extra : 0, type: (t && t.tag) || tag || 'goal' }; goals.push(g); return g; };
  let who = null, mins = [], pend = '', last = null;
  const flush = () => { if (early) { mins.forEach(t => { if (!bad.includes(t.raw)) bad.push(t.raw); }); mins = []; } else if (who && !who.used) put(who.name, null, pend || who.tag); pend = ''; };
  for (const t of all) {
    if (early) {   // 12' Haaland (pen)
      if (t.k === 'min') { last = null; mins.push(t); } else if (t.k === 'name') { if (mins.length) { for (const x of mins) last = put(t.name, x, pend); mins = []; pend = ''; } else last = put(t.name, null, pend); }
      else if (t.k === 'tag') { if (last) last.type = t.tag; else if (mins.length) mins[mins.length - 1].tag = t.tag; else pend = t.tag; } else if (t.k === 'eol') last = null;
    } else if (t.k === 'name') { flush(); who = { name: t.name, used: false }; last = null; }
    else if (t.k === 'min') { if (!who) { bad.push(t.raw); continue; } last = put(who.name, t, pend); who.used = true; pend = ''; }
    else if (t.k === 'tag') { if (last) { last.type = t.tag; last = null; } else pend = t.tag; }
  }
  flush();
  const out = { goals, bad }; if (seenText.size > 3000) seenText.clear(); seenText.set(key, out); return out;
}
const minText = g => g.min == null ? '' : ` ${g.min}${g.extra ? '+' + g.extra : ''}'`;
const goalText = g => g.name + minText(g) + (g.type === 'pen' ? ' (pen)' : g.type === 'og' ? ' (OG)' : '');
const tidyScorers = text => { const r = readScorers(text); return r.bad.length ? null : r.goals.map(goalText).join('\n'); };
/* The same player? Haaland, E. Haaland and Erling Haaland are; so is one slip of the finger in a longer name. */
const slip = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
function samePlayer(a, b) {
  let x = plainName(a).split(' ').filter(Boolean), y = plainName(b).split(' ').filter(Boolean); if (!x.length || !y.length) return false; if (x.join('') === y.join('')) return true; if (x.length > y.length) [x, y] = [y, x];
  let real = 0; const left = [...y];
  for (const w of x) { const i = left.findIndex(v => v === w || (w.length >= 5 && v.length >= 5 && slip(v, w) <= (w.length > 8 ? 2 : 1))), j = i >= 0 ? i : left.findIndex(v => (w.length === 1 || v.length === 1) && v[0] === w[0]); if (j < 0) return false; if (i >= 0 && w.length > 1) real++; left.splice(j, 1); }
  return real > 0;
}
/* What was typed, next to what is listed: each goal finds its match, then says what is different. A minute either way is fine, sites differ. */
function compareGoals(typed, real) {
  const left = [...real], out = typed.map(g => ({ ...g })), at = g => g.min + g.extra, take = (g, f) => { if (g.real) return; const i = left.findIndex(f); if (i >= 0) g.real = left.splice(i, 1)[0]; };
  const near = (g, r) => g.min != null && r.min != null && (Math.abs(at(g) - at(r)) <= 1 || (g.min === r.min && Math.abs(g.extra - r.extra) <= 1) || (g.min === r.min && !g.extra));
  out.forEach(g => take(g, r => samePlayer(g.name, r.name) && near(g, r))); out.forEach(g => take(g, r => samePlayer(g.name, r.name)));
  out.forEach(g => { if (g.real && g.min != null && g.real.min != null && !near(g, g.real)) g.flag = `${g.name}${minText(g)}: listed at${minText(g.real)}`; });
  out.forEach(g => { if (g.real) return; take(g, r => near(g, r)); if (g.real) { g.flag = `${g.name}${minText(g)}: listed as ${g.real.name}`; g.other = true; } else g.flag = `${g.name}${minText(g)}: not listed`; });
  out.forEach(g => { if (g.real && !g.flag && (g.type === 'og') !== (g.real.type === 'og')) g.flag = `${g.name}${minText(g)}: ${g.real.type === 'og' ? 'listed as an own goal' : 'not listed as an own goal'}`; });
  return out;
}

/* ---------- loading ---------- */
async function load() {
  if (DB.loading || !store.uid || !sb.signedIn()) return;
  DB.loading = true; const uid = store.uid;
  try {
    let l = await pull(TB);
    const got = new Set(l.map(m => m.id)); let added = false;
    for (const c of LEAGUES) { const miss = c.games.filter(g => !got.has(g.id)).map(g => ({ ...g, ...c.filled[g.id] })); if (miss.length) { added = true; await sb.api(TB + '?on_conflict=user_id,id', { method: 'POST', body: miss, prefer: 'resolution=ignore-duplicates,return=minimal' }); } }   // new games only: a game already there is never touched
    if (added) l = await pull(TB);
    if (store.uid === uid) { keep(l); DB.ready = true; DB.v5 = !!l[0] && 'my_home_scorers' in l[0]; LS.set('jcm-sports-fb5', DB.v5); DB.problem = ''; }   // v5: script 05 has been run
  } catch (e) { DB.problem = e && e.code === 'sb_signin' ? 'signin' : notReady(e) || 'offline'; }
  DB.loading = false; paint();
  if (DB.ready && !DB.problem) for (const c of ALL) if (!c.cfg.brief || c.seen()) { c.check(); c.logos(); }
}
for (const c of LEAGUES) {
  const { venues, games, post = [] } = window.HubGames[c.comp], late = new Set([...(c.postponed || []), ...post]); c.filled = {};
  c.games = games.map(([n, matchday, date, start_time, home, away, v, espn_event]) => ({ id: c.id + String(n).padStart(3, '0'), comp: c.comp, matchday, date, start_time, home, away, venue: venues[v], postponed: late.has(n), espn_event }));
  if (c.brief) games.forEach((g, i) => { c.filled[c.games[i].id] = { home_goals: g[8] ?? null, away_goals: g[9] ?? null }; });
}

/* ---------- one league ---------- */
function league(cfg) {
const T = cfg.teams, tn = c => (T[c] || [])[0] || c || '', GAMES = cfg.games;
const A = { checking: false, on: '', md: 0, all: false, top: false, sel: [], auto: '', mine: '', logos: {}, logosFor: '', seen: false };
/* The lower leagues fetch their details and logos the first time they are opened. */
const look = () => { if (A.seen) return; A.seen = true; if (DB.ready && !DB.problem) setTimeout(() => { check(); logos(); }, 0); };
const onPage = () => state.page === cfg.page || state.page.startsWith(cfg.page + '-');
const typing = (k, col) => { const el = document.activeElement; return !!el && el.dataset && el.dataset.key === k && el.dataset.col === col; };
/* After full time: the real result, to check yours against. Asked by month, and only when something is missing.
   Saved in columns of its own, so what you typed is never touched. */
const months = g => [14, 16].map(h => new Date(Date.parse(`${g.date}T${g.start_time || '12:00'}Z`) - h * 36e5).toISOString().slice(0, 7).replace('-', ''));
async function check() {
  if (A.checking || !DB.ready) return;
  const l = rows(), done = clock(110), week3 = clock(21 * 1440), soon = clock(-14 * 1440), late = l.filter(g => g.real_home == null && kick(g) < done);
  const want = new Map(), ask = (ms, wait) => ms.forEach(m => want.set(m, Math.min(want.get(m) ?? Infinity, wait)));
  late.forEach(g => ask(months(g), 2 * 6e4)); if (late.length) ask(months({ date: clock().slice(0, 10), start_time: clock().slice(11) }), 2 * 6e4);   // moved to a later month?
  l.forEach(g => { if ((g.real_home != null && g.real_crowd == null && kick(g) > week3) || (g.real_home == null && kick(g) >= done && kick(g) < soon)) ask(months(g), 12 * 36e5); });
  const at = LS.get(cfg.asked, {}), go = [...want].filter(([m, wait]) => !(Date.now() - at[m] < wait)).map(([m]) => m);
  if (!go.length) return;
  A.checking = true; const uid = store.uid;
  try {
    const send = [];
    for (const m of go) {
      const r = await xfetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${cfg.feed}/scoreboard?dates=${m}&limit=200`); if (!r.ok) continue;
      const ev = (await r.json()).events || []; at[m] = Date.now();
      for (const e of ev) { const g = l.find(x => x.espn_event === String(e.id)), n = g && facts(g, e); if (n) send.push(n); }
    }
    if (store.uid === uid && send.length) keep(await sb.api(TB + '?on_conflict=user_id,id', { method: 'POST', body: [...new Map(send.map(r => [r.id, r])).values()], prefer: 'resolution=merge-duplicates,return=representation' }));
    LS.set(cfg.asked, at);
  } catch (e) { /* the scores can still be typed; it asks again next time */ }
  A.checking = false; paint();
}
/* One game from the results feed, or null when nothing is new. A blank never replaces something already known. */
function facts(g, e) {
  const c = (e.competitions || [])[0]; if (!c) return null;
  const st = (c.status || e.status || {}).type || {}, side = s => (c.competitors || []).find(x => x.homeAway === s), h = side('home'), a = side('away'), n = { id: g.id, date: g.date, start_time: g.start_time, postponed: !!g.postponed };
  if (!h || !a) return null;
  for (const k of REAL) n[k] = g[k] ?? null;
  if (e.date && c.timeValid !== false) {
    const [d, t] = new Date(e.date).toLocaleString('sv-SE', { timeZone: 'Australia/Melbourne' }).split(' ');
    n.date = d; n.start_time = t.slice(0, 5); const was = GAMES.find(x => x.id === g.id); if (was && Math.abs(Date.parse(d) - Date.parse(was.date)) > (cfg.moved || 4) * 864e5) n.postponed = true;   // a few days either way is only television
  }
  if (/POSTPONED/.test(st.name || '')) n.postponed = true;
  if (st.completed && /FULL_TIME|FINAL/.test(st.name || '') && /^\d+$/.test(h.score) && /^\d+$/.test(a.score)) {
    n.real_home = +h.score; n.real_away = +a.score; if (c.attendance > 0) n.real_crowd = c.attendance;
    const goals = [[], []], reds = [[], []], ht = [0, 0];
    for (const x of c.details || []) {
      const s = x.team && String(x.team.id) === String(h.team.id) ? 0 : 1, p = (x.athletesInvolved || [])[0] || {}, m = String((x.clock || {}).displayValue || '').replace(/'/g, ''), who = `${((cfg.type === 'scorers' || cfg.top) && p.displayName) || p.shortName || p.displayName || 'Unknown'} ${m}'`;
      if (x.redCard && p.displayName) reds[s].push(who);   // no name: a coach, not a player
      if (x.scoringPlay && !x.shootout) { goals[s].push(who + (x.ownGoal ? ' (OG)' : x.penaltyKick ? ' (pen)' : '')); if (parseInt(m, 10) <= 45) ht[s]++; }
    }
    // Only when the list explains the whole score: a half-filled list would give a wrong half-time score.
    if (goals[0].length === n.real_home && goals[1].length === n.real_away) { n.home_scorers = goals[0].join('; ') || null; n.away_scorers = goals[1].join('; ') || null; [n.real_ht_home, n.real_ht_away] = ht; }
    if (reds[0].length) n.home_reds = reds[0].join('; '); if (reds[1].length) n.away_reds = reds[1].join('; ');
  }
  return Object.keys(n).some(k => (n[k] ?? null) !== (g[k] ?? null)) ? n : null;
}
/* Club logos from the private Supabase bucket "logos". The colour dots stay until a file is there. */
async function logos() {
  if (A.logosFor === store.uid) return; A.logosFor = store.uid;
  try {
    const h = { apikey: SB.key, Authorization: 'Bearer ' + await sb.token() }, r = await xfetch(`${SB.url}/storage/v1/object/list/logos`, { method: 'POST', headers: { ...h, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: cfg.logos, limit: 500, offset: 0 }) });
    const files = r.ok ? await r.json() : []; if (!Array.isArray(files)) return;
    await Promise.all(Object.keys(T).map(async c => {
      const f = files.find(x => x.id && /\.(png|svg|webp)$/i.test(x.name) && [...(cfg.brief ? [] : [c]), T[c][2], T[c][0]].some(n => plainName(n) === plainName(x.name.replace(/\.\w+$/, '')))); if (!f) return;
      const x = await xfetch(`${SB.url}/storage/v1/object/authenticated/logos/${cfg.logos}/${encodeURIComponent(f.name)}`, { headers: h }); if (x.ok) A.logos[c] = URL.createObjectURL(await x.blob());
    }));
    paint();
  } catch (e) { A.logosFor = ''; }
}

/* ---------- the season, worked out ---------- */
const rows = () => GAMES.map(g => ({ ...g, ...(store.rows[keyOf(TB, g.id)] || {}) }));
function season() {
  const q = store.q(), now = clock(110);
  return rows().map(g => {
    const r = { ...g, ...readRow(TB, [g.id], COLS, q) }; r.in = r.home_goals != null && r.away_goals != null; r.real = g.real_home != null;
    r.wrong = r.in && r.real ? [r.home_goals !== g.real_home, r.away_goals !== g.real_away] : [false, false]; r.off = r.wrong[0] || r.wrong[1]; r.warn = [];
    if (cfg.type === 'scorers' && r.in) { r.S = ['home', 'away'].map((_, i) => scorers(r, i)); r.warn = r.S.flatMap(x => x.warn); }
    r.owed = !r.in && (r.real || (kick(g) < now && !g.postponed)); return r;
  }).sort((a, b) => a.matchday - b.matchday || kick(a).localeCompare(kick(b)) || a.id.localeCompare(b.id));
}
const starts = l => { const s = {}; for (const g of l) if (!g.postponed && (!s[g.matchday] || g.date < s[g.matchday])) s[g.matchday] = g.date; return s; };
/* Points, goal difference, goals for (then wins, in the A-League), then the games between the two sides. */
function ladder(list) {
  const L = Object.fromEntries(Object.keys(T).map(c => [c, { c, p: 0, w: 0, d: 0, l: 0, f: 0, a: 0, pts: -((cfg.less || {})[c] || 0), run: [] }])), h2h = {};
  for (const g of list) if (g.in && g.stage !== 'Final') for (const [x, y, f, a] of [[g.home, g.away, g.home_goals, g.away_goals], [g.away, g.home, g.away_goals, g.home_goals]]) {
    const t = L[x], pts = f > a ? 3 : f === a ? 1 : 0, k = h2h[x + y] || (h2h[x + y] = { p: 0, d: 0 }); t.p++; t.f += f; t.a += a; t.pts += pts; t[f > a ? 'w' : f === a ? 'd' : 'l']++; k.p += pts; k.d += f - a; t.run.push([kick(g), f > a ? 'W' : f === a ? 'D' : 'L']);
  }
  const v = (x, y, k) => (h2h[x + y] || { p: 0, d: 0 })[k];
  return Object.values(L).sort((x, y) => y.pts - x.pts || (y.f - y.a) - (x.f - x.a) || y.f - x.f || (cfg.order.includes('w') ? y.w - x.w : 0) || v(y.c, x.c, 'p') - v(x.c, y.c, 'p') || v(y.c, x.c, 'd') - v(x.c, y.c, 'd') || tn(x.c).localeCompare(tn(y.c)));
}
/* A postponed game counts from the matchday it was really played in. */
function steps(list) {
  const s = starts(list), days = Object.keys(s).map(Number).sort((a, b) => a - b), when = g => g.postponed ? Math.max(g.matchday, ...days.filter(m => s[m] <= g.date)) : g.matchday, last = Math.max(0, ...list.filter(g => g.in).map(when));
  return days.filter(m => m <= last).map(m => ({ label: String(m), tip: 'Matchday ' + m, order: ladder(list.filter(g => when(g) <= m)).map(t => t.c) }));
}

/* One side's scorers: what you typed, checked; or, when you left them out, the listed ones (green). The game you have just typed waits for you first. */
function scorers(g, i) {
  const s = ['home', 'away'][i], col = `my_${s}_scorers`, n = g[s + '_goals'], raw = g.raw[col] || '', known = g['real_' + s] != null && (g['real_' + s] === 0 || !!g[s + '_scorers']), real = known ? readScorers(g[s + '_scorers']).goals : [];
  const x = { s, col, n, raw, known, real, list: [], warn: [], fill: false, busy: typing(g.key, col), ask: false, mine: A.mine === g.id };   // Type my own opens both sides, so Tab runs home, away, next game
  if (raw.trim()) {
    const r = readScorers(raw), nm = tn(g[s]); x.list = known ? compareGoals(r.goals, real) : r.goals;
    if (!x.busy) { r.bad.forEach(b => x.warn.push(`Can’t read “${b}”`)); if (r.goals.length !== n) x.warn.push(`${nm}: ${plural(r.goals.length, 'scorer')} for ${plural(n, 'goal')}`); x.list.forEach(v => { if (v.flag) x.warn.push(v.flag); }); }
  } else if (known && real.length) { if (x.mine || (A.auto === g.id && state.page === cfg.page)) x.ask = true; else { x.fill = true; x.list = real.map(v => ({ ...v, real: v })); } }
  return x;
}
/* Goals by player, from what you typed and what was filled in. Own goals don't count. */
function topScorers(list) {
  const P = new Map(), clubGames = {}, known = {};
  for (const g of list) for (const s of ['home', 'away']) for (const r of readScorers(g.in ? g[s + '_scorers'] : '').goals) if (r.type !== 'og') (known[g[s]] || (known[g[s]] = new Set())).add(r.name);
  for (const g of [...list].filter(x => x.in).sort((a, b) => kick(a).localeCompare(kick(b)))) for (const [i, s] of ['home', 'away'].entries()) {
    const c = g[s]; (clubGames[c] || (clubGames[c] = [])).push(g.id);
    for (const v of g.S ? g.S[i].list : readScorers(g[s + '_scorers']).goals.map(x => ({ ...x, real: x }))) {
      const r = v.real && !v.other ? v.real : null; if (v.type === 'og' || (r && r.type === 'og')) continue;
      const like = r ? [] : [...(known[c] || [])].filter(n => samePlayer(n, v.name)), name = r ? r.name : like.length === 1 ? like[0] : v.name, k = plainName(name);
      const p = P.get(k) || { name, goals: 0, pens: 0, at: {} }; p.club = c; p.goals++; if (v.type === 'pen' || (r && r.type === 'pen')) p.pens++; p.at[g.id] = (p.at[g.id] || 0) + 1; P.set(k, p);
    }
  }
  const l = [...P.values()].sort((a, b) => b.goals - a.goals || a.pens - b.pens || a.name.localeCompare(b.name));
  l.forEach((p, i) => { p.rank = i && l[i - 1].goals === p.goals ? l[i - 1].rank : i + 1; p.last = (clubGames[p.club] || []).slice(-5).map(id => p.at[id] || 0); });
  return l;
}

/* ---------- drawing ---------- */
const mark = c => A.logos[c] ? `<img class="lg" src="${esc(A.logos[c])}" alt="">` : `<i class="dot" style="background:${(T[c] || [])[1] || 'var(--axis)'}"></i>`;
const day = (d, o) => new Date(d + 'T12:00:00').toLocaleDateString('en-AU', o).replace(',', '');
const goals = (g, s) => box(g, s + '_goals', `${tn(g[s])} goals, matchday ${g.matchday}`, 'n b' + (g.wrong[s === 'home' ? 0 : 1] ? ' bad' : ''), `inputmode="numeric" maxlength="2" ${DB.ready || have() ? '' : 'disabled'}`);
const scMine = (g, x) => `<button class="lnk sm" data-act="fbmine" data-id="${esc(g.id)}" data-v="${x.s}" tabindex="-1">Type my own</button>`;
const scBox = (g, x) => x.n === 0 && !x.raw ? '<p class="q">No goals</p>' : x.fill ? `<div class="fillin" title="Filled in for you">${x.list.map(v => `<p>${esc(goalText(v))}</p>`).join('')}</div>${scMine(g, x)}` : !x.raw && !x.mine ? scMine(g, x)
  : `<textarea class="f sgt${x.warn.length || g.clash.some(c => c.col === x.col) ? ' bad' : ''}" data-key="${esc(g.key)}" data-col="${x.col}" rows="${Math.max(2, x.n, x.raw.split('\n').length)}" aria-label="${esc(tn(g[x.s]))} scorers" placeholder="Haaland 12, 45+2p" spellcheck="false" autocapitalize="words" ${DB.v5 ? '' : 'disabled'}>${esc(x.raw)}</textarea>${x.busy && x.list.length ? `<p class="q">${x.list.length} of ${x.n}</p>` : ''}`;
/* One button for the game: the listed scorers, on request. */
const scAsk = g => g.S.some(x => x.ask) ? `<div class="wide"><button class="btn" data-act="fbfill" data-id="${esc(g.id)}">Fill in the scorers</button></div>` : g.S.some(x => x.n && !x.raw && !x.fill) ? `<p class="q wide">${g.real ? 'Scorers aren’t listed yet' : 'Scorers can be filled in after full time'}</p>` : '';
const listed = g => g.off ? `Doesn’t match: listed as ${g.real_home}–${g.real_away}` : '';
function game(g) {
  const fk = 'fb|' + g.id, open = g.in && (state.open.has(fk) || A.auto === g.id), more = g.in, won = s => g.in && (s === 'home' ? g.home_goals > g.away_goals : g.away_goals > g.home_goals) ? ' won' : '';
  const ht = g.in && g.real_ht_home != null ? ` · <b class="nw">HT ${g.real_ht_home}–${g.real_ht_away}</b>` : '', line = `${esc(day(g.date, { weekday: 'short', day: 'numeric', month: 'short' }))}, ${esc(fmtTime(g.start_time))} · ${esc(g.venue || '')}${g.in && (g.crowd ?? g.real_crowd) != null ? ` · <span class="nw">Crowd ${(g.crowd ?? g.real_crowd).toLocaleString('en-AU')}</span>` : ''}${g.postponed ? ' · <b>Postponed</b>' : ''}${ht}`;
  const lines = (t, r) => String(t || '').split(/;\s*/).filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('') + String(r || '').split(/;\s*/).filter(Boolean).map(x => `<p class="q"><i class="redc"></i>${esc(x)}</p>`).join('');
  return `<article class="ag${A.on === g.id ? ' on' : ''}" data-k="${esc(g.id)}" data-game="${esc(g.id)}"><div class="agl"><span class="t h${won('home')}"><span>${esc(tn(g.home))}</span>${mark(g.home)}</span>${goals(g, 'home')}${goals(g, 'away')}<span class="t${won('away')}">${mark(g.away)}<span>${esc(tn(g.away))}</span></span></div>
    ${more ? `<button class="agi" data-act="fbfold" data-id="${esc(g.id)}" aria-expanded="${open}" aria-label="Details, ${esc(tn(g.home))} v ${esc(tn(g.away))}" tabindex="-1"><span>${line} ${open ? '▴' : '▾'}</span></button>` : `<p class="agi"><span>${line}</span></p>`}
    ${g.off ? `<p class="line1 bad-t">✕ ${esc(listed(g))}</p>` : ''}${g.warn.map(t => `<p class="line1 bad-t">✕ ${esc(t)}</p>`).join('')}${notes(g, [])}
    ${open ? `<div class="agd">${g.S ? g.S.map((x, i) => `<div>${scBox(g, x)}${lines('', i ? g.away_reds : g.home_reds)}</div>`).join('') + scAsk(g) : g.real_ht_home != null || g.home_reds || g.away_reds ? `<div>${lines(g.home_scorers, g.home_reds)}</div><div>${lines(g.away_scorers, g.away_reds)}</div>` : `<p class="q wide">${g.real ? 'Scorers aren’t listed yet' : 'Scorers appear after full time'}</p>`}
      ${g.real_crowd != null && g.raw.crowd === '' ? '' : `<div class="wide"><label>Crowd ${box(g, 'crowd', 'Crowd', 'n', 'inputmode="numeric" maxlength="7" placeholder="Not listed" tabindex="-1"')}</label>${g.real_crowd != null && g.crowd != null && g.crowd !== g.real_crowd ? `<span class="bad-t">Listed as ${g.real_crowd.toLocaleString('en-AU')}</span>` : ''}</div>`}</div>` : ''}</article>`;
}
const gd = t => { const n = t.f - t.a; return n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'; };
const zone = i => { const z = (cfg.zones || []).find(([a, b]) => i + 1 >= a && i + 1 <= b); return z ? ' z-' + z[2] : ''; };
const table = (list, full, two = []) => `<table class="alt${full ? ' full' : ''}" style="--n:${Object.keys(T).length + 1}"><thead><tr><th></th><th class="l">Team</th><th>P</th><th>W</th><th>D</th><th>L</th>${full ? '<th class="g">GF</th><th class="g">GA</th>' : ''}<th>GD</th><th>Pts</th>${full && cfg.zones ? '<th class="g">Last 5</th>' : ''}</tr></thead><tbody>${ladder(list).map((t, i) => `<tr${i === cfg.cut || two.includes(t.c) ? ` class="${i === cfg.cut ? 'cut' : ''}${two.includes(t.c) ? ' hl' : ''}"` : ''}><td class="q${zone(i)}">${i + 1}</td><td class="l"><span>${mark(t.c)}${esc(tn(t.c))}</span></td><td>${t.p}</td><td>${t.w}</td><td>${t.d}</td><td>${t.l}</td>${full ? `<td class="g">${t.f}</td><td class="g">${t.a}</td>` : ''}<td>${gd(t)}</td><td><b>${t.pts}</b></td>${full && cfg.zones ? `<td class="g"><span class="run">${t.run.sort((a, b) => a[0].localeCompare(b[0])).slice(-5).map(r => `<i class="r${r[1]}">${r[1]}</i>`).join('')}</span></td>` : ''}</tr>`).join('')}</tbody></table>${cfg.zones ? `<p class="line1 zkey">${cfg.zones.map(z => `<span><i class="k-${z[2]}"></i>${esc(z[3])}</span>`).join('')}</p>${Object.entries(cfg.less || {}).map(([c, n]) => `<p class="line1">${esc(tn(c))}: ${n} points taken off</p>`).join('')}` : `<p class="line1">${esc(cfg.foot)}</p>`}`;
function topHtml(list) {
  const l = topScorers(list), show = A.top ? l : l.filter(p => p.rank <= 20);
  return l.length ? `<table class="alt top"><thead><tr><th></th><th class="l">Player</th><th>Goals</th><th>Pens</th><th>Last 5</th></tr></thead><tbody>${show.map((p, i) => `<tr><td class="q">${i && show[i - 1].rank === p.rank ? '=' : p.rank}</td><td class="l"><span>${mark(p.club)}<span class="pn">${esc(p.name)}<small>${esc(tn(p.club))}</small></span></span></td><td><b>${p.goals}</b></td><td>${p.pens || '–'}</td><td><span class="run">${p.last.map(n => `<i class="${n ? 'rW' : 'r0'}">${n}</i>`).join('')}</span></td></tr>`).join('')}</tbody></table><p class="line1">Last 5: goals in the club’s last five matches, newest on the right</p>${show.length < l.length || A.top ? `<button class="btn mid" data-act="fbtop">${A.top ? 'Show the top 20' : `Show all ${l.length} scorers`}</button>` : ''}` : '<p class="als">The list starts with your first scores.</p>';
}
const problem = () => DB.problem === 'tables' || DB.problem === 'schema' ? `<div class="notice"><span><b>Run the football script.</b> In Supabase: SQL Editor, New query, paste 04-football.sql, Run.</span><button class="btn" data-act="fbload">Try again</button></div>` : cfg.type === 'scorers' && DB.ready && !DB.v5 ? `<div class="notice"><span><b>Run the new football script.</b> In Supabase: SQL Editor, New query, paste 05-football-scorers.sql, Run. Until then, the scorer boxes are locked.</span><button class="btn" data-act="fbload">Try again</button></div>` : '';
function status(list) {
  const owed = list.filter(g => g.owed), off = list.filter(g => g.off || g.warn.length), to = m => `<button class="lnk" data-act="fbmd" data-v="${m}">`;
  return `<p class="als">${!list.some(g => g.in) && !owed.length ? '' : owed.length ? `${to(owed[0].matchday)}${plural(owed.length, 'game')} to catch up on</button>` : 'All caught up'}${off.length ? ` · ${to(off[0].matchday)}<span class="bad-t">${off.length} ${off.length === 1 ? 'doesn’t' : 'don’t'} match</span></button>` : ''}</p>`;
}
function page(tab) {
  look();
  const list = season(), s = starts(list), days = Object.keys(s).map(Number).sort((a, b) => a - b), d = today(), on = days.filter(m => s[m] <= d), post = list.filter(g => g.postponed);
  if (!A.md) A.md = on[on.length - 1] || 1;
  const head = `<header class="alhead"><div class="in"><div><div class="kick">${esc(cfg.kick)}</div><h1>${esc(cfg.name)}</h1></div>${saveHtml()}<div class="altabs">${[[cfg.page, 'Matchday'], [cfg.page + '-scores', 'All scores'], [cfg.page + '-ladder', cfg.word], ...(cfg.type === 'scorers' || cfg.top ? [[cfg.page + '-scorers', 'Scorers']] : [])].map(([h, l]) => `<a href="#${h}"${h === tab ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</div></div><div class="slant"></div></header>${problem()}`;
  if (tab === cfg.page + '-scorers') return `${head}<section class="altop">${topHtml(list)}</section>`;
  if (tab === cfg.page + '-ladder') { const st = steps(list); st.kind = 'matchday'; return `${head}<div class="alcols"><section>${table(list, true)}</section><section><h2 class="alh2">Position after each matchday</h2>${window.HubBBL ? HubBBL.posChart(st, ladder(list).map(t => ({ code: t.c, short: t.c, name: tn(t.c), colour: T[t.c][1] })), A.sel) : ''}</section></div>`; }
  if (tab === cfg.page + '-scores') {
    const show = A.all ? days : on.length ? on : days.slice(0, 1);
    return `${head}${status(list)}<div class="alall">${show.map(m => { const l = list.filter(g => g.matchday === m); return `<section data-k="md${m}"><h2><button class="lnk" data-act="fbmd" data-v="${m}" tabindex="-1">Matchday ${m}</button><span>${esc(day(s[m], { day: 'numeric', month: 'short' }))}</span></h2>${l.map(g => `<div class="aa${g.in || g.owed ? '' : ' fut'}" data-game="${esc(g.id)}"${g.off ? ` title="${esc(listed(g))}"` : ''}><span class="t h" title="${esc(tn(g.home))}">${g.home}${mark(g.home)}</span>${goals(g, 'home')}${goals(g, 'away')}<span class="t" title="${esc(tn(g.away))}">${mark(g.away)}${g.away}${g.postponed ? '*' : ''}</span></div>${notes(g, [])}`).join('')}</section>`; }).join('')}</div>
      ${show.some(m => post.some(g => g.matchday === m)) ? '<p class="line1">* Postponed: played later than its matchday</p>' : ''}${days.length > on.length ? `<button class="btn mid" data-act="fball">${A.all ? 'Hide' : 'Show'} coming up</button>` : ''}`;
  }
  const l = A.md === 'p' ? post : list.filter(g => g.matchday === A.md), i = days.indexOf(A.md), sel = l.find(g => g.id === A.on);
  return `${head}<div class="alcols md"><section><div class="albar"><button class="btn" data-act="fbmd" data-v="${days[i - 1] || ''}" aria-label="Matchday before" ${i > 0 ? '' : 'disabled'}>◀</button><select class="f" id="alSel" aria-label="Matchday">${days.map(m => opt(String(m), `Matchday ${m}${post.some(g => g.matchday === m) ? ' *' : ''}`, String(A.md))).join('')}${post.length ? opt('p', 'Postponed matches', String(A.md)) : ''}</select><button class="btn" data-act="fbmd" data-v="${days[i + 1] || ''}" aria-label="Next matchday" ${i >= 0 && i < days.length - 1 ? '' : 'disabled'}>▶</button></div>
    ${l.map(game).join('')}${status(list)}</section><section class="alside">${table(list, false, sel ? [sel.home, sel.away] : [])}</section></div>`;
}
/* For the Today page: today's games, else the next one. */
function todayHtml() {
  if (cfg.brief) {
    const list = rows().filter(g => store.rows[keyOf(TB, g.id)]), d = today(), q = store.q(), done = clock(110), l = list.filter(g => g.date === d), next = list.filter(g => g.date > d && !g.postponed).sort((a, b) => kick(a).localeCompare(kick(b)))[0], blank = g => ['home_goals', 'away_goals'].some(c => store.raw(keyOf(TB, g.id), c, q).trim() === '');
    const owed = list.filter(g => (g.real_home != null || (kick(g) < done && !g.postponed)) && blank(g)), first = [...l].sort((a, b) => kick(a).localeCompare(kick(b)))[0], n = next && list.filter(g => g.date === next.date).length;
    return `<a href="#${cfg.page}" data-lg="${cfg.page}"${owed.length ? ` data-md="${Math.min(...owed.map(g => g.matchday))}"` : ''}>${esc(cfg.name)}<span>${owed.length ? plural(owed.length, 'game') + ' to catch up on' : first ? `${plural(l.length, 'game')} today, from ${esc(fmtTime(first.start_time))}` : next ? `${esc(day(next.date, { weekday: 'short', day: 'numeric', month: 'short' }))}, ${plural(n, 'game')}` : ''}</span></a>`;
  }
  const list = season(), d = today(), l = list.filter(g => g.date === d), next = list.filter(g => g.date > d).sort((a, b) => kick(a).localeCompare(kick(b))), show = l.length ? l : next.slice(0, 1), owed = list.filter(g => g.owed).length;
  return show.length || owed ? `<section data-k="${cfg.page}"><h2 class="sec">${esc(cfg.name)}</h2><div style="height:10px"></div>${show.map(g => `<a class="game al" href="#${cfg.page}" data-lg="${cfg.page}" data-md="${g.matchday}"><span class="t h">${esc(tn(g.home))}${mark(g.home)}</span><span class="s">${g.home_goals ?? '–'}</span><span class="s">${g.away_goals ?? '–'}</span><span class="t">${mark(g.away)}${esc(tn(g.away))}</span><span class="u">${esc(fmtDate(g.date))}, ${esc(fmtTime(g.start_time))}, ${esc(g.venue || '')}</span></a>`).join('')}${owed ? `<p class="line1"><a href="#${cfg.page}" data-lg="${cfg.page}" data-md="${list.find(g => g.owed).matchday}">${plural(owed, 'game')} to catch up on</a></p>` : ''}</section>` : '';
}

/* ---------- typing and tapping ---------- */
/* The game being worked on: its two teams light up in the table, and every other game folds away. The box or game just touched stays where it is on the screen. */
const still = (el, go) => { const t = el.getBoundingClientRect().top; go(); if (!el.isConnected) return; const d = el.getBoundingClientRect().top - t; if (Math.abs(d) > 1) window.scrollBy(0, d); };
function turnTo(id, el) {
  if (A.on === id) return; A.on = id; if (A.auto !== id) A.auto = ''; if (A.mine !== id) A.mine = '';
  for (const k of [...state.open]) if (k.startsWith('fb|') && k !== 'fb|' + id) state.open.delete(k);
  still(el, paint);
}
view.addEventListener('focusin', e => { const g = state.page === cfg.page && /^(INPUT|TEXTAREA)$/.test(e.target.nodeName) && e.target.closest('.ag'); if (g) turnTo(g.dataset.game, e.target); });
/* Both scores in: its details open underneath. */
view.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.key; if (!k || !k.startsWith(TB + '|' + cfg.id) || !/_goals$/.test(e.target.dataset.col)) return;
  const other = e.target.dataset.col === 'home_goals' ? 'away_goals' : 'home_goals'; if (e.target.value.trim() && store.raw(k, other) !== '') { A.auto = k.split('|')[1]; check(); }
}, true);
view.addEventListener('change', e => {
  if (!onPage()) return; const el = e.target, d = el.dataset || {};
  if (el.id === 'alSel') { A.md = el.value === 'p' ? 'p' : +el.value; A.auto = A.mine = A.on = ''; paint(); }
  else if (/^my_/.test(d.col || '')) { const t = tidyScorers(el.value); if (t != null && t !== el.value) { el.value = t; store.edit(d.key, d.col, t); } }   // tidied when you leave the box
}, true);
view.addEventListener('focusout', e => { if (onPage() && /^my_/.test((e.target.dataset || {}).col || '')) setTimeout(paint, 0); });
document.addEventListener('click', e => { const a = e.target.closest('[data-md]'); if (a && a.dataset.lg === cfg.page) A.md = +a.dataset.md; }, true);
view.addEventListener('click', e => {
  if (!onPage()) return;
  if (state.page === cfg.page + '-ladder') { const p = e.target.closest('[data-pc]'); if (p) { A.sel = HubBBL.pcToggle(A.sel, p.dataset.pc); paint(); return; } }
  const b = e.target.closest('[data-act]'), art = state.page === cfg.page && e.target.closest('.ag'); if (!b) { if (art) turnTo(art.dataset.game, art); return; }
  const a = b.dataset.act, id = b.dataset.id, k = 'fb|' + id;
  if (a === 'fbmd' && b.dataset.v) { A.md = +b.dataset.v; A.auto = A.mine = A.on = ''; if (state.page === cfg.page) paint(); else location.hash = '#' + cfg.page; }
  else if (a === 'fbfold') { const open = state.open.has(k) || A.auto === id; if (A.auto === id) A.auto = ''; open ? state.open.delete(k) : state.open.add(k); if (A.on === id) paint(); else turnTo(id, art); }
  else if (a === 'fbfill') { A.auto = A.mine = ''; state.open.add(k); if (A.on !== id) turnTo(id, art); else paint(); const f = art.querySelector('.agi'); if (f) f.focus({ preventScroll: true }); }   // so Tab carries on to the next game
  else if (a === 'fbmine') { const v = b.dataset.v;   /* kept: drawing reuses this button */ A.mine = id; if (A.auto !== id) state.open.add(k); paint(); const el = view.querySelector(`[data-game="${id}"] [data-col="my_${v}_scorers"]`); if (el) el.focus(); }
  else if (a === 'fball') { A.all = !A.all; paint(); }
  else if (a === 'fbtop') { A.top = !A.top; paint(); }
  else if (a === 'fbload') load();
});
return { cfg, check, logos, page, todayHtml, seen: () => A.seen, look, busy: () => A.checking, season, rows, ladder, tn, mark };
}
const view = document.getElementById('view');
const ALL = LEAGUES.map(league), of = p => ALL.find(l => p === l.cfg.page || p.startsWith(l.cfg.page + '-'));
window.HubFB = { english: () => ALL.filter(l => l.cfg.logos === 'england-football'), load, page: p => of(p).page(p), todayHtml: () => ALL.filter(l => !l.cfg.brief).map(l => l.todayHtml()).join('') + `<section data-k="lower"><h2 class="sec">More English football</h2><div style="height:10px"></div><div class="links">${ALL.filter(l => l.cfg.brief).map(l => l.todayHtml()).join('')}</div></section>`, readScorers, tidyScorers, samePlayer, compareGoals };
})();
