/* Season state: roster, practice, money, results, playoffs and endings. Pure logic, no DOM. */
(function (FC) {
  'use strict';
  const { clamp, mean, makeRng, makePlayer, ovr, eligible } = FC;
  const REG_WEEKS = 10, PLAYOFF_WINS = 6, ROSTER_MAX = 13, ROSTER_MIN = 8;

  // Run fn with the save's RNG and store the advanced RNG state back, so saves stay plain JSON.
  function withRng(s, fn) { const r = makeRng(s.rng); const out = fn(r); s.rng = r.state(); return out; }
  const byId = (s, id) => s.roster.find(p => p.id === id);
  const teamOvr = s => Math.round(mean(bestFive(s).map(ovr)));

  function assignNumbers(s, players) {
    const used = new Set(s.roster.map(p => p.num));
    const pool = [0, 1, 2, 3, 4, 5, 10, 11, 12, 13, 14, 15, 20, 21, 22, 23, 24, 25, 30, 31, 32, 33, 34, 35, 40, 41, 42, 44, 50, 52, 55];
    for (const p of players) { p.num = pool.find(n => !used.has(n)); used.add(p.num); }
  }

  function newState(o) {
    const seed = o.seed != null ? o.seed : Math.floor(Math.random() * 2147483647);
    const diff = FC.DIFFICULTY[o.difficulty] || FC.DIFFICULTY.varsity;
    const s = {
      v: 1, school: o.school || 'Central', mascot: o.mascot || 'Tigers', color: o.color || FC.TEAM_COLORS[0].hex,
      uniform: o.uniform || FC.uniformFor(o.color || FC.TEAM_COLORS[0].hex).uniform,
      gender: o.gender || 'boys', difficulty: o.difficulty || 'varsity', rng: seed,
      budget: diff.budget, morale: 62, hype: 25, week: 0, phase: 'tryouts', round: 0, seedNum: 0,
      wins: 0, losses: 0, playoffWins: 0, negWeeks: 0, facilities: { gym: 0, trainer: 0, film: 0, bus: 0 },
      roster: [], prospects: [], schedule: [], scouted: {}, flags: {}, news: [], ending: null, lastGame: null,
      plan: { blocks: { shoot: 2, def: 2, cond: 2, film: 2, bond: 1, study: 2, rest: 1 }, intensity: 'normal' },
      tactic: { tempo: 'balanced', defense: 'man', focus: 'balanced', depth: 'normal' }, starters: [],
    };
    withRng(s, r => {
      s.roster = [12, 12, 11, 11, 10, 10, 9, 9].map(year => makePlayer(r, { year, gender: s.gender }));
      s.prospects = [9, 9, 9, 10, 10, 10, 11, 11, 12, 9, 10, 11].map(year => {
        const p = makePlayer(r, { year, gender: s.gender, quality: r.int(-6, 9) });
        p.read = ovr(p) + r.int(-9, 9); // a tryout only shows a noisy read until you scout
        return p;
      });
      s.schedule = FC.shuffle(r, [0, 1, 2, 3, 4]).concat(FC.shuffle(r, [5, 6, 7, 8, 9])).map((oppIdx, i) => ({ oppIdx, home: i % 2 === 0, result: null }));
    });
    assignNumbers(s, s.roster);
    news(s, `Welcome, Coach. ${s.school} went 9-14 last year. The board wants a winner.`);
    if (FC.Team) FC.Team.ensure(s);
    return s;
  }

  function news(s, text) { s.news.unshift({ week: s.week, text }); s.news.length = Math.min(s.news.length, 30); }

  // ----- Tryouts / recruiting -----
  const scoutCost = s => 100 - s.facilities.film * 25;
  function scoutProspect(s, id) {
    const p = s.prospects.find(x => x.id === id);
    if (!p || p.scouted || s.budget < scoutCost(s)) return false;
    s.budget -= scoutCost(s); p.scouted = true; return true;
  }
  function signProspect(s, id) {
    const i = s.prospects.findIndex(x => x.id === id);
    if (i < 0 || s.roster.length >= ROSTER_MAX) return false;
    const [p] = s.prospects.splice(i, 1);
    assignNumbers(s, [p]); s.roster.push(p); return true;
  }
  function cutPlayer(s, id) {
    if (s.roster.length <= ROSTER_MIN) return false;
    const p = byId(s, id); if (!p) return false;
    s.roster = s.roster.filter(x => x !== p); s.starters = s.starters.filter(x => x !== id);
    s.morale = clamp(s.morale - (p.trait === 'leader' ? 6 : 2), 0, 100);
    news(s, `${p.name} was cut from the team.`); return true;
  }
  function startSeason(s) {
    if (s.roster.length < ROSTER_MIN) return false;
    s.phase = 'season'; s.week = 1; s.prospects = []; s.starters = bestFive(s).map(p => p.id);
    news(s, 'The season tips off this week.'); return true;
  }

  // ----- Lineups and opponents -----
  function bestFive(s) {
    const pool = s.roster.filter(eligible).sort((a, b) => ovr(b) - ovr(a));
    const pick = [];
    const take = f => { const p = pool.find(x => !pick.includes(x) && f(x)); if (p) pick.push(p); };
    take(p => p.pos === 'G'); take(p => p.pos === 'C' || p.pos === 'F');
    while (pick.length < 5 && pick.length < pool.length) take(() => true);
    return pick;
  }
  function validStarters(s) {
    const ok = s.starters.filter(id => { const p = byId(s, id); return p && eligible(p); });
    for (const p of bestFive(s)) if (ok.length < 5 && !ok.includes(p.id)) ok.push(p.id);
    s.starters = ok.slice(0, 5); return s.starters;
  }

  function opponent(s) {
    const d = FC.DIFFICULTY[s.difficulty].opp + (s.flags.oppBoost ? 3 : 0);
    if (s.phase === 'playoffs') {
      const o = FC.PLAYOFF[s.round];
      const seedAdj = [0, -3, -1, 1, 3][s.seedNum] || 0;
      return Object.assign({}, o, { rating: o.rating + d + seedAdj, home: s.round < 2 && s.seedNum <= 2, key: 'p' + s.round });
    }
    const g = s.schedule[s.week - 1];
    return Object.assign({}, FC.LEAGUE[g.oppIdx], { rating: FC.LEAGUE[g.oppIdx].rating + d, home: g.home, key: 'w' + s.week, round: `Week ${s.week}` });
  }
  const reportCost = s => 150 - s.facilities.film * 40;
  function buyScouting(s) {
    const k = opponent(s).key;
    if (s.scouted[k] || s.budget < reportCost(s)) return false;
    s.budget -= reportCost(s); s.scouted[k] = true; return true;
  }
  function buyFacility(s, key) {
    const f = FC.FACILITIES[key], lvl = s.facilities[key], cost = f.cost[lvl];
    if (cost == null || s.budget < cost) return false;
    s.budget -= cost; s.facilities[key]++; news(s, `Upgraded: ${f.name} (level ${lvl + 1}).`); return true;
  }

  // ----- Weekly practice -----
  const INTENSITY = { light: { g: 0.65, e: 4, m: 2, inj: 0.5 }, normal: { g: 1, e: 10, m: 0, inj: 1 }, hard: { g: 1.4, e: 18, m: -3, inj: 1.8 } };
  function practice(s) {
    const b = s.plan.blocks, I = INTENSITY[s.plan.intensity], f = s.facilities;
    const growthMul = s.flags.noPractice ? 0 : s.flags.halfGrowth ? 0.6 : 1;
    const train = b.shoot + b.def + b.cond + b.film;
    const rows = [];
    withRng(s, r => {
      for (const p of s.roster) {
        const before = { ovr: ovr(p), gpa: p.gpa, energy: p.energy };
        if (p.injury > 0) { p.injury--; p.energy = Math.min(100, p.energy + 25); rows.push({ p, before, note: p.injury ? 'Rehab' : 'Cleared to play' }); continue; }
        const room = clamp((p.potential - ovr(p)) / 25, 0.08, 1.2);
        const g = room * { 9: 1.2, 10: 1.1, 11: 1, 12: 0.85 }[p.year] * I.g * (1 + f.gym * 0.12) *
          (p.trait === 'grinder' ? 1.25 : 1) * (0.7 + s.morale / 200) * (0.6 + p.energy / 250) * growthMul;
        const j = () => 0.7 + r() * 0.6;
        p.shoot = Math.min(99, p.shoot + b.shoot * 0.42 * g * j());
        p.def = Math.min(99, p.def + b.def * 0.42 * g * j());
        p.ath = Math.min(99, p.ath + b.cond * 0.36 * g * j());
        p.iq = Math.min(99, p.iq + b.film * 0.42 * g * (1 + f.film * 0.1) * j());
        p.energy = clamp(p.energy + 22 + b.rest * 5 + f.trainer * 4 - I.e * (train / 8) - b.cond * 1.5 + (s.flags.noPractice ? 20 : 0), 10, 100);
        const load = train + b.bond;
        p.gpa = clamp(p.gpa + b.study * 0.035 - Math.max(0, load - 7) * 0.03 * (p.trait === 'scholar' ? 0.3 : 1) + (r() - 0.5) * 0.08, 0.5, 4.3);
        p.gpa = Math.round(p.gpa * 100) / 100;
        let note = '';
        const risk = 0.012 * I.inj * (p.energy < 40 ? 2.5 : 1) * (1 - f.trainer * 0.2) * (b.rest >= 2 ? 0.6 : 1);
        if (!s.flags.noPractice && r.chance(risk)) { p.injury = r.int(1, 2); note = `Hurt in practice (out ${p.injury})`; news(s, `${p.name} got hurt in practice.`); }
        if (before.gpa >= 2 && p.gpa < 2) { note = 'Academically ineligible'; news(s, `${p.name} fell below a 2.0 GPA and is ineligible.`); }
        rows.push({ p, before, note });
      }
    });
    const leaders = s.roster.filter(p => p.trait === 'leader' && p.injury <= 0).length;
    const dm = Math.round(b.bond * 1.6 + I.m + leaders - 1 - (b.rest === 0 && s.plan.intensity === 'hard' ? 3 : 0));
    s.morale = clamp(s.morale + dm, 0, 100);
    return { rows, morale: dm };
  }

  // ----- Game result and week advance -----
  function applyResult(s, res, opp) {
    const lines = [];
    const f = s.facilities;
    withRng(s, r => {
      for (const b of res.box) {
        const p = byId(s, b.id); if (!p) continue;
        if (b.poss > 0) { p.games++; p.pts += b.pts; p.energy = clamp(b.stam + 5, 10, 100); }
        if (b.started) p.starts++;
        if (!opp.home && !f.bus) p.energy = Math.max(10, p.energy - 6);
        p.benchStreak = b.poss < 12 ? p.benchStreak + 1 : 0;
        if (p.trait === 'showboat' && p.benchStreak >= 2) { s.morale -= 3; lines.push(`${p.name} is sulking about minutes (-3 morale).`); }
      }
      for (const id of res.injuries) {
        const p = byId(s, id); if (!p) continue;
        p.injury = Math.max(1, r.int(1, 3) - (f.trainer >= 2 ? 1 : 0));
        lines.push(`${p.name} will miss ${p.injury} game${p.injury > 1 ? 's' : ''}.`);
      }
    });
    for (const p of s.roster) if (p.suspended > 0 && !res.box.some(b => b.id === p.id)) p.suspended--;
    if (s.flags.promise) {
      const b = res.box.find(x => x.id === s.flags.promise);
      if (b && b.poss < 20) { s.morale -= 6; lines.push('You broke your playing-time promise. The locker room noticed (-6 morale).'); }
    }
    const margin = res.us - res.them, upset = opp.rating > teamOvr(s) + 3;
    const dm = res.win ? (upset ? 9 : 6) : (margin < -15 ? -10 : -6);
    s.morale = clamp(s.morale + dm, 0, 100);
    s.hype = clamp(s.hype + (res.win ? 4 + (upset ? 3 : 0) : -3), 0, 100);
    const gate = opp.home ? (s.phase === 'playoffs' ? 700 : 250) + Math.round(s.hype * 6) : 0;
    const boosters = Math.round(s.hype * 3), costs = 220 + (opp.home || f.bus ? 0 : 90);
    s.budget += gate + boosters - costs;
    lines.unshift(`Gate $${gate} + boosters $${boosters} - expenses $${costs}.`);
    if (FC.Team) { FC.Team.ensure(s); lines.push(`+${FC.Team.weekly(s, res.win, s.phase === 'playoffs')} Recruiting Points (RP). New free agents are available.`); }
    s.lastGame = { opp: `${opp.name} ${opp.mascot}`, us: res.us, them: res.them, win: res.win, home: opp.home, round: opp.round };
    news(s, `${res.win ? 'W' : 'L'} ${res.us}-${res.them} vs ${opp.name}.`);
    s.flags = {}; s.stage = 'plan'; s.agenda = [];

    if (s.phase === 'season') {
      s.schedule[s.week - 1].result = { us: res.us, them: res.them, win: res.win };
      res.win ? s.wins++ : s.losses++;
      s.week++;
      if (s.week > REG_WEEKS) {
        if (s.wins >= PLAYOFF_WINS) {
          s.phase = 'playoffs'; s.round = 0;
          s.seedNum = s.wins >= 9 ? 1 : s.wins === 8 ? 2 : s.wins === 7 ? 3 : 4;
          news(s, `Playoffs! ${s.school} earned the #${s.seedNum} seed.`);
          lines.push(`You made the playoffs as the #${s.seedNum} seed.`);
        } else end(s, 'missed');
      }
    } else if (s.phase === 'playoffs') {
      s.week++;
      if (res.win) { s.playoffWins++; s.round++; if (s.round >= FC.PLAYOFF.length) end(s, 'champion'); }
      else end(s, ['playoffs', 'playoffs', 'final4', 'runnerup'][s.round]);
    }
    if (!s.ending) {
      s.negWeeks = s.budget < 0 ? s.negWeeks + 1 : 0;
      if (s.budget < 0) lines.push(s.negWeeks >= 2 ? '' : 'Warning: the budget is negative. Fix it by next week or the AD steps in.');
      if (s.negWeeks >= 2) end(s, 'fired_budget');
      else if (s.morale <= 5) end(s, 'fired_morale');
    }
    return { lines: lines.filter(Boolean), morale: dm };
  }

  const ENDINGS = {
    champion: { title: 'State Champions', tone: 'win', text: 'You did it. Banner goes up in the gym this spring.' },
    runnerup: { title: 'State Runner-Up', tone: 'good', text: 'One game short. Still the best season in school history.' },
    final4: { title: 'Final Four', tone: 'good', text: 'A deep run to the state semifinals.' },
    playoffs: { title: 'Playoff Exit', tone: 'mid', text: 'You made the postseason, but the run ended early.' },
    missed: { title: 'Missed the Playoffs', tone: 'bad', text: `You needed ${PLAYOFF_WINS} wins to make the postseason.` },
    fired_budget: { title: 'Budget Crisis', tone: 'bad', text: 'Two weeks in the red. The athletic director let you go.' },
    fired_morale: { title: 'Lost the Locker Room', tone: 'bad', text: 'Morale hit rock bottom and the players stopped listening.' },
  };
  function end(s, key) { s.ending = key; s.phase = 'over'; news(s, ENDINGS[key].title); }

  function legacy(s) {
    const growth = s.roster.reduce((a, p) => a + Math.max(0, ovr(p) - p.startOvr), 0);
    const scholarships = s.roster.filter(p => p.year === 12 && ovr(p) >= 64);
    const avgGpa = mean(s.roster.map(p => p.gpa));
    const parts = [
      ['Regular-season wins', s.wins * 10], ['Playoff wins', s.playoffWins * 40],
      ['State title', s.ending === 'champion' ? 150 : 0], ['Player development', Math.round(growth * 0.75)],
      ['College scholarships', scholarships.length * 30], ['Team GPA 3.0+', avgGpa >= 3 ? 30 : 0],
      ['Final morale', Math.round(s.morale / 2)],
    ];
    const total = parts.reduce((a, x) => a + x[1], 0);
    const grade = total >= 480 ? 'A+' : total >= 380 ? 'A' : total >= 290 ? 'B' : total >= 210 ? 'C' : total >= 140 ? 'D' : 'F';
    return { parts, total, grade, scholarships, avgGpa, growth };
  }

  FC.Season = {
    REG_WEEKS, PLAYOFF_WINS, ROSTER_MAX, ROSTER_MIN, ENDINGS, INTENSITY,
    withRng, byId, teamOvr, assignNumbers, newState, news, scoutCost, scoutProspect, signProspect, cutPlayer, startSeason,
    bestFive, validStarters, opponent, reportCost, buyScouting, buyFacility, practice, applyResult, end, legacy,
  };
})(globalThis.FC);
