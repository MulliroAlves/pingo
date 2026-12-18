/* Mira Real — multijogador até 10: sala, Duelo, Mata-mata, Equipes e Juntos (cooperativo, melhoria 3) */
(function (MR) {
  'use strict';
  const N = MR.net;
  const MP = (MR.mp = { room: null, me: MR.profile.pid, isHost: false, match: null, cfg: null, local: null });
  const peerPid = new Map();
  let lastSt = 0, lastHp = 0, tagT = 0, reviveT = 0, reviveOn = false, countdownTxt = '';
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const randCode = () => Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  const MODES = { duelo: 'Duelo', mata: 'Mata-mata', equipes: 'Equipes', juntos: 'Juntos' };
  const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
  const nameOf = (pid) => (MP.room && MP.room.players[pid] ? MP.room.players[pid].name : '?');
  const colorOf = (pid) => (MP.room && MP.room.players[pid] ? MP.room.players[pid].color : '#fff');

  function meInfo() {
    return { pid: MP.me, name: MR.profile.name || 'Jogador', color: MR.COLORS[MR.profile.color % MR.COLORS.length].c, weapon: MR.unlocked(MR.profile.weapon) ? MR.profile.weapon : 'viper' };
  }
  function newRoom(code) {
    return { code, phase: 'lobby', settings: { mode: 'duelo', hp: 100, goal: 5, time: 300, respawn: 8, arms: 'livres', waves: 8, diff: 1 }, players: {} };
  }

  /* ---------- criar / entrar / sair ---------- */
  MP.host = async () => {
    MR.ui.mpWarn('');
    MR.game.loading(true, 'Criando a sala', 'Conectando no servidor de salas…', 0.3);
    let code = randCode(), ok = false, err = '';
    for (let i = 0; i < 4 && !ok; i++) {
      try { await N.hostRoom(code); ok = true; }
      catch (e) { err = (e && e.type) || 'erro'; if (err === 'unavailable-id') code = randCode(); else break; }
    }
    MR.game.loading(false);
    if (!ok) { MR.ui.mpWarn(N.errText(err)); N.close(); return; }
    MP.isHost = true; MP.room = newRoom(code); MP.match = null;
    const me = meInfo();
    MP.room.players[me.pid] = Object.assign(me, { team: 0, ready: true, sig: null, host: true, joined: Date.now(), online: true });
    N.onMsg = hostMsg; N.onClose = hostClose;
    enterLobby();
  };
  MP.join = async (code) => {
    MR.ui.mpWarn('');
    MR.game.loading(true, 'Entrando na sala ' + code, 'Conectando…', 0.3);
    try { await N.joinRoom(code); }
    catch (e) { MR.game.loading(false); MR.ui.mpWarn(N.errText((e && e.type) || 'erro')); N.close(); return; }
    MP.isHost = false; MP.room = null; MP.match = null; MP.full = false;
    N.onMsg = guestMsg; N.onClose = guestClose;
    N.send(Object.assign({ t: 'hello', v: 1 }, meInfo()));
    const t0 = Date.now();
    while (!MP.room && !MP.full && Date.now() - t0 < 9000) await new Promise((r) => setTimeout(r, 100));
    MR.game.loading(false);
    if (MP.full) { MR.ui.mpWarn('A sala está cheia: já tem 10 pessoas.'); MP.leave(); return; }
    if (!MP.room) { MR.ui.mpWarn('Conectei, mas a sala não respondeu. Tente de novo.'); MP.leave(); return; }
    enterLobby();
  };
  function enterLobby() {
    MR.ui.show('sLobby', { noHistory: true });
    MR.ui.renderLobby();
    MR.vision.ensure(false);
    try { history.replaceState(null, '', location.pathname + location.search + '#SALA-' + MP.room.code); } catch (e) { /* ok */ }
  }
  MP.leave = () => {
    if (!MP.isHost && N.host) N.send({ t: 'bye' });
    N.close();
    MP.room = null; MP.match = null; MP.isHost = false; MP.cfg = null; peerPid.clear();
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ok */ }
  };

  /* ---------- anfitrião: recebe mensagens ---------- */
  function pidPeer(pid) { for (const [k, v] of peerPid) if (v === pid) return k; return null; }
  function sendPid(pid, msg) {
    if (pid === MP.me) { guestMsg(msg, true); return; }
    const peer = pidPeer(pid);
    if (peer) N.sendTo(peer, msg);
  }
  function hostMsg(d, peerId) {
    if (d.t === 'hello') { onHello(d, peerId); return; }
    const pid = peerPid.get(peerId);
    if (!pid || !MP.room || !MP.room.players[pid]) return;
    handle(pid, d);
  }
  function onHello(d, peerId) {
    const R = MP.room;
    const pid = clean(d.pid, 24) || peerId;
    const known = R.players[pid];
    if (!known && Object.keys(R.players).length >= 10) { N.sendTo(peerId, { t: 'full' }); return; }
    peerPid.forEach((v, k) => { if (v === pid && k !== peerId) peerPid.delete(k); });
    peerPid.set(peerId, pid);
    const color = /^#[0-9a-f]{6}$/i.test(d.color) ? d.color : '#ffffff';
    if (known) Object.assign(known, { name: clean(d.name, 14) || known.name, color, online: true });
    else {
      const teams = [0, 0];
      Object.values(R.players).forEach((p) => { teams[p.team || 0]++; });
      R.players[pid] = { pid, name: clean(d.name, 14) || 'Jogador', color, weapon: MR.WEAPONS[d.weapon] ? d.weapon : 'viper', team: teams[0] <= teams[1] ? 0 : 1, ready: false, sig: null, host: false, joined: Date.now(), online: true };
    }
    broadcastRoom();
    if (R.phase === 'play' && MP.match && !MP.match.over) {
      if (!MP.match.st[pid]) MP.match.st[pid] = newSt(MP.match, MP.match.mode !== 'duelo');
      else MP.match.st[pid].left = false;
      N.sendTo(peerId, { t: 'start', m: startPayload() });
    }
  }
  function hostClose(peerId) {
    const pid = peerPid.get(peerId);
    peerPid.delete(peerId);
    if (!pid || !MP.room || !MP.room.players[pid]) return;
    const p = MP.room.players[pid];
    if (MP.room.phase === 'lobby') delete MP.room.players[pid];
    else {
      p.online = false;
      const s = MP.match && MP.match.st[pid];
      if (s && !MP.match.over) { s.alive = false; s.respawnAt = 0; s.left = true; s.down = false; hostEvent({ k: 'left', v: pid }); checkWin(); }
    }
    broadcastRoom();
  }
  function roomSnap() { const R = MP.room; return { code: R.code, phase: R.phase, settings: R.settings, players: R.players }; }
  function broadcastRoom() {
    if (!MP.isHost || !MP.room) return;
    N.broadcast({ t: 'room', r: roomSnap() });
    refreshRoomUi();
  }
  function refreshRoomUi() {
    if (MR.ui.cur === 'sLobby') MR.ui.renderLobby();
    if (MR.ui.cur === 'sScan') MR.ui.renderScanWho();
  }
  // ação do jogador: o anfitrião processa direto, os outros mandam pro anfitrião
  function act(d) { if (MP.isHost) handle(MP.me, d); else N.send(d); }

  function handle(pid, d) {
    const R = MP.room, p = R.players[pid];
    if (!p) return;
    switch (d.t) {
      case 'set': {
        if ('ready' in d) p.ready = !!d.ready;
        if (d.weapon && MR.WEAPONS[d.weapon]) p.weapon = d.weapon;
        if ('team' in d && R.settings.mode === 'equipes') {
          const target = R.players[d.who || pid];
          if (target && (target.pid === pid || p.host)) target.team = d.team ? 1 : 0;
        }
        broadcastRoom(); break;
      }
      case 'sig': {
        const target = R.players[d.who];
        const sig = MR.vision.cleanSig(d.sig);
        if (target && sig) { target.sig = sig; broadcastRoom(); }
        break;
      }
      case 'setting': if (p.host && d.k in R.settings) { R.settings[d.k] = d.v; broadcastRoom(); } break;
      case 'hit': onHit(pid, d); break;
      case 'pick': onPick(pid, d.kind); break;
      case 'down': onDown(pid); break;
      case 'hp': if (MP.match && MP.match.st[pid] && MP.match.mode === 'juntos') { const s = MP.match.st[pid]; s.hp = MR.clamp(+d.hp || 0, 0, 999); s.sh = MR.clamp(+d.sh || 0, 0, 50); } break;
      case 'ckill': onCoopKill(pid, d); break;
      case 'clear': if (MP.match && d.wave === MP.match.wave) MP.match.cleared[pid] = true; break;
      case 'rev': onRevive(pid, d); break;
      case 'pause': onPause(pid, !!d.on); break;
      default: break;
    }
  }

  /* ---------- convidado: recebe mensagens ---------- */
  function guestMsg(d, local) {
    switch (d.t) {
      case 'room':
        if (MP.isHost && !local) return;
        MP.room = d.r;
        refreshRoomUi();
        break;
      case 'full': MP.full = true; break;
      case 'start': if (!MP.isHost || local) onStart(d.m); break;
      case 'st': onSt(d.s, false); break;
      case 'ev': onEv(d.e); break;
      case 'lobby': if (MP.room) MP.room.phase = 'lobby'; refreshRoomUi(); break;
      default: break;
    }
  }
  function guestClose() {
    if (!MP.room) return;
    MR.toast('A sala caiu: quem criou saiu ou perdeu a conexão.', 5000);
    const inMatch = MR.game.inMatch === 'mp';
    MP.room = null; MP.match = null; MP.cfg = null; N.close();
    if (inMatch) { MR.rec.cancel(); MR.game.exitGame(); }
    MR.ui.show('sMp', { noHistory: true });
  }

  /* ---------- sala: ajustes ---------- */
  MP.setSetting = (k, v) => { if (MP.isHost) handle(MP.me, { t: 'setting', k, v }); };
  MP.setReady = (on) => act({ t: 'set', ready: !!on });
  MP.setTeam = (who, team) => act({ t: 'set', who, team });
  MP.setWeapon = (id) => { if (MP.room) act({ t: 'set', weapon: id }); };
  MP.sendSig = (who, sig) => act({ t: 'sig', who, sig });

  /* ---------- começar a partida (anfitrião) ---------- */
  function newSt(m, alive) { return { hp: m.hp, sh: 0, alive: !!alive, k: 0, d: 0, hs: 0, respawnAt: 0, down: false, rev: 0, lastHit: 0, left: false }; }
  MP.start = () => {
    if (!MP.isHost || !MP.room) return;
    const R = MP.room, s = R.settings;
    const m = {
      id: Math.random().toString(36).slice(2, 8), mode: s.mode, hp: s.mode === 'juntos' ? 100 : s.hp, goal: s.goal, respawn: s.respawn,
      arms: s.arms, waves: s.waves, diff: s.diff, time: (s.mode === 'mata' || s.mode === 'equipes') ? s.time : 0,
      st: {}, teamK: [0, 0], wave: 0, cleared: {}, score: 0, paused: false, pausedBy: '', over: false,
      startAt: Date.now() + 3600, endsAt: 0, nextWaveAt: 0,
    };
    if (m.time) m.endsAt = m.startAt + m.time * 1000;
    Object.values(R.players).filter((p) => p.online).forEach((p) => { m.st[p.pid] = newSt(m, true); });
    if (m.mode === 'juntos') m.nextWaveAt = m.startAt + 400;
    MP.match = m; R.phase = 'play';
    broadcastRoom();
    N.broadcast({ t: 'start', m: startPayload() });
    onStart(startPayload());
  };
  function startPayload() {
    const m = MP.match;
    return { id: m.id, mode: m.mode, hp: m.hp, goal: m.goal, respawn: m.respawn, arms: m.arms, waves: m.waves, diff: m.diff, time: m.time };
  }
  function onStart(m) {
    MP.cfg = m;
    if (!MP.isHost) MP.match = { mode: m.mode, st: {}, teamK: [0, 0], wave: 0, score: 0, paused: false, left: 0, leftAt: MR.now(), over: false };
    const me = (MP.room && MP.room.players[MP.me]) || meInfo();
    const weapon = m.arms === 'viper' ? 'viper' : (MR.WEAPONS[me.weapon] ? me.weapon : 'viper');
    countdownTxt = {
      duelo: 'Duelo: o último de pé vence', mata: 'Mata-mata: ' + m.goal + ' eliminações',
      equipes: 'Equipes: ' + m.goal + ' eliminações pro time', juntos: 'Juntos: ' + m.waves + ' ondas de Sombras',
    }[m.mode];
    MP.local = { kills: 0, deaths: 0, heads: 0, revives: 0 };
    reviveT = 0; reviveOn = false;
    MR.game.startMp({ mode: m.mode, hp: m.hp, weapon, allowed: m.arms === 'viper' ? ['viper'] : null, color: me.color, diff: m.diff, waves: m.waves })
      .then(() => {
        MR.hud.mode(MODES[m.mode].toUpperCase());
        MR.vision.ensure(false).then((ok) => {
          if (ok && MR.game.inMatch === 'mp') MR.vision.start();
          else if (!ok && m.mode !== 'juntos') MR.toast('A IA não carregou neste celular: você leva tiro, mas não consegue acertar ninguém.', 6000);
        });
      });
  }
  MP.countdownText = () => countdownTxt;
  MP.pvp = () => !!(MP.cfg && MP.cfg.mode !== 'juntos');
  MP.isPaused = () => !!(MP.match && MP.match.paused);

  /* ---------- por quadro ---------- */
  MP.update = (dt, now) => {
    if (!MP.match || !MP.cfg) return;
    tagT -= dt;
    if (tagT <= 0) { tagT = 0.2; assignTags(); }
    updateRevive(dt);
    if (MP.cfg.mode === 'juntos' && now - lastHp > 400) { lastHp = now; act({ t: 'hp', hp: MR.player.hp, sh: MR.player.sh }); }
    hudInfo(now);
    if (!MP.isHost || MP.match.over) return;
    const m = MP.match, t = Date.now();
    if (!m.paused && t >= m.startAt) {
      for (const pid in m.st) {
        const s = m.st[pid];
        if (!s.alive && s.respawnAt && t >= s.respawnAt && !s.left) { s.alive = true; s.hp = m.hp; s.sh = 0; s.respawnAt = 0; hostEvent({ k: 'respawn', v: pid }); }
      }
      if (m.endsAt && t >= m.endsAt) endMatch('time');
      if (m.mode === 'juntos') coopTick(t);
    }
    if (t - lastSt > 200) { lastSt = t; const snap = stPayload(); N.broadcast({ t: 'st', s: snap }); onSt(snap, true); }
  };
  function stPayload() {
    const m = MP.match, st = {};
    for (const pid in m.st) { const s = m.st[pid]; st[pid] = { hp: Math.round(s.hp), sh: Math.round(s.sh), alive: s.alive, k: s.k, d: s.d, hs: s.hs, down: s.down, rev: s.rev, left: s.left, ra: s.respawnAt ? Math.max(0, s.respawnAt - Date.now()) : 0 }; }
    return { st, teamK: m.teamK, wave: m.wave, score: m.score, paused: m.paused, pausedBy: m.pausedBy, left: m.endsAt ? Math.max(0, m.endsAt - Date.now()) : 0, waiting: m.startAt > Date.now() };
  }
  function onSt(s, local) {
    const m = MP.match;
    if (!m || !MP.cfg) return;
    if (!local) { m.st = s.st; m.teamK = s.teamK; m.wave = s.wave; m.score = s.score; }
    m.left = s.left; m.leftAt = MR.now();
    const wasPaused = m.shownPause;
    m.paused = s.paused; m.pausedBy = s.pausedBy;
    if (m.paused !== wasPaused) {
      m.shownPause = m.paused;
      if (m.paused) MR.hud.down(true, 'PAUSA GERAL', nameOf(m.pausedBy) + ' pausou o jogo. Pra voltar: ⏸ e "Retomar pra todos".');
      else { MR.hud.down(false); MR.hud.banner('VALENDO!', 'o jogo voltou', 'ok'); }
    }
    const mine = s.st[MP.me];
    const P = MR.player;
    if (mine && MP.cfg.mode !== 'juntos' && !m.paused) {
      P.hp = mine.hp; P.sh = mine.sh;
      if (P.alive && !mine.alive && !s.waiting) { P.alive = false; P.trig = false; MR.hud.down(true, 'ELIMINADO', respawnText(mine)); }
      else if (!P.alive && mine.alive) { P.alive = true; MR.hud.down(false); }
      else if (!P.alive) MR.hud.down(true, 'ELIMINADO', respawnText(mine));
    }
  }
  function respawnText(mine) {
    if (MP.cfg.mode === 'duelo') return 'Você está fora desta rodada. Fique parado num canto até acabar.';
    return mine && mine.ra ? 'Você volta em ' + Math.ceil(mine.ra / 1000) + ' s. Volte pro seu canto.' : 'Voltando…';
  }
  function hudInfo(now) {
    const m = MP.match, c = MP.cfg;
    const left = m.left ? Math.max(0, m.left - (now - m.leftAt)) : 0;
    const clock = left ? ' · ' + Math.floor(left / 60000) + ':' + String(Math.floor((left % 60000) / 1000)).padStart(2, '0') : '';
    const mine = m.st[MP.me] || {};
    let t = '';
    if (c.mode === 'duelo') t = Object.values(m.st).filter((s) => s.alive && !s.left).length + ' de pé';
    else if (c.mode === 'mata') t = 'Você ' + (mine.k || 0) + '/' + c.goal + clock;
    else if (c.mode === 'equipes') t = 'AZUL ' + m.teamK[0] + ' × ' + m.teamK[1] + ' LARANJA' + clock;
    else t = 'ONDA ' + (m.wave || 0) + '/' + c.waves + ' · ' + (m.score || 0) + ' pts';
    MR.hud.info(t);
  }

  /* ---------- tiro em pessoas (cliente) ---------- */
  const compact = (s) => (s ? { t: s.t.map((v) => Math.round(v * 1000) / 1000), l: s.l ? s.l.map((v) => Math.round(v * 1000) / 1000) : null } : null);
  MP.shoot = (W, spreadPx, mul) => MP.shootAt(MR.ar.W / 2, MR.ar.H / 2, W, spreadPx, mul);
  MP.shootAt = (cx, cy, W, spreadPx, mul) => {
    const tol = W.pellets ? Math.max(26, (spreadPx || 0) * 0.7) : Math.max(5, (spreadPx || 0) * 0.6);
    const h = MR.vision.hitTest(cx, cy, tol);
    if (!h) return;
    MP.lastShotTrack = h.p;
    MR.fx.marker(h.head ? 'head' : 'hit');
    act({ t: 'hit', sig: compact(h.p.sig), head: h.head, wid: W.id, dist: Math.round(MR.vision.distance(h.p) * 10) / 10, fury: mul > 1 });
  };

  /* ---------- anfitrião: acerto, dano, eliminação ---------- */
  function bestMatch(sig, pids) {
    if (!sig) return null;
    let best = null;
    for (const pid of pids) {
      const ps = MP.room.players[pid] && MP.room.players[pid].sig;
      if (!ps) continue;
      const d = MR.vision.compare(sig, ps);
      if (!best || d < best.d) best = { pid, d };
    }
    return best;
  }
  function onHit(spid, d) {
    const m = MP.match;
    if (!m || m.over || m.paused || Date.now() < m.startAt || m.mode === 'juntos') return;
    const s = m.st[spid];
    if (!s || !s.alive) return;
    const W = MR.WEAPONS[m.arms === 'viper' ? 'viper' : d.wid] || MR.WEAPONS.viper;
    const t = Date.now();
    if (t - s.lastHit < W.rate * 0.6) return;
    s.lastHit = t;
    const others = Object.keys(m.st).filter((pid) => pid !== spid && m.st[pid].alive && !m.st[pid].left);
    if (!others.length) return;
    const sig = MR.vision.cleanSig(d.sig ? Object.assign({ tc: '#000000' }, d.sig) : null);
    let target = null;
    if (m.mode === 'equipes') {
      const myTeam = MP.room.players[spid].team || 0;
      const enemies = others.filter((pid) => (MP.room.players[pid].team || 0) !== myTeam);
      const allies = others.filter((pid) => (MP.room.players[pid].team || 0) === myTeam);
      const best = bestMatch(sig, others);
      if (best && allies.indexOf(best.pid) >= 0) {
        const be = bestMatch(sig, enemies);
        if (!be || be.d - best.d > 0.08) { sendPid(spid, { t: 'ev', e: { k: 'ally' } }); return; }
        target = be.pid;
      } else if (best) target = best.pid;
      else if (enemies.length) target = enemies.length === 1 ? enemies[0] : MR.pick(enemies);
    } else if (others.length === 1) target = others[0];
    else {
      const best = bestMatch(sig, others);
      target = best ? best.pid : MR.pick(others);
    }
    if (!target) return;
    let dmg = W.pvp;
    if (W.pellets) dmg = MR.lerp(W.pvp, W.pvpFar, MR.clamp(((+d.dist || 5) - W.near) / (W.far - W.near), 0, 1));
    if (d.head) dmg *= W.head;
    if (d.fury) dmg *= 1.5;
    applyDamage(target, Math.round(dmg), spid, !!d.head);
  }
  function applyDamage(vpid, dmg, spid, head) {
    const m = MP.match, v = m.st[vpid];
    if (!v || !v.alive) return;
    let rest = dmg;
    if (v.sh > 0) { const a = Math.min(v.sh, rest); v.sh -= a; rest -= a; }
    v.hp = Math.max(0, v.hp - rest);
    const e = { k: 'hit', s: spid, v: vpid, dmg, head, hp: Math.round(v.hp), sh: Math.round(v.sh) };
    sendPid(spid, { t: 'ev', e });
    if (vpid !== spid) sendPid(vpid, { t: 'ev', e });
    if (v.hp <= 0) kill(vpid, spid, head);
  }
  function kill(vpid, spid, head) {
    const m = MP.match, v = m.st[vpid], s = m.st[spid];
    v.alive = false; v.d++;
    if (s) { s.k++; if (head) s.hs++; }
    if (m.mode === 'equipes') m.teamK[MP.room.players[spid].team || 0]++;
    if (m.mode === 'mata' || m.mode === 'equipes') v.respawnAt = Date.now() + m.respawn * 1000;
    hostEvent({ k: 'kill', s: spid, v: vpid, head });
    checkWin();
  }
  function onPick(pid, kind) {
    const m = MP.match;
    if (!m || m.over || m.mode === 'juntos') return;
    const s = m.st[pid];
    if (!s || !s.alive) return;
    if (kind === 'vida') s.hp = Math.min(m.hp, s.hp + 35);
    else if (kind === 'escudo') s.sh = Math.min(50, s.sh + 50);
  }
  function checkWin() {
    const m = MP.match;
    if (!m || m.over) return;
    const active = Object.keys(m.st).filter((pid) => !m.st[pid].left);
    if (m.mode === 'duelo') { if (active.filter((pid) => m.st[pid].alive).length <= 1) endMatch('last'); }
    else if (m.mode === 'mata') { if (active.some((pid) => m.st[pid].k >= m.goal)) endMatch('goal'); }
    else if (m.mode === 'equipes') {
      if (m.teamK[0] >= m.goal || m.teamK[1] >= m.goal) endMatch('goal');
      else if ([0, 1].some((tm) => !active.some((pid) => (MP.room.players[pid].team || 0) === tm))) endMatch('alone');
    }
    if (!m.over && m.mode !== 'juntos' && active.length <= 1) endMatch('alone');
  }
  function hostEvent(e, only) {
    const msg = { t: 'ev', e };
    if (only) { only.forEach((pid) => sendPid(pid, msg)); return; }
    N.broadcast(msg);
    onEv(e);
  }
  function endMatch(reason) {
    const m = MP.match;
    if (!m || m.over) return;
    m.over = true;
    MP.room.phase = 'end';
    const pids = Object.keys(m.st);
    const rank = pids.map((pid) => ({ pid, k: m.st[pid].k, d: m.st[pid].d, hs: m.st[pid].hs, alive: m.st[pid].alive && !m.st[pid].left, rev: m.st[pid].rev || 0, team: (MP.room.players[pid] || {}).team || 0 }))
      .sort((a, b) => (m.mode === 'duelo' ? (b.alive ? 1 : 0) - (a.alive ? 1 : 0) : 0) || b.k - a.k || a.d - b.d);
    let winners = [], winTeam = -1;
    if (m.mode === 'duelo') winners = rank.filter((r) => r.alive).map((r) => r.pid);
    else if (m.mode === 'mata') { const top = rank[0] ? rank[0].k : 0; winners = top > 0 ? rank.filter((r) => r.k === top).map((r) => r.pid) : []; }
    else if (m.mode === 'equipes') {
      winTeam = m.teamK[0] === m.teamK[1] ? -1 : m.teamK[0] > m.teamK[1] ? 0 : 1;
      if (reason === 'alone') { const alive = pids.filter((pid) => !m.st[pid].left); if (alive.length) winTeam = (MP.room.players[alive[0]] || {}).team || 0; }
      winners = winTeam < 0 ? [] : pids.filter((pid) => ((MP.room.players[pid] || {}).team || 0) === winTeam);
    } else winners = reason === 'coopWin' ? pids : [];
    hostEvent({ k: 'end', r: { mode: m.mode, reason, winners, winTeam, teamK: m.teamK, rank, wave: m.wave, waves: m.waves, score: m.score } });
    broadcastRoom();
  }

  /* ---------- Juntos (cooperativo) ---------- */
  function coopTick(t) {
    const m = MP.match;
    const active = Object.keys(m.st).filter((pid) => !m.st[pid].left);
    if (m.wave >= 1 && active.length && active.every((pid) => m.st[pid].down)) { endMatch('down'); return; }
    if (m.nextWaveAt && t >= m.nextWaveAt) {
      m.wave++; m.cleared = {}; m.nextWaveAt = 0;
      for (const pid in m.st) { const s = m.st[pid]; if (s.down && !s.left) { s.down = false; s.alive = true; s.hp = 50; } }
      hostEvent({ k: 'wave', n: m.wave, seed: Math.floor(Math.random() * 1e9) });
      return;
    }
    if (m.nextWaveAt || m.wave < 1 || !active.length) return;
    // a onda acaba quando todo mundo de pé limpou a sua parte
    const done = active.every((pid) => m.cleared[pid] || m.st[pid].down) && active.some((pid) => !m.st[pid].down && m.cleared[pid]);
    if (done) {
      if (m.wave >= m.waves) { endMatch('coopWin'); return; }
      m.nextWaveAt = t + 4500;
      hostEvent({ k: 'waveDone', n: m.wave });
    }
  }
  function onDown(pid) {
    const m = MP.match;
    if (!m || m.mode !== 'juntos' || m.over) return;
    const s = m.st[pid];
    if (!s || s.down) return;
    s.down = true; s.alive = false; s.d++;
    hostEvent({ k: 'down', v: pid });
  }
  function onCoopKill(pid, d) {
    const m = MP.match;
    if (!m || m.mode !== 'juntos') return;
    const s = m.st[pid];
    if (!s) return;
    s.k++; if (d.head) s.hs++;
    m.score += MR.clamp(+d.score || 100, 0, 2000) + (d.head ? 50 : 0);
  }
  function onRevive(pid, d) {
    const m = MP.match;
    if (!m || m.mode !== 'juntos' || m.over) return;
    const r = m.st[pid];
    if (!r || r.down) return;
    const downs = Object.keys(m.st).filter((q) => q !== pid && m.st[q].down && !m.st[q].left);
    if (!downs.length) return;
    let target = downs[0];
    if (downs.length > 1 && d.sig) { const b = bestMatch(MR.vision.cleanSig(Object.assign({ tc: '#000000' }, d.sig)), downs); if (b) target = b.pid; }
    const s = m.st[target];
    s.down = false; s.alive = true; s.hp = 50; r.rev = (r.rev || 0) + 1;
    hostEvent({ k: 'rev', v: target, by: pid });
  }
  MP.coopKill = (head, score) => { if (MP.cfg && MP.cfg.mode === 'juntos') act({ t: 'ckill', head: !!head, score }); };
  MP.localDown = () => {
    if (!MP.cfg || MP.cfg.mode !== 'juntos') return;
    MR.solo.clearForDown();
    MR.audio.down();
    act({ t: 'down' });
    MR.hud.down(true, 'VOCÊ CAIU', 'Um colega pode te reviver mirando em você e segurando REVIVER. Se ninguém vier, você volta na próxima onda.');
  };
  MR.on('waveClear', (n) => {
    if (MR.game.inMatch !== 'mp' || !MP.cfg || MP.cfg.mode !== 'juntos') return;
    act({ t: 'clear', wave: n });
    MR.hud.banner('ONDA LIMPA', 'Esperando o resto do grupo', 'ok');
  });
  MP.reviveHold = (on) => { reviveOn = !!on; if (!on) reviveT = 0; };
  MP.reviveProgress = () => (reviveOn ? reviveT / 2 : 0);
  function updateRevive(dt) {
    const m = MP.match;
    const show = !!(m && MP.cfg.mode === 'juntos' && MR.player.alive && Object.keys(m.st).some((pid) => pid !== MP.me && m.st[pid].down && !m.st[pid].left));
    MR.hud.revive(show, reviveOn);
    if (!show || !reviveOn) { reviveT = 0; return; }
    const vis = MR.vision.running && MR.vision.ready;
    const h = vis ? MR.vision.hitTest(MR.ar.W / 2, MR.ar.H / 2, 30) : null;
    if (h || !vis) reviveT += dt; else reviveT = Math.max(0, reviveT - dt * 0.5);
    if (reviveT >= 2) { reviveT = 0; reviveOn = false; act({ t: 'rev', sig: h ? compact(h.p.sig) : null }); }
  }

  /* ---------- pausa geral (segurança) ---------- */
  MP.pauseAll = () => {
    const on = !(MP.match && MP.match.paused);
    act({ t: 'pause', on });
    MR.ui.show(null, { noHistory: true });
    MR.game.checkRotate();
  };
  function onPause(pid, on) {
    const m = MP.match;
    if (!m || m.over) return;
    const t = Date.now();
    if (on && !m.paused) { m.paused = true; m.pausedBy = pid; m.pauseStart = t; }
    else if (!on && m.paused) {
      m.paused = false;
      const dur = t - (m.pauseStart || t);
      if (m.endsAt) m.endsAt += dur;
      if (m.nextWaveAt) m.nextWaveAt += dur;
      for (const q in m.st) if (m.st[q].respawnAt) m.st[q].respawnAt += dur;
    } else return;
    lastSt = 0;
    hostEvent({ k: 'pause', on: m.paused, by: pid });
  }

  /* ---------- eventos (todos os aparelhos) ---------- */
  function onEv(e) {
    const P = MR.player, me = MP.me;
    if (!MP.match) return;
    switch (e.k) {
      case 'hit':
        if (e.v === me && MP.cfg.mode !== 'juntos') {
          P.hp = e.hp; P.sh = e.sh;
          P.hurtFx(e.dmg, 0);
          MR.hud.feed(nameOf(e.s) + ' te acertou: −' + e.dmg + (e.head ? ' (cabeça)' : ''), '#ff3b4a');
        }
        if (e.s === me) {
          P.stats.hits++; if (e.head) P.stats.heads++;
          (e.head ? MR.audio.head : MR.audio.hit)();
          const t = MR.vision.people.find((x) => x.info && x.info.pid === e.v) || MP.lastShotTrack;
          if (t) {
            const key = 'p' + e.v, prev = MP.dmgAcc && MP.dmgAcc[key];
            const total = (prev && MR.now() - prev.at < 1600 ? prev.total : 0) + e.dmg;
            MP.dmgAcc = MP.dmgAcc || {}; MP.dmgAcc[key] = { total, at: MR.now() };
            MR.fx.dmgNumber(key, t, total, e.head);
          }
        }
        break;
      case 'kill':
        MR.hud.feed(nameOf(e.s) + (e.head ? '  ✦  ' : '  ▸  ') + nameOf(e.v), colorOf(e.s));
        if (e.s === me) { MP.local.kills++; if (e.head) MP.local.heads++; P.stats.kills++; MR.fx.marker('kill'); MR.audio.kill(); MR.vib([20, 30, 40]); MR.rec.mark(); }
        if (e.v === me) { MP.local.deaths++; P.alive = false; P.trig = false; MR.audio.down(); MR.hud.down(true, 'ELIMINADO', 'Por ' + nameOf(e.s) + '. ' + respawnText(null)); }
        break;
      case 'respawn':
        if (e.v === me) { P.alive = true; P.hp = MP.cfg.hp; P.sh = 0; MR.hud.down(false); MR.hud.banner('DE VOLTA!', '', 'ok'); MR.audio.revive(); }
        break;
      case 'left': MR.hud.feed(nameOf(e.v) + ' saiu da partida'); break;
      case 'ally': MR.fx.marker('ally'); MR.fx.float('ALIADO!', MR.ar.W / 2, MR.ar.H / 2 - 50, '#35e86c', 20); break;
      case 'pause': MR.hud.feed(nameOf(e.by) + (e.on ? ' pausou pra todos' : ' retomou o jogo'), '#ffd60a'); break;
      case 'wave':
        if (MR.game.inMatch === 'mp') {
          if (!P.alive) { P.revive(50); MR.hud.down(false); }
          MR.solo.nextWave(e.n, e.seed);
        }
        break;
      case 'waveDone': MR.hud.banner('ONDA ' + e.n + ' CONCLUÍDA', 'A próxima vem em 4 segundos', 'ok'); break;
      case 'down': if (e.v !== me) { MR.hud.feed(nameOf(e.v) + ' caiu! Mire nele e segure REVIVER', '#ffd60a'); MR.audio.warn(); } break;
      case 'rev':
        if (e.v === me) { P.revive(50); MR.hud.down(false); MR.hud.banner('REVIVIDO', 'por ' + nameOf(e.by), 'ok'); }
        else MR.hud.feed(nameOf(e.by) + ' reviveu ' + nameOf(e.v), '#35e86c');
        if (e.by === me) { MP.local.revives++; MR.audio.revive(); }
        break;
      case 'end': onEnd(e.r); break;
      default: break;
    }
  }
  function onEnd(r) {
    const me = MP.me;
    const win = r.winners.indexOf(me) >= 0;
    const idx = r.rank.findIndex((x) => x.pid === me);
    const mine = r.rank[idx] || { k: 0, d: 0, hs: 0 };
    let title, sub;
    if (r.mode === 'juntos') { title = win ? 'VITÓRIA' : 'DERROTA'; sub = win ? 'O grupo limpou as ' + r.waves + ' ondas · ' + r.score + ' pts' : 'Todo mundo caiu na onda ' + r.wave; }
    else if (r.mode === 'equipes') { title = r.winTeam < 0 ? 'EMPATE' : win ? 'VITÓRIA' : 'DERROTA'; sub = 'Azul ' + r.teamK[0] + ' × ' + r.teamK[1] + ' Laranja'; }
    else {
      title = win ? 'VITÓRIA' : 'DERROTA';
      sub = win ? (r.mode === 'duelo' ? 'Você foi o último de pé' : 'Ninguém fez mais eliminações que você') : (r.winners.length ? 'Venceu: ' + r.winners.map(nameOf).join(', ') : 'Ninguém venceu');
    }
    MR.game.mpEnd({
      win, title, sub, mode: r.mode, modeName: MODES[r.mode], kills: mine.k, deaths: mine.d, heads: mine.hs, revives: MP.local ? MP.local.revives : 0,
      place: idx >= 0 ? (idx + 1) + 'º de ' + r.rank.length : '-', coopWaves: r.mode === 'juntos' ? (win ? r.waves : Math.max(0, r.wave - 1)) : 0,
      text: r.mode === 'juntos' ? r.score + ' pts' : mine.k + ' eliminações',
    });
  }
  MP.backToLobby = () => {
    if (!MP.room) { MR.ui.show('sMp', { noHistory: true }); return; }
    if (MP.isHost) {
      MP.room.phase = 'lobby'; MP.match = null;
      Object.values(MP.room.players).forEach((p) => { if (!p.host) p.ready = false; if (!p.online) delete MP.room.players[p.pid]; });
      broadcastRoom();
      N.broadcast({ t: 'lobby' });
    }
    MR.ui.renderLobby();
  };

  /* ---------- nomes em cima das pessoas ---------- */
  function assignTags() {
    const m = MP.match, R = MP.room;
    if (!m || !R) return;
    const others = Object.keys(R.players).filter((pid) => pid !== MP.me && !(m.st[pid] && m.st[pid].left));
    const myTeam = (R.players[MP.me] || {}).team || 0;
    for (const t of MR.vision.people) {
      let pid = null;
      if (others.length === 1) pid = others[0];
      else if (t.sig) { const b = bestMatch(t.sig, others); if (b && b.d < 0.5) pid = b.pid; }
      if (!pid) { t.info = null; continue; }
      const p = R.players[pid], s = m.st[pid] || {};
      const ally = m.mode === 'juntos' || (m.mode === 'equipes' && (p.team || 0) === myTeam);
      t.info = { pid, name: p.name, color: m.mode === 'equipes' ? MR.TEAMS[p.team || 0].c : p.color, hp: s.hp == null ? null : s.hp, max: MP.cfg.hp, ally, down: !!s.down };
    }
  }
  MP.crossColor = () => {
    const h = MR.vision.running ? MR.vision.hitTest(MR.ar.W / 2, MR.ar.H / 2, 3) : null;
    if (!h) return '#ffffff';
    return h.p.info ? (h.p.info.ally ? '#35e86c' : '#ff3b4a') : '#ffd60a';
  };
  MP.lowOpponent = () => {
    const m = MP.match;
    if (!m || !MP.cfg || MP.cfg.mode === 'juntos') return false;
    return Object.keys(m.st).some((pid) => pid !== MP.me && m.st[pid].alive && m.st[pid].hp < MP.cfg.hp * 0.5);
  };
  MP.boardHtml = () => {
    const m = MP.match, R = MP.room;
    if (!m || !R) return '';
    const co = MP.cfg && MP.cfg.mode === 'juntos';
    const rows = Object.keys(m.st).map((pid) => ({ pid, s: m.st[pid], p: R.players[pid] || { name: '?', color: '#fff' } }))
      .sort((a, b) => b.s.k - a.s.k || a.s.d - b.s.d);
    return '<div class="r h"><span></span><span>Jogador</span><span>' + (co ? 'Abates' : 'Elim.') + '</span><span>' + (co ? 'Caiu' : 'Quedas') + '</span><span>' + (co ? 'Reviveu' : 'Cabeça') + '</span></div>' +
      rows.map((r) => `<div class="r"><span class="dot" style="background:${MR.esc(r.p.color)}"></span><span>${MR.esc(r.p.name)}${r.pid === MP.me ? ' (você)' : ''}${r.s.left ? ' · saiu' : ''}</span><span>${r.s.k}</span><span>${r.s.d}</span><span>${co ? r.s.rev || 0 : r.s.hs}</span></div>`).join('');
  };
  MP.pickup = (kind) => act({ t: 'pick', kind });

  MR.on('netError', (t) => { if (MP.isHost && (t === 'network' || t === 'server-error' || t === 'socket-error')) MR.toast('O servidor de salas oscilou. Quem já está na sala continua conectado.', 4000); });
})(window.MR);
