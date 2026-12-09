/* Pingo: Fúria de Bolso — músicas e efeitos originais, sintetizados no navegador */
(function () {
  'use strict';
  const PG = window.PG;
  const A = (PG.audio = {
    ctx: null,
    musicOn: PG.store.get('music', true),
    sfxOn: PG.store.get('sfx', true),
    song: null,
    wanted: null,
  });

  A.unlock = function () {
    if (!A.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { A.ctx = new AC(); } catch (e) { return; }
      const c = A.ctx;
      A.master = c.createGain(); A.master.gain.value = 0.85; A.master.connect(c.destination);
      A.mus = c.createGain(); A.mus.gain.value = A.musicOn ? 0.3 : 0; A.mus.connect(A.master);
      A.sfx = c.createGain(); A.sfx.gain.value = A.sfxOn ? 0.62 : 0; A.sfx.connect(A.master);
      const len = c.sampleRate;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      A.noiseBuf = buf;
      if (A.wanted) A.playSong(A.wanted, true);
    }
    if (A.ctx.state === 'suspended') A.ctx.resume().catch(() => {});
  };
  A.setMusic = function (on) {
    A.musicOn = on; PG.store.set('music', on);
    if (A.mus) A.mus.gain.setTargetAtTime(on ? 0.3 : 0, A.ctx.currentTime, 0.05);
  };
  A.setSfx = function (on) {
    A.sfxOn = on; PG.store.set('sfx', on);
    if (A.sfx) A.sfx.gain.setTargetAtTime(on ? 0.62 : 0, A.ctx.currentTime, 0.05);
  };
  A.suspend = function () { if (A.ctx && A.ctx.state === 'running') A.ctx.suspend().catch(() => {}); };
  A.resume = function () { if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume().catch(() => {}); };

  /* ---------- blocos de síntese ---------- */
  function tone(o) {
    const c = A.ctx; if (!c) return;
    const t = o.t != null ? o.t : c.currentTime;
    const osc = c.createOscillator();
    osc.type = o.type || 'square';
    osc.frequency.setValueAtTime(o.f0, t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + (o.slide || o.dur));
    const g = c.createGain();
    const v = o.gain != null ? o.gain : 0.3;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    let node = osc;
    if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; node.connect(f); node = f; }
    node.connect(g);
    g.connect(o.dest || A.sfx);
    osc.start(t); osc.stop(t + o.dur + 0.05);
  }
  function noise(o) {
    const c = A.ctx; if (!c || !A.noiseBuf) return;
    const t = o.t != null ? o.t : c.currentTime;
    const src = c.createBufferSource();
    src.buffer = A.noiseBuf;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = o.filter || 'lowpass';
    f.frequency.setValueAtTime(o.f0 || 1000, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    f.Q.value = o.q || 0.8;
    const g = c.createGain();
    const v = o.gain != null ? o.gain : 0.3;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(f); f.connect(g); g.connect(o.dest || A.sfx);
    src.start(t, Math.random() * 0.5); src.stop(t + o.dur + 0.05);
  }
  const midiF = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function noteMidi(s) {
    const m = /^([A-G])(#|b)?(-?\d)$/.exec(s);
    if (!m) return null;
    return 12 * (parseInt(m[3], 10) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  }

  /* ---------- efeitos ---------- */
  const S = {
    jump() { tone({ type: 'square', f0: 320, f1: 720, dur: 0.14, gain: 0.16, lp: 2600 }); },
    bark() {
      const t = A.ctx.currentTime;
      tone({ type: 'sawtooth', f0: 560, f1: 230, dur: 0.16, gain: 0.32, lp: 1800, t });
      noise({ filter: 'bandpass', f0: 1300, f1: 600, q: 1.4, dur: 0.12, gain: 0.35, t });
      tone({ type: 'square', f0: 820, f1: 380, dur: 0.07, gain: 0.12, lp: 2400, t });
    },
    bone() {
      const t = A.ctx.currentTime;
      tone({ type: 'triangle', f0: 1046, dur: 0.07, gain: 0.22, t });
      tone({ type: 'triangle', f0: 1568, dur: 0.1, gain: 0.2, t: t + 0.05 });
    },
    box() {
      const t = A.ctx.currentTime;
      noise({ filter: 'lowpass', f0: 2400, f1: 300, dur: 0.18, gain: 0.45, t });
      tone({ type: 'sine', f0: 160, f1: 60, dur: 0.14, gain: 0.35, t });
    },
    collar() {
      const t = A.ctx.currentTime;
      [880, 1108, 1318, 1760].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.16, gain: 0.18, t: t + i * 0.06 }));
    },
    fury() {
      const t = A.ctx.currentTime;
      tone({ type: 'sawtooth', f0: 220, f1: 1760, dur: 0.6, gain: 0.18, lp: 3000, t });
      [523, 659, 784, 1046].forEach((f, i) => tone({ type: 'square', f0: f, dur: 0.25, gain: 0.1, lp: 3000, t: t + 0.3 + i * 0.05 }));
    },
    hurt() { tone({ type: 'square', f0: 480, f1: 130, dur: 0.32, gain: 0.2, lp: 2000 }); },
    die() {
      const t = A.ctx.currentTime;
      [659, 587, 494, 392, 262].forEach((f, i) => tone({ type: 'square', f0: f, dur: 0.16, gain: 0.15, lp: 2200, t: t + i * 0.11 }));
    },
    stomp() {
      const t = A.ctx.currentTime;
      tone({ type: 'sine', f0: 140, f1: 40, dur: 0.22, gain: 0.5, t });
      noise({ filter: 'lowpass', f0: 900, f1: 120, dur: 0.22, gain: 0.4, t });
    },
    enemy() { tone({ type: 'square', f0: 900, f1: 180, dur: 0.16, gain: 0.16, lp: 2600 }); },
    boing() {
      const t = A.ctx.currentTime;
      tone({ type: 'sine', f0: 180, f1: 820, dur: 0.28, gain: 0.32, t });
      tone({ type: 'triangle', f0: 260, f1: 1100, dur: 0.22, gain: 0.12, t });
    },
    checkpoint() {
      const t = A.ctx.currentTime;
      [523, 659, 784, 1046].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.22, gain: 0.2, t: t + i * 0.08 }));
      noise({ filter: 'highpass', f0: 4000, dur: 0.5, gain: 0.08, t: t + 0.1 });
    },
    fizz() { noise({ filter: 'highpass', f0: 2500, f1: 7000, dur: 1.4, gain: 0.12, attack: 0.2 }); },
    splash() {
      const t = A.ctx.currentTime;
      noise({ filter: 'lowpass', f0: 3000, f1: 200, dur: 0.6, gain: 0.5, t });
      [900, 1200, 700, 1500].forEach((f, i) => tone({ type: 'sine', f0: f, f1: f * 1.6, dur: 0.08, gain: 0.08, t: t + 0.05 + i * 0.06 }));
    },
    life() {
      const t = A.ctx.currentTime;
      [659, 784, 1318, 1046, 1175, 1568].forEach((f, i) => tone({ type: 'square', f0: f, dur: 0.1, gain: 0.12, lp: 3200, t: t + i * 0.07 }));
    },
    click() { tone({ type: 'triangle', f0: 740, f1: 990, dur: 0.06, gain: 0.14 }); },
    count() { tone({ type: 'square', f0: 660, dur: 0.18, gain: 0.14, lp: 2400 }); },
    go() { tone({ type: 'square', f0: 1320, dur: 0.4, gain: 0.16, lp: 3000 }); },
    meow() {
      const t = A.ctx.currentTime;
      tone({ type: 'sawtooth', f0: 520, f1: 900, slide: 0.18, dur: 0.45, gain: 0.2, lp: 1600, t });
      tone({ type: 'sawtooth', f0: 900, f1: 420, dur: 0.3, gain: 0.14, lp: 1400, t: t + 0.2 });
    },
    vacuum() { noise({ filter: 'bandpass', f0: 300, f1: 900, q: 2, dur: 1.0, gain: 0.25, attack: 0.15 }); },
    beep() { tone({ type: 'square', f0: 1480, dur: 0.07, gain: 0.08, lp: 3000 }); },
    laser() { tone({ type: 'sine', f0: 1800, f1: 2400, dur: 0.25, gain: 0.05 }); },
    bossHit() {
      const t = A.ctx.currentTime;
      tone({ type: 'square', f0: 220, f1: 70, dur: 0.4, gain: 0.3, lp: 1500, t });
      noise({ filter: 'lowpass', f0: 2000, f1: 200, dur: 0.4, gain: 0.4, t });
    },
    clang() { tone({ type: 'triangle', f0: 1200, f1: 1100, dur: 0.25, gain: 0.15 }); tone({ type: 'square', f0: 2400, dur: 0.06, gain: 0.05 }); },
    win() {
      const t = A.ctx.currentTime;
      const seq = [[523, 0], [659, 0.12], [784, 0.24], [1046, 0.36], [784, 0.52], [1046, 0.64]];
      seq.forEach(([f, d]) => tone({ type: 'square', f0: f, dur: 0.2, gain: 0.14, lp: 3200, t: t + d }));
      tone({ type: 'triangle', f0: 262, dur: 0.9, gain: 0.2, t: t + 0.64 });
    },
    lose() {
      const t = A.ctx.currentTime;
      [392, 370, 349, 330].forEach((f, i) => tone({ type: 'square', f0: f, dur: 0.3, gain: 0.12, lp: 1800, t: t + i * 0.22 }));
    },
    pee() {
      const t = A.ctx.currentTime;
      noise({ filter: 'bandpass', f0: 2600, f1: 1800, q: 2, dur: 0.75, gain: 0.07, attack: 0.08, t });
      [1568, 1760, 2093].forEach((f, i) => tone({ type: 'sine', f0: f, dur: 0.08, gain: 0.05, t: t + 0.15 + i * 0.18 }));
    },
    dig() {
      const t = A.ctx.currentTime;
      for (let i = 0; i < 5; i++) noise({ filter: 'lowpass', f0: 1400, f1: 400, dur: 0.09, gain: 0.3, t: t + i * 0.2 });
    },
    treasure() {
      const t = A.ctx.currentTime;
      [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.22, gain: 0.16, t: t + i * 0.08 }));
      tone({ type: 'square', f0: 2093, dur: 0.5, gain: 0.05, lp: 4000, t: t + 0.5 });
      noise({ filter: 'highpass', f0: 5000, dur: 0.8, gain: 0.06, t: t + 0.4 });
    },
    crush() { tone({ type: 'sine', f0: 90, f1: 40, dur: 0.25, gain: 0.45 }); noise({ filter: 'lowpass', f0: 600, dur: 0.2, gain: 0.3 }); },
    growl() {
      const c = A.ctx, t = c.currentTime;
      const osc = c.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(92, t);
      osc.frequency.linearRampToValueAtTime(124, t + 0.22);
      osc.frequency.linearRampToValueAtTime(84, t + 0.58);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 760;
      const am = c.createGain(); am.gain.value = 0.55;
      const lfo = c.createOscillator(); lfo.frequency.value = 27;
      const lg = c.createGain(); lg.gain.value = 0.45;
      lfo.connect(lg); lg.connect(am.gain);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.42, t + 0.05);
      g.gain.setValueAtTime(0.42, t + 0.46);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
      osc.connect(f); f.connect(am); am.connect(g); g.connect(A.sfx);
      osc.start(t); osc.stop(t + 0.66); lfo.start(t); lfo.stop(t + 0.66);
      noise({ filter: 'bandpass', f0: 420, q: 1.3, dur: 0.56, gain: 0.16, attack: 0.04, t });
    },
    yelp() {
      const t = A.ctx.currentTime;
      tone({ type: 'sine', f0: 1500, f1: 900, dur: 0.14, gain: 0.2, t });
      tone({ type: 'sine', f0: 1350, f1: 760, dur: 0.12, gain: 0.13, t: t + 0.13 });
    },
    crunch() {
      const t = A.ctx.currentTime;
      for (let i = 0; i < 4; i++) noise({ filter: 'bandpass', f0: 1800 + i * 300, q: 1.5, dur: 0.05, gain: 0.3, t: t + i * 0.07 });
    },
    boost() {
      const t = A.ctx.currentTime;
      tone({ type: 'square', f0: 330, f1: 1320, dur: 0.32, gain: 0.12, lp: 3000, t: t + 0.1 });
      tone({ type: 'triangle', f0: 660, f1: 1760, dur: 0.28, gain: 0.12, t: t + 0.16 });
    },
    bite() {
      const t = A.ctx.currentTime;
      noise({ filter: 'highpass', f0: 2600, dur: 0.06, gain: 0.32, t });
      tone({ type: 'square', f0: 320, f1: 110, dur: 0.09, gain: 0.2, lp: 1600, t });
    },
    fault() {
      const t = A.ctx.currentTime;
      tone({ type: 'sawtooth', f0: 155, dur: 0.38, gain: 0.2, lp: 900, t });
      tone({ type: 'square', f0: 116, dur: 0.38, gain: 0.1, lp: 600, t });
    },
    clean() {
      const t = A.ctx.currentTime;
      tone({ type: 'triangle', f0: 1318, dur: 0.09, gain: 0.18, t });
      tone({ type: 'triangle', f0: 1760, dur: 0.14, gain: 0.16, t: t + 0.07 });
    },
    gate() {
      const t = A.ctx.currentTime;
      noise({ filter: 'bandpass', f0: 500, f1: 300, q: 3, dur: 0.5, gain: 0.18, t });
      [392, 523, 659, 784, 1046].forEach((f, i) => tone({ type: 'square', f0: f, dur: 0.18, gain: 0.11, lp: 3000, t: t + 0.12 + i * 0.07 }));
    },
    pop() {
      const t = A.ctx.currentTime;
      tone({ type: 'sine', f0: 260, f1: 980, dur: 0.12, gain: 0.26, t });
      noise({ filter: 'lowpass', f0: 1200, f1: 300, dur: 0.14, gain: 0.25, t });
    },
    squeak() {
      const t = A.ctx.currentTime;
      tone({ type: 'sine', f0: 1900, f1: 2500, dur: 0.08, gain: 0.12, t: t + 0.1 });
      tone({ type: 'sine', f0: 2100, f1: 2700, dur: 0.08, gain: 0.1, t: t + 0.22 });
    },
    escape() { tone({ type: 'triangle', f0: 950, f1: 260, dur: 0.45, gain: 0.16 }); },
    thunk() {
      const t = A.ctx.currentTime;
      tone({ type: 'sine', f0: 120, f1: 55, dur: 0.16, gain: 0.4, t });
      noise({ filter: 'lowpass', f0: 500, dur: 0.12, gain: 0.25, t });
    },
  };
  A.play = function (name) {
    if (!A.ctx || !A.sfxOn || !S[name]) return;
    try { S[name](); } catch (e) { /* efeito ignorado */ }
  };

  /* ---------- músicas (composições originais) ---------- */
  const SONGS = {
    title: {
      bpm: 118, lead: 'triangle', bass: 'triangle', lg: 0.2,
      chords: ['C3', 'A2', 'F2', 'G2'], bp: 'R...O...5...O...',
      lead1: 'E5 - G5 - C6 - - - B5 - A5 - G5 - - - A5 - E5 - C5 - E5 - A5 - B5 - C6 - - - C6 - A5 - F5 - A5 - C6 - D6 - C6 - A5 - B5 - - - G5 - - - D5 - G5 - B5 - - -',
      kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.',
    },
    casa: {
      bpm: 132, lead: 'square', bass: 'triangle', lg: 0.11,
      chords: ['F2', 'D2', 'A#1', 'C2', 'F2', 'D2', 'G2', 'C2'], bp: 'R.O.5.O.R.O.5.O.',
      lead1: 'A4 - C5 - F5 - C5 - A4 - C5 - D5 - C5 - D5 - F5 - A5 - F5 - D5 - - - E5 - F5 - D5 - - - F5 - D5 - Bb4 - - - C5 - D5 - E5 - G5 - C6 - - - Bb5 - A5 - G5 - - - F5 - A5 - C6 - A5 - F5 - A5 - G5 - F5 - A5 - - - F5 - D5 - F5 - A5 - D6 - - - Bb5 - A5 - G5 - F5 - D5 - - - G5 - - - E5 - - - G5 - - - C6 - - - . . . .',
      kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    },
    quintal: {
      bpm: 140, lead: 'square', bass: 'triangle', lg: 0.1,
      chords: ['G2', 'C3', 'G2', 'D2', 'G2', 'C3', 'D2', 'G2'], bp: 'R.5.R.5.R.5.R.5.',
      lead1: 'D5 - G5 - B5 - G5 - D5 - G5 - B5 - D6 - E6 - D6 - C6 - - - G5 - - - E5 - - - D5 - G5 - B5 - D6 - G6 - - - D6 - B5 - A5 - - - F#5 - D5 - F#5 - A5 - - - . . B5 - A5 - G5 - A5 - B5 - - - B5 - - - C6 - B5 - A5 - G5 - E5 - G5 - C6 - - - D6 - - - C6 - B5 - A5 - - - F#5 - - - G5 - - - B5 - D6 - G6 - - - . . . .',
      kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.',
    },
    cidade: {
      bpm: 116, lead: 'sawtooth', bass: 'square', lg: 0.08, lp: 2200,
      chords: ['A1', 'F1', 'C2', 'G1', 'A1', 'F1', 'G1', 'E1'], bp: 'R.R.O.R.R.R.O.5.',
      lead1: 'E5 - - - - - A5 - - - G5 - E5 - - - F5 - - - - - C6 - - - A5 - F5 - - - G5 - - - - - E5 - - - G5 - C6 - - - B5 - - - A5 - G5 - - - D5 - - - - - A5 - C6 - E6 - - - D6 - C6 - B5 - A5 - C6 - - - A5 - F5 - - - A5 - C6 - - - D6 - - - B5 - G5 - - - B5 - D6 - - - E6 - - - - - - - G#5 - - - B5 - - -',
      kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    },
    fabrica: {
      bpm: 124, lead: 'square', bass: 'sawtooth', lg: 0.09, lp: 2000,
      chords: ['E2', 'E2', 'C2', 'D2', 'E2', 'E2', 'C2', 'B1'], bp: 'R.RR.RO.R.RR.RO.',
      lead1: 'E5 . E5 . G5 . E5 . B5 - - - A5 - G5 - E5 . E5 . G5 . A5 . B5 - - - D6 - B5 - C6 - - - B5 - A5 - G5 - - - E5 - - - D5 - F#5 - A5 - D6 - - - C6 - A5 - - - E5 . E5 . G5 . E5 . B5 - - - A5 - G5 - E5 . G5 . B5 . E6 . D6 - - - B5 - - - C6 - B5 - A5 - G5 - E5 - - - - - - - B4 - D#5 - F#5 - B5 - - - - - - - . .',
      kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'xxx.xxx.xxx.xxx.',
    },
    boss: {
      bpm: 150, lead: 'square', bass: 'sawtooth', lg: 0.1, lp: 2200,
      chords: ['D2', 'A#1', 'G1', 'A1'], bp: 'RRO.RRO.RRO.RR5.',
      lead1: 'D5 . D5 . F5 . D5 . A5 - - - G#5 - A5 - Bb5 - A5 - G5 - F5 - D5 - - - F5 - - - G5 . G5 . Bb5 . G5 . D6 - - - C6 - Bb5 - A5 - - - C#6 - - - E6 - - - A5 - - -',
      kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx',
    },
    fury: {
      bpm: 172, lead: 'square', bass: 'triangle', lg: 0.09, lp: 3200,
      chords: ['E2', 'C#2', 'A1', 'B1'], bp: 'R.O.R.O.R.O.R.O.',
      lead1: 'E5 G#5 B5 E6 B5 G#5 E5 G#5 B5 E6 B5 G#5 E5 G#5 B5 E6 C#5 E5 G#5 C#6 G#5 E5 C#5 E5 G#5 C#6 G#5 E5 C#5 E5 G#5 C#6 A4 C#5 E5 A5 E5 C#5 A4 C#5 E5 A5 E5 C#5 A4 C#5 E5 A5 B4 D#5 F#5 B5 F#5 D#5 B4 D#5 F#5 B5 F#5 D#5 B4 D#5 F#5 B5',
      kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    },
    agility: {
      bpm: 150, lead: 'square', bass: 'triangle', lg: 0.1, lp: 2800,
      chords: ['A2', 'E2', 'F#2', 'D2', 'A2', 'E2', 'D2', 'E2'], bp: 'R.5.O.5.R.5.O.5.',
      lead1: 'A4 - C#5 - E5 - A5 - - - E5 - C#5 - E5 - B4 - E5 - G#5 - B5 - - - G#5 - E5 - G#5 - C#5 - F#5 - A5 - C#6 - - - A5 - F#5 - A5 - D5 - F#5 - A5 - D6 - - - - - C#6 - B5 - A5 - - - E5 - A5 - C#6 - - - B5 - A5 - G#5 - - - E5 - G#5 - B5 - - - A5 - G#5 - F#5 - A5 - D6 - F#6 - E6 - D6 - C#6 - B5 - B5 - - - G#5 - E5 - B4 - - - . . . .',
      kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    },
    tesouro: {
      bpm: 112, lead: 'triangle', bass: 'triangle', lg: 0.2,
      chords: ['D2', 'F2', 'G2', 'A2', 'D2', 'F2', 'C2', 'A1'], bp: 'R...O.5.R...O.5.',
      lead1: 'D5 - F5 - A5 - - - G5 - F5 - E5 - D5 - C5 - F5 - A5 - C6 - - - A5 - - - . . B4 - D5 - G5 - B5 - A5 - G5 - F5 - E5 - E5 - - - C#5 - - - A4 - - - . . . . A5 - . A5 G5 - F5 - G5 - A5 - D6 - - - C6 - A5 - F5 - A5 - C6 - D6 - C6 - A5 - G5 - E5 - C5 - E5 - G5 - - - E5 - G5 - A5 - - - - - - - E5 - C#5 - A4 - - -',
      kick: 'x.....x.x.......', snare: '....x.......x...', hat: '..x...x...x...x.',
    },
    chase: {
      bpm: 160, lead: 'square', bass: 'sawtooth', lg: 0.1, lp: 2400,
      chords: ['C2', 'G#1', 'A#1', 'G1'], bp: 'R.R.O.R.R.R.O.R.',
      lead1: 'C5 . Eb5 . G5 . C6 . G5 . Eb5 . C5 . G4 . Ab4 . C5 . Eb5 . Ab5 . Eb5 . C5 . Ab4 . C5 . Bb4 . D5 . F5 . Bb5 . F5 . D5 . Bb4 . D5 . B4 . D5 . G5 . B5 - - - G5 - - - . .',
      kick: 'x.x.x.x.x.x.x.x.', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx',
    },
  };

  function parseLine(str) {
    const toks = str.trim().split(/\s+/);
    const ev = [];
    let last = null;
    toks.forEach((tk, i) => {
      if (tk === '-') { if (last) last.len += 1; return; }
      if (tk === '.') { last = null; return; }
      const m = noteMidi(tk);
      if (m == null) { last = null; return; }
      last = { step: i, midi: m, len: 1 };
      ev.push(last);
    });
    return { ev, len: toks.length };
  }
  function buildSong(s) {
    if (s._built) return s;
    const lead = parseLine(s.lead1);
    const bars = s.chords.length;
    const len = Math.max(lead.len, bars * 16);
    const bass = [];
    for (let b = 0; b < bars; b++) {
      const root = noteMidi(s.chords[b]);
      let last = null;
      for (let i = 0; i < 16; i++) {
        const ch = s.bp[i];
        if (ch === '-') { if (last) last.len++; continue; }
        if (ch === '.') { last = null; continue; }
        const off = ch === 'O' ? 12 : ch === '5' ? 7 : 0;
        last = { step: b * 16 + i, midi: root + off, len: 1 };
        bass.push(last);
      }
    }
    const byStep = (arr) => { const m = {}; arr.forEach((e) => { (m[e.step] = m[e.step] || []).push(e); }); return m; };
    s._lead = byStep(lead.ev);
    s._bass = byStep(bass);
    s._len = len;
    s._built = true;
    return s;
  }

  A.playSong = function (name, force) {
    A.wanted = name;
    if (!A.ctx) return;
    if (!force && A.song && A.song.name === name) return;
    A.stopSong();
    const s = SONGS[name];
    if (!s) return;
    buildSong(s);
    const st = { name, s, step: 0, next: A.ctx.currentTime + 0.08, bus: A.ctx.createGain() };
    st.bus.gain.value = 1;
    st.bus.connect(A.mus);
    A.song = st;
    st.timer = setInterval(() => schedule(st), 25);
    schedule(st);
  };
  A.stopSong = function () {
    if (!A.song) return;
    clearInterval(A.song.timer);
    const bus = A.song.bus;
    try { bus.gain.setTargetAtTime(0, A.ctx.currentTime, 0.04); } catch (e) { /* ok */ }
    setTimeout(() => { try { bus.disconnect(); } catch (e) { /* ok */ } }, 400);
    A.song = null;
  };
  A.currentSong = () => (A.song ? A.song.name : null);

  function schedule(st) {
    const c = A.ctx;
    if (!c || A.song !== st) return;
    const s = st.s;
    const stepDur = 60 / s.bpm / 4;
    while (st.next < c.currentTime + 0.14) {
      const i = st.step % s._len;
      const t = st.next;
      const L = s._lead[i];
      if (L) L.forEach((e) => tone({ type: s.lead, f0: midiF(e.midi), dur: Math.max(0.06, e.len * stepDur * 0.92), gain: s.lg, lp: s.lp || 2800, t, dest: st.bus, attack: 0.008 }));
      const B = s._bass[i];
      if (B) B.forEach((e) => tone({ type: s.bass, f0: midiF(e.midi), dur: Math.max(0.06, e.len * stepDur * 0.9), gain: s.bass === 'triangle' ? 0.32 : 0.12, lp: 700, t, dest: st.bus }));
      const j = i % 16;
      if (s.kick[j] === 'x') tone({ type: 'sine', f0: 150, f1: 42, dur: 0.16, gain: 0.55, t, dest: st.bus, attack: 0.002 });
      if (s.snare[j] === 'x') { noise({ filter: 'bandpass', f0: 1900, q: 0.7, dur: 0.12, gain: 0.22, t, dest: st.bus }); tone({ type: 'triangle', f0: 190, f1: 120, dur: 0.08, gain: 0.14, t, dest: st.bus }); }
      if (s.hat[j] === 'x') noise({ filter: 'highpass', f0: 7500, dur: 0.035, gain: 0.07, t, dest: st.bus });
      st.next += stepDur;
      st.step++;
    }
  }
})();
