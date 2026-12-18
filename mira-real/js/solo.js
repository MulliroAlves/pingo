/* Mira Real — Sombras virtuais: ondas, chefe, sobrevivência, caixas de suprimento (solo e Juntos) */
(function (MR) {
  'use strict';
  const T = THREE;
  const FLOOR = -1.45;
  const S = (MR.solo = { active: false, enemies: [], crates: [], wave: 0, waves: 0, score: 0, kills: 0, heads: 0, state: 'idle', mode: 'missao', diff: 1 });
  let lasers = [], tracers = [], flashes = [], particles = null, nextId = 1;
  const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), cam = new T.Vector3();

  S.DIFF = [
    { n: 'Recruta', hp: 0.8, acc: 0.7, dmg: 0.7, spd: 0.9, aim: 1.25 },
    { n: 'Soldado', hp: 1, acc: 1, dmg: 1, spd: 1, aim: 1 },
    { n: 'Elite', hp: 1.3, acc: 1.18, dmg: 1.3, spd: 1.15, aim: 0.8 },
  ];
  const TYPES = {
    sombra: { hp: 60, spd: 1.25, aim: 1.45, cd: 2.3, acc: 0.55, dmg: 8, stop: [5, 7.5], shots: 1, score: 100, name: 'Sombra' },
    batedor: { hp: 36, spd: 2.25, aim: 1.0, cd: 1.7, acc: 0.45, dmg: 6, stop: [3.8, 5.4], shots: 1, score: 120, zig: true, name: 'Batedor' },
    chefe: { hp: 520, spd: 0.75, aim: 1.8, cd: 3.1, acc: 0.6, dmg: 7, stop: [6, 7.4], shots: 3, score: 1500, boss: true, name: 'Brutamonte' },
  };
  S.TYPES = TYPES;
  const MISSION = [
    { list: ['sombra', 'sombra', 'sombra'], alive: 2, spread: 50 },
    { list: ['sombra', 'batedor', 'sombra', 'sombra', 'sombra'], alive: 3, spread: 100 },
    { list: ['batedor', 'sombra', 'batedor', 'sombra', 'batedor', 'sombra', 'sombra'], alive: 3, spread: 200 },
    { list: ['sombra', 'sombra', 'batedor', 'sombra', 'batedor', 'sombra', 'batedor', 'sombra', 'sombra'], alive: 4, spread: 360 },
    { list: ['chefe', 'sombra', 'sombra', 'batedor', 'sombra', 'batedor'], alive: 3, spread: 360, boss: true },
  ];
  function genWave(n, rnd) {
    if (S.mode === 'missao') return MISSION[n - 1];
    const count = 3 + Math.floor(n * 1.6);
    const list = [];
    const boss = n % 5 === 0;
    if (boss) list.push('chefe');
    for (let i = 0; i < count; i++) list.push(n > 1 && rnd() < 0.3 + Math.min(0.2, n * 0.02) ? 'batedor' : 'sombra');
    return { list, alive: Math.min(2 + Math.floor(n / 2), 6), spread: n < 2 ? 100 : 360, boss };
  }

  S.init = () => {
    const sc = MR.ar.scene;
    particles = new MR.models.Particles(sc, 90);
    S.particles = particles;
    for (let i = 0; i < 8; i++) { const l = MR.models.line(0xff2a3a, 0.006, 0.5); sc.add(l); lasers.push(l); }
    for (let i = 0; i < 10; i++) { const l = MR.models.line(0xfff0a0, 0.012, 0.95); sc.add(l); tracers.push({ m: l, t: 0, from: new T.Vector3(), to: new T.Vector3() }); }
    for (let i = 0; i < 6; i++) { const f = MR.models.flash(); sc.add(f); flashes.push({ s: f, t: 0 }); }
  };

  /* ---------- começar / parar ---------- */
  // cfg: { mode: 'missao' | 'sobrevivencia' | 'juntos', diff, seed }
  S.start = (cfg) => {
    S.stop();
    S.active = true; S.mode = cfg.mode || 'missao'; S.diff = cfg.diff == null ? 1 : cfg.diff;
    S.D = S.DIFF[S.diff];
    S.wave = 0; S.waves = S.mode === 'missao' ? MISSION.length : (cfg.waves || 0);
    S.score = 0; S.kills = 0; S.heads = 0; S.t = 0; S.flawless = true;
    S.crateTimer = MR.rand(14, 20); S.state = 'idle';
    S.queue = []; S.spawnTimer = 0; S.waveTimer = 0;
    S.cratesAlways = S.mode === 'pvp';
    if (S.mode === 'missao' || S.mode === 'sobrevivencia') S.nextWave(1);
  };
  S.stop = () => {
    S.enemies.forEach(removeEnemy); S.enemies = [];
    S.crates.forEach((c) => MR.ar.scene.remove(c.g)); S.crates = [];
    lasers.forEach((l) => (l.visible = false)); tracers.forEach((t) => { t.t = 0; t.m.visible = false; });
    flashes.forEach((f) => { f.t = 0; f.s.visible = false; });
    if (particles) particles.clear();
    S.active = false; S.state = 'idle';
  };

  S.nextWave = (n, seed) => {
    S.wave = n;
    const rnd = MR.rng(seed || (n * 7919 + 13));
    const w = genWave(n, rnd);
    S.queue = w.list.slice();
    S.maxAlive = w.alive + (S.diff === 2 ? 1 : 0);
    S.spread = w.spread;
    S.state = 'banner'; S.waveTimer = 2.2; S.spawnTimer = 0.4;
    S.waveDamage = MR.player.stats ? MR.player.stats.taken : 0;
    if (w.boss) { MR.hud.banner('CHEFE: BRUTAMONTE', 'Mira na cabeça, ele aguenta muito tiro', 'boss'); MR.audio.boss(); }
    else { MR.hud.banner('ONDA ' + n + (S.waves ? ' de ' + S.waves : ''), n === 1 ? 'Gire o corpo pra achar as Sombras' : (S.spread >= 360 ? 'Elas vêm de todos os lados' : ''), 'wave'); MR.audio.wave(); }
    MR.emit('wave', n);
  };

  /* ---------- inimigos ---------- */
  function spawn(type) {
    const def = TYPES[type], D = S.D;
    const rig = MR.models.soldier(type === 'chefe' ? 'chefe' : type);
    const yaw = MR.ar.camYaw();
    const half = (S.spread / 2) * Math.PI / 180;
    const b = S.spread >= 360 ? Math.random() * Math.PI * 2 : yaw + MR.rand(-half, half);
    const d = MR.rand(11, 14.5);
    const e = {
      id: nextId++, type, def, rig, hp: def.hp * D.hp, maxHp: def.hp * D.hp,
      pos: new T.Vector3(Math.sin(b) * d, FLOOR, -Math.cos(b) * d),
      state: 'spawn', t: 0, phase: Math.random() * 6, aim: 0, stop: MR.rand(def.stop[0], def.stop[1]),
      zig: Math.random() * 6, dmgTotal: 0, lastHit: 0, flinch: 0, deadT: 0, laser: null, shotsLeft: 0, burstT: 0,
      head: new T.Vector3(), chest: new T.Vector3(), strafe: 0, strafeT: 0, rise: 0, boss: !!def.boss, stepT: 0,
    };
    rig.root.position.copy(e.pos);
    rig.root.position.y = FLOOR - 2;
    MR.ar.scene.add(rig.root);
    S.enemies.push(e);
    const rel = MR.wrap(b - yaw);
    MR.audio.spawn(Math.sin(rel));
    particles.burst(v1.set(e.pos.x, FLOOR + 0.1, e.pos.z), 0xb06bff, 14, 2.2, 0.35, 0.8, 1.5);
    if (e.boss) MR.hud.boss(e);
    return e;
  }
  function removeEnemy(e) {
    if (e.laser) { e.laser.visible = false; e.laser = null; }
    MR.ar.scene.remove(e.rig.root);
    e.rig.dispose();
  }
  function freeLaser() { return lasers.find((l) => !l.visible) || null; }
  function fireTracer(from, to) {
    const t = tracers.find((x) => x.t <= 0) || tracers[0];
    t.from.copy(from); t.to.copy(to); t.t = 0.12;
  }
  function muzzleFlash(pos) {
    const f = flashes.find((x) => x.t <= 0) || flashes[0];
    f.s.position.copy(pos); f.s.visible = true; f.t = 0.06;
    f.s.scale.setScalar(0.55); f.s.material.rotation = Math.random() * 6;
  }

  S.update = (dt, now) => {
    if (!S.active) return;
    S.t += dt;
    const P = MR.player;
    cam.copy(MR.ar.camera.position);
    // fluxo das ondas
    if (S.state === 'banner') {
      S.waveTimer -= dt;
      if (S.waveTimer <= 0) S.state = 'fight';
    } else if (S.state === 'fight') {
      S.spawnTimer -= dt;
      const alive = S.enemies.filter((e) => e.state !== 'dead').length;
      if (S.queue.length && alive < S.maxAlive && S.spawnTimer <= 0) {
        spawn(S.queue.shift());
        S.spawnTimer = MR.rand(1.1, 2.4);
      }
      if (!S.queue.length && alive === 0 && !S.enemies.length) waveClear();
    } else if (S.state === 'break') {
      S.waveTimer -= dt;
      if (S.waveTimer <= 0) {
        if (S.mode === 'missao' && S.wave >= S.waves) { S.state = 'done'; MR.game.soloEnd(true); }
        else if (S.mode !== 'juntos') S.nextWave(S.wave + 1);
      }
    }
    // inimigos
    for (let i = S.enemies.length - 1; i >= 0; i--) {
      const e = S.enemies[i];
      updateEnemy(e, dt, now, P);
      if (e.state === 'dead' && e.deadT > 2.3) { removeEnemy(e); S.enemies.splice(i, 1); }
    }
    // caixas de suprimento
    updateCrates(dt, now);
    // traçantes e clarões
    tracers.forEach((t) => {
      if (t.t <= 0) { t.m.visible = false; return; }
      t.t -= dt;
      const k = 1 - Math.max(0, t.t) / 0.12;
      v1.lerpVectors(t.from, t.to, Math.max(0, k - 0.35)); v2.lerpVectors(t.from, t.to, Math.min(1, k + 0.05));
      MR.models.setLine(t.m, v1, v2);
    });
    flashes.forEach((f) => { if (f.t > 0) { f.t -= dt; if (f.t <= 0) f.s.visible = false; } });
    particles.update(dt);
  };

  function waveClear() {
    S.state = 'break';
    S.waveTimer = 3.6;
    S.score += 200;
    const flaw = MR.player.stats && MR.player.stats.taken === S.waveDamage;
    if (flaw) S.score += 150;
    if (S.mode === 'juntos') { S.state = 'waiting'; MR.emit('waveClear', S.wave); return; }
    const last = S.mode === 'missao' && S.wave >= S.waves;
    MR.hud.banner(last ? 'MISSÃO CUMPRIDA' : 'ONDA CONCLUÍDA', flaw ? '+350 pontos · sem levar tiro' : '+200 pontos', 'ok');
    if (!last && Math.random() < 0.7) S.crateTimer = Math.min(S.crateTimer, 1.2);
    MR.emit('waveClear', S.wave);
  }

  function updateEnemy(e, dt, now, P) {
    const def = e.def, D = S.D, rig = e.rig;
    e.flinch = Math.max(0, e.flinch - dt * 5);
    v1.set(cam.x - e.pos.x, 0, cam.z - e.pos.z);
    const dist = v1.length();
    e.dist = dist;
    const dir = dist > 0.001 ? v1.multiplyScalar(1 / dist) : v1.set(0, 0, 1);
    let walk = 0;
    if (e.state === 'spawn') {
      e.rise = Math.min(1, e.rise + dt * 1.6);
      e.t += dt;
      if (e.rise >= 1) { e.state = 'walk'; e.t = 0; }
    } else if (e.state === 'walk') {
      walk = 1;
      const spd = def.spd * D.spd * (e.boss ? 1 : 1);
      // ziguezague dos batedores
      let lat = 0;
      if (def.zig) { e.zig += dt * 2.6; lat = Math.sin(e.zig) * 0.9; }
      e.pos.x += (dir.x * spd + -dir.z * lat) * dt;
      e.pos.z += (dir.z * spd + dir.x * lat) * dt;
      e.phase += dt * spd * 5.2;
      e.stepT -= dt;
      if (e.stepT <= 0 && dist < 9) { e.stepT = 0.42; MR.audio.step(panOf(e)); }
      if (dist <= e.stop) { e.state = 'aim'; e.t = 0; e.aimDur = def.aim * D.aim * MR.rand(0.9, 1.15); MR.audio.charge(panOf(e)); }
    } else if (e.state === 'aim') {
      e.t += dt;
      if (!P.alive) { e.t = Math.min(e.t, 0.2); }
      if (e.t >= e.aimDur) { e.state = 'fire'; e.shotsLeft = def.shots; e.burstT = 0; }
    } else if (e.state === 'fire') {
      e.burstT -= dt;
      if (e.burstT <= 0 && e.shotsLeft > 0) { enemyShoot(e, P); e.shotsLeft--; e.burstT = 0.16; }
      if (e.shotsLeft <= 0 && e.burstT <= 0) {
        e.state = 'cool'; e.t = 0; e.cd = def.cd * MR.rand(0.85, 1.2);
        e.strafe = (Math.random() < 0.5 ? -1 : 1) * (e.boss ? 0.35 : MR.rand(0.6, 1.2)); e.strafeT = MR.rand(0.6, 1.3);
      }
    } else if (e.state === 'cool') {
      e.t += dt;
      if (e.strafeT > 0) {
        e.strafeT -= dt; walk = 0.8;
        e.pos.x += -dir.z * e.strafe * dt * 1.4; e.pos.z += dir.x * e.strafe * dt * 1.4;
        e.phase += dt * 6;
      }
      if (e.t >= e.cd) {
        if (dist > e.stop + 1.5) { e.state = 'walk'; e.t = 0; }
        else { e.state = 'aim'; e.t = 0; e.aimDur = def.aim * D.aim * MR.rand(0.85, 1.1); MR.audio.charge(panOf(e)); }
      }
    } else if (e.state === 'dead') {
      e.deadT += dt;
    }
    // separação entre inimigos
    if (e.state !== 'dead') {
      for (const o of S.enemies) {
        if (o === e || o.state === 'dead') continue;
        const dx = e.pos.x - o.pos.x, dz = e.pos.z - o.pos.z, dd = dx * dx + dz * dz;
        if (dd < 1.0 && dd > 1e-6) { const k = (1 - Math.sqrt(dd)) * 0.5 * dt * 4 / Math.sqrt(dd); e.pos.x += dx * k; e.pos.z += dz * k; }
      }
      // nunca encostar no jogador
      const dd = Math.hypot(e.pos.x - cam.x, e.pos.z - cam.z);
      if (dd < 2.2) { e.pos.x = cam.x + (e.pos.x - cam.x) * 2.2 / dd; e.pos.z = cam.z + (e.pos.z - cam.z) * 2.2 / dd; }
    }
    // pose e posição
    const aimTarget = (e.state === 'aim' || e.state === 'fire') ? 1 : e.state === 'cool' ? 0.55 : 0;
    e.aim = MR.lerp(e.aim, aimTarget, 1 - Math.exp(-dt * 10));
    rig.pose({ aim: e.aim, walk, phase: e.phase, recoil: e.state === 'fire' ? 0.6 : e.flinch * 0.6, breathe: S.t * 2 + e.id });
    rig.root.position.set(e.pos.x, FLOOR - (1 - MR.ease.out(e.rise)) * 1.9, e.pos.z);
    if (e.state !== 'dead') rig.root.rotation.y = Math.atan2(dir.x, dir.z);
    rig.body.rotation.x = -e.flinch * 0.25;
    rig.flash(e.flinch * 1.2);
    if (e.state === 'dead') {
      const k = MR.ease.out(Math.min(1, e.deadT / 0.55));
      rig.body.rotation.x = -k * 1.5;
      if (e.deadT > 1.3) { const s = Math.max(0.01, 1 - (e.deadT - 1.3) / 0.9); rig.root.scale.setScalar(rig.style.scale * s); rig.root.position.y = FLOOR - (1 - s) * 0.3; }
      if (e.laser) { e.laser.visible = false; e.laser = null; }
    }
    rig.root.updateMatrixWorld(true);
    rig.head.getWorldPosition(e.head);
    rig.torso.getWorldPosition(e.chest); e.chest.y += 0.25 * rig.style.scale;
    // gun aponta pro jogador quando mira
    if (e.aim > 0.5 && e.state !== 'dead') rig.gun.lookAt(cam);
    // laser de aviso
    if (e.state === 'aim') {
      if (!e.laser) e.laser = freeLaser();
      if (e.laser) {
        rig.gun.userData.muzzle.getWorldPosition(v2);
        const k = MR.clamp(e.t / e.aimDur, 0, 1);
        const off = (1 - k) * 0.9;
        v3.set(cam.x + Math.sin(e.id * 3 + S.t * 2) * off, cam.y - 0.35 * (1 - k) - 0.05, cam.z + Math.cos(e.id * 5 + S.t * 1.7) * off);
        MR.models.setLine(e.laser, v2, v3);
        e.laser.material.opacity = 0.25 + k * 0.6 + (k > 0.8 ? Math.sin(S.t * 40) * 0.2 : 0);
      }
    } else if (e.laser) { e.laser.visible = false; e.laser = null; }
  }

  function panOf(e) { const b = Math.atan2(e.pos.x, -e.pos.z); return Math.sin(MR.wrap(b - MR.ar.camYaw())); }

  function enemyShoot(e, P) {
    const def = e.def, D = S.D;
    e.rig.gun.userData.muzzle.getWorldPosition(v2);
    muzzleFlash(v2);
    const pan = panOf(e);
    MR.audio.enemyShot(pan, e.dist > 8);
    if (!P.alive) return;
    let acc = def.acc * D.acc;
    if (e.flinch > 0.3) acc *= 0.5;
    const hit = Math.random() < acc;
    if (hit) {
      fireTracer(v2, v3.copy(cam).add(v1.set(0, -0.15, 0)));
      P.damage(Math.round(def.dmg * D.dmg), pan);
    } else {
      const side = Math.random() < 0.5 ? -1 : 1;
      fireTracer(v2, v3.copy(cam).add(v1.set(side * MR.rand(0.5, 1), MR.rand(-0.3, 0.4), 0)));
      MR.audio.whizz(pan);
    }
  }

  /* ---------- tiro do jogador (raio a partir da mira) ---------- */
  function raySphere(o, d, c, r) {
    const ox = c.x - o.x, oy = c.y - o.y, oz = c.z - o.z;
    const t = ox * d.x + oy * d.y + oz * d.z;
    if (t <= 0) return -1;
    const d2 = ox * ox + oy * oy + oz * oz - t * t;
    return d2 <= r * r ? t : -1;
  }
  function rayCapsule(o, d, a, b, r) {
    // distância entre o raio (o + t d) e o segmento a-b
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
    const wx = o.x - a.x, wy = o.y - a.y, wz = o.z - a.z;
    const A = ux * ux + uy * uy + uz * uz, B = ux * d.x + uy * d.y + uz * d.z, C = 1;
    const Dd = ux * wx + uy * wy + uz * wz, E = d.x * wx + d.y * wy + d.z * wz;
    const den = A * C - B * B;
    let s = den > 1e-8 ? (C * Dd - B * E) / den : 0; // parâmetro no segmento
    s = MR.clamp(s, 0, 1);
    let t = B * s - E; // parâmetro no raio
    if (t < 0) return -1;
    const px = o.x + d.x * t - (a.x + ux * s), py = o.y + d.y * t - (a.y + uy * s), pz = o.z + d.z * t - (a.z + uz * s);
    return px * px + py * py + pz * pz <= r * r ? t : -1;
  }
  const segA = new T.Vector3(), segB = new T.Vector3();
  S.raycast = (o, d) => {
    let best = null;
    for (const e of S.enemies) {
      if (e.state === 'dead' || e.rise < 0.6) continue;
      const sc = e.rig.style.scale;
      const th = raySphere(o, d, e.head, 0.19 * sc);
      if (th > 0 && (!best || th < best.t)) best = { e, t: th, head: true };
      segA.set(e.pos.x, FLOOR + 0.15 * sc, e.pos.z); segB.set(e.pos.x, FLOOR + 1.42 * sc, e.pos.z);
      const tb = rayCapsule(o, d, segA, segB, 0.27 * sc);
      if (tb > 0 && (!best || tb < best.t - 0.05)) best = { e, t: tb, head: false };
    }
    for (const c of S.crates) {
      if (c.dead) continue;
      const tc = raySphere(o, d, c.g.position, 0.45);
      if (tc > 0 && (!best || tc < best.t)) best = { crate: c, t: tc };
    }
    return best;
  };
  // há inimigo na mira? (pra mira ficar vermelha)
  const aimDir = new T.Vector3();
  S.underCrosshair = () => {
    if (!S.active) return null;
    aimDir.set(0, 0, -1).applyQuaternion(MR.ar.camera.quaternion);
    return S.raycast(MR.ar.camera.position, aimDir);
  };

  // dano do jogador num inimigo; devolve true se matou
  S.hitEnemy = (e, dmg, head, point) => {
    if (e.state === 'dead') return false;
    e.hp -= dmg;
    e.flinch = 1;
    e.dmgTotal = (MR.now() - e.lastHit < 1600 ? e.dmgTotal : 0) + dmg;
    e.lastHit = MR.now();
    if (e.state === 'aim') e.t = Math.max(0, e.t - (head ? 0.55 : 0.3)); // atordoa e atrasa o tiro
    particles.burst(point || e.chest, head ? 0xffd60a : 0xffffff, head ? 10 : 6, 2.5, 0.12, 0.35, -3);
    MR.fx.dmgNumber('e' + e.id, e, Math.round(e.dmgTotal), head);
    if (e.hp <= 0) {
      e.state = 'dead'; e.deadT = 0;
      S.kills++; if (head) S.heads++;
      S.score += e.def.score + (head ? 50 : 0);
      particles.burst(e.chest, 0x9aa0ad, 18, 2.2, 0.3, 0.9, -2);
      MR.emit('enemyKilled', e, head);
      if (e.boss) MR.hud.boss(null);
      return true;
    }
    if (e.boss) MR.hud.boss(e);
    return false;
  };

  /* ---------- caixas de suprimento (melhoria 4) ---------- */
  function pickKind() {
    const P = MR.player;
    const w = { vida: P.hp < P.maxHp * 0.5 ? 50 : 25, escudo: 25, municao: 22, furia: 16 };
    let sum = 0; for (const k in w) sum += w[k];
    let r = Math.random() * sum;
    for (const k in w) { r -= w[k]; if (r <= 0) return k; }
    return 'vida';
  }
  S.spawnCrate = (kind) => {
    kind = kind || pickKind();
    const g = MR.models.crate(kind);
    const yaw = MR.ar.camYaw();
    const off = (Math.random() < 0.5 ? -1 : 1) * MR.rand(70, 180) * Math.PI / 180;
    const b = yaw + off, d = MR.rand(3.6, 6);
    g.position.set(Math.sin(b) * d, -0.25, -Math.cos(b) * d);
    MR.ar.scene.add(g);
    const c = { g, kind, t: 0, life: 18, dead: false, open: 0, b };
    S.crates.push(c);
    MR.audio.crate(Math.sin(off));
    MR.hud.feed('Caixa de ' + MR.models.CRATES[kind].n.toLowerCase() + ' apareceu ' + (Math.abs(off) > 2.4 ? 'atrás de você' : off > 0 ? 'à direita' : 'à esquerda'), MR.models.CRATES[kind].c);
    return c;
  };
  function updateCrates(dt, now) {
    const P = MR.player;
    if (S.state === 'fight' || S.state === 'break' || S.cratesAlways) {
      S.crateTimer -= dt;
      if (S.crateTimer <= 0 && S.crates.length < 2 && P.alive) { S.spawnCrate(); S.crateTimer = MR.rand(22, 34); }
    }
    for (let i = S.crates.length - 1; i >= 0; i--) {
      const c = S.crates[i];
      c.t += dt;
      const u = c.g.userData;
      if (c.dead) {
        c.open += dt;
        c.g.scale.setScalar(Math.max(0.01, 1 + c.open * 2));
        u.inner.visible = false;
        u.halo.material.opacity = Math.max(0, 0.8 - c.open * 2);
        u.beam.material.opacity = Math.max(0, 1 - c.open * 3);
        if (c.open > 0.45) { MR.ar.scene.remove(c.g); S.crates.splice(i, 1); }
        continue;
      }
      u.inner.rotation.y += dt * 1.2;
      u.inner.position.y = Math.sin(c.t * 2.2) * 0.08;
      const blink = c.t > c.life - 3 ? (Math.sin(c.t * 18) > 0 ? 1 : 0.25) : 1;
      u.halo.material.opacity = 0.65 * blink; u.beam.material.opacity = blink;
      if (c.t > c.life) { MR.ar.scene.remove(c.g); S.crates.splice(i, 1); }
    }
  }
  S.openCrate = (c) => {
    if (c.dead) return;
    c.dead = true; c.open = 0;
    particles.burst(c.g.position, MR.models.CRATES[c.kind].c, 22, 3, 0.18, 0.7, -3);
    MR.audio.pickup();
    MR.emit('crate', c.kind);
  };
  S.clearForDown = () => {
    // jogador caiu no Juntos: as Sombras dele somem nesta onda
    S.enemies.forEach((e) => { if (e.state !== 'dead') { e.state = 'dead'; e.deadT = 1.2; } });
    S.queue = [];
  };
  S.aliveCount = () => S.enemies.filter((e) => e.state !== 'dead').length + S.queue.length;
})(window.MR);
