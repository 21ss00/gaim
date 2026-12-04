/* Week flow: challenge card -> practice report -> pregame (scouting, lineup, tactics) -> postgame. */
(function (FC) {
  'use strict';
  const UI = FC.UI, A = UI.actions, S = FC.Season, { esc, money, delta } = UI;

  A.startweek = () => {
    const s = UI.s;
    const left = FC.PRACTICE_BLOCKS - Object.values(s.plan.blocks).reduce((a, b) => a + b, 0);
    if (left > 0 && !UI.confirmUnused) {
      UI.confirmUnused = true; UI.tab = 'practice'; A.hub();
      UI.say(`You still have ${left} practice blocks. Press Start Week again to go anyway.`);
      document.querySelector('.sticky-cta span').innerHTML = `<b class="warn-text">${left} practice block${left > 1 ? 's' : ''} unused.</b> Press Start Week again to skip them.`;
      return;
    }
    UI.confirmUnused = false;
    const ev = S.withRng(s, r => FC.Events.draw(s, r));
    ev ? showEvent(ev) : A.practiceReport();
  };

  function showEvent(ev) {
    const s = UI.s, e = ev.e;
    FC.Audio.play('whistle');
    UI.render(`${UI.topbar(s)}<div class="page narrow">
      <article class="board event" aria-labelledby="ev-t">
        <h1 id="ev-t">${e.title}</h1><p class="meta">Off the court · ${s.phase === 'playoffs' ? 'Playoffs' : 'Week ' + s.week}</p><p class="lead">${esc(e.text(s, ev.ctx))}</p>
        <div class="menu choices">${e.choices.map((c, i) => `<button data-act="choose" data-arg="${i}" ${i === 0 ? 'autofocus' : ''}>${UI.cursor()}
          <b>${c.label}</b><small>${c.hint}</small></button>`).join('')}</div>
      </article></div>`, 'event');
    UI.pendingEvent = ev;
  }
  A.choose = i => {
    const s = UI.s, ev = UI.pendingEvent, before = s.morale;
    const msg = S.withRng(s, r => ev.e.choices[+i].run(s, ev.ctx, r));
    s.hype = FC.clamp(s.hype, 0, 100); UI.pendingEvent = null;
    S.news(s, `${ev.e.title}: ${msg}`); UI.save();
    UI.say(msg);
    UI.render(`${UI.topbar(s)}<div class="page narrow"><article class="board event">
      <h1>${esc(ev.e.choices[+i].label)}</h1><p class="meta">${ev.e.title}</p><p class="lead">${esc(msg)}</p>
      ${s.morale !== before ? `<p>Team morale ${delta(Math.round(s.morale - before))}</p>` : ''}
      <button class="primary big" data-act="practiceReport" autofocus>Run practice</button></article></div>`, 'event');
  };

  A.practiceReport = () => {
    const s = UI.s, rep = S.practice(s);
    s.stage = 'pregame'; // a reload now resumes at game day instead of re-running practice
    UI.save();
    const rows = rep.rows.slice().sort((a, b) => (FC.ovr(b.p) - b.before.ovr) - (FC.ovr(a.p) - a.before.ovr));
    UI.render(`${UI.topbar(s)}<div class="page narrow">
      <h1>Practice report</h1>
      <p class="lead">${s.flags.noPractice ? 'No practice this week. Everyone rested.' : `${s.plan.intensity[0].toUpperCase() + s.plan.intensity.slice(1)} intensity week.`} Team morale ${delta(rep.morale)}.</p>
      <div class="table-wrap"><table class="roster"><thead><tr><th>Player</th><th>OVR</th><th>Change</th><th>Energy</th><th>GPA</th><th>Note</th></tr></thead><tbody>
      ${rows.map(({ p, before, note }) => `<tr><td class="who">${UI.avatar(p, s.color, 28)}<span>${esc(p.name)}</span></td><td>${FC.ovr(p)}</td>
        <td>${delta(FC.ovr(p) - before.ovr)}</td><td>${Math.round(p.energy)} <small>${delta(Math.round(p.energy - before.energy))}</small></td>
        <td class="${p.gpa < 2 ? 'down' : ''}">${p.gpa.toFixed(2)} <small>${delta(Math.round((p.gpa - before.gpa) * 100) / 100)}</small></td><td>${note ? esc(note) : ''}</td></tr>`).join('')}
      </tbody></table></div>
      <button class="primary big" data-act="pregame" autofocus>Game day</button></div>`, 'report');
  };

  // ----- Pregame -----
  const TACTICS = {
    tempo: [['slow', 'Slow', 'Fewer possessions. Protects the ball, saves energy.'], ['balanced', 'Balanced'], ['fast', 'Fast', 'More possessions. Tires both teams. Favors the deeper, fitter team.']],
    defense: [['man', 'Man-to-man', 'Contests shooters.'], ['zone', 'Zone', 'Clogs the paint, gives up threes.'], ['press', 'Press', 'Forces turnovers, very tiring, gives up easy layups.']],
    focus: [['inside', 'Inside', 'Feed forwards and centers. More offensive rebounds.'], ['balanced', 'Balanced'], ['outside', 'Outside', 'Guards shoot more threes.']],
    depth: [['tight', 'Tight (7)', 'Best players play more, but tire.'], ['normal', 'Normal (9)'], ['deep', 'Deep (11)', 'Everyone plays, stays fresh, bench gets minutes.']],
  };
  UI.TACTICS = TACTICS;
  UI.tacticsHtml = t => `${UI.seg('tempo', TACTICS.tempo, t.tempo, 'Tempo')}${UI.seg('defense', TACTICS.defense, t.defense, 'Defense')}
    ${UI.seg('focus', TACTICS.focus, t.focus, 'Offense')}${UI.seg('depth', TACTICS.depth, t.depth, 'Rotation')}`;

  // keep === 'keep' re-renders without auto-filling, so a half-picked lineup stays as the coach left it.
  A.pregame = keep => {
    const s = UI.s, o = S.opponent(s), sc = s.scouted[o.key], st = FC.STYLES[o.style];
    const starters = keep === 'keep' ? s.starters.filter(id => { const p = S.byId(s, id); return p && FC.eligible(p); }) : S.validStarters(s);
    s.starters = starters;
    const avail = s.roster.filter(FC.eligible).sort((a, b) => FC.ovr(b) - FC.ovr(a));
    const out = s.roster.filter(p => !FC.eligible(p));
    UI.save();
    UI.render(`${UI.topbar(s)}<div class="page">
      <h1>Game day: ${o.home ? 'vs' : '@'} ${esc(o.name)} ${esc(o.mascot)}</h1>
      <div class="grid2">
        <section class="board next span-7" style="--opp:${o.color}"><h2>Scouting report</h2>
          ${sc ? `<p>Style: <b>${st.label}</b> · Strength <b>${o.rating}</b> (your starters: ${Math.round(FC.mean(starters.map(id => FC.ovr(S.byId(s, id)))))})</p>
            <p class="tip">${esc(st.tip)}</p>
            <p>They defend with a <b>${FC.DEFENSES[st.def].toLowerCase()}</b>. Inside scoring beats man-to-man, outside shooting beats a zone, a slow tempo beats a press.</p>
            <p class="small muted">Their coach adjusts at quarter breaks if your plan is working. Watch the Scouting read during the game and adjust back.</p>`
            : `<p>You don’t know how they play. A report reveals their style, strength and how to beat them.</p>
            <button data-act="scoutopp" ${s.budget < S.reportCost(s) ? 'disabled' : ''}> Buy report · ${money(S.reportCost(s))}</button>`}
          ${s.flags.oppBoost ? '<p class="warn-text small">They’re extra motivated after the trash talk.</p>' : ''}
          ${s.flags.promise ? `<p class="warn-text small">Promise: ${esc((S.byId(s, s.flags.promise) || {}).name || '')} must get real minutes. Try Deep rotation or start them.</p>` : ''}
        </section>
        <section class="block span-5"><h2>Tactics</h2><div id="tactics">${UI.tacticsHtml(s.tactic)}</div><p class="small muted">You can change these during the game too.</p></section>
      </div>
      <section class="block"><h2>Starting five <small class="muted">(${starters.length}/5 picked)</small></h2>
        <p class="small muted">Click a player to swap them in or out. <button class="link" data-act="autolineup">Auto-pick best five</button></p>
        <div class="lineup">${avail.map(p => `<button class="pcard" data-act="toggle" data-arg="${p.id}" aria-pressed="${starters.includes(p.id)}">
          ${UI.avatar(p, s.color, 40)}<span><b>${esc(p.name)}</b><small>${p.pos} · OVR ${FC.ovr(p)} · Energy ${Math.round(p.energy)}</small></span></button>`).join('')}</div>
        ${out.length ? `<p class="small muted">Unavailable: ${out.map(p => `${esc(p.name)} (${p.injury > 0 ? 'injured' : p.gpa < 2 ? 'grades' : 'suspended'})`).join(', ')}</p>` : ''}
      </section>
      <div class="sticky-cta"><button data-act="hub">Back to the hub</button><button class="primary big" data-act="tipoff" autofocus ${starters.length < Math.min(5, avail.length) ? 'disabled' : ''}>Tip off</button></div>
    </div>`, 'pregame');
    UI.segHandler = (k, v) => { if (!(k in s.tactic)) return false; s.tactic[k] = v; A.pregame('keep'); document.querySelector(`[data-arg="${k}:${v}"]`).focus(); return true; };
  };
  A.scoutopp = () => { if (S.buyScouting(UI.s)) FC.Audio.play('good'); A.pregame('keep'); };
  A.autolineup = () => { UI.s.starters = S.bestFive(UI.s).map(p => p.id); A.pregame(); };
  A.toggle = id => {
    const s = UI.s;
    if (s.starters.includes(id)) s.starters = s.starters.filter(x => x !== id);
    else if (s.starters.length < 5) s.starters.push(id);
    else { s.starters.pop(); s.starters.push(id); }
    A.pregame('keep');
    const b = document.querySelector(`[data-act="toggle"][data-arg="${id}"]`); if (b) b.focus();
  };

  // ----- Postgame -----
  UI.postgame = (res, opp, g) => {
    const s = UI.s, out = S.applyResult(s, res, opp);
    UI.save();
    FC.Audio.play(res.win ? 'cheer' : 'groan');
    UI.say(`${res.win ? 'Win' : 'Loss'}, ${res.us} to ${res.them}.`);
    const poss = Math.max(1, res.box.reduce((a, b) => a + b.poss, 0) / 5); // possessions the team played
    const box = res.box.filter(b => b.poss > 0).sort((a, b) => b.pts - a.pts);
    UI.render(`${UI.topbar(s)}<div class="page narrow">
      <h1 class="final ${res.win ? 'up' : 'down'}">${res.win ? 'Win' : 'Loss'} ${res.us}–${res.them}</h1>
      <p class="meta">Final${res.quarters.length > 4 ? ' in overtime' : ''} · ${opp.home ? 'vs' : 'at'} ${esc(opp.name)} ${esc(opp.mascot)} · ${opp.round || ''}</p>
      <table class="mini quarters"><thead><tr><th></th>${res.quarters.map((q, i) => `<th>${i < 4 ? 'Q' + (i + 1) : 'OT'}</th>`).join('')}<th>T</th></tr></thead><tbody>
        <tr><th>${esc(s.school)}</th>${res.quarters.map(q => `<td>${q[0]}</td>`).join('')}<td><b>${res.us}</b></td></tr>
        <tr><th>${esc(opp.name)}</th>${res.quarters.map(q => `<td>${q[1]}</td>`).join('')}<td><b>${res.them}</b></td></tr></tbody></table>
      <div class="grid2"><section class="block"><h2>Box score</h2><table class="mini"><thead><tr><th>Player</th><th>Min</th><th>Pts</th></tr></thead><tbody>
        ${box.map(b => { const p = S.byId(s, b.id); return p ? `<tr><th>${esc(p.name)}${b.started ? ' <small>(S)</small>' : ''}</th><td>${Math.round(32 * b.poss / poss)}</td><td>${b.pts}</td></tr>` : ''; }).join('')}</tbody></table></section>
      <section class="block"><h2>After the game</h2><p>Team morale ${delta(out.morale)}</p><ul>${out.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
        ${g && g.timeoutsUsed === 0 && !res.win ? '<p class="tip small">Tip: timeouts stop the other team’s runs. You didn’t use any.</p>' : ''}</section></div>
      <button class="primary big" data-act="${s.ending ? 'ending' : 'hub'}" autofocus>${s.ending ? 'See how it ended' : 'Back to the hub'}</button></div>`, 'postgame');
    UI.tab = 'overview';
  };
})(globalThis.FC);
