/* Mira Real — replay da eliminação (melhoria 5): grava os últimos segundos e guarda o vídeo da sua última eliminação */
(function (MR) {
  'use strict';
  const R = (MR.rec = { on: false });
  let cvs, g, stream = null, recorder = null, chunks = [], segStart = 0, mime = '', ext = 'webm';
  let lastFrame = 0, stopTimer = 0, lastClip = null, finalizing = null, killUntil = 0, w = 640, h = 360;

  R.init = () => {
    cvs = document.createElement('canvas');
    g = cvs.getContext('2d');
    if (!window.MediaRecorder || !cvs.captureStream) return;
    const list = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (const m of list) { try { if (MediaRecorder.isTypeSupported(m)) { mime = m; break; } } catch (e) { /* ok */ } }
    ext = mime.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
  };
  R.supported = () => !!mime;

  R.begin = () => {
    R.cancel();
    lastClip = null;
    if (!MR.settings.rec || !mime) return;
    h = 360; w = Math.round((360 * MR.ar.W / MR.ar.H) / 2) * 2;
    cvs.width = w; cvs.height = h;
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    try { stream = cvs.captureStream(30); } catch (e) { return; }
    R.on = true;
    startSeg();
  };
  function startSeg() {
    chunks = [];
    try { recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2000000 }); }
    catch (e) { R.on = false; recorder = null; return; }
    const mine = chunks;
    recorder.ondataavailable = (e) => { if (e.data && e.data.size) mine.push(e.data); };
    try { recorder.start(1000); } catch (e) { R.on = false; recorder = null; return; }
    segStart = MR.now();
  }
  function stopSeg(keep) {
    return new Promise((res) => {
      const r = recorder, mine = chunks;
      recorder = null;
      if (!r || r.state === 'inactive') { res(null); return; }
      r.onstop = () => res(keep && mine.length ? { blob: new Blob(mine, { type: mime.split(';')[0] }), ext } : null);
      try { r.stop(); } catch (e) { res(null); }
    });
  }
  // algum alvo com pouca vida? então não reinicia o trecho agora (a eliminação pode estar chegando)
  function hot() {
    if (MR.solo.active && MR.solo.enemies.some((e) => e.state !== 'dead' && e.hp < e.maxHp * 0.5)) return true;
    return !!(MR.mp && MR.mp.lowOpponent && MR.mp.lowOpponent());
  }

  R.frame = (now) => {
    if (!R.on || !recorder) return;
    if (now - lastFrame < 33) return;
    lastFrame = now;
    try {
      g.drawImage(MR.ar.renderer.domElement, 0, 0, w, h);
      g.drawImage(MR.fx.canvas(), 0, 0, w, h);
    } catch (e) { return; }
    if (now < killUntil) {
      g.font = 'italic 800 ' + Math.round(h * 0.12) + 'px "Barlow Condensed", Arial, sans-serif';
      g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,0.6)'; g.fillStyle = '#ff3b4a';
      g.strokeText('ELIMINADO!', w / 2, h * 0.3); g.fillText('ELIMINADO!', w / 2, h * 0.3);
    }
    g.font = 'italic 800 18px "Barlow Condensed", Arial, sans-serif';
    g.textAlign = 'right'; g.fillStyle = 'rgba(255,255,255,0.8)';
    g.fillText('MIRA REAL', w - 12, h - 12);
    if (!stopTimer && !finalizing) {
      const age = now - segStart;
      if ((age > 9000 && !hot()) || age > 15000) { stopSeg(false); startSeg(); }
    }
  };

  // uma eliminação sua: grava mais 1,4 s (a queda) e guarda o trecho
  R.mark = () => {
    if (!R.on || stopTimer || finalizing) return;
    killUntil = MR.now() + 1400;
    stopTimer = setTimeout(() => {
      finalizing = stopSeg(true).then((clip) => {
        if (clip) lastClip = clip;
        stopTimer = 0; finalizing = null;
        if (R.on) startSeg();
      });
    }, 1400);
  };
  R.finish = async () => {
    if (stopTimer && !finalizing) {
      clearTimeout(stopTimer);
      stopTimer = 0;
      const clip = await stopSeg(true);
      if (clip) lastClip = clip;
    }
    if (finalizing) await finalizing;
    R.on = false;
    await stopSeg(false);
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
    return lastClip;
  };
  R.cancel = () => {
    clearTimeout(stopTimer); stopTimer = 0; finalizing = null;
    R.on = false;
    if (recorder) { try { recorder.ondataavailable = null; recorder.stop(); } catch (e) { /* ok */ } recorder = null; }
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
  };
})(window.MR);
