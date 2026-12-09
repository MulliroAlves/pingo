/* Pingo: Fúria de Bolso — o pinscher jogável, câmera e o fantasma online */
(function () {
  'use strict';
  const PG = window.PG;
  const T = THREE;
  const G = 30, JUMP = 10.2, RUN = 6.0, FURY_RUN = 8.0;
  const HX = 0.23, HZ = 0.23, PH = 0.7;

  class CamRig {
    constructor(target, mode) {
      this.t = target;
      this.mode = mode || 'follow';
      this.cam = new T.PerspectiveCamera(58, 1, 0.1, 220);
      this.pos = new T.Vector3();
      this.look = new T.Vector3();
      this.fwd = { x: 0, z: -1 };
      this.shake = 0;
      this.gy = target.y;
      this.init = false;
      this.aspect = 1.6;
    }
    setAspect(a) {
      this.aspect = a;
      const fov = a < 0.8 ? 74 : a < 1.2 ? 66 : 58;
      if (this.cam.aspect !== a || this.cam.fov !== fov) { this.cam.aspect = a; this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
    }
    update(dt) {
      const p = this.t;
      let ty;
      if (p.grounded) ty = p.y;
      else if (p.y < p.lastGround) ty = p.y;
      else ty = p.lastGround + (p.y - p.lastGround) * 0.3;
      if (p.dead) ty = Math.max(ty, p.lastGround - 2);
      this.gy = PG.damp(this.gy, ty, 5, dt);
      const gy = this.gy;
      const por = this.aspect < 0.9;
      let cx, cy, cz, lx, ly, lz;
      if (this.mode === 'chase') {
        cx = p.x * 0.5; cy = gy + (por ? 7.2 : 6.3); cz = p.z - (por ? 4.6 : 4.1);
        lx = p.x * 0.6; ly = gy; lz = p.z + 1.9;
      } else if (this.mode === 'near') {
        // tesouro em dupla: câmera mais perto, seguindo o cachorro pela arena
        cx = p.x * 0.8; cy = gy + (por ? 6.4 : 5.2); cz = p.z + (por ? 6.0 : 5.2);
        lx = p.x * 0.9; ly = gy + 0.1; lz = p.z - 1.4;
      } else if (this.mode === 'arena') {
        const zc = PG.clamp(p.z, -9.5, -1.5);
        cx = p.x * 0.45; cy = gy + (por ? 10.5 : 8.2); cz = zc + (por ? 10.5 : 8.6);
        lx = p.x * 0.7; ly = gy + 0.2; lz = zc - 2.2;
      } else {
        cx = p.x * 0.6; cy = gy + (por ? 4.1 : 3.3); cz = p.z + (por ? 6.6 : 5.6);
        lx = p.x * 0.75; ly = gy + 0.5; lz = p.z - 2.6;
      }
      if (!this.init) { this.pos.set(cx, cy, cz); this.look.set(lx, ly, lz); this.init = true; }
      this.pos.x = PG.damp(this.pos.x, cx, 5, dt);
      this.pos.y = PG.damp(this.pos.y, cy, 5, dt);
      this.pos.z = PG.damp(this.pos.z, cz, 9, dt);
      this.look.x = PG.damp(this.look.x, lx, 6, dt);
      this.look.y = PG.damp(this.look.y, ly, 6, dt);
      this.look.z = PG.damp(this.look.z, lz, 9, dt);
      this.cam.position.copy(this.pos);
      if (this.shake > 0) {
        this.shake = Math.max(0, this.shake - dt * 1.6);
        const s = this.shake * 0.35;
        this.cam.position.x += (Math.random() - 0.5) * s;
        this.cam.position.y += (Math.random() - 0.5) * s;
      }
      this.cam.lookAt(this.look);
      const fx = this.look.x - this.pos.x, fz = this.look.z - this.pos.z, d = Math.hypot(fx, fz) || 1;
      this.fwd.x = fx / d; this.fwd.z = fz / d;
    }
  }
  PG.CamRig = CamRig;

  function nameTag(text, color) {
    const sp = new T.Sprite(new T.SpriteMaterial({ map: PG.textTex(text, color), depthTest: false, transparent: true }));
    sp.renderOrder = 15;
    const a = sp.material.map.userData.aspect;
    sp.scale.set(0.32 * a, 0.32, 1);
    sp.position.y = 1.25;
    return sp;
  }

  class Player {
    constructor(world, slot, profile, opts) {
      opts = opts || {};
      this.world = world;
      this.slot = slot;
      this.profile = profile;
      this.isPlayer = true;
      this.input = opts.input;
      this.mesh = PG.makeDog(profile.coat, PG.COLLARS[slot], profile.acc);
      world.scene.add(this.mesh);
      this.shadow = PG.makeShadow(0.32);
      world.scene.add(this.shadow);
      if (opts.tag) this.mesh.add(nameTag(profile.nick, slot ? '#7ff0ff' : '#ffb3b8'));
      const s = slot === 1 && world.start2 ? world.start2 : world.start;
      this.x = s.x + (slot === 1 && !world.start2 ? 1.2 : 0) - (slot === 0 && opts.duo && !world.start2 ? 1.2 : 0);
      this.y = s.y; this.z = s.z;
      this.vx = 0; this.vz = 0; this.vy = 0; this.ry = 0;
      this.grounded = true; this.coyote = 0; this.jumpBuf = 0; this.cuttable = false;
      this.barkCd = 0; this.barkT = 0; this.pounding = false;
      this.hurtInv = 0; this.dead = false; this.deadT = 0; this.deathKind = ''; this.deadHandled = false;
      this.collar = 0; this.furyT = 0;
      this.bones = 0; this.score = 0; this.lives = opts.lives != null ? opts.lives : 4;
      this.boxes = 0; this.kills = 0; this.deaths = 0;
      this.checkpoint = null; this.finished = false; this.finishT = 0;
      this.stunT = 0; this.idle = 0; this.lastGround = this.y; this.groundObj = null;
      this.frozen = false; this.time = 0;
      this.got = [];
      this.growlCd = 0; this.growlT = 0; this.scaredT = 0; this.boostT = 0; this.growlN = 0; this.growlAt = null; this.kbT = 0; this.kbx = 0; this.kbz = 0;
      this.who = slot; this.pz = this.z;
      this.rig = new CamRig(this, opts.camMode);
      this.anim(0);
    }
    get fury() { return this.furyT > 0; }
    addScore(n) { this.score += n; }
    addBones(n, bone) {
      this.bones += n;
      this.score += 10 * n;
      PG.audio.play('bone');
      if (bone && bone.id >= 1000) this.got.push(bone.id);
      if (this.world.mode === 'adventure') {
        const before = Math.floor((this.bones - n) / 100), after = Math.floor(this.bones / 100);
        if (after > before) { this.lives += after - before; PG.audio.play('life'); this.world.fx.text('+1 VIDA', this.x, this.y + 1.6, this.z, '#7fe0ff', true); }
      }
    }
    addCollar() {
      const w = this.world;
      this.addScore(100);
      w.fx.emit('spark', this.x, this.y + 0.6, this.z, 14, { ball: true, colors: [0xffd04d, 0xfff3c4], speed: 2.5, up: 3, size: 0.07, g: 2, life: 0.7 });
      if (this.fury) { this.furyT = Math.min(14, this.furyT + 4); PG.audio.play('collar'); return; }
      this.collar++;
      if (this.collar >= 3) {
        this.collar = 0;
        this.furyT = 10;
        PG.audio.play('fury');
        w.fx.text('FÚRIA DOURADA!', this.x, this.y + 1.7, this.z, '#ffd04d', true);
        w.shake(0.3);
        if (w.onFury) w.onFury(this, true);
      } else {
        PG.audio.play('collar');
        w.fx.text(this.collar === 1 ? 'Coleira de Ouro!' : 'Coleira x2!', this.x, this.y + 1.5, this.z, '#ffd04d');
      }
    }
    bounce() {
      this.vy = this.input.jump ? 11.5 : 8.2;
      this.grounded = false; this.cuttable = false; this.pounding = false;
    }
    stunBy(o) {
      if (this.dead || this.finished || this.hurtInv > 0 || this.fury || this.stunT > 0) return;
      this.action = null;
      this.stunT = 1.1;
      this.hurtInv = 1.6;
      const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz) || 1;
      this.vx = (dx / d) * 5; this.vz = (dz / d) * 5; this.vy = 5; this.grounded = false;
      this.world.fx.text('TONTO!', this.x, this.y + 1.4, this.z, '#ffe066');
      PG.audio.play('hurt');
      if (this.world.mode === 'hunt' && this.bones > 0) {
        const n = Math.min(3, this.bones);
        this.bones -= n;
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2, r = 1.3 + Math.random() * 0.6;
          const x = PG.clamp(this.x + Math.cos(a) * r, -this.world.half + 0.4, this.world.half - 0.4);
          const z = PG.clamp(this.z + Math.sin(a) * r, -this.world.N + 1, -0.2);
          const top = this.world.groundTop(x, z);
          if (top > PG.VOID && top < PG.WALL) this.world.spawnBone(x, top + 0.45, z, false, -1);
        }
      }
    }
    // levou um rosnado: pula de susto e é empurrado pra longe de quem rosnou
    scareBy(o) {
      if (this.dead || this.finished) return;
      if (this.fury) { this.world.fx.text('Nem ligou!', this.x, this.y + 1.4, this.z, '#ffd04d'); return; }
      this.action = null;
      const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz) || 1;
      // empurrão que vai perdendo força aos poucos: uns 2 metros pra trás
      this.kbx = (dx / d) * 9; this.kbz = (dz / d) * 9; this.kbT = 0.75;
      this.vx = 0; this.vz = 0;
      if (this.grounded) this.vy = 5.5;
      this.grounded = false; this.pounding = false;
      this.stunT = Math.max(this.stunT, 0.45);
      this.scaredT = 1.0;
      this.world.fx.text('UI!', this.x, this.y + 1.35, this.z, '#9be3ff');
      PG.audio.play('yelp');
      if (this.slot === 0) PG.vibrate(40);
    }
    boost(t) {
      this.boostT = Math.max(this.boostT, t);
      PG.audio.play('crunch');
      PG.audio.play('boost');
    }
    hurt(kind, sx, sz) {
      if (this.dead || this.finished || this.hurtInv > 0 || this.fury) return;
      const w = this.world;
      this.action = null;
      if (this.collar > 0) {
        this.collar--;
        this.hurtInv = 1.5;
        PG.audio.play('hurt');
        const dx = this.x - (sx != null ? sx : this.x), dz = this.z - (sz != null ? sz : this.z + 1), d = Math.hypot(dx, dz) || 1;
        this.vx = (dx / d) * 6; this.vz = (dz / d) * 6; this.vy = 6; this.grounded = false;
        w.fx.text(kind === 'bath' ? 'Ufa! Quase banho!' : 'Ufa!', this.x, this.y + 1.4, this.z, '#ffd04d');
        w.fx.emit('spark', this.x, this.y + 0.6, this.z, 10, { ball: true, colors: [0xffd04d], speed: 3, up: 3, size: 0.07, g: 6, life: 0.5 });
        if (this.slot === 0) PG.vibrate(60);
        return;
      }
      this.die(kind);
    }
    die(kind) {
      if (this.dead || this.finished) return;
      const w = this.world;
      this.dead = true; this.deadT = 0; this.deathKind = kind; this.deadHandled = false; this.action = null; this.ctx = null;
      this.deaths++; this.collar = 0; this.furyT = 0; this.pounding = false; this.stunT = 0;
      if (w.onFury) w.onFury(this, false);
      const lava = w.theme.voidKind === 'lava';
      const msg = { bath: 'BANHO!', liquid: lava ? 'AI, QUENTE!' : 'TCHIBUM!', chase: 'PEGO!', crush: 'ACHATADO!', fall: 'AUUUUU!', hit: 'AI!' }[kind] || 'AI!';
      PG.audio.play(kind === 'bath' || (kind === 'liquid' && !lava) ? 'splash' : 'die');
      w.fx.text(msg, this.x, this.y + 1.5, this.z, kind === 'bath' ? '#9be3ff' : '#ff8a8a', true);
      if (kind === 'bath') w.fx.emit('bub', this.x, this.y + 0.5, this.z, 24, { ball: true, colors: [0xffffff, 0xbfefff], speed: 2.5, up: 3, size: 0.18, g: 1, life: 1.2 });
      else if (kind === 'liquid') w.fx.emit('splash', this.x, w.voidY + 0.1, this.z, 18, { ball: true, colors: lava ? [0xffb347, 0xff6a1f] : [0x9be3ff, 0xffffff], speed: 3, up: 6, size: 0.12, g: 14 });
      else if (kind !== 'fall') w.fx.emit('stars', this.x, this.y + 0.6, this.z, 10, { ball: true, colors: [0xffe066, 0xffffff], speed: 3, up: 4, size: 0.08, g: 8 });
      this.vy = kind === 'fall' || kind === 'liquid' ? Math.min(this.vy, 0) : 7;
      if (kind === 'liquid' && lava) this.vy = 9;
      this.vx = 0; this.vz = 0;
      if (this.slot === 0) PG.vibrate(150);
    }
    respawn() {
      const sp = this.world.respawnPoint(this);
      this.x = sp.x; this.y = sp.y; this.z = sp.z;
      this.vx = this.vz = this.vy = 0; this.kbT = 0;
      this.dead = false; this.deadHandled = false;
      this.hurtInv = 2.0;
      this.grounded = true; this.lastGround = this.y;
      this.mesh.rotation.set(0, 0, 0);
      this.ry = 0;
      this.mesh.visible = true;
      this.rig.init = false;
      this.world.onRespawn(this);
    }
    finish() {
      if (this.finished || this.dead) return;
      this.finished = true;
      this.finishT = 0;
      this.furyT = 0;
      const w = this.world;
      w.fx.emit('confetti', this.x, this.y + 1.5, this.z, 40, { colors: [0xffc83d, 0xe63946, 0x2a9d8f, 0x4db8ff, 0xffffff], speed: 4, up: 6, size: 0.1, g: 6, life: 1.6 });
      if (w.onFinish) w.onFinish(this);
    }
    moveH(dx, dz) {
      const w = this.world, yLo = this.y + 0.13, yHi = this.y + PH;
      if (dx) {
        const nx = this.x + dx;
        if (!w.overlaps(nx, this.z, HX, HZ, yLo, yHi) || w.overlaps(this.x, this.z, HX, HZ, yLo, yHi)) this.x = nx;
        else {
          let lo = 0, hi = 1;
          for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; if (w.overlaps(this.x + dx * m, this.z, HX, HZ, yLo, yHi)) hi = m; else lo = m; }
          this.x += dx * lo;
          this.vx *= 0.2;
        }
      }
      if (dz) {
        const nz = this.z + dz;
        if (!w.overlaps(this.x, nz, HX, HZ, yLo, yHi) || w.overlaps(this.x, this.z, HX, HZ, yLo, yHi)) this.z = nz;
        else {
          let lo = 0, hi = 1;
          for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; if (w.overlaps(this.x, this.z + dz * m, HX, HZ, yLo, yHi)) hi = m; else lo = m; }
          this.z += dz * lo;
          this.vz *= 0.2;
        }
      }
    }
    land(top, obj) {
      const w = this.world, fallV = this.vy;
      this.y = top;
      if (obj && obj.isTramp) {
        this.vy = this.input.jump ? 16.5 : 14.5;
        obj.squash = 1;
        PG.audio.play('boing');
        this.grounded = false; this.cuttable = false; this.pounding = false;
        return;
      }
      if (obj && obj.type && obj.type !== 'i') {
        if (obj.type === 't') { w.breakBox(obj, this); this.vy = 9.5; this.grounded = false; this.cuttable = false; this.pounding = false; return; }
        if (fallV < -1.5 || this.pounding) {
          w.breakBox(obj, this);
          if (this.pounding) { this.vy = -17; this.grounded = false; return; }
          this.vy = this.input.jump ? 11.5 : 8; this.grounded = false; this.cuttable = false;
          return;
        }
      }
      if (obj && obj.isBoss && obj.onStomp && fallV < -1) { if (obj.onStomp(this)) return; }
      if (obj && obj.c != null && obj.state === 0) { obj.state = 1; obj.t = 0.55; }
      this.vy = 0;
      if (!this.grounded) {
        if (this.pounding) { this.pounding = false; w.pound(this); }
        else if (fallV < -7) w.fx.emit('dust', this.x, this.y + 0.05, this.z, 5, { ball: true, colors: [0xe8dcc8, 0xffffff], speed: 1.6, up: 1, size: 0.1, g: 2, life: 0.35 });
      }
      this.grounded = true; this.coyote = 0; this.groundObj = obj; this.lastGround = top;
    }
    update(dt) {
      const w = this.world, inp = this.input;
      this.pz = this.z;
      if (!this.finished && w.clockOn) this.time += dt;
      this.growlCd -= dt; this.growlT = Math.max(0, this.growlT - dt); this.scaredT = Math.max(0, this.scaredT - dt);
      if (this.boostT > 0) this.boostT = Math.max(0, this.boostT - dt);
      if (this.dead) { this.updateDead(dt); this.anim(dt); return; }
      if (this.finished) {
        this.finishT += dt;
        this.vx = this.vz = 0;
        if (this.y > w.floorBelow(this.x, this.z, this.y) + 0.01 || this.vy > 0) { this.vy -= G * dt; this.y = Math.max(w.floorBelow(this.x, this.z, this.y + 0.1), this.y + this.vy * dt); }
        else if (this.finishT > 0.3) this.vy = 4.5;
        this.ry += dt * 5;
        this.anim(dt);
        return;
      }
      this.hurtInv = Math.max(0, this.hurtInv - dt);
      this.barkCd -= dt; this.barkT = Math.max(0, this.barkT - dt);
      this.stunT = Math.max(0, this.stunT - dt);
      this.coyote -= dt; this.jumpBuf -= dt;
      if (this.furyT > 0) {
        this.furyT -= dt;
        if (Math.random() < 0.5) w.fx.emit('spark', this.x, this.y + 0.4, this.z, 1, { ball: true, colors: [0xffd04d, 0xfff3c4], speed: 1, up: 1.5, size: 0.06, g: 0, life: 0.5 });
        if (this.furyT <= 0) { this.furyT = 0; this.collar = 1; if (w.onFury) w.onFury(this, false); }
      }
      if (this.action) this.updateAction(dt);
      const locked = this.frozen || this.stunT > 0 || !!this.action;
      const ix = locked ? 0 : inp.x, iy = locked ? 0 : inp.y;
      const f = this.rig.fwd;
      const wx = -f.z * ix + f.x * iy, wz = f.x * ix + f.z * iy;
      const spd = (this.fury ? FURY_RUN : RUN) * (this.boostT > 0 ? 1.42 : 1);
      const acc = this.grounded ? 16 : 7.5;
      if (this.boostT > 0 && Math.hypot(this.vx, this.vz) > 3 && Math.random() < 0.6) {
        w.fx.emit('turbo', this.x - Math.sin(this.ry) * -0.3, this.y + 0.15 + Math.random() * 0.3, this.z - Math.cos(this.ry) * -0.3, 1, { ball: true, colors: [0xffb347, 0xffe08a, 0xffffff], speed: 0.6, up: 0.6, size: 0.07, g: 0, life: 0.35 });
      }
      if (!this.pounding) {
        this.vx = PG.damp(this.vx, wx * spd, acc, dt);
        this.vz = PG.damp(this.vz, wz * spd, acc, dt);
      } else { this.vx *= 0.85; this.vz *= 0.85; }
      const mag = Math.hypot(ix, iy);
      if (mag > 0.15) { this.ry = PG.angleLerp(this.ry, Math.atan2(-wx, -wz), 1 - Math.exp(-14 * dt)); this.idle = 0; }
      else this.idle += dt;
      if (!locked) {
        if (inp.jumpP) this.jumpBuf = 0.13;
        const cx = this.ctx;
        if (inp.barkP && cx && cx.kind === 'growl') {
          this.ctx = null; this.growlCd = 2.2; this.growlT = 0.55; this.idle = 0;
          PG.audio.play('growl');
          w.growl(this);
        } else if (inp.barkP && cx && cx.kind === 'bite') {
          this.ctx = null; this.idle = 0;
          this.action = { kind: 'bite', target: cx.t, t: 0, dur: 0.32 };
          PG.audio.play('bite');
          if (w.coop) w.coop.bite(this, cx.t);
        } else if (inp.barkP && cx && this.grounded && !this.action) {
          const big = cx.kind === 'dig' && !!cx.t.big;
          this.action = { kind: cx.kind, target: cx.t, t: 0, dur: cx.kind === 'pee' ? 0.95 : big ? 0.6 : 1.1, hold: big };
          this.ctx = null;
          this.idle = 0;
          PG.audio.play(this.action.kind === 'pee' ? 'pee' : 'dig');
        } else if (inp.barkP) {
          const fl = w.floorBelow(this.x, this.z, this.y);
          if (!this.grounded && this.y - fl > 0.9 && !this.pounding) {
            this.pounding = true; this.vy = -17; this.vx *= 0.2; this.vz *= 0.2;
          } else if (this.barkCd <= 0) {
            this.barkCd = 0.4; this.barkT = 0.3; this.idle = 0;
            PG.audio.play('bark');
            w.bark(this);
          }
        }
      }
      if (this.jumpBuf > 0 && (this.grounded || this.coyote > 0) && !this.pounding && !locked) {
        this.vy = JUMP; this.grounded = false; this.coyote = 0; this.jumpBuf = 0; this.cuttable = true; this.groundObj = null; this.idle = 0; this.jumpT = 0;
        PG.audio.play('jump');
      }
      this.jumpT = (this.jumpT || 0) + dt;
      if (this.cuttable && !inp.jump && this.vy > 3 && this.jumpT > 0.1) { this.vy *= 0.6; this.cuttable = false; }
      if (this.vy <= 0) this.cuttable = false;
      if (this.grounded) {
        const go = this.groundObj;
        if (go && (go.isPlat || go.isCrusher)) { this.moveH(go.dx || 0, go.dz || 0); if (go.dy) this.y += go.dy; }
        else if (!go) {
          const k = w.kindAt(this.x, this.z);
          if (k === 1) this.moveH(0, 2.4 * dt);
          else if (k === 2) this.moveH(-2.4 * dt, 0);
          else if (k === 3) this.moveH(2.4 * dt, 0);
        }
      }
      this.moveH(this.vx * dt, this.vz * dt);
      if (this.kbT > 0) {
        this.kbT -= dt;
        this.moveH(this.kbx * dt, this.kbz * dt);
        const k = Math.exp(-4 * dt);
        this.kbx *= k; this.kbz *= k;
      }
      this.vy = Math.max(this.vy - G * dt, -22);
      const ny = this.y + this.vy * dt;
      if (this.vy <= 0) {
        const s = w.support(this.x, this.z, 0.2, 0.2, this.y + 0.08, w.ramps.length ? 0.42 : 0);
        const onRamp = this.grounded && this.groundObj && this.groundObj.isRamp;
        if (ny <= s.top) this.land(s.top, s.obj);
        else if (onRamp && s.top > this.y - 0.4) this.land(s.top, s.obj);
        else {
          if (this.grounded) this.coyote = 0.1;
          this.grounded = false; this.groundObj = null; this.y = ny;
        }
      } else {
        const c = w.ceiling(this.x, this.z, 0.2, 0.2, this.y + PH, ny + PH);
        if (c) {
          this.y = c.bot - PH;
          this.vy = -1;
          if (c.obj && c.obj.type) w.breakBox(c.obj, this);
        } else this.y = ny;
        this.grounded = false; this.groundObj = null;
      }
      this.anim(dt);
    }
    updateAction(dt) {
      const ac = this.action, w = this.world, t = ac.target;
      ac.t += dt;
      this.vx = 0; this.vz = 0;
      const k = 1 - Math.exp(-12 * dt);
      if (ac.kind === 'dig' || ac.kind === 'bite') this.ry = PG.angleLerp(this.ry, Math.atan2(-(t.x - this.x), -(t.z - this.z)), ac.kind === 'bite' ? 1 - Math.exp(-30 * dt) : k);
      else this.ry = PG.angleLerp(this.ry, Math.atan2(-(t.z - this.z), t.x - this.x), k);
      const fx = -Math.sin(this.ry), fz = -Math.cos(this.ry);
      if (ac.kind === 'bite') {
        if (ac.t < 0.16) this.moveH(fx * dt * 3, fz * dt * 3);
        if (ac.t >= ac.dur) this.action = null;
        return;
      }
      if (ac.kind === 'pee' && ac.t > 0.18 && ac.t < 0.85) {
        const rx = Math.cos(this.ry), rz = -Math.sin(this.ry);
        const ox = this.x + rx * 0.16 - fx * 0.2, oz = this.z + rz * 0.16 - fz * 0.2, oy = this.y + 0.3;
        const dx = t.x - ox, dz = t.z - oz, d = Math.hypot(dx, dz) || 1;
        w.fx.emit('pee', ox, oy, oz, 1, { ball: true, colors: [0xffe14d, 0xffd02a], speed: 0, up: 0, size: 0.035, g: 9, life: 0.4, spread: 0.02, spreadY: 0.02 });
        const last = w.fx.ps[1][w.fx.ps[1].length - 1];
        if (last) { last.vx = (dx / d) * 2.4; last.vz = (dz / d) * 2.4; last.vy = 1.6; }
      } else if (ac.kind === 'dig' && Math.random() < 0.7) {
        w.fx.emit('dirt', this.x - fx * 0.3, this.y + 0.15, this.z - fz * 0.3, 1, { colors: [0x8a5a33, 0x6b4426, 0xa0703f], speed: 1.2, up: 4, size: 0.07, g: 14, life: 0.5 });
      }
      if (ac.t >= ac.dur) {
        // montão: continua cavando enquanto o botão estiver apertado
        if (ac.hold && this.input.bark && !ac.target.done) { ac.t = 0; PG.audio.play('dig'); }
        else { this.action = null; w.finishAction(this, ac); }
      }
    }
    updateDead(dt) {
      this.deadT += dt;
      const k = this.deathKind;
      if (k === 'bath') {
        if (Math.random() < 0.35) this.world.fx.emit('bub', this.x, this.y + 0.4, this.z, 1, { ball: true, colors: [0xffffff, 0xbfefff], speed: 0.8, up: 1.5, size: 0.12, g: -1, life: 0.8 });
      } else {
        this.vy -= G * dt;
        this.y += this.vy * dt;
        if (k !== 'fall' && k !== 'liquid') this.mesh.rotation.z += dt * 10;
      }
      if (k === 'liquid' && this.y < this.world.voidY - 0.6) this.mesh.visible = false;
      if (this.deadT > 1.5 && !this.deadHandled) {
        this.deadHandled = true;
        if (this.world.onDeath) this.world.onDeath(this);
        else this.respawn();
      }
    }
    anim(dt) {
      const m = this.mesh;
      m.position.set(this.x, this.y, this.z);
      if (!this.dead) m.rotation.y = this.ry;
      m.visible = this.dead && this.deathKind === 'liquid' && this.y < this.world.voidY - 0.6 ? false : (this.hurtInv > 0 && !this.dead ? Math.floor(this.hurtInv * 14) % 2 === 0 : true);
      const hs = Math.hypot(this.vx, this.vz);
      PG.animateDog(m, {
        run: this.dead ? 0 : hs / RUN, air: !this.grounded && !this.finished, vy: this.vy, idle: this.idle, bark: this.barkT,
        pound: this.pounding, t: this.world.t, fury: this.fury, collar: this.collar,
        pee: this.action && this.action.kind === 'pee' ? this.action.t : 0, dig: this.action && this.action.kind === 'dig' ? this.action.t : 0,
        bite: this.action && this.action.kind === 'bite' ? this.action.t : 0, growl: this.growlT, scared: this.scaredT,
      }, dt);
      if (this.stunT > 0) m.rotation.z = Math.sin(this.world.t * 20) * 0.15;
      else if (!this.dead) m.rotation.z = 0;
      const fl = this.dead ? PG.VOID : this.world.floorBelow(this.x, this.z, this.y + 0.05);
      if (fl > PG.VOID + 1 && this.y - fl < 6) {
        this.shadow.visible = true;
        this.shadow.position.set(this.x, fl + 0.02, this.z);
        const s = PG.clamp(1 - (this.y - fl) * 0.12, 0.4, 1);
        this.shadow.scale.set(s, s, s);
      } else this.shadow.visible = false;
    }
    snapshot() {
      const an = this.dead ? 3 : this.finished ? 4 : !this.grounded ? 2 : Math.hypot(this.vx, this.vz) > 0.5 ? 1 : 0;
      const ak = this.action ? ({ pee: 1, dig: 2, bite: 3 }[this.action.kind] || 0) : 0;
      return [+(this.x.toFixed(2)), +(this.y.toFixed(2)), +(this.z.toFixed(2)), +(this.ry.toFixed(2)), an, this.fury ? 1 : 0, this.barkT > 0 ? 1 : 0, ak, this.growlT > 0 ? 1 : 0, this.scaredT > 0 ? 1 : 0, this.boostT > 0 ? 1 : 0];
    }
  }
  PG.Player = Player;

  /* rival online: aparece transparente com o nome em cima */
  class Ghost {
    constructor(world, profile, slot) {
      this.world = world;
      this.mesh = PG.makeDog(profile.coat, PG.COLLARS[slot], profile.acc);
      this.mesh.traverse((o) => {
        if (o.isMesh && o.material && o !== this.mesh.userData.aura) {
          o.material = o.material.clone();
          o.material.transparent = true;
          o.material.opacity = 0.62;
        }
      });
      this.mesh.userData.collarMat = this.mesh.userData.collar.material;
      this.tag = nameTag(profile.nick || 'Dupla', slot ? '#7ff0ff' : '#ffb3b8');
      this.mesh.add(this.tag);
      world.scene.add(this.mesh);
      this.buf = [];
      this.x = 0; this.y = -50; this.z = 0;
      this.mesh.visible = false;
    }
    push(s) {
      if (!Array.isArray(s) || s.length < 5) return;
      const t = performance.now() / 1000;
      this.last = s;
      const n = this.buf.length, last = this.buf[n - 1], prev = this.buf[n - 2];
      const same = (q) => q && q.s[0] === s[0] && q.s[1] === s[1] && q.s[2] === s[2] && q.s[4] === s[4];
      // parado: guarda duas entradas iguais pra o fantasma chegar exatamente no lugar (e não ficar escorregando)
      if (same(last) && same(prev)) { last.t = t; last.s = s; return; }
      this.buf.push({ t, s });
      if (this.buf.length > 20) this.buf.shift();
    }
    // posição mais recente que chegou da dupla (sem o atraso da animação)
    pos() {
      const s = this.last;
      return s ? { x: +s[0] || 0, y: +s[1] || 0, z: +s[2] || 0, act: s[7] | 0, an: s[4] | 0 } : null;
    }
    update(dt) {
      if (!this.buf.length) return;
      const now = performance.now() / 1000 - 0.12;
      let a = this.buf[0], b = this.buf[this.buf.length - 1];
      for (let i = 0; i < this.buf.length - 1; i++) {
        if (this.buf[i].t <= now && this.buf[i + 1].t >= now) { a = this.buf[i]; b = this.buf[i + 1]; break; }
      }
      const span = b.t - a.t;
      const f = span > 0 ? PG.clamp((now - a.t) / span, 0, 1) : 1;
      const ox = this.x, oz = this.z;
      this.x = PG.lerp(+a.s[0] || 0, +b.s[0] || 0, f);
      this.y = PG.lerp(+a.s[1] || 0, +b.s[1] || 0, f);
      this.z = PG.lerp(+a.s[2] || 0, +b.s[2] || 0, f);
      const ry = PG.angleLerp(+a.s[3] || 0, +b.s[3] || 0, f);
      const an = b.s[4] | 0;
      this.mesh.visible = an !== 3;
      this.mesh.position.set(this.x, this.y, this.z);
      this.mesh.rotation.y = ry;
      const sp = dt > 0 ? Math.hypot(this.x - ox, this.z - oz) / dt : 0;
      this.act = b.s[7] | 0;
      this.an = an;
      PG.animateDog(this.mesh, { run: an === 1 ? Math.min(1, sp / 6) : 0, air: an === 2, vy: 0, idle: an === 0 ? 2 : 0, bark: b.s[6] ? 0.15 : 0, t: this.world.t, fury: !!b.s[5], collar: 0, pee: b.s[7] === 1 ? 0.5 : 0, dig: b.s[7] === 2 ? 0.5 : 0, bite: b.s[7] === 3 ? 0.16 : 0, growl: b.s[8] ? 0.3 : 0, scared: b.s[9] ? 0.5 : 0 }, dt);
      if (b.s[10] && sp > 3 && Math.random() < 0.5) this.world.fx.emit('turbo', this.x, this.y + 0.2, this.z, 1, { ball: true, colors: [0xffb347, 0xffe08a], speed: 0.6, up: 0.6, size: 0.06, g: 0, life: 0.3 });
    }
  }
  PG.Ghost = Ghost;
})();
