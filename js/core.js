/* Full Court: Road to State. Core utilities, seeded RNG and static game data.
   No DOM access here so the same file runs in the browser and in Node tests. */
globalThis.FC = globalThis.FC || {};
(function (FC) {
  'use strict';

  // Seeded RNG (mulberry32). The whole season replays from one saved integer.
  function makeRng(seed) {
    let s = seed >>> 0;
    const r = function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.int = (a, b) => a + Math.floor(r() * (b - a + 1));
    r.pick = arr => arr[Math.floor(r() * arr.length)];
    r.chance = p => r() < p;
    r.state = () => s;
    return r;
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const mean = arr => arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
  function weighted(rng, items, weightFn) {
    const w = items.map(i => Math.max(0.0001, weightFn(i)));
    let r = rng() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  }
  function shuffle(rng, arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  const NAMES = {
    first: {
      boys: ['Marcus', 'Jalen', 'Diego', 'Ethan', 'Kai', 'Malik', 'Owen', 'Darius', 'Leo', 'Andre', 'Mateo', 'Isaiah',
        'Noah', 'Tyrese', 'Caleb', 'Jamal', 'Lucas', 'Xavier', 'Elijah', 'Omar', 'Ryan', 'Dante', 'Theo', 'Jordan',
        'Cam', 'Miles', 'Rafael', 'Devin', 'Aiden', 'Hassan', 'Kofi', 'Wes', 'Tariq', 'Julian', 'Seth', 'Nico'],
      girls: ['Maya', 'Aaliyah', 'Sofia', 'Emma', 'Jasmine', 'Chloe', 'Nia', 'Grace', 'Zoe', 'Imani', 'Olivia', 'Ava',
        'Lucia', 'Kendall', 'Riley', 'Harper', 'Destiny', 'Mia', 'Leah', 'Paige', 'Camila', 'Tessa', 'Jada', 'Brooke',
        'Sienna', 'Naomi', 'Aria', 'Elena', 'Skylar', 'Morgan', 'Keisha', 'Priya', 'Hana', 'Ruby', 'Talia', 'Gia'],
    },
    last: ['Johnson', 'Ramirez', 'Okafor', 'Chen', 'Williams', 'Patel', 'Brooks', 'Nguyen', 'Carter', 'Rivera',
      'Thompson', 'Kim', 'Mitchell', 'Diaz', 'Hayes', 'Walker', 'Bennett', 'Morales', 'Foster', 'Reed', 'Coleman',
      'Ortiz', 'Price', 'Sullivan', 'Hughes', 'Grant', 'Jenkins', 'Flores', 'Ward', 'Murphy', 'Santos', 'Ellis',
      'Lopez', 'Banks', 'Fischer', 'Novak', 'Adeyemi', 'Park', 'Holloway', 'Castillo'],
  };

  const TRAITS = {
    leader: { name: 'Leader', desc: 'Adds team morale every week. Halftime talks hit harder.' },
    hothead: { name: 'Hothead', desc: 'Plays fired up when trailing, but can pick up technicals.' },
    grinder: { name: 'Grinder', desc: 'Improves 25% faster in practice.' },
    clutch: { name: 'Clutch', desc: 'Shoots better in close 4th quarters.' },
    scholar: { name: 'Scholar', desc: 'Grades hold up even with a heavy practice load.' },
    showboat: { name: 'Showboat', desc: 'Shoots more, loves home games, hurts morale when benched.' },
  };
  const POS = { G: 'Guard', F: 'Forward', C: 'Center' };
  const YEARS = { 9: 'FR', 10: 'SO', 11: 'JR', 12: 'SR' };

  const ovr = p => Math.round(p.shoot * 0.3 + p.def * 0.25 + p.ath * 0.25 + p.iq * 0.2);
  const eligible = p => p.injury <= 0 && p.gpa >= 2.0 && !(p.suspended > 0);

  function makePlayer(rng, opt) {
    opt = opt || {};
    const year = opt.year || rng.int(9, 12);
    const pos = opt.pos || rng.pick(['G', 'G', 'F', 'F', 'C']);
    const base = 34 + (year - 9) * 5 + (opt.quality || 0) + rng.int(-4, 8);
    const bias = { G: [6, 0, 2, 4], F: [2, 2, 3, 0], C: [-8, 6, 6, -1] }[pos];
    const a = i => clamp(Math.round(base + bias[i] + rng.int(-6, 6)), 20, 90);
    const p = {
      id: 'p' + Math.floor(rng() * 1e9).toString(36),
      name: rng.pick(NAMES.first[opt.gender || 'boys']) + ' ' + rng.pick(NAMES.last),
      pos, year, shoot: a(0), def: a(1), ath: a(2), iq: a(3),
      energy: 100, gpa: Math.round((2.2 + rng() * 1.7) * 100) / 100,
      trait: rng.chance(0.55) ? rng.pick(Object.keys(TRAITS)) : null,
      injury: 0, suspended: 0, num: '', games: 0, starts: 0, pts: 0, benchStreak: 0,
      look: { skin: rng.int(0, 4), hair: rng.int(0, 4) },
    };
    p.potential = clamp(ovr(p) + rng.int(4, 26) + (12 - year) * 3, 40, 95);
    p.startOvr = ovr(p);
    return p;
  }

  // weakTo = the tactic that counters this style. Shown only after you scout.
  // def = the defense they play (your offensive focus beats it: inside vs man, outside vs zone, slow tempo vs press).
  // alt = their Plan B: the style they switch to at a quarter break when they're being countered or falling behind.
  const STYLES = {
    balanced: { label: 'Balanced', tempo: 62, three: 0.33, weakTo: null, def: 'man', alt: 'shooters', tip: 'No obvious weakness. Play your best lineup.' },
    run: { label: 'Run & Gun', tempo: 72, three: 0.36, toMod: 0.03, weakTo: 'press', def: 'man', alt: 'shooters', tip: 'Fast and careless with the ball. A full-court press forces turnovers.' },
    bigs: { label: 'Big Lineup', tempo: 58, three: 0.18, weakTo: 'zone', def: 'zone', alt: 'grind', tip: 'They pound it inside. A zone defense clogs the paint.' },
    shooters: { label: 'Sharpshooters', tempo: 62, three: 0.48, weakTo: 'man', def: 'man', alt: 'bigs', tip: 'They live behind the arc. Man-to-man contests every shot. Avoid zone.' },
    press: { label: 'Pressure D', tempo: 68, three: 0.3, weakTo: 'slow', def: 'press', alt: 'run', tip: 'They press all game. Slow the tempo and protect the ball.' },
    grind: { label: 'Grind-It-Out', tempo: 54, three: 0.28, weakTo: 'fast', def: 'zone', alt: 'bigs', tip: 'Slow and physical. Push the tempo and wear them down.' },
  };
  const DEFENSES = { man: 'Man-to-man', zone: 'Zone', press: 'Full-court press' };

  // All schools are fictional.
  const LEAGUE = [
    { name: 'Ridgefield', mascot: 'Hawks', color: '#b8433a', rating: 42, style: 'balanced' },
    { name: 'Pine Hollow', mascot: 'Owls', color: '#3f7d4e', rating: 45, style: 'grind' },
    { name: 'Lakeview', mascot: 'Lumberjacks', color: '#7b5a3c', rating: 47, style: 'bigs' },
    { name: 'Eastport', mascot: 'Pirates', color: '#2b2b2b', rating: 49, style: 'run' },
    { name: 'Cedar Falls', mascot: 'Comets', color: '#3e6fb0', rating: 51, style: 'shooters' },
    { name: 'Millbrook', mascot: 'Miners', color: '#8a7a2f', rating: 53, style: 'press' },
    { name: 'Westbrook', mascot: 'Wolves', color: '#5d6470', rating: 55, style: 'balanced' },
    { name: 'St. Agnes', mascot: 'Saints', color: '#6a3fa0', rating: 57, style: 'shooters' },
    { name: 'Harbor City', mascot: 'Mariners', color: '#1f7a8c', rating: 59, style: 'run' },
    { name: 'Northgate', mascot: 'Knights', color: '#9b2335', rating: 62, style: 'bigs' },
  ];
  const PLAYOFF = [
    { round: 'Sectional Final', name: 'Riverside', mascot: 'Royals', color: '#3550a0', rating: 58, style: 'grind' },
    { round: 'Regional Final', name: 'Kingsbridge', mascot: 'Kings', color: '#b07d1f', rating: 61, style: 'press' },
    { round: 'State Semifinal', name: 'Capital Central', mascot: 'Bulldogs', color: '#7a1f2b', rating: 64, style: 'shooters' },
    { round: 'State Championship', name: 'Summit Prep', mascot: 'Titans', color: '#20364f', rating: 67, style: 'bigs' },
  ];
  const DIFFICULTY = {
    rookie: { label: 'Rookie', opp: -6, budget: 3000, desc: 'Forgiving. Good for learning.' },
    varsity: { label: 'Varsity', opp: 0, budget: 2500, desc: 'The intended challenge.' },
    legend: { label: 'Legend', opp: 5, budget: 1800, desc: 'Tough opponents, tight budget.' },
  };
  // Team colors are the six real uniforms in the Pixel Baller sprite pack (jersey + trim).
  const TEAM_COLORS = [
    { name: 'Orange & Purple', hex: '#f0802a', uniform: 'orange_purple' },
    { name: 'Blue & Gold', hex: '#2f63d6', uniform: 'blue_gold' },
    { name: 'Red & Black', hex: '#d0303c', uniform: 'red_black' },
    { name: 'Green & White', hex: '#2f9a55', uniform: 'green_white' },
    { name: 'White & Navy', hex: '#e9e9f2', uniform: 'white_navy' },
    { name: 'Black & Red', hex: '#2b2b33', uniform: 'black_red' },
  ];
  const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  // Closest uniform to a color, skipping one (so the opponent never wears your uniform).
  function uniformFor(hex, skip) {
    const c = hexRgb(hex);
    return TEAM_COLORS.filter(u => u.uniform !== skip)
      .map(u => { const d = hexRgb(u.hex); return [Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]), u]; })
      .sort((a, b) => a[0] - b[0])[0][1];
  }

  const PRACTICE = {
    shoot: { name: 'Shooting', desc: 'Raises shooting.' },
    def: { name: 'Defense', desc: 'Raises defense.' },
    cond: { name: 'Conditioning', desc: 'Raises athleticism, costs energy.' },
    film: { name: 'Film Study', desc: 'Raises basketball IQ (fewer turnovers).' },
    bond: { name: 'Team Bonding', desc: 'Raises team morale.' },
    study: { name: 'Study Hall', desc: 'Raises grades. GPA under 2.0 = ineligible.' },
    rest: { name: 'Recovery', desc: 'Restores energy, lowers injury risk.' },
  };
  const PRACTICE_BLOCKS = 12;

  const FACILITIES = {
    gym: { name: 'Weight Room', desc: '+12% practice growth per level.', cost: [1200, 2200, 3400] },
    trainer: { name: 'Athletic Trainer', desc: 'Faster recovery, fewer injuries.', cost: [900, 1700, 2600] },
    film: { name: 'Film Room', desc: 'Scouting reports cost less; +IQ growth.', cost: [800, 1500, 2400] },
    bus: { name: 'Team Bus', desc: 'Away games no longer drain energy.', cost: [1500] },
  };

  Object.assign(FC, {
    makeRng, clamp, mean, weighted, shuffle, NAMES, TRAITS, POS, YEARS, ovr, eligible, makePlayer,
    STYLES, DEFENSES, LEAGUE, PLAYOFF, DIFFICULTY, TEAM_COLORS, uniformFor, PRACTICE, PRACTICE_BLOCKS, FACILITIES,
  });
})(globalThis.FC);
