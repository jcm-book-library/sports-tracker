/* Sports Hub: A-League Men, the first football competition.
   You type the score (and the crowd, when it is missing). The hub checks it after full time and adds the half-time score, scorers and red cards.
   Uses the hub's own parts from index.html: store (your typing, kept on the device first), sb, readRow, box, notes; and the position chart from bbl.js.
   Its table loads on its own, so a problem here can't get in the way of the cricket. */
(() => {
'use strict';
const T = { ADL: ['Adelaide United', '#e8382f', 'Adelaide'], AKL: ['Auckland FC', '#2a5bff', 'Auckland'], BRI: ['Brisbane Roar', '#f58220', 'Brisbane'], CCM: ['Central Coast Mariners', '#ffd200', 'Central Coast'],
  MAC: ['Macarthur FC', '#b8965a', 'Macarthur'], MCY: ['Melbourne City', '#8cc4ea', 'Melbourne City'], MVC: ['Melbourne Victory', '#3558a8', 'Melbourne Victory'], NEW: ['Newcastle Jets', '#c8102e', 'Newcastle'],
  PER: ['Perth Glory', '#7d4fb5', 'Perth'], SYD: ['Sydney FC', '#3f8fe0', 'Sydney FC'], WEL: ['Wellington Phoenix', '#e9d700', 'Wellington'], WSW: ['Western Sydney Wanderers', '#d2203a', 'Western Sydney'] };   // name, colour, logo file
const tn = c => (T[c] || [])[0] || c || '';
const VEN = ['Allianz Stadium', 'Go Media Stadium', 'Campbelltown Sports Stadium', 'polytec Stadium', 'Hnry Stadium', 'Coopers Stadium', 'Suncorp Stadium', 'McDonald Jones Stadium', 'CommBank Stadium', 'AAMI Park', 'HBF Park', 'Kayo Stadium', 'One New Zealand Stadium', 'Helloworld Stadium'];
/* The season's fixtures: number, matchday, date, Melbourne time, home, away, ground, ESPN's number for the game.
   The hub adds any game that isn't in the database yet; it never writes over one that is. */
const GAMES = [
  [1,1,'2026-10-16','20:00','SYD','WSW',0,'401892162'], [2,1,'2026-10-17','15:00','AKL','MCY',1,'401892161'], [3,1,'2026-10-17','17:00','MAC','PER',2,'401892160'],
  [4,1,'2026-10-17','19:40','CCM','NEW',3,'401892159'], [5,1,'2026-10-18','13:00','WEL','MVC',4,'401892158'], [6,1,'2026-12-15','19:30','ADL','BRI',5,'401892157'],
  [7,2,'2026-10-23','20:00','BRI','PER',6,'401892156'], [8,2,'2026-10-24','15:00','NEW','MAC',7,'401892155'], [9,2,'2026-10-24','17:00','WSW','AKL',8,'401892154'],
  [10,2,'2026-10-24','19:40','MVC','MCY',9,'401892153'], [11,2,'2026-10-25','13:00','WEL','CCM',4,'401892152'], [12,2,'2026-10-25','15:00','SYD','ADL',0,'401892151'],
  [13,3,'2026-10-30','20:00','BRI','AKL',6,'401892150'], [14,3,'2026-10-31','15:00','NEW','WEL',7,'401892149'], [15,3,'2026-10-31','17:00','MCY','SYD',9,'401892148'],
  [16,3,'2026-10-31','19:40','MAC','WSW',2,'401892147'], [17,3,'2026-11-01','15:00','MVC','CCM',9,'401892146'], [18,3,'2026-11-01','18:00','PER','ADL',10,'401892145'],
  [19,4,'2026-11-06','19:40','SYD','CCM',0,'401892144'], [20,4,'2026-11-07','15:00','AKL','WEL',1,'401892143'], [21,4,'2026-11-07','19:40','MCY','WSW',9,'401892142'],
  [22,4,'2026-11-07','21:45','PER','NEW',10,'401892141'], [23,4,'2026-11-08','15:00','MAC','BRI',2,'401892140'], [24,4,'2026-11-08','17:00','ADL','MVC',5,'401892139'],
  [25,5,'2026-11-20','19:40','WSW','ADL',8,'401892138'], [26,5,'2026-11-21','15:00','AKL','MVC',1,'401892137'], [27,5,'2026-11-21','17:00','CCM','PER',3,'401892136'],
  [28,5,'2026-11-21','19:40','BRI','SYD',11,'401892135'], [29,5,'2026-11-22','13:00','WEL','MAC',4,'401892134'], [30,6,'2026-11-27','19:40','MAC','MCY',2,'401892133'],
  [31,6,'2026-11-28','19:40','CCM','AKL',3,'401892132'], [32,7,'2026-12-06','13:00','WEL','ADL',4,'401892131'], [33,7,'2026-12-05','19:40','WSW','PER',8,'401892130'],
  [34,7,'2026-12-06','17:00','SYD','MVC',0,'401892129'], [35,8,'2026-12-11','19:40','ADL','MAC',5,'401892128'], [36,8,'2026-12-11','21:45','PER','MCY',10,'401892127'],
  [37,8,'2026-12-12','15:00','AKL','SYD',1,'401892126'], [38,8,'2026-12-12','17:00','CCM','BRI',3,'401892125'], [39,8,'2026-12-12','19:40','MVC','NEW',9,'401892124'],
  [40,8,'2026-12-13','19:00','WSW','WEL',8,'401892123'], [41,9,'2026-12-18','19:40','SYD','PER',0,'401892122'], [42,9,'2026-12-19','15:00','WEL','AKL',4,'401892121'],
  [43,9,'2026-12-19','17:00','BRI','WSW',11,'401892120'], [44,9,'2026-12-19','19:40','MCY','MVC',9,'401892119'], [45,9,'2026-12-20','19:00','ADL','NEW',5,'401892118'],
  [46,9,'2026-12-21','19:00','MAC','CCM',2,'401892117'], [47,10,'2026-12-26','19:40','WSW','NEW',8,'401892116'], [48,10,'2026-12-27','18:00','MCY','AKL',9,'401892115'],
  [49,10,'2026-12-27','20:00','ADL','CCM',5,'401892114'], [50,10,'2026-12-28','19:00','SYD','MAC',0,'401892113'], [51,10,'2026-12-29','19:45','MVC','WEL',9,'401892112'],
  [52,10,'2026-12-30','19:40','BRI','PER',11,'401892111'], [53,11,'2026-12-31','19:00','CCM','MCY',3,'401892110'], [54,11,'2027-01-01','15:00','AKL','ADL',1,'401892109'],
  [55,11,'2027-01-01','19:00','WSW','MAC',8,'401892108'], [56,11,'2027-01-02','15:00','WEL','NEW',4,'401892107'], [57,11,'2027-01-02','19:40','SYD','BRI',0,'401892106'],
  [58,11,'2027-01-03','17:00','MVC','PER',9,'401892105'], [59,12,'2027-01-08','19:40','CCM','WSW',3,'401892104'], [60,12,'2027-01-08','21:45','PER','MAC',10,'401892103'],
  [61,12,'2027-01-09','17:00','NEW','AKL',7,'401892102'], [62,12,'2027-01-09','18:00','BRI','MVC',11,'401892101'], [63,12,'2027-01-09','19:40','ADL','SYD',5,'401892100'],
  [64,12,'2027-01-10','17:00','MCY','WEL',9,'401892099'], [65,13,'2027-01-14','19:40','MAC','WEL',2,'401892098'], [66,13,'2027-01-15','19:40','MVC','AKL',9,'401892097'],
  [67,13,'2027-01-16','17:00','MCY','BRI',9,'401892096'], [68,13,'2027-01-16','19:40','SYD','NEW',0,'401892095'], [69,13,'2027-01-16','21:45','PER','CCM',10,'401892094'],
  [70,13,'2027-01-17','17:00','ADL','WSW',5,'401892093'], [71,13,'2027-01-19','19:00','NEW','MCY',7,'401892092'], [72,14,'2027-01-22','19:40','WSW','MCY',8,'401892091'],
  [73,14,'2027-01-23','17:00','BRI','WEL',11,'401892090'], [74,14,'2027-01-23','19:40','NEW','CCM',7,'401892089'], [75,14,'2027-01-24','13:00','AKL','PER',1,'401892088'],
  [76,14,'2027-01-25','19:00','MAC','ADL',2,'401892087'], [77,14,'2027-01-26','17:00','MVC','SYD',9,'401892086'], [78,15,'2027-01-29','19:40','ADL','MCY',5,'401892085'],
  [79,15,'2027-01-30','15:00','WEL','PER',4,'401892084'], [80,15,'2027-01-30','17:00','NEW','MVC',7,'401892083'], [81,15,'2027-01-30','19:40','WSW','SYD',8,'401892082'],
  [82,15,'2027-01-31','13:00','AKL','BRI',1,'401892081'], [83,15,'2027-01-31','17:00','CCM','MAC',3,'401892080'], [84,16,'2027-02-05','19:40','NEW','PER',7,'401892079'],
  [85,16,'2027-02-06','15:00','WEL','WSW',12,'401892078'], [86,16,'2027-02-06','17:00','MAC','AKL',2,'401892077'], [87,16,'2027-02-06','19:40','ADL','MVC',5,'401892076'],
  [88,16,'2027-02-07','17:00','SYD','MCY',0,'401892075'], [89,16,'2027-02-07','18:00','BRI','CCM',11,'401892074'], [90,17,'2027-02-13','15:00','AKL','WEL',1,'401892073'],
  [91,17,'2027-02-13','17:00','NEW','BRI',7,'401892072'], [92,17,'2027-02-13','19:40','MCY','CCM',9,'401892071'], [93,17,'2027-02-14','17:00','MVC','WSW',9,'401892070'],
  [94,18,'2027-02-19','20:00','BRI','MAC',6,'401892069'], [95,18,'2027-02-20','20:00','PER','SYD',10,'401892068'], [96,18,'2027-02-21','17:00','NEW','ADL',7,'401892067'],
  [97,19,'2027-02-26','19:40','NEW','WSW',7,'401892066'], [98,19,'2027-02-27','17:00','SYD','AKL',0,'401892065'], [99,19,'2027-02-27','19:40','MVC','MAC',9,'401892064'],
  [100,19,'2027-02-27','21:45','PER','BRI',10,'401892063'], [101,19,'2027-02-28','15:00','CCM','ADL',3,'401892062'], [102,19,'2027-02-28','16:00','MCY','WEL',9,'401892061'],
  [103,20,'2027-03-05','19:40','ADL','PER',5,'401892060'], [104,20,'2027-03-06','15:00','WEL','SYD',4,'401892059'], [105,20,'2027-03-06','17:00','MAC','NEW',2,'401892058'],
  [106,20,'2027-03-06','19:40','MVC','MCY',9,'401892057'], [107,20,'2027-03-07','13:00','AKL','CCM',1,'401892056'], [108,20,'2027-03-07','15:00','WSW','BRI',8,'401892055'],
  [109,21,'2027-03-12','19:40','WSW','MCY',8,'401892054'], [110,21,'2027-03-13','15:00','AKL','NEW',1,'401892053'], [111,21,'2027-03-13','17:00','CCM','WEL',3,'401892052'],
  [112,21,'2027-03-13','19:40','MAC','SYD',2,'401892051'], [113,21,'2027-03-14','17:00','BRI','ADL',6,'401892050'], [114,21,'2027-03-14','20:00','PER','MVC',10,'401892049'],
  [115,22,'2027-03-19','19:40','CCM','PER',3,'401892048'], [116,22,'2027-03-20','15:00','WEL','MAC',4,'401892047'], [117,22,'2027-03-20','17:00','WSW','AKL',8,'401892046'],
  [118,22,'2027-03-20','19:40','NEW','SYD',7,'401892045'], [119,22,'2027-03-21','15:00','MCY','ADL',9,'401892044'], [120,22,'2027-03-21','17:00','BRI','MVC',6,'401892043'],
  [121,23,'2027-04-02','19:40','ADL','WEL',5,'401892042'], [122,23,'2027-04-03','17:00','BRI','MCY',6,'401892041'], [123,23,'2027-04-03','19:40','SYD','WSW',0,'401892040'],
  [124,23,'2027-04-03','21:45','PER','NEW',10,'401892039'], [125,23,'2027-04-04','13:00','AKL','MAC',1,'401892038'], [126,23,'2027-04-04','15:00','CCM','MVC',3,'401892037'],
  [127,24,'2027-04-09','17:00','WEL','BRI',4,'401892036'], [128,24,'2027-04-09','19:40','MCY','MAC',9,'401892035'], [129,24,'2027-04-10','17:00','NEW','ADL',7,'401892034'],
  [130,24,'2027-04-10','19:40','MVC','SYD',9,'401892033'], [131,24,'2027-04-10','21:45','PER','AKL',10,'401892032'], [132,24,'2027-04-11','15:00','WSW','CCM',13,'401892031'],
  [133,25,'2027-04-16','19:40','MCY','PER',9,'401892030'], [134,25,'2027-04-17','15:00','WEL','NEW',4,'401892029'], [135,25,'2027-04-17','17:00','CCM','SYD',3,'401892028'],
  [136,25,'2027-04-17','19:40','MVC','ADL',9,'401892027'], [137,25,'2027-04-18','13:00','AKL','BRI',1,'401892026'], [138,25,'2027-04-18','15:00','MAC','WSW',2,'401892025'],
  [139,26,'2027-04-23','19:40','SYD','AKL',0,'401892024'], [140,26,'2027-04-24','15:00','WEL','MCY',4,'401892023'], [141,26,'2027-04-24','19:40','ADL','BRI',5,'401892002'],
  [142,26,'2027-04-24','21:45','PER','WSW',10,'401892001'], [143,26,'2027-04-25','15:00','NEW','CCM',7,'401892000'], [144,26,'2027-04-26','19:00','MAC','MVC',2,'401891999'],
  [145,27,'2027-04-30','20:00','BRI','NEW',6,'401891998'], [146,27,'2027-04-30','21:45','PER','WEL',10,'401891997'], [147,27,'2027-05-01','15:00','MCY','CCM',9,'401891996'],
  [148,27,'2027-05-01','17:00','ADL','AKL',5,'401891995'], [149,27,'2027-05-01','19:40','MAC','SYD',2,'401891994'], [150,27,'2027-05-02','15:00','WSW','MVC',8,'401891993'],
  [151,28,'2027-05-07','19:40','SYD','WEL',0,'401891992'], [152,28,'2027-05-07','21:45','PER','ADL',10,'401891991'], [153,28,'2027-05-08','15:00','AKL','WSW',1,'401891990'],
  [154,28,'2027-05-08','17:00','MCY','NEW',9,'401891989'], [155,28,'2027-05-08','19:40','CCM','MAC',3,'401891988'], [156,28,'2027-05-09','15:00','MVC','BRI',9,'401891987']
].map(([n, matchday, date, start_time, home, away, v, espn_event]) => ({ id: 'ALM27-' + String(n).padStart(3, '0'), matchday, date, start_time, home, away, venue: VEN[v], postponed: n === 6, espn_event }));
const TB = 'football_matches', COLS = ['home_goals', 'away_goals', 'crowd'];
const REAL = ['real_home', 'real_away', 'real_ht_home', 'real_ht_away', 'real_crowd', 'home_scorers', 'away_scorers', 'home_reds', 'away_reds'];
const A = { ready: false, loading: false, checking: false, problem: '', md: 0, all: false, sel: [], auto: '', logos: {}, logosFor: '' };
Object.assign(LABEL, { home_goals: 'home goals', away_goals: 'away goals', crowd: 'crowd' });
/* Melbourne date and time, some minutes ago, written so it can be compared with a kick-off */
const clock = (min = 0) => new Date(Date.now() - min * 6e4).toLocaleString('sv-SE', { timeZone: 'Australia/Melbourne' }).slice(0, 16);
const kick = g => `${g.date} ${g.start_time || '00:00'}`;
const have = () => Object.keys(store.rows).some(k => k.startsWith(TB + '|'));
const keep = l => { for (const r of l || []) { const k = rowKey(TB, r), had = store.rows[k]; if (!had || !(Date.parse(had.updated_at) > Date.parse(r.updated_at))) store.rows[k] = r; } store.keepRows(); };

/* ---------- loading ---------- */
async function load() {
  if (A.loading || !store.uid || !sb.signedIn()) return;
  A.loading = true; const uid = store.uid;
  try {
    let l = await pull(TB);
    const miss = GAMES.filter(g => !l.some(m => m.id === g.id));
    if (miss.length) { await sb.api(TB + '?on_conflict=user_id,id', { method: 'POST', body: miss, prefer: 'resolution=ignore-duplicates,return=minimal' }); l = await pull(TB); }
    if (store.uid === uid) { keep(l); A.ready = true; A.problem = ''; }
  } catch (e) { A.problem = e && e.code === 'sb_signin' ? 'signin' : notReady(e) || 'offline'; }
  A.loading = false; paint();
  if (A.ready && !A.problem) { check(); logos(); }
}
/* After full time: the real result, to check yours against. Asked by month, and only when something is missing.
   Saved in columns of its own, so what you typed is never touched. */
const months = g => [14, 16].map(h => new Date(Date.parse(`${g.date}T${g.start_time || '12:00'}Z`) - h * 36e5).toISOString().slice(0, 7).replace('-', ''));
async function check() {
  if (A.checking || !A.ready) return;
  const l = rows(), done = clock(110), week3 = clock(21 * 1440), soon = clock(-14 * 1440), late = l.filter(g => g.real_home == null && kick(g) < done);
  const want = new Map(), ask = (ms, wait) => ms.forEach(m => want.set(m, Math.min(want.get(m) ?? Infinity, wait)));
  late.forEach(g => ask(months(g), 2 * 6e4)); if (late.length) ask(months({ date: clock().slice(0, 10), start_time: clock().slice(11) }), 2 * 6e4);   // moved to a later month?
  l.forEach(g => { if ((g.real_home != null && g.real_crowd == null && kick(g) > week3) || (g.real_home == null && kick(g) >= done && kick(g) < soon)) ask(months(g), 12 * 36e5); });
  const at = LS.get('jcm-sports-al-asked', {}), go = [...want].filter(([m, wait]) => !(Date.now() - at[m] < wait)).map(([m]) => m);
  if (!go.length) return;
  A.checking = true; const uid = store.uid;
  try {
    const send = [];
    for (const m of go) {
      const r = await xfetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/aus.1/scoreboard?dates=${m}&limit=200`); if (!r.ok) continue;
      const ev = (await r.json()).events || []; at[m] = Date.now();
      for (const e of ev) { const g = l.find(x => x.espn_event === String(e.id)), n = g && facts(g, e); if (n) send.push(n); }
    }
    if (store.uid === uid && send.length) keep(await sb.api(TB + '?on_conflict=user_id,id', { method: 'POST', body: [...new Map(send.map(r => [r.id, r])).values()], prefer: 'resolution=merge-duplicates,return=representation' }));
    LS.set('jcm-sports-al-asked', at);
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
    n.date = d; n.start_time = t.slice(0, 5); const was = GAMES.find(x => x.id === g.id); if (was && Math.abs(Date.parse(d) - Date.parse(was.date)) > 4 * 864e5) n.postponed = true;
  }
  if (/POSTPONED/.test(st.name || '')) n.postponed = true;
  if (st.completed && /FULL_TIME|FINAL/.test(st.name || '') && /^\d+$/.test(h.score) && /^\d+$/.test(a.score)) {
    n.real_home = +h.score; n.real_away = +a.score; if (c.attendance > 0) n.real_crowd = c.attendance;
    const goals = [[], []], reds = [[], []], ht = [0, 0];
    for (const x of c.details || []) {
      const s = x.team && String(x.team.id) === String(h.team.id) ? 0 : 1, p = (x.athletesInvolved || [])[0] || {}, m = String((x.clock || {}).displayValue || '').replace(/'/g, ''), who = `${p.shortName || p.displayName || 'Unknown'} ${m}'`;
      if (x.redCard) reds[s].push(who);
      if (x.scoringPlay && !x.shootout) { goals[s].push(who + (x.ownGoal ? ' (OG)' : x.penaltyKick ? ' (pen)' : '')); if (parseInt(m, 10) <= 45) ht[s]++; }
    }
    // Only when the list explains the whole score: a half-filled list would give a wrong half-time score.
    if (goals[0].length === n.real_home && goals[1].length === n.real_away) { n.home_scorers = goals[0].join('; ') || null; n.away_scorers = goals[1].join('; ') || null; [n.real_ht_home, n.real_ht_away] = ht; }
    if (reds[0].length) n.home_reds = reds[0].join('; '); if (reds[1].length) n.away_reds = reds[1].join('; ');
  }
  return Object.keys(n).some(k => (n[k] ?? null) !== (g[k] ?? null)) ? n : null;
}
/* Club logos from the private Supabase bucket "logos", folder "a-league". The colour dots stay until a file is there. */
async function logos() {
  if (A.logosFor === store.uid) return; A.logosFor = store.uid;
  try {
    const h = { apikey: SB.key, Authorization: 'Bearer ' + await sb.token() }, r = await xfetch(`${SB.url}/storage/v1/object/list/logos`, { method: 'POST', headers: { ...h, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: 'a-league', limit: 200, offset: 0 }) });
    const files = r.ok ? await r.json() : []; if (!Array.isArray(files)) return;
    await Promise.all(Object.keys(T).map(async c => {
      const f = files.find(x => x.id && [c, T[c][2], T[c][0]].some(n => new RegExp(`^${n}\\.(png|svg|webp)$`, 'i').test(x.name))); if (!f) return;
      const x = await xfetch(`${SB.url}/storage/v1/object/authenticated/logos/a-league/${encodeURIComponent(f.name)}`, { headers: h }); if (x.ok) A.logos[c] = URL.createObjectURL(await x.blob());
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
    r.wrong = r.in && r.real ? [r.home_goals !== g.real_home, r.away_goals !== g.real_away] : [false, false]; r.off = r.wrong[0] || r.wrong[1];
    r.owed = !r.in && (r.real || (kick(g) < now && !g.postponed)); return r;
  }).sort((a, b) => a.matchday - b.matchday || kick(a).localeCompare(kick(b)) || a.id.localeCompare(b.id));
}
const starts = l => { const s = {}; for (const g of l) if (!g.postponed && (!s[g.matchday] || g.date < s[g.matchday])) s[g.matchday] = g.date; return s; };
/* Points, goal difference, goals for, wins, then the games between the two sides. */
function ladder(list) {
  const L = Object.fromEntries(Object.keys(T).map(c => [c, { c, p: 0, w: 0, d: 0, l: 0, f: 0, a: 0, pts: 0 }])), h2h = {};
  for (const g of list) if (g.in && g.stage !== 'Final') for (const [x, y, f, a] of [[g.home, g.away, g.home_goals, g.away_goals], [g.away, g.home, g.away_goals, g.home_goals]]) {
    const t = L[x], pts = f > a ? 3 : f === a ? 1 : 0, k = h2h[x + y] || (h2h[x + y] = { p: 0, d: 0 }); t.p++; t.f += f; t.a += a; t.pts += pts; t[f > a ? 'w' : f === a ? 'd' : 'l']++; k.p += pts; k.d += f - a;
  }
  const v = (x, y, k) => (h2h[x + y] || { p: 0, d: 0 })[k];
  return Object.values(L).sort((x, y) => y.pts - x.pts || (y.f - y.a) - (x.f - x.a) || y.f - x.f || y.w - x.w || v(y.c, x.c, 'p') - v(x.c, y.c, 'p') || v(y.c, x.c, 'd') - v(x.c, y.c, 'd') || tn(x.c).localeCompare(tn(y.c)));
}
/* A postponed game counts from the matchday it was really played in. */
function steps(list) {
  const s = starts(list), days = Object.keys(s).map(Number).sort((a, b) => a - b), when = g => g.postponed ? Math.max(g.matchday, ...days.filter(m => s[m] <= g.date)) : g.matchday, last = Math.max(0, ...list.filter(g => g.in).map(when));
  return days.filter(m => m <= last).map(m => ({ label: String(m), tip: 'Matchday ' + m, order: ladder(list.filter(g => when(g) <= m)).map(t => t.c) }));
}

/* ---------- drawing ---------- */
const mark = c => A.logos[c] ? `<img class="lg" src="${esc(A.logos[c])}" alt="">` : `<i class="dot" style="background:${(T[c] || [])[1] || 'var(--axis)'}"></i>`;
const day = (d, o) => new Date(d + 'T12:00:00').toLocaleDateString('en-AU', o).replace(',', '');
const goals = (g, s) => box(g, s + '_goals', `${tn(g[s])} goals, matchday ${g.matchday}`, 'n b' + (g.wrong[s === 'home' ? 0 : 1] ? ' bad' : ''), `inputmode="numeric" maxlength="2" ${A.ready || have() ? '' : 'disabled'}`);
const listed = g => g.off ? `Doesn’t match: listed as ${g.real_home}–${g.real_away}` : '';
function game(g) {
  const fk = 'al|' + g.id, open = g.in && (state.open.has(fk) || A.auto === g.id), more = g.in, won = s => g.in && (s === 'home' ? g.home_goals > g.away_goals : g.away_goals > g.home_goals) ? ' won' : '';
  const ht = g.in && g.real_ht_home != null ? ` · <b>HT ${g.real_ht_home}–${g.real_ht_away}</b>` : '', line = `${esc(day(g.date, { weekday: 'short', day: 'numeric', month: 'short' }))}, ${esc(fmtTime(g.start_time))} · ${esc(g.venue || '')}${g.postponed ? ' · <b>Postponed</b>' : ''}${ht}`;
  const lines = (t, r) => String(t || '').split(/;\s*/).filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('') + String(r || '').split(/;\s*/).filter(Boolean).map(x => `<p class="q"><i class="redc"></i>${esc(x)}</p>`).join('');
  return `<article class="ag" data-k="${esc(g.id)}" data-game="${esc(g.id)}"><div class="agl"><span class="t h${won('home')}"><span>${esc(tn(g.home))}</span>${mark(g.home)}</span>${goals(g, 'home')}${goals(g, 'away')}<span class="t${won('away')}">${mark(g.away)}<span>${esc(tn(g.away))}</span></span></div>
    ${more ? `<button class="agi" data-act="alfold" data-id="${esc(g.id)}" aria-expanded="${open}" aria-label="Details, ${esc(tn(g.home))} v ${esc(tn(g.away))}" tabindex="-1"><span>${line} ${open ? '▴' : '▾'}</span></button>` : `<p class="agi"><span>${line}</span></p>`}
    ${g.off ? `<p class="line1 bad-t">✕ ${esc(listed(g))}</p>` : ''}${notes(g, [])}
    ${open ? `<div class="agd">${g.real_ht_home != null || g.home_reds || g.away_reds ? `<div>${lines(g.home_scorers, g.home_reds)}</div><div>${lines(g.away_scorers, g.away_reds)}</div>` : `<p class="q wide">${g.real ? 'Scorers aren’t listed yet' : 'Scorers appear after full time'}</p>`}
      <div class="wide">${g.real_crowd != null && g.raw.crowd === '' ? `Crowd <b>${g.real_crowd.toLocaleString('en-AU')}</b>` : `<label>Crowd ${box(g, 'crowd', 'Crowd', 'n', 'inputmode="numeric" maxlength="7" placeholder="Not listed" tabindex="-1"')}</label>${g.real_crowd != null && g.crowd != null && g.crowd !== g.real_crowd ? `<span class="bad-t">Listed as ${g.real_crowd.toLocaleString('en-AU')}</span>` : ''}`}</div></div>` : ''}</article>`;
}
const gd = t => { const n = t.f - t.a; return n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'; };
const table = (list, full) => `<table class="alt${full ? ' full' : ''}"><thead><tr><th></th><th class="l">Team</th><th>P</th><th>W</th><th>D</th><th>L</th>${full ? '<th class="g">GF</th><th class="g">GA</th>' : ''}<th>GD</th><th>Pts</th></tr></thead><tbody>${ladder(list).map((t, i) => `<tr${i === 6 ? ' class="cut"' : ''}><td class="q">${i + 1}</td><td class="l"><span>${mark(t.c)}${esc(tn(t.c))}</span></td><td>${t.p}</td><td>${t.w}</td><td>${t.d}</td><td>${t.l}</td>${full ? `<td class="g">${t.f}</td><td class="g">${t.a}</td>` : ''}<td>${gd(t)}</td><td><b>${t.pts}</b></td></tr>`).join('')}</tbody></table><p class="line1">Top six make the finals.</p>`;
const problem = () => A.problem === 'tables' || A.problem === 'schema' ? `<div class="notice"><span><b>Run the football script.</b> In Supabase: SQL Editor, New query, paste 04-football.sql, Run.</span><button class="btn" data-act="alload">Try again</button></div>` : '';
function status(list) {
  const owed = list.filter(g => g.owed), off = list.filter(g => g.off), to = m => `<button class="lnk" data-act="almd" data-v="${m}">`;
  return `<p class="als">${!list.some(g => g.in) && !owed.length ? '' : owed.length ? `${to(owed[0].matchday)}${plural(owed.length, 'game')} to catch up on</button>` : 'All caught up'}${off.length ? ` · ${to(off[0].matchday)}<span class="bad-t">${off.length} ${off.length === 1 ? 'doesn’t' : 'don’t'} match</span></button>` : ''}</p>`;
}
function page(tab) {
  const list = season(), s = starts(list), days = Object.keys(s).map(Number).sort((a, b) => a - b), d = today(), on = days.filter(m => s[m] <= d), post = list.filter(g => g.postponed);
  if (!A.md) A.md = on[on.length - 1] || 1;
  const head = `<header class="alhead"><div class="in"><div><div class="kick">FOOTBALL · 2026/27</div><h1>A-League Men</h1></div>${saveHtml()}<div class="altabs">${[['aleague', 'Matchday'], ['aleague-scores', 'All scores'], ['aleague-ladder', 'Ladder']].map(([h, l]) => `<a href="#${h}"${h === tab ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</div></div><div class="slant"></div></header>${problem()}`;
  if (tab === 'aleague-ladder') { const st = steps(list); st.kind = 'matchday'; return `${head}<div class="alcols"><section>${table(list, true)}</section><section><h2 class="alh2">Position after each matchday</h2>${window.HubBBL ? HubBBL.posChart(st, ladder(list).map(t => ({ code: t.c, short: t.c, name: tn(t.c), colour: T[t.c][1] })), A.sel) : ''}</section></div>`; }
  if (tab === 'aleague-scores') {
    const show = A.all ? days : on.length ? on : days.slice(0, 1);
    return `${head}${status(list)}<div class="alall">${show.map(m => { const l = list.filter(g => g.matchday === m); return `<section data-k="md${m}"><h2><button class="lnk" data-act="almd" data-v="${m}" tabindex="-1">Matchday ${m}</button><span>${esc(day(s[m], { day: 'numeric', month: 'short' }))}</span></h2>${l.map(g => `<div class="aa${g.in || g.owed ? '' : ' fut'}" data-game="${esc(g.id)}"${g.off ? ` title="${esc(listed(g))}"` : ''}><span class="t h" title="${esc(tn(g.home))}">${g.home}${mark(g.home)}</span>${goals(g, 'home')}${goals(g, 'away')}<span class="t" title="${esc(tn(g.away))}">${mark(g.away)}${g.away}${g.postponed ? '*' : ''}</span></div>${notes(g, [])}`).join('')}</section>`; }).join('')}</div>
      ${show.some(m => post.some(g => g.matchday === m)) ? '<p class="line1">* Postponed: played later than its matchday</p>' : ''}${days.length > on.length ? `<button class="btn mid" data-act="alall">${A.all ? 'Hide' : 'Show'} coming up</button>` : ''}`;
  }
  const l = A.md === 'p' ? post : list.filter(g => g.matchday === A.md), i = days.indexOf(A.md);
  return `${head}<div class="alcols md"><section><div class="albar"><button class="btn" data-act="almd" data-v="${days[i - 1] || ''}" aria-label="Matchday before" ${i > 0 ? '' : 'disabled'}>◀</button><select class="f" id="alSel" aria-label="Matchday">${days.map(m => opt(String(m), `Matchday ${m}${post.some(g => g.matchday === m) ? ' *' : ''}`, String(A.md))).join('')}${post.length ? opt('p', 'Postponed matches', String(A.md)) : ''}</select><button class="btn" data-act="almd" data-v="${days[i + 1] || ''}" aria-label="Next matchday" ${i >= 0 && i < days.length - 1 ? '' : 'disabled'}>▶</button></div>
    ${l.map(game).join('')}${status(list)}</section><section class="alside">${table(list)}</section></div>`;
}
/* For the Today page: today's games, else the next one. */
function todayHtml() {
  const list = season(), d = today(), l = list.filter(g => g.date === d), next = list.filter(g => g.date > d).sort((a, b) => kick(a).localeCompare(kick(b))), show = l.length ? l : next.slice(0, 1), owed = list.filter(g => g.owed).length;
  return show.length || owed ? `<section data-k="al"><h2 class="sec">A-League Men</h2><div style="height:10px"></div>${show.map(g => `<a class="game al" href="#aleague" data-md="${g.matchday}"><span class="t h">${esc(tn(g.home))}${mark(g.home)}</span><span class="s">${g.home_goals ?? '–'}</span><span class="s">${g.away_goals ?? '–'}</span><span class="t">${mark(g.away)}${esc(tn(g.away))}</span><span class="u">${esc(fmtDate(g.date))}, ${esc(fmtTime(g.start_time))}, ${esc(g.venue || '')}</span></a>`).join('')}${owed ? `<p class="line1"><a href="#aleague" data-md="${list.find(g => g.owed).matchday}">${plural(owed, 'game')} to catch up on</a></p>` : ''}</section>` : '';
}

/* ---------- typing and tapping ---------- */
const view = document.getElementById('view');
/* Both scores in: its scorers open underneath, and the one before folds away. */
view.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.key; if (!k || !k.startsWith(TB + '|') || !/_goals$/.test(e.target.dataset.col)) return;
  const other = e.target.dataset.col === 'home_goals' ? 'away_goals' : 'home_goals'; if (e.target.value.trim() && store.raw(k, other) !== '') { A.auto = k.split('|')[1]; check(); }
}, true);
view.addEventListener('change', e => { if (e.target.id === 'alSel') { A.md = e.target.value === 'p' ? 'p' : +e.target.value; A.auto = ''; paint(); } });
document.addEventListener('click', e => { const a = e.target.closest('[data-md]'); if (a) A.md = +a.dataset.md; }, true);
view.addEventListener('click', e => {
  if (state.page === 'aleague-ladder') { const p = e.target.closest('[data-pc]'); if (p) { A.sel = HubBBL.pcToggle(A.sel, p.dataset.pc); paint(); return; } }
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
  if (a === 'almd' && b.dataset.v) { A.md = +b.dataset.v; A.auto = ''; if (state.page === 'aleague') paint(); else location.hash = '#aleague'; }
  else if (a === 'alfold') { const k = 'al|' + b.dataset.id, open = state.open.has(k) || A.auto === b.dataset.id; if (A.auto === b.dataset.id) A.auto = ''; open ? state.open.delete(k) : state.open.add(k); paint(); }
  else if (a === 'alall') { A.all = !A.all; paint(); }
  else if (a === 'alload') load();
});
window.HubAL = { load, page, todayHtml };
})();
