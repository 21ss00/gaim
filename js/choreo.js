/* Possession choreography. The sim decides the outcome first; this turns it into a played-out
   possession: someone picks up the ball, dribbles it up while everyone runs the floor, the offense
   swings it with real passes, then a drive, pull-up, three, dunk or free throws, and a rebound.
   The ball is always either in a player's hands (the sprite dribbles it) or in flight.
   Uses Math.random (not the game RNG) so visuals never change results. All units are court feet. */
(function (FC) {
  'use strict';
  const SPOTS = [[-23, 0], [-18, -14], [-18, 14], [-3, -21], [-7, 6]]; // offense spots, feet from the hoop
  const RUN = 20; // feet per second at 1x
  const hoopX = side => side === 'us' ? 78.75 : 5.25;
  const dirOf = side => side === 'us' ? 1 : -1;
  const other = side => side === 'us' ? 'them' : 'us';
  const rnd = (a, b) => a + Math.random() * (b - a);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function init(M) {
    const mk = (x, y) => ({ x, y, tx: x, ty: y, moving: false, face: 1, pose: null, mark: null, lift: 0 });
    M.dots = {
      us: [[38, 25], [36, 15], [36, 35], [33, 8], [33, 42]].map(p => mk(p[0], p[1])),
      them: [[46, 25], [48, 15], [48, 35], [51, 8], [51, 42]].map(p => mk(p[0], p[1])),
    };
    M.ball = { holder: null, x: 42, y: 25, z: 9, flight: null };
    M.script = null;
  }

  const holderDot = M => M.ball.holder ? M.dots[M.ball.holder.side][M.ball.holder.i] : null;
  const ballPos = M => { const h = holderDot(M); return h ? { x: h.x, y: h.y } : { x: M.ball.x, y: M.ball.y }; };
  function giveBall(M, side, i) { M.ball.holder = { side, i }; M.ball.flight = null; }

  // Defenders pick up their man (defender i guards offense player i).
  function markAll(M, side) { M.dots[other(side)].forEach((d, i) => { d.mark = { side, i }; }); }
  const spot = (side, k) => ({ x: hoopX(side) + SPOTS[k][0] * dirOf(side) + rnd(-1.5, 1.5), y: 25 + SPOTS[k][1] + rnd(-1.5, 1.5) });
  function setSpots(M, side) {
    const off = M.dots[side], h = M.ball.holder && M.ball.holder.side === side ? M.ball.holder.i : 0;
    let k = 1;
    off.forEach((d, i) => { const p = i === h ? spot(side, 0) : spot(side, k++); d.tx = p.x; d.ty = p.y; d.mark = null; });
    markAll(M, side);
  }

  // Off-ball offense keeps working during passes and drives: relocate to a new spot, or cut at the rim and pop back out.
  function roam(M, dt) {
    const sc = M.script, st = sc && sc.steps[sc.k]; if (!st || !st.roam) return;
    const side = sc.ev.side, h = M.ball.holder, f = M.ball.flight, hx = hoopX(side), dir = dirOf(side);
    M.dots[side].forEach((d, i) => {
      if ((h && h.side === side && h.i === i) || d.pose || (f && f.toDot === d)) return;
      if (Math.hypot(d.tx - d.x, d.ty - d.y) > 0.4) return;
      d.idle = (d.idle || 0) + dt; if (d.idle < (d.wait || 0.5)) return;
      d.idle = 0; d.wait = rnd(0.3, 0.9); d.speed = RUN * rnd(0.75, 1);
      const p = Math.random() < 0.25 && Math.abs(d.x - hx) > 10 ? { x: hx - dir * rnd(4, 7), y: 25 + rnd(-5, 5) } : spot(side, 1 + Math.floor(Math.random() * 4));
      d.tx = p.x + rnd(-2.5, 2.5); d.ty = Math.max(3, Math.min(47, p.y + rnd(-2.5, 2.5)));
    });
  }

  // ----- movement + ball flight, every frame (dt already scaled by game speed) -----
  function move(M, dt) {
    roam(M, dt);
    for (const side of ['us', 'them']) for (const d of M.dots[side]) {
      if (d.mark) { // defender: shade toward the hoop from the man they guard
        const m = M.dots[d.mark.side][d.mark.i], hx = hoopX(d.mark.side);
        const L = Math.hypot(hx - m.x, 25 - m.y) || 1; // stay ~4 ft toward the hoop, a step off to the side
        d.tx = m.x + (hx - m.x) / L * 4; d.ty = m.y + (25 - m.y) / L * 4 + (m.y < 25 ? 2.5 : -2.5);
      }
      const dx = d.tx - d.x, dy = d.ty - d.y, L = Math.hypot(dx, dy), step = Math.min(L, (d.speed || RUN) * dt);
      d.moving = L > 0.4;
      if (L > 0.001) { d.x += dx / L * step; d.y += dy / L * step; }
      const b = ballPos(M);
      d.face = d.moving && Math.abs(dx) > 0.2 ? Math.sign(dx) : Math.sign(b.x - d.x) || d.face;
    }
    const f = M.ball.flight;
    if (f) {
      f.t += dt; const k = Math.min(1, f.t / f.dur);
      const to = f.toDot ? { x: f.toDot.x, y: f.toDot.y, z: f.to.z } : f.to; // passes track the moving receiver
      M.ball.x = f.from.x + (to.x - f.from.x) * k; M.ball.y = f.from.y + (to.y - f.from.y) * k;
      M.ball.z = f.from.z + (to.z - f.from.z) * k + Math.sin(k * Math.PI) * f.arc;
      if (k >= 1) { M.ball.flight = null; if (f.give) giveBall(M, f.give.side, f.give.i); else if (f.land) f.land(); }
    } else if (!M.ball.holder && M.ball.z > 0) M.ball.z = Math.max(0, M.ball.z - dt * 20); // loose ball settles
  }
  function throwBall(M, from, to, dur, arc, give, toDot, land) {
    M.ball.holder = null;
    M.ball.flight = { from: { x: from.x, y: from.y, z: from.z }, to, dur, arc, t: 0, give, toDot, land };
  }

  // ----- steps: { enter(M), tick(M, t, dt), done(M, t) } -----
  function fetch(side) {
    let runner = null;
    return {
      enter(M) {
        const h = M.ball.holder;
        if (h && h.side === side) { runner = null; return; }
        const b = ballPos(M), off = M.dots[side];
        runner = off.reduce((best, d) => (dist(d, b) < dist(best, b) ? d : best), off[0]);
        runner.tx = b.x; runner.ty = b.y; runner.mark = null; runner.speed = RUN * 1.1;
        off.forEach((d, i) => { if (d !== runner) { const p = spot(side, i % 5); d.tx = p.x; d.ty = p.y; d.mark = null; } });
        markAll(M, side);
      },
      done(M, t) {
        if (!runner) return true;
        if (dist(runner, ballPos(M)) < 1.5 || t > 2.4) { runner.speed = 0; giveBall(M, side, M.dots[side].indexOf(runner)); return true; }
        return false;
      },
    };
  }
  function bringUp(side) {
    return {
      enter(M) { setSpots(M, side); M.dots[side].forEach(d => { d.speed = RUN; }); },
      done(M, t) { return t > 0.7 && (M.dots[side].every(d => !d.moving) || t > 3.2); },
    };
  }
  function pass(side, to, steal) {
    let released = false, passer = null, receiver = null, thief = null;
    return {
      roam: true,
      enter(M) {
        passer = holderDot(M); receiver = M.dots[side][to];
        if (!passer || passer === receiver) { released = true; return; }
        passer.pose = { anim: 'pass', frame: 0 };
        // an off-ball player cuts to a new spot
        const cutter = M.dots[side].find((d, i) => d !== passer && d !== receiver && Math.random() < 0.5);
        if (cutter) { const p = spot(side, 1 + Math.floor(Math.random() * 4)); cutter.tx = p.x; cutter.ty = p.y; }
        if (steal) { thief = M.dots[other(side)].find(d => d.mark && d.mark.i === to) || M.dots[other(side)][0]; }
      },
      tick(M, t) {
        if (!passer) return;
        if (!released) passer.pose = { anim: 'pass', frame: t < 0.07 ? 0 : 1 };
        if (!released && t >= 0.15) {
          released = true; passer.pose = { anim: 'pass', frame: 2, until: 0.25 };
          const from = { x: passer.x + passer.face * 1, y: passer.y, z: 4.5 };
          if (steal) {
            const mid = { x: (passer.x + receiver.x) / 2, y: (passer.y + receiver.y) / 2, z: 4 };
            thief.mark = null; thief.tx = mid.x; thief.ty = mid.y; thief.speed = RUN * 1.4;
            throwBall(M, from, mid, 0.45, 1, { side: other(side), i: M.dots[other(side)].indexOf(thief) });
          } else throwBall(M, from, { x: receiver.x, y: receiver.y, z: 4.5 }, Math.max(0.28, dist(passer, receiver) / 48), 1.2, { side, i: to }, receiver);
        }
        if (passer.pose && passer.pose.until != null && t > 0.15 + passer.pose.until) passer.pose = null;
      },
      done(M, t) { return released && !M.ball.flight && t > 0.25; },
      exit(M) { if (passer) passer.pose = null; if (thief) thief.speed = RUN; if (steal && M.hooks) M.hooks.resolve(); },
    };
  }
  function breakaway(side) { // side = the team that just stole it
    return {
      enter(M) {
        const h = holderDot(M); if (!h) return;
        h.tx = hoopX(side) - dirOf(side) * 18; h.ty = 25 + rnd(-6, 6); h.speed = RUN * 1.2;
        M.dots[other(side)].forEach(d => { d.mark = null; d.tx = h.tx - dirOf(side) * rnd(3, 10); d.ty = rnd(12, 38); });
        M.dots[side].forEach(d => { if (d !== h) { d.mark = null; d.tx = h.tx - dirOf(side) * rnd(2, 14); d.ty = rnd(8, 42); } });
      },
      done(M, t) { return t > 1.2; },
      exit(M) { M.dots.us.concat(M.dots.them).forEach(d => { d.speed = RUN; }); },
    };
  }
  function moveTo(side, i, target, maxT) { // move one player (usually the ball handler) somewhere
    return {
      roam: true,
      enter(M) { const d = M.dots[side][i]; d.mark = null; d.tx = target.x; d.ty = target.y; d.speed = RUN * 0.9; },
      done(M, t) { const d = M.dots[side][i]; return dist(d, { x: d.tx, y: d.ty }) < 0.8 || t > (maxT || 2.5); },
      exit(M) { M.dots[side][i].speed = RUN; },
    };
  }
  // kind: jumper | three | dunk | ft. result: 'made' | 'miss' | 'blocked'
  function shoot(side, i, kind, result) {
    let released = false, d = null, blocker = null;
    const rel = kind === 'dunk' ? 0.42 : 0.4;
    return {
      enter(M) {
        d = M.dots[side][i]; d.tx = d.x; d.ty = d.y; d.mark = null;
        if (result === 'blocked') { blocker = M.dots[other(side)].reduce((b, x) => (dist(x, d) < dist(b, d) ? x : b)); blocker.mark = null; blocker.tx = d.x + dirOf(side) * 1.5; blocker.ty = d.y + 1; }
        if (!M.ball.holder || M.ball.holder.side !== side || M.ball.holder.i !== i) giveBall(M, side, i);
      },
      tick(M, t) {
        d.pose = { anim: 'jumpshot', frame: Math.min(8, Math.floor(t / (kind === 'ft' ? 0.09 : 0.075))) };
        d.lift = kind === 'dunk' ? Math.max(0, Math.sin(Math.min(1, t / 0.7) * Math.PI)) * 3.5 : kind === 'ft' ? 0 : Math.max(0, Math.sin(Math.min(1, t / 0.6) * Math.PI)) * 1.6;
        if (blocker) { blocker.pose = { anim: 'jumpshot', frame: 3 }; blocker.lift = Math.max(0, Math.sin(Math.min(1, t / 0.6) * Math.PI)) * 2; }
        if (!released && t >= rel) {
          released = true;
          const hx = hoopX(side), from = { x: d.x + d.face * 0.8, y: d.y, z: 8 + d.lift };
          if (result === 'blocked') {
            if (M.hooks) M.hooks.fx('block', d);
            throwBall(M, from, { x: d.x - dirOf(side) * 6, y: d.y + rnd(-8, 8), z: 0 }, 0.55, 2, null, null, () => {});
          } else if (kind === 'dunk') throwBall(M, { x: hx - dirOf(side) * 0.8, y: 25, z: 11 }, { x: hx, y: 25, z: 10 }, 0.12, 0, null);
          else throwBall(M, from, { x: hx, y: 25, z: 10.3 }, kind === 'three' ? 0.85 : kind === 'ft' ? 0.7 : 0.7, kind === 'three' ? 7 : kind === 'ft' ? 4 : 5.5, null);
        }
      },
      done(M, t) { return released && !M.ball.flight && t > 0.6; },
      exit(M) { d.pose = null; d.lift = 0; if (blocker) { blocker.pose = null; blocker.lift = 0; } },
    };
  }
  // After the shot: ball drops through the net, or caroms to a rebounder. final = report the result now.
  function outcome(side, made, final, reb) {
    let rebounder = null;
    return {
      enter(M) {
        const hx = hoopX(side);
        if (final && M.hooks) M.hooks.resolve();
        if (made) { throwBall(M, { x: hx, y: 25, z: 10 }, { x: hx - dirOf(side) * 1, y: 25.5, z: 0 }, 0.45, 0, null, null, () => {}); return; }
        const team = reb ? reb.side : other(side);
        rebounder = reb ? M.dots[reb.side][reb.i] : M.dots[team].reduce((b, x) => (Math.abs(x.x - hx) + Math.abs(x.y - 25) < Math.abs(b.x - hx) + Math.abs(b.y - 25) ? x : b));
        const spotR = { x: hx - dirOf(side) * rnd(4, 9), y: 25 + rnd(-7, 7) };
        rebounder.mark = null; rebounder.tx = spotR.x; rebounder.ty = spotR.y; rebounder.speed = RUN * 1.3;
        throwBall(M, { x: M.ball.x, y: M.ball.y, z: Math.max(9, M.ball.z) }, { x: spotR.x, y: spotR.y, z: 7.5 }, 0.75, 4,
          { side: team, i: M.dots[team].indexOf(rebounder) });
      },
      tick(M, t) { if (rebounder) { rebounder.pose = M.ball.flight && M.ball.flight.t > 0.4 ? { anim: 'jumpshot', frame: 3 } : null; rebounder.lift = rebounder.pose ? 1.5 : 0; } },
      done(M, t) { return !M.ball.flight && t > 0.4; },
      exit(M) { if (rebounder) { rebounder.pose = null; rebounder.lift = 0; rebounder.speed = RUN; } },
    };
  }
  function freeThrowSetup(side, i) {
    return {
      enter(M) {
        const hx = hoopX(side), dir = dirOf(side), shooter = M.dots[side][i];
        giveBall(M, side, i);
        shooter.mark = null; shooter.tx = hx - dir * 15; shooter.ty = 25;
        let k = 0;
        M.dots.us.concat(M.dots.them).forEach(d => {
          if (d === shooter) return;
          d.mark = null; const slot = k++, lane = slot % 2 ? 31.5 : 18.5;
          if (slot < 6) { d.tx = hx - dir * (5 + Math.floor(slot / 2) * 3.5); d.ty = lane; } else { d.tx = hx - dir * 24; d.ty = 25 + (slot - 7) * 8; }
        });
      },
      done(M, t) { return t > 0.7 && (M.dots.us.concat(M.dots.them).every(d => !d.moving) || t > 2.6); },
    };
  }
  function returnBall(side, i) { // ref bounces the ball back to the free-throw shooter
    return {
      enter(M) { const hx = hoopX(side), d = M.dots[side][i]; throwBall(M, { x: hx - dirOf(side) * 3, y: 25, z: 1 }, { x: d.x, y: d.y, z: 4 }, 0.6, 1, { side, i }, d); },
      done(M, t) { return !M.ball.flight && t > 0.3; },
    };
  }
  function whistle() {
    return {
      enter(M) { M.dots.us.concat(M.dots.them).forEach(d => { d.tx = d.x; d.ty = d.y; d.mark = null; }); if (M.hooks) M.hooks.resolve(); },
      done(M, t) { return t > 1.2; },
    };
  }

  // ----- build a possession from the sim's event -----
  function build(M, ev, on) {
    const side = ev.type === 'injury' ? 'us' : ev.side, off = M.dots[side];
    if (ev.type === 'injury') return [whistle()];
    const idxOf = id => Math.max(0, on.findIndex(x => x.p.id === id)) % 5;
    const steps = [fetch(side), bringUp(side)];
    const shooter = side === 'us' && ev.who ? idxOf(ev.who) : Math.floor(Math.random() * 5);
    const swing = (finalTo, steal) => {
      const n = ev.quick ? 0 : Math.random() < 0.35 ? 2 : 1; // one or two swing passes before the action; none on a quick shot
      let last = -1;
      for (let k = 0; k < n; k++) { let t; do { t = Math.floor(Math.random() * 5); } while (t === last || t === finalTo); steps.push(pass(side, t)); last = t; }
      steps.push(pass(side, finalTo, steal));
    };
    if (ev.type === 'to') { swing(Math.floor(Math.random() * 5), true); steps.push(breakaway(other(side))); return steps; }
    if (ev.type === 'ft') {
      swing(shooter);
      const pts = ev.pts || 0;
      steps.push(freeThrowSetup(side, shooter), shoot(side, shooter, 'ft', pts >= 1 ? 'made' : 'miss'), returnBall(side, shooter),
        shoot(side, shooter, 'ft', pts >= 2 ? 'made' : 'miss'), outcome(side, pts >= 2, true));
      return steps;
    }
    const hx = hoopX(side), dir = dirOf(side), three = ev.type === '3';
    const putback = /puts it back|tips it back/.test(ev.text || '');
    const blocked = /Blocked/.test(ev.text || '');
    const inside = /drive|paint|layup|inside|puts it back|tips/.test(ev.text || '');
    if (putback) {
      const first = (shooter + 1 + Math.floor(Math.random() * 4)) % 5;
      swing(first);
      steps.push(shoot(side, first, 'jumper', 'miss'), outcome(side, false, false, { side, i: shooter }), shoot(side, shooter, 'jumper', 'made'), outcome(side, true, true));
      return steps;
    }
    swing(shooter);
    if (three) {
      const ang = Math.atan2(off[shooter].y - 25, (off[shooter].x - hx) * -dir) || 0;
      steps.push(moveTo(side, shooter, { x: hx - dir * Math.cos(ang) * 22.5, y: 25 + Math.sin(ang) * 22.5 }, 1.5));
      steps.push(shoot(side, shooter, 'three', ev.made ? 'made' : 'miss'));
    } else if (inside || blocked) {
      const p = on[shooter] && on[shooter].p, big = side === 'them' ? Math.random() < 0.3 : p && p.pos !== 'G' && p.ath > 50;
      const dunk = ev.made && big && Math.random() < 0.55;
      steps.push(moveTo(side, shooter, { x: hx - dir * (dunk ? 2.5 : 6), y: 25 + rnd(-3, 3) }, 2.5));
      steps.push(shoot(side, shooter, dunk ? 'dunk' : 'jumper', blocked ? 'blocked' : ev.made ? 'made' : 'miss'));
      if (dunk) steps[steps.length - 1].dunk = true;
    } else {
      steps.push(moveTo(side, shooter, { x: hx - dir * rnd(11, 15), y: 25 + rnd(-9, 9) }, 2));
      steps.push(shoot(side, shooter, 'jumper', ev.made ? 'made' : 'miss'));
    }
    steps.push(outcome(side, !!ev.made, true));
    return steps;
  }

  function start(M, ev, on, hooks) {
    M.hooks = hooks;
    const steps = build(M, ev, on);
    M.script = { ev, steps, k: 0, t: 0 };
    M.dunk = steps.some(s => s.dunk);
    if (steps[0].enter) steps[0].enter(M);
  }
  // Advance one frame. Returns true when the possession has finished.
  function update(M, dt) {
    move(M, dt);
    const sc = M.script; if (!sc) return true;
    const st = sc.steps[sc.k];
    sc.t += dt;
    if (st.tick) st.tick(M, sc.t, dt);
    if (st.done(M, sc.t)) {
      if (st.exit) st.exit(M);
      sc.k++; sc.t = 0;
      if (sc.k >= sc.steps.length) { M.script = null; return true; }
      const n = sc.steps[sc.k]; if (n.enter) n.enter(M);
    }
    return false;
  }

  // Which sprite animation a player shows right now.
  function animOf(M, side, i) {
    const d = M.dots[side][i];
    if (d.pose) return d.pose;
    const h = M.ball.holder, has = h && h.side === side && h.i === i;
    if (has) return { anim: d.moving ? 'run_dribble' : 'dribble' };
    if (d.moving) return { anim: 'run' };
    const offense = M.script ? (M.script.ev.side === side || (M.script.ev.type === 'injury' && side === 'us')) : h && h.side === side;
    return { anim: offense ? 'idle' : 'defense' };
  }
  // Ball is drawn separately only when nobody is holding it (sprites carry it in dribble/shot/pass frames).
  function looseBall(M) {
    if (M.ball.holder) return null;
    return { x: M.ball.x, y: M.ball.y, z: M.ball.z };
  }

  FC.Choreo = { init, start, update, animOf, looseBall, ballPos, hoopX };
})(globalThis.FC);
