/* All sound is synthesized live with the Web Audio API: no audio files, nothing copyrighted. */
(function (FC) {
  'use strict';
  let ctx = null, master = null, musicGain = null, musicTimer = null, volume = 0.6, musicOn = true;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.35; musicGain.connect(master);
    return true;
  }

  function tone(freq, dur, type, gain, when, slideTo, out) {
    if (!ctx) return;
    const t = ctx.currentTime + (when || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain || 0.2, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out || master); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }

  let noiseBuf = null;
  function noise(dur, freq, gain, when, kind, attack, out) {
    if (!ctx) return;
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime + (when || 0);
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; f.type = kind || 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + (attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(out || master); src.start(t); src.stop(t + dur + 0.05);
  }

  const sfx = {
    click: () => tone(720, 0.05, 'triangle', 0.1),
    back: () => tone(480, 0.06, 'triangle', 0.1),
    swish: () => noise(0.28, 4200, 0.22, 0, 'highpass', 0.03),
    rim: () => { tone(330, 0.18, 'square', 0.06); tone(495, 0.12, 'square', 0.04, 0.04); },
    steal: () => { tone(260, 0.08, 'square', 0.08); tone(390, 0.1, 'square', 0.08, 0.07); },
    whistle: () => {
      if (!ctx) return;
      const o = tone(2600, 0.45, 'sine', 0.12), lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 28; lg.gain.value = 120; lfo.connect(lg); lg.connect(o.frequency);
      lfo.start(); lfo.stop(ctx.currentTime + 0.5);
    },
    buzzer: () => { tone(170, 0.9, 'sawtooth', 0.12); tone(173, 0.9, 'square', 0.06); },
    cheer: () => { noise(1.4, 1100, 0.18, 0, 'bandpass', 0.25); noise(1.1, 2400, 0.08, 0.1, 'bandpass', 0.3); },
    groan: () => tone(260, 0.5, 'sawtooth', 0.05, 0, 150),
    good: () => [523, 659, 784].forEach((f, i) => tone(f, 0.18, 'triangle', 0.12, i * 0.08)),
    bad: () => [440, 370, 311].forEach((f, i) => tone(f, 0.2, 'triangle', 0.1, i * 0.1)),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.13, i * 0.12)),
  };

  // Simple original title loop: bass line + chord stabs + hi-hat, scheduled ahead with setInterval.
  const BASS = [110, 110, 131, 131, 147, 147, 98, 123];
  const CHORDS = [[220, 277, 330], [262, 330, 392], [294, 370, 440], [196, 247, 294]];
  function startMusic() {
    if (!musicOn || musicTimer || !init()) return;
    let step = 0;
    const beat = 60 / 104 / 2; // eighth notes at 104 bpm
    let next = ctx.currentTime + 0.1;
    musicTimer = setInterval(() => {
      while (next < ctx.currentTime + 0.3) {
        const w = next - ctx.currentTime, bar = Math.floor(step / 8) % 4;
        if (step % 2 === 0) tone(BASS[(step / 2) % 8] / 2, beat * 1.8, 'triangle', 0.25, w, null, musicGain);
        if (step % 8 === 0 || step % 8 === 3 || step % 8 === 6) CHORDS[bar].forEach(f => tone(f, beat * 1.2, 'square', 0.025, w, null, musicGain));
        noise(0.04, 8000, step % 2 ? 0.03 : 0.06, w, 'highpass', 0.002, musicGain);
        if (step % 4 === 2) noise(0.12, 1800, 0.07, w, 'bandpass', 0.003, musicGain);
        step++; next += beat;
      }
    }, 60);
  }
  function stopMusic() { clearInterval(musicTimer); musicTimer = null; }

  FC.Audio = {
    init,
    play: name => { if (volume > 0 && init() && sfx[name]) sfx[name](); },
    setVolume: v => { volume = v; if (master) master.gain.value = v; },
    setMusic: on => { musicOn = on; if (!on) stopMusic(); },
    startMusic, stopMusic,
  };
})(globalThis.FC);
