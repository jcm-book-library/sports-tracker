/* Sports Hub: the football wrap-ups. One page for all five leagues, and the same page for one league.
   A week runs Tuesday to Monday in England, so midweek games join the weekend that follows them.
   A league joins once every score up to the end of that week is typed. Until then nothing of its results is shown.
   Everything is worked out from what football.js already keeps: your scores, and the listed goals and red cards. */
(() => {
'use strict';
const view = document.getElementById('view'), V = { week: '', all: false };
const DAY = 864e5, iso = t => new Date(t).toISOString().slice(0, 10), at = g => Date.parse(`${g.date}T${g.start_time || '12:00'}Z`) - (g.id.startsWith('ALM') ? 0 : 10 * 36e5);   // near enough to the time in England, for the day
const weekOf = t => { const d = Math.floor(t / DAY), dow = (d + 4) % 7; return iso((d + (8 - dow) % 7) * DAY); };   // the Monday that ends it
const th = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'), WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], word = n => WORD[n] || String(n), Cap = s => s[0].toUpperCase() + s.slice(1);
const join = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1], sum = (l, f) => l.reduce((n, x) => n + f(x), 0), by = f => (a, b) => f(b) - f(a);

/* ---------- one game ---------- */
/* Its goals in order, only when the listed ones explain the score you typed. */
function read(g) {
  const goals = ['home', 'away'].flatMap((s, i) => HubFB.readScorers(g[s + '_scorers']).goals.filter(x => x.min != null).map(x => ({ s: i, name: x.name, type: x.type, min: x.min, extra: x.extra || 0 }))), n = i => goals.filter(x => x.s === i).length;
  const G = { g, sc: [g.home_goals, g.away_goals], ok: n(0) === g.home_goals && n(1) === g.away_goals };
  G.reds = ['home', 'away'].flatMap((s, i) => String(g[s + '_reds'] || '').split(/;\s*/).map(t => /^(.*\S)\s+(\d+)(?:\+(\d+))?'?$/.exec(t)).filter(m => m && m[1] !== 'Unknown').map(m => ({ s: i, name: m[1], min: +m[2], extra: +m[3] || 0, red: true })));
  G.reds = G.reds.filter((r, i) => G.reds.findIndex(x => x.s === r.s && x.name === r.name) === i);
  const order = (a, b) => a.min - b.min || a.extra - b.extra; goals.sort(order); G.goals = G.ok ? goals : [];
  const now = [0, 0]; for (const x of G.goals) { now[x.s]++; x.now = [...now]; } G.all = [...G.goals, ...G.reds].sort(order);
  G.win = G.sc[0] > G.sc[1] ? 0 : G.sc[1] > G.sc[0] ? 1 : -1;
  // the goal that settled it: the last one to change who was winning
  const lead = p => Math.sign(p[0] - p[1]); G.goals.forEach((x, i) => { if (lead(x.now) !== lead(i ? G.goals[i - 1].now : [0, 0])) G.turn = x; });
  if (G.turn && lead(G.turn.now) !== lead(G.sc)) G.turn = null;
  // the most each side was in front by
  G.up = [0, 1].map(s => G.goals.reduce((b, x) => x.now[s] - x.now[1 - s] > b.by ? { by: x.now[s] - x.now[1 - s], now: x.now } : b, { by: 0 }));
  return G;
}
const mins = x => x.min + x.extra, clockText = x => `${x.min}${x.extra ? '+' + x.extra : ''}'`, inThe = x => `in the ${th(mins(x))} minute`;

/* ---------- one league, one week ---------- */
function build(L, wk) {
  const end = Date.parse(wk) + DAY, start = end - 7 * DAY, T = L.cfg.teams, tn = L.tn, all = L.season(), upTo = all.filter(g => at(g) < end), now = clockNow();
  const games = upTo.filter(g => at(g) >= start && !(g.postponed && !g.in && !g.real)), owed = upTo.filter(g => g.owed).length, coming = games.filter(g => !g.in && !g.owed && kickAt(g) >= now).length;
  const R = { L, page: L.cfg.page, name: L.cfg.name, games: games.length, owed, coming, on: games.length > 0 && !owed && !coming && games.every(g => g.in) };
  if (!R.on) return R;
  const past = upTo.filter(g => g.in && at(g) < start), was = L.ladder(past), is = L.ladder(upTo), P = l => Object.fromEntries(l.map((t, i) => [t.c, i + 1])), p0 = P(was), p1 = P(is), size = is.length, early = !was.length || sum(was, t => t.p) / size < 5;
  Object.assign(R, { list: games.map(read), is, was, p0, p1, early, size, goals: sum(games, g => g.home_goals + g.away_goals) });
  // every club's results, oldest first, up to the end of the week
  const run = {}; for (const g of upTo.filter(g => g.in).sort((a, b) => at(a) - at(b))) for (const [c, f, a] of [[g.home, g.home_goals, g.away_goals], [g.away, g.away_goals, g.home_goals]]) (run[c] || (run[c] = [])).push({ r: f > a ? 'W' : f === a ? 'D' : 'L', g });
  R.run = run; const streak = (c, i, ok) => { let n = 0; for (let k = i; k >= 0 && ok(run[c][k].r); k--) n++; return n; }, idx = (c, g) => run[c].findIndex(x => x.g.id === g.id);
  R.stories = [];
  for (const G of R.list) {
    const g = G.g, c = [g.home, g.away], n = c.map(tn), w = G.win, l = 1 - w, won = w >= 0, sc = won ? `${G.sc[w]}–${G.sc[l]}` : `${G.sc[0]}–${G.sc[0]}`, S = [], put = (pts, head, text) => S.push({ pts, head, text });
    const place = i => early ? '' : p0[c[i]] === 1 ? 'top' : p0[c[i]] === size ? 'bottom' : '', titled = i => place(i) === 'top' ? `Leaders ${n[i]}` : place(i) === 'bottom' ? `Bottom club ${n[i]}` : n[i], other = i => place(i) === 'top' ? `leaders ${n[i]}` : place(i) === 'bottom' ? `bottom club ${n[i]}` : n[i];
    const last = G.turn, late = last && mins(last) >= 85 && last.min >= 85, total = G.sc[0] + G.sc[1], many = {}; for (const x of G.goals) if (x.type !== 'og') (many[x.s + x.name] || (many[x.s + x.name] = [])).push(x);
    const pair = Object.values(many).sort(by(x => x.length))[0], reds = i => G.reds.filter(r => r.s === i), beat = won ? `${n[w]} beat ${other(l)} ${sc}.` : `${n[0]} ${sc} ${n[1]}.`;
    // facts for the line underneath, in order of interest
    const f = []; if (pair && pair.length === 2) { const r = G.reds.find(r => r.s === pair[0].s && r.name === pair[0].name), first = r && mins(pair[1]) < mins(r); f.push(first ? `${pair[0].name} scored twice, then was sent off${r.min <= 45 ? ' before half-time' : ''}.` : `${pair[0].name} scored twice.`); if (first) G.said = r; }
    if (won) for (const i of [w, l]) { const k = reds(i).filter(r => r !== G.said).length; if (k) f.push(`${n[i]} had ${k === 1 ? 'a player' : word(k)} sent off.`); }
    if (won && G.up[l].by >= 2) {   // two or more down, and won
      const lv = [...G.goals].reverse().find(x => x.now[0] === x.now[1] && x !== last && x.s === l), was2 = `${G.up[l].now[l]}–${G.up[l].now[w]}`;
      put(9 + G.up[l].by + (late ? 4 : 0), late ? `${titled(l)} led ${place(w) === 'top' ? 'leaders ' : ''}${n[w]} ${was2}, and lost ${sc} ${inThe(last)}.` : `${titled(w)} were ${was2} down to ${n[l]}, and won ${sc}.`, [...f, lv && mins(lv) >= 60 ? `They got back to ${lv.now[0]}–${lv.now[1]} ${inThe(lv)}.`.replace('They', n[l]) : '', last.type === 'og' ? 'An own goal settled it.' : `${last.name} scored the winner.`].filter(Boolean).slice(0, 2).join(' '));
    } else if (!won && total && Math.max(G.up[0].by, G.up[1].by) >= 2) {
      const i = G.up[0].by >= 2 ? 0 : 1; put(4.5 + G.up[i].by + (late ? 3 : 0), `${n[i]} let a ${G.up[i].now[i]}–${G.up[i].now[1 - i]} lead go.`, `${n[1 - i]} drew ${sc}${last ? `, level ${inThe(last)}` : ''}.`);
    }
    if (won && reds(w).length - reds(l).length > 0) { const k = reds(w).length, before = last && mins(reds(w)[0]) < mins(last); if (k > 1 || before) put(k > 1 ? 10 : 5.5, `${k > 1 ? Cap(word(11 - k)) + ' men' : 'Ten men'}, and still a win.`, `${n[w]} had ${k > 1 ? word(k) : 'a player'} sent off and beat ${other(l)} ${sc}.`); }
    if (pair && pair.length >= 3) put(6 + 2 * (pair.length - 3) + (won ? 1 : 0), `${pair[0].name} scored ${word(pair.length)}.`, beat);
    if (won && !early) { const gap = p0[c[w]] - p0[c[l]]; if (p0[c[w]] === size && p0[c[l]] === 1) put(11, `Bottom beat top.`, beat); else if (p0[c[l]] === 1) put(6 + gap / 5, `Leaders ${n[l]} lost.`, `${n[w]}, ${th(p0[c[w]])} before the game, beat them ${sc}.`); else if (gap >= size * .6) put(3 + gap / 6, `${n[w]} upset ${n[l]}.`, `They were ${th(p0[c[w]])} and ${th(p0[c[l]])}. It finished ${sc}.`); }
    if (won && G.sc[w] - G.sc[l] >= 4) put(4 + 1.6 * (G.sc[w] - G.sc[l] - 4), `${n[w]} hit ${word(G.sc[w])}.`, `They beat ${other(l)} ${sc}.${f[0] ? ' ' + f[0] : ''}`);
    if (total >= 7) put(4.5 + (total - 7), `${Cap(word(total))} goals.`, beat);
    if (won && late) put(3.4 + (mins(last) - 85) / 6 + (last.now[l] ? 1 : 0), `${n[w]} won it ${inThe(last)}.`, `${last.type === 'og' ? 'An own goal' : last.name + (last.type === 'pen' ? '’s penalty' : '')} made it ${sc} ${w ? 'at' : 'against'} ${n[l]}.`);
    // runs that ended or got longer. The season's first defeat or win beats any run.
    for (const i of [0, 1]) {
      const k = idx(c[i], g), r = run[c[i]][k].r, un = streak(c[i], k - 1, x => x !== 'L'), wins = streak(c[i], k - 1, x => x === 'W'), dry = streak(c[i], k - 1, x => x !== 'W'), lost = streak(c[i], k - 1, x => x === 'L'), res = r === 'L' ? `${n[1 - i]} beat them ${sc}.` : `They beat ${other(1 - i)} ${sc}.`;
      if (r === 'L' && un >= 10) put((un === k ? 10 : 6) + un / 6, `${n[i]} finally lose.`, `They went ${un} games unbeaten. ${res}`);
      else if (r === 'L' && wins >= 5) put(3.5 + wins / 3, `${n[i]}’s run is over.`, `They had won ${word(wins)} in a row. ${res}`);
      if (r === 'W' && dry >= 8) put((dry === k ? 8 : 4) + dry / 5, `${n[i]} win at last.`, `It’s their first win in ${word(dry + 1)}. ${res}`); else if (r === 'W' && lost >= 5) put(3 + lost / 3, `${n[i]} stop the slide.`, `They had lost ${word(lost)} in a row. ${res}`);
      const nxt = run[c[i]][k + 1], done = !nxt || at(nxt.g) >= end; if (done && r === 'W' && wins >= 5) put(3.5 + wins / 2, `${n[i]} have won ${word(wins + 1)} in a row.`, res); if (done && r === 'L' && lost >= 4) put(2.6 + lost / 2, `${n[i]} have lost ${word(lost + 1)} in a row.`, res);
    }
    if (!S.length) continue; S.sort(by(x => x.pts)); const [a, ...more] = S;
    R.stories.push({ L, R, G, id: g.id, clubs: c, pts: a.pts + sum(more, x => x.pts) * .25 + (place(0) && place(1) && place(0) !== place(1) ? 2 : 0), head: a.head, text: a.text });
  }
  // a new club at the bottom, or the top
  const lastGame = c => { const x = run[c][run[c].length - 1]; return at(x.g) >= start ? x : null; }, tell = x => { const g = x.g, h = c => g.home === c; return c => { const [f, a] = h(c) ? [g.home_goals, g.away_goals] : [g.away_goals, g.home_goals], o = tn(h(c) ? g.away : g.home); return f > a ? `beat ${o} ${f}–${a}` : f < a ? `lost ${a}–${f} to ${o}` : `drew ${f}–${a} with ${o}`; }; };
  const top = is[0].c, foot = is[size - 1].c, oldTop = !early && was[0].c, oldFoot = !early && was[size - 1].c;
  if (oldFoot && oldFoot !== foot && lastGame(foot)) R.stories.push({ L, R, id: lastGame(foot).g.id, clubs: [foot], pts: 5.5 + (p0[foot] < size - 2 ? 1 : 0), head: `${tn(foot)} are bottom.`, text: `They ${tell(lastGame(foot))(foot)}, and ${tn(oldFoot)} climbed above them.` });
  const lead = is[0].pts - is[1].pts, level = is[0].pts === is[1].pts; R.topClub = top;
  R.topLine = oldTop && oldTop !== top ? `${tn(top)} ${lastGame(top) ? tell(lastGame(top))(top) + ' and went' : 'are'} top${level ? ' on goal difference' : ''}.` : level ? `${tn(top)} and ${tn(is[1].c)} are level on points at the top.` : `${tn(top)} are ${lead === 1 ? 'a point' : word(lead) + ' points'} clear at the top.`;
  if (oldTop && oldTop !== top) R.stories.push({ L, R, id: 'top' + L.cfg.comp, clubs: [top], isTop: true, pts: 6, head: `${tn(top)} go top.`, text: `They took over from ${tn(oldTop)}${lastGame(oldTop) ? `, who ${tell(lastGame(oldTop))(oldTop)}` : ''}.` });
  R.stories.sort((a, b) => b.pts - a.pts || (a.id < b.id ? -1 : 1));
  const move = early ? [] : is.map((t, i) => ({ c: t.c, to: i + 1, from: p0[t.c], d: p0[t.c] - i - 1 })); R.up = move.filter(m => m.d >= 2).sort((a, b) => b.d - a.d || a.to - b.to); R.down = move.filter(m => m.d <= -2).sort((a, b) => a.d - b.d || a.to - b.to);
  R.late = R.list.filter(G => G.turn && G.turn.min >= 85).map(G => { const w = G.win, [h, a] = [tn(G.g.home), tn(G.g.away)], s = G.turn.s, sc = w < 0 ? `${G.sc[0]}–${G.sc[1]}` : `${G.sc[w]}–${G.sc[1 - w]}`; return { L, m: G.turn, text: w === 0 ? `${h} beat ${a} ${sc}` : w === 1 ? `${a} won ${sc} at ${h}` : s === 0 ? `${h} drew ${sc} with ${a}` : `${a} drew ${sc} at ${h}` }; });
  const pl = {}; for (const G of R.list) for (const x of G.goals) if (x.type !== 'og') { const c = x.s ? G.g.away : G.g.home, k = c + x.name; (pl[k] || (pl[k] = { c, name: x.name, n: 0 })).n++; } R.two = Object.values(pl).filter(p => p.n > 1).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  return R;
}
const clockNow = () => new Date().toLocaleString('sv-SE', { timeZone: 'Australia/Melbourne' }).slice(0, 16), kickAt = g => `${g.date} ${g.start_time || '00:00'}`;

/* ---------- the weeks ---------- */
const leagues = () => HubFB.english(), every = () => [...leagues(), ...HubFB.all().filter(l => l.cfg.page === 'aleague')];   // the A-League has its own page, outside the English one
const set = only => only ? every().filter(l => l.cfg.page === only) : leagues();
/* Worked out once for each drawing: the same tables serve Today, the page and its buttons. */
let memo = null; const made = (page, wk) => { if (!memo) { memo = new Map(); setTimeout(() => { memo = null; }, 0); } const k = page + wk; if (!memo.has(k)) memo.set(k, build(every().find(l => l.cfg.page === page), wk)); return memo.get(k); };
const shift = (wk, n) => iso(Date.parse(wk) + n * 7 * DAY), thisWeek = () => weekOf(Date.parse(clockNow().replace(' ', 'T') + 'Z') - 10 * 36e5);
const first = () => weekOf(Math.min(...leagues().flatMap(l => l.cfg.games.map(at))));
const parts = (wk, only) => set(only).map(l => made(l.cfg.page, wk)).filter(r => r.games);
/* The newest week with a league finished, looking back a month; else this week. */
const newest = only => { const w0 = thisWeek(); for (let i = 0; i < 5; i++) { const wk = shift(w0, -i); if (wk >= first() && parts(wk, only).some(r => r.on)) return wk; } return w0; };
function dates(wk, only) {
  const end = Date.parse(wk) + DAY, t = set(only).flatMap(l => l.rows()).filter(g => at(g) < end && at(g) >= end - 7 * DAY && !(g.postponed && g.real_home == null)).map(at); if (!t.length) t.push(end - 3 * DAY, end - DAY);
  const f = (x, m) => new Date(x).toLocaleDateString('en-AU', { timeZone: 'UTC', day: 'numeric', ...(m ? { month: 'long' } : {}) }), a = Math.min(...t), b = Math.max(...t), one = iso(a) === iso(b); return one ? f(a, 1) : `${f(a, iso(a).slice(0, 7) !== iso(b).slice(0, 7))} to ${f(b, 1)}`;
}

/* ---------- drawing ---------- */
const say = t => esc(t).replace(/\d+–\d+/g, '<span class="nw">$&</span>');   // a score never breaks over two lines
const tag = L => `<p class="rutag">${esc(L.cfg.name)}</p>`, colour = L => `ruc-${L.cfg.page}`;
/* The best stories, the first one kept. No club twice; another from the same league has to be clearly better, so one wild league can't take the page. */
function choose(list, n) {
  const out = [], clubs = new Set(), k = {}; let l = [...list];
  while (l.length && out.length < n) { const s = out.length ? l.reduce((a, b) => b.pts - 4 * (k[b.R.page] || 0) > a.pts - 4 * (k[a.R.page] || 0) ? b : a) : l[0]; out.push(s); s.clubs.forEach(c => clubs.add(s.R.page + c)); k[s.R.page] = (k[s.R.page] || 0) + 1; l = l.filter(x => !x.clubs.some(c => clubs.has(x.R.page + c))); }
  return out;
}
function goalsHtml(s) {
  const G = s.G, g = G.g, L = s.L; if (!G.goals.length) return '';
  return `<div class="rutl"><div class="sc"><span class="t">${L.mark(g.home)}${esc(L.tn(g.home))}</span><b>${G.sc[0]}–${G.sc[1]}</b><span class="t">${esc(L.tn(g.away))}${L.mark(g.away)}</span></div>${G.all.map(x => { const t = x.red ? `<span class="rured">Red card: ${esc(x.name)}</span>` : `${esc(x.name)}${x.type === 'pen' ? ' (pen)' : x.type === 'og' ? ' (OG)' : ''}`, sc = x.red ? '' : `<small>${x.now[0]}–${x.now[1]}</small>`; return `<div class="g"><span>${x.s ? '' : `${t} ${sc}`}</span><b>${clockText(x)}</b><span>${x.s ? `${sc} ${t}` : ''}</span></div>`; }).join('')}</div>`;
}
const lateHtml = (l, tags) => { const end = Math.max(97, ...l.map(x => mins(x.m))); return `<div class="rulate">${l.map(x => `<div class="${tags ? colour(x.L) : ''}"><span>${say(x.text)}</span><span class="b"><b style="left:${((mins(x.m) - 85) / (end - 85) * 100).toFixed(1)}%">${clockText(x.m)}</b></span></div>`).join('')}</div>`; };
const moves = (l, L, n = 3) => { const m = l.slice(0, n); return m.map(x => `<span class="t">${L.mark(x.c)}${esc(L.tn(x.c))}, ${th(x.from)} to ${th(x.to)}</span>`).join(''); };
const left = r => r.owed ? `${plural(r.owed, 'score')} to type.` : `${plural(r.coming, 'game')} still to play.`;
const chips = (only, wk) => `<div class="chips runav">${[['', 'All five'], ...leagues().map(l => [l.cfg.page, l.cfg.name])].map(([p, n]) => `<a class="chip" href="#roundup${p ? '-' + p : ''}"${p === only ? ' aria-current="page"' : ''}>${esc(n)}</a>`).join('')}</div>`;
function page(tab) {
  const only = tab === 'roundup' ? '' : tab.slice(8), L1 = every().find(l => l.cfg.page === only); set(only).forEach(l => l.look());   // goals and red cards come in when first needed
  const wk = V.week || newest(only), P = parts(wk, only), on = P.filter(r => r.on), w0 = thisWeek(), busy = set(only).some(l => l.busy());
  const head = `<header class="ruhead"><div class="bands">${(only === 'aleague' ? [L1] : leagues()).map(l => `<i class="${colour(l)}"></i>`).join('')}</div><div class="in"><p>${only ? esc(L1.cfg.name) : 'English Football'}, ${dates(wk, only)}</p><h1>Wrap&#8209;Up</h1><p>${on.length ? `${plural(sum(on, r => r.games), 'game')}, ${plural(sum(on, r => r.goals), 'goal')}` : '&nbsp;'}</p>${saveHtml()}</div></header>`;
  const nav = `<div class="rutop">${only === 'aleague' ? '<span></span>' : chips(only, wk)}<div class="ruwk"><button class="btn" data-act="ruwk" data-v="${shift(wk, -1)}" aria-label="Week before"${wk <= first() ? ' disabled' : ''}>◀</button><button class="btn" data-act="ruwk" data-v="${shift(wk, 1)}" aria-label="Next week"${wk >= w0 ? ' disabled' : ''}>▶</button></div></div>`;
  if (!on.length) return `${head}${nav}<div class="ru"><p class="big">${P.length ? 'Not ready yet.' : 'No games this week.'}</p>${P.map(waitHtml).join('')}</div>`;
  const pool = on.flatMap(r => r.stories).sort((a, b) => b.pts - a.pts), games = pool.filter(s => s.G && s.G.goals.length), lead = games[0], used = choose([...(lead ? [lead] : []), ...pool.filter(s => s !== lead)], only ? 5 : 4), rest = used.filter(s => s !== lead), late = on.flatMap(r => r.late).sort((a, b) => mins(a.m) - mins(b.m));
  const leadHtml = lead ? `<section class="rulead ${colour(lead.L)}"><div>${only ? '' : tag(lead.L)}<p class="big">${say(lead.head)}</p><p>${say(lead.text)}</p></div>${goalsHtml(lead)}</section>` : '', stories = rest.length ? `<section class="rust">${rest.map(s => `<div class="${colour(s.L)}">${only ? '' : tag(s.L)}<h3>${say(s.head)}</h3><p>${say(s.text)}</p></div>`).join('')}</section>` : '';
  const lateSec = late.length ? `<section><h2 class="sec">Late goals that changed the result</h2>${lateHtml(V.all ? late : late.slice(-12), !only)}${late.length > 12 ? `<button class="btn mid" data-act="ruall">${V.all ? 'Show fewer' : `Show all ${late.length}`}</button>` : ''}</section>` : '';
  const wait = busy ? '<p class="q rubusy">Collecting goals and cards…</p>' : '', body = only ? leagueHtml(on[0]) : `<section><h2 class="sec">League by league</h2>${P.map(r => r.on ? shortHtml(r, used) : waitHtml(r)).join('')}</section>`;
  return `${head}${nav}<div class="ru">${wait}${leadHtml}${stories}${lateSec}${body}</div>`;
}
const waitHtml = r => `<div class="rulg ${colour(r.L)}"><h3>${esc(r.name)}</h3><div><p class="q">${left(r)} Its stories join in when ${r.owed ? 'they’re done' : 'they’re in'}.</p>${r.owed ? `<a href="#${r.page}">Type the scores</a>` : ''}</div></div>`;
/* A league's two lines on the full page: who is top, and its best story not told above. */
function shortHtml(r, used) {
  const told = new Set(used.flatMap(s => s.R.page === r.page ? s.clubs : [])), topTold = used.some(s => s.R === r && s.isTop), next = r.stories.filter(s => !s.isTop && !s.clubs.some(c => told.has(c))).slice(0, topTold ? 2 : 1);
  return `<div class="rulg ${colour(r.L)}"><h3>${esc(r.name)}</h3><div>${topTold ? '' : `<p>${say(r.topLine)}</p>`}${next.map(s => `<p>${say(s.head)} ${say(s.text)}</p>`).join('')}<a href="#roundup-${r.page}">Open the ${esc(r.name)} Wrap-Up</a></div><div class="mv">${r.up.length ? `<small>Biggest ${r.up.length === 1 ? 'climb' : 'climbs'}</small>${moves(r.up, r.L, 2)}` : ''}</div></div>`;
}
function leagueHtml(r) {
  const L = r.L, days = [...new Set(r.list.map(G => iso(at(G.g))))].sort(), side = (G, s) => `<span class="t${G.win === (s === 'home' ? 0 : 1) ? ' won' : ''}">${s === 'home' ? '' : L.mark(G.g[s])}${esc(L.tn(G.g[s]))}${s === 'home' ? L.mark(G.g[s]) : ''}</span>`;
  return `<section><h2 class="sec">Results</h2><div class="rures">${days.map(d => `<div><h3>${new Date(d + 'T12:00Z').toLocaleDateString('en-AU', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')}</h3>${r.list.filter(G => iso(at(G.g)) === d).map(G => `<div class="r">${side(G, 'home')}<b>${G.sc[0]}–${G.sc[1]}</b>${side(G, 'away')}</div>`).join('')}</div>`).join('')}</div></section>
  <div class="ru3"><section><h2 class="sec">The table</h2><p>${say(r.topLine)}</p>${r.up.length ? `<div class="mv"><small>Up</small>${moves(r.up, L)}</div>` : ''}${r.down.length ? `<div class="mv"><small>Down</small>${moves(r.down, L)}</div>` : ''}<a href="#${r.page}-ladder">Open the full table</a></section>
  ${r.two.length ? `<section><h2 class="sec">Two goals or more</h2>${r.two.map(p => `<div class="p"><span class="t">${L.mark(p.c)}<span>${esc(p.name)}<small>${esc(L.tn(p.c))}</small></span></span><b>${p.n}</b></div>`).join('')}</section>` : ''}</div>`;
}
/* For the panel on the right: the newest week for all of English football, then one for each league. */
const keyFor = (wk, on) => wk + ' ' + on.length;
function cards() {
  const out = []; let lead = null;
  for (const only of ['', ...every().map(l => l.cfg.page)]) {
    const wk = newest(only), on = parts(wk, only).filter(r => r.on); if (!on.length || (!only && on.length < 2)) continue;
    const pool = on.flatMap(r => r.stories).sort(by(s => s.pts)); let s = pool.find(x => x.G && x.G.goals.length) || pool[0]; if (!only) lead = s; else if (lead && s && s.id === lead.id) s = pool.find(x => x.id !== lead.id);
    out.push({ page: only ? 'roundup-' + only : 'roundup', name: only ? on[0].name : 'English Football', key: keyFor(wk, on), end: wk, head: s ? s.head : on[0].topLine, text: s ? s.text : `${plural(on[0].games, 'game')}, ${plural(on[0].goals, 'goal')}.` });
  }
  return out;
}
const showing = tab => { const only = tab === 'roundup' ? '' : tab.slice(8), wk = V.week || newest(only); return keyFor(wk, parts(wk, only).filter(r => r.on)); };
view.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act; if (!state.page.startsWith('roundup')) return; else if (a === 'ruwk') { V.week = b.dataset.v; V.all = false; paint(); window.scrollTo(0, 0); } else if (a === 'ruall') { V.all = !V.all; paint(); } });
window.HubRU = { page, cards, showing, latest: () => { V.week = ''; V.all = false; }, build: (p, wk) => build(every().find(l => l.cfg.page === p), wk), choose };
})();
