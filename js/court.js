/* Court renderer: a broadcast-angle court in a high-school gym (block wall, high windows, rafters),
   animated "Pixel Baller" sprites (CC-BY 4.0, Eric Lamb), particles and callouts.
   match.js decides WHAT happens; this file decides how it looks. */
(function (FC) {
  'use strict';
  const W = 960, H = 600, HORIZON = 178;
  const FAR_Y = 236, NEAR_Y = 580, CX = 480;
  // zoom 1 = the close broadcast view used in games (court wider than the screen, camera pans); the title uses a wider shot
  let FAR_HW = 470, NEAR_HW = 700;
  const setZoom = z => { FAR_HW = 470 * z; NEAR_HW = 700 * z; };
  const PINK = '#ff2ea6', CYAN = '#2de2ff';
  const font = (px, fam) => `${Math.round(px * 0.62)}px ${fam || "'Press Start 2P', monospace"}`; // pixel face runs wide, so sizes scale down

  // Court feet (x 0..84 along the length, y 0..50 from the far sideline, z = height) -> screen.
  function proj(x, y, z) {
    const t = Math.max(-0.2, Math.min(1.2, y / 50));
    const hw = FAR_HW + (NEAR_HW - FAR_HW) * t, ppf = hw * 2 / 84;
    return [CX + (x / 84 - 0.5) * 2 * hw, FAR_Y + (NEAR_Y - FAR_Y) * t - (z || 0) * ppf, ppf, t];
  }

  // ----- Sprites: 1x sheets, 80x140 cells, 9 columns; rows in this order -----
  const ANIMS = { dribble: [0, 6, 10], jumpshot: [1, 9, 12], run: [2, 6, 12], run_dribble: [3, 6, 12], defense: [4, 2, 4], pass: [5, 3, 10], idle: [6, 2, 3] };
  const SKINS = ['light', 'light', 'medium', 'dark', 'dark'];
  const sheets = {};
  const sheetSrc = (uniform, skin) => `assets/pixelballer/baller_${uniform}_${skin}_1x.png`;
  function sheet(uniform, skin) {
    const k = uniform + skin;
    if (!sheets[k]) { const im = new Image(); im.src = sheetSrc(uniform, skin); sheets[k] = im; }
    return sheets[k];
  }
  const skinOf = look => SKINS[(look && look.skin) || 0];

  // Draw one player standing at court position (x, y). anim/time pick the frame; flip mirrors.
  function player(c, x, y, o) {
    const [sx, sy, ppf] = proj(x, y), s = ppf * 0.088 * (o.scale || 1), im = sheet(o.uniform, o.skin), lift = (o.lift || 0) * ppf;
    const a = ANIMS[o.anim] || ANIMS.idle, f = o.frame != null ? Math.min(a[1] - 1, o.frame) : Math.floor(o.time * a[2]) % a[1];
    const w = 80 * s, h = 140 * s, m = s * 1.6;
    c.fillStyle = 'rgba(10,0,25,.45)'; c.beginPath(); c.ellipse(sx, sy, 18 * m, 6 * m, 0, 0, Math.PI * 2); c.fill();
    if (o.fire) { c.save(); c.shadowColor = '#ff9a3d'; c.shadowBlur = 24; c.fillStyle = 'rgba(255,150,40,.35)'; c.beginPath(); c.ellipse(sx, sy - h * 0.45, w * 0.5, h * 0.55, 0, 0, Math.PI * 2); c.fill(); c.restore(); }
    // team marker on the floor: ring = yours, square = opponent (shape cue, not only color)
    if (!o.bench) { c.strokeStyle = o.mine ? PINK : CYAN; c.lineWidth = 2; c.beginPath();
    if (o.mine) c.ellipse(sx, sy, 22 * m, 8 * m, 0, 0, Math.PI * 2); else c.rect(sx - 20 * m, sy - 7 * m, 40 * m, 14 * m);
    c.stroke(); }
    if (im.complete && im.naturalWidth) {
      c.save(); c.imageSmoothingEnabled = false; c.translate(sx, sy);
      if (o.flip) c.scale(-1, 1);
      c.drawImage(im, f * 80, a[0] * 140, 80, 140, -w / 2, -h + 4 * s - lift, w, h);
      c.restore();
    }
    if (o.num !== '' && o.num != null) { // number on the blank chest
      c.font = font(Math.max(6, Math.round(9 * s)), "'Press Start 2P', monospace"); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = o.numColor || '#1a1a2e'; c.fillText(o.num, sx + (o.flip ? 1 : -1) * s, sy - h + 62 * s - lift);
    }
  }
  function ball(c, x, y, z, spin) {
    const [sx, sy, ppf] = proj(x, y, 0), r = Math.max(3, ppf * 0.75);
    c.fillStyle = 'rgba(10,0,25,.4)'; c.beginPath(); c.ellipse(sx, sy, r, r * 0.4, 0, 0, Math.PI * 2); c.fill();
    c.save(); c.translate(sx, sy - (z || 0) * ppf); c.rotate(spin || 0);
    c.fillStyle = '#e8762b'; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#4a1d08'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.moveTo(-r, 0); c.lineTo(r, 0); c.moveTo(0, -r); c.lineTo(0, r); c.stroke();
    c.restore();
  }

  // ----- Crowd: bleachers along the far sideline -----
  const SKINC = ['#f3cfae', '#dcaa80', '#b47c52', '#80563a', '#4f3424'];
  function makeCrowd(rng, homeColor, awayColor, home) {
    const fans = [];
    for (let row = 0; row < 3; row++) for (let i = 0; i < 124; i++) {
      const r = rng(), shirt = r < (home ? 0.5 : 0.2) ? homeColor : r < 0.7 ? awayColor : [PINK, CYAN, '#ffe27a', '#7a3cff'][Math.floor(rng() * 4)];
      fans.push({ x: -90 + i * 9.2 + (row % 2) * 4.6, y: FAR_Y - 12 - row * 11, shirt, skin: SKINC[Math.floor(rng() * 5)], ph: rng() * 6,
        side: shirt === homeColor ? 'us' : shirt === awayColor ? 'them' : 'n', empty: rng() < 0.07 });
    }
    return { fans, cheer: { us: 0, them: 0 } };
  }
  function drawStands(c, crowd, t, still) {
    c.fillStyle = '#1d0b3a'; c.beginPath(); c.moveTo(-100, FAR_Y - 4); c.lineTo(1060, FAR_Y - 4); c.lineTo(1060, FAR_Y - 46); c.lineTo(-100, FAR_Y - 46); c.closePath(); c.fill();
    c.strokeStyle = PINK; c.lineWidth = 1.5; c.stroke();
    for (const f of crowd.fans) {
      if (f.empty) continue;
      const ch = crowd.cheer[f.side] || 0, jump = still ? 0 : Math.max(0, Math.sin(t * 14 + f.ph)) * 4 * ch;
      c.fillStyle = f.shirt; c.fillRect(f.x - 3, f.y - jump, 6, 6);
      c.fillStyle = f.skin; c.fillRect(f.x - 2, f.y - 4 - jump, 4, 4);
      if (ch > 0.4 && !still && (f.ph * 10 | 0) % 3 === 0) { c.fillRect(f.x - 4, f.y - 8 - jump, 1, 4); c.fillRect(f.x + 3, f.y - 8 - jump, 1, 4); }
    }
  }

  // ----- High-school gym backdrop: block wall, high windows on the night, rafters, school-colour stripe -----
  function drawSky(c, t, still, contrast, pan) {
    if (contrast) { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); return; }
    c.fillStyle = '#1b1446'; c.fillRect(0, 0, W, HORIZON);
    c.save(); c.translate(-(pan || 0) * 0.3, 0);
    const L = -260, R = W + 260;
    // painted cinder block: staggered rows with mortar lines
    c.fillStyle = '#0f0b30';
    for (let y = 26, r = 0; y < HORIZON; y += 14, r++) {
      c.fillRect(L, y, R - L, 2);
      for (let x = L + (r % 2) * 22; x < R; x += 44) c.fillRect(x, y, 2, 14);
    }
    // high windows: night sky, mullions, a few stars
    for (const wx of [-170, 270, 690, 1130]) {
      c.fillStyle = '#070a24'; c.fillRect(wx - 6, 44, 132, 78);
      c.fillStyle = '#16245e'; c.fillRect(wx, 50, 120, 66);
      c.fillStyle = '#2a3c86'; c.fillRect(wx, 50, 120, 10);
      c.fillStyle = '#fff'; for (let i = 0; i < 6; i++) c.fillRect(wx + 8 + ((i * 47 + wx) % 104), 62 + ((i * 29) % 46), 2, 2);
      c.fillStyle = '#070a24'; c.fillRect(wx + 38, 50, 4, 66); c.fillRect(wx + 78, 50, 4, 66); c.fillRect(wx, 81, 120, 4);
      c.fillStyle = '#4d66e0'; c.fillRect(wx - 6, 122, 132, 4);
    }
    // school-colour stripe painted along the wall, then the padded lower wall
    c.fillStyle = PINK; c.fillRect(L, 140, R - L, 8);
    c.fillStyle = CYAN; c.fillRect(L, 152, R - L, 4);
    c.fillStyle = '#120d36'; c.fillRect(L, 160, R - L, HORIZON - 160);
    // rafters: steel trusses and caged lamps
    c.fillStyle = '#05061a'; c.fillRect(L, 0, R - L, 22);
    c.strokeStyle = '#2a2f6a'; c.lineWidth = 2; c.beginPath();
    for (let x = L; x < R; x += 48) { c.moveTo(x, 4); c.lineTo(x + 24, 20); c.lineTo(x + 48, 4); }
    c.moveTo(L, 4); c.lineTo(R, 4); c.moveTo(L, 20); c.lineTo(R, 20); c.stroke();
    for (let x = L + 60; x < R; x += 180) { c.fillStyle = '#2a2f6a'; c.fillRect(x - 1, 20, 2, 8); c.fillStyle = '#ffe9a8'; c.fillRect(x - 8, 28, 16, 5); }
    c.restore();
    // floor beyond the court: dark varnished boards
    c.fillStyle = '#2a1a2e'; c.fillRect(0, HORIZON, W, H - HORIZON);
    c.fillStyle = '#21142a'; for (let y = HORIZON + 6, k = 0; y < H; y += 6 + k++) c.fillRect(0, y, W, 2);
  }

  function poly(c, pts) { c.beginPath(); pts.forEach(([x, y, z], i) => { const p = proj(x, y, z); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); }
  const arcPts = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });

  function drawCourt(c, o) {
    const hc = o.contrast;
    poly(c, [[-3, -3], [87, -3], [87, 53], [-3, 53]]); c.closePath(); c.fillStyle = hc ? '#000' : '#2a0f4a'; c.fill();
    const fl = o.floor || 'classic', neon = fl === 'neon';
    poly(c, [[0, 0], [84, 0], [84, 50], [0, 50]]); c.closePath(); c.fillStyle = hc ? '#111' : { classic: '#d79a5a', dark: '#7b4a2b', neon: '#1a0a36' }[fl]; c.fill();
    if (neon && !hc) { c.save(); c.clip(); c.strokeStyle = 'rgba(45,226,255,.18)'; c.lineWidth = 1; for (let x = 0; x <= 84; x += 4) { poly(c, [[x, 0], [x, 50]]); c.stroke(); } for (let y = 0; y <= 50; y += 4) { poly(c, [[0, y], [84, y]]); c.stroke(); } c.restore(); }
    if (!hc && !neon) { c.save(); c.clip(); c.lineWidth = 2; for (let y = 0; y < 50; y += 1.25) { c.strokeStyle = (y / 1.25) % 2 ? 'rgba(110,50,15,.10)' : 'rgba(255,230,190,.07)'; poly(c, [[0, y], [84, y]]); c.stroke(); } c.restore(); }
    for (const [x0, col] of [[0, o.opp], [65, o.team]]) { poly(c, [[x0, 19], [x0 + 19, 19], [x0 + 19, 31], [x0, 31]]); c.closePath(); c.fillStyle = col; c.globalAlpha = 0.7; c.fill(); c.globalAlpha = 1; }
    poly(c, arcPts(42, 25, 6, 0, Math.PI * 2, 40)); c.fillStyle = o.team; c.fill();
    c.strokeStyle = hc ? '#fff' : neon ? '#ff8fd0' : '#fff6ea'; c.lineWidth = 2.5;
    if (!hc) { c.shadowColor = neon ? PINK : CYAN; c.shadowBlur = neon ? 12 : 6; }
    poly(c, [[0, 0], [84, 0], [84, 50], [0, 50], [0, 0]]); c.stroke();
    poly(c, [[42, 0], [42, 50]]); c.stroke();
    poly(c, arcPts(42, 25, 6, 0, Math.PI * 2, 40)); c.stroke();
    for (const [bx, d] of [[5.25, 1], [78.75, -1]]) {
      const base = d > 0 ? 0 : 84, a0 = d > 0 ? -Math.PI / 2 : Math.PI * 1.5, a1 = d > 0 ? Math.PI / 2 : Math.PI / 2;
      poly(c, [[base, 19], [base + d * 19, 19], [base + d * 19, 31], [base, 31]]); c.stroke();
      poly(c, arcPts(base + d * 19, 25, 6, 0, Math.PI * 2, 30)); c.stroke();
      poly(c, [[base, 25 - 19.75]].concat(arcPts(bx, 25, 19.75, a0, a1, 40), [[base, 25 + 19.75]])); c.stroke();
    }
    c.shadowBlur = 0;
    const [lx, ly, ppf] = proj(42, 25);
    c.save(); c.translate(lx, ly); c.scale(1, 0.55); c.font = font(Math.round(ppf * 6.5)); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(o.initial, 0, 2); c.restore();
    for (const [x, text] of [[21, o.school], [63, o.mascot]]) {
      const [tx, ty, pp] = proj(x, 25); c.save(); c.translate(tx, ty); c.scale(1, 0.5); c.globalAlpha = 0.3; c.font = font(Math.round(pp * 3.4)); c.fillStyle = o.team;
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(text).toUpperCase(), 0, 0); c.restore();
    }
  }

  // Hoop on a stanchion past the baseline. Returns the rim's screen point.
  function hoop(c, side) {
    const left = side === 'left', bx = left ? 5.25 : 78.75, bb = left ? 4 : 80, pole = left ? -2.5 : 86.5;
    c.strokeStyle = '#c9c9d6'; c.lineWidth = 4; poly(c, [[pole, 25, 0], [pole, 25, 13], [bb, 25, 13]]); c.stroke();
    poly(c, [[bb, 22, 9.5], [bb, 28, 9.5], [bb, 28, 13.5], [bb, 22, 13.5]]); c.closePath();
    c.fillStyle = 'rgba(220,235,255,.55)'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
    const [rx, ry, ppf] = proj(bx, 25, 10);
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1;
    for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(rx + k * ppf * 0.25, ry); c.lineTo(rx + k * ppf * 0.15, ry + ppf * 1.6); c.stroke(); }
    c.strokeStyle = '#ff5a1a'; c.lineWidth = 3; c.beginPath(); c.ellipse(rx, ry, ppf * 0.85, ppf * 0.3, 0, 0, Math.PI * 2); c.stroke();
    return [rx, ry];
  }

  // Courtside: banners over the stands, the scorer's table with the live score, both benches, shot clocks.
  function box(c, x0, x1, y, z0, z1, fill, edge) {
    poly(c, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]); c.closePath(); c.fillStyle = fill; c.fill();
    if (edge) { c.strokeStyle = edge; c.lineWidth = 1.5; c.stroke(); }
  }
  function courtside(c, o) {
    // championship banners hanging from the rafters (the school's own history)
    (o.banners || []).forEach((b, i) => {
      const x = [-30, 150, 810, 990][i]; if (x == null) return;
      c.fillStyle = b.color; c.beginPath(); c.moveTo(x - 34, 52); c.lineTo(x + 34, 52); c.lineTo(x + 34, 128); c.lineTo(x, 142); c.lineTo(x - 34, 128); c.closePath(); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = font(9); c.fillText(b.title.toUpperCase(), x, 76); c.font = font(16); c.fillText(String(b.year), x, 100);
      c.strokeStyle = '#9a8fb0'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 20, 52); c.lineTo(x - 20, 40); c.moveTo(x + 20, 52); c.lineTo(x + 20, 40); c.stroke();
    });
    // benches: chairs, then the players not on the floor standing in front of them
    for (const side of ['them', 'us']) {
      const x0 = side === 'us' ? 50 : 18, list = (o.bench && o.bench[side]) || [];
      box(c, x0, x0 + 16, -4.2, 0, 1.6, '#24113f', '#4a1e7e');
      list.slice(0, 5).forEach((p, i) => player(c, x0 + 1.5 + i * 3.2, -1.4, { scale: 0.68, uniform: p.uniform, skin: p.skin, anim: "idle", time: (o.t || 0) + i, bench: true, flip: side === 'them', num: '' }));
    }
    // scorer's table with the live score
    box(c, 36, 48, -2.4, 0, 2.6, '#0b0614', '#4a1e7e');
    const [lx, ly, ppf] = proj(42, -2.4, 1.3);
    c.font = font(Math.max(7, Math.round(ppf * 0.9)), "'Press Start 2P', monospace"); c.textAlign = 'center'; c.textBaseline = 'middle';
    const sc = o.score || [0, 0];
    c.fillStyle = PINK; c.fillText(`${sc[0]}`, lx - ppf * 3.2, ly); c.fillStyle = '#ffe27a'; c.fillText(o.clock || '', lx, ly); c.fillStyle = CYAN; c.fillText(`${sc[1]}`, lx + ppf * 3.2, ly);
  }
  function shotClock(c, side, value) { // on top of the backboard at the given end
    const bb = side === 'left' ? 4 : 80, [x, y, ppf] = proj(bb, 25, 14.6), w = ppf * 2.2, h = ppf * 1.2;
    c.fillStyle = '#0b0614'; c.fillRect(x - w / 2, y - h / 2, w, h); c.strokeStyle = '#d5dbe4'; c.lineWidth = 1; c.strokeRect(x - w / 2, y - h / 2, w, h);
    c.font = font(Math.round(h * 0.6), "'Press Start 2P', monospace"); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = value == null ? '#4a1e7e' : value <= 5 ? '#ff5a3d' : '#ffb347'; c.fillText(value == null ? '--' : String(value), x, y + 1);
  }

  // Neon sign over the stands (school name in the pixel face).
  function sign(c, text, t, still) {
    const on = still || Math.sin(t * 1.3) > -0.97;
    c.save(); c.font = font(30); c.textAlign = 'center'; c.textBaseline = 'middle';
    if (on) { c.shadowColor = PINK; c.shadowBlur = 20; }
    c.fillStyle = on ? '#ffe6f6' : '#7a3a66'; c.fillText(String(text).toUpperCase(), CX, 34);
    c.restore();
  }

  // ----- Particles, callouts, shake -----
  let parts = [], calls = [], shake = 0;
  function burst(x, y, n, colors, kind) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = (kind === 'confetti' ? 120 : 200) * (0.4 + Math.random());
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'confetti' ? 120 : 0), life: 1, kind, c: colors[i % colors.length], r: kind === 'confetti' ? 3 + Math.random() * 3 : 2 + Math.random() * 2, rot: Math.random() * 6 });
    }
  }
  const ring = (x, y, color) => parts.push({ x, y, life: 1, kind: 'ring', c: color, r: 6 });
  const callout = (text, x, y, color, big) => calls.push({ text, x, y, c: color, t: 0, big });
  const kick = n => { shake = Math.max(shake, n); };
  function tick(dt) {
    for (const p of parts) {
      p.life -= dt * (p.kind === 'confetti' ? 0.55 : p.kind === 'ring' ? 1.8 : 1.6);
      if (p.kind === 'ring') { p.r += dt * 70; continue; }
      p.vy += (p.kind === 'confetti' ? 260 : 60) * dt; p.vx *= 0.98; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 8;
    }
    parts = parts.filter(p => p.life > 0);
    calls.forEach(x => { x.t += dt; }); calls = calls.filter(x => x.t < 1.6);
    shake = Math.max(0, shake - dt * 3);
  }
  function drawFx(c) {
    for (const p of parts) {
      c.globalAlpha = Math.max(0, Math.min(1, p.life));
      if (p.kind === 'ring') { c.strokeStyle = p.c; c.lineWidth = 3; c.beginPath(); c.ellipse(p.x, p.y, p.r, p.r * 0.4, 0, 0, Math.PI * 2); c.stroke(); }
      else if (p.kind === 'confetti') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.c; c.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); c.restore(); }
      else { c.fillStyle = p.c; c.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r); }
    }
    c.globalAlpha = 1;
    for (const k of calls) {
      const pop = k.t < 0.15 ? 0.5 + k.t / 0.15 * 0.75 : k.t < 0.3 ? 1.25 - (k.t - 0.15) / 0.15 * 0.25 : 1;
      c.save(); c.globalAlpha = Math.min(1, (1.6 - k.t) / 0.4); c.translate(k.x, k.y - k.t * 14); c.scale(pop, pop); c.transform(1, 0, -0.18, 1, 0, 0);
      c.font = font(k.big ? 46 : 30); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 8; c.strokeStyle = '#12002a'; c.strokeText(k.text, 0, 0);
      const g = c.createLinearGradient(0, -20, 0, 20); g.addColorStop(0, '#fff'); g.addColorStop(0.5, k.c); g.addColorStop(0.52, '#fff'); g.addColorStop(1, k.c);
      c.shadowColor = k.c; c.shadowBlur = 18; c.fillStyle = g; c.fillText(k.text, 0, 0); c.restore();
    }
  }

  // Title-screen attract mode: two teams knock the ball around in the gym.
  function attract(canvas, uniform) {
    const c = canvas.getContext('2d'), still = document.documentElement.classList.contains('still');
    setZoom(0.68);
    const rng = FC.makeRng(7), opp = FC.uniformFor('#2f63d6', uniform).uniform, crowd = makeCrowd(rng, PINK, CYAN, true);
    const bots = [...Array(6)].map((_, i) => ({ x: 20 + rng() * 44, y: 8 + rng() * 34, tx: 30, ty: 25, mine: i % 2 === 0, skin: SKINS[i % 5] }));
    let holder = 0, last = performance.now(), t = 0, nextPass = 1, bp = { x: 42, y: 25, z: -1 }, from = null, k = 1;
    const loop = now => {
      if (!canvas.isConnected) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      if (!still) {
        bots.forEach(b => { if (Math.hypot(b.tx - b.x, b.ty - b.y) < 1) { b.tx = 10 + rng() * 64; b.ty = 6 + rng() * 38; } b.vx = (b.tx - b.x) * dt * 0.6; b.x += b.vx; b.y += (b.ty - b.y) * dt * 0.6; });
        nextPass -= dt;
        if (nextPass < 0) { from = { x: bp.x, y: bp.y }; holder = (holder + 1 + Math.floor(rng() * 4)) % 6; k = 0; nextPass = 1.8; crowd.cheer.us = 0.6; }
        crowd.cheer.us = Math.max(0, crowd.cheer.us - dt * 0.6); k = Math.min(1, k + dt * 1.6);
        const h = bots[holder]; bp = from && k < 1 ? { x: from.x + (h.x - from.x) * k, y: from.y + (h.y - from.y) * k, z: 4 + Math.sin(k * Math.PI) * 3 } : { x: h.x, y: h.y, z: -1 };
      }
      drawSky(c, t, still); drawCourt(c, { team: PINK, opp: CYAN, initial: '★', school: 'Full Court', mascot: 'Road to State' });
      drawStands(c, crowd, t, still); sign(c, 'Full Court', t, still);
      hoop(c, 'left'); hoop(c, 'right');
      bots.slice().sort((a, b) => a.y - b.y).forEach((b, i) => {
        const has = bots[holder] === b && bp.z < 0, moving = Math.abs(b.vx || 0) > 0.002;
        player(c, b.x, b.y, { uniform: b.mine ? uniform : opp, skin: b.skin, mine: b.mine, time: t + i, flip: (b.vx || 0) < 0, anim: has ? (moving ? 'run_dribble' : 'dribble') : moving ? 'run' : 'idle', num: '' });
      });
      if (bp.z >= 0) ball(c, bp.x, bp.y, bp.z, t * 6);
      if (!still) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // Warm the image cache before tip-off so nobody pops in a frame late.
  const preload = uniform => SKINS.forEach(k => sheet(uniform, k));
  FC.Court = { courtside, shotClock, setZoom, preload, W, H, proj, ANIMS, skinOf, sheetSrc, player, ball, makeCrowd, drawStands, drawSky, drawCourt, hoop, sign,
    burst, ring, callout, kick, tick, drawFx, attract, shake: () => shake, reset: () => { parts = []; calls = []; shake = 0; } };
})(globalThis.FC);
