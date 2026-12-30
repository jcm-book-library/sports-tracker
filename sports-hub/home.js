/* Sports Hub: the front of the app. Today, Results and Upcoming; the Latest Wrap-Ups panel on the right; and the Test wrap-up.
   Games come from each sport's own file (HubFB.games, HubBBL.games) in one shape, so a new sport only has to offer games() and a wrap-up card.
   Football scores typed on these pages use the same boxes, and the same saving, as the league pages. The one thing saved from here is a game sent to The Brain. */
(() => {
'use strict';
const READ = 'jcm-sports-read', SIDE = 'jcm-sports-side', DAY = 864e5;
const S = { fold: {}, only: '', back: 0, on: 0, side: LS.get(SIDE, {}) };
const HOME = ['today', 'results', 'upcoming'];
/* page, name, colour, sport: in the order they are listed */
const COMPS = [['tests', 'Test Cricket', '#c4e93a', 'Cricket'], ['bigbash', 'Big Bash', '#e5ff00', 'Cricket'], ['epl', 'Premier League', '#00e67a', 'Football'], ['aleague', 'A-League Men', '#6f7bff', 'Football'], ['championship', 'Championship', '#ffc02e', 'Football'], ['league-one', 'League One', '#ff9a76', 'Football'], ['league-two', 'League Two', '#5ce1d2', 'Football'], ['national-league', 'National League', '#ff9b3d', 'Football'], ['formula-e', 'Formula E', '#c8ff4a', 'Motorsport']];
const comp = p => COMPS.find(c => c[0] === p), move = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
const long = d => new Date(d + 'T12:00Z').toLocaleDateString('en-AU', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
const swatch = c => `<i class="hsw" style="background:${c}" aria-hidden="true"></i>`;

/* ---------- every game between two dates ---------- */
function tests(a, b) {
  const T = today();
  return matches().map(m => {
    const B = book(m), over = !!(B.M.winner || B.auto) || T > m.end_date, on = !over && T >= m.start_date, date = over ? (m.end_date < T ? m.end_date : T) : on ? T : m.start_date;
    const side = (c, h) => `<a class="t${h ? ' h' : ''}" href="#tests" data-match="${esc(m.id)}" tabindex="-1">${h ? esc(tname(c)) : ''}${FLAGS[c] ? flagImg(c, 'fl') : ''}${h ? '' : esc(tname(c))}</a>`, day = Math.round((Date.parse(T) - Date.parse(m.start_date)) / DAY) + 1;
    return { page: 'tests', id: m.id, date, time: m.start_time || '10:30', over, live: on, say: `${tname(m.home)} v ${tname(m.away)}, ${m.title}`, end: m.end_date, h: side(m.home, true), a: side(m.away), mid: B.used.length ? `<b>${esc(B.score(m.home) || '–')}</b><b>${esc(B.score(m.away) || '–')}</b>` : '', under: `${m.title}, ${m.city} · ${on ? `Day ${day}${B.used.length ? ' · ' + B.state : ''}` : B.state}` };
  }).filter(g => g.date >= a && g.date <= b);
}
const all = (a, b) => [...tests(a, b), ...(window.HubBBL ? HubBBL.games(a, b) : []), ...(window.HubFB ? HubFB.games(a, b) : []), ...(window.HubMotor ? HubMotor.games(a, b) : [])].sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time));

/* ---------- one game into The Brain ----------
   The Brain (the owner's planner) shares this database and sign-in. A tap puts one line on the game's day in its calendar (brain.plan); another tap takes it off.
   The line's id holds the game and the date and time that were sent, so every device knows which games are in, and a moved kick-off can be put right.
   Only lines this button made are ever touched, and never once the owner has changed them there. */
const BR = { uid: '', at: 0, rows: {}, busy: {}, says: {}, reading: false, timer: 0 };
const brainId = g => `sh-${g.id}-${g.date.replace(/-/g, '')}${(g.time || 'none').replace(':', '')}`;
const brainRead = r => { const m = /^sh-(.+)-(\d{4})(\d\d)(\d\d)(\d{4}|none)$/.exec(r.id || ''); return m && { game: m[1], date: `${m[2]}-${m[3]}-${m[4]}`, time: m[5] === 'none' ? '' : m[5].slice(0, 2) + ':' + m[5].slice(2) }; };
const brain = (path, o = {}) => sb.api('plan' + path, { ...o, schema: 'brain' });
const brainGet = async id => (await brain(`?id=like.${encodeURIComponent(`sh-${id ? id + '-' : ''}*`)}&select=*&order=row_id${id ? '' : `&date=gte.${today()}&limit=1000`}`) || []).filter(r => { const x = brainRead(r); return x && (!id || x.game === id); });
const asSent = r => { const x = brainRead(r); return x.date === r.date && x.time === (r.time || ''); };   // still on the day and time the hub gave it
const brainHere = () => { if (BR.uid !== store.uid) Object.assign(BR, { uid: store.uid, at: 0, rows: {}, busy: {}, says: {} }); return store.uid; };
async function brainLoad(force) {
  const uid = brainHere(); if (!uid || BR.reading || !sb.signedIn() || (!force && Date.now() - BR.at < 6e5)) return;
  BR.reading = true; BR.at = Date.now();
  try { const l = await brainGet(); if (BR.uid === uid) { BR.rows = Object.fromEntries(l.map(r => [brainRead(r).game, r])); paint(); } } catch (e) { /* no signal: the buttons still work, and look again before adding */ }
  BR.reading = false;
}
/* A game in The Brain whose date or time has moved since it was sent, or whose teams are now known. */
async function brainMoved() {
  const T = today(), uid = BR.uid, sent = Object.entries(BR.rows).filter(([k, r]) => r.date >= T && !r.done && !BR.busy[k] && asSent(r)); if (!sent.length) return;
  const by = Object.fromEntries(all(move(T, -7), move(T, 400)).map(g => [g.id, g]));
  for (const [k, r] of sent) {
    const g = by[k], ch = {}; if (!g || g.over || g.live) continue;
    if (g.id && brainId(g) !== r.id) Object.assign(ch, { id: brainId(g), date: g.date, time: g.time || null, end_date: g.end || null });
    if (g.tbc && r.title === g.tbc && g.say !== g.tbc) ch.title = g.say;
    if (!Object.keys(ch).length) continue;
    BR.busy[k] = 'quiet'; try { const got = await brain(`?row_id=eq.${r.row_id}&id=eq.${encodeURIComponent(r.id)}&date=eq.${r.date}&time=${r.time ? 'eq.' + encodeURIComponent(r.time) : 'is.null'}`, { method: 'PATCH', body: ch, prefer: 'return=representation' }); if (BR.uid === uid) { if (got && got[0]) BR.rows[k] = got[0]; else BR.at = 0; } } catch (e) { /* next time */ } delete BR.busy[k];
  }
}
const brainSoon = () => { brainLoad(); clearTimeout(BR.timer); BR.timer = setTimeout(brainMoved, 1500); };
async function brainTap(id) {
  const uid = brainHere(), g = all(move(today(), -7), move(today(), 400)).find(x => x.id === id); if (!uid || !g || BR.busy[id]) return;
  const off = !!BR.rows[id]; BR.busy[id] = off ? 'Taking off…' : 'Adding…'; delete BR.says[id]; paint(); let row = null, say = '';
  try {
    row = (await brainGet(id))[0] || null;   // what is there now, in case another device got in first or an answer was lost
    if (off && row) {
      if (!asSent(row) || row.done || row.countdown || row.notes || row.people) say = 'Changed in The Brain, so remove it there';
      else { await brain(`?row_id=eq.${row.row_id}`, { method: 'DELETE' }); row = null; }
    } else if (!off && !row) {
      const got = await brain('', { method: 'POST', body: [{ id: brainId(g), date: g.date, ...(g.end ? { end_date: g.end } : {}), time: g.time || null, title: g.say, category: 'Sport', type: comp(g.page)[1] }], prefer: 'return=representation' });
      row = got && got[0]; if (!row) throw 0;
    }
  } catch (e) { row = BR.rows[id] || null; say = 'That didn’t go through, try again'; }
  if (BR.uid !== uid) return; if (row) BR.rows[id] = row; else delete BR.rows[id]; if (say) BR.says[id] = say; delete BR.busy[id]; paint();
}
const brainBtn = g => { if (g.over || g.live || !g.date) return ''; const b = BR.busy[g.id], on = !!BR.rows[g.id]; return `<button class="brn" data-act="hbrain" data-v="${esc(g.id)}" aria-pressed="${on}" aria-label="${on ? `${esc(g.say)} is in The Brain, take it off` : `Add ${esc(g.say)} to The Brain`}">${b && b !== 'quiet' ? b : on ? 'In Brain ✓' : 'Add to Brain'}</button>`; };
const brainSay = g => BR.says[g.id] ? `<span class="u bad-t" role="status">${esc(BR.says[g.id])}</span>` : '';

/* ---------- drawing the lists ---------- */
function row(g) {
  if (g.race && !g.over && !g.live) { const R = g.race; return `<div class="hg rc" data-k="${esc('h|' + g.id)}"><a class="t" data-mrace="${esc(g.id)}" href="#${g.page}">${R.flag}<span>${esc(R.name)}<small>Round ${R.round}</small></span></a><span class="m up"><span class="ko">${g.time ? esc(fmtTime(g.time)) : 'Time TBC'}</span>${brainBtn(g)}</span>${brainSay(g)}</div>`; }
  if (g.race) { const R = g.race; return `<a class="hg rc" data-k="${esc('h|' + g.id)}" data-mrace="${esc(g.id)}" href="#${g.page}"><span class="t">${R.flag}<span>${esc(R.name)}<small>Round ${R.round}</small></span></span>${R.pod.length ? `<span class="pod">${R.pod.map(p => `<span><b class="p${p.n}">${p.n}</b>${p.bar}${esc(p.name)}</span>`).join('')}</span>` : `<span class="m${g.live ? ' live' : ''}"><span class="ko">${g.owed ? 'Enter result' : 'On now'}</span></span>`}</a>`; }
  const bb = brainBtn(g), mid = g.mid || `<span class="ko">${g.live ? 'On now' : esc(fmtTime(g.time))}</span>`;
  return `<div class="hg${g.page === 'tests' ? ' tst' : ''}" data-k="${esc('h|' + g.id)}">${g.h}<span class="m${g.live ? ' live' : ''}${bb ? ' up' : ''}">${mid}${bb}</span>${g.a}${g.under ? `<span class="u">${esc(g.under)}</span>` : ''}${brainSay(g)}${g.off ? '<span class="u bad-t">Doesn’t match</span>' : ''}</div>`;
}
/* Leagues with one game sit side by side; more than four games fold to a line. */
function groups(list, key, most = 4) {
  const l = COMPS.map(c => ({ c, g: list.filter(g => g.page === c[0]) })).filter(x => x.g.length).sort((x, y) => (y.c[0] === 'tests') - (x.c[0] === 'tests') || (x.g.length > 1) - (y.g.length > 1));
  return `<div class="hgs">${l.map(({ c, g }) => {
    const k = key + c[0], open = S.fold[k] ?? g.length <= most, owed = g.filter(x => x.owed).length, first = g.find(x => !x.over);
    return `<div class="hgr${g.length === 1 && c[0] !== 'tests' ? ' one' : ''}" data-k="${esc(k)}"><button class="hgh" data-act="hfold" data-key="${esc(k)}" data-v="${open ? 0 : 1}" aria-expanded="${open}">${swatch(c[2])}<b>${c[1]}</b><span>${plural(g.length, g[0].race ? 'race' : 'game')}${first && g.length > 1 && !first.live && first.time ? ', from ' + esc(fmtTime(first.time)) : ''}</span>${owed ? `<em>${owed} to fill in</em>` : ''}<i aria-hidden="true">${open ? '−' : '+'}</i></button>${open ? `<div class="hgl">${g.map(row).join('')}</div>` : ''}</div>`;
  }).join('')}</div>`;
}
const section = (name, note, body) => `<section class="hs" data-k="${esc('s' + name)}"><div class="hsh"><h2>${esc(name)}</h2><span>${esc(note)}</span></div>${body}</section>`;
function todayPage(T) {
  const near = all(move(T, -1), move(T, 1)), now = near.filter(g => !g.over && (g.date === T || g.live)), last = near.filter(g => g.over); let next = near.filter(g => !g.over && !g.live && g.date > T), note = 'Overnight and tomorrow';
  if (!next.length) { const l = all(move(T, 2), move(T, 30)).filter(g => !g.over); next = l.filter(g => g.date === l[0].date); if (l.length) note = long(l[0].date); }
  return section('Today / Ongoing', now.length ? 'Still to finish today' : '', now.length ? groups(now, 't') : '<p class="q">Nothing more today.</p>')
    + section('Latest Results', last.length ? 'Yesterday and overnight' : '', last.length ? groups(last, 'l') : '<p class="q">Nothing finished since yesterday morning. <a href="#results">See all results</a></p>')
    + section('Upcoming', next.length ? note : '', next.length ? groups(next, 'u') : '<p class="q">Nothing coming up.</p>');
}
const picked = g => !S.only || g.page === S.only || comp(g.page)[3] === S.only;
function listPage(T, up) {
  let l = [], a = T, b = T;   // a week at a time, starting from the nearest day with a game
  for (let n = 0, from = T; n < 12 && !l.length; n++) { const to = move(from, up ? 30 : -30); l = (up ? all(from, to) : all(to, from)).filter(g => picked(g) && g.over !== up); from = to; }
  if (l.length) { const near = up ? l[0].date : l[l.length - 1].date, far = move(near, (up ? 1 : -1) * (6 + 7 * (up ? S.on : S.back))); [a, b] = up ? [near, far] : [far, near]; l = all(a, b).filter(g => picked(g) && g.over !== up); }
  const what = l => l.every(g => g.race) ? 'race' : 'game', days = [...new Set(l.map(g => g.date))]; if (!up) days.reverse();
  const chip = (v, n) => `<button class="chip" data-act="honly" data-v="${v}" aria-pressed="${S.only === v}">${n}</button>`, one = !!comp(S.only);
  return `<div class="chips" role="group" aria-label="Sport">${chip('', 'Everything')}${chip('Cricket', 'All Cricket')}${chip('Football', 'All Football')}${COMPS.map(c => chip(c[0], c[1])).join('')}</div>`
    + days.map(d => { const g = l.filter(x => x.date === d); return section(d === T ? 'Today' : long(d), plural(g.length, what(g)), groups(g, d, one ? 99 : 4)); }).join('')
    + (l.length ? `<button class="btn mid" data-act="hmore" data-v="${up ? 'on' : 'back'}">${up ? 'Show the next week' : 'Show the week before'}</button>` : '<p class="q">No games to show.</p>');
}
function page(p) {
  brainSoon();
  const T = today(), title = p === 'today' ? long(T) : p === 'results' ? 'Results' : 'Upcoming';
  return `<header class="pagehead"><h1>${esc(title)}</h1>${saveHtml()}</header>${problemHtml()}${p === 'today' ? todayPage(T) : listPage(T, p === 'upcoming')}`;
}

/* ---------- the wrap-ups panel ----------
   The newest one from each competition, latest first. Older ones stay on that competition's own page. */
const isWrap = p => p.startsWith('roundup') || p === 'bigbash-wraps' || p === 'tests-wrap' || p === 'formula-e-wrap';
function cards() {
  const l = [...(window.HubRU ? HubRU.cards() : []), ...(window.HubBBW ? HubBBW.cards() : []), ...(window.HubMotor ? HubMotor.cards() : []), ...testCards()], read = LS.get(READ, {});
  l.forEach((c, i) => { c.i = i; c.fresh = read[c.page] !== c.key; c.colour = (comp(c.page.replace(/^roundup-/, '').replace('bigbash-wraps', 'bigbash').replace('tests-wrap', 'tests').replace('formula-e-wrap', 'formula-e')) || [])[2] || 'var(--accent)'; });
  return l.sort((a, b) => b.end.localeCompare(a.end) || a.i - b.i);
}
const link = (c, cls, body) => `<a class="${cls}" href="#${c.page}" data-wrap="1">${body}</a>`;
const sideOpen = p => S.side[HOME.includes(p) || isWrap(p) ? 'home' : 'sport'] ?? (HOME.includes(p) || isWrap(p));
function side(p) {
  const l = cards(), fresh = l.filter(c => c.fresh), n = fresh.length;
  if (!sideOpen(p)) return `<button class="wrail" data-act="hside" data-v="1" aria-label="Show the latest wrap-ups${n ? `, ${n} new` : ''}"><span>Wrap-Ups${n ? ` <b>${n} New</b>` : ''}</span></button>`;
  return `<div class="wtop"><h2>Latest Wrap-Ups</h2><button class="lnk" data-act="hside" data-v="0">Hide</button></div>
    ${n ? link(fresh[0], 'btn main wall', n === 1 ? 'Read the new one' : `Read all ${n}`) : ''}
    ${l.length ? l.map(c => link(c, 'wcard' + (c.page === p ? ' on' : ''), `<span class="k">${swatch(c.colour)}<span>${esc(c.name)}</span>${c.fresh ? '<b>New</b>' : ''}</span><strong>${esc(c.head)}</strong>${c.text ? `<small>${esc(c.text)}</small>` : ''}`)).join('') : '<p class="q">A wrap-up appears here when a round is finished and its scores are in.</p>'}`;
}
/* Under every wrap-up: on to the next new one. Opening the latest marks it read. */
function foot(p) {
  const l = cards(), me = l.findIndex(c => c.page === p), shown = p.startsWith('roundup') ? HubRU.showing(p) : p === 'tests-wrap' ? testKey() : p === 'formula-e-wrap' ? HubMotor.showing() : HubBBW.showing();
  if (me >= 0 && l[me].fresh && shown === l[me].key) { LS.set(READ, { ...LS.get(READ, {}), [p]: l[me].key }); l[me].fresh = false; }
  const next = [...l.slice(me + 1), ...l.slice(0, Math.max(0, me))].find(c => c.fresh);
  return `<div class="wnext" data-k="wnext">${next ? link(next, 'btn main', `Next: ${esc(next.name)}`) : '<a class="btn" href="#today">Back to Today</a>'}</div>`;
}

/* ---------- the Test wrap-up: all from the scorebook ---------- */
const finished = () => matches().map(m => book(m)).filter(B => B.used.length && (B.M.winner || B.auto)).sort((a, b) => b.m.end_date.localeCompare(a.m.end_date));
const testNow = () => { const l = finished(); return l.find(B => B.m.id === state.match) || l[0]; };
const resultOf = B => B.M.winner ? resultText(B) : B.auto.winner === 'tie' ? 'Match tied' : `${tname(B.auto.winner)} won ${B.auto.margin}`;
const testKey = () => { const B = testNow(); return B ? B.m.id : ''; };
const Word = n => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n] || String(n);
const list = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1], star = b => b.runs + (isOut(b) ? '' : '*');
/* What each player did over the whole Test. Same name and same side is the same player. */
function people(B) {
  const P = new Map(), at = (n, t) => { const k = t + n.toLowerCase(); if (!P.has(k)) P.set(k, { n, t, r: 0, bat: [], w: 0, c: 0, bowl: [] }); return P.get(k); };
  for (const x of B.used) { for (const b of x.bat) if (b.name && b.runs != null) { const p = at(b.name, x.team); p.r += b.runs; p.bat.push(b); } for (const w of x.bowl) if (w.name && (w.wickets != null || w.runs != null)) { const p = at(w.name, x.opp); p.w += w.wickets || 0; p.c += w.runs || 0; p.bowl.push(w); } }
  return [...P.values()];
}
function story(B) {
  const W = B.M.winner || B.auto.winner, won = W === B.m.home || W === B.m.away, u = B.used, last = B.last, out = [], P = people(B), res = resultOf(B), l = won && (W === B.m.home ? B.m.away : B.m.home), first = c => { const x = u.find(y => y.team === c); return x ? x.runs : null; };
  const target = last.inn === 4 ? B.tot(last.opp) - (B.tot(last.team) - last.runs) + 1 : 0, chase = target > 0 ? `${tname(last.team)} were set ${target} and ${last.runs >= target ? `got there ${last.wkts} down` : last.wkts >= 10 ? `were all out for ${last.runs}` : `finished on ${last.text}`}.` : '';
  const behind = won && first(W) != null && first(l) != null ? first(l) - first(W) : 0;
  if (behind >= 50) out.push([`${tname(W)} came from ${behind} behind.`, `${res}. ${chase}`]);
  else if (!won && chase && last.wkts >= 8) out.push([`${tname(last.team)} held on.`, `${chase} ${res}.`]);
  else out.push([res + '.', chase]);
  const big = P.flatMap(p => p.bat.filter(b => b.runs >= 100).map(b => `${p.n} ${star(b)}`)); if (big.length) out.push([big.length === 1 ? 'A century.' : `${Word(big.length)} centuries.`, list(big) + '.']);
  const both = P.filter(p => p.bat.filter(b => b.runs >= 50).length > 1); if (both.length) out.push(['Fifty or more, twice.', both.map(p => `${p.n} made ${p.bat.map(star).join(' and ')}.`).join(' ')]);
  const five = P.flatMap(p => p.bowl.filter(w => w.wickets >= 5).map(w => `${p.n} ${w.wickets}/${w.runs ?? '?'}`)); if (five.length) out.push([five.length === 1 ? 'A five-wicket haul.' : `${Word(five.length)} five-wicket hauls.`, list(five) + '.']);
  const ten = P.filter(p => p.w >= 10)[0]; if (ten) out.push([`${ten.n} took ${ten.w} in the match.`, `${ten.w}/${ten.c} over both innings.`]);
  const bats = u.flatMap(x => x.bat.filter(b => b.name && isOut(b))), ducks = bats.filter(b => b.runs === 0); if (ducks.length >= 2) out.push([`${Word(ducks.length)} ducks.`, list(ducks.map(b => b.name)) + '.']);
  const extra = u.map(x => ({ x, n: x.sundries, under: x.bat.filter(b => b.name && b.runs != null && b.runs < x.sundries).length })).sort((a, b) => b.n - a.n)[0]; if (extra && extra.n >= 25 && extra.under >= 3) out.push([`${extra.n} sundries.`, `In ${tname(extra.x.team)}’s innings of ${extra.x.text}, more than ${plural(extra.under, 'batter')} made.`]);
  const top = u.map(x => ({ x, b: x.bat.filter(b => b.runs != null && b.name).sort((a, b) => b.runs - a.runs)[0] })).filter(y => y.b && y.x.wkts >= 10 && y.x.runs >= 100 && y.b.runs / y.x.runs >= .4).sort((a, b) => b.b.runs / b.x.runs - a.b.runs / a.x.runs)[0]; if (top) out.push([`${top.b.name} made ${top.b.runs} of ${top.x.runs}.`, `${Math.round(100 * top.b.runs / top.x.runs)}% of ${tname(top.x.team)}’s runs in that innings.`]);
  return { out, P };
}
function testCards() { const B = finished()[0]; if (!B) return []; const [h, t] = story(B).out[0]; return [{ page: 'tests-wrap', name: `Test Cricket, ${B.m.title}`, key: B.m.id, end: B.m.end_date < today() ? B.m.end_date : today(), head: h, text: t.trim() }]; }
function testWrap() {
  const l = finished(), B = testNow(); if (!B) return '<div class="tw"><p class="big">Not ready yet.</p><p class="q">It opens when a Test in your scorebook has a result.</p></div>';
  const { out, P } = story(B), M = B.M, flag = c => FLAGS[c] ? flagImg(c, 'fl') : '', nth = x => B.used.filter(y => y.team === x.team && y.inn <= x.inn).length === 1 ? '1st Innings' : '2nd Innings';
  const line = (p, v, s) => `<div class="p"><span>${flag(p.t)}<b>${esc(p.n)}</b></span><span><b>${v}</b><small>${s}</small></span></div>`;
  const bat = P.filter(p => p.r > 0).sort((a, b) => b.r - a.r).slice(0, 5), bowl = P.filter(p => p.w).sort((a, b) => b.w - a.w || a.c - b.c).slice(0, 5);
  return `<div class="tw">${l.length > 1 ? `<div class="chips">${l.map(x => `<button class="chip" data-act="twpick" data-v="${esc(x.m.id)}" aria-pressed="${x === B}">${esc(x.m.title)}, ${esc(x.m.city)}</button>`).join('')}</div>` : ''}
    <div><p class="q">${esc(B.m.title)}, ${esc(B.m.city)}, ${esc(fmtDay(B.m.start_date))} to ${esc(fmtDay(B.m.end_date))}</p><p class="big">${esc(out[0][0])}</p><p>${esc(out[0][1])}</p>${M.player_of_match ? `<p style="margin-top:6px">Player of the match: <b>${esc(M.player_of_match)}</b></p>` : ''}</div>
    <section><h2 class="sec">Innings by Innings</h2><div class="twi">${B.used.map(x => { const b = x.bat.filter(y => y.name && y.runs != null).sort((a, c) => c.runs - a.runs).slice(0, 2), w = x.bowl.filter(y => y.name && y.wickets).sort((a, c) => c.wickets - a.wickets || (a.runs || 0) - (c.runs || 0)).slice(0, 2);
      return `<div><span class="t">${flag(x.team)}${esc(tname(x.team))}<small>${nth(x)}</small></span><b class="n">${esc(x.text)}</b>${x.I.balls ? `<small>${fmtOvers(x.I.balls)} overs</small>` : ''}<p>${b.map(y => `${esc(y.name)} ${star(y)}`).join(', ')}</p><p class="q">${w.map(y => `${esc(y.name)} ${y.wickets}/${y.runs ?? '?'}`).join(', ')}</p></div>`; }).join('')}</div></section>
    ${out.length > 1 ? `<section><h2 class="sec">Worth Knowing</h2><div class="rust">${out.slice(1).map(([h, t]) => `<div><h3>${esc(h)}</h3><p>${esc(t)}</p></div>`).join('')}</div></section>` : ''}
    <div class="ru3">${bat.length ? `<section><h2 class="sec">Most Runs in the Test</h2>${bat.map(p => line(p, p.r, p.bat.map(star).join(' and '))).join('')}</section>` : ''}${bowl.length ? `<section><h2 class="sec">Most Wickets in the Test</h2>${bowl.map(p => line(p, p.w, `for ${p.c}`)).join('')}</section>` : ''}</div></div>`;
}

document.addEventListener('click', e => {
  if (e.target.closest('[data-wrap]')) { if (window.HubRU) HubRU.latest(); if (window.HubBBW) HubBBW.latest(); if (window.HubMotor) HubMotor.latest(); const f = finished()[0]; if (f) state.match = f.m.id; }
  const b = e.target.closest('[data-act]'); if (!b) return; const { act, v, key } = b.dataset;
  if (act === 'hbrain') { brainTap(v); return; } if (act === 'refresh') { brainHere(); BR.at = 0; return; }
  if (act === 'hfold') S.fold[key] = v === '1'; else if (act === 'honly') { S.only = v; S.on = S.back = 0; } else if (act === 'hmore') S[v]++; else if (act === 'twpick') state.match = v;
  else if (act === 'hside') { S.side[HOME.includes(state.page) || isWrap(state.page) ? 'home' : 'sport'] = v === '1'; LS.set(SIDE, S.side); } else return;
  paint();
}, true);
window.HubHome = { page, side, sideOpen, foot, isWrap, testWrap, HOME, reset: () => { S.only = ''; S.on = S.back = 0; } };
})();
