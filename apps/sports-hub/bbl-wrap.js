/* Sports Hub: Big Bash wrap-ups (one for every 8 games, then the finals) and season Insights.
   The owner types the scores; this collects the rest from ESPN's public match pages, only for games whose result is already typed,
   so nothing is given away. Each game is boiled down once ("digest") and kept on the device. Nothing here is saved to the database.
   Uses HubBBL (bbl.js) for the games, ladder and team marks. */
(() => {
'use strict';
const H = window.HubBBL, { T, sn, dot, ladder } = H, KEY = 'jcm-sports-bbw', PICK = 'jcm-sports-bbw-pick', V = 1;
const W = { d: LS.get(KEY, {}), pick: LS.get(PICK, {}), n: null, ph: 'surge', bat: 'runs', bowl: 'all', find: '', busy: false, bad: false };
const PH = { pp: ['Powerplay', 'Overs 1 to 4', 'the powerplay'], mid: ['Middle', 'Overs in between', 'the middle'], surge: ['Power surge', '2 overs, batters choose', 'the surge'], last: ['Last overs', 'Overs 17 to 20', 'the last four overs'] };
const sum = (l, f) => l.reduce((n, x) => n + f(x), 0), by = f => (a, b) => f(b) - f(a), rpo = (r, b) => 6 * r / b;
const NOTBOWL = /run out|retired|obstruct|timed out/i, HURT = /not out/i;

/* ---------- one game from ESPN, boiled down ----------
   { bat: [[name, team, runs, balls, 4s, 6s, out]], bowl: [[name, team, { phase: [balls, runs, wickets] }]], inn: [{ c: batting team, ov: [[phase, runs, wickets, bowler]] }] } */
function digest(sm, items) {
  const code = n => Object.keys(T).find(c => T[c][1] === n), out = { v: V, bat: [], bowl: [], inn: [] };
  const comp = (((sm.header || {}).competitions || [])[0] || {}), st = ((comp.status || {}).type || {}); if (st.state && st.state !== 'post') return null;   // still being played
  // the surge overs of each innings, from the match notes: a new innings starts at each "Powerplay 1"
  const surge = []; for (const n of sm.notes || []) { const m = /^Powerplay (\d).*?Overs ([\d.]+)\s*-\s*([\d.]+)/i.exec(n.text || ''); if (!m) continue; if (m[1] === '1') surge.push([]); else if (surge.length) surge[surge.length - 1].push(Math.floor(+m[2]) + 1, Math.ceil(+m[3])); }
  const phase = (i, o) => { const s = surge[i] || []; return s.length && o >= s[0] && o <= s[1] ? 'surge' : o <= 4 ? 'pp' : o >= 17 ? 'last' : 'mid'; };
  for (const r of sm.rosters || []) {
    const c = code((r.team || {}).displayName); if (!c) continue;
    for (const p of r.roster || []) for (const l of p.linescores || []) for (const x of l.linescores || []) {
      const s = Object.fromEntries((((x.statistics || {}).categories) || []).flatMap(k => k.stats || []).map(k => [k.name, k.value])); if (!s.batted || l.period > 2) continue;
      out.bat.push([p.athlete.displayName, c, +s.runs || 0, +s.ballsFaced || 0, +s.fours || 0, +s.sixes || 0, +s.outs ? 1 : 0]);
    }
  }
  const bw = new Map(), once = new Set();
  for (const x of items) {
    if (x.id != null) { if (once.has(x.id)) continue; once.add(x.id); }   // the feed sometimes lists a ball twice
    const i = x.period - 1; if (!(i === 0 || i === 1) || !x.over || !x.bowler || !x.batsman) continue;   // a Super Over isn't counted in the figures
    const inn = out.inn[i] || (out.inn[i] = { c: code(x.batsman.team.displayName), ov: [] }), o = x.over.number, ph = phase(i, o), name = x.bowler.athlete.displayName, k = name + '|' + code(x.bowler.team.displayName);
    const e = x.over, nb = +e.noBall || 0, ext = (+e.byes || 0) + (+e.legByes || 0), v = nb && ext ? nb + ext : +x.scoreValue || 0, d = x.dismissal || {}, gone = d.dismissal && !HURT.test(d.type) ? 1 : 0;
    const line = inn.ov[o - 1] || (inn.ov[o - 1] = [ph, 0, 0, name]); line[1] += v; line[2] += gone;
    if (!bw.has(k)) bw.set(k, {}); const z = bw.get(k)[ph] || (bw.get(k)[ph] = [0, 0, 0]);
    if (!+e.wide && !nb) z[0]++; z[1] += v - ext; if (gone && !NOTBOWL.test(d.type)) z[2]++;
  }
  for (const [k, z] of bw) { const [n, c] = k.split('|'); out.bowl.push([n, c, z]); }
  for (const i of out.inn) if (i) i.ov = Array.from(i.ov, x => x || null);
  return out.bat.length && out.inn.length ? out : null;
}
const done = g => g.out && g.home && g.away, has = g => W.d[g.id] && W.d[g.id].v === V;
const lacking = l => l.filter(g => done(g) && g.out !== 'nr' && !has(g));
async function collect(list) {
  const l = lacking(list); if (!l.length || W.busy || W.bad) return; W.busy = true;
  const get = async u => { const r = await xfetch(u, { ms: 25000 }); if (!r.ok) throw 0; return r.json(); }, base = 'https://site.api.espn.com/apis/site/v2/sports/cricket/8044/';
  const next = async () => {
    for (let g; (g = l.shift());) try {
      const e = encodeURIComponent(g.espn_event), [sm, pb] = await Promise.all([get(`${base}summary?event=${e}`), get(`${base}playbyplay?contentorigin=espn&event=${e}&limit=400&page=1`)]);
      const c = pb.commentary || {}; if (c.pageCount > 1) throw 0; const d = digest(sm, c.items || []); if (!d) throw 0;
      W.d[g.id] = d; LS.set(KEY, W.d); paint();
    } catch (x) { W.bad = true; }
  };
  await Promise.all([next(), next(), next()]); W.busy = false; paint();
}

/* ---------- adding games up ---------- */
const newP = (n, c) => ({ n, c, r: 0, b: 0, f: 0, s: 0, out: 0, inn: 0, hs: null, w: 0, bb: 0, br: 0, best: null, ph: {}, log: [], pts: 0, big: 0, ducks: 0 });
const starred = x => x[2] + (x[6] ? '' : '*');
function add(games) {   // every player's totals, plus the average for each part of an innings
  const P = new Map(), av = {}, at = (n, c) => { const k = n + '|' + c; if (!P.has(k)) P.set(k, newP(n, c)); return P.get(k); }, L = games.filter(has);
  for (const g of L) for (const [, , z] of W.d[g.id].bowl) for (const p in z) { const a = av[p] || (av[p] = [0, 0, 0]); z[p].forEach((v, i) => { a[i] += v; }); }
  for (const g of L) {
    const D = W.d[g.id], G = new Map(), one = (n, c) => { const p = at(n, c); if (!G.has(p)) { G.set(p, { g, v: g.home === c ? g.away : g.home, pts: 0 }); p.log.push(G.get(p)); } return G.get(p); };
    for (const x of D.bat) {
      const [n, c, r, b, f, s, o] = x, l = one(n, c), p = at(n, c); p.inn++; p.r += r; p.b += b; p.f += f; p.s += s; p.out += o; if (o && !r) p.ducks++;
      if (!p.hs || r > p.hs[2] || (r === p.hs[2] && !o)) p.hs = x; l.bat = x; l.pts += r + (r - 1.3 * b) / 2;
    }
    for (const [n, c, z] of D.bowl) {
      const l = one(n, c), p = at(n, c), t = [0, 0, 0]; let par = 0;
      for (const k in z) { const q = p.ph[k] || (p.ph[k] = [0, 0, 0]); z[k].forEach((v, i) => { t[i] += v; q[i] += v; }); par += z[k][0] * av[k][1] / Math.max(1, av[k][0]); }
      p.bb += t[0]; p.br += t[1]; p.w += t[2]; if (!p.best || t[2] > p.best[2] || (t[2] === p.best[2] && t[1] < p.best[1])) p.best = t; l.bowl = t; l.pts += 20 * t[2] + par - t[1];
    }
    for (const [p, l] of G) { p.pts += l.pts; if (l.pts >= 40) p.big++; }
  }
  return { L, P: [...P.values()], av };
}

/* ---------- the groups of eight ---------- */
function groups(list) {
  const lg = list.filter(g => g.stage === 'League'), fin = list.filter(g => g.stage !== 'League'), out = [];
  for (let i = 0; i < lg.length; i += 8) { const l = lg.slice(i, i + 8); out.push({ n: i / 8 + 1, name: 'Wrap-Up ' + (i / 8 + 1), sub: `Games ${l[0].match_no} to ${l[l.length - 1].match_no}`, l }); }
  out.push({ n: out.length + 1, name: 'Finals', sub: 'The finals', l: fin, fin: true });
  for (const x of out) { x.left = x.l.filter(g => !done(g)).length; x.ready = !x.left; x.so = x.fin ? list : lg.filter(g => g.match_no <= x.l[x.l.length - 1].match_no); }
  return out;
}

/* ---------- the story, in plain sentences ---------- */
const oth = (g, c) => g.home === c ? g.away : g.home, S = (g, c) => g.S[c === g.home ? 'home' : 'away'], winner = g => g.out === 'home' ? g.home : g.out === 'away' ? g.away : '';
const ovs = b => Math.floor(b / 6) + (b % 6 ? '.' + b % 6 : ''), words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], word = n => words[n] || n;
const how = g => g.text.replace(/^.*? won /, '');   // "by 5 wickets", "the Super Over"
const beat = g => /Super Over/.test(g.text) ? `${sn(winner(g))} beat ${sn(oth(g, winner(g)))} in a Super Over.` : `${sn(winner(g))} beat ${sn(oth(g, winner(g)))} ${how(g)}.`;
const best = (g, c) => { const { P } = add([g]); return P.filter(p => p.c === c).sort(by(p => p.pts))[0]; };
const did = p => { const l = p.log[0], a = l.bat && l.bat[2] >= 20 && `made ${starred(l.bat)} off ${l.bat[3]}`, b = l.bowl && l.bowl[2] >= 2 && `took ${l.bowl[2]} for ${l.bowl[1]}`; return a || b ? `${p.n} ${[a, b].filter(Boolean).join(' and ')}.` : ''; };
const starLine = g => { const p = has(g) && winner(g) && best(g, winner(g)); return p ? did(p) : ''; };
function rescue(g) {   // won from deep trouble: wickets lost early for not many
  const c = winner(g), D = W.d[g.id], i = c && D && D.inn.find(x => x && x.c === c); if (!i) return null;
  let r = 0, w = 0, top = null; i.ov.slice(0, 10).forEach((o, k) => { if (o) { r += o[1]; w += o[2]; } const v = 20 * w - r; if (w >= 3 && k >= 1 && (!top || v > top.v)) top = { v, r, w, k: k + 1, g }; });
  return top && top.v >= 25 ? top : null;
}
function margin(g) { const c = winner(g); if (!c) return null; if (/Super Over/.test(g.text)) return { g, m: 0 }; const chase = g.bf !== g.out, s = S(g, c), left = chase && s.balls != null ? g.full - s.balls : null; return chase ? (left == null ? null : { g, m: left * 1.4, left }) : { g, m: (g.T1 - 1) - S(g, oth(g, c)).runs }; }
function story(x) {
  const l = x.l.filter(g => winner(g)), out = [], used = new Set(), put = (lab, big, g, more = '') => { if (g && !used.has(g.id)) { used.add(g.id); out.push({ lab, big, more, g }); } };
  if (x.fin) { const f = x.l.find(g => g.stage === 'Final'); if (f && winner(f)) put('Champions', `${sn(winner(f))} are the champions. They beat ${sn(oth(f, winner(f)))} ${how(f).replace(/^the /, 'in the ')}.`, f, starLine(f)); }
  const R = l.map(rescue).filter(Boolean).sort(by(r => r.v))[0], M = l.map(margin).filter(Boolean).sort((a, b) => a.m - b.m);
  const res = () => R && put('Best comeback', `${sn(winner(R.g))} were ${R.w} for ${R.r} after ${word(R.k)} overs, and still won.`, R.g, starLine(R.g));
  const close = () => { const t = M.find(m => !used.has(m.g.id)); if (t && t.m <= 14) put('Closest game', beat(t.g).replace(/\.$/, '') + (t.left != null ? `, with ${t.left ? plural(t.left, 'ball') : 'no balls'} left.` : '.'), t.g, starLine(t.g)); };
  if (R && R.v >= 45) { res(); close(); } else { close(); res(); }
  const big = [...M].reverse().find(m => !used.has(m.g.id)); if (big) put('Biggest win', beat(big.g).replace(/\.$/, '') + (big.left != null ? `, with ${plural(big.left, 'ball')} left.` : '.'), big.g, starLine(big.g));
  const tot = l.flatMap(g => [g.home, g.away].map(c => ({ g, c, r: S(g, c).runs }))).sort(by(t => t.r))[0]; if (tot && out.length < 4 && !used.has(tot.g.id)) { const opp = sn(oth(tot.g, tot.c)); out.push({ lab: 'Highest score', big: `${sn(tot.c)} made ${tot.r} against ${opp}.`, more: '', g: tot.g }); }
  if (!x.fin) {   // who is unbeaten, winless or on a run
    const L = ladder(x.so), names = l => l.map(t => sn(t.c)).join(' and '), un = L.filter(t => t.p >= 2 && t.w === t.p), no = L.filter(t => t.p >= 2 && !t.w && !t.nr);
    const run = c => { let n = 0; for (const g of x.so.filter(g => g.home === c || g.away === c).reverse()) { if (winner(g) !== c) break; n++; } return n; }, hot = L.map(t => ({ t, n: run(t.c) })).sort(by(h => h.n))[0];
    const say = [un.length && un.length < 3 ? `${names(un)} ${un.length > 1 ? 'are' : 'are the only side'} unbeaten.` : hot && hot.n >= 3 ? `${sn(hot.t.c)} have won ${word(hot.n)} in a row.` : '', no.length && no.length < 3 ? `${names(no)} are still without a win.` : ''].filter(Boolean).join(' ');
    if (say) out.push({ lab: 'Form', big: say, more: '' });
  }
  return out;
}
/* The short facts. Each needs a real reason to be there, so quiet stretches show fewer. */
function facts(x, A) {
  const out = [], put = (b, t) => out.push([b, t]), D = A.L.map(g => [g, W.d[g.id]]), P = A.P;
  const burst = D.flatMap(([g, d]) => d.bowl.flatMap(([n, c, z]) => Object.keys(z).map(k => ({ n, k, g, c, z: z[k] })))).filter(b => b.z[2] >= 3).sort((a, b) => b.z[2] - a.z[2] || a.z[0] - b.z[0])[0];
  if (burst) put(`${burst.z[2]} wickets in ${burst.z[0]} balls.`, `${burst.n}, in ${PH[burst.k][2]} against ${sn(oth(burst.g, burst.c))}.`);
  const quick = D.flatMap(([, d]) => d.bat).filter(b => b[2] >= 40).sort(by(b => b[2] / b[3]))[0]; if (quick) put(`${starred(quick)} off ${quick[3]} balls.`, `${quick[0]}, the fastest knock of 40 or more.`);
  const split = P.map(p => { const k = Object.keys(p.ph).filter(q => p.ph[q][0] >= 12).sort((a, b) => rpo(p.ph[a][1], p.ph[a][0]) - rpo(p.ph[b][1], p.ph[b][0])); if (k.length < 2) return null; const v = q => rpo(p.ph[q][1], p.ph[q][0]), a = k[0], b = k[k.length - 1]; return { p, a, b, va: v(a), vb: v(b), d: v(b) - v(a) }; }).filter(Boolean).sort(by(s => s.d))[0];
  if (split && split.d >= 6) put(`${split.p.n}, two ways.`, `${split.va.toFixed(1)} an over in ${PH[split.a][2]}, ${split.vb.toFixed(1)} in ${PH[split.b][2]}.`);
  const over = D.flatMap(([, d]) => d.inn.filter(Boolean).flatMap(i => i.ov.map((o, k) => o && { r: o[1], n: o[3], c: i.c, k: k + 1 }).filter(Boolean))).sort(by(o => o.r))[0]; if (over && over.r >= 18) put(`${over.r} off one over.`, `${sn(over.c)} took it off ${over.n} in over ${over.k}.`);
  const bats = D.flatMap(([, d]) => d.bat), dk = bats.filter(b => b[6] && !b[2]), gold = dk.filter(b => b[3] === 1); if (dk.length) put(`${plural(dk.length, 'duck')}.`, gold.length ? `Golden: ${gold.map(b => b[0]).join(', ')}.` : 'None of them golden.');
  const w = x.l.filter(g => winner(g) && g.bf && !/Super Over/.test(g.text)), ch = w.filter(g => g.bf !== g.out).length; if (w.length) put(`Chasing won ${ch} of ${w.length}.`, ch * 2 === w.length ? 'An even split.' : ch * 2 > w.length ? 'Batting second was the way to go.' : 'Runs on the board counted.');
  return out;
}

/* ---------- drawing ---------- */
const figs = p => { const a = p.r >= 25 || p.r && !p.w, b = p.w > 0; return [a && plural(p.r, 'run'), b && plural(p.w, 'wicket')].filter(Boolean).join(', ') || plural(p.log.length, 'game'); };
function card(p) {
  const bat = p.r + (p.r - 1.3 * p.b) / 2, lead = p.pts - bat > bat ? 'bowl' : 'bat', two = p.r >= 40 && p.w >= 2;
  const a = p.hs && `Best ${starred(p.hs)} off ${p.hs[3]}. Strike rate ${Math.round(100 * p.r / Math.max(1, p.b))}.`, b = p.best && `Best ${p.best[2]} for ${p.best[1]}. ${rpo(p.br, p.bb).toFixed(1)} an over.`;
  return `<article style="--c:${T[p.c][2]}"><h3>${esc(p.n)}</h3><span class="q t">${dot(p.c)}${esc(sn(p.c))}</span><p class="n">${lead === 'bat' ? plural(p.r, 'run') : plural(p.w, 'wicket')}</p><p>${two ? (lead === 'bat' ? `Plus ${plural(p.w, 'wicket')}. ` : `Plus ${plural(p.r, 'run')}. `) : ''}${lead === 'bat' ? a : b}</p></article>`;
}
const logHtml = p => `<div class="bwlog">${p.log.map(l => `<div><b>${[l.bat && `${starred(l.bat)} <small>(${l.bat[3]})</small>`, l.bowl && `${l.bowl[2]}/${l.bowl[1]} <small>(${ovs(l.bowl[0])})</small>`].filter(Boolean).join(' · ')}</b><span class="q">v ${esc(sn(l.v))}, ${esc(fmtDay(l.g.date))}</span></div>`).join('')}</div>`;
function person(p, right, at) {
  const k = `bbw|${at}|${p.n}|${p.c}`, on = state.open.has(k), ph = Object.keys(PH).filter(q => p.ph[q]);
  return `<div class="bwp" data-k="${esc(k)}"><button data-act="fold" data-key="${esc(k)}" aria-expanded="${on}"><span class="t">${dot(p.c)}<span><b>${esc(p.n)}</b><span class="q">${esc(sn(p.c))}</span></span></span><span class="r">${right}</span><i aria-hidden="true">${on ? '–' : '+'}</i></button>
    ${on ? `<div class="in">${p.inn ? `<p>${plural(p.r, 'run')} off ${plural(p.b, 'ball')}, ${plural(p.f, 'four')}, ${p.s === 1 ? '1 six' : p.s + ' sixes'}${p.ducks ? `, ${plural(p.ducks, 'duck')}` : ''}</p>` : ''}${ph.length ? `<p>${plural(p.w, 'wicket')}, ${rpo(p.br, p.bb).toFixed(1)} an over. ${ph.map(q => `${PH[q][0]} ${rpo(p.ph[q][1], p.ph[q][0] || 1).toFixed(1)}`).join(' · ')}</p>` : ''}${logHtml(p)}</div>` : ''}</div>`;
}
const seg = (act, cur, l) => `<div class="bwseg" role="group">${l.map(([k, a, b]) => `<button data-act="${act}" data-v="${k}" aria-pressed="${cur === k}"><b>${a}</b>${b ? `<small>${b}</small>` : ''}</button>`).join('')}</div>`;
function phases(A) {
  const k = W.ph, av = A.av[k], min = 12, l = A.P.filter(p => p.ph[k] && p.ph[k][0] >= min).map(p => ({ p, v: rpo(p.ph[k][1], p.ph[k][0]), w: p.ph[k][2], o: p.ph[k][0] })).sort((a, b) => a.v - b.v || b.w - a.w);
  const show = l.length > 6 ? [...l.slice(0, 5), l[l.length - 1]] : l, a = av ? rpo(av[1], av[0]) : 0, top = Math.max(a * 1.1, ...show.map(x => x.v), 1), wk = [...l].sort((x, y) => y.w - x.w || x.v - y.v)[0];
  return seg('bwph', k, Object.keys(PH).map(q => [q, PH[q][0], PH[q][1]])) + (show.length ? `<p class="say">${esc(l[0].p.n)} was the hardest to hit: ${l[0].v.toFixed(1)} an over.${wk.w >= 2 ? (wk === l[0] ? ` Most wickets too, with ${wk.w}.` : ` ${esc(wk.p.n)} took the most wickets, ${wk.w}.`) : ''}</p><p class="q">Average: ${a.toFixed(1)} an over</p>
    ${show.map((x, i) => `<div class="bwbar${i ? '' : ' best'}"><span class="t">${dot(x.p.c)}${esc(x.p.n)}</span><span class="b"><i style="width:${(100 * x.v / top).toFixed(1)}%"></i><u style="left:${(100 * a / top).toFixed(1)}%"></u></span><span class="r"><b>${x.v.toFixed(1)}</b> <span class="q">${plural(x.w, 'wkt')}</span></span></div>`).join('')}` : '<p class="q" style="padding:14px 0">Nobody has bowled two overs in this part yet.</p>');
}
const sec = (h, body, sub) => `<section data-k="${esc(h)}"><h2 class="sec">${esc(h)}</h2>${sub ? `<p class="q sub2">${sub}</p>` : ''}${body}</section>`;
const status = l => { const n = lacking(l).length; return !n ? '' : W.bad ? `<div class="notice"><span>Couldn’t collect the detail for ${plural(n, 'game')}. The scores are safe.</span><button class="btn" data-act="bwagain">Try again</button></div>` : `<p class="q" role="status">Collecting the detail: ${plural(n, 'game')} to go…</p>`; };
const resultsHtml = l => `<div class="bwres">${l.map(g => `<div>${['home', 'away'].map(s => { const x = g.S[s], t = g.out === s ? 'b' : 'span'; return `<${t} class="t">${dot(g[s])}${esc(sn(g[s]))}</${t}><${t} class="r">${x.runs == null ? '–' : x.wkts === 10 ? x.runs : `${x.wkts ?? '?'}/${x.runs}`}</${t}>`; }).join('')}<span class="q w">${esc(g.text)}</span></div>`).join('')}</div>`;
function moved(x, prev) {
  const now = ladder(x.so), was = prev ? ladder(prev.so).map(t => t.c) : null;
  return `<table class="bwlad"><thead><tr><th></th><th class="l">Team</th><th>P</th><th>W</th><th>L</th><th>Pts</th><th>NRR</th></tr></thead><tbody>${now.map((t, i) => { const d = was ? was.indexOf(t.c) - i : 0; return `<tr${i === 4 ? ' class="cut"' : ''}><td class="q">${i + 1}</td><td class="l"><span class="t">${dot(t.c)}${esc(sn(t.c))}${d ? `<small class="${d > 0 ? 'good-t' : 'bad-t'}" title="Since the last wrap-up">${d > 0 ? '▲' : '▼'}${Math.abs(d)}</small>` : ''}</span></td><td>${t.p}</td><td>${t.w}</td><td>${t.l}</td><td><b>${t.pts}</b></td><td>${(t.nrr >= 0 ? '+' : '−') + Math.abs(t.nrr).toFixed(2)}</td></tr>`; }).join('')}</tbody></table>`;
}
function wrapPage(list) {
  const G = groups(list), ready = G.filter(x => x.ready), x = G.find(y => y.n === W.n) || ready[ready.length - 1] || G[0];
  const nav = `<div class="chips bwnav" role="group" aria-label="Wrap-ups">${G.map(y => `<button class="chip" data-act="bwn" data-v="${y.n}" aria-pressed="${y === x}">${y.fin ? 'Finals' : y.n}${y.ready && !(y.n in W.pick) ? ' <span class="new">New</span>' : ''}</button>`).join('')}</div>`;
  const top = `<div class="bwtop"><div><h2>${esc(x.name)}</h2><p class="q">${esc(x.sub)}, ${esc(fmtDay(x.l[0].date))} to ${esc(fmtDay(x.l[x.l.length - 1].date))}</p></div>${nav}</div>`;
  if (!x.ready) return top + `<p>${x.left === x.l.length ? 'It opens once these games are finished and their scores are in.' : `${plural(x.left, 'score')} to go. It opens when they’re all in.`}</p>`;
  collect(x.so); const wait = status(x.so); if (wait) return top + resultsHtml(x.l) + wait;
  const A = add(x.l), rank = [...A.P].sort(by(p => p.pts)), four = rank.slice(0, 4), mine = W.pick[x.n];
  const names = rank.slice(0, 8).sort((a, b) => a.n.split(' ').pop().localeCompare(b.n.split(' ').pop())), yes = mine && four.some(p => p.n === mine);
  const pick = `<section class="bwpick" data-k="pick"><h3>${mine == null ? 'Before you look: who was your player of these games?' : mine ? `Your pick: ${esc(mine)}` : 'Pick a player of these games'}</h3><p class="q">${mine == null ? 'One tap opens the wrap-up.' : !mine ? 'You can still choose one.' : yes ? 'The numbers agree: top four.' : 'Not in the top four on numbers.'}</p>
    <div class="chips">${names.map(p => `<button class="chip" data-act="bwpick" data-n="${x.n}" data-v="${esc(p.n)}" aria-pressed="${mine === p.n}">${dot(p.c)}${esc(p.n)}</button>`).join('')}${mine == null ? `<button class="chip" data-act="bwpick" data-n="${x.n}" data-v="">Just show me</button>` : ''}</div></section>`;
  if (mine == null) return top + resultsHtml(x.l) + pick;
  const st = story(x), B = add(x.so), again = B.P.filter(p => p.big >= 2 || (p.big && p.log.length >= 2 && B.L.length <= 8)).sort((a, b) => b.big - a.big || b.pts - a.pts).slice(0, 6), F = facts(x, A), prev = G[G.indexOf(x) - 1];
  return top + resultsHtml(x.l) + pick
    + (st.length ? sec('The story', `<div class="bwstory"><div><p class="big">${esc(st[0].big)}</p><p>${esc(st[0].more)}</p></div><div>${st.slice(1).map(s => `<p><b>${esc(s.lab)}:</b> ${esc(s.big)} ${esc(s.more)}</p>`).join('')}</div></div>`) : '')
    + sec('Players of the wrap', `<div class="bwcards">${four.map(card).join('')}</div>`)
    + (again.length ? sec('Names that keep coming up', again.map(p => person(p, figs(p), 'w' + x.n)).join(''), 'Season totals so far. Tap a name for every game.') : '')
    + sec('Who bowled the hard overs?', phases(A), 'Runs per over in each part of the innings, two overs or more. The line is the average, so shorter is better.')
    + `<div class="bwtwo">${x.fin ? '' : sec(`The ladder after game ${x.l[x.l.length - 1].match_no}`, moved(x, prev))}${sec('Worth knowing', `<ul class="bwfacts">${F.map(([a, b]) => `<li><b>${esc(a)}</b> ${esc(b)}</li>`).join('')}</ul>`)}</div>`;
}
const BATS = { runs: ['Runs', p => p.r, p => p.r > 0, p => plural(p.r, 'run')], sr: ['Strike rate', p => p.r / p.b, p => p.b >= 30, p => `${(100 * p.r / p.b).toFixed(0)}`], six: ['Sixes', p => p.s, p => p.s > 0, p => p.s === 1 ? '1 six' : `${p.s} sixes`], duck: ['Ducks', p => p.ducks, p => p.ducks > 0, p => plural(p.ducks, 'duck')] };
function insightsPage(list) {
  const l = list.filter(done); if (!l.length) return '<p style="padding-top:20px">Insights start once a score is in.</p>';
  collect(l); const A = add(l), wait = status(l); if (!A.L.length) return wait;
  const q = W.find.trim().toLowerCase(), hits = q.length > 1 ? A.P.filter(p => p.n.toLowerCase().includes(q)).sort(by(p => p.pts)).slice(0, 6) : [];
  const bk = BATS[W.bat], bats = A.P.filter(p => p.inn && bk[2](p)).sort((a, b) => bk[1](b) - bk[1](a) || b.r - a.r).slice(0, 10);
  const k = W.bowl, at = p => k === 'all' ? [p.bb, p.br, p.w] : p.ph[k] || [0, 0, 0], bowls = A.P.filter(p => at(p)[2] > 0).sort((a, b) => at(b)[2] - at(a)[2] || rpo(at(a)[1], at(a)[0]) - rpo(at(b)[1], at(b)[0])).slice(0, 10);
  const teams = Object.keys(T).map(c => { const o = { c, f: {}, a: {} }; for (const g of A.L) if (g.home === c || g.away === c) for (const i of W.d[g.id].inn) if (i) for (const v of i.ov) if (v) { const z = i.c === c ? o.f : o.a, y = z[v[0]] || (z[v[0]] = [0, 0, 0]); y[0]++; y[1] += v[1]; y[2] += v[2]; } return o; }).filter(o => Object.keys(o.f).length);
  const cell = (z, p, hi, all) => { const v = z[p] && z[p][1] / z[p][0], vs = all.map(o => o[p] && o[p][1] / o[p][0]).filter(n => n != null), top = v != null && v === (hi ? Math.max(...vs) : Math.min(...vs)); return `<td${top ? ' class="top"' : ''}>${v == null ? '–' : v.toFixed(1)}</td>`; };
  const table = (t, hi) => `<h3 class="bwh3">${hi ? 'Runs scored an over' : 'Runs given up an over'}</h3><table class="bwlad bwph"><thead><tr><th class="l">Team</th>${Object.keys(PH).map(p => `<th>${PH[p][0].replace('Power surge', 'Surge').replace(' overs', '')}</th>`).join('')}</tr></thead><tbody>${teams.map(o => `<tr><td class="l"><span class="t">${dot(o.c)}${esc(sn(o.c))}</span></td>${Object.keys(PH).map(p => cell(o[t], p, hi, teams.map(y => y[t]))).join('')}</tr>`).join('')}</tbody></table>`;
  return `<p class="q">From ${plural(A.L.length, 'game')} with a result in.</p>${wait}`
    + sec('Find a player', `<input class="f bwfind" data-bwfind value="${esc(W.find)}" placeholder="Type a name" aria-label="Find a player" autocomplete="off" spellcheck="false">${hits.map(p => person(p, figs(p), 'f')).join('') || (q.length > 1 ? '<p class="q" style="padding-top:10px">Nobody by that name so far.</p>' : '')}`)
    + `<div class="bwtwo">${sec('Batting', seg('bwbat', W.bat, Object.keys(BATS).map(b => [b, BATS[b][0]])) + bats.map(p => person(p, `${bk[3](p)}`, 'b')).join(''), W.bat === 'sr' ? '30 balls or more. Tap a name for every game.' : 'Tap a name for every game.')}
    ${sec('Bowling', seg('bwbowl', k, [['all', 'All'], ...Object.keys(PH).map(p => [p, PH[p][0].replace('Power surge', 'Surge').replace(' overs', '')])]) + bowls.map(p => { const z = at(p); return person(p, `${plural(z[2], 'wicket')} <span class="q">at ${rpo(z[1], z[0] || 1).toFixed(1)}</span>`, 'o'); }).join(''), 'Wickets, and runs an over.')}</div>`
    + sec('Teams, part by part', `<div class="bwtwo"><div>${table('f', true)}</div><div>${table('a', false)}</div></div>`, 'The best in each column is marked.');
}
function page(tab, list) { return `<div class="bwk">${tab === 'bigbash-wraps' ? wrapPage(list) : insightsPage(list)}</div>`; }
/* On the Matches page: a wrap-up that's ready and not opened yet. */
function notice(list) { const x = groups(list).filter(y => y.ready && !(y.n in W.pick)).pop(); return x ? `<a class="bwready" href="#bigbash-wraps" data-act="bwgo" data-v="${x.n}"><b>${x.fin ? 'The finals Wrap-Up' : x.name} is ready</b><span>Open it ›</span></a>` : ''; }

const view = document.getElementById('view');
view.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const { act, v, n } = b.dataset;
  if (act === 'bwn') W.n = +v; else if (act === 'bwgo') { W.n = +v; return; } else if (act === 'bwpick') { W.pick[n] = v; LS.set(PICK, W.pick); }
  else if (act === 'bwph') W.ph = v; else if (act === 'bwbat') W.bat = v; else if (act === 'bwbowl') W.bowl = v; else if (act === 'bwagain') W.bad = false; else return;
  paint();
});
view.addEventListener('input', e => { if (e.target.dataset && 'bwfind' in e.target.dataset) { W.find = e.target.value; paint(); } });
window.addEventListener('online', () => { if (W.bad) { W.bad = false; paint(); } });
/* For the panel on the right: the newest one that's ready. */
const ready = () => groups(H.season()).filter(x => x.ready && x.l.length).pop();
function cards() { const x = ready(); if (!x) return []; const s = story(x)[0]; return [{ page: 'bigbash-wraps', name: `Big Bash, ${x.name}`, key: String(x.n), end: x.l[x.l.length - 1].date, head: s ? s.big : `${x.sub} are in.`, text: s ? s.more : '' }]; }
const showing = () => { const x = ready(); return x && (W.n == null || W.n === x.n) ? String(x.n) : ''; };
window.HubBBW = { page, notice, digest, cards, showing, latest: () => { W.n = null; } };
})();
