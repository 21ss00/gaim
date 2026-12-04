/* UI shell: rendering helpers, settings, saves, title, rules, new season and ending screens. */
(function (FC) {
  'use strict';
  const app = document.getElementById('app');
  const SAVE = 'fullcourt.save.v1', PREFS = 'fullcourt.prefs.v1', SCORES = 'fullcourt.scores.v1';
  const actions = {};
  const UI = FC.UI = { s: null, actions, screen: null };

  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString();
  const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n);
  const delta = n => `<span class="${n > 0 ? 'up' : n < 0 ? 'down' : ''}">${n > 0 ? '▲' : n < 0 ? '▼' : ''}${signed(n)}</span>`;
  Object.assign(UI, { esc, money, signed, delta });

  // ----- Preferences (accessibility) -----
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  UI.prefs = Object.assign({ scale: 1, contrast: false, motion: !reduce, volume: 0.6, music: true, announce: false, speed: 1, font: 'pixel' },
    JSON.parse(localStorage.getItem(PREFS) || '{}'));
  function applyPrefs() {
    const p = UI.prefs, root = document.documentElement;
    root.style.setProperty('--scale', p.scale);
    root.classList.toggle('contrast', p.contrast);
    root.classList.toggle('still', !p.motion);
    root.classList.toggle('plain-font', p.font === 'plain');
    FC.Audio.setVolume(p.volume); FC.Audio.setMusic(p.music);
    localStorage.setItem(PREFS, JSON.stringify(p));
  }
  applyPrefs();

  UI.save = () => { if (UI.s) localStorage.setItem(SAVE, JSON.stringify(UI.s)); };
  UI.load = () => { try { return JSON.parse(localStorage.getItem(SAVE)); } catch (e) { return null; } };
  UI.say = text => { const sr = document.getElementById('sr'); sr.textContent = ''; setTimeout(() => { sr.textContent = text; }, 30); };

  // Render a screen. Focus goes to [autofocus] or the heading so keyboard and screen-reader users land in the right place.
  UI.render = (html, name) => {
    UI.segHandler = null; UI.onKey = null; UI.onEscape = null;
    document.documentElement.style.setProperty('--team', UI.s ? UI.s.color : (draft && draft.color) || '#c8323c');
    UI.screen = name; app.className = 'screen-' + name; app.innerHTML = html;
    const f = app.querySelector('[autofocus]') || app.querySelector('h1, h2');
    if (f) { if (!f.hasAttribute('tabindex') && /^H/.test(f.tagName)) f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
    window.scrollTo(0, 0);
  };

  // One click handler for every [data-act] button in the game.
  document.addEventListener('click', e => {
    FC.Audio.init();
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const fn = actions[b.dataset.act];
    if (fn) { FC.Audio.play(b.dataset.act === 'back' ? 'back' : 'click'); fn(b.dataset.arg, b); }
  });
  // Arrow keys move through menus and segmented controls.
  document.addEventListener('keydown', e => {
    FC.Audio.init();
    const group = e.target.closest && e.target.closest('.menu, .seg');
    if (group && ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      const items = [...group.querySelectorAll('button:not([disabled])')];
      const i = items.indexOf(e.target), d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
      if (i >= 0) { items[(i + d + items.length) % items.length].focus(); e.preventDefault(); }
    }
    if (e.key === 'Escape' && UI.onEscape) UI.onEscape();
    if (UI.onKey) UI.onKey(e);
  });

  // ----- Procedural player portraits (original SVG art, no image files) -----
  const SKIN = ['#f3cfae', '#dcaa80', '#b47c52', '#80563a', '#4f3424'];
  const HAIR = ['#1d1a17', '#3a2416', '#6b4423', '#b98a4a', '#2a2a2a'];
  // Portrait = head-and-shoulders crop of the player's own Pixel Baller sprite (idle frame).
  UI.avatar = (p, color, size) => {
    const S = size || 44, k = S / 56, u = FC.uniformFor(color || '#2b2b33').uniform;
    const src = FC.Court.sheetSrc(u, FC.Court.skinOf(p.look));
    return `<span class="avatar px" aria-hidden="true" style="width:${S}px;height:${S}px;background-image:url('${src}');background-size:${720 * k}px ${980 * k}px;background-position:${-12 * k}px ${-(840 + 26) * k}px">${p.num !== '' && p.num != null ? `<b>${p.num}</b>` : ''}</span>`;
  };
  UI.icon = (name, cls) => `<i class="ic ic-${name}${cls ? ' ' + cls : ''}" aria-hidden="true"></i>`;
  UI.cursor = () => '<i class="ic ic-right cursor" aria-hidden="true"></i>';
  UI.ball = cls => `<svg class="ball ${cls || ''}" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="#e07a2c" stroke="#1a1a1a" stroke-width="1.6"/><path d="M2 16h28M16 2v28M6 6c6 6 6 14 0 20M26 6c-6 6-6 14 0 20" fill="none" stroke="#1a1a1a" stroke-width="1.6"/></svg>`;
  UI.seg = (name, opts, value, label) => `<div class="field"><span class="label" id="lbl-${name}">${label}</span>
    <div class="seg" role="group" aria-labelledby="lbl-${name}">${opts.map(([v, t, tip]) =>
    `<button data-act="seg" data-arg="${name}:${v}" aria-pressed="${v === value}" title="${esc(tip || '')}">${t}</button>`).join('')}</div></div>`;

  // ----- Title -----
  actions.title = () => {
    UI.s = null; UI.onKey = null; UI.onEscape = null;
    const save = UI.load(), cont = save && !save.ending;
    UI.render(`<div class="title-wrap">
      <div class="title-card">
        <h1 class="logo" aria-label="Full Court"><span>Full</span><span>Court</span></h1>
        <p class="sub">${UI.icon('trophy')} Road to State</p>
        <p class="lead">Run a high school team for one season. Recruit, practice, call the plays, and try to win state.</p>
        <nav class="menu" aria-label="Main menu">
          ${cont ? `<button data-act="continue" autofocus>${UI.cursor()}<span>Continue</span><small>${esc(save.school)} · ${save.wins}-${save.losses}</small></button>` : ''}
          <button data-act="newgame" ${cont ? '' : 'autofocus'}>${UI.cursor()}<span>New season</span></button>
          <button data-act="rules">${UI.cursor()}<span>How to play</span></button>
          <button data-act="settings">${UI.cursor()}<span>Settings</span></button>
          <button data-act="credits">${UI.cursor()}<span>Credits</span></button>
        </nav>
        <p class="hint"><kbd>↑</kbd> <kbd>↓</kbd> to move, <kbd>Enter</kbd> to pick. Mouse and touch work too.</p>
      </div>
      <div class="court-frame win"><p class="win-title">Live from the gym</p><canvas class="attract" width="960" height="600" aria-hidden="true"></canvas></div>
    </div>`, 'title');
    FC.Court.attract(app.querySelector('.attract'), draft.uniform);
    if (UI.prefs.music) FC.Audio.startMusic();
  };
  actions.continue = () => { UI.s = FC.Team.ensure(UI.load()); FC.Audio.stopMusic(); UI.s.phase === 'tryouts' ? actions.tryouts() : UI.s.stage === 'pregame' ? actions.pregame() : actions.hub(); };
  actions.back = () => (UI.backTo || actions.title)();

  // ----- Rules (also reachable from the hub) -----
  UI.rulesHtml = () => `
    <section class="rules">
      <h3>Goal</h3><p>Win the state championship in one season. Go at least <b>${FC.Season.PLAYOFF_WINS}-4</b> in the 10-game regular season to make the playoffs, then win 4 straight playoff games.</p>
      <h3>Each week</h3><ol>
        <li><b>Plan practice.</b> Spend ${FC.PRACTICE_BLOCKS} practice blocks on skills, bonding, study hall or recovery, and pick an intensity.</li>
        <li><b>Fill your agenda.</b> Pick ${FC.Activities.PER_WEEK} activities: scrimmages, film study, fundraisers, team dinners, new plays, pep rallies and more.</li>
        <li><b>Handle a challenge.</b> Most weeks something comes up off the court. Every choice has a trade-off.</li>
        <li><b>Game day.</b> Scout the opponent, pick starters and tactics, then coach the game live.</li></ol>
      <h3>What matters</h3><ul>
        <li><b>Ratings</b>: Shooting, Defense, Athleticism, IQ. Players grow toward their <b>potential</b>. Younger players grow faster.</li>
        <li><b>Energy</b>: tired players miss shots and get hurt. Recovery blocks and the trainer help.</li>
        <li><b>Grades</b>: GPA under 2.0 means a player is ineligible. Heavy practice weeks pull grades down.</li>
        <li><b>Morale</b>: wins, bonding and good choices raise it. If it hits 5 or lower, you lose the locker room.</li>
        <li><b>Budget</b>: home games and boosters bring money in. Two weeks in the red and you’re fired.</li></ul>
      <h3>Building your team</h3><ul>
        <li><b>Recruiting Points (RP)</b>: earn 1 per game, plus 2 more for a win (and 1 more for a playoff win).</li>
        <li><b>Free Agents</b>: a new list every week. Sign players with RP (roster max ${FC.Season.ROSTER_MAX}).</li>
        <li><b>Playbook</b>: 11 plays. Unlock new ones with RP and pick up to ${FC.Team.MAX_SELECTED} for your game plan.</li>
        <li><b>Roster</b>: click a player for their card. Make them a starter, change their number, or release them.</li>
        <li><b>Team</b>: rename the school and mascot, switch uniforms, and pick your court floor and paint.</li></ul>
      <h3>Counters</h3><p>Every opponent has a style. Scout them to learn it. The right tactic gives you a real edge:</p>
      <table class="mini"><tbody>${Object.values(FC.STYLES).filter(x => x.weakTo).map(x => `<tr><th>${x.label}</th><td>${esc(x.tip)}</td></tr>`).join('')}</tbody></table>
      <h3>Reading the game</h3><p>Their defense matters too: <b>Inside</b> focus beats man-to-man, <b>Outside</b> beats a zone, a <b>Slow</b> tempo beats a press. The other coach isn’t standing still either. If your plan is working, they switch to a Plan B at a quarter break (the Scouting read flashes). Watch their pace, their defense and where their shots come from, then adjust. A coach who keeps adjusting wins far more often than one who sets tactics once.</p>
      <h3>During games</h3><ul>
        <li>Change tempo, defense, offensive focus and rotation any time. They apply on the next possession.</li>
        <li><b>Call a play</b> from your game plan, each twice per quarter.</li>
        <li><kbd>T</kbd> timeout (3 per game): stops the other team’s run and rests your players.</li>
        <li><kbd>Q</kbd> or <b>Shoot</b>: a quick shot on your next trip. Fewer turnovers, but a rushed look.</li>
        <li><kbd>Space</kbd> pause, <kbd>1</kbd>-<kbd>4</kbd> speed (0.5x to 4x), <kbd>S</kbd> skip to the end.</li>
        <li>At halftime you give a talk. Read the score: fire them up when behind, keep calm when ahead.</li></ul>
      <h3>Endings</h3><p>State Champions, Runner-Up, Final Four, Playoff Exit, Missed Playoffs, or fired (budget or morale). Your <b>Legacy Score</b> also counts player growth, scholarships and grades.</p>
    </section>`;
  actions.rules = () => {
    UI.backTo = actions.title;
    UI.render(`<div class="page narrow"><button class="link" data-act="back">← Back</button><h1>How to play</h1>${UI.rulesHtml()}</div>`, 'rules');
    UI.onEscape = actions.title;
  };

  // ----- Settings -----
  actions.settings = () => {
    const p = UI.prefs;
    UI.backTo = UI.s ? actions.hub : actions.title;
    UI.render(`<div class="page narrow"><button class="link" data-act="back">← Back</button><h1>Settings</h1>
      <p class="muted">Saved on this device. Changes apply right away.</p>
      ${UI.seg('scale', [['1', 'Normal'], ['1.15', 'Large'], ['1.3', 'Extra large']], String(p.scale), 'Text size')}
      ${UI.seg('contrast', [['false', 'Standard'], ['true', 'High contrast']], String(p.contrast), 'Contrast')}
      ${UI.seg('motion', [['true', 'Full'], ['false', 'Reduced']], String(p.motion), 'Animation')}
      ${UI.seg('volume', [['0', 'Off'], ['0.3', 'Low'], ['0.6', 'Medium'], ['1', 'High']], String(p.volume), 'Sound volume')}
      ${UI.seg('music', [['true', 'On'], ['false', 'Off']], String(p.music), 'Title music')}
      ${UI.seg('speed', [['0.5', '0.5x'], ['1', '1x'], ['2', '2x'], ['4', '4x']], String(p.speed), 'Default game speed')}
      ${UI.seg('font', [['pixel', 'Pixel'], ['plain', 'Plain (easier to read)']], p.font, 'Reading font')}
      ${UI.seg('announce', [['false', 'Key moments'], ['true', 'Every play']], String(p.announce), 'Screen reader play-by-play')}
      <p class="muted small">Colors are picked to work for red-green color blindness, and every color cue also has a symbol or a word.</p>
      <button data-act="back" class="primary">Done</button></div>`, 'settings');
    UI.onEscape = UI.backTo;
  };
  actions.seg = arg => {
    const [k, v] = arg.split(':');
    if (UI.segHandler && UI.segHandler(k, v)) return;
    if (k in UI.prefs) {
      UI.prefs[k] = v === 'true' ? true : v === 'false' ? false : Number(v);
      applyPrefs();
      if (k === 'music' && UI.prefs.music && !UI.s) FC.Audio.startMusic();
      if (k === 'volume') FC.Audio.play('click');
      document.querySelectorAll(`[data-arg^="${k}:"]`).forEach(b => b.setAttribute('aria-pressed', b.dataset.arg === arg));
    }
  };

  actions.credits = () => {
    UI.backTo = actions.title;
    UI.render(`<div class="page narrow"><button class="link" data-act="back">← Back</button><h1>Credits</h1>
      <p>Made with HTML, CSS and plain JavaScript. No engine, no libraries, no internet needed.</p>
      <ul><li>Player sprites: <b>“Pixel Baller” by Eric Lamb (ericlambdev)</b>, licensed CC BY 4.0 (creativecommons.org/licenses/by/4.0). Used as-is; portraits are crops of the same sheets.</li>
      <li>Icons: <b>1-Bit Pack</b> by Kenney (kenney.nl), CC0.</li>
      <li>Fonts: <b>Press Start 2P</b> (CodeMan38) and <b>Pixelify Sans</b> (Stefie Justprince), SIL Open Font License 1.1.</li>
      <li>Court, gym backdrop, crowd, effects and logo: drawn in code (Canvas).</li>
      <li>Music and sound effects: synthesized live with the Web Audio API.</li>
      <li>All schools, players and sponsors are fictional. Any resemblance is coincidence.</li></ul>
      <p class="muted">See README.md for full sources and tool notes.</p></div>`, 'credits');
    UI.onEscape = actions.title;
  };

  // ----- New season -----
  var draft = { school: 'Central', mascot: 'Tigers', color: FC.TEAM_COLORS[0].hex, uniform: FC.TEAM_COLORS[0].uniform, gender: 'boys', difficulty: 'varsity' };
  actions.newgame = () => {
    UI.backTo = actions.title;
    const preview = { num: 1, look: { skin: 2, hair: 0 } };
    UI.render(`<div class="page narrow"><button class="link" data-act="back">← Back</button>
      <h1>New season</h1><p class="muted">You’re the new head coach. Make the program yours.</p>
      <div class="setup">
        <div class="preview" id="pv">${UI.avatar(preview, draft.color, 120)}<b>${esc(draft.school)} ${esc(draft.mascot)}</b></div>
        <div>
          <label class="field"><span class="label">School name</span><input id="f-school" maxlength="20" value="${esc(draft.school)}" autofocus></label>
          <label class="field"><span class="label">Mascot</span><input id="f-mascot" maxlength="16" value="${esc(draft.mascot)}"></label>
          <div class="field"><span class="label" id="lbl-color">Team color</span><div class="swatches seg" role="group" aria-labelledby="lbl-color">
            ${FC.TEAM_COLORS.map(c => `<button data-act="seg" data-arg="color:${c.hex}" aria-pressed="${c.hex === draft.color}" style="--sw:${c.hex}"><i></i>${c.name}</button>`).join('')}</div></div>
          ${UI.seg('gender', [['boys', 'Boys varsity'], ['girls', 'Girls varsity']], draft.gender, 'Team')}
          ${UI.seg('difficulty', Object.entries(FC.DIFFICULTY).map(([k, d]) => [k, d.label, d.desc]), draft.difficulty, 'Difficulty')}
          <p class="muted small" id="diffdesc">${FC.DIFFICULTY[draft.difficulty].desc}</p>
        </div></div>
      <button class="primary big" data-act="create">Go to tryouts</button></div>`, 'newgame');
    const sync = () => {
      draft.school = document.getElementById('f-school').value.trim() || 'Central';
      draft.mascot = document.getElementById('f-mascot').value.trim() || 'Tigers';
      document.getElementById('pv').innerHTML = `${UI.avatar(preview, draft.color, 120)}<b>${esc(draft.school)} ${esc(draft.mascot)}</b>`;
    };
    app.querySelectorAll('input').forEach(i => i.addEventListener('input', sync));
    UI.segHandler = (k, v) => {
      if (!(k in draft)) return false;
      draft[k] = v; if (k === 'color') draft.uniform = FC.uniformFor(v).uniform; sync();
      document.querySelectorAll(`[data-arg^="${k}:"]`).forEach(b => b.setAttribute('aria-pressed', b.dataset.arg === `${k}:${v}`));
      document.getElementById('diffdesc').textContent = FC.DIFFICULTY[draft.difficulty].desc;
      return true;
    };
    UI.onEscape = actions.title;
  };
  actions.create = () => {
    UI.segHandler = null; FC.Audio.stopMusic();
    UI.s = FC.Season.newState(draft); UI.save(); actions.tryouts();
  };

  // ----- Ending -----
  actions.ending = () => {
    const s = UI.s, end = FC.Season.ENDINGS[s.ending], L = FC.Season.legacy(s);
    const best = s.roster.slice().sort((a, b) => (FC.ovr(b) - b.startOvr) - (FC.ovr(a) - a.startOvr))[0];
    const scores = JSON.parse(localStorage.getItem(SCORES) || '[]');
    if (!s.recorded) {
      scores.push({ school: s.school, score: L.total, grade: L.grade, result: end.title, diff: s.difficulty });
      scores.sort((a, b) => b.score - a.score); scores.length = Math.min(scores.length, 5);
      localStorage.setItem(SCORES, JSON.stringify(scores)); s.recorded = true; UI.save();
    }
    FC.Audio.play(end.tone === 'win' ? 'win' : end.tone === 'bad' ? 'bad' : 'good');
    UI.say(`${end.title}. Legacy score ${L.total}, grade ${L.grade}.`);
    UI.render(`<div class="page narrow ending tone-${end.tone}">
      ${end.tone === 'win' ? '<div class="confetti" aria-hidden="true"></div>' : ''}
      <h1 class="${end.tone === 'bad' ? '' : 'neon'}">${end.title}</h1>
      <p class="meta">${esc(s.school)} ${esc(s.mascot)} · ${s.wins}–${s.losses} in the regular season</p><p class="lead">${end.text}</p>
      <div class="grade" aria-label="Legacy grade ${L.grade}">${L.grade}</div>
      <table class="mini"><caption>Legacy Score: ${L.total}</caption><tbody>
        ${L.parts.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>
      <p>${L.scholarships.length ? `College offers: ${L.scholarships.map(p => esc(p.name)).join(', ')}.` : 'No seniors earned college offers this year.'}
      ${best ? ` Most improved: ${esc(best.name)} (${signed(FC.ovr(best) - best.startOvr)} overall).` : ''} Team GPA ${L.avgGpa.toFixed(2)}.</p>
      <h2>Top seasons on this device</h2><ol class="scores">${scores.map(x => `<li><b>${x.score}</b> ${esc(x.school)} · ${x.result} · ${x.grade} <small>(${x.diff})</small></li>`).join('')}</ol>
      <div class="row"><button class="primary" data-act="newgame" autofocus>Coach Again</button><button data-act="title">Title Screen</button></div></div>`, 'ending');
  };

  window.addEventListener('DOMContentLoaded', actions.title);
})(globalThis.FC);
