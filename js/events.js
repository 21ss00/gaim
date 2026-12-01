/* Weekly off-the-court challenges. Each one is a decision with trade-offs, not a coin flip. */
(function (FC) {
  'use strict';
  const { clamp, ovr } = FC;
  const pick = (r, arr) => arr.length ? r.pick(arr) : null;
  const healthy = s => s.roster.filter(p => p.injury <= 0);
  const mor = (s, d) => { s.morale = clamp(s.morale + d, 0, 100); };
  const sign = d => (d >= 0 ? '+' : '') + d;

  const EVENTS = [
    {
      id: 'grades', title: 'Grades Are Slipping',
      when: s => s.roster.some(p => p.gpa < 2.4 && p.gpa >= 1.6),
      setup: (s, r) => ({ p: pick(r, s.roster.filter(p => p.gpa < 2.4 && p.gpa >= 1.6)) }),
      text: (s, c) => `${c.p.name}'s teacher emailed. Their GPA is ${c.p.gpa.toFixed(2)}. Under 2.0 and they can't play.`,
      choices: [
        { label: 'Mandatory tutoring', hint: 'GPA +0.35, they lose energy this week', run: (s, c) => { c.p.gpa += 0.35; c.p.energy = Math.max(10, c.p.energy - 20); return `${c.p.name} spends the week in tutoring. GPA is now ${c.p.gpa.toFixed(2)}.`; } },
        { label: 'Sit them one game', hint: 'GPA +0.25, misses next game, morale -2', run: (s, c) => { c.p.gpa += 0.25; c.p.suspended = 1; mor(s, -2); return `${c.p.name} sits this week and hits the books.`; } },
        { label: 'Let it ride', hint: 'Risky: grades may drop further', run: (s, c, r) => { c.p.gpa -= r.chance(0.6) ? 0.3 : 0; return c.p.gpa < 2 ? `${c.p.name} failed a test and is now ineligible.` : `${c.p.name} squeaks by. For now.`; } },
      ],
    },
    {
      id: 'booster', title: 'A Booster With Strings',
      when: s => !(s.eventLog || []).includes('booster') && s.week >= 2,
      setup: () => ({}),
      text: () => 'A local car dealer offers $1,500 for the program. The catch: their nephew joins the roster and gets real minutes.',
      choices: [
        { label: 'Take the money', hint: '+$1,500, add a weak player, morale -5', run: (s, c, r) => {
          s.budget += 1500; mor(s, -5);
          if (s.roster.length < FC.Season.ROSTER_MAX) {
            const p = FC.makePlayer(r, { year: 11, gender: s.gender, quality: -10 }); p.trait = 'showboat';
            FC.Season.assignNumbers(s, [p]); s.roster.push(p); s.flags.promise = p.id;
            return `${p.name} joins the team. You promised them minutes this week.`;
          }
          return 'Roster is full, so the dealer settles for a banner in the gym. +$1,500.';
        } },
        { label: 'Politely decline', hint: 'Morale +3, hype +3', run: s => { mor(s, 3); s.hype += 3; return 'The players respect it. Word gets around town that you can’t be bought.'; } },
      ],
    },
    {
      id: 'flu', title: 'Flu Going Around',
      when: () => true, setup: () => ({}),
      text: () => 'Half the school is out sick and a few players are sniffling.',
      choices: [
        { label: 'Cancel two practices', hint: 'No growth this week, everyone rests', run: s => { s.flags.noPractice = true; return 'Practice is off. Rest up.'; } },
        { label: 'Buy supplies ($150)', hint: 'Costs money, nothing else changes', run: s => { s.budget -= 150; return 'Sanitizer, vitamins and soup. Nobody else gets sick.'; } },
        { label: 'Push through', hint: 'Chance two players lose energy', run: (s, c, r) => {
          const sick = FC.shuffle(r, healthy(s)).slice(0, r.chance(0.6) ? 2 : 0);
          sick.forEach(p => { p.energy = Math.max(10, p.energy - 40); });
          return sick.length ? `${sick.map(p => p.name).join(' and ')} got sick. Energy way down.` : 'You dodged it.';
        } },
      ],
    },
    {
      id: 'trash', title: 'Trash Talk Online',
      when: s => s.phase !== 'tryouts', setup: () => ({}),
      text: s => `This week's opponent, ${FC.Season.opponent(s).name}, posted a video calling your team soft.`,
      choices: [
        { label: 'Fire back publicly', hint: 'Hype +6, morale +4, but they get motivated', run: s => { s.hype += 6; mor(s, 4); s.flags.oppBoost = true; return 'The post blows up. Both teams will be amped.'; } },
        { label: 'Pin it in the locker room', hint: 'Start the game with momentum', run: s => { s.flags.momStart = 2; return 'Your players read it every day this week.'; } },
        { label: 'Stay humble', hint: 'Morale +2', run: s => { mor(s, 2); return 'You tell reporters you respect every opponent.'; } },
      ],
    },
    {
      id: 'scout', title: 'College Scout in the Stands',
      when: s => s.roster.some(p => p.year >= 11 && ovr(p) >= 56 && p.injury <= 0),
      setup: (s, r) => ({ p: pick(r, s.roster.filter(p => p.year >= 11 && ovr(p) >= 56 && p.injury <= 0)) }),
      text: (s, c) => `A college coach is coming to watch ${c.p.name}. Their parents ask you to feature them.`,
      choices: [
        { label: 'Run the offense through them', hint: 'They shoot a lot more, others morale -3', run: (s, c) => { s.flags.featured = c.p.id; mor(s, -3); c.p.potential = Math.min(95, c.p.potential + 2); return `${c.p.name} will get plenty of shots.`; } },
        { label: 'Team basketball wins', hint: 'Morale +4', run: (s, c) => { mor(s, 4); return 'You tell the scout to watch how they make teammates better.'; } },
      ],
    },
    {
      id: 'fight', title: 'Scuffle at Practice',
      when: s => s.roster.length >= 9,
      setup: (s, r) => { const [a, b] = FC.shuffle(r, healthy(s)); return { a, b }; },
      text: (s, c) => `${c.a.name} and ${c.b.name} got into it during a scrimmage. Pushing, yelling, the whole thing.`,
      choices: [
        { label: 'Suspend both one game', hint: 'Both miss the next game, morale +3', run: (s, c) => { c.a.suspended = 1; c.b.suspended = 1; mor(s, 3); return 'Message sent. Nobody is bigger than the team.'; } },
        { label: 'Team meeting', hint: 'Could clear the air or make it worse', run: (s, c, r) => { const d = r.chance(0.6) ? 6 : -5; mor(s, d); return d > 0 ? 'They hug it out. The team is closer for it.' : 'The meeting turns into a shouting match.'; } },
        { label: 'Suicides for everyone', hint: 'All energy -10, morale +1', run: s => { s.roster.forEach(p => { p.energy = Math.max(10, p.energy - 10); }); mor(s, 1); return 'Nobody is fighting after that.'; } },
      ],
    },
    {
      id: 'leak', title: 'Gym Roof Leak',
      when: () => true, setup: () => ({}),
      text: () => 'Rain is pouring through the gym roof. Maintenance says it’s not in this year’s budget.',
      choices: [
        { label: 'Pay for repairs ($700)', hint: 'Practice as normal', run: s => { s.budget -= 700; return 'Fixed in two days.'; } },
        { label: 'Practice at the middle school', hint: 'Growth reduced 40% this week', run: s => { s.flags.halfGrowth = true; return 'Small gym, low rims. It’ll have to do.'; } },
      ],
    },
    {
      id: 'carwash', title: 'Fundraiser Idea',
      when: () => true, setup: () => ({}),
      text: () => 'The parent club wants to run a car wash on Saturday with the players.',
      choices: [
        { label: 'Do it', hint: '+$400 to $900, energy -8', run: (s, c, r) => { const m = r.int(4, 9) * 100; s.budget += m; s.roster.forEach(p => { p.energy = Math.max(10, p.energy - 8); }); mor(s, 2); return `Raised $${m}. Players had fun, but they’re tired.`; } },
        { label: 'Players need rest', hint: 'Energy +8', run: s => { s.roster.forEach(p => { p.energy = Math.min(100, p.energy + 8); }); return 'Saturday off.'; } },
      ],
    },
    {
      id: 'transfer', title: 'Transfer Student',
      when: s => s.roster.length < FC.Season.ROSTER_MAX && s.week <= 7,
      setup: (s, r) => ({ p: FC.makePlayer(r, { year: r.int(10, 12), gender: s.gender, quality: r.int(2, 10) }) }),
      text: (s, c) => `${c.p.name}, a ${FC.POS[c.p.pos].toLowerCase()} rated around ${ovr(c.p)}, just moved to town and wants to play.`,
      choices: [
        { label: 'Welcome them', hint: 'Adds a player. Morale -3 if your team is deep', run: (s, c) => { FC.Season.assignNumbers(s, [c.p]); s.roster.push(c.p); if (s.roster.length > 10) mor(s, -3); return `${c.p.name} is on the team.`; } },
        { label: 'Roster is set', hint: 'Morale +2', run: s => { mor(s, 2); return 'You stick with the group you built.'; } },
      ],
    },
    {
      id: 'ankle', title: 'Rolled Ankle',
      when: s => healthy(s).length > 6,
      setup: (s, r) => ({ p: pick(r, healthy(s)) }),
      text: (s, c) => `${c.p.name} rolled an ankle in practice. It’s swollen, but they say they’re fine.`,
      choices: [
        { label: 'Rest them', hint: 'Out 1 game', run: (s, c) => { c.p.injury = 1; return `${c.p.name} sits this week.`; } },
        { label: 'Tape it and play', hint: '35% chance it gets worse (out 3)', run: (s, c, r) => { if (r.chance(0.35 - s.facilities.trainer * 0.08)) { c.p.injury = 3; return 'It got worse. Out three games.'; } return 'Holds up fine.'; } },
        { label: 'See a specialist ($250)', hint: 'Plays this week, no risk', run: (s, c) => { s.budget -= 250; return 'Just a sprain. Cleared to play.'; } },
      ],
    },
    {
      id: 'paper', title: 'Local Paper Interview',
      when: () => true, setup: () => ({}),
      text: s => `The ${s.school} Gazette wants a quote about the season.`,
      choices: [
        { label: 'Praise your players', hint: 'Morale +5', run: s => { mor(s, 5); return 'Players are sharing the article all week.'; } },
        { label: 'Talk up the program', hint: 'Hype +8, $200 from boosters', run: s => { s.hype += 8; s.budget += 200; return 'Phones are ringing at the booster club.'; } },
      ],
    },
    {
      id: 'parent', title: 'Angry Parent',
      when: s => s.roster.some(p => p.benchStreak >= 2),
      setup: (s, r) => ({ p: pick(r, s.roster.filter(p => p.benchStreak >= 2)) }),
      text: (s, c) => `${c.p.name}'s parent is waiting outside your office about playing time.`,
      choices: [
        { label: 'Promise more minutes', hint: 'Must play them this week or morale -6', run: (s, c) => { s.flags.promise = c.p.id; return 'They leave happy. Now you have to follow through.'; } },
        { label: 'Explain a development plan', hint: 'Player potential +3', run: (s, c) => { c.p.potential = Math.min(95, c.p.potential + 3); mor(s, 1); return `You map out ${c.p.name}'s path to a bigger role.`; } },
        { label: 'Hold firm', hint: 'Hype -3', run: s => { s.hype -= 3; return 'They complain to the school board. You’ll survive.'; } },
      ],
    },
    {
      id: 'snow', title: 'Snow Day',
      when: () => true, setup: () => ({}),
      text: () => 'A foot of snow. School is closed for two days.',
      choices: [
        { label: 'Take the days off', hint: 'Big rest, no growth this week', run: s => { s.flags.noPractice = true; return 'Everyone sleeps in.'; } },
        { label: 'Optional open gym', hint: 'Growth reduced, grinders love it', run: s => { s.flags.halfGrowth = true; s.roster.filter(p => p.trait === 'grinder').forEach(p => { p.shoot += 1; }); mor(s, 1); return 'The grinders show up anyway.'; } },
      ],
    },
    {
      id: 'shoes', title: 'Shoe Sponsor',
      when: s => s.hype >= 35, setup: () => ({}),
      text: () => 'A shoe company offers new team shoes at a discount: $600.',
      choices: [
        { label: 'Buy them', hint: '-$600, athleticism +1, morale +3', run: s => { s.budget -= 600; s.roster.forEach(p => { p.ath = Math.min(99, p.ath + 1); }); mor(s, 3); return 'Fresh kicks. The team looks the part.'; } },
        { label: 'Save the money', hint: 'Nothing changes', run: () => 'Old shoes it is.' },
      ],
    },
    {
      id: 'leader', title: 'Players-Only Meeting',
      when: s => s.roster.some(p => p.trait === 'leader') && s.morale < 55,
      setup: (s, r) => ({ p: pick(r, s.roster.filter(p => p.trait === 'leader')) }),
      text: (s, c) => `${c.p.name} wants to hold a players-only meeting after the rough stretch.`,
      choices: [
        { label: 'Let them lead', hint: 'Morale +9', run: (s, c) => { mor(s, 9); return `${c.p.name} gets everyone back on the same page.`; } },
        { label: 'Keep control', hint: 'Morale -2', run: s => { mor(s, -2); return 'You run the meeting yourself. It feels forced.'; } },
      ],
    },
    {
      id: 'tutors', title: 'Study Tables Offer',
      when: s => s.roster.some(p => p.gpa < 2.8), setup: () => ({}),
      text: () => 'The academic office offers paid tutors for the whole team.',
      choices: [
        { label: 'Hire tutors ($300)', hint: 'All GPAs +0.2', run: s => { s.budget -= 300; s.roster.forEach(p => { p.gpa = Math.min(4.3, p.gpa + 0.2); }); return 'Report cards will look better.'; } },
        { label: 'Not this year', hint: 'Nothing changes', run: () => 'Maybe next semester.' },
      ],
    },
    {
      id: 'senior', title: 'Senior Night',
      when: s => s.phase === 'season' && s.week >= 9, setup: () => ({}),
      text: () => 'It’s Senior Night. Families are coming to honor the seniors.',
      choices: [
        { label: 'Start all the seniors', hint: 'Morale +8, hype +4 (your lineup changes)', run: s => { const sr = s.roster.filter(p => p.year === 12 && FC.eligible(p)).map(p => p.id); s.starters = sr.concat(s.starters.filter(id => !sr.includes(id))).slice(0, 5); mor(s, 8); s.hype += 4; return 'An emotional night in the gym.'; } },
        { label: 'Best lineup, honor them pregame', hint: 'Morale +3', run: s => { mor(s, 3); return 'A nice ceremony, then back to business.'; } },
      ],
    },
  ];

  // Pick this week's challenge, or none (about 1 in 3 weeks are quiet).
  function draw(s, r) {
    if (r.chance(0.32)) return null;
    const pool = EVENTS.filter(e => e.when(s) && !(s.eventLog || []).slice(-4).includes(e.id));
    if (!pool.length) return null;
    const e = r.pick(pool);
    s.eventLog = (s.eventLog || []).concat(e.id);
    return { e, ctx: e.setup(s, r) };
  }

  FC.Events = { EVENTS, draw, sign };
})(globalThis.FC);
