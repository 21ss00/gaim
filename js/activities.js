/* Coach's Agenda: 3 actions per week chosen from many activities. Pure logic, no DOM. */
(function (FC) {
  'use strict';
  const { clamp, ovr } = FC;
  const PER_WEEK = 3;
  const healthy = s => s.roster.filter(p => p.injury <= 0);
  const mor = (s, d) => { s.morale = clamp(s.morale + d, 0, 100); };
  const tire = (s, d) => s.roster.forEach(p => { p.energy = clamp(p.energy + d, 10, 100); });

  // group: practice / team / money / program. cost = dollars. when(s) = is it available this week.
  const LIST = [
    { id: 'scrimmage', group: 'Practice', name: 'Scrimmage the JV', desc: 'IQ and defense up a little. Energy -6.',
      run: s => { healthy(s).forEach(p => { p.iq = Math.min(99, p.iq + 0.6); p.def = Math.min(99, p.def + 0.4); }); tire(s, -6); return 'A spirited scrimmage. The varsity learned a few things.'; } },
    { id: 'shootaround', group: 'Practice', name: 'Game-day shootaround', desc: 'Better shooting in this week’s game. Energy -3.',
      run: s => { s.flags.shootaround = true; tire(s, -3); return 'Everyone gets up 200 shots. The stroke feels good.'; } },
    { id: 'weights', group: 'Practice', name: 'Weight room session', desc: 'Athleticism up (more with a better weight room). Energy -8.',
      run: s => { const g = 0.8 + s.facilities.gym * 0.4; healthy(s).forEach(p => { p.ath = Math.min(99, p.ath + g); }); tire(s, -8); return `Heavy lifting. Athleticism +${g.toFixed(1)} across the roster.`; } },
    { id: 'oneonone', group: 'Practice', name: 'Private workout', desc: 'Your highest-upside player gets +1.5 shooting and defense.',
      run: s => { const p = healthy(s).sort((a, b) => (b.potential - ovr(b)) - (a.potential - ovr(a)))[0]; if (!p) return 'Nobody healthy to work with.';
        p.shoot = Math.min(99, p.shoot + 1.5); p.def = Math.min(99, p.def + 1.5); p.potential = Math.min(95, p.potential + 1); return `You spend an hour with ${p.name}. They’re getting better fast.`; } },
    { id: 'playbook', group: 'Practice', name: 'Install a new play', desc: 'Permanent small boost to your offense (max 3 plays). Morale -1.',
      when: s => (s.playbook || 0) < 3,
      run: s => { s.playbook = (s.playbook || 0) + 1; mor(s, -1); return `New play installed. Your playbook has ${s.playbook} of 3 plays.`; } },
    { id: 'film', group: 'Scouting', name: 'Film the next opponent', desc: 'Free scouting report for this week’s game.',
      when: s => s.phase !== 'tryouts' && !s.scouted[FC.Season.opponent(s).key],
      run: s => { const o = FC.Season.opponent(s); s.scouted[o.key] = true; return `You break down ${o.name}’s last game. Report ready on game day.`; } },
    { id: 'scoutahead', group: 'Scouting', name: 'Scout the playoff field', desc: 'Reveals every playoff opponent’s style in advance.',
      when: s => s.week >= 6 && s.phase === 'season' && !s.scouted.p3,
      run: s => { [0, 1, 2, 3].forEach(i => { s.scouted['p' + i] = true; }); return 'You drive around the state watching tape. Playoff reports are ready.'; } },
    { id: 'feeder', group: 'Scouting', name: 'Visit a middle school', desc: 'Find a high-potential freshman to join the team.',
      when: s => s.phase === 'season' && s.week <= 7 && s.roster.length < FC.Season.ROSTER_MAX && !(s.eventLog || []).includes('feeder' + s.week),
      run: (s, r) => { const p = FC.makePlayer(r, { year: 9, gender: s.gender, quality: r.int(-2, 6) }); p.potential = Math.max(p.potential, r.int(80, 92));
        FC.Season.assignNumbers(s, [p]); s.roster.push(p); return `${p.name} (${FC.POS[p.pos]}) joins as a freshman. Potential ${p.potential}.`; } },
    { id: 'dinner', group: 'Team', name: 'Team dinner', cost: 150, desc: 'Morale +6.',
      run: s => { mor(s, 6); return 'Pizza night. The team laughs a lot.'; } },
    { id: 'captains', group: 'Team', name: 'Captains’ meeting', desc: 'Morale +3, more for each Leader on the roster.',
      run: s => { const l = s.roster.filter(p => p.trait === 'leader').length; mor(s, 3 + l * 2); return `The captains set the tone. Morale +${3 + l * 2}.`; } },
    { id: 'study', group: 'Team', name: 'Group study session', desc: 'Every player’s GPA +0.12.',
      run: s => { s.roster.forEach(p => { p.gpa = Math.min(4.3, Math.round((p.gpa + 0.12) * 100) / 100); }); return 'Books out, phones away. Grades are trending up.'; } },
    { id: 'icebath', group: 'Team', name: 'Ice baths', cost: 120, desc: 'Energy +15 for everyone.',
      run: s => { tire(s, 15); return 'Cold, but it works. Legs feel fresh.'; } },
    { id: 'rest', group: 'Team', name: 'Rest day', desc: 'Energy +10, morale +1.',
      run: s => { tire(s, 10); mor(s, 1); return 'A day off. Everyone needed it.'; } },
    { id: 'carwash', group: 'Money', name: 'Car wash fundraiser', desc: '+$300 to $600. Energy -6.',
      run: (s, r) => { const m = r.int(3, 6) * 100; s.budget += m; tire(s, -6); return `Raised $${m} washing cars all Saturday.`; } },
    { id: 'boosters', group: 'Money', name: 'Booster breakfast', desc: 'Money from boosters. More with high hype.',
      when: s => s.hype >= 15,
      run: s => { const m = 150 + Math.round(s.hype * 8); s.budget += m; return `Pancakes and handshakes. Boosters chip in $${m}.`; } },
    { id: 'media', group: 'Program', name: 'Media day', desc: 'Hype +7 (bigger crowds and booster money).',
      run: s => { s.hype = clamp(s.hype + 7, 0, 100); return 'Photos, interviews, a hype video. The town is talking.'; } },
    { id: 'clinic', group: 'Program', name: 'Youth clinic', desc: 'Hype +4, morale +2. Energy -4.',
      run: s => { s.hype = clamp(s.hype + 4, 0, 100); mor(s, 2); tire(s, -4); return 'Your players coach the little kids. Everyone loved it.'; } },
    { id: 'pep', group: 'Program', name: 'Pep rally', desc: 'Home games only. Hype +5 and you start the game with momentum.',
      when: s => s.phase !== 'tryouts' && FC.Season.opponent(s).home,
      run: s => { s.hype = clamp(s.hype + 5, 0, 100); s.flags.momStart = (s.flags.momStart || 0) + 1.5; return 'The gym is shaking. The team will come out hot.'; } },
  ];

  const left = s => PER_WEEK - (s.agenda || []).length;
  function status(s, a) {
    if ((s.agenda || []).includes(a.id)) return 'Done this week';
    if (left(s) <= 0) return 'No actions left';
    if (a.cost && s.budget < a.cost) return 'Not enough money';
    if (a.when && !a.when(s)) return 'Not available now';
    return '';
  }
  function run(s, id) {
    const a = LIST.find(x => x.id === id);
    if (!a || status(s, a)) return null;
    if (a.cost) s.budget -= a.cost;
    s.agenda = (s.agenda || []).concat(id);
    if (id === 'feeder') s.eventLog = (s.eventLog || []).concat('feeder' + s.week);
    const msg = FC.Season.withRng(s, r => a.run(s, r));
    FC.Season.news(s, `${a.name}: ${msg}`);
    return msg;
  }

  FC.Activities = { LIST, PER_WEEK, left, status, run };
})(globalThis.FC);
