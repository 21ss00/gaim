/* Live game: broadcast-angle court with animated pixel players, scoreboard and coaching controls. */
(function (FC) {
  'use strict';
  const UI = FC.UI, A = UI.actions, S = FC.Season, { esc } = UI;
  const C = FC.Court, { W, H, proj } = C;
  const SPEEDS = [0.5, 1, 2, 4];
  let M = null; // the running match
  UI.debugMatch = () => M; // for console testing

  A.tipoff = () => {
    const s = UI.s, o = S.opponent(s);
    s.uniform = s.uniform || FC.uniformFor(s.color).uniform;
    const oppU = FC.uniformFor(o.color, s.uniform);
    o.uniform = oppU.uniform; o.color = oppU.hex;
    C.preload(s.uniform); C.preload(o.uniform);
    const players = s.roster.filter(FC.eligible);
    if (players.length < 5) S.news(s, 'Short-handed: fewer than 5 eligible players.');
    const team = { players, starters: s.starters, tactic: Object.assign({}, s.tactic), home: o.home, morale: s.morale, momStart: s.flags.momStart, featured: s.flags.featured };
    const rng = FC.makeRng(s.rng);
    const g = FC.Sim.create(team, o, rng);
    g.injuryMul = 1 - s.facilities.trainer * 0.2;
    g.allowed = (s.plays && s.plays.selected) || null;
    g.boost += (s.playbook || 0) * 0.006 + (s.flags.shootaround ? 0.015 : 0);
    M = { g, o, rng, speed: UI.prefs.speed || 1, paused: true, overlay: null, anim: null, last: 0, qTotal: g.possLeft, shown: [0, 0], dots: null, ball: null, raf: 0, t: 0, spin: 0, streak: {},
      holder: { side: 'us', i: 0 }, oppSkins: [0, 2, 3, 1, 4].map(k => ({ skin: k })),
      crowd: C.makeCrowd(FC.makeRng(s.rng ^ 99), o.home ? s.color : o.color, o.home ? o.color : s.color, true) };
    if (!o.home) M.crowd.fans.forEach(f => { f.side = f.side === 'us' ? 'them' : f.side === 'them' ? 'us' : f.side; });
    C.reset(); C.setZoom(1); FC.Choreo.init(M); M.cam = 0;
    // the school's own banners: two fictional past titles, plus any this season has earned
    const y0 = 1979 + (s.rng % 17), bc = FC.Team.paintHex(s);
    M.banners = [{ title: 'Sectional', year: y0, color: bc }, { title: 'Regional', year: y0 + 11, color: bc }, { title: 'Final Four', year: y0 + 17, color: bc }, { title: 'League', year: y0 + 23, color: bc }];
    render();
    overlay(`<h2>Tip-off</h2><p>${esc(s.school)} vs ${esc(o.name)} ${o.home ? '(home crowd is with you)' : '(on the road)'}.</p>
      <p class="small muted"><kbd>Space</kbd> pause · <kbd>T</kbd> timeout · <kbd>Q</kbd> shoot · <kbd>1</kbd>-<kbd>4</kbd> speed · <kbd>S</kbd> skip</p>
      <button class="primary" data-act="mresume" autofocus>Start the Game</button>`);
    FC.Audio.play('whistle');
    M.raf = requestAnimationFrame(frame);
  };

  function render() {
    const s = UI.s, g = M.g, o = M.o;
    UI.render(`<div class="match" style="--team:${s.color};--opp:${o.color}">
      <div class="scoreboard" role="group" aria-label="Scoreboard">
        <div class="sb-team us"><span class="chip" style="background:${s.color}"></span><b>${esc(s.school)}</b><span class="pts" id="sb-us">0</span></div>
        <div class="sb-mid"><span id="sb-q">Q1</span><span id="sb-clock">8:00</span><span class="to" id="sb-to"></span></div>
        <div class="sb-team them"><span class="pts" id="sb-them">0</span><b>${esc(o.name)}</b><span class="chip sq" style="background:${o.color}"></span></div>
      </div>
      <div class="mom" aria-hidden="true"><span>${esc(o.name)} run</span><div class="mom-bar"><i id="mom"></i></div><span>Your run</span></div>
      <div class="match-grid">
        <aside class="side side-l" aria-label="Your team">
          <section><h2 class="small-h">On the floor</h2><ul class="oncourt" id="oncourt"></ul></section>
          <section><h2 class="small-h">Scouting read <small>(their last 10 trips)</small></h2><dl class="reads" id="reads" aria-live="off"></dl></section>
          <section><h2 class="small-h">Play-by-play</h2><ol class="pbp" id="pbp" aria-label="Play by play"></ol></section>
        </aside>
        <div class="center">
          <div class="court-wrap"><canvas id="court" width="${W}" height="${H}" role="img" aria-label="Animated court. Play-by-play text is listed beside the court."></canvas></div>
          <div class="row ctl" role="group" aria-label="Game controls">
            <button data-act="mpause" id="b-pause" aria-keyshortcuts="Space">Pause</button>
            <div class="seg" role="group" aria-label="Game speed">${SPEEDS.map((v, i) => `<button data-act="mspeed" data-arg="${v}" aria-pressed="${v === M.speed}" aria-keyshortcuts="${i + 1}">${v}x</button>`).join('')}</div>
            <button data-act="mskip" aria-keyshortcuts="S">Skip</button>
            <button class="primary timeout" data-act="mtimeout" id="b-to" aria-keyshortcuts="T">Timeout <small id="to-left">(3 left)</small></button>
            <button class="primary" data-act="mshoot" id="b-shoot" aria-keyshortcuts="Q" title="Quick shot on your next trip: fewer turnovers, slightly lower make chance. Shortcut: Q">Shoot</button>
          </div>
        </div>
        <aside class="side side-r" aria-label="Coaching">
          <div id="ov" class="overlay" role="region" aria-label="Coach decision" hidden></div>
          <section><h2 class="small-h">Call a play <small>(each twice per quarter)</small></h2>
            <div class="plays" id="plays">${Object.entries(FC.Sim.PLAYS).filter(([k]) => !g.allowed || g.allowed.includes(k)).map(([k, p]) => `<button class="small" data-act="mcall" data-arg="${k}" title="${esc(p.tip)}">${p.name} <small class="left"></small></button>`).join('')}</div></section>
          <div id="mtactics">${UI.tacticsHtml(g.tactic)}</div>
        </aside>
      </div>
    </div>`, 'match');
    UI.segHandler = (k, v) => {
      if (!(k in g.tactic)) return false;
      g.tactic[k] = v; s.tactic[k] = v;
      document.querySelectorAll(`#mtactics [data-arg^="${k}:"]`).forEach(b => b.setAttribute('aria-pressed', b.dataset.arg === `${k}:${v}`));
      log({ side: 'us', text: `Coach switches to ${UI.TACTICS[k].find(x => x[0] === v)[1]} ${k === 'depth' ? 'rotation' : k}.` });
      return true;
    };
    UI.onKey = e => {
      if (e.target.matches('input')) return;
      if (e.key === ' ') { e.preventDefault(); M.overlay ? A.mresume() : A.mpause(); }
      else if (e.key === 't' || e.key === 'T') A.mtimeout();
      else if (e.key === 'q' || e.key === 'Q') A.mshoot();
      else if (e.key === 's' || e.key === 'S') A.mskip();
      else if (['1', '2', '3', '4'].includes(e.key)) A.mspeed(SPEEDS[+e.key - 1]);
    };
    UI.onEscape = () => A.mpause();
    hud();
  }

  // ----- HUD updates (no full re-render during play) -----
  function readsHtml(g) {
    const r = FC.Sim.reads(g), row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    return row('Their defense', r.defense) + row('Their pace', r.pace) +
      row('Their shots', r.trips ? `${r.threes} threes, ${r.inside} inside` : 'Not yet') +
      row('Turnovers', r.trips ? `they ${r.theirTO}, you ${r.ourTO}` : 'Not yet');
  }
  function hud() {
    const g = M.g, $ = id => document.getElementById(id);
    if (!$('sb-us')) return;
    $('sb-us').textContent = M.shown[0]; $('sb-them').textContent = M.shown[1];
    $('sb-q').textContent = g.q > 4 ? (g.q > 5 ? `OT${g.q - 4}` : 'OT') : `Q${g.q}`;
    const qLen = g.q > 4 ? 240 : 480, sec = Math.max(0, Math.round(qLen * g.possLeft / Math.max(1, M.qTotal)));
    $('sb-clock').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    $('sb-to').textContent = '●'.repeat(g.timeouts) + '○'.repeat(3 - g.timeouts);
    $('sb-to').setAttribute('aria-label', `${g.timeouts} timeouts left`);
    $('to-left').textContent = `(${g.timeouts} left)`; $('b-to').disabled = !g.timeouts || g.done;
    $('b-shoot').disabled = !!g.quick || g.done; $('b-shoot').setAttribute('aria-pressed', !!g.quick);
    const m = g.mom / 5; $('mom').style.cssText = `left:${m < 0 ? 50 + m * 50 : 50}%;width:${Math.abs(m) * 50}%;background:${m < 0 ? 'var(--blue)' : 'var(--pink)'}`;
    $('reads').innerHTML = readsHtml(g);
    $('oncourt').innerHTML = FC.Sim.onCourt(g).map(x => `<li><b>${x.p.num}</b><span>${esc(x.p.name.split(' ').slice(1).join(' '))} <small>${x.p.pos}</small></span>
      <span class="bar ${x.stam < 45 ? 'low' : ''}" title="Energy"><i style="width:${x.stam}%"></i></span><span>${x.pts} pts</span></li>`).join('');
    document.querySelectorAll('#plays button').forEach(b => {
      const left = FC.Sim.CALLS_PER_Q - ((g.called && g.called[b.dataset.arg + g.q]) || 0);
      b.querySelector('.left').textContent = `${left}/${FC.Sim.CALLS_PER_Q}`;
      b.disabled = left <= 0 || !!g.call || g.done; b.setAttribute('aria-pressed', g.call === b.dataset.arg);
    });
    $('b-pause').textContent = M.paused ? 'Resume' : 'Pause';
  }
  function log(ev) {
    const li = document.createElement('li');
    li.className = ev.side === 'us' ? 'us' : ev.side === 'them' ? 'them' : 'sys';
    const qn = ev.q || M.g.q, q = qn > 4 ? 'OT' : 'Q' + qn;
    li.innerHTML = `<small>${q}</small> <span class="tagside">${ev.side === 'us' ? '▶ ' + esc(UI.s.school) : ev.side === 'them' ? '◀ ' + esc(M.o.name) : '■'}</span> ${esc(ev.text)}`;
    const pbp = document.getElementById('pbp'); if (!pbp) return;
    pbp.prepend(li); while (pbp.children.length > 40) pbp.lastChild.remove();
    if (UI.prefs.announce) UI.say(ev.text);
  }

  function overlay(html) {
    M.overlay = html; M.paused = true;
    const ov = document.getElementById('ov'); ov.innerHTML = `<div class="ov-card">${html}</div>`; ov.hidden = false;
    const f = ov.querySelector('[autofocus]'); if (f) f.focus();
    hud();
  }
  A.mresume = () => { if (!M || M.g.halftimePending) return; M.overlay = null; M.paused = false; document.getElementById('ov').hidden = true; hud(); };
  A.mpause = () => { if (!M || M.g.done) return; if (M.overlay) return A.mresume(); M.paused = !M.paused; hud(); };
  A.mspeed = v => { if (!M) return; M.speed = +v; document.querySelectorAll('[data-act="mspeed"]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.arg === M.speed)); };
  A.mcall = k => {
    if (!M || !FC.Sim.call(M.g, k)) return;
    FC.Audio.play('whistle');
    log({ side: 'us', text: `Play call: ${FC.Sim.PLAYS[k].name}.` }); UI.say(`${FC.Sim.PLAYS[k].name} called.`); hud();
  };
  A.mshoot = () => {
    if (!M || !FC.Sim.quick(M.g)) return;
    FC.Audio.play('whistle');
    log({ side: 'us', text: 'Coach yells SHOOT: quick shot next trip down.' }); UI.say('Quick shot called.'); hud();
  };
  A.mtimeout = () => {
    if (!M || !FC.Sim.timeout(M.g)) return;
    FC.Audio.play('whistle');
    log({ side: 'us', text: 'Timeout. The team catches its breath and resets.' });
    overlay(`<h2>Timeout</h2><p>Momentum reset, players got a breather. Change tactics or call a play below.</p><button class="primary" data-act="mresume" autofocus>Back to the Game</button>`);
  };
  A.mskip = () => {
    if (!M || M.g.done || M.g.halftimePending) return;
    cancelAnimationFrame(M.raf);
    end(FC.Sim.simToEnd(M.g));
  };
  A.mspeech = kind => {
    const g = M.g; g.halftimePending = false;
    const msg = FC.Sim.speech(g, kind);
    log({ side: 'us', text: `Halftime talk: ${msg}` });
    overlay(`<h2>Second Half</h2><p>${esc(msg)}</p><button class="primary" data-act="mresume" autofocus>Start the 3rd Quarter</button>`);
  };

  function end(res) {
    const g = M.g;
    UI.s.rng = M.rng.state(); // the live game consumed RNG draws; keep the save in sync
    g.timeoutsUsed = 3 - g.timeouts;
    cancelAnimationFrame(M.raf);
    FC.Audio.play('buzzer');
    const m = M; M = null;
    UI.postgame(res, m.o, g);
  }

  // ----- Possessions are played out by FC.Choreo; this file reports results and draws. -----
  const hoopX = side => side === 'us' ? 78.75 : 5.25;

  function nextEvent() {
    const g = M.g, ev = FC.Sim.step(g);
    if (!ev) return;
    if (ev.type === 'final') { M.shown = [g.us, g.them]; hud(); M.finalAt = M.t; return setTimeout(() => M && end(FC.Sim.finish(g)), 1400); }
    if (ev.type === 'quarter') {
      FC.Audio.play('buzzer'); M.qTotal = g.possLeft; M.shown = [g.us, g.them];
      log({ side: 'sys', q: ev.ended, text: `${ev.text} ${UI.s.school} ${g.us}, ${M.o.name} ${g.them}.` });
      UI.say(`${ev.text} ${UI.s.school} ${g.us}, ${M.o.name} ${g.them}.`);
      if (ev.adjusted) { const el = document.getElementById('reads'); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
      if (ev.ended === 2) {
        g.halftimePending = true;
        const lead = g.us - g.them;
        return overlay(`<h2>Halftime: ${g.us}\u2013${g.them}</h2><p>${lead > 0 ? `Up ${lead}.` : lead < 0 ? `Down ${-lead}.` : 'All tied.'} What do you tell the team?</p>
          <div class="menu choices">
            <button data-act="mspeech" data-arg="fire" autofocus>${UI.cursor()}<b>Fire them up</b><small>Big momentum swing when you\u2019re behind. Can backfire with a big lead.</small></button>
            <button data-act="mspeech" data-arg="calm">${UI.cursor()}<b>Stay calm, rest up</b><small>Everyone recovers energy.</small></button>
            <button data-act="mspeech" data-arg="tactical">${UI.cursor()}<b>Whiteboard adjustments</b><small>Strong if your tactics counter their style.</small></button></div>`);
      }
      return overlay(`<h2>${ev.text}</h2><p>${esc(UI.s.school)} ${g.us}, ${esc(M.o.name)} ${g.them}. Your play calls reset each quarter.</p><button class="primary" data-act="mresume" autofocus>Continue</button>`);
    }
    if (ev.subs && ev.subs.length) log({ side: 'us', text: 'Subs: ' + ev.subs.join(', ') + '.' });
    const score = [g.us, g.them];
    let done = false;
    M.possT = 0;
    FC.Choreo.start(M, ev, FC.Sim.onCourt(g), {
      resolve: () => { if (!done) { done = true; resolve(ev, score); } },
      fx: kind => { if (kind === 'block') { FC.Audio.play('rim'); } },
    });
    M.event = { ev, score, reported: () => done, finish: () => { if (!done) { done = true; resolve(ev, score); } } };
    if (ev.type === 'injury') { UI.say(ev.text); FC.Audio.play('whistle'); }
  }

  function resolve(ev, score) {
    const s = UI.s;
    M.shown = score;
    const made = ev.made || (ev.type === 'ft' && ev.pts > 0);
    const side = ev.type === 'injury' ? 'us' : ev.side;
    const [hx, hy] = proj(hoopX(side), 25, 10), bp = FC.Choreo.ballPos(M), b = proj(bp.x, bp.y, 4);
    const mine = ev.side === 'us', motion = UI.prefs.motion, PINK = '#ff2ea6', CYAN = '#2de2ff';
    const cx = hx + (mine ? -110 : 110), cy = hy - 50;
    if (ev.type === 'to') {
      FC.Audio.play('steal');
      if (ev.side === 'them') { C.callout('STEAL!', b[0], b[1] - 60, PINK, true); C.burst(b[0], b[1], 14, ['#fff', PINK], 'spark'); M.crowd.cheer.us = 0.9; }
      else { C.callout('STOLEN!', b[0], b[1] - 60, CYAN, true); M.crowd.cheer.them = 0.7; }
    } else if (ev.type === 'injury') C.callout('INJURY', b[0], b[1] - 80, '#ffb347');
    else if (made) {
      FC.Audio.play('swish'); C.ring(hx, hy, '#fff'); C.burst(hx, hy, 16, ['#fff', '#ffd34e'], 'spark');
      M.crowd.cheer[ev.side] = ev.pts === 3 || M.dunk ? 1 : 0.7;
      const col = mine ? PINK : CYAN;
      if (M.dunk && ev.type === '2') { C.callout('SLAM!', cx, cy, col, true); C.kick(0.8); FC.Audio.play('cheer'); if (motion) C.burst(hx, hy, 30, [col, '#fff'], 'confetti'); }
      else if (ev.pts === 3) { C.callout('THREE!', cx, cy, col, true); C.kick(0.35); if (mine) FC.Audio.play('cheer'); if (motion && mine) C.burst(hx, hy, 40, [PINK, CYAN, '#ffd34e'], 'confetti'); }
      else C.callout('+' + ev.pts, cx, cy, col);
      if (mine && ev.type !== 'ft') {
        const n = M.streak[ev.who] = (M.streak[ev.who] || 0) + 1;
        if (n === 3) { C.callout('ON FIRE!', cx, cy + 70, '#ff9a3d', true); UI.say(ev.text + ' On fire!'); }
      }
    } else {
      if (mine && ev.who) M.streak[ev.who] = 0;
      if (/Blocked/.test(ev.text)) { C.callout('REJECTED!', cx, cy, PINK, true); C.kick(0.6); M.crowd.cheer.us = 0.9; }
      else C.callout('MISS', cx, cy, '#c7b8ff');
    }
    log(ev); hud();
    if ((mine && made && M.g.mom >= 3) || ev.type === 'injury') UI.say(ev.text);
  }

  // ----- Frame loop and drawing -----
  function frame(now) {
    if (!M) return;
    const dt = Math.min(0.05, (now - (M.last || now)) / 1000); M.last = now;
    if (!M.paused) {
      const sp = dt * M.speed;
      M.t += sp;
      M.possT = (M.possT || 0) + sp;
      const idle = FC.Choreo.update(M, sp);
      if (idle && M.event && !M.event.reported()) M.event.finish();
      if (idle && !M.overlay && !M.finalAt) { M.event = null; nextEvent(); }
      if (!M) return;
      for (const k of ['us', 'them']) M.crowd.cheer[k] = Math.max(0, M.crowd.cheer[k] - sp * 0.6);
      C.tick(sp);
      // camera follows the ball
      const bp = FC.Choreo.ballPos(M), target = Math.max(-320, Math.min(320, proj(bp.x, bp.y)[0] - 480));
      M.cam += (target - M.cam) * Math.min(1, dt * 2.2);
    }
    draw(); M.raf = requestAnimationFrame(frame);
  }

  function draw() {
    const cv = document.getElementById('court'); if (!cv) return;
    const c = cv.getContext('2d'), s = UI.s, hc = document.documentElement.classList.contains('contrast'), still = !UI.prefs.motion;
    c.save();
    const sh = still ? 0 : C.shake() * 7; c.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    C.drawSky(c, M.t, still, hc, M.cam);
    c.save(); c.translate(-M.cam, 0);
    C.drawCourt(c, { team: FC.Team.paintHex(s), floor: (s.custom || {}).floor, opp: M.o.color, initial: s.school[0].toUpperCase(), school: s.school, mascot: s.mascot, contrast: hc });
    C.drawStands(c, M.crowd, M.t, still); C.sign(c, s.school + ' ' + s.mascot, M.t, still);
    const on = FC.Sim.onCourt(M.g);
    if (!M.benchCache || M.benchCache.k !== on.map(x => x.p.id).join()) {
      const ids = new Set(on.map(x => x.p.id));
      M.benchCache = { k: on.map(x => x.p.id).join(), us: M.g.roster.filter(x => !ids.has(x.p.id) && !x.out).map(x => ({ uniform: s.uniform, skin: C.skinOf(x.p.look) })),
        them: [1, 3, 0, 4, 2].map(k => ({ uniform: M.o.uniform, skin: C.skinOf({ skin: k }) })) };
    }
    const clock = document.getElementById('sb-clock');
    C.courtside(c, { banners: M.banners, bench: M.benchCache, score: M.shown, clock: clock ? clock.textContent : '', t: M.t });
    C.hoop(c, 'left'); C.hoop(c, 'right');
    const att = M.script ? (M.script.ev.side === 'us' ? 'right' : 'left') : null, shot = att ? Math.max(0, 30 - Math.floor(M.possT * 3.5)) : null;
    C.shotClock(c, 'left', att === 'left' ? shot : null); C.shotClock(c, 'right', att === 'right' ? shot : null);
    const all = [];
    M.dots.us.forEach((d, i) => { const r = on[i]; all.push({ d, side: 'us', i, o: { uniform: s.uniform, skin: r ? C.skinOf(r.p.look) : 'medium', mine: true, num: r ? r.p.num : '', fire: r && (M.streak[r.p.id] || 0) >= 3 } }); });
    M.dots.them.forEach((d, i) => all.push({ d, side: 'them', i, o: { uniform: M.o.uniform, skin: C.skinOf(M.oppSkins[i]), mine: false, num: M.g.oppNums[i] || '' } }));
    const loose = FC.Choreo.looseBall(M);
    const ballDepth = loose ? loose.y : -1;
    let ballDrawn = false;
    all.sort((a, b) => a.d.y - b.d.y).forEach(p => {
      if (loose && !ballDrawn && loose.z < 5 && p.d.y > ballDepth) { C.ball(c, loose.x, loose.y, loose.z, M.t * 9); ballDrawn = true; }
      const st = FC.Choreo.animOf(M, p.side, p.i);
      C.player(c, p.d.x, p.d.y, Object.assign(p.o, { anim: st.anim, frame: st.frame, time: M.t + p.i * 0.37, flip: p.d.face < 0, lift: p.d.lift,
        numColor: (p.side === 'us' ? s.uniform : M.o.uniform) === 'black_red' ? '#fff' : '#1a1a2e' }));
    });
    if (loose && !ballDrawn) C.ball(c, loose.x, loose.y, loose.z, M.t * 9);
    C.drawFx(c);
    c.restore(); c.restore();
  }
})(globalThis.FC);
