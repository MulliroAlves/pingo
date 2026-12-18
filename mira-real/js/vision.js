/* Mira Real — visão: acha pessoas na câmera (MediaPipe Pose), cabeça pro crítico e a "assinatura" da roupa pra saber quem foi atingido */
(function (MR) {
  'use strict';
  const T = THREE;
  const V = (MR.vision = { ready: false, failed: false, running: false, people: [], delegate: '', ms: 0, mode: '' });
  let loading = null, worker = null, mainLm = null, busy = false, busySince = 0, frameId = 0, lastSent = 0, interval = 90;
  const pending = new Map();
  const SW = 256, SH = 144;
  let small = null, sg = null, nextTrack = 1;
  const tmpCam = new T.PerspectiveCamera();
  const v3 = new T.Vector3(), pr = {};

  /* ---------- carregar a IA (uma vez) ---------- */
  V.ensure = (showUi) => {
    if (V.ready) return Promise.resolve(true);
    if (V.failed) return Promise.resolve(false);
    if (!loading) loading = load(showUi).then((ok) => { if (!ok) { V.failed = true; loading = null; } return ok; });
    else if (showUi) MR.game.loading(true, 'Carregando a IA', 'Quase lá…', 0.6);
    return loading.then((ok) => { if (showUi) MR.game.loading(false); return ok; });
  };
  async function fetchModel(onp) {
    for (const url of [MR.cfg.model, MR.cfg.model2]) {
      try {
        const r = await fetch(url);
        if (!r.ok) continue;
        const total = +r.headers.get('content-length') || 5800000;
        if (!r.body || !r.body.getReader) return await r.arrayBuffer();
        const rd = r.body.getReader(), parts = [];
        let got = 0;
        for (;;) {
          const { done, value } = await rd.read();
          if (done) break;
          parts.push(value); got += value.length;
          onp(Math.min(1, got / total));
        }
        const buf = new Uint8Array(got);
        let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
        return buf.buffer;
      } catch (e) { /* tenta o próximo */ }
    }
    return null;
  }
  const abs = (u) => new URL(u, location.href).href.replace(/\/$/, '');
  async function load(showUi) {
    const ui = (t, s, p) => { if (showUi) MR.game.loading(true, t, s, p); };
    ui('Carregando a IA', 'Na primeira vez baixa uns 15 MB. Depois fica guardado.', 0.02);
    const model = await fetchModel((k) => ui('Carregando a IA', 'Baixando o modelo que reconhece pessoas…', 0.05 + k * 0.4));
    if (!model) { console.warn('modelo não baixou'); return false; }
    ui('Carregando a IA', 'Preparando o reconhecimento…', 0.5);
    const bases = [abs(MR.cfg.mpBase), abs(MR.cfg.mpBase2)];
    modelBuf = model; basesUsed = bases;
    if (!MR.cfg.noWorker && typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function') {
      const ok = await startWorker(bases, model.slice(0), MR.cfg.delegate || 'GPU');
      if (ok) { V.mode = 'worker'; V.ready = true; return true; }
    }
    ui('Carregando a IA', 'Preparando o reconhecimento…', 0.75);
    if (await initMain(bases, model)) { V.mode = 'main'; V.ready = true; return true; }
    return false;
  }
  // IA rodando na própria página (iPhone antigo, ou quando o worker não dá conta)
  async function initMain(bases, model) {
    for (const base of bases) {
      try {
        const mp = await import(base + '/vision_bundle.mjs');
        const fs = await mp.FilesetResolver.forVisionTasks(base + '/wasm');
        const opts = (d) => ({ baseOptions: { modelAssetBuffer: new Uint8Array(model), delegate: d }, runningMode: 'VIDEO', numPoses: 4, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
        try { mainLm = await mp.PoseLandmarker.createFromOptions(fs, opts(MR.cfg.delegate || 'GPU')); V.delegate = MR.cfg.delegate || 'GPU'; }
        catch (e) { mainLm = await mp.PoseLandmarker.createFromOptions(fs, opts('CPU')); V.delegate = 'CPU'; }
        return true;
      } catch (e) { console.warn('mediapipe', base, e); }
    }
    return false;
  }
  // plano B: se o worker não consegue receber quadros ou só dá erro, a IA passa pra página
  function fallbackToMain(reason) {
    if (switching || !modelBuf) return;
    switching = true;
    console.warn('visão: indo pra página principal (' + reason + ')');
    const old = worker; worker = null;
    try { if (old) old.terminate(); } catch (e) { /* ok */ }
    V.mode = 'switching';
    initMain(basesUsed, modelBuf).then((ok) => {
      switching = false; bmpFail = 0; errFrames = 0;
      if (ok) V.mode = 'main'; else { V.ready = false; V.failed = true; }
    });
  }

  const WORKER_SRC = [
    'let lm = null;',
    'self.onmessage = async (e) => {',
    '  const m = e.data;',
    '  if (m.t === "init") {',
    '    try {',
    '      let mp = null, base = "";',
    '      for (const b of m.bases) { try { self.exports = {}; self.module = { exports: self.exports }; importScripts(b + "/vision_bundle.cjs"); if (self.exports.PoseLandmarker) { mp = self.exports; base = b; break; } } catch (err) { } }',
    '      if (!mp) throw new Error("bundle");',
    '      const fs = await mp.FilesetResolver.forVisionTasks(base + "/wasm");',
    '      const o = (d) => ({ baseOptions: { modelAssetBuffer: new Uint8Array(m.model), delegate: d }, runningMode: "VIDEO", numPoses: 4, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });',
    '      let delegate = m.delegate || "GPU";',
    '      try { lm = await mp.PoseLandmarker.createFromOptions(fs, o(delegate)); } catch (err) { delegate = "CPU"; lm = await mp.PoseLandmarker.createFromOptions(fs, o("CPU")); }',
    '      self.postMessage({ t: "ready", delegate });',
    '    } catch (err) { self.postMessage({ t: "error", msg: String((err && err.message) || err) }); }',
    '  } else if (m.t === "frame") {',
    '    let poses = [], bad = false; const t0 = performance.now();',
    '    try {',
    '      const r = lm.detectForVideo(m.bmp, m.ts);',
    '      if (r && r.landmarks) poses = r.landmarks.map((p) => { const a = new Float32Array(p.length * 4); for (let i = 0; i < p.length; i++) { a[i * 4] = p[i].x; a[i * 4 + 1] = p[i].y; a[i * 4 + 2] = p[i].z; a[i * 4 + 3] = p[i].visibility == null ? 1 : p[i].visibility; } return a; });',
    '    } catch (err) { bad = true; }',
    '    try { m.bmp.close(); } catch (err) { }',
    '    self.postMessage({ t: "res", id: m.id, poses, bad, ms: performance.now() - t0 }, poses.map((a) => a.buffer));',
    '  }',
    '};',
  ].join('\n');

  let modelBuf = null, basesUsed = null, slow = 0, switching = false, bmpFail = 0, bmpOpts = true, errFrames = 0;
  function startWorker(bases, model, delegate) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (ok) => { if (!done) { done = true; resolve(ok); } };
      try {
        worker = new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' })));
      } catch (e) { finish(false); return; }
      const timer = setTimeout(() => { try { worker.terminate(); } catch (e) { /* ok */ } worker = null; finish(false); }, 70000);
      worker.onmessage = (e) => {
        const m = e.data;
        if (m.t === 'ready') { clearTimeout(timer); V.delegate = m.delegate; finish(true); }
        else if (m.t === 'error') { clearTimeout(timer); console.warn('worker', m.msg); try { worker.terminate(); } catch (er) { /* ok */ } worker = null; finish(false); }
        else if (m.t === 'res') onResult(m.id, m.poses, m.ms, m.bad);
      };
      worker.onerror = (e) => { clearTimeout(timer); console.warn('worker erro', e.message); try { worker.terminate(); } catch (er) { /* ok */ } worker = null; finish(false); };
      worker.postMessage({ t: 'init', bases, model, delegate }, [model]);
    });
  }

  /* ---------- ligar / desligar ---------- */
  V.start = () => {
    if (!small) { small = document.createElement('canvas'); small.width = SW; small.height = SH; sg = small.getContext('2d', { willReadFrequently: true }); }
    V.running = true; V.people = []; busy = false; pending.clear();
  };
  V.stop = () => { V.running = false; V.people = []; pending.clear(); busy = false; };

  /* ---------- por quadro: posição na tela e envio de quadros pra IA ---------- */
  V.tick = (now) => {
    if (!V.running) return;
    updateTracks(now);
    if (!V.ready) return;
    const video = MR.ar.video();
    if (!MR.ar.hasCam || !video || !video.videoWidth || video.readyState < 2) return;
    if (busy) { if (now - busySince > 2000) { busy = false; pending.clear(); } else return; }
    if (now - lastSent < interval) return;
    lastSent = now; busy = true; busySince = now;
    const id = ++frameId;
    const vw = video.videoWidth, vh = video.videoHeight;
    try { sg.drawImage(video, 0, 0, SW, SH); } catch (e) { busy = false; return; }
    const fr = { img: sg.getImageData(0, 0, SW, SH), q: MR.ar.camera.quaternion.clone(), at: now, vw, vh };
    pending.set(id, fr);
    if (V.mode === 'worker' && worker) {
      const w = 640, h = Math.round(640 * vh / vw);
      const grab = bmpOpts
        ? createImageBitmap(video, { resizeWidth: w, resizeHeight: h, resizeQuality: 'low' }).catch(() => { bmpOpts = false; return createImageBitmap(video); })
        : createImageBitmap(video);
      grab.then((bmp) => {
        bmpFail = 0;
        if (!worker) { try { bmp.close(); } catch (e) { /* ok */ } busy = false; return; }
        worker.postMessage({ t: 'frame', id, bmp, ts: Math.round(now) }, [bmp]);
      }).catch(() => {
        busy = false; pending.delete(id);
        if (++bmpFail >= 3) fallbackToMain('quadro');
      });
    } else if (mainLm) {
      const t0 = MR.now();
      let poses = [];
      try {
        const r = mainLm.detectForVideo(video, Math.round(now));
        if (r && r.landmarks) poses = r.landmarks.map((p) => { const a = new Float32Array(p.length * 4); p.forEach((q, i) => { a[i * 4] = q.x; a[i * 4 + 1] = q.y; a[i * 4 + 2] = q.z; a[i * 4 + 3] = q.visibility == null ? 1 : q.visibility; }); return a; });
      } catch (e) { /* quadro perdido */ }
      onResult(id, poses, MR.now() - t0);
    } else { busy = false; }
  };

  function onResult(id, poses, ms, bad) {
    busy = false;
    V.ms = ms || 0;
    if (V.mode === 'worker' && !switching) {
      errFrames = bad ? errFrames + 1 : 0;
      if (errFrames >= 5) {
        errFrames = 0;
        if (V.delegate === 'GPU') {
          switching = true;
          const old = worker; worker = null;
          try { old.terminate(); } catch (e) { /* ok */ }
          startWorker(basesUsed, modelBuf.slice(0), 'CPU').then((ok) => { switching = false; if (!ok) fallbackToMain('cpu'); });
        } else fallbackToMain('erros');
        return;
      }
    }
    if (V.mode === 'worker' && V.delegate === 'GPU' && !switching && !MR.cfg.delegate) {
      slow = ms > 320 ? slow + 1 : 0;
      if (slow >= 10 && modelBuf) {
        // GPU lenta neste aparelho: tenta o processador
        switching = true;
        const old = worker; worker = null;
        try { old.terminate(); } catch (e) { /* ok */ }
        startWorker(basesUsed, modelBuf.slice(0), 'CPU').then((ok) => { switching = false; slow = 0; if (!ok) fallbackToMain('cpu'); });
      }
    }
    interval = MR.clamp((ms || 40) + 35, 80, 220);
    const fr = pending.get(id);
    pending.forEach((_, k) => { if (k <= id) pending.delete(k); });
    if (!fr || !V.running) return;
    const persons = [];
    for (const a of poses) { const p = build(a, fr); if (p) persons.push(p); }
    associate(persons, fr);
  }

  /* ---------- montar a pessoa ---------- */
  const LM = (a, i) => [a[i * 4], a[i * 4 + 1], a[i * 4 + 3]];
  function build(a, fr) {
    const cap = new Float32Array(33 * 3);
    let minY = 1e9, maxY = -1e9, n = 0;
    for (let i = 0; i < 33; i++) {
      const [nx, ny, vis] = LM(a, i);
      const s = MR.ar.videoToScreen(nx, ny);
      cap[i * 3] = s[0]; cap[i * 3 + 1] = s[1]; cap[i * 3 + 2] = vis;
      if (vis > 0.5) { minY = Math.min(minY, s[1]); maxY = Math.max(maxY, s[1]); n++; }
    }
    if (n < 5) return null;
    const P = (i) => [cap[i * 3], cap[i * 3 + 1], cap[i * 3 + 2]];
    const ls = P(11), rs = P(12), lh = P(23), rh = P(24);
    // "largura equivalente dos ombros": o maior entre ombros, tronco e altura visível (de lado os ombros encolhem)
    let size = ls[2] > 0.4 && rs[2] > 0.4 ? Math.hypot(ls[0] - rs[0], ls[1] - rs[1]) : 0;
    if (ls[2] > 0.4 && lh[2] > 0.4) size = Math.max(size, Math.hypot(ls[0] - lh[0], ls[1] - lh[1]) * 0.72);
    if (rs[2] > 0.4 && rh[2] > 0.4) size = Math.max(size, Math.hypot(rs[0] - rh[0], rs[1] - rh[1]) * 0.72);
    size = Math.max(size, (maxY - minY) * 0.2, 8);
    // centro do tronco
    let cx = 0, cy = 0, cn = 0;
    for (const i of [11, 12, 23, 24]) { const p = P(i); if (p[2] > 0.4) { cx += p[0]; cy += p[1]; cn++; } }
    if (!cn) { const p = P(0); cx = p[0]; cy = p[1]; cn = 1; }
    cx /= cn; cy /= cn;
    // direção no mundo (pra compensar o giro do celular enquanto a IA pensa)
    tmpCam.copy(MR.ar.camera, false); tmpCam.quaternion.copy(fr.q); tmpCam.updateMatrixWorld(true);
    const dirW = new T.Vector3((cx / MR.ar.W) * 2 - 1, -(cy / MR.ar.H) * 2 + 1, 0.5).unproject(tmpCam).sub(tmpCam.position).normalize();
    const sig = signature(a, fr.img);
    return { cap, size, cx, cy, dirW, sig, raw: a };
  }

  /* ---------- seguir cada pessoa entre quadros ---------- */
  function associate(persons, fr) {
    const now = MR.now();
    const used = new Set();
    const pairs = [];
    persons.forEach((p, pi) => V.people.forEach((t, ti) => {
      const d = Math.hypot(p.cx - t.ccx, p.cy - t.ccy);
      if (d < Math.max(70, p.size * 1.6)) pairs.push([d, pi, ti]);
    }));
    pairs.sort((a, b) => a[0] - b[0]);
    const pTaken = new Set();
    for (const [, pi, ti] of pairs) {
      if (pTaken.has(pi) || used.has(ti)) continue;
      pTaken.add(pi); used.add(ti);
      merge(V.people[ti], persons[pi], now);
    }
    persons.forEach((p, pi) => {
      if (pTaken.has(pi)) return;
      const t = { id: nextTrack++, sc: null, info: null, sigAt: 0 };
      merge(t, p, now);
      V.people.push(t);
    });
  }
  function merge(t, p, now) {
    t.cap = p.cap; t.size = p.size; t.ccx = p.cx; t.ccy = p.cy; t.dirW = p.dirW; t.seen = now;
    if (p.sig) {
      if (!t.sig || now - t.sigAt > 1500) t.sig = p.sig;
      else t.sig = blendSig(t.sig, p.sig, 0.35);
      t.sigAt = now;
      t.samplePts = p.sig.pts;
    }
  }
  function updateTracks(now) {
    const dt = Math.min(0.05, (now - (V.lastUpd || now)) / 1000); V.lastUpd = now;
    const keep = Math.max(800, interval * 4);
    V.people = V.people.filter((t) => now - t.seen < keep);
    for (const t of V.people) {
      // deslocamento pelo giro do celular desde a captura
      let ox = 0, oy = 0;
      if (MR.ar.gyro && t.dirW) {
        v3.copy(t.dirW).multiplyScalar(10);
        MR.ar.project(v3, pr);
        if (!pr.behind) { ox = pr.x - t.ccx; oy = pr.y - t.ccy; }
      }
      const k = t.sc ? 1 - Math.exp(-dt * 22) : 1;
      if (!t.sc) t.sc = [];
      for (let i = 0; i < 33; i++) {
        const x = t.cap[i * 3] + ox, y = t.cap[i * 3 + 1] + oy, vis = t.cap[i * 3 + 2];
        const o = t.sc[i];
        if (!o) t.sc[i] = [x, y, vis];
        else { o[0] += (x - o[0]) * k; o[1] += (y - o[1]) * k; o[2] = vis; }
      }
      head(t);
    }
  }
  function head(t) {
    const s = t.sc;
    let x = 0, y = 0, n = 0;
    for (const i of [0, 2, 5, 7, 8]) if (s[i][2] > 0.4) { x += s[i][0]; y += s[i][1]; n++; }
    const sw = t.size;
    if (n) { x /= n; y /= n; }
    else { x = (s[11][0] + s[12][0]) / 2; y = (s[11][1] + s[12][1]) / 2 - sw * 0.6; }
    const ear = s[7][2] > 0.3 && s[8][2] > 0.3 ? Math.hypot(s[7][0] - s[8][0], s[7][1] - s[8][1]) : 0;
    t.hx = x; t.hy = y - sw * 0.05; t.hr = Math.max(10, ear * 0.62, sw * 0.3);
    t.hs = MR.clamp(sw / 90, 0.7, 1.6);
  }

  /* ---------- acerto: o centro da mira caiu em alguém? ---------- */
  const SEGS = [[11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]];
  function distSeg(px, py, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - a[0]) * dx + (py - a[1]) * dy) / l2 : 0;
    t = MR.clamp(t, 0, 1);
    return Math.hypot(px - (a[0] + dx * t), py - (a[1] + dy * t));
  }
  function inPoly(px, py, pts) {
    let ins = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) ins = !ins;
    }
    return ins;
  }
  // quanto tempo uma pessoa detectada continua valendo (aparelho lento = mais tempo)
  V.stale = () => Math.max(450, interval * 2.6);
  V.hitTest = (x, y, tol) => {
    const now = MR.now(), stale = V.stale();
    let best = null;
    for (const t of V.people) {
      if (!t.sc || now - t.seen > stale) continue;
      const s = t.sc;
      let hit = null;
      if (Math.hypot(x - t.hx, y - t.hy) <= t.hr + tol * 0.5) hit = 'head';
      if (!hit) {
        const quad = [s[11], s[12], s[24], s[23]];
        const ok = quad.every((q) => q[2] > 0.3);
        if (ok && (inPoly(x, y, quad) || [0, 1, 2, 3].some((i) => distSeg(x, y, quad[i], quad[(i + 1) % 4]) <= tol))) hit = 'body';
        else if (!ok && s[11][2] > 0.4 && s[12][2] > 0.4) {
          // só os ombros visíveis: um "tronco" estimado abaixo deles
          const mx = (s[11][0] + s[12][0]) / 2, my = (s[11][1] + s[12][1]) / 2;
          if (Math.abs(x - mx) < t.size * 0.6 + tol && y > my - tol && y < my + t.size * 1.5) hit = 'body';
        }
      }
      if (!hit) {
        const th = Math.max(6, t.size * 0.17) + tol;
        for (const [a, b] of SEGS) { if (s[a][2] > 0.4 && s[b][2] > 0.4 && distSeg(x, y, s[a], s[b]) <= th) { hit = 'body'; break; } }
      }
      if (hit && (!best || (hit === 'head' && best.part !== 'head') || (hit === best.part && t.size > best.p.size))) best = { p: t, part: hit, head: hit === 'head' };
    }
    return best;
  };
  V.largest = () => {
    const now = MR.now();
    let b = null;
    const stale = V.stale();
    for (const t of V.people) if (t.sc && now - t.seen < stale && (!b || t.size > b.size)) b = t;
    return b;
  };
  // distância estimada em metros (ombros têm uns 38 cm)
  V.distance = (t) => (t && t.size ? MR.clamp(0.38 * MR.ar.pxPerRad / t.size, 0.5, 30) : 5);

  /* ---------- assinatura da roupa ---------- */
  function hsv(r, g, b) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d > 1e-6) {
      if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h *= 60; if (h < 0) h += 360;
    }
    return [h, mx ? d / mx : 0, mx];
  }
  function addPix(hist, r, g, b) {
    const [h, s, v] = hsv(r / 255, g / 255, b / 255);
    if (v < 0.2) hist[8] += 1;
    else if (s < 0.22) hist[v < 0.62 ? 9 : 10] += 1;
    else {
      const f = h / 45, i0 = Math.floor(f) % 8, i1 = (i0 + 1) % 8, w1 = f - Math.floor(f);
      hist[i0] += 1 - w1; hist[i1] += w1;
    }
  }
  const norm = (h) => { let s = 0; for (const x of h) s += x; return s > 0 ? h.map((x) => x / s) : h; };
  function signature(a, img) {
    const P = (i) => [a[i * 4] * SW, a[i * 4 + 1] * SH, a[i * 4 + 3]];
    const ls = P(11), rs = P(12);
    if (ls[2] < 0.5 || rs[2] < 0.5) return null;
    let lh = P(23), rh = P(24);
    const sw = Math.hypot(ls[0] - rs[0], ls[1] - rs[1]);
    if (sw < 3) return null;
    const hipsOk = lh[2] > 0.4 && rh[2] > 0.4;
    if (!hipsOk) { lh = [ls[0], Math.min(SH - 1, ls[1] + sw * 1.3), 1]; rh = [rs[0], Math.min(SH - 1, rs[1] + sw * 1.3), 1]; }
    const d = img.data;
    const px = (x, y) => { const xi = MR.clamp(Math.round(x), 0, SW - 1), yi = MR.clamp(Math.round(y), 0, SH - 1), o = (yi * SW + xi) * 4; return [d[o], d[o + 1], d[o + 2]]; };
    const tH = new Array(11).fill(0), lH = new Array(11).fill(0);
    let tr = 0, tg = 0, tb = 0, tn = 0, lr = 0, lg = 0, lb = 0, ln = 0;
    const pts = [];
    // tronco: grade 6x6 dentro do quadrilátero ombros-quadris, encolhido 25%
    const cx = (ls[0] + rs[0] + lh[0] + rh[0]) / 4, cy = (ls[1] + rs[1] + lh[1] + rh[1]) / 4;
    const sh = (p) => [cx + (p[0] - cx) * 0.72, cy + (p[1] - cy) * 0.72];
    const A = sh(ls), B = sh(rs), C = sh(rh), D = sh(lh);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
      const u = (i + 0.5) / 6, v = (j + 0.5) / 6;
      const x = (A[0] * (1 - u) + B[0] * u) * (1 - v) + (D[0] * (1 - u) + C[0] * u) * v;
      const y = (A[1] * (1 - u) + B[1] * u) * (1 - v) + (D[1] * (1 - u) + C[1] * u) * v;
      const [r, g, b] = px(x, y);
      addPix(tH, r, g, b); tr += r; tg += g; tb += b; tn++;
      if ((i + j) % 2 === 0) pts.push([x, y, r, g, b]);
    }
    // pernas: pontos entre quadril e joelho
    let legs = false;
    const lk = P(25), rk = P(26);
    for (const [h, k] of [[P(23), lk], [P(24), rk]]) {
      if (h[2] < 0.45 || k[2] < 0.45) continue;
      legs = true;
      for (let i = 0; i < 6; i++) {
        const u = 0.18 + (i / 5) * 0.64;
        const x = h[0] + (k[0] - h[0]) * u, y = h[1] + (k[1] - h[1]) * u;
        const [r, g, b] = px(x, y);
        addPix(lH, r, g, b); lr += r; lg += g; lb += b; ln++;
        if (i % 2 === 0) pts.push([x, y, r, g, b]);
      }
    }
    const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
    return {
      t: norm(tH), l: legs ? norm(lH) : null, hasLegs: legs,
      tc: hex(tr / tn, tg / tn, tb / tn), lc: legs ? hex(lr / ln, lg / ln, lb / ln) : null,
      pts: pts.map(([x, y, r, g, b]) => { const s = MR.ar.videoToScreen(x / SW, y / SH); return [s[0], s[1], 'rgb(' + r + ',' + g + ',' + b + ')']; }),
    };
  }
  function blendSig(a, b, k) {
    const mix = (x, y) => (x && y ? norm(x.map((v, i) => v * (1 - k) + y[i] * k)) : x || y);
    return { t: mix(a.t, b.t), l: mix(a.l, b.l), hasLegs: a.hasLegs || b.hasLegs, tc: b.tc, lc: b.lc || a.lc, pts: b.pts };
  }
  V.averageSig = (list) => {
    const ok = list.filter(Boolean);
    if (!ok.length) return null;
    const avg = (key) => {
      const hs = ok.map((s) => s[key]).filter(Boolean);
      if (!hs.length) return null;
      const out = new Array(11).fill(0);
      hs.forEach((h) => h.forEach((v, i) => { out[i] += v; }));
      return norm(out).map((v) => Math.round(v * 1000) / 1000);
    };
    const last = ok[ok.length - 1];
    return { t: avg('t'), l: ok.filter((s) => s.l).length >= ok.length / 2 ? avg('l') : null, hasLegs: ok.filter((s) => s.l).length >= ok.length / 2, tc: last.tc, lc: last.lc };
  };
  const bc = (p, q) => { let s = 0; for (let i = 0; i < p.length; i++) s += Math.sqrt(Math.max(0, p[i]) * Math.max(0, q[i])); return s; };
  V.compare = (A, B) => {
    if (!A || !B || !A.t || !B.t) return 1;
    const dt = 1 - bc(A.t, B.t);
    if (A.l && B.l) return 0.62 * dt + 0.38 * (1 - bc(A.l, B.l));
    return dt;
  };
  V.sigColors = (s) => ({ t: (s && s.tc) || 'transparent', l: (s && s.lc) || null });
  V.cleanSig = (s) => {
    if (!s || !Array.isArray(s.t) || s.t.length !== 11) return null;
    const arr = (h) => (Array.isArray(h) && h.length === 11 ? h.map((v) => MR.clamp(+v || 0, 0, 1)) : null);
    const col = (c) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : null);
    return { t: arr(s.t), l: arr(s.l), hasLegs: !!arr(s.l), tc: col(s.tc), lc: col(s.lc) };
  };
})(window.MR);
