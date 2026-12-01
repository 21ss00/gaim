/* Team management: Recruiting Points, the free-agent list, the playbook, and team customization.
   Pure logic, no DOM. */
(function (FC) {
  'use strict';
  const { clamp, ovr } = FC;
  const START_PLAYS = ['iso', 'motion', 'three', 'trap', 'pack'];
  const MAX_SELECTED = 5;
  const UNLOCK = { pnr: 4, post: 3, backdoor: 3, corner: 3, deny: 3, press: 4 }; // RP to unlock
  const FLOORS = { classic: 'Classic Maple', dark: 'Dark Walnut', neon: 'Midnight Neon' };
  const PAINTS = { team: 'Team uniform', pink: 'Hot Pink', cyan: 'Electric Cyan', gold: 'Sunset Gold', purple: 'Ultra Violet' };
  const PAINT_HEX = { pink: '#ff2ea6', cyan: '#2de2ff', gold: '#ffb330', purple: '#8a3cff' };

  // Fill in anything an older save is missing.
  function ensure(s) {
    if (s.rp == null) s.rp = 5;
    if (!s.plays) s.plays = { unlocked: START_PLAYS.slice(), selected: START_PLAYS.slice() };
    if (!s.custom) s.custom = { floor: 'classic', paint: 'team' };
    if (!s.freeAgents) FC.Season.withRng(s, r => refresh(s, r));
    return s;
  }

  const faCost = p => clamp(Math.round((ovr(p) - 38) / 5 + (p.potential - 60) / 10), 1, 9);
  function refresh(s, r) {
    const keep = (s.freeAgents || []).filter(() => r.chance(0.35)).slice(0, 2);
    const fresh = Array.from({ length: 6 - keep.length }, () => {
      const p = FC.makePlayer(r, { year: r.int(9, 12), gender: s.gender, quality: r.int(-6, 13) });
      p.scouted = true; p.why = r.pick(['Transferred in', 'Moved to town', 'Left a rival', 'Came back from injury', 'Grew 4 inches', 'Quit the swim team']);
      return p;
    });
    s.freeAgents = keep.concat(fresh);
  }
  function signFA(s, id) {
    const i = (s.freeAgents || []).findIndex(p => p.id === id); if (i < 0) return 'Gone';
    const p = s.freeAgents[i], cost = faCost(p);
    if (s.roster.length >= FC.Season.ROSTER_MAX) return `Roster is full (${FC.Season.ROSTER_MAX}). Release someone first.`;
    if (s.rp < cost) return `You need ${cost} RP.`;
    s.rp -= cost; s.freeAgents.splice(i, 1);
    p.startOvr = ovr(p); FC.Season.assignNumbers(s, [p]); s.roster.push(p);
    FC.Season.news(s, `Signed ${p.name} (${FC.POS[p.pos]}, OVR ${ovr(p)}) for ${cost} RP.`);
    return null;
  }
  function release(s, id) { return FC.Season.cutPlayer(s, id) ? null : `You need at least ${FC.Season.ROSTER_MIN} players.`; }

  function setNumber(s, id, num) {
    const n = Math.round(Number(num));
    if (!(n >= 0 && n <= 99)) return 'Pick a number from 0 to 99.';
    const p = FC.Season.byId(s, id); if (!p) return 'No player';
    if (s.roster.some(x => x !== p && x.num === n)) return `#${n} is taken.`;
    p.num = n; return null;
  }
  function toggleStarter(s, id) {
    const st = s.starters || (s.starters = []);
    if (st.includes(id)) { s.starters = st.filter(x => x !== id); return null; }
    const p = FC.Season.byId(s, id); if (!p || !FC.eligible(p)) return 'That player can’t play right now.';
    if (st.length >= 5) st.shift();
    st.push(id); return null;
  }

  function unlock(s, k) {
    const cost = UNLOCK[k];
    if (!cost || s.plays.unlocked.includes(k)) return 'Already in your playbook.';
    if (s.rp < cost) return `You need ${cost} RP.`;
    s.rp -= cost; s.plays.unlocked.push(k);
    if (s.plays.selected.length < MAX_SELECTED) s.plays.selected.push(k);
    FC.Season.news(s, `New play installed: ${FC.Sim.PLAYS[k].name}.`);
    return null;
  }
  function toggleSelected(s, k) {
    const sel = s.plays.selected;
    if (sel.includes(k)) { if (sel.length <= 1) return 'Keep at least one play.'; s.plays.selected = sel.filter(x => x !== k); return null; }
    if (!s.plays.unlocked.includes(k)) return 'Unlock it first.';
    if (sel.length >= MAX_SELECTED) return `Game plan is full (${MAX_SELECTED}). Remove one first.`;
    sel.push(k); return null;
  }

  // After every game: earn RP and the free-agent list turns over.
  function weekly(s, win, playoff) {
    const earned = 1 + (win ? 2 : 0) + (playoff && win ? 1 : 0);
    s.rp += earned;
    FC.Season.withRng(s, r => refresh(s, r));
    return earned;
  }

  function customize(s, k, v) {
    if (k === 'school' || k === 'mascot') { const t = String(v).trim().slice(0, k === 'school' ? 20 : 16); if (t) s[k] = t; return; }
    if (k === 'uniform') { const u = FC.TEAM_COLORS.find(x => x.uniform === v); if (u) { s.uniform = u.uniform; s.color = u.hex; } return; }
    if (k === 'floor' && FLOORS[v]) s.custom.floor = v;
    if (k === 'paint' && PAINTS[v]) s.custom.paint = v;
  }
  const paintHex = s => PAINT_HEX[(s.custom || {}).paint] || s.color;

  FC.Team = { START_PLAYS, MAX_SELECTED, UNLOCK, FLOORS, PAINTS, ensure, faCost, refresh, signFA, release, setNumber, toggleStarter,
    unlock, toggleSelected, weekly, customize, paintHex };
})(globalThis.FC);
