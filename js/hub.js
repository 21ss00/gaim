/* Tryouts and the weekly hub: overview, roster, practice planner, facilities, schedule, rules. */
(function (FC) {
  'use strict';
  const UI = FC.UI, A = UI.actions, S = FC.Season, { esc, money, signed, delta } = UI;

  UI.topbar = s => {
    const label = s.phase === 'tryouts' ? 'Tryouts' : s.phase === 'playoffs' ? FC.PLAYOFF[s.round].round : `Week ${s.week} of ${S.REG_WEEKS}`;
    const mood = s.morale >= 75 ? 'Fired up' : s.morale >= 55 ? 'Good' : s.morale >= 35 ? 'Shaky' : 'Low';
    return `<header class="topbar" style="--team:${s.color}">
      <div class="crest">${UI.ball()}<div><b>${esc(s.school)} ${esc(s.mascot)}</b><small>${label}</small></div></div>
      <dl class="stats">
        <div><dt>${UI.icon('trophy')}Record</dt><dd>${s.wins}-${s.losses}${s.playoffWins ? ` <small>(${s.playoffWins}-0 PO)</small>` : ''}</dd></div>
        <div><dt>${UI.icon('dollar')}Budget</dt><dd class="${s.budget < 0 ? 'down' : ''}">${money(s.budget)}</dd></div>
        <div><dt>${UI.icon('heart')}Morale</dt><dd><span class="meter" role="meter" aria-valuenow="${Math.round(s.morale)}" aria-valuemin="0" aria-valuemax="100" aria-label="Team morale"><i style="width:${s.morale}%"></i></span> ${Math.round(s.morale)} <small>${mood}</small></dd></div>
        <div><dt>${UI.icon('star')}Hype</dt><dd>${Math.round(s.hype)}</dd></div>
        ${s.rp != null ? `<div><dt>${UI.icon('key')}RP</dt><dd>${s.rp}</dd></div>` : ''}
      </dl>
      <button class="icon" data-act="settings" aria-label="Settings" title="Settings">⚙</button>
    </header>`;
  };

  const status = p => p.injury > 0 ? `<span class="tag bad">Injured (${p.injury})</span>` : p.gpa < 2 ? '<span class="tag bad">Ineligible</span>'
    : p.suspended > 0 ? '<span class="tag bad">Suspended</span>' : p.energy < 45 ? '<span class="tag warn">Tired</span>' : '<span class="tag ok">Ready</span>';
  const trait = p => p.trait ? `<span class="trait" title="${esc(FC.TRAITS[p.trait].desc)}">${FC.TRAITS[p.trait].name}</span>` : '';
  const bar = (v, label) => `<span class="bar" role="meter" aria-label="${label}" aria-valuenow="${Math.round(v)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${v}%;"></i></span>`;
  const r0 = Math.round;

  UI.rosterTable = (s, opts) => `<div class="table-wrap"><table class="roster"><caption class="sr-only">Roster</caption>
    <thead><tr><th>#</th><th>Player</th><th>Pos</th><th>Yr</th><th class="num" title="Overall">OVR</th><th class="num" title="Potential">POT</th>
    <th class="num" title="Shooting">SHT</th><th class="num" title="Defense">DEF</th><th class="num" title="Athleticism">ATH</th><th class="num" title="Basketball IQ">IQ</th>
    <th>Energy</th><th>GPA</th><th>Status</th>${opts && opts.cut ? '<th></th>' : ''}</tr></thead><tbody>
    ${s.roster.slice().sort((a, b) => FC.ovr(b) - FC.ovr(a)).map(p => `<tr>
      <td>${p.num}</td><td class="who">${UI.avatar(p, s.color, 32)}<span>${esc(p.name)} ${trait(p)}</span></td>
      <td>${p.pos}</td><td>${FC.YEARS[p.year]}</td>
      <td class="num"><b>${FC.ovr(p)}</b> ${FC.ovr(p) !== p.startOvr ? `<small>${delta(FC.ovr(p) - p.startOvr)}</small>` : ''}</td><td class="num">${p.potential}</td>
      <td class="num">${r0(p.shoot)}</td><td class="num">${r0(p.def)}</td><td class="num">${r0(p.ath)}</td><td class="num">${r0(p.iq)}</td>
      <td>${bar(p.energy, 'Energy')} ${r0(p.energy)}</td>
      <td class="${p.gpa < 2.3 ? 'down' : ''}">${p.gpa < 2.3 ? '⚠ ' : ''}${p.gpa.toFixed(2)}</td><td>${status(p)}</td>
      ${opts && opts.cut ? `<td><button class="small" data-act="cut" data-arg="${p.id}" ${s.roster.length <= S.ROSTER_MIN ? 'disabled' : ''}>Cut</button></td>` : ''}
    </tr>`).join('')}</tbody></table></div>
    <p class="muted small">OVR = overall. POT = potential (how good they can get). Hover a trait for what it does.</p>`;

  // ----- Tryouts (recruiting) -----
  A.tryouts = () => {
    const s = UI.s; UI.save();
    UI.render(`${UI.topbar(s)}<div class="page">
      <h1>Tryouts</h1>
      <p class="lead">You have ${s.roster.length} returning players. Sign new players up to ${S.ROSTER_MAX}. A tryout only shows a rough read. Scouting a player (${money(S.scoutCost(s))}) shows their real rating, potential and personality.</p>
      <div class="cols">
        <section><h2>Prospects</h2><table class="list"><thead><tr><th>Player</th><th class="num">Rating</th><th class="num">Potential</th><th></th></tr></thead><tbody>
          ${s.prospects.map(p => `<tr><td class="who">${UI.avatar(p, '#e9e9f2', 40)}<span><b>${esc(p.name)}</b><small>${FC.POS[p.pos]} \u00b7 ${FC.YEARS[p.year]}${p.scouted && p.trait ? ' \u00b7 ' + FC.TRAITS[p.trait].name : ''}</small></span></td>
            <td class="num">${p.scouted ? `<b>${FC.ovr(p)}</b>` : `<span class="muted">about ${p.read}</span>`}</td><td class="num">${p.scouted ? p.potential : '<span class="muted">?</span>'}</td>
            <td class="act">${p.scouted ? '' : `<button class="small" data-act="scoutp" data-arg="${p.id}" ${s.budget < S.scoutCost(s) ? 'disabled' : ''}>Scout ${money(S.scoutCost(s))}</button>`}
            <button class="small" data-act="sign" data-arg="${p.id}" ${s.roster.length >= S.ROSTER_MAX ? 'disabled' : ''}>Sign</button></td></tr>`).join('') || '<tr><td colspan="4" class="muted">No prospects left.</td></tr>'}</tbody></table></section>
        <section><h2>Your roster <small class="muted">${s.roster.length}/${S.ROSTER_MAX}</small></h2>${UI.rosterTable(s, { cut: true })}</section>
      </div>
      <div class="sticky-cta"><span>${s.roster.length < S.ROSTER_MIN ? `Need at least ${S.ROSTER_MIN} players.` : 'Tip: young players with high potential grow the most.'}</span>
        <button class="primary big" data-act="startseason" ${s.roster.length < S.ROSTER_MIN ? 'disabled' : ''}>Start the season</button></div>
    </div>`, 'tryouts');
  };
  A.scoutp = id => { if (S.scoutProspect(UI.s, id)) FC.Audio.play('good'); A.tryouts(); };
  A.sign = id => { if (S.signProspect(UI.s, id)) FC.Audio.play('good'); A.tryouts(); };
  A.cut = id => { S.cutPlayer(UI.s, id); A.tryouts(); };
  A.startseason = () => { if (S.startSeason(UI.s)) { FC.Audio.play('whistle'); UI.tab = 'overview'; A.hub(); } };

  // ----- Hub -----
  const TABS = [['overview', 'Overview', 'home'], ['agenda', 'Agenda', 'scroll'], ['roster', 'Roster', 'team'], ['freeagents', 'Free agents', 'person'], ['playbook', 'Playbook', 'knight'],
    ['practice', 'Practice', 'rocket'], ['team', 'Team', 'shield'], ['facilities', 'Facilities', 'building'], ['schedule', 'Schedule', 'list'], ['help', 'How to play', 'help']];
  UI.tab = 'overview';
  A.tab = t => { UI.tab = t; A.hub(); };
  A.hub = () => {
    const s = UI.s;
    if (s.ending) return A.ending();
    UI.save();
    const body = Object.assign({ overview, agenda, practice, facilities, schedule, help: UI.rulesHtml }, UI.teamTabs)[UI.tab](s);
    UI.render(`${UI.topbar(s)}<div class="page hub">
      <nav class="tabs" role="tablist" aria-label="Team management">${TABS.map(([k, t, ic], i) =>
        `<button role="tab" aria-selected="${k === UI.tab}" data-act="tab" data-arg="${k}" title="Shortcut: ${(i + 1) % 10}" aria-keyshortcuts="${(i + 1) % 10}">${UI.icon(ic)}<span>${t}</span></button>`).join('')}</nav>
      <h1 class="sr-only">${TABS.find(t => t[0] === UI.tab)[1]}</h1>
      <div class="tabpanel" role="tabpanel">${body}</div>
      <div class="sticky-cta"><span>${weekHint(s)}</span><button class="primary big" data-act="startweek" ${UI.tab === 'overview' ? 'autofocus' : ''}>${s.phase === 'playoffs' ? 'Start playoff week' : `Start week ${s.week}`}${UI.icon('right')}</button></div>
    </div>`, 'hub');
    UI.segHandler = (k, v) => { if (k !== 'intensity') return false; s.plan.intensity = v; A.hub(); return true; };
    UI.onKey = e => { if (e.target.matches('input') || !/^[0-9]$/.test(e.key)) return; const n = e.key === '0' ? 10 : Number(e.key); if (n <= TABS.length) A.tab(TABS[n - 1][0]); };
    UI.afterTeamTab(s);
  };

  function weekHint(s) {
    const acts = FC.Activities.left(s);
    if (acts > 0 && UI.tab !== 'agenda') return `${acts} agenda action${acts > 1 ? 's' : ''} left this week. Check the Agenda tab.`;
    const left = FC.PRACTICE_BLOCKS - Object.values(s.plan.blocks).reduce((a, b) => a + b, 0);
    if (left > 0) return `You have ${left} unused practice block${left > 1 ? 's' : ''}.`;
    if (s.budget < 0) return 'Budget is negative. Raise money or cut spending.';
    return 'Practice plan is set. Starting the week runs practice, then game day.';
  }

  function overview(s) {
    const o = S.opponent(s), scouted = s.scouted[o.key], st = FC.STYLES[o.style];
    const used = Object.values(s.plan.blocks).reduce((a, b) => a + b, 0), acts = FC.Activities.left(s);
    const out = s.roster.filter(p => !FC.eligible(p));
    const lineup = S.validStarters(s).length;
    const ours = S.teamOvr(s);
    const check = (ok, label, value, tab) => `<tr><td><span class="dot ${ok ? 'ok' : 'warn'}" aria-hidden="true"></span>${label}</td><td class="num">${value}</td>
      <td>${tab ? `<button class="link" data-act="tab" data-arg="${tab}">${ok ? 'Review' : 'Fix'}</button>` : ''}</td></tr>`;
    const alerts = [];
    s.roster.forEach(p => {
      if (p.gpa < 2) alerts.push(`${esc(p.name)} is ineligible with a ${p.gpa.toFixed(2)} GPA. Add Study Hall blocks.`);
      else if (p.gpa < 2.3) alerts.push(`${esc(p.name)} is close to ineligible (GPA ${p.gpa.toFixed(2)}).`);
      if (p.injury > 0) alerts.push(`${esc(p.name)} is out ${p.injury} more game${p.injury > 1 ? 's' : ''}.`);
    });
    const tired = s.roster.filter(p => p.energy < 45).length;
    if (tired) alerts.push(`${tired} player${tired > 1 ? 's are' : ' is'} running on empty. Recovery blocks or a light week would help.`);
    if (s.morale < 30) alerts.push('Morale is close to the edge. Team bonding and wins bring it back.');
    if (s.budget < 0) alerts.push('The budget is in the red. One more week like this and the AD steps in.');
    return `<div class="ov">
      <section class="matchup">
        <h2>${o.home ? 'vs' : 'at'} ${esc(o.name)} ${esc(o.mascot)}</h2>
        <p class="meta">${o.round || 'Week ' + s.week} \u00b7 ${o.home ? 'Home' : 'Away'}${s.lastGame ? ` \u00b7 Last game ${s.lastGame.win ? 'W' : 'L'} ${s.lastGame.us}\u2013${s.lastGame.them}` : ''}</p>
        <div class="vs">
          <div><span class="vs-label">Your starting five</span><span class="vs-num us">${ours}</span></div>
          <div><span class="vs-label">${esc(o.name)}</span><span class="vs-num them">${scouted ? o.rating : '??'}</span></div>
          <div class="vs-style"><span class="vs-label">How they play</span><b>${scouted ? st.label : 'Not scouted yet'}</b>
            <p>${scouted ? esc(st.tip) : 'A scouting report on game day, or filming them from the Agenda, tells you their style and how to beat it.'}</p></div>
        </div>
        <table class="checklist list"><caption>Ready for game day?</caption><tbody>
          ${check(used >= FC.PRACTICE_BLOCKS, 'Practice plan', `${used} of ${FC.PRACTICE_BLOCKS} blocks`, 'practice')}
          ${check(acts === 0, 'Agenda', `${FC.Activities.PER_WEEK - acts} of ${FC.Activities.PER_WEEK} done`, 'agenda')}
          ${check(lineup === 5, 'Starting five', `${lineup} set`, 'roster')}
          ${check(!out.length, 'Unavailable', out.length ? `${out.length} player${out.length > 1 ? 's' : ''}` : 'Nobody', 'roster')}
          ${check(s.budget >= 0, 'Budget', money(s.budget), 'facilities')}
        </tbody></table>
      </section>
      <section class="side-notes">
        <h3>Needs attention</h3>${alerts.length ? `<ul class="alerts">${alerts.slice(0, 5).map(a => `<li>${a}</li>`).join('')}</ul>` : '<p class="muted">Nothing urgent this week.</p>'}
        <h3>Team news</h3><ul class="news">${s.news.slice(0, 6).map(n => `<li><span>${n.week ? 'Wk ' + n.week : 'Pre'}</span>${esc(n.text)}</li>`).join('')}</ul>
      </section>
      ${roadToState(s)}
    </div>`;
  }

  // The season as one strip: 10 league games, the playoff line at 6 wins, then the 4 playoff rounds.
  function roadToState(s) {
    const need = Math.max(0, S.PLAYOFF_WINS - s.wins), left = s.schedule.filter(g => !g.result).length;
    const status = s.phase === 'playoffs' || s.playoffWins ? 'In the playoffs' : need === 0 ? 'Playoff spot clinched' : need > left ? 'Out of playoff reach' : `${need} more win${need > 1 ? 's' : ''} to make the playoffs, ${left} game${left !== 1 ? 's' : ''} left`;
    const cells = s.schedule.map((g, i) => {
      const o = FC.LEAGUE[g.oppIdx], cur = s.phase === 'season' && s.week === i + 1, r = g.result;
      return `<li class="${r ? (r.win ? 'w' : 'l') : ''} ${cur ? 'cur' : ''}"><span class="wk">${i + 1}</span><b>${esc(o.name)}</b>
        <span>${r ? `${r.win ? 'W' : 'L'} ${r.us}\u2013${r.them}` : cur ? 'This week' : g.home ? 'Home' : 'Away'}</span></li>`;
    }).join('');
    const po = FC.PLAYOFF.map((o, i) => {
      const won = i < s.playoffWins, cur = s.phase === 'playoffs' && s.round === i;
      return `<li class="po ${won ? 'w' : ''} ${cur ? 'cur' : ''}"><span class="wk">${o.round.replace(' Final', '').replace('State ', '')}</span><b>${esc(o.name)}</b><span>${won ? 'Won' : cur ? 'Next' : '\u2014'}</span></li>`;
    }).join('');
    return `<section class="road"><div class="road-head"><h2>Road to State</h2><p class="meta">${s.wins}\u2013${s.losses} \u00b7 ${status}</p></div>
      <ol class="track">${cells}<li class="cutline" aria-hidden="true"><span>Playoffs</span></li>${po}</ol></section>`;
  }

  // ----- Coach's Agenda: pick 3 activities a week -----
  function agenda(s) {
    const AC = FC.Activities, left = AC.left(s), groups = [...new Set(AC.LIST.map(a => a.group))];
    return `<div class="sect-head"><h2>Coach\u2019s agenda</h2>
      <p class="meta">${left ? `${left} of ${AC.PER_WEEK} actions left this week` : 'This week is booked'}. Resets after every game.</p></div>
      ${UI.agendaMsg ? `<p class="note" role="status">${esc(UI.agendaMsg)}</p>` : ''}
      <table class="list"><thead><tr><th>Activity</th><th>What it does</th><th class="num">Cost</th><th></th></tr></thead>
      ${groups.map(g => `<tbody><tr class="grp"><th colspan="4">${g}</th></tr>${AC.LIST.filter(a => a.group === g).map(a => {
        const st = AC.status(s, a), done = (s.agenda || []).includes(a.id);
        return `<tr class="${done ? 'done' : ''}"><td><b>${a.name}</b></td><td class="muted">${a.desc}</td><td class="num">${a.cost ? money(a.cost) : '\u2014'}</td>
          <td class="act">${done ? '<span class="tag ok">Done</span>' : st ? `<span class="muted small">${st}</span>` : `<button class="small" data-act="doact" data-arg="${a.id}">Do it</button>`}</td></tr>`;
      }).join('')}</tbody>`).join('')}</table>`;
  }
  A.doact = id => {
    const msg = FC.Activities.run(UI.s, id);
    if (msg) { FC.Audio.play('good'); UI.agendaMsg = msg; UI.say(msg); }
    A.hub(); UI.agendaMsg = null;
    const b = document.querySelector(`[data-act="doact"]:not([disabled])`); if (b) b.focus();
  };

  // ----- Practice planner with a live forecast -----
  function practice(s) {
    const b = s.plan.blocks, used = Object.values(b).reduce((a, x) => a + x, 0), left = FC.PRACTICE_BLOCKS - used;
    const I = S.INTENSITY[s.plan.intensity], train = b.shoot + b.def + b.cond + b.film;
    const energy = r0(22 + b.rest * 5 + s.facilities.trainer * 4 - I.e * (train / 8) - b.cond * 1.5);
    const gpa = b.study * 0.035 - Math.max(0, train + b.bond - 7) * 0.03;
    const leaders = s.roster.filter(p => p.trait === 'leader').length;
    const morale = r0(b.bond * 1.6 + I.m + leaders - 1 - (b.rest === 0 && s.plan.intensity === 'hard' ? 3 : 0));
    return `<div class="grid2 practice">
      <section class="board span-7"><h2>Weekly practice plan</h2>
        <p class="muted">${FC.PRACTICE_BLOCKS} blocks per week. <b class="${left ? 'warn-text' : ''}">${left} left</b>.</p>
        ${Object.entries(FC.PRACTICE).map(([k, d]) => `<div class="stepper">
          <div><b>${d.name}</b><small>${d.desc}</small></div>
          <button class="small" data-act="block" data-arg="${k}:-1" aria-label="Less ${d.name}" ${b[k] <= 0 ? 'disabled' : ''}>−</button>
          <output aria-label="${d.name} blocks">${b[k]}</output>
          <button class="small" data-act="block" data-arg="${k}:1" aria-label="More ${d.name}" ${left <= 0 ? 'disabled' : ''}>+</button>
          <span class="pips" aria-hidden="true">${'<i></i>'.repeat(b[k])}</span></div>`).join('')}
        ${UI.seg('intensity', [['light', 'Light', 'Slower growth, saves energy, +morale'], ['normal', 'Normal'], ['hard', 'Hard', 'Fast growth, tiring, injury risk, -morale']], s.plan.intensity, 'Intensity')}
      </section>
      <section class="block span-5"><h2>Forecast</h2>
        <dl class="forecast">
          <div><dt>Skill growth</dt><dd>${train >= 8 ? 'Strong' : train >= 5 ? 'Steady' : 'Slow'} · ${I.g > 1 ? 'boosted by Hard intensity' : I.g < 1 ? 'slowed by Light intensity' : 'normal pace'}</dd></div>
          <div><dt>Energy per week</dt><dd>${delta(energy)}</dd></div>
          <div><dt>Grades per week</dt><dd>${delta(Math.round(gpa * 100) / 100)} GPA</dd></div>
          <div><dt>Team morale</dt><dd>${delta(morale)}</dd></div>
          <div><dt>Injury risk</dt><dd>${I.inj > 1 ? 'High' : I.inj < 1 ? 'Low' : 'Normal'}${b.rest >= 2 ? ' (reduced by Recovery)' : ''}</dd></div>
        </dl>
        <p class="tip small">Balance now vs. later: hard weeks build players for the playoffs but tired, failing players can’t help you this Friday.</p>
        <div class="row"><button class="small" data-act="preset" data-arg="balanced">Balanced preset</button><button class="small" data-act="preset" data-arg="recover">Recovery week</button><button class="small" data-act="preset" data-arg="grind">Skill grind</button></div>
      </section></div>`;
  }
  A.block = arg => {
    const [k, d] = arg.split(':'), b = UI.s.plan.blocks, used = Object.values(b).reduce((a, x) => a + x, 0);
    if (+d > 0 && used >= FC.PRACTICE_BLOCKS) return;
    b[k] = Math.max(0, b[k] + +d); A.hub();
    const btn = document.querySelector(`[data-arg="${arg}"]`) || document.querySelector(`[data-arg^="${k}:"]`);
    if (btn) btn.focus();
  };
  const PRESETS = {
    balanced: { blocks: { shoot: 2, def: 2, cond: 2, film: 2, bond: 1, study: 2, rest: 1 }, intensity: 'normal' },
    recover: { blocks: { shoot: 1, def: 1, cond: 0, film: 2, bond: 2, study: 3, rest: 3 }, intensity: 'light' },
    grind: { blocks: { shoot: 3, def: 3, cond: 2, film: 2, bond: 0, study: 1, rest: 1 }, intensity: 'hard' },
  };
  A.preset = k => { UI.s.plan = JSON.parse(JSON.stringify(PRESETS[k])); A.hub(); };

  function facilities(s) {
    return `<div class="sect-head"><h2>Facilities</h2><p class="meta">Upgrades last all season. Budget ${money(s.budget)}. Weekly costs are about $220, plus travel for away games.</p></div>
      <table class="list"><thead><tr><th>Upgrade</th><th>What it does</th><th>Level</th><th class="num">Next</th><th></th></tr></thead><tbody>
      ${Object.entries(FC.FACILITIES).map(([k, f]) => {
        const lvl = s.facilities[k], cost = f.cost[lvl];
        return `<tr><td><b>${f.name}</b></td><td class="muted">${f.desc}</td>
          <td><span class="pips lvl" aria-label="Level ${lvl} of ${f.cost.length}">${'<i class="on"></i>'.repeat(lvl)}${'<i></i>'.repeat(f.cost.length - lvl)}</span></td>
          <td class="num">${cost == null ? 'Maxed' : money(cost)}</td>
          <td class="act">${cost == null ? '' : `<button class="small" data-act="buy" data-arg="${k}" ${s.budget < cost ? 'disabled' : ''}>Upgrade</button>`}</td></tr>`;
      }).join('')}</tbody></table>`;
  }
  A.buy = k => { if (S.buyFacility(UI.s, k)) FC.Audio.play('good'); A.hub(); };

  function schedule(s) {
    return `<div class="grid2"><section class="block"><h2>Regular season</h2><ol class="sched">
      ${s.schedule.map((g, i) => { const o = FC.LEAGUE[g.oppIdx]; const cur = s.phase === 'season' && s.week === i + 1;
        return `<li class="${cur ? 'current' : ''}"><span class="chip" style="background:${o.color}"></span>
          <span>Wk ${i + 1} ${g.home ? 'vs' : '@'} ${esc(o.name)} ${esc(o.mascot)}</span>
          <b>${g.result ? `${g.result.win ? 'W' : 'L'} ${g.result.us}-${g.result.them}` : cur ? 'This week' : '—'}</b></li>`; }).join('')}</ol>
      <p class="small muted">Win ${S.PLAYOFF_WINS}+ games to make the playoffs. More wins = better seed = easier path.</p></section>
      <section class="block"><h2>State playoffs</h2><ol class="sched">${FC.PLAYOFF.map((o, i) => {
        const done = s.phase === 'playoffs' ? i < s.round : s.phase === 'over' && i < s.playoffWins;
        const cur = s.phase === 'playoffs' && i === s.round;
        return `<li class="${cur ? 'current' : ''}"><span class="chip" style="background:${o.color}"></span><span>${o.round}: ${esc(o.name)} ${esc(o.mascot)}</span><b>${done ? 'W' : cur ? 'Next' : '—'}</b></li>`; }).join('')}</ol></section></div>`;
  }
})(globalThis.FC);
