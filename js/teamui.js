/* Hub screens for team management: Roster (with player card), Free Agents, Playbook, Team customization. */
(function (FC) {
  'use strict';
  const UI = FC.UI, A = UI.actions, S = FC.Season, T = FC.Team, { esc, delta } = UI;
  const r0 = Math.round;
  const stars = v => { const n = v < 40 ? 1 : v < 48 ? 2 : v < 56 ? 3 : v < 64 ? 4 : 5; return `<span class="stars" aria-label="${n} of 5 stars">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`; };
  UI.stars = stars;
  const say = msg => { UI.teamMsg = msg; };
  const note = () => UI.teamMsg ? `<p class="note" role="status">${esc(UI.teamMsg)}</p>` : '';
  const after = fn => (...a) => { UI.teamMsg = null; const err = fn(...a); if (err) say(err); else FC.Audio.play('click'); A.hub(); UI.teamMsg = null; };

  // ----- Roster: list + player card -----
  function roster(s) {
    const list = s.roster.slice().sort((a, b) => (s.starters.includes(b.id) - s.starters.includes(a.id)) || FC.ovr(b) - FC.ovr(a));
    const sel = S.byId(s, UI.rosterSel) || list[0];
    return `${note()}<div class="roster-split">
      <section class="block"><h2>Roster <small class="muted">${s.roster.length}/${S.ROSTER_MAX}</small></h2>
        <ul class="rlist">${list.map(p => `<li><button class="rrow ${p === sel ? 'sel' : ''}" data-act="rsel" data-arg="${p.id}" aria-pressed="${p === sel}">
          ${UI.avatar(p, s.color, 36)}<span class="rname"><b>${esc(p.name)}</b><small>${p.pos} · ${FC.YEARS[p.year]} · #${p.num}</small></span>
          ${s.starters.includes(p.id) ? '<span class="tag ok">Starter</span>' : ''}${!FC.eligible(p) ? '<span class="tag bad">Out</span>' : ''}
          <span class="ovr">${stars(FC.ovr(p))}<b>${FC.ovr(p)}</b></span></button></li>`).join('')}</ul></section>
      ${sel ? card(s, sel) : ''}</div>`;
  }
  function card(s, p) {
    const bar = (k, v) => `<div class="attr"><span>${k}</span><span class="abar"><i style="width:${v}%"></i></span><b>${r0(v)}</b></div>`;
    const starter = s.starters.includes(p.id);
    return `<section class="board pcard-detail" aria-label="Player card">
      <div class="pc-head">${UI.avatar(p, s.color, 104)}<div><h2>${esc(p.name)}</h2><p class="meta">${FC.POS[p.pos]} · ${FC.YEARS[p.year]} · #${p.num}</p><p>${stars(FC.ovr(p))} OVR <b>${FC.ovr(p)}</b> · POT ${p.potential} ${FC.ovr(p) !== p.startOvr ? delta(FC.ovr(p) - p.startOvr) : ''}</p>
        ${p.trait ? `<p class="small"><span class="trait">${FC.TRAITS[p.trait].name}</span> ${esc(FC.TRAITS[p.trait].desc)}</p>` : ''}</div></div>
      <div class="attrs">${bar('Shooting', p.shoot)}${bar('Defense', p.def)}${bar('Athleticism', p.ath)}${bar('Basketball IQ', p.iq)}${bar('Energy', p.energy)}</div>
      <dl class="pstats"><div><dt>Games</dt><dd>${p.games}</dd></div><div><dt>Starts</dt><dd>${p.starts}</dd></div><div><dt>Points</dt><dd>${p.pts}</dd></div>
        <div><dt>PPG</dt><dd>${p.games ? (p.pts / p.games).toFixed(1) : '0.0'}</dd></div><div><dt>GPA</dt><dd class="${p.gpa < 2.3 ? 'down' : ''}">${p.gpa.toFixed(2)}</dd></div></dl>
      <div class="row">
        <button class="${starter ? '' : 'primary'}" data-act="rstart" data-arg="${p.id}">${starter ? 'Move to bench' : 'Make a starter'}</button>
        <label class="numfield">Jersey <input id="num-in" type="number" min="0" max="99" value="${p.num}" aria-label="Jersey number"></label>
        <button data-act="rnum" data-arg="${p.id}">Set number</button>
        <button data-act="rrelease" data-arg="${p.id}" class="${UI.confirmRelease === p.id ? 'danger' : ''}">${UI.confirmRelease === p.id ? 'Click again to release' : 'Release'}</button>
      </div></section>`;
  }
  A.rsel = id => { UI.rosterSel = id; UI.confirmRelease = null; A.hub(); const b = document.querySelector(`[data-act="rsel"][data-arg="${id}"]`); if (b) b.focus(); };
  A.rstart = after(id => T.toggleStarter(UI.s, id));
  A.rnum = after(id => T.setNumber(UI.s, id, document.getElementById('num-in').value));
  A.rrelease = id => {
    if (UI.confirmRelease !== id) { UI.confirmRelease = id; A.hub(); return; }
    UI.confirmRelease = null; const name = (S.byId(UI.s, id) || {}).name;
    const err = T.release(UI.s, id); say(err || `${name} was released.`); A.hub(); UI.teamMsg = null;
  };

  // ----- Free agents -----
  function freeAgents(s) {
    const full = s.roster.length >= S.ROSTER_MAX;
    return `<div class="sect-head"><h2>Free agents</h2>
      <p class="meta">You have <b>${s.rp} RP</b>. Roster ${s.roster.length}/${S.ROSTER_MAX}. You earn RP after every game, more for wins, and this list changes every week.</p></div>
      ${note()}<table class="list fa-table"><thead><tr><th>Player</th><th>Rating</th><th class="num">OVR</th><th class="num">POT</th>
        <th class="num">SHT</th><th class="num">DEF</th><th class="num">ATH</th><th class="num">IQ</th><th class="num">Cost</th><th></th></tr></thead><tbody>
      ${(s.freeAgents || []).map(p => {
        const cost = T.faCost(p);
        return `<tr><td class="who">${UI.avatar(p, '#e9e9f2', 40)}<span><b>${esc(p.name)}</b><small>${FC.POS[p.pos]} \u00b7 ${FC.YEARS[p.year]} \u00b7 ${esc(p.why || '')}${p.trait ? ` \u00b7 <span title="${esc(FC.TRAITS[p.trait].desc)}">${FC.TRAITS[p.trait].name}</span>` : ''}</small></span></td>
          <td>${stars(FC.ovr(p))}</td><td class="num"><b>${FC.ovr(p)}</b></td><td class="num">${p.potential}</td>
          <td class="num">${r0(p.shoot)}</td><td class="num">${r0(p.def)}</td><td class="num">${r0(p.ath)}</td><td class="num">${r0(p.iq)}</td>
          <td class="num">${cost} RP</td><td class="act"><button class="small" data-act="fasign" data-arg="${p.id}" ${s.rp < cost || full ? 'disabled' : ''}>Sign</button></td></tr>`;
      }).join('') || '<tr><td colspan="10" class="muted">Nobody available right now. Check back after the next game.</td></tr>'}</tbody></table>
      ${full ? '<p class="meta">Your roster is full. Release someone on the Roster tab to make room.</p>' : ''}`;
  }
  A.fasign = id => { const p = (UI.s.freeAgents || []).find(x => x.id === id); const err = T.signFA(UI.s, id); say(err || `${p.name} signed! Find them on the Roster tab.`); if (!err) FC.Audio.play('good'); A.hub(); UI.teamMsg = null; };

  // ----- Playbook -----
  function playbook(s) {
    const P = FC.Sim.PLAYS, sel = s.plays.selected;
    const row = k => {
      const p = P[k], unlocked = s.plays.unlocked.includes(k), on = sel.includes(k), cost = T.UNLOCK[k];
      return `<tr class="${on ? 'on' : ''}"><td><b>${p.name}</b></td><td class="muted">${esc(p.tip)}</td>
        <td>${on ? '<span class="tag ok">In game plan</span>' : unlocked ? '<span class="muted small">In playbook</span>' : `<span class="muted small">Locked</span>`}</td>
        <td class="act">${!unlocked ? `<button class="small" data-act="pbunlock" data-arg="${k}" ${s.rp < cost ? 'disabled' : ''}>Unlock \u00b7 ${cost} RP</button>`
          : `<button class="small" data-act="pbtoggle" data-arg="${k}" aria-pressed="${on}">${on ? 'Remove' : 'Add to plan'}</button>`}</td></tr>`;
    };
    const table = (title, side) => `<table class="list"><thead><tr><th>${title}</th><th>What it does</th><th>Status</th><th></th></tr></thead><tbody>
      ${Object.keys(P).filter(k => P[k].side === side).map(row).join('')}</tbody></table>`;
    return `<div class="sect-head"><h2>Playbook</h2>
      <p class="meta">Game plan ${sel.length} of ${T.MAX_SELECTED} plays. You call each one once per quarter during games. You have <b>${s.rp} RP</b> for unlocks.</p></div>
      ${note()}${table('Offense', 'off')}${table('Defense', 'def')}`;
  }
  A.pbunlock = after(k => T.unlock(UI.s, k));
  A.pbtoggle = after(k => T.toggleSelected(UI.s, k));

  // ----- Team customization with a live court preview -----
  function team(s) {
    return `<div class="grid2"><section class="board span-5"><h2>Team identity</h2>
        <label class="field"><span class="label">School</span><input id="c-school" maxlength="20" value="${esc(s.school)}"></label>
        <label class="field"><span class="label">Mascot</span><input id="c-mascot" maxlength="16" value="${esc(s.mascot)}"></label>
        <div class="field"><span class="label" id="lbl-uni">Uniform</span><div class="uniforms" role="group" aria-labelledby="lbl-uni">
          ${FC.TEAM_COLORS.map(u => `<button data-act="cust" data-arg="uniform:${u.uniform}" aria-pressed="${s.uniform === u.uniform}" title="${u.name}">
            ${UI.avatar({ num: '', look: { skin: 2 } }, u.hex, 56)}<small>${u.name}</small></button>`).join('')}</div></div>
        ${UI.seg('floor', Object.entries(T.FLOORS), s.custom.floor, 'Court floor')}
        ${UI.seg('paint', Object.entries(T.PAINTS), s.custom.paint, 'Paint and center circle')}
      </section>
      <section class="block span-7"><h2>Home court</h2><canvas id="court-preview" class="preview-canvas" width="960" height="600" aria-label="Preview of your home court"></canvas>
        <p class="small muted">Changes save right away and show up on game day.</p></section></div>`;
  }
  function drawPreview(s) {
    const cv = document.getElementById('court-preview'); if (!cv) return;
    const c = cv.getContext('2d'), C = FC.Court;
    C.setZoom(0.68); C.preload(s.uniform);
    const paint = T.paintHex(s);
    const go = () => {
      C.drawSky(c, 0, true, false);
      C.drawCourt(c, { team: paint, opp: '#3a2d52', initial: s.school[0].toUpperCase(), school: s.school, mascot: s.mascot, floor: s.custom.floor });
      C.sign(c, s.school + ' ' + s.mascot, 0, true); C.hoop(c, 'left'); C.hoop(c, 'right');
      [[34, 20, 'dribble'], [50, 30, 'idle'], [46, 16, 'run']].forEach(([x, y, anim], i) => C.player(c, x, y, { uniform: s.uniform, skin: ['light', 'medium', 'dark'][i], mine: true, anim, time: 0, num: '' }));
    };
    go(); setTimeout(go, 250); // redraw once sprites finish loading
  }
  A.cust = arg => { const [k, v] = arg.split(':'); T.customize(UI.s, k, v); A.hub(); };

  UI.teamTabs = { roster, freeagents: freeAgents, playbook, team };
  UI.afterTeamTab = s => {
    if (UI.tab !== 'team') return;
    drawPreview(s);
    ['school', 'mascot'].forEach(k => {
      const el = document.getElementById('c-' + k);
      el.addEventListener('change', () => { T.customize(s, k, el.value); A.hub(); });
    });
    UI.segHandler = (k, v) => { if (k !== 'floor' && k !== 'paint') return false; T.customize(s, k, v); A.hub(); document.querySelector(`[data-arg="${k}:${v}"]`).focus(); return true; };
  };
})(globalThis.FC);
