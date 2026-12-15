/* Pingo: Fúria de Bolso — fluxo do jogo, telas, HUD, 2 jogadores e online */
(function () {
  'use strict';
  const PG = window.PG;
  const T = THREE;
  const $ = (id) => document.getElementById(id);
  const esc = PG.esc;
  const canvas = $('gl');

  let renderer = null;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    $('s-load').innerHTML = '<div class="card"><h2>Ops!</h2><p>Este navegador não conseguiu abrir o 3D do jogo. Tente atualizar a página ou abrir no Chrome.</p></div>';
    return;
  }
  let pixelRatio = Math.min(window.devicePixelRatio || 1, PG.isTouch ? 1.5 : 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.setScissorTest(true);

  const input = (PG.input = new PG.Input());
  const touchUI = new PG.TouchUI($('touch'), input);
  const G = { screen: 'load', state: 'menu', world: null, session: null, paused: false, last: 0, vps: [], hud: [], countT: 0, huntT: 0, toastQ: [] };
  PG.G = G;

  /* ---------- ícones ---------- */
  const PAW = (on, s) => '<svg viewBox="0 0 24 24"' + (s ? ' style="width:' + s + 'px;height:' + s + 'px"' : '') + ' class="' + (on ? 'on' : '') + '"><g fill="' + (on ? '#ffc83d' : '#d9cfc0') + '" stroke="#1b1320" stroke-width="1.6"><ellipse cx="12" cy="15.6" rx="5.3" ry="4.4"/><ellipse cx="5.5" cy="10.2" rx="2.1" ry="2.7"/><ellipse cx="9.4" cy="6.3" rx="2.1" ry="2.7"/><ellipse cx="14.6" cy="6.3" rx="2.1" ry="2.7"/><ellipse cx="18.5" cy="10.2" rx="2.1" ry="2.7"/></g></svg>';
  const BONE = '<svg viewBox="0 0 24 24"><g fill="#fff4e0" stroke="#1b1320" stroke-width="1.4"><circle cx="5.6" cy="9.6" r="2.6"/><circle cx="5.6" cy="14.4" r="2.6"/><circle cx="18.4" cy="9.6" r="2.6"/><circle cx="18.4" cy="14.4" r="2.6"/></g><rect x="5.6" y="10.2" width="12.8" height="3.6" fill="#fff4e0"/><path d="M6.6 10.2h10.8M6.6 13.8h10.8" stroke="#1b1320" stroke-width="1.4"/></svg>';
  const LIFE = PAW(true);
  const LOCK = '<svg viewBox="0 0 24 24" style="width:18px;height:18px"><rect x="5" y="10" width="14" height="10" rx="2" fill="#1b1320"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="#1b1320" stroke-width="2.4" fill="none"/></svg>';

  /* ---------- perfis e progresso ---------- */
  const loadProfile = (i) => { const p = PG.store.get('profile' + i, null); return p && typeof p.nick === 'string' ? p : null; };
  let P1 = loadProfile(1);
  let P2 = loadProfile(2) || { nick: '', coat: 'ruivo' };
  const hasP1 = () => !!(P1 && P1.nick);
  const nick1 = () => (P1 && P1.nick) || (PG.net.me && PG.net.me.name ? PG.cleanNick(PG.net.me.name.split(' ')[0]) : '') || 'Jogador 1';
  const coat1 = () => (P1 && PG.COATS[P1.coat] ? P1.coat : 'classico');
  const nick2 = () => (P2 && P2.nick) || 'Jogador 2';
  const treasures = () => PG.store.get('treasures', {}) || {};
  const hasAcc = (id) => !!treasures()[id];
  const acc1 = () => (P1 && P1.acc && hasAcc(P1.acc) ? P1.acc : '');
  const acc2 = () => (P2 && P2.acc && hasAcc(P2.acc) ? P2.acc : '');
  const progKey = (n) => 'prog.' + PG.nickKey(n);
  const prog = (n) => { const p = PG.store.get(progKey(n), null); return p && p.stars ? p : { stars: {}, best: {} }; };
  function saveProg(n, lvl, stars, score) {
    const p = prog(n);
    p.stars[lvl] = Math.max(p.stars[lvl] || 0, stars);
    p.best[lvl] = Math.max(p.best[lvl] || 0, score);
    PG.store.set(progKey(n), p);
  }
  function levelStars(n, id) {
    let s = prog(n).stars[id] || 0;
    const key = PG.nickKey(n);
    PG.net.scores.forEach((r) => { if (r && PG.nickKey(r.nick) === key && r.lvl === id) s = Math.max(s, +r.stars || 0); });
    return s;
  }
  const isUnlocked = (n, idx) => idx === 0 || levelStars(n, PG.LEVELS[idx - 1].id) > 0;

  /* ---------- telas ---------- */
  const onShow = {};
  function show(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === 's-' + id));
    G.screen = id;
    if (onShow[id]) onShow[id]();
  }
  document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => {
    PG.audio.unlock(); PG.audio.play('click');
    const go = b.dataset.go;
    if (go === 'map' && !hasP1()) { G.afterProfile = 'map'; show('profile'); return; }
    show(go);
  }));
  document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => {
    PG.audio.play('click');
    if (G.screen === 'profile' && G.afterProfile) { G.afterProfile = null; }
    show('title');
  }));
  function toast(msg, ms) {
    const d = document.createElement('div');
    d.textContent = msg;
    $('toast').appendChild(d);
    setTimeout(() => d.remove(), ms || 3200);
  }
  PG.toast = toast;

  function setMusicLabels() {
    const m = 'Música: ' + (PG.audio.musicOn ? 'sim' : 'não'), s = 'Sons: ' + (PG.audio.sfxOn ? 'sim' : 'não');
    $('bMusic').textContent = m; $('pMusic').textContent = m;
    $('bSfx').textContent = s; $('pSfx').textContent = s;
  }
  const togMusic = () => { PG.audio.unlock(); PG.audio.setMusic(!PG.audio.musicOn); setMusicLabels(); };
  const togSfx = () => { PG.audio.unlock(); PG.audio.setSfx(!PG.audio.sfxOn); setMusicLabels(); PG.audio.play('click'); };
  $('bMusic').addEventListener('click', togMusic); $('pMusic').addEventListener('click', togMusic);
  $('bSfx').addEventListener('click', togSfx); $('pSfx').addEventListener('click', togSfx);
  $('bFull').addEventListener('click', () => {
    PG.audio.unlock();
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) { toast('Tela cheia não está disponível aqui'); return; }
    try {
      const pr = req.call(el);
      if (pr && pr.then) pr.then(() => { try { if (PG.isTouch && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* ok */ } }).catch(() => toast('Tela cheia não está disponível aqui'));
    } catch (e) { toast('Tela cheia não está disponível aqui'); }
  });
  setMusicLabels();

  /* ---------- vitrine 3D do menu ---------- */
  const SC = { scene: new T.Scene(), cam: new T.PerspectiveCamera(40, 1, 0.1, 80), t: 0, bark: 0 };
  (function buildShowcase() {
    const s = SC.scene;
    s.background = new T.Color(0x2c1f33);
    s.fog = new T.Fog(0x2c1f33, 9, 26);
    s.add(new T.HemisphereLight(0xffeedd, 0x3a2a40, 1.0));
    const d = new T.DirectionalLight(0xfff1d6, 0.7); d.position.set(3, 6, 4); s.add(d);
    const m = new PG.Merge();
    m.cyl(0x7a3b52, 0, -0.03, 0, 6, 0.06);
    m.cyl(0x9c4f6a, 0, 0.0, 0, 4.6, 0.04);
    m.cyl(0xc8687f, 0, 0.02, 0, 3.0, 0.04);
    m.box(0x3a2a44, 0, 3, -6, 24, 8, 0.3);
    m.box(0xffd27a, -3.6, 3.4, -5.8, 2.6, 2.4, 0.1);
    m.box(0x5a4466, -3.6, 3.4, -5.75, 0.12, 2.4, 0.1);
    m.box(0x5a4466, -3.6, 3.4, -5.75, 2.6, 0.12, 0.1);
    PG.DECOR.plant(m, 3.6, 0, -3.8, 0.6);
    PG.DECOR.lamp(m, -4.6, 0, -2.8, 0.55);
    m.cyl(0xe63946, 0, 0.2, 0, 1.15, 0.4);
    m.sph(0xf25c6a, 0, 0.38, 0, 1.1, 0.16, 1.1);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => m.sph(0xffc83d, a * 0.8, 0.42, b * 0.8, 0.09));
    s.add(m.mesh());
    const bm = new T.Mesh(PG.boneGeo, PG.MAT.vc);
    bm.position.set(1.4, 0.12, 0.9); bm.rotation.set(Math.PI / 2, 0, 0.7); bm.scale.setScalar(1.3);
    s.add(bm);
    const bx = new T.Mesh(new T.BoxGeometry(0.8, 0.8, 0.8), new T.MeshLambertMaterial({ map: PG.boxTex('b') }));
    bx.position.set(-1.7, 0.4, -0.6); bx.rotation.y = 0.5;
    s.add(bx);
    SC.collar = PG.makeCollarPickup();
    SC.collar.position.set(1.1, 1.5, -0.4);
    s.add(SC.collar);
    SC.setDog = function (coat, acc) {
      if (SC.dog) s.remove(SC.dog);
      SC.dog = PG.makeDog(coat, PG.COLLARS[0], acc);
      SC.dog.position.set(0, 0.44, 0);
      SC.dog.userData.baseScale = 1.9;
      s.add(SC.dog);
      SC.coat = coat;
    };
  })();
  function showcase(dt, W, H) {
    SC.t += dt;
    const t = SC.t;
    if (!SC.dog) SC.setDog(coat1(), acc1());
    const a = Math.sin(t * 0.25) * 0.5 + 0.35;
    const por = W < H;
    const r = por ? 6.4 : 5.2;
    SC.cam.position.set(Math.sin(a) * r, por ? 2.7 : 2.2, Math.cos(a) * r);
    SC.cam.lookAt(0, por ? 0.85 : 0.95, 0);
    SC.cam.aspect = W / H;
    SC.cam.fov = por ? 48 : 38;
    if (!por && G.screen === 'title') SC.cam.setViewOffset(W, H, -W * 0.2, 0, W, H);
    else if (por && G.screen === 'title') SC.cam.setViewOffset(W, H, 0, H * 0.04, W, H);
    else SC.cam.clearViewOffset();
    SC.cam.updateProjectionMatrix();
    SC.bark -= dt;
    if (SC.bark < -4.5 + Math.sin(t) * 0.5) SC.bark = 0.32;
    SC.dog.rotation.y = Math.PI - 0.3 + Math.sin(t * 0.6) * 0.35;
    PG.animateDog(SC.dog, { run: 0, air: false, vy: 0, idle: 3, bark: Math.max(0, SC.bark), t, fury: false, collar: 0 }, dt);
    SC.collar.rotation.y += dt * 2;
    SC.collar.position.y = 1.5 + Math.sin(t * 2) * 0.12;
    renderer.setViewport(0, 0, W, H);
    renderer.setScissor(0, 0, W, H);
    renderer.render(SC.scene, SC.cam);
  }

  /* ---------- perfil ---------- */
  function coatPicker(el, cur, onPick) {
    el.innerHTML = Object.keys(PG.COATS).map((k) => {
      const c = PG.COATS[k], sw = PG.coatSwatch(k);
      const hex = (n) => '#' + n.toString(16).padStart(6, '0');
      return '<button class="opt' + (k === cur ? ' sel' : '') + '" data-c="' + k + '"><span class="sw" style="background:' + hex(sw[0]) + ';--t:' + hex(sw[1]) + '"></span><span>' + esc(c.name) + '</span></button>';
    }).join('');
    el.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => {
      el.querySelectorAll('.opt').forEach((o) => o.classList.toggle('sel', o === b));
      PG.audio.play('click');
      onPick(b.dataset.c);
    }));
  }
  function accPicker(el, cur, onPick) {
    const where = (a) => { const l = PG.levelById(a.lvl); return l ? (l.boss ? 'Vença ' + l.name : 'Cave na fase ' + l.id) : ''; };
    el.innerHTML = '<button class="opt' + (!cur ? ' sel' : '') + '" data-a=""><span>Nenhum</span></button>' + PG.ACCS.map((a) => {
      const own = hasAcc(a.id);
      return '<button class="opt' + (a.id === cur ? ' sel' : '') + (own ? '' : ' lock') + '" data-a="' + a.id + '"' + (own ? '' : ' disabled') + '><span>' + (own ? esc(a.name) : '???') + '<small>' + (own ? 'Tesouro achado' : esc(where(a))) + '</small></span></button>';
    }).join('');
    el.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => {
      if (b.disabled) return;
      el.querySelectorAll('.opt').forEach((o) => o.classList.toggle('sel', o === b));
      PG.audio.play('click');
      onPick(b.dataset.a);
    }));
  }
  let draftCoat = 'classico', draftAcc = '';
  onShow.profile = () => {
    $('nick').value = (P1 && P1.nick) || (PG.net.me && PG.net.me.name ? PG.cleanNick(PG.net.me.name.split(' ')[0]) : '');
    draftCoat = coat1();
    draftAcc = acc1();
    coatPicker($('coats'), draftCoat, (c) => { draftCoat = c; SC.setDog(c, draftAcc); });
    accPicker($('accs'), draftAcc, (a) => { draftAcc = a; SC.setDog(draftCoat, a); });
    $('profTitle').textContent = hasP1() ? 'Meu pinscher' : 'Quem vai jogar?';
  };
  $('profSave').addEventListener('click', () => {
    const n = PG.cleanNick($('nick').value) || nick1();
    P1 = { nick: n, coat: draftCoat, acc: draftAcc };
    PG.store.set('profile1', P1);
    SC.setDog(draftCoat, draftAcc);
    PG.audio.play('checkpoint');
    updateHello();
    const next = G.afterProfile || 'title';
    G.afterProfile = null;
    show(next);
  });
  function updateHello() {
    $('hello').textContent = hasP1() ? 'Jogando como ' + nick1() : '';
  }

  /* ---------- mapa ---------- */
  const WORLD_NAMES = { 1: 'Mundo 1 · A Casa', 2: 'Mundo 2 · O Quintal', 3: 'Mundo 3 · A Cidade' };
  onShow.map = () => {
    const n = nick1();
    $('mapWho').textContent = 'Jogando como ' + n + '. Termine uma fase pra liberar a próxima.';
    const html = [1, 2, 3].map((w) => {
      const lv = PG.LEVELS.filter((l) => l.world === w);
      const total = lv.reduce((a, l) => a + levelStars(n, l.id), 0);
      return '<div class="world w' + w + '"><div class="wband"><span>' + WORLD_NAMES[w] + '</span><span style="font-size:16px">' + total + '/9</span></div><div class="stages">' + lv.map((l) => {
        const open = isUnlocked(n, l.index);
        const st = levelStars(n, l.id);
        const best = prog(n).best[l.id];
        const tr = PG.accByLevel(l.id);
        const trTxt = tr && hasAcc(tr.id) ? ' · tesouro ✓' : '';
        return '<button class="stage' + (l.boss ? ' boss' : '') + (open ? '' : ' lock') + '" data-l="' + l.id + '"' + (open ? '' : ' disabled') + '><b>' + (l.boss ? 'Chefão: ' : l.id + ' · ') + esc(l.name) + '</b><div class="paws">' + (open ? [0, 1, 2].map((i) => PAW(i < st)).join('') : LOCK) + '</div><small>' + (best ? 'Recorde ' + best : open ? (l.chase ? 'Fuga!' : 'Nova') : 'Bloqueada') + (open ? trTxt : '') + '</small></button>';
      }).join('') + '</div></div>';
    }).join('');
    $('worlds').innerHTML = html;
    $('worlds').querySelectorAll('.stage').forEach((b) => b.addEventListener('click', () => {
      if (b.disabled) return;
      PG.audio.unlock(); PG.audio.play('click');
      startSession({ kind: 'adv', lvl: b.dataset.l });
    }));
  };

  /* ---------- 2 jogadores ---------- */
  const duo = { where: 'local', mode: 'race', sel: { race: '1-1', hunt: 'h-casa', agility: 'ag-1', treasure: 't-quintal' }, p2coat: (P2 && P2.coat) || 'ruivo' };
  function segPick(id, key, after) {
    $(id).querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => {
      $(id).querySelectorAll('.opt').forEach((o) => o.classList.toggle('sel', o === b));
      duo[key] = b.dataset.v;
      PG.audio.play('click');
      if (after) after();
    }));
  }
  const isCoop = (mode) => !!PG.COOP_MODES[mode];
  function modeList(mode) {
    if (mode === 'hunt') return PG.HUNT_ARENAS.map((a) => ({ id: a.id, name: a.name, sub: PG.THEMES[a.theme].label }));
    if (mode === 'treasure') return PG.TREASURE_ARENAS.map((a) => ({ id: a.id, name: a.name, sub: PG.THEMES[a.theme].label }));
    if (mode === 'agility') return PG.AGILITY.map((a, i) => ({ id: a.id, name: a.name, sub: ['Fácil', 'Médio', 'Difícil'][i] || '' }));
    return PG.LEVELS.filter((l) => !l.boss).map((l) => ({ id: l.id, name: l.name, sub: 'Fase ' + l.id }));
  }
  function renderDuoLevels() {
    const list = modeList(duo.mode);
    if (!list.some((l) => l.id === duo.sel[duo.mode])) duo.sel[duo.mode] = list[0].id;
    const cur = duo.sel[duo.mode];
    $('duoLvlLbl').textContent = duo.mode === 'hunt' || duo.mode === 'treasure' ? 'Arena' : duo.mode === 'agility' ? 'Circuito' : 'Fase';
    $('duoLvl').innerHTML = list.map((l) => '<button class="opt' + (l.id === cur ? ' sel' : '') + '" data-v="' + l.id + '"><span>' + esc(l.name) + '<small>' + esc(l.sub) + '</small></span></button>').join('');
    $('duoLvl').querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => {
      $('duoLvl').querySelectorAll('.opt').forEach((o) => o.classList.toggle('sel', o === b));
      duo.sel[duo.mode] = b.dataset.v;
      PG.audio.play('click');
    }));
    $('duoP2').style.display = duo.where === 'local' ? '' : 'none';
    $('duoGo').textContent = duo.where === 'local' ? 'Começar' : ON.o ? 'Voltar pra sala com esse modo' : 'Ir para a sala online';
  }
  segPick('duoWhere', 'where', renderDuoLevels);
  segPick('duoMode', 'mode', renderDuoLevels);
  onShow.duo = () => {
    $('nick2').value = (P2 && P2.nick) || '';
    coatPicker($('coats2'), duo.p2coat, (c) => { duo.p2coat = c; });
    duo.p2acc = acc2();
    accPicker($('accs2'), duo.p2acc, (a) => { duo.p2acc = a; });
    $('duoCtl').innerHTML = PG.isTouch
      ? 'No celular ou tablet, deite a tela: cada um usa os botões do seu lado. Também dá pra ligar controles.'
      : 'Jogador 1: <kbd>WASD</kbd> anda, <kbd>Espaço</kbd> pula, <kbd>F</kbd> late. Jogador 2: setas andam, <kbd>L</kbd> pula, <kbd>K</kbd> late. Controles também funcionam.';
    renderDuoLevels();
  };
  $('duoGo').addEventListener('click', () => {
    PG.audio.unlock(); PG.audio.play('click');
    if (!hasP1()) { P1 = { nick: nick1(), coat: coat1() }; PG.store.set('profile1', P1); }
    if (duo.where === 'online') { show('online'); return; }
    P2 = { nick: PG.cleanNick($('nick2').value) || 'Jogador 2', coat: duo.p2coat, acc: duo.p2acc || '' };
    if (PG.nickKey(P2.nick) === PG.nickKey(nick1())) P2.nick = P2.nick + ' 2';
    PG.store.set('profile2', P2);
    startSession({ kind: 'duo', mode: duo.mode, lvl: duo.sel[duo.mode] });
  });

  /* ---------- sessão de jogo ---------- */
  function clearWorld() {
    if (G.world) { G.world.dispose(); G.world = null; }
    G.ghost = null;
    $('hud').innerHTML = '';
    touchUI.clear();
    $('boss').style.display = 'none';
  }
  function startSession(sess) {
    if (sess.kind !== 'online' && ON.o) ON.leave();
    clearWorld();
    G.session = sess;
    G.paused = false;
    G.winner = null; G.ended = false; G.finishT = 0; G.rivalDone = null; G.myDone = null; G.rivalLeftT = 0; G.lastGn = 0; G.coopRes = null;
    const def = sess.kind === 'adv' ? PG.levelById(sess.lvl) : PG.levelFor(sess.mode, sess.lvl);
    if (!def) { show('title'); return; }
    G.def = def;
    const mode = sess.kind === 'adv' ? 'adventure' : sess.mode;
    const arena = mode === 'hunt' || mode === 'treasure';
    G.timed = arena;
    const w = new PG.World(def, { mode, seed: sess.seed || 7 });
    G.world = w;
    const camMode = def.chase ? 'chase' : mode === 'treasure' ? 'near' : (def.boss || arena) ? 'arena' : 'follow';
    const local2 = sess.kind === 'duo';
    input.mode = local2 ? 'duo' : 'solo';
    input.clear();
    const p1 = new PG.Player(w, 0, { nick: nick1(), coat: coat1(), acc: acc1() }, { input: input.slots[0], camMode, lives: mode === 'adventure' ? 4 : 99, tag: local2 || sess.kind === 'online', duo: local2 });
    w.players.push(p1);
    if (local2) w.players.push(new PG.Player(w, 1, { nick: nick2(), coat: P2.coat || 'ruivo', acc: acc2() }, { input: input.slots[1], camMode, lives: 99, tag: true, duo: true }));
    if (sess.kind === 'online') {
      G.ghost = new PG.Ghost(w, { nick: sess.rivalNick, coat: sess.rivalCoat, acc: sess.rivalAcc || '' }, 1);
      w.ghosts.push(G.ghost);
      // cada um começa no seu lugar, pra dupla não aparecer em cima de você
      p1.who = sess.role === 'host' ? 0 : 1;
      if (sess.role === 'guest') { if (w.start2) { p1.x = w.start2.x; p1.y = w.start2.y; p1.z = w.start2.z; } else p1.x += 1.2; }
      else if (!w.start2) p1.x -= 1.2;
      p1.pz = p1.z; p1.lastGround = p1.y;
    }
    if (w.coop) { w.coop.online = sess.kind === 'online'; w.coop.myWho = p1.who; }
    w.onDeath = handleDeath;
    w.onFinish = handleFinish;
    w.onFury = handleFury;
    w.onTip = showTip;
    w.onBoost = () => { if (!G.ctxTip.bowl) { G.ctxTip.bowl = true; const n = PG.store.get('tipc.bowl', 0); if (n < 2) { PG.store.set('tipc.bowl', n + 1); showTipText('Ração turbo: fica mais rápido por 3 segundos!'); } } };
    G.foundTreasure = null; G.ctxTip = {};
    w.onTreasure = () => {
      if (sess.kind !== 'adv') return { name: null, isNew: false };
      const acc = PG.accByLevel(def.id);
      if (!acc) return null;
      const tr = treasures();
      const isNew = !tr[acc.id];
      tr[acc.id] = Date.now();
      PG.store.set('treasures', tr);
      G.foundTreasure = { name: acc.name, isNew };
      return { name: acc.name, isNew };
    };
    G.showTips = (sess.kind === 'adv' && levelStars(nick1(), def.id) === 0) || (mode === 'agility' && !PG.store.get('coop', []).some((r) => r && r.lvl === def.id));
    G.music = def.boss ? 'boss' : def.chase ? 'chase' : mode === 'treasure' ? 'tesouro' : PG.THEMES[def.theme].music;
    PG.audio.unlock();
    PG.audio.playSong(G.music);
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('on'));
    G.screen = 'game';
    $('hud').style.display = 'block';
    $('pauseBtn').style.display = 'flex';
    PG.playing = true;
    buildHUD();
    layout();
    if (def.boss) { $('boss').style.display = 'block'; }
    if (sess.kind === 'adv') {
      G.state = 'play';
      toast((def.boss ? 'Chefão: ' : 'Fase ' + def.id + ': ') + def.name, 2600);
      if (def.chase) showTipText(tipText('chase'));
    } else {
      G.state = 'count';
      G.countT = 3.4; G.lastCount = 4;
      w.players.forEach((p) => { p.frozen = true; });
      if (arena) G.huntT = mode === 'treasure' ? 120 : 90;
      if (mode === 'treasure') setTimeout(() => { if (G.world === w && !PG.store.get('tipc.treasure', 0)) { PG.store.set('tipc.treasure', 1); showTipText('Cavem os montinhos! Se sair um bicho, MORDAM. Latido deixa o bicho tonto.'); } }, 600);
    }
    canvas.focus({ preventScroll: true });
  }
  function handleDeath(p) {
    const s = G.session;
    if (s.kind === 'adv') {
      if (p.lives <= 0) { gameOver(p); return; }
      p.lives--;
    }
    p.respawn();
  }
  function handleFury(p, on) {
    if (!G.world) return;
    if (on) PG.audio.playSong('fury');
    else if (!G.world.players.some((q) => q !== p && q.fury)) PG.audio.playSong(G.music);
  }
  function handleFinish(p) {
    const s = G.session;
    if (s.kind === 'adv') {
      G.state = 'finishing'; G.finishT = 2.0;
      PG.audio.stopSong(); PG.audio.play('win');
    } else if (s.kind === 'duo') {
      if (s.mode === 'race' && !G.winner) {
        G.winner = p;
        G.state = 'finishing'; G.finishT = 2.2;
        PG.audio.stopSong(); PG.audio.play('win');
        G.world.fx.text(p.profile.nick + ' chegou!', p.x, p.y + 2, p.z, '#ffe066', true);
      } else if (s.mode === 'agility') {
        G.world.fx.text(p.profile.nick + ' chegou!', p.x, p.y + 2, p.z, '#ffe066', true);
        const other = G.world.players.find((q) => q !== p);
        if (G.world.players.every((q) => q.finished)) { G.state = 'finishing'; G.finishT = 2.0; PG.audio.stopSong(); PG.audio.play('win'); }
        else { PG.audio.play('clean'); toast('Falta ' + (other ? other.profile.nick : 'a dupla') + ' chegar!', 2600); }
      }
    } else if (s.kind === 'online' && (s.mode === 'race' || s.mode === 'agility')) {
      G.myDone = { tm: +p.time.toFixed(2), sc: p.score, bo: p.bones, fin: true };
      ON.push(true);
      PG.audio.play('win');
      if (s.mode === 'agility') toast(G.rivalDone ? 'Os dois chegaram!' : 'Você chegou! Agora falta sua dupla...', 3000);
      else toast(G.rivalDone ? 'Você chegou!' : 'Você chegou! Esperando sua dupla...', 3000);
      G.waitT = s.mode === 'agility' ? 300 : 40;
    }
  }
  function gameOver(p) {
    G.state = 'over';
    PG.audio.stopSong(); PG.audio.play('lose');
    setTimeout(() => {
      if (G.state !== 'over') return;
      endPlayUI();
      $('resCard').innerHTML = '<h2>Fim de jogo</h2><p>As vidas acabaram, mas pinscher não desiste. Bora de novo?</p><div class="stats"><span>Ossos</span><span>' + p.bones + '</span><span>Pontos</span><span>' + p.score + '</span></div><div style="display:grid;gap:10px"><button class="btn wide" id="rRetry">Tentar de novo</button><button class="btn alt wide" id="rMap">Mapa</button></div>';
      $('rRetry').onclick = () => startSession(G.session);
      $('rMap').onclick = () => quitToMenu('map');
      show('result');
    }, 900);
  }
  function endPlayUI() {
    PG.playing = false;
    $('hud').style.display = 'none';
    $('pauseBtn').style.display = 'none';
    $('boss').style.display = 'none';
    $('count').style.display = 'none';
    $('split').style.display = 'none';
    touchUI.clear();
  }
  function quitToMenu(scr) {
    if (G.session && G.session.kind === 'online' && scr !== 'online') ON.leave();
    G.state = 'menu';
    G.paused = false;
    endPlayUI();
    clearWorld();
    PG.audio.resume();
    PG.audio.playSong('title');
    SC.setDog(coat1(), acc1());
    show(scr || 'title');
  }

  /* ---------- resultados ---------- */
  function adventureResult() {
    const w = G.world, def = w.def, p = w.players[0];
    const time = p.time;
    const allBoxes = w.totalBoxes === 0 || w.brokenBoxes >= w.totalBoxes;
    const par = def.boss ? 110 : def.chase ? Math.round(w.N * 0.36) : Math.round(w.N * 0.5);
    const fast = time <= par;
    const stars = 1 + (allBoxes ? 1 : 0) + (fast ? 1 : 0);
    const bonusT = Math.max(0, Math.round((par * 1.6 - time) * 15));
    const bonus = 1000 + bonusT + (allBoxes ? 1500 : 0) + (p.deaths === 0 ? 1000 : 0);
    p.score += bonus;
    const n = nick1();
    const prevBest = prog(n).best[def.id] || 0;
    const prevStars = levelStars(n, def.id);
    saveProg(n, def.id, stars, p.score);
    const rec = { nick: n, coat: coat1(), lvl: def.id, score: p.score, time: +time.toFixed(1), stars, boxes: w.brokenBoxes };
    PG.net.saveScore(rec).then((r) => { if (r && r.record && PG.net.db) toast('Recorde salvo no ranking!'); if (PG.net.writeFail) toast('Não deu pra salvar no ranking online. Seu recorde ficou neste aparelho.', 4500); });
    const next = PG.LEVELS[def.index + 1];
    const last = !next;
    const title = def.boss ? (last ? 'Você salvou a cidade!' : 'Chefão derrotado!') : 'Chegou na casinha!';
    const ending = last ? '<p>O Barão Bigodão fugiu de foguete e os ossos voltaram pra casa. Pingo vai dormir tremendo de orgulho.</p>' : '';
    $('resCard').innerHTML = '<h2>' + title + '</h2>' + ending +
      '<div class="res-stars">' + [0, 1, 2].map((i) => '<span style="animation-delay:' + (i * 0.25) + 's">' + PAW(i < stars).replace('<svg', '<svg style="animation-delay:' + (i * 0.25) + 's"') + '</span>').join('') + '</div>' +
      (G.foundTreasure && G.foundTreasure.isNew ? '<p style="text-align:center;font-weight:900">Acessório novo liberado: ' + esc(G.foundTreasure.name) + '. Vista ele em Meu pinscher!</p>' : '') +
      '<div style="text-align:center;margin-bottom:8px">' + (p.score > prevBest ? '<span class="badge">Novo recorde!</span>' : '') + (stars > prevStars && prevStars > 0 ? ' <span class="badge" style="background:#22b8c8">Mais patinhas!</span>' : '') + '</div>' +
      '<div class="stats">' +
      '<span>Ossos</span><span>' + p.bones + '</span>' +
      '<span>Caixas</span><span>' + w.brokenBoxes + '/' + w.totalBoxes + (allBoxes ? ' ✓' : '') + '</span>' +
      '<span>Inimigos</span><span>' + p.kills + '</span>' +
      '<span>Tempo (meta ' + PG.fmtTime(par) + ')</span><span>' + PG.fmtTime(time) + (fast ? ' ✓' : '') + '</span>' +
      (G.foundTreasure ? '<span>Tesouro</span><span>' + esc(G.foundTreasure.name) + (G.foundTreasure.isNew ? ' (novo!)' : '') + '</span>' : '') +
      '<span>Bônus</span><span>+' + bonus + '</span>' +
      '<span><b>Pontos</b></span><span><b>' + p.score + '</b></span></div>' +
      '<div style="display:grid;gap:10px">' + (next ? '<button class="btn wide" id="rNext">Próxima: ' + esc(next.name) + '</button>' : '') +
      '<div class="row"><button class="btn alt" style="flex:1" id="rRetry">Jogar de novo</button><button class="btn alt" style="flex:1" id="rMap">Mapa</button></div></div>';
    if (next) $('rNext').onclick = () => startSession({ kind: 'adv', lvl: next.id });
    $('rRetry').onclick = () => startSession(G.session);
    $('rMap').onclick = () => quitToMenu('map');
    endPlayUI();
    G.state = 'result';
    show('result');
  }
  function matchRecord(mode, lvl, a, b, winnerNick, id, online) {
    return { id, mode, lvl, online: !!online, at: Date.now(), w: winnerNick || '', a, b };
  }
  /* ---------- resultado dos modos juntos ---------- */
  const CHEST = '<svg viewBox="0 0 24 24"><rect x="3.5" y="9" width="17" height="11" rx="2" fill="#c98b52" stroke="#1b1320" stroke-width="1.6"/><path d="M3.5 11c0-4 3.5-6.5 8.5-6.5s8.5 2.5 8.5 6.5z" fill="#e0a868" stroke="#1b1320" stroke-width="1.6"/><rect x="10" y="10" width="4" height="4.5" rx="1" fill="#ffc83d" stroke="#1b1320" stroke-width="1.4"/></svg>';
  function agilityPar(def, w) { return def.par || Math.round(w.N / 3.4 + (def.locks || 0) * 6 + 8); }
  function coopResult(online) {
    const w = G.world, s = G.session, c = w.coop, def = G.def;
    let A, B;
    if (!online) {
      const [p0, p1] = w.players;
      const r = (p) => ({ nick: p.profile.nick, coat: p.profile.coat, score: p.score, time: p.time, fin: !!p.finished, who: p.slot });
      A = r(p0); B = r(p1);
    } else {
      const p = w.players[0], me = G.myDone || { tm: p.time, sc: p.score, fin: p.finished }, rv = G.rivalDone || { tm: 9999, sc: 0, fin: false };
      const mine = { nick: nick1(), coat: coat1(), score: me.sc, time: me.tm, fin: !!me.fin, who: p.who };
      const theirs = { nick: s.rivalNick, coat: s.rivalCoat, score: rv.sc, time: rv.tm, fin: !!rv.fin, who: p.who ? 0 : 1 };
      A = s.role === 'host' ? mine : theirs; B = s.role === 'host' ? theirs : mine;
    }
    const id = online ? s.mid : 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const rec = { id, mode: s.mode, lvl: def.id, online: !!online, at: Date.now(), a: { nick: A.nick, coat: A.coat }, b: { nick: B.nick, coat: B.coat } };
    let title, body, stars;
    const stat = (k, v) => '<span>' + k + '</span><span>' + v + '</span>';
    const fOf = (x) => (online && x.who !== w.players[0].who ? c.remoteFaults : c.faults[x.who] || 0);
    if (s.mode === 'agility') {
      const fin = A.fin && B.fin;
      const faults = c.teamFaults();
      const raw = Math.max(A.time, B.time);
      const time = raw + faults * PG.COOP_PENALTY;
      const par = agilityPar(def, w);
      stars = fin ? 1 + (faults === 0 ? 1 : 0) + (time <= par ? 1 : 0) : 0;
      const score = A.score + B.score + (fin ? 1000 + Math.max(0, Math.round((par * 1.5 - time) * 20)) + (faults === 0 ? 800 : 0) : 0);
      Object.assign(rec, { fin, time: +time.toFixed(2), faults, score, stars });
      const prev = PG.net.coopPairBest(A.nick, B.nick, def.id, id);
      const newRec = fin && (!prev || !prev.fin || time < prev.time);
      title = !fin ? 'A dupla não terminou' : faults === 0 ? 'Percurso limpo!' : 'Percurso completo!';
      body = '<div style="text-align:center;margin-bottom:8px">' + (newRec ? '<span class="badge">Novo recorde da dupla!</span>' : '') + '</div><div class="stats">' +
        stat('Tempo da dupla', fin ? PG.fmtTime(raw) : '–') +
        stat('Faltas (' + PG.COOP_PENALTY + ' s cada)', faults + (faults ? ' = +' + faults * PG.COOP_PENALTY + ' s' : ' ✓')) +
        stat('Tempo final (meta ' + PG.fmtTime(par) + ')', fin ? PG.fmtTime(time) + (time <= par ? ' ✓' : '') : '–') +
        stat('Faltas de ' + esc(A.nick), fOf(A)) + stat('Faltas de ' + esc(B.nick), fOf(B)) +
        stat('<b>Pontos da dupla</b>', '<b>' + score + '</b>') + '</div>';
    } else {
      const score = c.team, ct = c.counts();
      stars = score >= 4200 ? 3 : score >= 2800 ? 2 : score >= 1300 ? 1 : 0;
      Object.assign(rec, { fin: true, time: 120, faults: 0, score, stars, tr: ct.tr, caught: ct.caught });
      const prev = PG.net.coopPairBest(A.nick, B.nick, def.id, id);
      const newRec = !prev || score > prev.score;
      title = score >= 4200 ? 'Dupla caçadora de tesouros!' : score > 0 ? 'Tesouros da dupla!' : 'Nenhum tesouro dessa vez';
      const who = (x) => (online ? (x.who === w.players[0].who ? c.stats[x.who] : null) : c.stats[x.who]);
      const pl = (n, a, b) => n + ' ' + (n === 1 ? a : b);
      const line = (x) => { const st = who(x); return st ? pl(st.dug, 'montinho', 'montinhos') + ', ' + pl(st.bit, 'mordida', 'mordidas') : 'cavou junto'; };
      body = '<div style="text-align:center;margin-bottom:8px">' + (newRec && score > 0 ? '<span class="badge">Novo recorde da dupla!</span>' : '') + '</div><div class="stats">' +
        stat('Tesouros', ct.tr) + stat('Bichos mordidos', ct.caught) + stat('Fugiram', ct.esc) +
        stat(esc(A.nick), line(A)) + stat(esc(B.nick), line(B)) +
        stat('<b>Pontos da dupla</b>', '<b>' + score + '</b>') + '</div>';
    }
    if (!online || !(G.rivalDone && G.rivalDone.left)) PG.net.saveCoop(rec);
    if (online && ON.o && ON.o.sync) setTimeout(() => { if (ON.o && ON.o.sync) ON.o.sync(); }, 400);
    G.coopRes = rec;
    const paws = '<div class="res-stars">' + [0, 1, 2].map((i) => '<span>' + PAW(i < stars).replace('<svg', '<svg style="animation-delay:' + (i * 0.25) + 's"') + '</span>').join('') + '</div>';
    const left = online && G.rivalDone && G.rivalDone.left;
    const btns = online
      ? '<div style="display:grid;gap:10px"><button class="btn wide" id="rLobby">' + (s.role === 'host' ? 'Jogar de novo (voltar à sala)' : 'Voltar à sala') + '</button><button class="btn alt wide" id="rLeave">Sair da sala</button></div>'
      : '<div style="display:grid;gap:10px"><button class="btn wide" id="rAgain">Jogar de novo</button><div class="row"><button class="btn alt" style="flex:1" id="rDuo">Trocar modo</button><button class="btn alt" style="flex:1" id="rRank">Ranking</button></div></div>';
    $('resCard').innerHTML = '<h2>' + (left ? 'Sua dupla saiu' : title) + '</h2><p class="note">' + esc(PG.MODE_NAMES[s.mode]) + (online ? ' online' : '') + ' · ' + esc(def.name) + ' · ' + esc(A.nick) + ' e ' + esc(B.nick) + '</p>' + paws + body + btns;
    if (online) {
      $('rLobby').onclick = () => { if (ON.o) ON.o.set({ st: 'lobby' }); quitToMenu('online'); };
      $('rLeave').onclick = () => { ON.leave(); quitToMenu('title'); };
      w.players[0].frozen = true;
    } else {
      $('rAgain').onclick = () => startSession(G.session);
      $('rDuo').onclick = () => quitToMenu('duo');
      $('rRank').onclick = () => { rankTab = 'c'; quitToMenu('rank'); };
    }
    endPlayUI();
    G.state = 'result';
    PG.audio.stopSong();
    PG.audio.play(stars > 0 ? 'win' : 'lose');
    show('result');
  }
  function duoResult() {
    if (G.world.coop) { coopResult(false); return; }
    const w = G.world, [a, b] = w.players, s = G.session;
    let win = null;
    if (s.mode === 'race') win = G.winner;
    else win = a.bones > b.bones ? a : b.bones > a.bones ? b : null;
    const card = (p) => '<div class="' + (p === win ? 'win' : '') + '"><b>' + esc(p.profile.nick) + '</b>' + (s.mode === 'race' ? 'Tempo: ' + (p.finished ? PG.fmtTime(p.time) : 'não chegou') + '<br>' : '') + 'Ossos: ' + p.bones + '<br>Pontos: ' + p.score + '</div>';
    const id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const rec = (p) => ({ nick: p.profile.nick, coat: p.profile.coat, score: p.score, bones: p.bones, time: +p.time.toFixed(2), fin: !!p.finished });
    PG.net.saveMatch(matchRecord(s.mode, s.lvl, rec(a), rec(b), win ? win.profile.nick : '', id, false));
    $('resCard').innerHTML = '<h2>' + (win ? 'Vitória de ' + esc(win.profile.nick) + '!' : 'Empate!') + '</h2><p class="note">' + (s.mode === 'race' ? 'Corrida' : 'Caça aos Ossos') + ' · ' + esc(G.def.name) + '</p><div class="duo-res">' + card(a) + card(b) + '</div><div style="display:grid;gap:10px"><button class="btn wide" id="rAgain">Revanche</button><div class="row"><button class="btn alt" style="flex:1" id="rDuo">Trocar modo</button><button class="btn alt" style="flex:1" id="rRank">Ranking</button></div></div>';
    $('rAgain').onclick = () => startSession(G.session);
    $('rDuo').onclick = () => quitToMenu('duo');
    $('rRank').onclick = () => quitToMenu('rank');
    endPlayUI();
    G.state = 'result';
    PG.audio.playSong('title');
    show('result');
  }

  /* ---------- HUD ---------- */
  function buildHUD() {
    const hud = $('hud');
    hud.innerHTML = '';
    const s = G.session, two = G.world.players.length > 1 || s.kind === 'online';
    const coop = !!G.world.coop;
    G.hud = G.world.players.map((p, i) => {
      const v = document.createElement('div');
      v.className = 'hv';
      v.innerHTML = '<div class="hrow">' + (two ? '<span class="hb nm p' + i + '"></span>' : '') +
        (coop
          ? '<span class="hb team">' + CHEST + '<b class="tw">0</b></span>' + (s.mode === 'agility' ? '<span class="hb flt"><b class="flv">0</b>&nbsp;faltas</span>' : '<span class="hb flt"><b class="crv">0</b>&nbsp;bichos</span>')
          : '<span class="hb">' + BONE + '<b class="bo">0</b></span><span class="hb sc"><b class="sc">0</b></span>') +
        (s.kind === 'adv' ? '<span class="hb lv">' + LIFE + '<b class="lvv">x4</b></span>' : '') +
        (coop ? '' : '<span class="hcol"><i></i><i></i><i></i></span>') + '<span class="sp"></span><span class="hb tm"><b class="tmv"></b></span></div>';
      hud.appendChild(v);
      const q = (c) => v.querySelector(c);
      if (two) q('.nm').textContent = p.profile.nick;
      return { v, row: q('.hrow'), bo: q('.bo'), sc: q('.sc'), lv: q('.lvv'), col: q('.hcol'), dots: v.querySelectorAll('.hcol i'), tm: q('.tmv'), tw: q('.tw'), flv: q('.flv'), crv: q('.crv'), last: {} };
    });
    if (s.kind === 'online') {
      const r = document.createElement('div');
      r.className = 'hv';
      r.style.left = '0'; r.style.right = '0'; r.style.bottom = '0'; r.style.height = '60px';
      r.innerHTML = '<div class="hrow" style="top:auto;bottom:max(8px,env(safe-area-inset-bottom));justify-content:center"><span class="hb nm p1" id="rivalHud"></span></div>';
      hud.appendChild(r);
    }
  }
  function setT(el, key, h, val) { if (h.last[key] !== val) { h.last[key] = val; el.textContent = val; } }
  function updateHUD() {
    const w = G.world, s = G.session;
    let team = 0;
    if (w.coop) {
      if (s.mode === 'treasure') team = w.coop.team;
      else {
        w.players.forEach((p) => { team += p.score; });
        const r = s.kind === 'online' && ON.o && ON.o.rival();
        if (r && r.presence && r.presence.mid === s.mid) team += +r.presence.sc || 0;
      }
    }
    w.players.forEach((p, i) => {
      const h = G.hud[i];
      if (!h) return;
      if (h.bo) setT(h.bo, 'bo', h, String(p.bones));
      if (h.sc) setT(h.sc, 'sc', h, String(p.score));
      if (h.tw) setT(h.tw, 'tw', h, String(team));
      if (h.flv) setT(h.flv, 'flv', h, String(w.coop.teamFaults()));
      if (h.crv) setT(h.crv, 'crv', h, String(w.coop.counts().caught));
      if (h.lv) setT(h.lv, 'lv', h, 'x' + Math.max(0, p.lives));
      if (h.col) {
        const cl = p.fury ? 'f' : String(p.collar);
        if (h.last.col !== cl) {
          h.last.col = cl;
          h.col.classList.toggle('fury', p.fury);
          h.dots.forEach((d, k) => d.classList.toggle('on', !p.fury && k < p.collar));
        }
      }
      let tm;
      if (G.timed) tm = PG.fmtTime(Math.max(0, G.huntT));
      else tm = PG.fmtTime(p.time);
      setT(h.tm, 'tm', h, tm);
    });
    if (w.boss) {
      $('bossName').textContent = w.boss.name;
      $('bossHp').style.width = Math.max(0, (w.boss.hp / w.boss.maxHp) * 100) + '%';
    }
    if (s.kind === 'online') {
      const rh = $('rivalHud');
      if (rh) {
        const r = ON.o && ON.o.rival();
        const pr = r && r.presence;
        const txt = pr ? (PG.cleanNick(pr.nick) || 'Dupla') + ': ' + (s.mode === 'hunt' ? (+pr.bo || 0) + ' ossos' : s.mode === 'treasure' ? 'cavando junto' : (pr.st === 'done' ? 'chegou!' : (+pr.sc || 0) + ' pts')) : 'Dupla desconectada';
        if (rh.textContent !== txt) rh.textContent = txt;
      }
    }
  }

  /* ---------- dicas ---------- */
  let tipTimer = 0;
  function tipText(key) {
    const t = PG.TIPS[key];
    if (!t) return '';
    const dev = input.lastDevice === 'pad' ? 'pad' : PG.isTouch ? 'touch' : 'kb';
    return t.all || t[dev] || t.kb;
  }
  function showTipText(txt) {
    if (!txt) return;
    const el = $('tip');
    el.textContent = txt;
    el.classList.add('on');
    clearTimeout(tipTimer);
    tipTimer = setTimeout(() => el.classList.remove('on'), 4600);
  }
  function showTip(key) { if (G.showTips) showTipText(tipText(key)); }

  /* ---------- layout das telas e do toque ----------
     O jogo mede o tamanho de verdade da área de desenho (o canvas ocupa a tela toda) em vez de confiar no
     aviso de "girou": no iPhone esse aviso chega antes de a medida mudar. A medida é conferida a cada quadro,
     e HUD e botões ficam em % da tela, então nada fica fora dela mesmo que uma medida venha atrasada. */
  function viewSize() {
    const cv = renderer.domElement;
    return [cv.clientWidth || innerWidth || 1, cv.clientHeight || innerHeight || 1];
  }
  function layout() {
    const [W, H] = viewSize();
    G.lw = W; G.lh = H;
    renderer.setSize(W, H, false);
    const n = G.world ? G.world.players.length : 1;
    const sp = $('split');
    if (n === 2) {
      if (W >= H * 0.95) {
        G.vps = [{ x: 0, y: 0, w: Math.floor(W / 2) - 2, h: H }, { x: Math.floor(W / 2) + 2, y: 0, w: W - Math.floor(W / 2) - 2, h: H }];
        G.fr = [{ l: 0, t: 0, w: 50, h: 100 }, { l: 50, t: 0, w: 50, h: 100 }];
        Object.assign(sp.style, { left: 'calc(50% - 2px)', top: '0', width: '4px', height: '100%', display: 'block' });
      } else {
        G.vps = [{ x: 0, y: 0, w: W, h: Math.floor(H / 2) - 2 }, { x: 0, y: Math.floor(H / 2) + 2, w: W, h: H - Math.floor(H / 2) - 2 }];
        G.fr = [{ l: 0, t: 0, w: 100, h: 50 }, { l: 0, t: 50, w: 100, h: 50 }];
        Object.assign(sp.style, { left: '0', top: 'calc(50% - 2px)', width: '100%', height: '4px', display: 'block' });
      }
    } else {
      G.vps = [{ x: 0, y: 0, w: W, h: H }];
      G.fr = [{ l: 0, t: 0, w: 100, h: 100 }];
      sp.style.display = 'none';
    }
    G.hud.forEach((h, i) => {
      const f = G.fr[i];
      if (!f) return;
      Object.assign(h.v.style, { left: f.l + '%', top: f.t + '%', width: f.w + '%', height: f.h + '%' });
      h.row.style.paddingRight = (f.l + f.w >= 99.5 && f.t < 1) ? '58px' : '0';
    });
    if (PG.isTouch && G.world && G.screen === 'game') touchUI.layout(G.fr.map((f, i) => ({ slot: i, f, pw: G.vps[i].w })));
  }
  // zoom de pinça (o Safari do iPhone ignora o "sem zoom" da página): os controles acompanham a parte visível
  let ovKey = '';
  function fitOverlay() {
    const vv = window.visualViewport, ov = $('ov');
    if (!ov) return;
    const s = vv ? vv.scale || 1 : 1;
    const zoomed = vv && (Math.abs(s - 1) > 0.02 || Math.abs(vv.offsetLeft) > 0.5 || Math.abs(vv.offsetTop) > 0.5);
    const key = zoomed ? [vv.offsetLeft, vv.offsetTop, vv.width, vv.height, s].map((x) => x.toFixed(1)).join() : '';
    if (key === ovKey) return;
    ovKey = key;
    if (!zoomed) { ov.removeAttribute('style'); return; }
    Object.assign(ov.style, { left: vv.offsetLeft + 'px', top: vv.offsetTop + 'px', right: 'auto', bottom: 'auto', width: vv.width * s + 'px', height: vv.height * s + 'px', transform: 'scale(' + 1 / s + ')', transformOrigin: '0 0' });
  }
  const relayout = () => { layout(); fitOverlay(); };
  addEventListener('resize', relayout);
  addEventListener('orientationchange', () => [0, 120, 300, 700, 1300].forEach((t) => setTimeout(relayout, t)));
  if (window.visualViewport) { visualViewport.addEventListener('resize', relayout); visualViewport.addEventListener('scroll', fitOverlay); }
  // bloqueia o zoom de pinça e o de dois toques no iPhone (no Android o touch-action já bloqueia)
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((t) => document.addEventListener(t, (e) => e.preventDefault(), { passive: false }));
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || (e.scale && e.scale !== 1)) e.preventDefault(); }, { passive: false });

  /* ---------- pausa ---------- */
  function pause() {
    if (G.paused || !G.world || (G.state !== 'play' && G.state !== 'count')) return;
    G.paused = true;
    if (G.session.kind === 'online') { G.world.players[0].frozen = true; }
    else PG.audio.suspend();
    $('pRestart').textContent = G.session.kind === 'online' ? 'Desistir da partida' : 'Recomeçar';
    show('pause');
  }
  function resume() {
    if (!G.paused) return;
    G.paused = false;
    PG.audio.resume();
    if (G.session.kind === 'online' && G.state === 'play') G.world.players[0].frozen = false;
    document.querySelectorAll('.screen').forEach((s) => s.classList.remove('on'));
    G.screen = 'game';
    input.clear();
    canvas.focus({ preventScroll: true });
  }
  $('pauseBtn').addEventListener('click', () => { PG.audio.unlock(); pause(); });
  $('pResume').addEventListener('click', resume);
  $('pRestart').addEventListener('click', () => {
    G.paused = false; PG.audio.resume();
    if (G.session.kind === 'online') { ON.giveUp(); return; }
    startSession(G.session);
  });
  $('pQuit').addEventListener('click', () => { PG.audio.resume(); quitToMenu(G.session && G.session.kind === 'adv' ? 'map' : 'title'); });
  input.onAny = (e) => {
    if ((e.code === 'Escape' || e.code === 'KeyP') && G.world && G.screen !== 'result') { if (G.paused) resume(); else pause(); }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (G.world && (G.state === 'play' || G.state === 'count')) pause(); PG.audio.suspend(); }
    else if (!G.paused) PG.audio.resume();
  });
  addEventListener('pointerdown', () => PG.audio.unlock(), { passive: true });
  addEventListener('keydown', () => PG.audio.unlock());

  /* ---------- ranking ---------- */
  let rankTab = 'a';
  $('tabA').addEventListener('click', () => { rankTab = 'a'; renderRank(); });
  $('tabB').addEventListener('click', () => { rankTab = 'b'; renderRank(); });
  $('tabC').addEventListener('click', () => { rankTab = 'c'; renderRank(); });
  onShow.rank = () => renderRank();
  PG.net.on(() => { if (G.screen === 'rank') renderRank(); if (G.screen === 'online') renderOnlineStart(); updateHello(); });
  const fmtDate = (at) => { try { const d = new Date(+at); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  const swatch = (coat) => { const c = PG.coatSwatch(coat); const hex = (n) => '#' + n.toString(16).padStart(6, '0'); return '<span class="sw" style="width:18px;height:18px;border-width:2px;display:inline-block;vertical-align:-3px;margin-right:6px;background:' + hex(c[0]) + ';--t:' + hex(c[1]) + '"></span>'; };
  function renderCoopRank(body) {
    const ct = PG.net.coopTable();
    if (!ct.all.length) { body.innerHTML = '<div class="empty">Nenhuma partida em dupla ainda. Joguem o Agility ou o Tesouro em Dupla!</div>'; return; }
    const pair = (r) => esc(r.a.nick) + ' &amp; ' + esc(r.b.nick);
    const paws = (n) => [0, 1, 2].map((i) => PAW(i < n, 15)).join('');
    let h = '<h3 style="font:20px \'Lilita One\',sans-serif;margin:4px 0 8px">Agility em Dupla</h3><div class="scroll"><table><tr><th>Circuito</th><th>Melhor dupla</th><th class="n">Tempo</th><th class="n">Patinhas</th></tr>' +
      PG.AGILITY.map((c) => { const b = ct.best[c.id]; return '<tr><td>' + esc(c.name) + '</td><td>' + (b ? pair(b) : '–') + '</td><td class="n">' + (b && b.fin ? PG.fmtTime(b.time) + (b.faults ? ' (' + b.faults + ' f)' : '') : '–') + '</td><td class="n">' + (b ? paws(b.stars) : '') + '</td></tr>'; }).join('') + '</table></div>';
    h += '<h3 style="font:20px \'Lilita One\',sans-serif;margin:18px 0 8px">Tesouro em Dupla</h3><div class="scroll"><table><tr><th>Arena</th><th>Melhor dupla</th><th class="n">Pontos</th><th class="n">Patinhas</th></tr>' +
      PG.TREASURE_ARENAS.map((c) => { const b = ct.best[c.id]; return '<tr><td>' + esc(c.name) + '</td><td>' + (b ? pair(b) : '–') + '</td><td class="n">' + (b ? b.score : '–') + '</td><td class="n">' + (b ? paws(b.stars) : '') + '</td></tr>'; }).join('') + '</table></div>';
    h += '<h3 style="font:20px \'Lilita One\',sans-serif;margin:18px 0 8px">Últimas partidas juntos</h3><div class="scroll"><table><tr><th>Quando</th><th>Modo</th><th>Dupla</th><th class="n">Resultado</th></tr>' + ct.all.slice(0, 12).map((r) => {
      const lv = PG.levelFor(r.mode, r.lvl);
      const res = r.mode === 'agility' ? (r.fin ? PG.fmtTime(r.time) : 'não terminou') : r.score + ' pts';
      return '<tr><td>' + esc(fmtDate(r.at)) + '</td><td>' + (r.mode === 'agility' ? 'Agility' : 'Tesouro') + (lv ? ' · ' + esc(lv.name) : '') + (r.online ? ' · online' : '') + '</td><td>' + pair(r) + '</td><td class="n">' + esc(res) + '</td></tr>';
    }).join('') + '</table></div>';
    body.innerHTML = h;
  }
  function renderRank() {
    $('tabA').classList.toggle('alt', rankTab !== 'a');
    $('tabB').classList.toggle('alt', rankTab !== 'b');
    $('tabC').classList.toggle('alt', rankTab !== 'c');
    const N = PG.net;
    let st = N.mode === 'p2p' ? 'Ranking deste aparelho. Sempre que vocês dois entram juntos numa sala online, os recordes de um passam pro outro.' : N.status === 'online' ? (N.slow && !N.loaded ? 'Conectando ao ranking online...' : 'Ranking online: todo mundo que joga por este link vê os mesmos recordes.') : N.status === 'checking' ? 'Conectando ao ranking online...' : 'Ranking deste aparelho: o online não está disponível aqui agora.';
    if (N.writeFail) st += ' Seus últimos recordes não subiram para o online; peça ao dono do jogo pra te convidar como Editor.';
    $('rankStatus').textContent = st;
    const body = $('rankBody');
    if (rankTab === 'a') {
      const rows = N.adventureTable();
      if (!rows.length) { body.innerHTML = '<div class="empty">Ninguém terminou uma fase ainda. Termine a primeira pra estrear no ranking!</div>'; return; }
      let h = '<div class="scroll"><table><tr><th>#</th><th>Nome</th><th class="n">Patinhas</th><th class="n">Fases</th><th class="n">Pontos</th></tr>' + rows.map((r, i) => '<tr' + (i === 0 ? ' class="lead"' : '') + '><td>' + (i + 1) + '</td><td>' + swatch(r.coat) + esc(r.nick) + '</td><td class="n">' + r.stars + '/27</td><td class="n">' + r.done + '/9</td><td class="n">' + r.total + '</td></tr>').join('') + '</table></div>';
      const top = rows.slice(0, 3);
      h += '<h3 style="font:20px \'Lilita One\',sans-serif;margin:18px 0 8px">Fase a fase</h3><div class="scroll"><table><tr><th>Fase</th>' + top.map((r) => '<th class="n">' + esc(r.nick) + '</th>').join('') + '</tr>' + PG.LEVELS.map((l) => {
        const vals = top.map((r) => (r.levels[l.id] ? r.levels[l.id].score : 0));
        const mx = Math.max.apply(null, vals);
        return '<tr><td>' + esc(l.id + ' ' + l.name) + '</td>' + vals.map((v) => '<td class="n' + (v && v === mx && top.length > 1 ? ' lead' : '') + '">' + (v || '–') + '</td>').join('') + '</tr>';
      }).join('') + '</table></div>';
      body.innerHTML = h;
    } else if (rankTab === 'c') {
      renderCoopRank(body);
    } else {
      const mt = N.matchTable();
      if (!mt.total) { body.innerHTML = '<div class="empty">Nenhuma partida de 2 jogadores ainda. Chame sua dupla pra uma corrida!</div>'; return; }
      const pr = mt.pairs[0];
      const [ka, kb] = pr.keys;
      const na = pr.names[ka], nb = pr.names[kb];
      let h = '<div class="vs"><div class="nm">' + esc(na) + '</div><div class="sc">' + (pr.wins[ka] || 0) + ' × ' + (pr.wins[kb] || 0) + '</div><div class="nm r">' + esc(nb) + '</div></div>' +
        '<p class="note">Corrida: ' + (pr.modes.race[ka] || 0) + ' × ' + (pr.modes.race[kb] || 0) + ' · Caça aos Ossos: ' + (pr.modes.hunt[ka] || 0) + ' × ' + (pr.modes.hunt[kb] || 0) + (pr.draws ? ' · Empates: ' + pr.draws : '') + '</p>';
      h += '<div class="scroll"><table><tr><th>Nome</th><th class="n">Vitórias</th><th class="n">Derrotas</th><th class="n">Empates</th></tr>' + mt.players.map((p, i) => '<tr' + (i === 0 ? ' class="lead"' : '') + '><td>' + esc(p.nick) + '</td><td class="n">' + p.wins + '</td><td class="n">' + p.losses + '</td><td class="n">' + p.draws + '</td></tr>').join('') + '</table></div>';
      h += '<h3 style="font:20px \'Lilita One\',sans-serif;margin:18px 0 8px">Últimas partidas</h3><div class="scroll"><table><tr><th>Quando</th><th>Modo</th><th>Vencedor</th><th class="n">Placar</th></tr>' + pr.list.map((m) => {
        const lv = PG.levelById(m.lvl) || PG.HUNT_ARENAS.find((a) => a.id === m.lvl);
        const sc = m.mode === 'hunt' ? (+m.a.bones || 0) + ' × ' + (+m.b.bones || 0) + ' ossos' : (+m.a.score || 0) + ' × ' + (+m.b.score || 0);
        return '<tr><td>' + esc(fmtDate(m.at)) + '</td><td>' + (m.mode === 'hunt' ? 'Caça' : 'Corrida') + (lv ? ' · ' + esc(lv.name) : '') + (m.online ? ' · online' : '') + '</td><td>' + (m.w ? esc(String(m.w).slice(0, 14)) : 'empate') + '</td><td class="n">' + esc(sc) + '</td></tr>';
      }).join('') + '</table></div>';
      body.innerHTML = h;
    }
  }

  /* ---------- online ---------- */
  const ON = {
    o: null, lastMid: '', sendT: 0,
    push(force) {
      if (!this.o || !G.world) return;
      const p = G.world.players[0];
      const now = performance.now();
      if (!force && now - this.sendT < 66) return;
      this.sendT = now;
      const s = G.session;
      const patch = { p: p.snapshot(), sc: p.score, bo: p.bones, st: G.myDone ? 'done' : G.state === 'count' ? 'count' : 'play', mid: s.mid };
      if (G.myDone) { patch.tm = G.myDone.tm; patch.fin = !!G.myDone.fin; }
      if (s.mode === 'hunt') patch.got = p.got.slice(-60);
      if (G.world.versus) { patch.gn = p.growlN || 0; patch.gp = p.growlAt || null; }
      if (G.world.coop) patch.co = G.world.coop.payload();
      this.o.set(patch);
    },
    leave() { if (this.o) { this.o.leave(); this.o = null; } this.lastMid = ''; },
    giveUp() {
      if (!G.world) return;
      const p = G.world.players[0];
      G.myDone = { tm: 9999, sc: p.score, bo: p.bones, fin: false };
      p.frozen = true;
      this.push(true);
      G.waitT = Math.min(G.waitT || 40, 40);
      resume();
      p.frozen = true;
      toast('Você desistiu desta partida.');
    },
  };
  function renderOnlineStart() {
    const ok = PG.net.canOnline();
    $('onWarn').textContent = PG.net.mode === 'p2p' ? 'Funciona melhor com os dois no mesmo Wi-Fi. E sempre que vocês entram juntos numa sala, os recordes dos dois se juntam no ranking.' : ok ? '' : (PG.net.status === 'checking' ? 'Conectando...' : 'O online só funciona com o jogo aberto pelo link do Claude, com os dois logados. Se você é a dupla convidada, peça pra ser convidada como Editor.');
    $('onCreate').disabled = !ok; $('onJoin').disabled = !ok;
  }
  onShow.online = () => {
    if (ON.o) { $('onStart').style.display = 'none'; $('onLobby').style.display = ''; renderLobby(); return; }
    $('onStart').style.display = ''; $('onLobby').style.display = 'none';
    renderOnlineStart();
  };
  $('onBack').addEventListener('click', () => { PG.audio.play('click'); ON.leave(); show('duo'); });
  $('onMode').addEventListener('click', () => { PG.audio.play('click'); show('duo'); });
  $('onCreate').addEventListener('click', async () => {
    PG.audio.unlock(); PG.audio.play('click');
    const code = PG.Online.code();
    await enterRoom(code, 'host');
  });
  $('onJoin').addEventListener('click', async () => {
    PG.audio.unlock(); PG.audio.play('click');
    const code = ($('onCode').value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 4) { $('onWarn').textContent = 'O código tem 4 letras ou números.'; return; }
    await enterRoom(code, 'guest');
  });
  async function enterRoom(code, role) {
    ON.leave();
    const o = PG.net.makeOnline();
    try {
      $('onWarn').textContent = 'Entrando na sala...';
      await o.join(code, role, { nick: nick1(), coat: coat1(), acc: acc1() });
    } catch (e) {
      try { o.leave(); } catch (er) { /* ok */ }
      const t = e && e.type;
      if (t === 'unavailable-id' && role === 'host' && !G.retriedCode) { G.retriedCode = true; await enterRoom(PG.Online.code(), 'host'); G.retriedCode = false; return; }
      $('onWarn').textContent = t === 'peer-unavailable' ? 'Sala não encontrada. Confira o código com quem criou a sala.'
        : t === 'connect' ? 'Achei a sala, mas os aparelhos não conseguiram se ligar. Tentem os dois no mesmo Wi-Fi.'
          : t === 'lib' || t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'timeout' ? 'Sem conexão com o servidor das salas. Confira a internet e tente de novo.'
            : 'Não deu pra entrar na sala agora. Tente de novo em alguns segundos.';
      return;
    }
    ON.o = o;
    o.onChange = () => { if (G.screen === 'online') renderLobby(); };
    $('onStart').style.display = 'none'; $('onLobby').style.display = '';
    renderLobby();
  }
  function lobbyChoice() {
    return { mode: duo.mode, lvl: duo.sel[duo.mode] };
  }
  function lvlName(mode, id) {
    const l = PG.levelFor(mode, id);
    return l ? l.name : '';
  }
  function renderLobby() {
    const o = ON.o;
    if (!o) return;
    $('onCodeShow').textContent = o.code;
    const r = o.rival();
    const rp = r ? r.presence : null;
    const me = '<div>' + swatch(coat1()) + esc(nick1()) + ' <span class="pill on">você' + (o.role === 'host' ? ' · cria a partida' : '') + '</span></div>';
    const other = rp ? '<div>' + swatch(PG.COATS[rp.coat] ? rp.coat : 'classico') + esc(PG.cleanNick(rp.nick) || 'Dupla') + ' <span class="pill on">na sala</span></div>' : '<div style="opacity:.7">Esperando sua dupla entrar com o código…</div>';
    $('onPlayers').innerHTML = me + other;
    const ch = lobbyChoice();
    if (o.role === 'host') {
      $('onInfo').textContent = PG.MODE_NAMES[ch.mode] + ' · ' + lvlName(ch.mode, ch.lvl) + (isCoop(ch.mode) ? ' (vocês jogam juntos).' : ' (um contra o outro).');
      $('onGo').style.display = '';
      $('onMode').style.display = '';
      $('onGo').disabled = !rp || rp.st !== 'lobby';
      if (rp && rp.st !== 'lobby') $('onInfo').textContent = 'Esperando ' + (PG.cleanNick(rp.nick) || 'a dupla') + ' voltar pra sala...';
    } else {
      $('onInfo').textContent = rp ? 'Esperando ' + (PG.cleanNick(rp.nick) || 'a dupla') + ' escolher o modo e começar...' : 'Procurando quem criou a sala...';
      $('onGo').style.display = 'none';
      $('onMode').style.display = 'none';
    }
  }
  $('onGo').addEventListener('click', () => {
    const o = ON.o;
    if (!o || o.role !== 'host') return;
    const r = o.rival();
    if (!r) return;
    PG.audio.unlock();
    const ch = lobbyChoice();
    const mid = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const seed = Math.floor(Math.random() * 1e9);
    ON.lastMid = mid;
    o.set({ st: 'count', mid, mode: ch.mode, lvl: ch.lvl, seed, tm: 0, fin: false, sc: 0, bo: 0, got: [], p: null, gn: 0, gp: null, co: null, at: Date.now() });
    startOnline({ mid, mode: ch.mode, lvl: ch.lvl, seed, role: 'host', rival: r.presence });
  });
  function startOnline(o) {
    startSession({ kind: 'online', mode: o.mode, lvl: o.lvl, seed: o.seed, mid: o.mid, role: o.role, rivalNick: PG.cleanNick(o.rival.nick) || 'Dupla', rivalCoat: PG.COATS[o.rival.coat] ? o.rival.coat : 'classico', rivalAcc: PG.ACCS.some((a) => a.id === o.rival.acc) ? o.rival.acc : '' });
  }
  function onlineTick(dt) {
    const o = ON.o;
    if (!o) return;
    const s = G.session;
    const r = o.rival();
    if (G.screen === 'online' && o.role === 'guest' && r && (r.presence.st === 'count' || r.presence.st === 'play') && r.presence.mid && r.presence.mid !== ON.lastMid && r.presence.mode) {
      const hp = r.presence;
      const mode = PG.MODE_NAMES[hp.mode] ? hp.mode : 'race';
      const ok = !!PG.levelFor(mode, String(hp.lvl));
      if (ok) {
        ON.lastMid = hp.mid;
        o.set({ st: 'count', mid: hp.mid, tm: 0, fin: false, sc: 0, bo: 0, got: [], p: null, gn: 0, gp: null, co: null });
        startOnline({ mid: hp.mid, mode, lvl: String(hp.lvl), seed: (+hp.seed) | 0, role: 'guest', rival: hp });
        return;
      }
    }
    if (!s || s.kind !== 'online' || !G.world) return;
    if (G.state === 'play' || G.state === 'count') ON.push(false);
    const rp = r && r.presence && r.presence.mid === s.mid ? r.presence : null;
    if (rp) {
      G.rivalLeftT = 0;
      if (rp.p) G.ghost.push(rp.p);
      if (s.mode === 'hunt' && Array.isArray(rp.got)) {
        const w = G.world;
        w.takenIds = w.takenIds || new Set();
        rp.got.forEach((id) => { if (typeof id === 'number' && !w.takenIds.has(id)) { w.takenIds.add(id); w.removeBoneById(id); } });
      }
      if (G.world.coop && rp.co) G.world.coop.mergeRemote(rp.co);
      // rosnado que veio da dupla: se você estava pertinho de onde ela rosnou, é empurrado
      if (G.world.versus) {
        const gn = +rp.gn || 0;
        if (gn > G.lastGn) {
          G.lastGn = gn;
          const me = G.world.players[0];
          if (Array.isArray(rp.gp) && !me.dead && G.state === 'play') {
            const gx = +rp.gp[0] || 0, gz = +rp.gp[1] || 0;
            if (Math.hypot(me.x - gx, me.z - gz) < 2.6) me.scareBy({ x: gx, z: gz });
          }
        }
      }
      if (rp.st === 'done' && !G.rivalDone) {
        G.rivalDone = { tm: +rp.tm || 9999, sc: +rp.sc || 0, bo: +rp.bo || 0, fin: !!rp.fin };
        if (s.mode === 'race' && !G.myDone && rp.fin) toast(PG.cleanNick(rp.nick) + ' chegou na casinha!', 2600);
        if (s.mode === 'agility' && !G.myDone && rp.fin) toast(PG.cleanNick(rp.nick) + ' chegou! Agora falta você!', 2600);
      }
      if (G.rivalDone && rp.st === 'done') { G.rivalDone.sc = +rp.sc || 0; }
    } else if (G.state === 'play') {
      G.rivalLeftT += dt;
      if (G.rivalLeftT > 6 && !G.rivalDone) {
        G.rivalDone = { tm: 9999, sc: 0, bo: 0, fin: false, left: true };
        toast('Sua dupla saiu da partida.');
        if (G.world.coop && !G.myDone) { const p = G.world.players[0]; G.myDone = { tm: +p.time.toFixed(2), sc: p.score, bo: p.bones, fin: p.finished }; G.waitT = 0; }
      }
    }
    if (G.myDone && G.waitT != null) G.waitT -= dt;
    if (G.myDone && !G.ended && (G.rivalDone || G.waitT <= 0)) {
      if (!G.rivalDone) G.rivalDone = { tm: 9999, sc: 0, bo: 0, fin: false };
      G.ended = true;
      setTimeout(onlineResult, 600);
    }
  }
  function onlineResult() {
    if (G.world && G.world.coop) { coopResult(true); return; }
    const s = G.session, me = G.myDone, rv = G.rivalDone, p = G.world.players[0];
    const myNick = nick1(), rvNick = s.rivalNick;
    let iWin = null;
    if (s.mode === 'race') {
      if (me.fin && !rv.fin) iWin = true;
      else if (!me.fin && rv.fin) iWin = false;
      else if (me.fin && rv.fin) iWin = me.tm < rv.tm ? true : me.tm > rv.tm ? false : null;
    } else iWin = me.bo > rv.bo ? true : me.bo < rv.bo ? false : null;
    const winNick = iWin === true ? myNick : iWin === false ? rvNick : '';
    const mine = { nick: myNick, coat: coat1(), score: me.sc, bones: me.bo, time: me.tm, fin: !!me.fin };
    const theirs = { nick: rvNick, coat: s.rivalCoat, score: rv.sc, bones: rv.bo, time: rv.tm, fin: !!rv.fin };
    const a = s.role === 'host' ? mine : theirs, b = s.role === 'host' ? theirs : mine;
    if (!rv.left) PG.net.saveMatch(matchRecord(s.mode, s.lvl, a, b, winNick, s.mid, true));
    if (ON.o && ON.o.sync) setTimeout(() => { if (ON.o && ON.o.sync) ON.o.sync(); }, 400);
    const card = (x, win) => '<div class="' + (win ? 'win' : '') + '"><b>' + esc(x.nick) + '</b>' + (s.mode === 'race' ? 'Tempo: ' + (x.fin ? PG.fmtTime(x.time) : 'não chegou') + '<br>' : '') + 'Ossos: ' + x.bones + '<br>Pontos: ' + x.score + '</div>';
    $('resCard').innerHTML = '<h2>' + (rv.left ? 'Sua dupla saiu' : iWin === true ? 'Você venceu!' : iWin === false ? 'Vitória de ' + esc(rvNick) + '!' : 'Empate!') + '</h2><p class="note">' + (s.mode === 'race' ? 'Corrida' : 'Caça aos Ossos') + ' online · ' + esc(G.def.name) + '</p><div class="duo-res">' + card(mine, iWin === true) + card(theirs, iWin === false) + '</div><div style="display:grid;gap:10px"><button class="btn wide" id="rLobby">' + (s.role === 'host' ? 'Revanche (voltar à sala)' : 'Voltar à sala') + '</button><button class="btn alt wide" id="rLeave">Sair da sala</button></div>';
    $('rLobby').onclick = () => { if (ON.o) ON.o.set({ st: 'lobby' }); quitToMenu('online'); };
    $('rLeave').onclick = () => { ON.leave(); quitToMenu('title'); };
    p.frozen = true;
    endPlayUI();
    G.state = 'result';
    PG.audio.stopSong();
    PG.audio.play(iWin === false ? 'lose' : 'win');
    show('result');
  }

  /* ---------- laço principal ---------- */
  let fpsT = 0, fpsN = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - G.last) / 1000;
    G.last = now;
    if (!(dt > 0) || dt > 0.25) dt = 1 / 60;
    dt = Math.min(dt, 0.05);
    input.poll();
    { const cv = renderer.domElement; if (cv.clientWidth !== G.lw || cv.clientHeight !== G.lh) layout(); }
    fitOverlay();
    const W = G.lw, H = G.lh;
    if (G.world && G.screen !== 'result') {
      if (input.slots[0].pauseP || input.slots[1].pauseP) { if (G.paused) resume(); else pause(); }
    }
    onlineTick(dt);
    const w = G.world;
    if (w && (G.state === 'play' || G.state === 'count' || G.state === 'finishing' || G.state === 'over') && (!G.paused || G.session.kind === 'online')) {
      if (G.state === 'count') {
        G.countT -= dt;
        const n = Math.ceil(G.countT - 0.4);
        if (n !== G.lastCount) {
          G.lastCount = n;
          const c = $('count');
          c.style.display = 'flex';
          if (n >= 1) { c.textContent = String(n); PG.audio.play('count'); }
          else { c.textContent = 'VAI!'; PG.audio.play('go'); }
        }
        if (G.countT <= 0) {
          $('count').style.display = 'none';
          G.state = 'play';
          w.players.forEach((p) => { p.frozen = false; p.time = 0; });
          w.clockOn = true;
          if (G.session.mode === 'hunt') w.huntRunning = true;
          if (w.coop) w.coop.start();
          if (G.session.kind === 'online') ON.push(true);
        }
      }
      const steps = Math.max(1, Math.ceil(dt / (1 / 60)));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        w.update(h);
        if (i === 0) input.slots.forEach((sl) => { sl.jumpP = false; sl.barkP = false; });
      }
      w.players.forEach((p) => p.rig.update(dt));
      if (G.state === 'play' && G.timed) {
        G.huntT -= dt;
        if (G.huntT <= 0) {
          G.huntT = 0;
          w.huntRunning = false;
          if (w.coop) w.coop.running = false;
          w.players.forEach((p) => { p.frozen = true; p.action = null; });
          PG.audio.play('win');
          if (w.coop) toast('Acabou o tempo!', 1800);
          if (G.session.kind === 'duo') { G.state = 'finishing'; G.finishT = 1.6; }
          else if (!G.myDone) { const p = w.players[0]; G.myDone = { tm: G.session.mode === 'treasure' ? 120 : 90, sc: p.score, bo: p.bones, fin: true }; G.waitT = 12; ON.push(true); G.state = 'finishing'; G.finishT = 999; }
        }
      }
      if (G.state === 'finishing') {
        G.finishT -= dt;
        if (G.finishT <= 0) {
          if (G.session.kind === 'adv') adventureResult();
          else if (G.session.kind === 'duo') duoResult();
        }
      }
      w.players.forEach((p, i) => {
        const kind = p.ctx ? p.ctx.kind : '';
        if (PG.isTouch) touchUI.setAction(i, kind);
        const tk = kind === 'dig' && p.ctx.t.big ? 'bigdig' : kind;
        if (tk && !G.ctxTip[tk]) {
          G.ctxTip[tk] = true;
          const n = PG.store.get('tipc.' + tk, 0);
          if (n < 3) { PG.store.set('tipc.' + tk, n + 1); showTipText(tipText(tk)); }
        }
      });
      updateHUD();
      for (let i = 0; i < G.vps.length; i++) {
        const v = G.vps[i], p = w.players[i];
        if (!p) continue;
        p.rig.setAspect(v.w / Math.max(1, v.h));
        w.sky.position.copy(p.rig.cam.position);
        renderer.setViewport(v.x, H - v.y - v.h, v.w, v.h);
        renderer.setScissor(v.x, H - v.y - v.h, v.w, v.h);
        renderer.render(w.scene, p.rig.cam);
      }
    } else if (w && G.paused) {
      for (let i = 0; i < G.vps.length; i++) {
        const v = G.vps[i], p = w.players[i];
        if (!p) continue;
        renderer.setViewport(v.x, H - v.y - v.h, v.w, v.h);
        renderer.setScissor(v.x, H - v.y - v.h, v.w, v.h);
        renderer.render(w.scene, p.rig.cam);
      }
    } else {
      showcase(dt, W, H);
    }
    fpsT += dt; fpsN++;
    if (fpsT > 2.5) {
      const fps = fpsN / fpsT;
      fpsT = 0; fpsN = 0;
      if (fps < 40 && pixelRatio > 0.8 && G.world) { pixelRatio = Math.max(0.75, pixelRatio - 0.25); renderer.setPixelRatio(pixelRatio); layout(); }
    }
  }

  PG.start = startSession;
  PG.renderer = renderer;
  PG.show = show;

  /* ---------- início ---------- */
  function boot() {
    PG.net.init();
    layout();
    SC.setDog(coat1(), acc1());
    updateHello();
    show('title');
    PG.audio.wanted = 'title';
    requestAnimationFrame((t) => { G.last = t; frame(t); });
  }
  let booted = false;
  const go = () => { if (!booted) { booted = true; boot(); } };
  try { document.fonts.load('48px "Lilita One"').then(go, go); } catch (e) { go(); }
  setTimeout(go, 2500);
})();
