/* Possession-by-possession game engine. Pure logic: the match screen calls step()
   and animates whatever event comes back. */
(function (FC) {
  'use strict';
  const { clamp, mean, weighted } = FC;
  const TEMPO = { slow: 54, balanced: 62, fast: 72 };
  const TIRE = { slow: 0.85, balanced: 1, fast: 1.2 };
  const DEPTH = { tight: 7, normal: 9, deep: 11 };

  function counters(t, style) {
    const w = FC.STYLES[style].weakTo;
    return (w === 'press' && t.defense === 'press') || (w === 'zone' && t.defense === 'zone') ||
      (w === 'man' && t.defense === 'man') || (w === 'slow' && t.tempo === 'slow') || (w === 'fast' && t.tempo === 'fast');
  }

  // Your offensive focus against their defense: +1 beats it, -1 plays into it, 0 neutral.
  function offCounter(t, def) {
    if ((def === 'man' && t.focus === 'inside') || (def === 'zone' && t.focus === 'outside') || (def === 'press' && t.tempo === 'slow')) return 1;
    if ((def === 'man' && t.focus === 'outside') || (def === 'zone' && t.focus === 'inside') || (def === 'press' && t.tempo === 'fast')) return -1;
    return 0;
  }

  // Possessions per quarter for BOTH teams, kept even so each side gets the same count.
  const quarterPoss = g => 2 * Math.round((TEMPO[g.tactic.tempo] + FC.STYLES[g.style].tempo) / 8);

  function create(team, opp, rng) {
    const roster = team.players.map(p => ({ p, stam: p.energy, pts: 0, poss: 0, on: false, out: false }));
    const starters = (team.starters || []).filter(id => roster.some(r => r.p.id === id));
    const byOvr = roster.slice().sort((a, b) => FC.ovr(b.p) - FC.ovr(a.p));
    for (const r of roster) if (starters.includes(r.p.id)) r.on = true;
    for (const r of byOvr) if (roster.filter(x => x.on).length < 5 && !r.on) r.on = true;
    const g = {
      roster, opp, rng, tactic: Object.assign({}, team.tactic), home: !!team.home, morale: team.morale,
      q: 1, us: 0, them: 0, mom: team.momStart || 0, timeouts: 3, boost: 0, done: false,
      featured: team.featured || null, starters: roster.filter(r => r.on).map(r => r.p.id),
      oppNums: [3, 5, 11, 14, 21, 23, 24, 32, 33, 44].sort(() => rng() - 0.5).slice(0, 8),
      quarters: [[0, 0]], injuries: [], ball: rng.chance(0.5) ? 'us' : 'them', tech: 0,
      style: opp.style, oppDef: FC.STYLES[opp.style].def, switches: 0, trips: [],
    };
    g.possLeft = quarterPoss(g);
    return g;
  }

  const onCourt = g => g.roster.filter(r => r.on);
  const first = r => r.p.name.split(' ')[0];
  const last = r => r.p.name.split(' ').slice(1).join(' ');
  const oppTag = g => `#${g.rng.pick(g.oppNums)} (${g.opp.name})`;
  function setMom(g, d) { g.mom = clamp(g.mom + d, -5, 5); }
  function score(g, side, pts) {
    if (side === 'us') g.us += pts; else g.them += pts;
    g.quarters[g.quarters.length - 1][side === 'us' ? 0 : 1] += pts;
  }

  // Shared modifiers on our shooting: momentum, morale, crowd, a correct counter, halftime boost.
  function ourEdge(g) {
    return g.mom * 0.006 + (g.morale - 60) / 600 + (g.home ? 0.01 : -0.005) +
      (counters(g.tactic, g.style) ? 0.03 : 0) + g.boost;
  }

  function ourPoss(g) {
    const on = onCourt(g), r = g.rng, t = g.tactic, st = FC.STYLES[g.style];
    const pressing = g.oppDef === 'press', oc = offCounter(t, g.oppDef);
    const oppDef = g.opp.rating + (pressing ? 2 : 0);
    const fatigue = mean(on.map(x => 100 - x.stam)) / 100;
    on.forEach(x => x.poss++);
    const P = g.call && PLAYS[g.call].side === 'off' ? PLAYS[g.call] : null;
    if (P) { g.lastPlay = g.call; g.call = null; }
    const Q = g.quick; g.quick = false; // quick shot: less time to lose it, but a rushed look
    let toP = (Q ? -0.06 : 0) + 0.13 + (pressing ? 0.05 : 0) - (mean(on.map(x => x.p.iq)) - g.opp.rating) / 350 + fatigue * 0.08 + (P ? P.to || 0 : 0);
    if (pressing && t.tempo === 'slow') toP -= 0.05;
    if (r.chance(clamp(toP, 0.05, 0.3))) {
      const who = weighted(r, on, x => 100 - x.p.iq);
      setMom(g, -0.5);
      return { side: 'us', type: 'to', who: who.p.id, text: `${last(who)} turns it over.` };
    }
    const focusW = { inside: { G: 0.7, F: 1.1, C: 1.6 }, outside: { G: 1.4, F: 1.1, C: 0.5 }, balanced: { G: 1, F: 1, C: 1 } }[t.focus];
    const shooter = P && P.pick ? P.pick(on, r) : weighted(r, on, x => Math.pow(x.p.shoot * 0.6 + x.p.iq * 0.2 + x.p.ath * 0.2, 2) *
      focusW[x.p.pos] * (x.p.trait === 'showboat' ? 1.25 : 1) * (g.featured === x.p.id ? 1.6 : 1));
    const s = shooter.p;
    const three = P && P.three != null ? P.three : r.chance(clamp({ G: 0.42, F: 0.3, C: 0.08 }[s.pos] + { outside: 0.15, inside: -0.15, balanced: 0 }[t.focus], 0.02, 0.7));
    let make = three ? 0.34 + (s.shoot - oppDef) / 170 : 0.49 + ((s.shoot + s.ath) / 2 - oppDef) / 150;
    make += (oc > 0 ? 0.04 : oc < 0 ? -0.025 : 0) + (Q ? -0.03 : 0) + ourEdge(g) - (100 - shooter.stam) / 450 + (P ? P.make || 0 : 0) + (P && P.vs && P.vs.includes(g.style) ? 0.04 : 0);
    if (s.trait === 'clutch' && g.q >= 4 && Math.abs(g.us - g.them) <= 6) make += 0.06;
    if (s.trait === 'hothead' && g.them > g.us + 5) make += 0.03;
    if (s.trait === 'showboat') make += g.home ? 0.03 : -0.02;
    const pts = three ? 3 : 2;
    if (r.chance(P && P.foul ? P.foul : 0.1)) { // shooting foul
      const ft = clamp(0.55 + s.shoot / 250, 0.5, 0.92);
      const made = (r.chance(ft) ? 1 : 0) + (r.chance(ft) ? 1 : 0);
      score(g, 'us', made); shooter.pts += made; if (made) setMom(g, 0.5);
      return { side: 'us', type: 'ft', who: s.id, pts: made, text: `${last(shooter)} fouled, hits ${made} of 2 at the line.` };
    }
    if (r.chance(clamp(make, 0.12, 0.8))) {
      score(g, 'us', pts); shooter.pts += pts; setMom(g, 1);
      return { side: 'us', type: three ? '3' : '2', made: true, who: s.id, pts, text: three ? `${first(shooter)} ${last(shooter)} drains a three!` : `${last(shooter)} scores ${r.pick(['on the drive', 'in the paint', 'off a jumper', 'on the layup'])}.` };
    }
    const reb = 0.27 + (mean(on.map(x => x.p.ath)) - g.opp.rating) / 250 + (t.focus === 'inside' ? 0.05 : 0);
    if (r.chance(clamp(reb, 0.1, 0.45))) {
      const big = weighted(r, on, x => x.p.ath * ({ C: 2, F: 1.4, G: 0.7 }[x.p.pos]));
      if (r.chance(0.5 + ourEdge(g))) {
        score(g, 'us', 2); big.pts += 2; setMom(g, 1);
        return { side: 'us', type: '2', made: true, who: big.p.id, pts: 2, text: `${last(shooter)} misses, ${last(big)} grabs it and puts it back!` };
      }
    }
    return { side: 'us', type: three ? '3' : '2', made: false, who: s.id, text: `${last(shooter)} misses the ${three ? 'three' : 'jumper'}.` };
  }

  function theirPoss(g) {
    const on = onCourt(g), r = g.rng, t = g.tactic, st = FC.STYLES[g.style], d = t.defense;
    const fatigue = mean(on.map(x => 100 - x.stam)) / 100;
    const teamDef = mean(on.map(x => x.p.def * 0.65 + x.p.ath * 0.2 + x.p.iq * 0.15)) - fatigue * 8;
    const ctr = counters(t, g.style) ? 0.03 : 0;
    const edge = -g.mom * 0.006 + (g.home ? -0.01 : 0.005) - ctr - g.boost;
    on.forEach(x => x.poss++);
    const D = g.call && PLAYS[g.call].side === 'def' ? PLAYS[g.call] : null;
    if (D) { g.lastPlay = g.call; g.call = null; }
    const toP = (D ? D.to || 0 : 0) + 0.13 + (st.toMod || 0) + (d === 'press' ? 0.06 : 0) + (teamDef - g.opp.rating) / 350;
    if (r.chance(clamp(toP, 0.05, 0.32))) {
      const thief = weighted(r, on, x => x.p.def + x.p.ath);
      setMom(g, 0.5);
      return { side: 'them', type: 'to', who: thief.p.id, text: `Steal by ${last(thief)}!` };
    }
    const three = r.chance(clamp(st.three + (d === 'zone' ? 0.08 : 0) + (D ? D.threeRate || 0 : 0), 0.05, 0.7));
    let make = three ? 0.34 + (g.opp.rating - teamDef) / 170 + (d === 'zone' ? 0.025 : 0)
      : 0.49 + (g.opp.rating - teamDef) / 150 + (d === 'zone' ? -0.045 : 0) + (d === 'press' ? 0.035 : 0);
    make += edge + (D ? (D.make || 0) + (three ? D.make3 || 0 : D.make2 || 0) : 0);
    const tag = oppTag(g);
    if (r.chance(0.1)) {
      const made = (r.chance(0.7) ? 1 : 0) + (r.chance(0.7) ? 1 : 0);
      score(g, 'them', made); if (made) setMom(g, -0.5);
      return { side: 'them', type: 'ft', pts: made, text: `Foul. ${tag} makes ${made} of 2.` };
    }
    if (r.chance(clamp(make, 0.12, 0.8))) {
      const pts = three ? 3 : 2;
      score(g, 'them', pts); setMom(g, -1);
      return { side: 'them', type: three ? '3' : '2', made: true, pts, text: three ? `${tag} hits a three.` : `${tag} scores inside.` };
    }
    if (r.chance(clamp(0.27 + (g.opp.rating - mean(on.map(x => x.p.ath))) / 250 - (d === 'zone' ? 0.04 : 0), 0.1, 0.45)) && r.chance(0.5 + edge)) {
      score(g, 'them', 2); setMom(g, -1);
      return { side: 'them', type: '2', made: true, pts: 2, text: `${g.opp.name} misses, but ${tag} tips it back in.` };
    }
    const block = !three && r.chance(0.12);
    const stopper = weighted(r, on, x => x.p.def);
    if (block) setMom(g, 0.5);
    return { side: 'them', type: three ? '3' : '2', made: false, who: stopper.p.id, text: block ? `Blocked by ${last(stopper)}!` : `${g.opp.name} misses. ${last(stopper)} rebounds.` };
  }

  function tire(g) {
    const t = g.tactic, press = t.defense === 'press' ? 0.35 : 0;
    for (const x of g.roster) {
      if (x.out) continue;
      if (x.on) x.stam = Math.max(5, x.stam - (0.55 * TIRE[t.tempo] + press) * (1.15 - x.p.ath / 250));
      else x.stam = Math.min(100, x.stam + 0.9);
    }
  }

  // Swap tired players for rested ones from the rotation. Depth decides how many players get minutes.
  function autoSub(g, threshold) {
    const n = DEPTH[g.tactic.depth] || 9;
    const rot = g.roster.filter(x => !x.out).sort((a, b) =>
      (g.starters.includes(b.p.id) - g.starters.includes(a.p.id)) || FC.ovr(b.p) - FC.ovr(a.p)).slice(0, n);
    const subs = [];
    for (const tired of onCourt(g).sort((a, b) => a.stam - b.stam)) {
      if (tired.stam >= threshold && rot.includes(tired)) continue;
      const bench = rot.filter(x => !x.on && x.stam > tired.stam + 15)
        .sort((a, b) => (b.p.pos === tired.p.pos) - (a.p.pos === tired.p.pos) || FC.ovr(b.p) - FC.ovr(a.p))[0];
      if (!bench) continue;
      tired.on = false; bench.on = true; subs.push(`${last(bench)} in for ${last(tired)}`);
    }
    return subs;
  }

  function injure(g) {
    const on = onCourt(g);
    const victim = g.rng.pick(on);
    const risk = 0.0007 * (victim.stam < 45 ? 3 : 1) * (g.injuryMul || 1);
    if (!g.rng.chance(risk)) return null;
    victim.on = false; victim.out = true; g.injuries.push(victim.p.id);
    const rep = g.roster.filter(x => !x.on && !x.out).sort((a, b) => b.stam + FC.ovr(b.p) - a.stam - FC.ovr(a.p))[0];
    if (rep) rep.on = true;
    return { side: 'us', type: 'injury', who: victim.p.id, text: `${victim.p.name} goes down hurt and heads to the locker room.` };
  }

  function step(g) {
    if (g.done) return null;
    if (g.possLeft <= 0) {
      if (g.q >= 4 && g.us !== g.them) { g.done = true; return { type: 'final', text: 'Final buzzer.' }; }
      const ended = g.q++;
      g.quarters.push([0, 0]);
      const adj = ended <= 3 ? adapt(g) : '';
      g.possLeft = g.q > 4 ? 2 * Math.round(quarterPoss(g) * 0.21) : quarterPoss(g); // OT ~ 4 min
      for (const x of g.roster) if (!x.on && !x.out) x.stam = Math.min(100, x.stam + (ended === 2 ? 15 : 6));
      autoSub(g, 85);
      return { type: 'quarter', ended, ot: g.q > 4, text: (ended >= 4 ? 'Tied! Overtime.' : ended === 2 ? 'Halftime.' : `End of Q${ended}.`) + adj, adjusted: !!adj };
    }
    const inj = g.rng.chance(0.5) ? injure(g) : null;
    if (inj) return inj;
    g.possLeft--;
    const quick = g.ball === 'us' && g.quick;
    const ev = g.ball === 'us' ? ourPoss(g) : theirPoss(g);
    if (quick) ev.quick = true;
    g.trips.push({ side: ev.side, type: ev.type, inside: ev.type === '2' && !/jumper/.test(ev.text) }); if (g.trips.length > 40) g.trips.shift();
    g.ball = g.ball === 'us' ? 'them' : 'us';
    tire(g);
    if (g.possLeft % 6 === 0) ev.subs = autoSub(g, 58);
    return ev;
  }

  // Called plays: each one twice per quarter, applies to the next possession it fits.
  const CALLS_PER_Q = 2;
  const byBig = { C: 2, F: 1, G: 0 };
  const best = (on, f) => on.slice().sort((a, b) => f(b) - f(a))[0];
  // side: off plays apply to our next possession, def plays to theirs. Numbers are changes to
  // make chance (make/make2/make3), turnover chance (to), foul chance, and three-point rate.
  const PLAYS = {
    iso: { side: 'off', name: 'Isolation', tip: 'Clear out for your best player. +5% make, slightly more turnovers.', make: 0.05, to: 0.02, pick: on => best(on, x => FC.ovr(x.p)) },
    motion: { side: 'off', name: 'Motion Offense', tip: 'Keep passing until someone is open. Far fewer turnovers, +2% make.', make: 0.025, to: -0.05 },
    three: { side: 'off', name: 'Three-Point Set', tip: 'Screens free your best shooter for a three. +3% make.', make: 0.03, to: -0.02, three: true, pick: on => best(on, x => x.p.shoot) },
    pnr: { side: 'off', name: 'Pick and Roll', tip: 'Guard and big man two-man game. +4.5% make, draws fouls.', make: 0.045, to: -0.01, three: false, foul: 0.15,
      pick: (on, r) => r() < 0.5 ? best(on, x => (x.p.pos === 'G') * 100 + x.p.shoot) : best(on, x => byBig[x.p.pos] * 100 + x.p.ath) },
    post: { side: 'off', name: 'Post-Up', tip: 'Feed the big man inside. +4% make, lots of fouls drawn.', make: 0.04, to: -0.02, three: false, foul: 0.22, pick: on => best(on, x => byBig[x.p.pos] * 100 + x.p.ath) },
    backdoor: { side: 'off', name: 'Backdoor Cut', tip: 'High risk, high reward layup. +8% make, but +5% turnovers.', make: 0.08, to: 0.05, three: false },
    corner: { side: 'off', name: 'Corner Three', tip: 'Spot up in the corner. +3% make, +7% vs Big Lineup teams.', make: 0.03, three: true, vs: ['bigs', 'grind'], pick: on => best(on, x => x.p.shoot + (x.p.pos !== 'C') * 20) },
    trap: { side: 'def', name: 'Trap', tip: 'Double-team the ball. +15% turnover chance, but an easy shot if it fails.', to: 0.15, make: 0.06 },
    pack: { side: 'def', name: 'Pack the Paint', tip: 'Wall off the rim. Inside shots -8%, but they shoot more threes.', make2: -0.08, make3: 0.02, threeRate: 0.15 },
    deny: { side: 'def', name: 'Deny the Star', tip: 'Face-guard their best scorer. -4% make, +2% turnovers.', make: -0.04, to: 0.02 },
    press: { side: 'def', name: 'Full-Court Press', tip: 'One trip of all-out pressure. +10% turnovers, +8% make if they break it.', to: 0.10, make: 0.08 },
  };

  function call(g, kind) {
    const used = g.called || (g.called = {});
    if (g.done || !PLAYS[kind] || (used[kind + g.q] || 0) >= CALLS_PER_Q || g.call || (g.allowed && !g.allowed.includes(kind))) return false;
    used[kind + g.q] = (used[kind + g.q] || 0) + 1; g.call = kind; return true;
  }

  // The other coach watches too. At a quarter break, if your plan is beating theirs (or they're down big),
  // they go to Plan B: a new offensive style and the defense that comes with it. No dice involved.
  function adapt(g) {
    const beaten = counters(g.tactic, g.style) || offCounter(g.tactic, g.oppDef) > 0;
    if (g.switches >= 2 || !(beaten && g.them <= g.us + 4) && g.them > g.us - 10) return '';
    g.style = FC.STYLES[g.style].alt; g.oppDef = FC.STYLES[g.style].def; g.switches++;
    return ` ${g.opp.name}'s coach is changing things up.`;
  }

  // What you can see from the bench over their last 10 trips and yours. Facts only, no verdict on your plan.
  function reads(g) {
    const them = g.trips.filter(x => x.side === 'them').slice(-10), us = g.trips.filter(x => x.side === 'us').slice(-10);
    const tempo = FC.STYLES[g.style].tempo;
    return {
      trips: them.length, threes: them.filter(x => x.type === '3').length, inside: them.filter(x => x.inside).length,
      theirTO: them.filter(x => x.type === 'to').length, ourTO: us.filter(x => x.type === 'to').length, ourTrips: us.length,
      pace: tempo >= 68 ? 'Pushing it' : tempo <= 56 ? 'Walking it up' : 'Normal', defense: FC.DEFENSES[g.oppDef],
    };
  }

  // Shoot button: our next trip is a quick shot (no swing passes).
  function quick(g) { if (g.done || g.quick) return false; g.quick = true; return true; }

  function timeout(g) {
    if (g.done || g.timeouts <= 0) return false;
    g.timeouts--; g.mom = Math.max(0, g.mom);
    onCourt(g).forEach(x => { x.stam = Math.min(100, x.stam + 8); });
    return true;
  }

  // Halftime talk. Leaders amplify it; reading the situation wrong backfires.
  function speech(g, kind) {
    const lead = g.us - g.them;
    const leaders = onCourt(g).some(x => x.p.trait === 'leader') ? 1.5 : 1;
    if (kind === 'fire') {
      if (lead < 0) { setMom(g, 3 * leaders); g.boost += 0.01; return 'The locker room comes out swinging.'; }
      if (lead > 10) { setMom(g, -1); return 'They were already rolling. Yelling just made them tight.'; }
      setMom(g, 1.5 * leaders); return 'Decent energy coming out of the tunnel.';
    }
    if (kind === 'calm') {
      g.roster.forEach(x => { if (!x.out) x.stam = Math.min(100, x.stam + 8); });
      if (lead > 0) { setMom(g, 1 * leaders); return 'Calm and steady. Legs feel fresh.'; }
      return 'Everyone catches their breath. Legs feel fresh.';
    }
    // the player only gets the scouting hint, never a verdict on whether the plan counters it
    g.boost += (counters(g.tactic, g.style) ? 0.02 : 0.008) * leaders; return 'Good whiteboard talk. The team takes the adjustments to the floor.';
  }

  function finish(g) {
    return {
      us: g.us, them: g.them, win: g.us > g.them, quarters: g.quarters, injuries: g.injuries.slice(),
      box: g.roster.map(x => ({ id: x.p.id, pts: x.pts, poss: x.poss, stam: Math.round(x.stam), started: g.starters.includes(x.p.id) })),
    };
  }

  function simToEnd(g) { let e, n = 0; while ((e = step(g)) && n++ < 2000) { /* fast-forward */ } return finish(g); }

  FC.Sim = { PLAYS, CALLS_PER_Q, call, quick, reads, offCounter, adapt, create, step, timeout, speech, finish, simToEnd, counters, onCourt, TEMPO, DEPTH };
})(globalThis.FC);
