/* Pingo: Fúria de Bolso — chefões originais: Aspira-Tudo 3000, Dona Gatona e Barão Bigodão */
(function () {
  'use strict';
  const PG = window.PG;
  const T = THREE;
  const AX = 4.2, ZMIN = -11.2, ZMAX = -0.8;

  function target(w) {
    return w.players.find((p) => !p.dead && !p.finished) || w.players[0];
  }
  function finishLater(b, dt) {
    b.endT -= dt;
    if (b.endT <= 1.5 && !b.treasured) {
      const p = b.w.players.find((q) => !q.dead);
      if (p) {
        b.treasured = true;
        const w = b.w, ch = PG.makeChest();
        const cx = PG.clamp(p.x, -4, 4), cz = PG.clamp(p.z - 1.4, -9.5, -1);
        ch.position.set(cx, 0, cz);
        w.scene.add(ch);
        w.chests.push({ mesh: ch, t: 0, y: 0 });
        PG.audio.play('treasure');
        const r = w.onTreasure ? w.onTreasure(p) : null;
        if (r && r.isNew) w.fx.text('Tesouro: ' + r.name + '!', cx, 2.2, cz, '#ffd04d', true);
      }
    }
    if (b.endT <= 0 && !b.ended) {
      const p = b.w.players.find((q) => !q.dead);
      if (p) { b.ended = true; p.finish(); }
    }
  }

  /* ---------- 1. Aspira-Tudo 3000 ---------- */
  class VacBoss {
    constructor(w) {
      this.w = w; this.name = 'Aspira-Tudo 3000'; this.hp = this.maxHp = 3;
      this.mesh = PG.makeVacBoss();
      this.x = 0; this.z = -8.5; this.ry = Math.PI;
      w.scene.add(this.mesh);
      this.shadow = PG.makeShadow(1.4); w.scene.add(this.shadow);
      this.state = 'intro'; this.st = 2.4; this.t = 0; this.beep = 0;
      this.dir = { x: 0, z: 1 }; this.speed = 8;
      this.solid = { isBoss: true, x: this.x, z: this.z, hx: 1.15, hz: 1.15, top: 0.72, bot: 0, onStomp: (p) => this.stomp(p) };
      this.endT = 2.8; this.ended = false;
      w.fx.text('Aspira-Tudo 3000 ligou!', 0, 2.6, -7.5, '#ff8a8a', true);
      PG.audio.play('vacuum');
    }
    update(dt) {
      const w = this.w, p = target(w), u = this.mesh.userData;
      this.t += dt; this.st -= dt;
      const hurtLvl = this.maxHp - this.hp;
      u.stars.visible = this.state === 'dizzy';
      if (this.state === 'intro') {
        if (this.st <= 0) { this.state = 'aim'; this.st = 1.3; }
      } else if (this.state === 'aim') {
        const ta = Math.atan2(-(p.x - this.x), -(p.z - this.z));
        this.ry = PG.angleLerp(this.ry, ta, 1 - Math.exp(-5 * dt));
        u.visor.material.color.setHex(Math.floor(this.t * 10) % 2 ? 0xff2244 : 0xffee66);
        this.beep -= dt;
        if (this.beep <= 0) { this.beep = 0.28; PG.audio.play('beep'); }
        if (this.st <= 0) {
          this.state = 'dash';
          this.dir.x = -Math.sin(this.ry); this.dir.z = -Math.cos(this.ry);
          this.speed = 8.5 + hurtLvl * 1.8;
          PG.audio.play('vacuum');
        }
      } else if (this.state === 'dash') {
        this.x += this.dir.x * this.speed * dt;
        this.z += this.dir.z * this.speed * dt;
        u.brushes.forEach((b) => { b.rotation.y += dt * 30; });
        if (Math.random() < 0.7) w.fx.emit('dust', this.x - this.dir.x * 1.2, 0.15, this.z - this.dir.z * 1.2, 1, { ball: true, colors: [0xcfc6b8, 0xffffff], speed: 1, up: 1, size: 0.18, g: 1, life: 0.5, grow: 1.5 });
        if (this.x < -AX || this.x > AX || this.z < ZMIN || this.z > ZMAX) {
          this.x = PG.clamp(this.x, -AX, AX); this.z = PG.clamp(this.z, ZMIN, ZMAX);
          this.state = 'dizzy'; this.st = 2.9 - hurtLvl * 0.35;
          w.shake(0.45);
          PG.audio.play('crush');
          w.fx.emit('debris', this.x + this.dir.x * 1.2, 0.5, this.z + this.dir.z * 1.2, 14, { colors: [0x8d96a8, 0xcfd6e0, 0xffffff], speed: 4, up: 5, size: 0.14 });
          w.fx.text('TONTO!', this.x, 2.2, this.z, '#ffe066');
        }
      } else if (this.state === 'dizzy') {
        u.stars.rotation.y += dt * 5;
        u.btn.material.emissive.setRGB(0.5 + Math.sin(this.t * 14) * 0.4, 0, 0);
        u.visor.material.color.setHex(0x553344);
        if (this.st <= 0) { this.state = 'aim'; this.st = Math.max(0.7, 1.3 - hurtLvl * 0.25); u.btn.material.emissive.setRGB(0.2, 0, 0); }
      } else if (this.state === 'hurt') {
        this.mesh.position.y = Math.abs(Math.sin(this.t * 30)) * 0.15;
        if (this.st <= 0) { this.state = 'suck'; this.st = 2.4; PG.audio.play('vacuum'); }
      } else if (this.state === 'suck') {
        this.ry += dt * 7;
        u.brushes.forEach((b) => { b.rotation.y += dt * 30; });
        for (const q of w.players) {
          if (q.dead) continue;
          const dx = this.x - q.x, dz = this.z - q.z, d = Math.hypot(dx, dz);
          if (d < 8 && d > 0.1) q.moveH((dx / d) * 3.1 * dt, (dz / d) * 3.1 * dt);
        }
        if (Math.random() < 0.8) {
          const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 2;
          w.fx.emit('dust', this.x + Math.cos(a) * r, 0.3, this.z + Math.sin(a) * r, 1, { ball: true, colors: [0xcfc6b8], speed: 0, up: 0, size: 0.12, g: 0, life: 0.5 });
        }
        if (this.st <= 0) { this.state = 'aim'; this.st = 1.1; }
      } else if (this.state === 'dead') {
        this.ry += dt * 3;
        this.mesh.position.y = Math.max(-0.3, this.mesh.position.y - dt * 0.15);
        if (Math.random() < 0.6) w.fx.emit('smoke', this.x + (Math.random() - 0.5), 0.9, this.z + (Math.random() - 0.5), 1, { ball: true, colors: [0x6b6f7a, 0x9aa0ad], speed: 0.5, up: 2, size: 0.3, g: -1, life: 1.2, grow: 2 });
        finishLater(this, dt);
      }
      if (this.state !== 'hurt' && this.state !== 'dead') this.mesh.position.y = 0;
      this.mesh.position.x = this.x; this.mesh.position.z = this.z;
      this.mesh.rotation.y = this.ry;
      this.shadow.position.set(this.x, 0.02, this.z);
      this.solid.x = this.x; this.solid.z = this.z;
      if (this.state === 'aim' || this.state === 'dash' || this.state === 'suck') {
        for (const q of w.players) {
          if (q.dead) continue;
          if (Math.hypot(q.x - this.x, q.z - this.z) < 1.45 && q.y < 0.7) q.hurt('hit', this.x, this.z);
        }
      }
    }
    stomp(p) {
      const w = this.w;
      if (this.state === 'dead' || this.state === 'intro') return false;
      if (this.state === 'dizzy') {
        this.hp--;
        PG.audio.play('bossHit');
        w.shake(0.5);
        w.fx.emit('debris', this.x, 0.9, this.z, 16, { colors: [0xff3b3b, 0x8d96a8, 0xffffff], speed: 4, up: 6, size: 0.13 });
        p.vy = 12.5; p.grounded = false; p.cuttable = false;
        p.addScore(500);
        if (this.hp <= 0) {
          this.state = 'dead';
          w.fx.text('Aspira-Tudo desligado!', this.x, 2.5, this.z, '#ffe066', true);
          PG.audio.play('win');
        } else {
          this.state = 'hurt'; this.st = 0.9;
          w.fx.text(this.hp === 1 ? 'Só mais uma!' : 'Isso!', this.x, 2.2, this.z, '#ffe066', true);
        }
        return true;
      }
      p.vy = 8.5; p.grounded = false;
      return true;
    }
    onBark(p, hit) {
      if (this.state === 'dizzy' && !this.hinted && hit(this.x, 0.4, this.z)) {
        this.hinted = true;
        this.w.fx.text('Latido não! Pule no botão!', this.x, 2.4, this.z, '#ffffff');
      }
    }
  }

  /* ---------- 2. Dona Gatona ---------- */
  class CatBoss {
    constructor(w) {
      this.w = w; this.name = 'Dona Gatona'; this.hp = this.maxHp = 3;
      this.home = { x: 0, y: 3.0, z: -11.2 };
      const cushion = PG.makeCushion();
      cushion.position.set(0, 2, -11.2);
      w.scene.add(cushion);
      this.mesh = PG.makeGatona();
      this.mesh.scale.setScalar(0.9);
      w.scene.add(this.mesh);
      this.shadow = PG.makeShadow(1.2); w.scene.add(this.shadow);
      this.x = this.home.x; this.y = this.home.y; this.z = this.home.z;
      this.state = 'intro'; this.st = 2.6; this.t = 0;
      this.throws = 0; this.throwT = 0;
      this.solid = null;
      this.warn = new T.Mesh(new T.RingGeometry(1.2, 1.6, 28), new T.MeshBasicMaterial({ color: 0xff3355, transparent: true, opacity: 0.7, depthWrite: false }));
      this.warn.rotation.x = -Math.PI / 2;
      this.warn.visible = false;
      w.scene.add(this.warn);
      this.endT = 2.8; this.ended = false;
      w.fx.text('Dona Gatona acordou de mau humor!', 0, 5.2, -10, '#ffb3d9', true);
      PG.audio.play('meow');
    }
    jump(tx, tz, ty, dur) {
      this.j = { x0: this.x, y0: this.y, z0: this.z, x1: tx, y1: ty, z1: tz, t: 0, dur };
    }
    stepJump(dt) {
      const j = this.j;
      j.t += dt;
      const f = Math.min(1, j.t / j.dur);
      this.x = PG.lerp(j.x0, j.x1, f);
      this.z = PG.lerp(j.z0, j.z1, f);
      this.y = PG.lerp(j.y0, j.y1, f) + Math.sin(f * Math.PI) * 3.2;
      return f >= 1;
    }
    throwYarn() {
      const w = this.w, p = target(w);
      const tx = PG.clamp(p.x + (Math.random() - 0.5) * 2.4, -4.6, 4.6);
      const m = PG.makeYarn();
      m.scale.setScalar(1.25);
      w.scene.add(m);
      const hurtLvl = this.maxHp - this.hp;
      w.yarns.push({ x: this.x - 0.6, y: this.y + 1.2, z: this.z + 0.8, vz: 0, vy: 0, alive: true, mesh: m, dist: -99, arc: { x0: this.x - 0.6, y0: this.y + 1.2, z0: this.z + 0.8, x1: tx, z1: -8.6, t: 0, dur: 0.55 }, roll: 4.3 + hurtLvl * 0.7 });
      this.mesh.userData.arm.rotation.x = -1.6;
      PG.audio.play('meow');
    }
    update(dt) {
      const w = this.w, u = this.mesh.userData;
      this.t += dt; this.st -= dt;
      const hurtLvl = this.maxHp - this.hp;
      for (const y of w.yarns) {
        if (!y.arc) continue;
        const a = y.arc;
        a.t += dt;
        const f = Math.min(1, a.t / a.dur);
        y.x = PG.lerp(a.x0, a.x1, f); y.z = PG.lerp(a.z0, a.z1, f);
        y.y = PG.lerp(a.y0, 0.38, f) + Math.sin(f * Math.PI) * 1.5;
        if (f >= 1) { y.arc = null; y.vz = y.roll; y.vy = 0; y.dist = -3; y.y = 0.38; }
      }
      u.arm.rotation.x = PG.damp(u.arm.rotation.x, 0, 4, dt);
      u.zz.visible = this.state === 'nap';
      u.eyesShut.visible = this.state === 'nap';
      u.eyesOpen.visible = this.state !== 'nap';
      this.solid = null;
      if (this.state === 'intro') {
        if (this.st <= 0) { this.state = 'throw'; this.throws = 5 + hurtLvl; this.throwT = 0.4; }
      } else if (this.state === 'throw') {
        this.throwT -= dt;
        if (this.throwT <= 0) {
          this.throwYarn();
          this.throws--;
          this.throwT = Math.max(0.5, 0.95 - hurtLvl * 0.15);
          if (this.throws <= 0) { this.state = 'aimLeap'; this.st = 0.9; const p = target(w); this.tgt = { x: PG.clamp(p.x, -3.6, 3.6), z: PG.clamp(p.z, -7.5, -2.2) }; }
        }
        this.mesh.rotation.y = Math.sin(this.t * 2) * 0.2;
      } else if (this.state === 'aimLeap') {
        this.warn.visible = true;
        this.warn.position.set(this.tgt.x, 0.03, this.tgt.z);
        this.warn.scale.setScalar(0.6 + (0.9 - this.st) * 0.5);
        if (this.st <= 0) { this.state = 'leap'; this.jump(this.tgt.x, this.tgt.z, 0, 0.85); PG.audio.play('meow'); }
      } else if (this.state === 'leap') {
        if (this.stepJump(dt)) {
          this.warn.visible = false;
          this.state = 'nap'; this.st = Math.max(1.8, 3.3 - hurtLvl * 0.5);
          w.shake(0.5);
          PG.audio.play('stomp');
          w.fx.ring(this.x, 0.05, this.z, { flat: true, s0: 0.5, s1: 2.6, life: 0.35, color: 0xffffff });
          w.fx.emit('dust', this.x, 0.1, this.z, 14, { ball: true, colors: [0xe8dcc8, 0x9bd36a], speed: 4, up: 2, size: 0.16, g: 4, life: 0.5 });
          for (const q of w.players) if (!q.dead && Math.hypot(q.x - this.x, q.z - this.z) < 1.9 && q.y < 1) q.hurt('hit', this.x, this.z);
          w.fx.text('zZz...', this.x, 3, this.z, '#bfe3ff');
        }
      } else if (this.state === 'nap') {
        this.solid = { isBoss: true, x: this.x, z: this.z, hx: 0.95, hz: 0.95, top: 1.75, bot: 0, onStomp: (p) => { this.hit(p); return true; } };
        this.mesh.scale.y = 0.9 * (0.94 + Math.sin(this.t * 3) * 0.03);
        if (this.st <= 0) { this.state = 'back'; this.jump(this.home.x, this.home.z, this.home.y, 1.0); this.mesh.scale.y = 0.9; }
      } else if (this.state === 'back') {
        if (this.stepJump(dt)) { this.state = 'throw'; this.throws = 5 + hurtLvl; this.throwT = 0.6; }
      } else if (this.state === 'dead') {
        this.z -= dt * 3; this.y += dt * 2.4;
        this.mesh.rotation.y += dt * 6;
        finishLater(this, dt);
      }
      if (this.state !== 'throw' && this.state !== 'dead') {
        const p = target(w);
        this.mesh.rotation.y = PG.angleLerp(this.mesh.rotation.y, Math.atan2(-(p.x - this.x), -(p.z - this.z)), 1 - Math.exp(-4 * dt));
      }
      this.mesh.position.set(this.x, this.y, this.z);
      const fl = w.floorBelow(this.x, this.z, this.y + 0.1);
      this.shadow.position.set(this.x, fl + 0.03, this.z);
      this.shadow.visible = this.state !== 'dead';
    }
    hit(p) {
      if (this.state !== 'nap') return;
      const w = this.w;
      this.hp--;
      p.addScore(500);
      PG.audio.play('bossHit');
      PG.audio.play('meow');
      w.shake(0.45);
      w.fx.text('MIAAAU!!!', this.x, 3.4, this.z, '#ffb3d9', true);
      w.fx.emit('fur', this.x, 1.5, this.z, 16, { colors: [0xe9e4ee, 0x8d8f9c], speed: 4, up: 5, size: 0.12 });
      if (p.y > 1) { p.vy = 11; p.grounded = false; }
      if (this.hp <= 0) {
        this.state = 'dead';
        w.fx.text('Isso não vai ficar assim!', this.x, 4, this.z, '#ffb3d9', true);
        PG.audio.play('win');
      } else {
        this.state = 'back';
        this.jump(this.home.x, this.home.z, this.home.y, 1.0);
        this.mesh.scale.y = 0.9;
      }
    }
    onBark(p, hit) {
      if (this.state === 'nap' && hit(this.x, 0.8, this.z)) this.hit(p);
      else if (Math.hypot(this.x - p.x, this.z - p.z) < 3 && this.state === 'nap') this.hit(p);
    }
  }

  /* ---------- 3. Barão Bigodão ---------- */
  class BaronBoss {
    constructor(w) {
      this.w = w; this.name = 'Barão Bigodão'; this.hp = this.maxHp = 4;
      this.mesh = PG.makeBaron();
      this.x = 0; this.z = -9.2;
      this.mesh.position.set(this.x, 0, this.z);
      w.scene.add(this.mesh);
      this.shadow = PG.makeShadow(1.5); this.shadow.position.set(this.x, 0.02, this.z); w.scene.add(this.shadow);
      this.state = 'intro'; this.st = 3.0; this.t = 0; this.kneel = 0;
      this.solid = { isBoss: true, x: this.x, z: this.z, hx: 1.05, hz: 0.85, top: 2.4, bot: 0, onStomp: (p) => this.stomp(p) };
      this.dots = [];
      this.cans = [];
      this.beam = [];
      for (let i = 0; i < 2; i++) {
        const d = this.mesh.userData.dotProto.clone();
        d.visible = false;
        w.scene.add(d);
        const b = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 1, 6), new T.MeshBasicMaterial({ color: 0xff2244, transparent: true, opacity: 0.75 }));
        b.visible = false;
        w.scene.add(b);
        this.dots.push({ m: d, x: 0, z: 0, on: false });
        this.beam.push(b);
      }
      this.endT = 3.2; this.ended = false;
      w.fx.text('Barão Bigodão: "Esses ossos são MEUS!"', 0, 4.6, -8, '#d9b3ff', true);
    }
    startLaser() {
      this.state = 'laser'; this.st = 4.8;
      const n = this.hp <= 2 ? 2 : 1;
      this.dots.forEach((d, i) => {
        d.on = i < n;
        d.m.visible = d.on;
        d.x = this.x + (i ? -1.5 : 1.5); d.z = this.z + 1.6;
      });
      PG.audio.play('laser');
    }
    update(dt) {
      const w = this.w, u = this.mesh.userData, p = target(w);
      this.t += dt; this.st -= dt;
      const hurtLvl = this.maxHp - this.hp;
      const wantKneel = this.state === 'overheat' ? 1 : 0;
      this.kneel = PG.damp(this.kneel, wantKneel, 8, dt);
      u.mech.position.y = -this.kneel * 1.2;
      u.legs.forEach((l) => { l.scale.y = 1 - this.kneel * 0.75; l.position.y = 1.1 - this.kneel * 0.85; });
      this.solid.top = 2.4 - this.kneel * 1.2;
      if (this.state !== 'dead') u.cab.rotation.y = Math.atan2(-(p.x - this.x), -(p.z - this.z)) - Math.PI;
      if (this.state === 'intro') {
        if (this.st <= 0) this.startLaser();
      } else if (this.state === 'laser') {
        const sp = 3.3 + hurtLvl * 0.45;
        this.dots.forEach((d, i) => {
          if (!d.on) return;
          const tx = p.x + (i ? 1.2 : 0), tz = p.z;
          const dx = tx - d.x, dz = tz - d.z, dd = Math.hypot(dx, dz);
          if (dd > 0.05) { d.x += (dx / dd) * Math.min(dd, sp * dt); d.z += (dz / dd) * Math.min(dd, sp * dt); }
          d.x = PG.clamp(d.x, -5.2, 5.2); d.z = PG.clamp(d.z, -12, 0.2);
          d.m.position.set(d.x, 0.04, d.z);
          d.m.children[1].scale.setScalar(1 + Math.sin(this.t * 20) * 0.15);
          for (const q of w.players) if (!q.dead && Math.hypot(q.x - d.x, q.z - d.z) < 0.5 && q.y < 0.6) q.hurt('hit', d.x, d.z);
          const b = this.beam[i];
          const ex = this.x + 1.2 * Math.cos(0), ey = 2.2 - this.kneel, ez = this.z + 0.2;
          const vx = d.x - ex, vy = 0.04 - ey, vz = d.z - ez, len = Math.hypot(vx, vy, vz);
          b.visible = true;
          b.position.set((ex + d.x) / 2, (ey + 0.04) / 2, (ez + d.z) / 2);
          b.scale.set(1, len, 1);
          b.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(vx / len, vy / len, vz / len));
        });
        if (Math.floor(this.t * 3) !== Math.floor((this.t - dt) * 3)) PG.audio.play('laser');
        if (this.st <= 0) {
          this.dots.forEach((d) => { d.on = false; d.m.visible = false; });
          this.beam.forEach((b) => { b.visible = false; });
          this.state = 'cans'; this.st = 3.4;
          const n = 6 + hurtLvl * 2;
          for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, r = i === 0 ? 0 : 0.8 + Math.random() * 2.6;
            const cx = PG.clamp(p.x + Math.cos(a) * r, -5, 5), cz = PG.clamp(p.z + Math.sin(a) * r, -11.5, -0.5);
            const sh = PG.makeShadow(0.38);
            sh.position.set(cx, 0.03, cz);
            sh.material = sh.material.clone();
            w.scene.add(sh);
            const can = PG.makeCan();
            can.visible = false;
            w.scene.add(can);
            this.cans.push({ x: cx, z: cz, y: 9, delay: 0.25 + i * 0.22, fall: false, done: false, sh, can, life: 1.4 });
          }
          w.fx.text('Chuva de sardinha!', this.x, 4, this.z, '#9fd3ff');
        }
      } else if (this.state === 'cans') {
        if (this.st <= 0 && this.cans.every((c) => c.done)) {
          this.state = 'overheat'; this.st = Math.max(2.2, 3.5 - hurtLvl * 0.35);
          PG.audio.play('fizz');
          w.fx.text('SUPERAQUECEU! Pule nele!', this.x, 3.4, this.z, '#ffe066', true);
        }
      } else if (this.state === 'overheat') {
        if (Math.random() < 0.8) w.fx.emit('smoke', this.x + (Math.random() - 0.5) * 1.6, 2.4 - this.kneel * 1.2, this.z + 0.6, 1, { ball: true, colors: [0xffffff, 0xd6dbe3], speed: 0.4, up: 2.5, size: 0.22, g: -1, life: 0.9, grow: 2 });
        u.dome.material.emissive.setRGB(0.5 + Math.sin(this.t * 16) * 0.3, 0.15, 0.05);
        if (this.st <= 0) { this.state = 'recover'; this.st = 0.8; u.dome.material.emissive.setHex(0x112233); }
      } else if (this.state === 'recover') {
        if (this.st <= 0) this.startLaser();
      } else if (this.state === 'dead') {
        u.cab.position.y += dt * (2 + (3.2 - this.endT) * 3);
        u.cab.rotation.y += dt * 8;
        if (Math.random() < 0.7) w.fx.emit('smoke', this.x + (Math.random() - 0.5) * 2, 1.5, this.z + (Math.random() - 0.5) * 1.5, 1, { ball: true, colors: [0x4b4f5a, 0x8a8f9c], speed: 0.6, up: 2, size: 0.35, g: -1, life: 1.2, grow: 2 });
        finishLater(this, dt);
      }
      for (const c of this.cans) {
        if (c.done) continue;
        c.delay -= dt;
        const sc = PG.clamp(1 - c.delay, 0.3, 1.2);
        c.sh.scale.set(sc, sc, sc);
        c.sh.material.opacity = 0.25 + Math.max(0, 1 - c.delay) * 0.35;
        if (c.delay <= 0 && !c.fall) { c.fall = true; c.can.visible = true; }
        if (c.fall && c.y > 0) {
          c.y -= dt * 16;
          if (c.y <= 0) {
            c.y = 0;
            PG.audio.play('clang');
            w.fx.emit('debris', c.x, 0.3, c.z, 6, { colors: [0xc7ced8, 0x2f6fd6], speed: 2.5, up: 3, size: 0.09 });
            for (const q of w.players) if (!q.dead && Math.hypot(q.x - c.x, q.z - c.z) < 0.72 && q.y < 0.9) q.hurt('hit', c.x, c.z);
          }
          c.can.position.set(c.x, c.y, c.z);
        } else if (c.fall) {
          c.life -= dt;
          if (c.life <= 0) { c.done = true; w.scene.remove(c.can); w.scene.remove(c.sh); }
        }
      }
      this.cans = this.cans.filter((c) => !c.done || false);
      if (this.state === 'cans' && this.cans.length === 0 && this.st <= 0) {
        this.state = 'overheat'; this.st = Math.max(2.2, 3.5 - hurtLvl * 0.35);
        w.fx.text('SUPERAQUECEU! Pule nele!', this.x, 3.4, this.z, '#ffe066', true);
      }
      this.solid.x = this.x; this.solid.z = this.z;
    }
    stomp(p) {
      const w = this.w;
      if (this.state === 'dead' || this.state === 'intro') return false;
      if (this.state === 'overheat') {
        this.hp--;
        p.addScore(500);
        PG.audio.play('bossHit');
        w.shake(0.55);
        w.fx.emit('debris', this.x, 1.6, this.z, 18, { colors: [0x4b3f72, 0xffc83d, 0xffffff], speed: 4, up: 6, size: 0.14 });
        p.vy = 12; p.grounded = false; p.cuttable = false;
        const u = this.mesh.userData;
        u.dome.material.emissive.setHex(0x112233);
        if (this.hp <= 0) {
          this.state = 'dead';
          this.dots.forEach((d) => { d.on = false; d.m.visible = false; });
          this.beam.forEach((b) => { b.visible = false; });
          w.fx.text('Eu volto, pulguento!', this.x, 4.5, this.z, '#d9b3ff', true);
          PG.audio.play('win');
        } else {
          this.state = 'recover'; this.st = 1.0;
          w.fx.text(['Ai, meu bigode!', 'Pare com isso!', 'Mamãe!'][this.hp % 3], this.x, 3.6, this.z, '#d9b3ff', true);
        }
        return true;
      }
      p.vy = 9; p.grounded = false;
      return true;
    }
    onPound(p) {
      if (this.state === 'overheat' && Math.abs(p.x - this.x) < 1.2 && Math.abs(p.z - this.z) < 1.0 && p.y > 1) this.stomp(p);
    }
  }

  PG.makeBoss = function (kind, w) {
    if (kind === 'vac') return new VacBoss(w);
    if (kind === 'cat') return new CatBoss(w);
    if (kind === 'baron') return new BaronBoss(w);
    return null;
  };
})();
