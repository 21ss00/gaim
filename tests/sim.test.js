// Headless self-check for the game logic. Run: node tests/sim.test.js
const assert = require('assert');
['core', 'sim', 'season', 'events', 'activities', 'team'].forEach(f => require(`../js/${f}.js`));
const FC = globalThis.FC, S = FC.Season;

function team(rating, rng) {
  const players = Array.from({ length: 10 }, () => {
    const p = FC.makePlayer(rng, { year: 11 });
    p.shoot = p.def = p.ath = p.iq = rating; return p;
  });
  return { players, tactic: { tempo: 'balanced', defense: 'man', focus: 'balanced', depth: 'normal' }, home: true, morale: 60 };
}
function winRate(ours, opp, n, tweak) {
  const rng = FC.makeRng(7); let w = 0, pts = 0;
  for (let i = 0; i < n; i++) {
    const t = team(ours, rng); if (tweak) tweak(t);
    const res = FC.Sim.simToEnd(FC.Sim.create(t, opp, rng));
    if (res.win) w++; pts += res.us;
  }
  return { rate: w / n, ppg: pts / n };
}

// 1. RNG is deterministic.
assert.strictEqual(FC.makeRng(42)(), FC.makeRng(42)());

// 2. Games always finish with a winner and realistic scores.
const even = winRate(55, { name: 'X', rating: 55, style: 'balanced' }, 300);
console.log('even matchup', even);
assert(even.rate > 0.4 && even.rate < 0.7, 'even game should be near a coin flip (home edge)');
assert(even.ppg > 40 && even.ppg < 80, 'high-school-like scoring');

// 3. Better teams win more.
const strong = winRate(65, { name: 'X', rating: 52, style: 'balanced' }, 200);
console.log('strong vs weak', strong);
assert(strong.rate > 0.85);

// 4. Countering the opponent's style matters, and the other coach adapts, so you have to keep watching.
// A coach who only uses what the Scouting read panel shows (pace, their defense, their shot mix).
function readCoach(g) {
  const r = FC.Sim.reads(g), t = g.tactic;
  t.focus = r.defense === 'Man-to-man' ? 'inside' : r.defense === 'Zone' ? 'outside' : 'balanced';
  t.tempo = r.defense === 'Full-court press' ? 'slow' : r.pace === 'Walking it up' ? 'fast' : 'balanced';
  t.defense = r.pace === 'Pushing it' && r.defense !== 'Full-court press' ? 'press'
    : r.trips >= 4 && r.threes >= r.trips * 0.45 ? 'man' : r.trips >= 4 && r.inside >= r.trips * 0.6 ? 'zone' : 'man';
}
function coached(g, coach) { let e, n = 0; coach(g); while ((e = FC.Sim.step(g)) && n++ < 2000) if (n % 4 === 0 || e.type === 'quarter') coach(g); return FC.Sim.finish(g); }
function winRateCoach(ours, opp, n, coach) {
  const rng = FC.makeRng(11); let w = 0;
  for (let i = 0; i < n; i++) { const g = FC.Sim.create(team(ours, rng), opp, rng); if (coached(g, coach).win) w++; }
  return w / n;
}
const opp = { name: 'X', rating: 58, style: 'run' };
const passive = winRateCoach(56, opp, 400, () => {});
const setOnce = winRateCoach(56, opp, 400, g => { if (!g.set) { g.tactic.defense = 'press'; g.set = true; } });
const adaptive = winRateCoach(56, opp, 400, readCoach);
console.log('vs run&gun (58 vs our 56): passive', passive, 'counter set once', setOnce, 'reads and adapts', adaptive);
assert(setOnce > passive, 'the pregame counter still helps');
assert(adaptive > setOnce + 0.1 && adaptive > passive + 0.2, 'watching the reads and adapting should beat standing pat');
for (const style of Object.keys(FC.STYLES)) {
  const o = { name: 'X', rating: 56, style }, pas = winRateCoach(56, o, 200, () => {}), ad = winRateCoach(56, o, 200, readCoach);
  console.log(`  ${style}: passive ${pas.toFixed(2)}, adaptive ${ad.toFixed(2)}`);
  assert(ad > pas, style + ': adapting should help against every style');
}

// 5. Practice grows players toward potential and grades/eligibility respond.
const s = S.newState({ seed: 1 });
const before = s.roster.map(FC.ovr).reduce((a, b) => a + b);
for (let i = 0; i < 6; i++) S.practice(s);
assert(s.roster.map(FC.ovr).reduce((a, b) => a + b) > before, 'practice should improve players');
const p = s.roster[0]; p.gpa = 1.9; assert(!FC.eligible(p)); p.gpa = 2.5; assert(FC.eligible(p));

// 6b. A coach who scouts, counters and keeps adjusting in-game should do clearly better than a passive one.
function playSeason(seed, smart) {
  const st = S.newState({ seed, difficulty: 'varsity' });
  const pros = smart ? st.prospects.slice().sort((a, b) => b.potential - a.potential) : st.prospects.slice();
  for (const p of pros) if (st.roster.length < 11) S.signProspect(st, p.id);
  S.startSeason(st);
  if (smart) st.plan.blocks = { shoot: 3, def: 2, cond: 1, film: 2, bond: 2, study: 1, rest: 1 };
  let guard = 0;
  while (!st.ending && guard++ < 30) {
    S.withRng(st, r => { const ev = FC.Events.draw(st, r); if (ev) ev.e.choices[smart ? ev.e.choices.length - 1 : 0].run(st, ev.ctx, r); });
    S.practice(st);
    const o = S.opponent(st);
    if (smart) {
      const w = FC.STYLES[o.style].weakTo;
      st.tactic = { tempo: w === 'slow' ? 'slow' : w === 'fast' ? 'fast' : 'balanced', defense: ['press', 'zone', 'man'].includes(w) ? w : 'man', focus: 'balanced', depth: 'normal' };
    }
    const g = S.withRng(st, r => FC.Sim.create({ players: st.roster.filter(FC.eligible), starters: S.validStarters(st), tactic: st.tactic, home: o.home, morale: st.morale }, o, r));
    S.applyResult(st, smart ? coached(g, readCoach) : FC.Sim.simToEnd(g), o);
  }
  return st.ending;
}
const smartEnds = {};
for (let seed = 1; seed <= 60; seed++) { const e = playSeason(seed, true); smartEnds[e] = (smartEnds[e] || 0) + 1; }
console.log('endings over 60 seasons with a strategic coach:', smartEnds);
assert((smartEnds.champion || 0) >= 6 && (smartEnds.missed || 0) <= 5, 'an adapting coach should contend most seasons');

// 6. Full seasons auto-play to an ending without crashing; several different endings occur.
const endings = {};
for (let seed = 1; seed <= 60; seed++) {
  const st = S.newState({ seed, difficulty: 'varsity' });
  S.withRng(st, r => { while (st.roster.length < 11) S.signProspect(st, st.prospects[0].id); void r; });
  assert(S.startSeason(st));
  let guard = 0;
  while (!st.ending && guard++ < 30) {
    S.withRng(st, r => { const ev = FC.Events.draw(st, r); if (ev) ev.e.choices[0].run(st, ev.ctx, r); });
    S.practice(st);
    const o = S.opponent(st);
    const g = S.withRng(st, r => FC.Sim.create({ players: st.roster.filter(FC.eligible), starters: S.validStarters(st), tactic: st.tactic, home: o.home, morale: st.morale }, o, r));
    S.applyResult(st, FC.Sim.simToEnd(g), o);
  }
  assert(st.ending, 'season must end');
  endings[st.ending] = (endings[st.ending] || 0) + 1;
  assert(S.legacy(st).total >= 0);
}
console.log('endings over 60 autoplayed seasons (no strategy):', endings);
assert(Object.keys(endings).length >= 3, 'multiple outcomes should be reachable');
assert(!endings.champion || endings.champion < 20, 'a passive coach should rarely win state');

console.log('All checks passed.');

// 7. Called plays: an isolation for the best player scores more than a normal possession.
{
  const opp = { name: 'X', rating: 55, style: 'balanced' };
  let iso = 0, base = 0;
  for (let i = 0; i < 3000; i++) {
    const r1 = FC.makeRng(1000 + i), g1 = FC.Sim.create(team(55, r1), opp, r1); g1.ball = 'us'; FC.Sim.call(g1, 'iso'); FC.Sim.step(g1); iso += g1.us;
    const r2 = FC.makeRng(1000 + i), g2 = FC.Sim.create(team(55, r2), opp, r2); g2.ball = 'us'; FC.Sim.step(g2); base += g2.us;
  }
  console.log('points per possession: iso', (iso / 3000).toFixed(3), 'normal', (base / 3000).toFixed(3));
  assert(iso > base, 'iso should help');
  const g = FC.Sim.create(team(55, FC.makeRng(3)), opp, FC.makeRng(3));
  assert(FC.Sim.call(g, 'trap') && !FC.Sim.call(g, 'iso'), 'one call pending at a time');
}

// 8. Every agenda activity runs without crashing, and only 3 per week.
{
  const st = S.newState({ seed: 9 }); S.startSeason(st); st.hype = 40;
  let done = 0;
  for (const a of FC.Activities.LIST) { if (FC.Activities.run(st, a.id)) done++; }
  assert.strictEqual(done, FC.Activities.PER_WEEK);
  for (const a of FC.Activities.LIST) { st.agenda = []; st.budget = 5000; st.week = 6; const m = FC.Activities.run(st, a.id); assert(m || FC.Activities.status(st, a), a.id); }
}
console.log('Plays and agenda checks passed.');

// 9. Team management: RP, free agents, playbook and the game-plan limit on play calls.
{
  const st = S.newState({ seed: 21 }); S.startSeason(st);
  assert(st.rp === 5 && st.freeAgents.length === 6 && st.plays.selected.length === 5);
  const cheap = st.freeAgents.slice().sort((a, b) => FC.Team.faCost(a) - FC.Team.faCost(b))[0];
  const before = st.roster.length, rp = st.rp;
  assert.strictEqual(FC.Team.signFA(st, cheap.id), null);
  assert(st.roster.length === before + 1 && st.rp === rp - FC.Team.faCost(cheap));
  st.rp = 0; assert(FC.Team.unlock(st, 'pnr'), 'not enough RP should fail with a message');
  st.rp = 20; assert.strictEqual(FC.Team.unlock(st, 'pnr'), null);
  assert(FC.Team.toggleSelected(st, 'post'), 'locked play cannot be selected');
  const earned = FC.Team.weekly(st, true, false); assert(earned === 3);
  assert(FC.Team.setNumber(st, st.roster[0].id, st.roster[1].num), 'duplicate jersey number rejected');
  // only game-plan plays can be called
  const g = FC.Sim.create(team(55, FC.makeRng(4)), { name: 'X', rating: 55, style: 'balanced' }, FC.makeRng(4));
  g.allowed = ['iso']; assert(!FC.Sim.call(g, 'press') && FC.Sim.call(g, 'iso'));
  // every play runs through a full game without errors
  for (const k of Object.keys(FC.Sim.PLAYS)) {
    const r = FC.makeRng(77), gg = FC.Sim.create(team(55, r), { name: 'X', rating: 55, style: 'bigs' }, r);
    let e, n = 0; while ((e = FC.Sim.step(gg)) && n++ < 2000) { if (!gg.call) FC.Sim.call(gg, k); }
    assert(gg.done, k);
  }
}
console.log('Team management checks passed.');

// plays can be called twice per quarter; Shoot flags one quick trip
{
  const r = FC.makeRng(77), g = FC.Sim.create(team(55, r), opp, r);
  g.allowed = null;
  for (let k = 0; k < FC.Sim.CALLS_PER_Q; k++) { assert(FC.Sim.call(g, 'iso'), 'call ' + (k + 1)); g.call = null; }
  assert(!FC.Sim.call(g, 'iso'), 'third call in a quarter is refused');
  g.ball = 'us'; assert(FC.Sim.quick(g) && !FC.Sim.quick(g), 'one quick shot pending at a time');
  const ev = FC.Sim.step(g); assert(ev.quick || ev.type === 'injury', 'quick flag reaches the event'); 
  console.log('Play limit and Shoot checks passed.');
}
