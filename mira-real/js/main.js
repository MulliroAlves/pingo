/* Mira Real — controle do jogo: laço principal, partidas, tiro, botões e modo seguro */
(function (MR) {
  'use strict';
  const $ = MR.$;
  const T = THREE;
  const G = (MR.game = { inMatch: false, paused: false, t0: 0, countdown: 0 });
  let last = 0, hudTimer = 0;
  const dir = new T.Vector3(), fwd = new T.Vector3(), right = new T.Vector3(), upv = new T.Vector3(), hitPt = new T.Vector3();

  /* ---------- início ---------- */
  function fatal(msg) {
    G.fatal = msg;
    const n = document.querySelector('#sBoot .note');
    if (n) { n.textContent = msg; n.style.color = '#ffd60a'; n.style.opacity = '1'; }
  }
  function boot() {
    try {
      MR.ar.init($('gl'), $('cam'));
      MR.fx.init($('fx'));
      MR.player.init();
      MR.solo.init();
      MR.rec.init();
      bindHud();
    } catch (e) {
      console.error(e);
      fatal('Este navegador não conseguiu ligar o 3D do jogo (WebGL). Abra no Chrome atualizado do celular. Detalhe: ' + ((e && e.message) || e));
      $('bStart').onclick = () => fatal(G.fatal);
      return;
    }
    requestAnimationFrame(loop);
    $('bStart').onclick = () => {
      MR.audio.init();
      askMotion();
      const next = MR.ui.inviteCode ? 'sMp' : 'sMenu';
      MR.ui.show(MR.profile.safetyOk ? next : 'sSafety', { noHistory: true });
      if (MR.profile.safetyOk) MR.audio.music('menu');
    };
    $('bSafeOk').onclick = () => {
      MR.profile.safetyOk = true; MR.saveProfile(); MR.audio.click();
      MR.ui.show(MR.ui.inviteCode ? 'sMp' : 'sMenu', { noHistory: true });
    };
    window.addEventListener('resize', G.checkRotate);
    document.addEventListener('visibilitychange', () => { if (document.hidden && G.inMatch === 'solo' && !G.paused) G.pause(); });
    if (MR.cfg.debug) window.__mr = MR;
  }
  if (MR.cfg.debug) {
    const show = (m) => { let d = document.getElementById('dbgErr'); if (!d) { d = document.createElement('div'); d.id = 'dbgErr'; d.style.cssText = 'position:fixed;left:6px;right:6px;bottom:6px;z-index:99;background:#b00020;color:#fff;font:12px/1.3 monospace;padding:6px;max-height:30vh;overflow:auto;white-space:pre-wrap'; document.body.appendChild(d); } d.textContent = (m + '\n' + d.textContent).slice(0, 2000); };
    window.addEventListener('error', (e) => show('Erro: ' + e.message + ' (' + (e.filename || '').split('/').pop() + ':' + e.lineno + ')'));
    window.addEventListener('unhandledrejection', (e) => show('Promessa: ' + ((e.reason && e.reason.message) || e.reason)));
  }
  function askMotion() {
    // iPhone pede permissão do giroscópio num toque; no Android não precisa
    try {
      if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') DeviceOrientationEvent.requestPermission().catch(() => {});
      if (window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === 'function') DeviceMotionEvent.requestPermission().catch(() => {});
    } catch (e) { /* ok */ }
  }

  /* ---------- tela cheia, horizontal e câmera ---------- */
  G.loading = (on, title, sub, pct) => {
    $('loading').classList.toggle('off', !on);
    if (title != null) $('ldT').textContent = title;
    if (sub != null) $('ldS').textContent = sub;
    $('ldF').style.width = (pct == null ? 0 : Math.round(pct * 100)) + '%';
  };
  const IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  G.ios = IOS;
  if (IOS) document.documentElement.classList.add('ios');
  function camMsg(err) {
    if (err === 'NotAllowedError' || err === 'SecurityError') {
      return IOS
        ? 'A câmera não foi liberada. No iPhone: Ajustes > Safari > Câmera > Permitir, e toque em "Ligar a câmera" na pausa. Por enquanto, sala virtual.'
        : 'A câmera não ligou. Se o Android disse que o site não pode pedir permissões, feche as bolhas flutuantes de outros apps (tipo a do iFood) e toque em "Ligar a câmera" na pausa. Por enquanto, sala virtual.';
    }
    if (err === 'NotReadableError' || err === 'AbortError') return 'Outro app está usando a câmera. Feche ele e toque em "Ligar a câmera" na pausa. Por enquanto, sala virtual.';
    if (err === 'nocam') return 'Esse navegador não liberou a câmera (o site precisa abrir em https). Jogando na sala virtual.';
    return 'Não consegui ligar a câmera. Toque em "Ligar a câmera" na pausa pra tentar de novo. Por enquanto, sala virtual.';
  }
  G.camMsg = camMsg;
  async function enterGame(facing) {
    const el = document.documentElement;
    try { if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { /* ok */ }
    try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (e) { /* ok */ }
    if (!MR.ar.hasCam || MR.ar.facing !== facing) {
      G.loading(true, 'Ligando a câmera', 'Permita o acesso à câmera quando o navegador pedir.', 0.5);
      const ok = await MR.ar.startCamera(facing);
      G.loading(false);
      if (!ok && !MR.cfg.noCamToast) MR.toast(camMsg(MR.ar.camErr), 5000);
    }
    MR.ar.resize();
  }
  function exitGame() {
    G.inMatch = false; G.paused = false;
    MR.player.trig = false;
    MR.solo.stop();
    MR.hud.show(false);
    MR.ar.setZoom(1);
    MR.ar.gray = 0;
    MR.ar.stopCamera();
    MR.vision.stop();
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* ok */ }
    $('rotate').classList.remove('on');
    MR.audio.music('menu');
  }
  G.exitGame = exitGame;
  G.checkRotate = () => {
    const portrait = window.innerHeight > window.innerWidth * 1.05;
    const show = !!G.inMatch && portrait && !MR.ui.cur && window.innerWidth < 1000;
    $('rotate').classList.toggle('on', show);
    if (show && G.inMatch === 'solo' && !G.paused) G.pause();
  };

  /* ---------- solo ---------- */
  G.startSolo = async (cfg) => {
    G.soloCfg = cfg;
    askMotion();
    MR.audio.init();
    await enterGame('environment');
    MR.player.reset({ weapon: MR.profile.weapon });
    MR.fx.reset(); MR.hud.reset(); MR.hud.show(true);
    G.inMatch = 'solo'; G.paused = false; G.t0 = MR.now(); G.xpBefore = MR.profile.xp; G.ended = false;
    MR.ui.show(null, { noHistory: true });
    MR.ar.recenter();
    MR.solo.start(cfg);
    MR.hud.mode(cfg.mode === 'missao' ? 'MISSÃO · ' + MR.solo.D.n.toUpperCase() : 'SOBREVIVÊNCIA');
    MR.audio.music('game');
    MR.rec.begin();
    G.checkRotate();
  };
  G.soloEnd = async (win) => {
    if (G.inMatch !== 'solo' || G.ended) return;
    G.ended = true;
    const S = MR.solo, P = MR.player, mission = S.mode === 'missao';
    const time = (MR.now() - G.t0) / 1000;
    const waves = mission ? (win ? S.waves : S.wave - 1) : S.wave - 1;
    let xp = 40 + S.kills * 10 + S.heads * 5 + Math.max(0, waves) * 20 + (win ? 100 : 0);
    let coins = S.kills * 3 + (win ? 25 : 0) + Math.max(0, waves) * 2;
    if (S.diff === 2) { xp = Math.round(xp * 1.3); coins = Math.round(coins * 1.3); }
    MR.profile.xp += xp; MR.profile.coins += coins; MR.profile.played++; MR.saveProfile();
    const score = S.score + (win ? Math.max(0, Math.round(600 - time)) : 0);
    if (mission && win) {
      const prev = MR.records.mission[S.diff];
      if (!prev || score > prev.score) MR.records.mission[S.diff] = { score, kills: S.kills, heads: S.heads, time, at: Date.now() };
    }
    if (!mission) {
      MR.records.survival.push({ score, wave: S.wave, kills: S.kills, diff: S.diff, at: Date.now() });
      MR.records.survival.sort((a, b) => b.score - a.score);
      MR.records.survival = MR.records.survival.slice(0, 20);
    }
    MR.addHistory({ mp: false, mode: mission ? 'Missão' : 'Sobrevivência', win, text: score + ' pontos' });
    const acc = P.stats.shots ? Math.min(100, Math.round((P.stats.hits / P.stats.shots) * 100)) : 0;
    const clip = await MR.rec.finish();
    const weapon = P.wid;
    exitGame();
    MR.ui.showEnd({
      win, title: mission ? (win ? 'VITÓRIA' : 'DERROTA') : 'FIM DE JOGO',
      sub: mission ? (win ? 'As 5 ondas e o Brutamonte já eram' : 'Caiu na onda ' + S.wave + ' de ' + S.waves) : 'Você chegou na onda ' + S.wave,
      coins, xp, xpBefore: G.xpBefore, weapon, clip,
      stats: [['Pontos', score], ['Abates', S.kills], ['Na cabeça', S.heads], ['Precisão', acc + '%'], ['Tempo', Math.floor(time / 60) + ':' + String(Math.floor(time % 60)).padStart(2, '0')], ['Caixas', P.stats.crates]],
      again: () => G.startSolo(G.soloCfg),
    });
  };

  /* ---------- multijogador (chamado pelo mp.js) ---------- */
  G.startMp = async (cfg) => {
    await enterGame('environment');
    MR.player.reset({ hp: cfg.hp, weapon: cfg.weapon, allowed: cfg.allowed, color: cfg.color });
    MR.fx.reset(); MR.hud.reset(); MR.hud.show(true);
    G.inMatch = 'mp'; G.paused = false; G.t0 = MR.now(); G.xpBefore = MR.profile.xp; G.ended = false;
    MR.ui.show(null, { noHistory: true });
    MR.ar.recenter();
    MR.solo.start(cfg.mode === 'juntos' ? { mode: 'juntos', diff: cfg.diff, waves: cfg.waves } : { mode: 'pvp' });
    MR.audio.music('game');
    MR.rec.begin();
    if (MR.vision.ready) MR.vision.start();
    G.countdown = MR.now() + 3600;
    G.checkRotate();
  };
  G.mpEnd = async (r) => {
    if (G.inMatch !== 'mp' || G.ended) return;
    G.ended = true;
    const P = MR.player;
    let xp = 40 + r.kills * 15 + r.heads * 5 + (r.win ? 120 : 0) + (r.coopWaves || 0) * 15;
    let coins = r.kills * 4 + (r.win ? 30 : 0);
    MR.profile.xp += xp; MR.profile.coins += coins; MR.profile.played++; MR.saveProfile();
    const m = MR.records.mp;
    m.matches++; if (r.win) { m.wins++; if (r.mode === 'juntos') m.coop++; }
    m.kills += r.kills; m.deaths += r.deaths; m.heads += r.heads;
    MR.addHistory({ mp: true, mode: r.modeName, win: r.win, text: r.text || '' });
    MR.saveRecords();
    const acc = P.stats.shots ? Math.min(100, Math.round((P.stats.hits / P.stats.shots) * 100)) : 0;
    const clip = await MR.rec.finish();
    const weapon = P.wid;
    exitGame();
    MR.ui.showEnd({
      win: r.win, title: r.title, sub: r.sub, coins, xp, xpBefore: G.xpBefore, weapon, clip, mp: true,
      stats: r.mode === 'juntos'
        ? [['Ondas', r.coopWaves || 0], ['Abates', r.kills], ['Na cabeça', r.heads], ['Reviveu', r.revives || 0], ['Precisão', acc + '%']]
        : [['Eliminações', r.kills], ['Quedas', r.deaths], ['Na cabeça', r.heads], ['Precisão', acc + '%'], ['Posição', r.place || '-']],
      again: () => { MR.ui.show('sLobby', { noHistory: true }); MR.mp.backToLobby(); },
    });
  };

  /* ---------- pausa ---------- */
  G.pause = () => {
    if (!G.inMatch) return;
    MR.player.trig = false;
    $('toast').classList.remove('on');
    if (G.inMatch === 'solo') G.paused = true;
    MR.ui.renderPause();
    MR.ui.show('sPause', { noHistory: true });
  };
  $('pResume').onclick = () => { MR.audio.click(); G.paused = false; MR.ui.show(null, { noHistory: true }); G.checkRotate(); };
  $('pCenter').onclick = () => { MR.ar.recenter(); MR.toast('Mira recentralizada: a direção atual virou a frente'); };
  $('pCam').onclick = async () => {
    MR.audio.click(); askMotion();
    G.loading(true, 'Ligando a câmera', 'Permita o acesso à câmera quando o navegador pedir.', 0.5);
    const ok = await MR.ar.startCamera('environment');
    G.loading(false);
    MR.ar.resize();
    MR.ui.renderPause();
    if (ok) { MR.toast('Câmera ligada'); if (G.inMatch === 'mp' && MR.vision.ready) MR.vision.start(); }
    else MR.toast(camMsg(MR.ar.camErr), 7000);
  };
  $('pAll').onclick = () => { MR.mp.pauseAll(); };
  $('pQuit').onclick = () => {
    MR.audio.click();
    if (G.inMatch === 'mp') { MR.mp.leave(); exitGame(); MR.ui.show('sMenu', { noHistory: true }); return; }
    G.paused = false; MR.rec.cancel(); exitGame(); MR.ui.show('sMenu', { noHistory: true });
  };

  /* ---------- tiro (melhoria 2: cabeça vale o dobro) ---------- */
  function spreadDir(out, spread) {
    const cam = MR.ar.camera;
    fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
    right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    upv.set(0, 1, 0).applyQuaternion(cam.quaternion);
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
    return out.copy(fwd).addScaledVector(right, Math.cos(a) * r).addScaledVector(upv, Math.sin(a) * r).normalize();
  }
  G.shoot = (W, spread) => {
    const P = MR.player, cam = MR.ar.camera;
    if (G.countdown > MR.now()) return;
    const mul = P.dmgMul();
    let crate = false;
    if (MR.solo.active) {
      const per = new Map();
      const n = W.pellets || 1;
      for (let i = 0; i < n; i++) {
        spreadDir(dir, spread);
        const h = MR.solo.raycast(cam.position, dir);
        if (!h) continue;
        if (h.crate) { if (!crate) { MR.solo.openCrate(h.crate); crate = true; P.stats.crates++; } continue; }
        let dmg = W.dmg * (h.head ? W.head : 1) * mul;
        if (W.pellets) dmg *= MR.clamp(1 - (h.t - W.near) / (W.far - W.near) * 0.7, 0.3, 1);
        const cur = per.get(h.e) || { dmg: 0, head: false, t: h.t };
        cur.dmg += dmg; cur.head = cur.head || h.head; cur.t = Math.min(cur.t, h.t);
        per.set(h.e, cur);
      }
      let kill = false, head = false;
      per.forEach((v, e) => {
        hitPt.copy(cam.position).addScaledVector(fwd.set(0, 0, -1).applyQuaternion(cam.quaternion), v.t);
        if (MR.solo.hitEnemy(e, Math.round(v.dmg), v.head, hitPt)) kill = true;
        head = head || v.head;
      });
      if (per.size) {
        P.stats.hits++; if (head) P.stats.heads++;
        MR.fx.marker(kill ? 'kill' : head ? 'head' : 'hit');
        if (!kill) (head ? MR.audio.head : MR.audio.hit)();
        return;
      }
      if (crate) return;
    }
    if (G.inMatch === 'mp' && MR.mp.pvp()) MR.mp.shoot(W, spread * MR.ar.pxPerRad, mul);
  };

  MR.on('enemyKilled', (e, head) => {
    const P = MR.player;
    P.stats.kills++;
    MR.audio.kill(); MR.vib([20, 30, 40]);
    MR.hud.feed((head ? '✦ Na cabeça: ' : 'Eliminou: ') + (e.boss ? 'BRUTAMONTE' : e.def.name), head ? '#ffd60a' : '#ffffff');
    MR.rec.mark();
    if (G.inMatch === 'mp') MR.mp.coopKill(head, e.def.score);
  });
  // caixas de suprimento: efeito
  MR.on('crate', (kind) => {
    const P = MR.player, C = MR.models.CRATES[kind];
    const pvp = G.inMatch === 'mp' && MR.mp.pvp();
    if (kind === 'vida') { if (pvp) MR.mp.pickup('vida'); else P.heal(35); }
    else if (kind === 'escudo') { if (pvp) MR.mp.pickup('escudo'); else P.addShield(50); }
    else if (kind === 'municao') { MR.WEAPON_ORDER.forEach((id) => { P.ammo[id] = MR.WEAPONS[id].mag; }); P.reloading = 0; P.fastReload = MR.now() + 15000; }
    else if (kind === 'furia') { P.fury = MR.now() + (pvp ? 8000 : 10000); }
    MR.fx.float(C.fx.toUpperCase(), MR.ar.W / 2, MR.ar.H / 2 - 70, C.c, 24);
    MR.hud.feed(C.n + ': ' + C.fx, C.c);
  });
  MR.on('playerDown', () => {
    if (G.inMatch === 'solo') {
      MR.hud.banner('VOCÊ CAIU', '', 'bad');
      MR.audio.down();
      setTimeout(() => G.soloEnd(false), 1700);
    } else if (G.inMatch === 'mp') MR.mp.localDown();
  });

  /* ---------- laço principal ---------- */
  function loop(t) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    const now = MR.now();
    MR.ar.update(dt);
    if (G.inMatch) matchUpdate(dt, now);
    if (MR.ui.cur === 'sScan' || (G.inMatch === 'mp')) MR.vision.tick(now);
    MR.ar.render();
    drawFx(dt);
    MR.rec.frame(now);
    if (G.inMatch && (hudTimer -= dt) <= 0) { hudTimer = 0.05; MR.hud.update(); }
    if (MR.ui.cur === 'sScan') scanUpdate(now);
  }
  function matchUpdate(dt, now) {
    const P = MR.player;
    const frozen = G.paused || (G.inMatch === 'mp' && MR.mp.isPaused());
    if (!frozen) {
      if (safety.lockUntil && now > safety.lockUntil) { safety.lockUntil = 0; P.locked = false; MR.hud.safe(false); }
      P.locked = !!safety.lockUntil || G.countdown > now;
      P.update(dt, now);
      MR.solo.update(dt, now);
    } else P.trig = false;
    if (G.inMatch === 'mp') MR.mp.update(dt, now);
    MR.ar.gray = P.alive ? MR.clamp((0.3 - P.hp / P.maxHp) * 1.5, 0, 0.45) : 0.85;
    if (G.inMatch === 'solo') {
      const S = MR.solo;
      const t = (now - G.t0) / 1000;
      MR.hud.info((S.mode === 'missao' ? 'ONDA ' + S.wave + '/' + S.waves : 'ONDA ' + S.wave) + ' · ' + S.score + ' pts · ' + Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'));
    }
    if (G.countdown) {
      const left = Math.ceil((G.countdown - now) / 1000);
      if (left !== G.lastCount) {
        G.lastCount = left;
        if (left > 0) { MR.hud.banner(String(left), G.inMatch === 'mp' ? MR.mp.countdownText() : '', 'wave'); MR.audio.click(); }
        else { MR.hud.banner('VALENDO!', '', 'ok'); MR.audio.wave(); G.countdown = 0; G.lastCount = null; }
      }
    }
  }
  function drawFx(dt) {
    const c = { game: !!G.inMatch && !MR.ui.cur || MR.ui.cur === 'sPause' };
    if (G.inMatch) {
      const P = MR.player, W = P.weapon();
      c.enemies = MR.solo.active ? MR.solo.enemies : null;
      c.crates = MR.solo.active ? MR.solo.crates : null;
      c.people = G.inMatch === 'mp' ? MR.vision.people : null;
      const spread = (W.scope ? (P.ads ? W.scoped : W.spread) : W.spread * (P.ads ? 0.55 : 1)) + P.bloom;
      c.spreadPx = spread * MR.ar.pxPerRad;
      c.scope = P.ads && W.scope;
      const tgt = MR.solo.underCrosshair();
      c.crossColor = tgt && tgt.e ? '#ff3b4a' : tgt && tgt.crate ? MR.models.CRATES[tgt.crate.kind].c : (G.inMatch === 'mp' ? MR.mp.crossColor() : '#ffffff');
      c.hpPct = P.hp / P.maxHp; c.down = !P.alive;
      c.revive = G.inMatch === 'mp' ? MR.mp.reviveProgress() : 0;
    }
    if (MR.ui.cur === 'sScan') c.scan = G.scanState;
    MR.fx.draw(dt, c);
  }

  /* ---------- botões do HUD, teclado e mouse ---------- */
  function bindHold(el, on, off) {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (er) { /* ok */ } el.classList.add('on'); on(); });
    const up = () => { if (el.classList.contains('on')) { el.classList.remove('on'); off(); } };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  const fire = { L: false, R: false, K: false, M: false };
  const setFire = () => { MR.player.setTrigger(fire.L || fire.R || fire.K || fire.M); };
  function bindHud() {
    bindHold($('hFireL'), () => { fire.L = true; setFire(); }, () => { fire.L = false; setFire(); });
    bindHold($('hFireR'), () => { fire.R = true; setFire(); }, () => { fire.R = false; setFire(); });
    $('hReload').addEventListener('pointerdown', (e) => { e.preventDefault(); MR.player.reload(); });
    $('hAds').addEventListener('pointerdown', (e) => { e.preventDefault(); MR.player.toggleAds(); });
    $('hSwap').addEventListener('pointerdown', (e) => { e.preventDefault(); MR.player.cycleWeapon(); if (G.inMatch === 'mp') MR.mp.setWeapon(MR.player.wid); });
    $('hPause').addEventListener('pointerdown', (e) => { e.preventDefault(); MR.audio.click(); G.pause(); });
    bindHold($('hRevive'), () => MR.mp.reviveHold(true), () => MR.mp.reviveHold(false));
    window.addEventListener('keydown', (e) => {
      if (!G.inMatch || MR.ui.cur) return;
      if (e.code === 'Space') { fire.K = true; setFire(); e.preventDefault(); }
      else if (e.key === 'r' || e.key === 'R') MR.player.reload();
      else if (e.key === 'q' || e.key === 'Q') MR.player.toggleAds();
      else if (e.key === 'e' || e.key === 'E') { MR.player.cycleWeapon(); if (G.inMatch === 'mp') MR.mp.setWeapon(MR.player.wid); }
      else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') G.pause();
    });
    window.addEventListener('keyup', (e) => { if (e.code === 'Space') { fire.K = false; setFire(); } });
    const look = $('look');
    look.addEventListener('mousedown', (e) => {
      if (!G.inMatch || MR.ar.gyro) return;
      if (document.pointerLockElement !== look) { try { look.requestPointerLock(); } catch (er) { /* ok */ } return; }
      if (e.button === 0) { fire.M = true; setFire(); } else if (e.button === 2) MR.player.toggleAds();
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 0 && fire.M) { fire.M = false; setFire(); } });
    look.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /* ---------- modo seguro: trava a arma se a pessoa correr ---------- */
  const safety = { rms: 0, over: 0, lockUntil: 0, gx: 0, gy: 0, gz: 0, warned: 0 };
  window.addEventListener('devicemotion', (e) => {
    if (!MR.settings.safe || !G.inMatch || G.paused) return;
    let x, y, z;
    const a = e.acceleration;
    if (a && a.x != null) { x = a.x; y = a.y; z = a.z; }
    else {
      const g = e.accelerationIncludingGravity; if (!g || g.x == null) return;
      safety.gx = safety.gx * 0.9 + g.x * 0.1; safety.gy = safety.gy * 0.9 + g.y * 0.1; safety.gz = safety.gz * 0.9 + g.z * 0.1;
      x = g.x - safety.gx; y = g.y - safety.gy; z = g.z - safety.gz;
    }
    const mag2 = x * x + y * y + z * z;
    const dt = MR.clamp((e.interval || 16) / 1000, 0.004, 0.1);
    const k = 1 - Math.exp(-dt / 0.7);
    safety.rms = Math.sqrt(safety.rms * safety.rms * (1 - k) + mag2 * k);
    if (safety.rms > 6.2) safety.over += dt; else safety.over = Math.max(0, safety.over - dt * 2);
    if (safety.over > 0.5) {
      safety.lockUntil = MR.now() + 1500;
      MR.player.locked = true; MR.player.trig = false;
      MR.hud.safe(true);
      if (MR.now() - safety.warned > 4000) { safety.warned = MR.now(); MR.audio.warn(); MR.vib([80, 60, 80]); }
    }
  });
  G.safety = safety;

  /* ---------- scanner de roupa ---------- */
  G.openScanner = async () => {
    const ok = await MR.vision.ensure(true);
    if (!ok) { MR.toast('A IA de reconhecimento não carregou neste aparelho. Dá pra jogar, mas sem saber quem foi atingido.', 5000); return; }
    MR.ui.renderScanWho();
    const who = $('scWho').value;
    G.scanState = { person: null, points: [], progress: 0, samples: [], capturing: false, who };
    await scanCamera(who === MR.mp.me ? 'user' : 'environment');
    MR.vision.start();
    MR.ui.show('sScan', { noHistory: true });
  };
  async function scanCamera(facing) {
    G.loading(true, 'Ligando a câmera', '', 0.5);
    const ok = await MR.ar.startCamera(facing);
    G.loading(false);
    if (!ok) MR.toast(camMsg(MR.ar.camErr), 4000);
    MR.ar.resize();
  }
  $('scFlip').onclick = async () => { MR.audio.click(); await scanCamera(MR.ar.facing === 'user' ? 'environment' : 'user'); };
  $('scWho').onchange = async () => {
    const who = $('scWho').value;
    G.scanState.who = who;
    const want = who === MR.mp.me ? 'user' : 'environment';
    if (want !== MR.ar.facing) await scanCamera(want);
  };
  $('scBack').onclick = () => { MR.audio.click(); closeScanner(); };
  function closeScanner() {
    MR.vision.stop(); MR.ar.stopCamera();
    MR.ui.show('sLobby', { noHistory: true });
    MR.ui.renderLobby();
  }
  $('scGo').onclick = () => {
    MR.audio.click();
    if (!G.scanState.person) { $('scMsg').textContent = 'Não estou vendo ninguém. Enquadre a pessoa inteira, com luz boa.'; return; }
    G.scanState.capturing = true; G.scanState.samples = []; G.scanState.progress = 0.01; G.scanState.nextAt = 0;
  };
  function scanUpdate(now) {
    const s = G.scanState; if (!s) return;
    const p = MR.vision.largest();
    s.person = p;
    if (p && p.sig) {
      const cols = MR.vision.sigColors(p.sig);
      $('scT').style.background = cols.t; $('scL').style.background = cols.l || 'transparent';
      s.points = p.samplePts || [];
    }
    if (!s.capturing) {
      $('scMsg').textContent = p ? (p.sig && p.sig.hasLegs ? 'Pronto! Toque em CAPTURAR e fique parado.' : 'Estou vendo o tronco. Se der, afaste pra pegar as pernas também.') : 'Enquadre a pessoa da cabeça aos joelhos, a uns 2 metros.';
      return;
    }
    if (p && p.sig && now >= s.nextAt && p.sigAt > (s.lastSigAt || 0)) {
      s.samples.push(p.sig); s.lastSigAt = p.sigAt; s.nextAt = now + 110;
      s.progress = s.samples.length / 10;
    }
    if (s.samples.length >= 10) {
      const sig = MR.vision.averageSig(s.samples);
      s.capturing = false; s.progress = 0;
      MR.mp.sendSig(s.who, sig);
      MR.audio.pickup();
      const R = MR.mp.room, nm = R && R.players[s.who] ? R.players[s.who].name : '';
      MR.toast('Roupa de ' + nm + ' escaneada');
      closeScanner();
    }
  }

  boot();
})(window.MR);
