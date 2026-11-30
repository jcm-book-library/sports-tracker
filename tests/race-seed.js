// The seed sheet shared by tests/race.js (Sheets mode) and tests/race-supabase.js (Supabase mode).
/* ---------- seed sheet ---------- */
const RES_HEAD = ['id', 'season', 'raceId', 'driver', 'team', 'qualiPos', 'grid', 'finish', 'status', 'pole', 'fastestLap', 'pointsAdj', 'notes', 'updatedAt', 'groupFastest', 'lapsDown', 'pitStops', 'outReason', 'penalty', 'penaltyNote', 'investigation'];
const RACE_HEAD = ['id', 'season', 'round', 'date', 'country', 'flag', 'city', 'circuit', 'name', 'heat', 'status', 'notes'];
const drivers = [['EVA', 'Mitch Evans', '🇳🇿', 'New Zealand'], ['CAS', 'Nick Cassidy', '🇳🇿', 'New Zealand'], ['WEH', 'Pascal Wehrlein', '🇩🇪', 'Germany'],
  ['DAC', 'Antonio Felix da Costa', '🇵🇹', 'Portugal'], ['ROW', 'Oliver Rowland', '🇬🇧', 'United Kingdom'], ['BIR', 'Sam Bird', '🇬🇧', 'United Kingdom'], ['MUE', 'Maximilian Guenther', '🇩🇪', 'Germany'],
  ['NEW', 'Nico Newman', '🇦🇺', 'Australia'], ['ZED', 'Zed Zeller', '🇨🇭', 'Switzerland']];
const teamOf = { 2324: { EVA: 'Jaguar', CAS: 'Jaguar', WEH: 'Porsche', DAC: 'Porsche', ROW: 'Nissan', BIR: 'Envision' }, 1920: { EVA: 'Jaguar', CAS: 'Jaguar', WEH: 'Porsche', DAC: 'Porsche', ROW: 'Nissan', BIR: 'Virgin' } };
teamOf[2324].MUE = 'Nissan';
const races = [];
const results = [];
function addRace(season, tag, n, date, flag, city, circuit, name) { races.push([`${tag}-R0${n}`, season, n, date, '', flag, city, circuit, name, '', '', '']); }
// res: [driver, finish, extras]   extras: {status, pole, fl, grp, adj, laps, pits, why, pen, note, inv}
function addResults(tag, season, n, list) {
  list.forEach(([d, fin, x = {}]) => results.push([`${tag}-R0${n}-${d}`, season, `${tag}-R0${n}`, d, teamOf[tag][d], '', '', fin, x.status || '', x.pole ? 'Y' : '', x.fl ? 'Y' : '', x.adj ?? '', '', '', x.grp ? 'Y' : '',
    x.laps ?? '', x.pits ?? '', x.why || '', x.pen || '', x.note || '', x.inv ? 'Y' : '']));
}
[['1920', '2019/20'], ['2324', '2023/24'], ['2627', '2026/27']].forEach(([tag, season], k) => {
  [[1, 'Diriyah', 'Riyadh'], [2, 'Mexico City', 'Mexico City'], [3, 'Monaco', 'Monte Carlo']].forEach(([n, city, circ]) =>
    addRace(season, tag, n, `${season.slice(0, 4)}-0${n + 1}-1${n}`.replace(/^2026-/, '2026-1').replace('2026-12-1', '2026-12-1'), '🏁', city, circ, `${city} E-Prix`));
});
// make the 2026/27 dates sensible (Dec 2026 onwards)
['2627-R01', '2627-R02', '2627-R03'].forEach((id, i) => { races.find(r => r[0] === id)[3] = `2026-12-${10 + i * 7}`; });
// 2019/20: engine edge cases
addResults('1920', '2019/20', 1, [['EVA', 1, { pole: 1, fl: 1 }], ['CAS', 2, { grp: 1 }], ['BIR', 3, { adj: -3 }], ['WEH', 4, { status: 'DSQ' }], ['DAC', 5], ['ROW', 6]]);
addResults('1920', '2019/20', 2, [['EVA', 1], ['CAS', 2], ['BIR', 3], ['WEH', 4], ['ROW', 5], ['DAC', 12, { fl: 1 }]]);
addResults('1920', '2019/20', 3, [['CAS', 1], ['EVA', 2], ['ROW', 3], ['DAC', 4], ['WEH', 5], ['BIR', 6]]);
// 2023/24: manufacturers (BIR's Envision uses Jaguar power)
addResults('2324', '2023/24', 1, [['EVA', 1, { pole: 1, pen: '+5s', note: 'track limits', pits: 1 }], ['CAS', 2, { fl: 1 }], ['BIR', 3], ['WEH', 4], ['DAC', 5], ['ROW', 6]]);
addResults('2324', '2023/24', 2, [['WEH', 1], ['EVA', 2], ['DAC', 3], ['BIR', 4], ['ROW', 5], ['CAS', 6]]);
addResults('2324', '2023/24', 3, [['ROW', 1, { inv: 1, pits: 2 }], ['BIR', 2], ['CAS', 3, { pits: 1 }], ['EVA', 4], ['WEH', 5], ['DAC', 6, { laps: 1 }], ['MUE', '', { status: 'DNF', why: 'Mechanical · lap 12', pits: 0 }]]);

const FE = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1], FEQ = [4, 3, 2, 2, 1, 1, 1, 1];
const sheet = {
  'App Settings': [['key', 'value', 'what it does'], ['competition', 'Formula E'], ['season', '2026/27'], ['pointsSystem', 'FE'], ['poleBonus', 3], ['fastestLapBonus', 1], ['fastestLapTop10Only', 'Y'],
    ['teamPoints', 'sum'], ['manufacturerRule', 'best2'], ['manufacturersFrom', '2023/24'], ['logoFolder', 'LOGOFOLDER123']],
  Seasons: [['season', 'poleBonus', 'fastestLapBonus', 'fastestLapTop10Only', 'groupFastestBonus', 'notes', 'qualiPoints'],
    ['2019/20', 3, 1, 'Y', 1, '', ''], ['2023/24', 3, 1, 'Y', '', '', ''], ['2026/27', 3, 1, 'Y', '', 'check regulations', 'FEQ']],
  Points: [['system', 'position', 'points', 'notes'], ...FE.map((p, i) => ['FE', i + 1, p, '']), ...FEQ.map((p, i) => ['FEQ', i + 1, p, ''])],
  Races: [RACE_HEAD, ...races],
  Results: [RES_HEAD, ...results],
  Drivers: [['code', 'name', 'flag', 'nationality', 'active', 'notes'], ...drivers.map(d => [...d, 'Y', ''])],
  Teams: [['team', 'short', 'powertrain', 'colour1', 'colour2', 'active', 'notes'], ['Jaguar', 'Jaguar', 'Jaguar', '#1d1d1d', '#c8a24a', 'Y', ''], ['Envision', 'Envision', 'Jaguar', '#00a651', '', 'Y', ''],
    ['Porsche', 'Porsche', 'Porsche', '#d5001c', '', 'Y', ''], ['Nissan', 'Nissan', 'Nissan', '#c3002f', '', 'Y', '']],
  Lineups: [['season', 'driver', 'team', 'number', 'fromRound', 'toRound', 'notes'],
    ['2026/27', 'EVA', 'Jaguar', 9, '', '', 'Entrant: Jaguar TCS Racing · Jaguar I-TYPE 7'], ['2026/27', 'CAS', 'Jaguar', 37, '', '', ''], ['2026/27', 'WEH', 'Porsche', 94, '', '', ''], ['2026/27', 'DAC', 'Porsche', 13, '', '', ''],
    ['2026/27', 'ROW', 'Nissan', 22, '', 1, ''], ['2026/27', 'MUE', 'Nissan', 22, 2, '', ''], ['2026/27', 'NEW', 'Porsche', 7, '', '', ''], ['2026/27', 'ZED', 'Nissan', 12, '', '', ''], ['2026/27', 'BIR', 'Envision', 4, '', '', 'Rounds 1,2,3; Entrant: Envision Racing · Jaguar I-TYPE 7'],
    ['2023/24', 'BIR', 'Envision', 4, '', '', 'Entrant: Envision Racing · Jaguar I-TYPE 6'], ['2019/20', 'BIR', 'Virgin', 4, '', '', 'Entrant: Envision Virgin Racing · Audi e-tron FE06'],
    ['2023/24', 'EVA', 'Jaguar', 9, '', '', ''], ['2019/20', 'EVA', 'Jaguar', 9, '', '', '']],
  Circuits: [['circuit', 'city', 'country', 'flag', 'type', 'notes'], ['Riyadh', 'Diriyah', 'Saudi Arabia', '🇸🇦', 'Street', ''], ['Mexico City', 'Mexico City', 'Mexico', '🇲🇽', 'Permanent', '']],
  'Team Lineage': [['team', 'lineage', 'fromSeason', 'toSeason', 'notes', 'logo'], ['Virgin', 'Envision', '2018/19', '2019/20', '', ''], ['Envision', 'Envision', '2020/21', '', '', 'Envision.webp'],
    ['Jaguar', 'Jaguar', '', '', '', 'jaguar'], ['Porsche', 'Porsche', '', '', '', 'Porsche.webp'], ['Nissan', 'Nissan', '', '', '', 'Nissan.webp']],
  Powertrains: [['season', 'team', 'powertrain', 'notes'], ['2023/24', 'Jaguar', 'Jaguar', ''], ['2023/24', 'Envision', 'Jaguar', ''], ['2023/24', 'Porsche', 'Porsche', ''], ['2023/24', 'Nissan', 'Nissan', '']]
};

module.exports = { sheet, RES_HEAD, RACE_HEAD };
