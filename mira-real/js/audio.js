/* Mira Real — sons sintetizados no navegador (nada de arquivos de áudio) */
(function (MR) {
  'use strict';
  const A = (MR.audio = { ctx: null, ok: false });
  let master, sfxBus, musicBus, noiseBuf, comp;

  A.init = () => {
    if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { A.ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return; }
    const c = A.ctx;
    comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    master = c.createGain(); master.gain.value = 0.9;
    sfxBus = c.createGain(); musicBus = c.createGain();
    sfxBus.connect(comp); musicBus.connect(comp); comp.connect(master); master.connect(c.destination);
    noiseBuf = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    A.ok = true;
    A.volumes();
    if (musicKind) { const k = musicKind; musicKind = ''; A.music(k); }
  };
  A.volumes = () => {
    if (!A.ok) return;
    sfxBus.gain.value = MR.settings.sfx;
    musicBus.gain.value = MR.settings.music * 0.55;
  };

  const t0 = () => A.ctx.currentTime;
  function out(pan) {
    if (pan && A.ctx.createStereoPanner) { const p = A.ctx.createStereoPanner(); p.pan.value = MR.clamp(pan, -1, 1); p.connect(sfxBus); return p; }
    return sfxBus;
  }
  function env(g, t, a, peak, dec, end) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(end || 0.0001, t + a + dec);
  }
  function noise(t, dur, type, freq, q, peak, dest, decay) {
    const s = A.ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = A.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 1;
    const g = A.ctx.createGain(); env(g, t, 0.002, peak, decay || dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
    return f;
  }
  function tone(t, type, f0, f1, dur, peak, dest, a) {
    const o = A.ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
    const g = A.ctx.createGain(); env(g, t, a || 0.004, peak, dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
  }

  /* ---------- armas ---------- */
  A.shot = (wid) => {
    if (!A.ok) return;
    const t = t0(), d = out(0);
    if (wid === 'vespa') {
      noise(t, 0.07, 'bandpass', 2400, 0.9, 0.55, d);
      tone(t, 'square', 260, 70, 0.06, 0.25, d);
    } else if (wid === 'trovao') {
      noise(t, 0.38, 'lowpass', 1800, 0.7, 1.0, d, 0.32);
      noise(t, 0.12, 'bandpass', 3200, 1, 0.5, d);
      tone(t, 'sine', 140, 38, 0.3, 0.9, d);
    } else if (wid === 'falcao') {
      noise(t, 0.05, 'highpass', 3000, 0.8, 0.9, d);
      noise(t, 0.9, 'lowpass', 900, 0.6, 0.55, d, 0.85);
      tone(t, 'sine', 180, 40, 0.4, 0.9, d);
    } else {
      noise(t, 0.13, 'bandpass', 1900, 0.8, 0.8, d);
      tone(t, 'triangle', 190, 55, 0.12, 0.6, d);
    }
  };
  A.empty = () => { if (!A.ok) return; const t = t0(); noise(t, 0.03, 'highpass', 4000, 1, 0.35, out(0)); };
  A.reload = (dur) => {
    if (!A.ok) return;
    const t = t0(), d = out(0.15);
    noise(t + 0.05, 0.04, 'bandpass', 3000, 3, 0.45, d);
    noise(t + (dur || 1) * 0.55, 0.05, 'bandpass', 2000, 3, 0.5, d);
    noise(t + (dur || 1) * 0.85, 0.04, 'bandpass', 3600, 4, 0.55, d);
  };
  A.hit = () => { if (!A.ok) return; const t = t0(); tone(t, 'sine', 1900, 1500, 0.06, 0.32, out(0)); };
  A.head = () => { if (!A.ok) return; const t = t0(), d = out(0); tone(t, 'sine', 2600, 2600, 0.12, 0.35, d); tone(t + 0.05, 'sine', 3500, 3500, 0.18, 0.3, d); };
  A.kill = () => {
    if (!A.ok) return;
    const t = t0(), d = out(0);
    tone(t, 'sawtooth', 220, 60, 0.25, 0.35, d);
    tone(t + 0.04, 'sine', 880, 880, 0.2, 0.25, d);
    tone(t + 0.12, 'sine', 1320, 1320, 0.3, 0.22, d);
  };
  A.enemyShot = (pan, far) => {
    if (!A.ok) return;
    const t = t0(), d = out(pan);
    noise(t, 0.16, 'lowpass', far ? 900 : 1500, 0.7, far ? 0.35 : 0.55, d);
    tone(t, 'triangle', 150, 50, 0.14, 0.35, d);
  };
  A.whizz = (pan) => { if (!A.ok) return; const t = t0(); const f = noise(t, 0.25, 'bandpass', 5000, 6, 0.25, out(pan)); f.frequency.exponentialRampToValueAtTime(900, t + 0.25); };
  A.hurt = () => {
    if (!A.ok) return;
    const t = t0(), d = out(0);
    tone(t, 'sine', 110, 45, 0.25, 0.8, d);
    noise(t, 0.2, 'lowpass', 600, 1, 0.5, d);
  };
  A.charge = (pan) => { if (!A.ok) return; const t = t0(); tone(t, 'sine', 600, 1400, 0.5, 0.12, out(pan), 0.2); };
  A.spawn = (pan) => {
    if (!A.ok) return;
    const t = t0(), d = out(pan);
    const f = noise(t, 0.6, 'bandpass', 400, 2, 0.35, d, 0.55); f.frequency.exponentialRampToValueAtTime(2200, t + 0.5);
  };
  A.step = (pan) => { if (!A.ok) return; noise(t0(), 0.06, 'lowpass', 320, 1, 0.22, out(pan)); };
  A.pickup = () => {
    if (!A.ok) return;
    const t = t0(), d = out(0);
    [660, 880, 1320].forEach((f, i) => tone(t + i * 0.06, 'triangle', f, f, 0.16, 0.3, d));
  };
  A.crate = (pan) => { if (!A.ok) return; const t = t0(), d = out(pan); tone(t, 'sine', 990, 990, 0.12, 0.16, d); tone(t + 0.14, 'sine', 1320, 1320, 0.16, 0.16, d); };
  A.click = () => { if (!A.ok) return; tone(t0(), 'triangle', 700, 900, 0.05, 0.18, out(0)); };
  A.wave = () => {
    if (!A.ok) return;
    const t = t0(), d = out(0);
    [220, 277, 330].forEach((f) => tone(t, 'sawtooth', f, f, 0.9, 0.12, d, 0.15));
    tone(t, 'sine', 55, 55, 1, 0.5, d, 0.1);
  };
  A.boss = () => {
    if (!A.ok) return;
    const t = t0(), d = out(0);
    [0, 0.35, 0.7].forEach((dt) => { tone(t + dt, 'sawtooth', 98, 90, 0.3, 0.3, d); tone(t + dt, 'sine', 49, 45, 0.3, 0.6, d); });
  };
  A.victory = () => {
    if (!A.ok) return;
    const t = t0(), d = out(0);
    [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.12, 'triangle', f, f, 0.32, 0.3, d));
    [523, 659, 784].forEach((f) => tone(t + 0.5, 'sawtooth', f, f, 1.1, 0.1, d, 0.05));
  };
  A.defeat = () => {
    if (!A.ok) return;
    const t = t0(), d = out(0);
    [392, 349, 311, 262].forEach((f, i) => tone(t + i * 0.18, 'triangle', f, f * 0.98, 0.35, 0.28, d));
  };
  A.heart = () => { if (!A.ok) return; const t = t0(), d = out(0); tone(t, 'sine', 70, 50, 0.12, 0.5, d); tone(t + 0.18, 'sine', 65, 45, 0.12, 0.38, d); };
  A.down = () => { if (!A.ok) return; const t = t0(), d = out(0); tone(t, 'sawtooth', 300, 60, 0.9, 0.3, d); };
  A.revive = () => { if (!A.ok) return; const t = t0(), d = out(0); [440, 554, 659, 880].forEach((f, i) => tone(t + i * 0.08, 'sine', f, f, 0.2, 0.25, d)); };
  A.warn = () => { if (!A.ok) return; const t = t0(), d = out(0); tone(t, 'square', 880, 880, 0.12, 0.12, d); tone(t + 0.18, 'square', 880, 880, 0.12, 0.12, d); };

  /* ---------- música simples em loop ---------- */
  let musicTimer = 0, nextNote = 0, step = 0, musicKind = '';
  const SCALES = {
    menu: { bpm: 96, bass: [45, 45, 52, 50, 45, 45, 48, 47], lead: [69, 0, 72, 0, 76, 0, 74, 72, 69, 0, 67, 0, 64, 0, 67, 0] },
    game: { bpm: 128, bass: [40, 40, 43, 40, 38, 38, 41, 43], lead: [64, 0, 0, 67, 0, 0, 64, 0, 62, 0, 0, 64, 0, 0, 59, 0] },
  };
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function scheduleMusic() {
    if (!A.ok || !musicKind) return;
    const s = SCALES[musicKind], spb = 60 / s.bpm / 2;
    while (nextNote < A.ctx.currentTime + 0.25) {
      const t = Math.max(nextNote, A.ctx.currentTime);
      const i = step % 16;
      if (i % 2 === 0) {
        const b = s.bass[(step >> 1) % s.bass.length];
        tone(t, 'triangle', mtof(b), mtof(b), spb * 1.8, 0.22, musicBus);
      }
      if (musicKind === 'game') {
        if (i % 4 === 0) tone(t, 'sine', 120, 40, 0.18, 0.55, musicBus);
        if (i % 4 === 2) noise(t, 0.05, 'highpass', 7000, 1, 0.12, musicBus);
        if (i % 8 === 4) noise(t, 0.12, 'bandpass', 1800, 0.8, 0.18, musicBus);
      } else if (i % 4 === 0) {
        noise(t, 0.04, 'highpass', 8000, 1, 0.06, musicBus);
      }
      const l = s.lead[i];
      if (l) tone(t, 'square', mtof(l), mtof(l), spb * 1.4, musicKind === 'game' ? 0.035 : 0.045, musicBus, 0.01);
      nextNote += spb; step++;
    }
  }
  A.music = (kind) => {
    if (kind === musicKind) return;
    musicKind = kind || '';
    clearInterval(musicTimer);
    if (!musicKind || !A.ok) return;
    nextNote = A.ctx.currentTime + 0.1; step = 0;
    musicTimer = setInterval(scheduleMusic, 90);
  };
})(window.MR);
