/* Pingo: Fúria de Bolso — modos juntos: Agility em Dupla e Tesouro em Dupla */
(function () {
  'use strict';
  const PG = window.PG;
  const T = THREE;

  const PEN = 5;          // segundos somados por falta no agility
  const TABLE_HOLD = 2.0; // tempo dos dois na mesa
  const PLATE_HOLD = 0.35;
  const BIG_NEED = 2.2;   // segundos dos dois cavando o montão
  const STUN = 1.4;       // latido deixa o bicho tonto
  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);
  PG.COOP_PENALTY = PEN;

  class CoopWorld {
    constructor(w) {
      this.w = w;
      this.mode = w.mode;
      this.obs = []; this.locks = []; this.gates = []; this.seesaws = [];
      this.mounds = []; this.critters = [];
      this.clock = 0; this.running = false;
      this.online = false; this.myWho = 0;
      this.ev = { lk: new Set(), dg: new Map(), bt: new Map(), sn: new Map() };
      this.mine = { lk: [], dg: [], bt: [], sn: [] };
      this.faults = [0, 0]; this.cleans = [0, 0];
      this.remoteFaults = 0; this.remoteCleans = 0;
      this.stats = [{ dug: 0, tr: 0, bit: 0 }, { dug: 0, tr: 0, bit: 0 }];
      this.team = 0;
      this.hintT = 0;
      this.onEvent = null;
    }
    start() { this.running = true; this.clock = 0; }
    teamFaults() { return this.faults[0] + this.faults[1] + this.remoteFaults; }

    /* ---------- montagem ---------- */
    solid(x, z, hx, hz, bot, top) { const s = { x, z, hx, hz, bot, top, isSolid: true, off: false }; this.w.solids.push(s); return s; }
    ramp(ob, x, hw, z0, h0, z1, h1, bot) { const r = { isRamp: true, x, hw, z0, h0, z1, h1, bot, ob, off: false }; this.w.ramps.push(r); return r; }
    add(mesh, x, y, z, len) {
      mesh.position.set(x, y, z);
      this.w.scene.add(mesh);
      if (this.mode === 'agility') this.w.cullList.push({ o: mesh, z0: z + 1.5, z1: z - (len || 1) - 1.5 });
      return mesh;
    }
    wingSolids(y, z, x0) {
      const E = this.w.half;
      for (const sx of [-1, 1]) {
        const a = sx * x0, b = sx * E;
        this.solid((a + b) / 2, z, Math.abs(b - a) / 2, 0.06, y, y + 0.9);
      }
    }
    spawn(ch, x, y, z) {
      if (this.mode === 'agility') {
        switch (ch) {
          case 'H': this.makeHurdle(x, y, z); return true;
          case 'U': this.makeTire(x, y, z); return true;
          case 'N': this.makeTunnel(x, y, z); return true;
          case 'W': this.makeWeave(x, y, z); return true;
          case 'A': this.makeAFrame(x, y, z); return true;
          case 'G': this.makeSeesaw(x, y, z); return true;
          case 'K': this.makeDogWalk(x, y, z); return true;
          case 'M': this.makeTable(x, y, z); return true;
          case 'Y': this.makePlate(x, y, z); return true;
          case 'D': this.makeGate(y, z); return true;
          default: return false;
        }
      }
      if (this.mode === 'treasure' && ch === 'X') { this.bigSpots = this.bigSpots || []; this.bigSpots.push({ x, y, z }); return true; }
      return false;
    }
    makeHurdle(x, y, z) {
      const m = this.add(PG.makeHurdle(), x, y, z);
      this.wingSolids(y, z, 1.12);
      for (const sx of [-1, 1]) this.solid(x + sx * 1.05, z, 0.06, 0.06, y, y + 1.1);
      this.obs.push({ kind: 'hurdle', x, y, z, evalZ: z, bar: m.userData.bar, barT: 0, st: [{}, {}] });
    }
    makeTire(x, y, z) {
      this.add(PG.makeTire(), x, y, z);
      this.wingSolids(y, z, 1.02);
      for (const sx of [-1, 1]) this.solid(x + sx * 0.95, z, 0.06, 0.06, y, y + 2.24);
      this.obs.push({ kind: 'tire', x, y, z, evalZ: z, cy: y + 1.1, st: [{}, {}] });
    }
    makeTunnel(x, y, z) {
      const len = 4, z0 = z + 0.5, z1 = z0 - len, cz = (z0 + z1) / 2;
      this.add(PG.makeTunnel(len), x, y, z0, len);
      this.wingSolids(y, z0, 0.7);
      this.solid(x - 0.62, cz, 0.06, len / 2, y, y + 0.9);
      this.solid(x + 0.62, cz, 0.06, len / 2, y, y + 0.9);
      this.solid(x, cz, 0.68, len / 2, y + 0.88, y + 1.08);
      this.obs.push({ kind: 'tunnel', x, y, z: z0, inZ: z0 - 0.35, evalZ: z1 - 0.05, st: [{}, {}] });
    }
    makeWeave(x, y, z) {
      const n = 6, sp = 1.4, poles = [];
      this.add(PG.makeWeave(n, sp), x, y, z, (n - 1) * sp);
      for (let i = 0; i < n; i++) { const pz = z - i * sp; this.solid(x, pz, 0.07, 0.07, y, y + 1.1); poles.push(pz); }
      this.obs.push({ kind: 'weave', x, y, z, poles, evalZ: poles[n - 1] - 0.05, st: [{ sides: [] }, { sides: [] }] });
    }
    makeAFrame(x, y, z) {
      const L = 2.2, H = 1.5, W = 1.2;
      this.add(PG.makeAFrame(L, H, W), x, y, z, 2 * L);
      const ob = { kind: 'ramp', name: 'Rampa em A', x, y, z, evalZ: z - 2 * L - 0.1, top: y + H, st: [{}, {}] };
      this.ramp(ob, x, W / 2, z, y, z - L, y + H, y);
      this.ramp(ob, x, W / 2, z - L, y + H, z - 2 * L, y, y);
      this.obs.push(ob);
    }
    makeSeesaw(x, y, z) {
      const L = 2.0, W = 0.8, ph = 0.55, th = 0.27;
      const z0 = z + 0.3, zc = z0 - L, z1 = z0 - 2 * L;
      const m = this.add(PG.makeSeesaw(L, W, ph), x, y, zc, L);
      const ob = { kind: 'ramp', name: 'Gangorra', x, y, z: z0, evalZ: z1 - 0.1, top: y + ph + 0.05, st: [{}, {}] };
      const r = this.ramp(ob, x, W / 2, z0, y + ph - L * Math.sin(th), z1, y + ph + L * Math.sin(th), y);
      m.userData.plank.rotation.x = th;
      this.seesaws.push({ ob, r, x, y, zc, L, ph, th, ang: th, target: th, plank: m.userData.plank, hw: W / 2 });
      this.obs.push(ob);
    }
    makeDogWalk(x, y, z) {
      const Lr = 2.4, Lf = 3.0, H = 1.15, W = 0.9;
      this.add(PG.makeDogWalk(Lr, Lf, H, W), x, y, z, 2 * Lr + Lf);
      const ob = { kind: 'ramp', name: 'Passarela', x, y, z, evalZ: z - 2 * Lr - Lf - 0.1, top: y + H, walk: true, st: [{}, {}] };
      this.ramp(ob, x, W / 2, z, y, z - Lr, y + H, y);
      this.ramp(ob, x, W / 2, z - Lr, y + H, z - Lr - Lf, y + H, y);
      this.ramp(ob, x, W / 2, z - Lr - Lf, y + H, z - 2 * Lr - Lf, y, y);
      this.obs.push(ob);
    }
    makeTable(x, y, z) {
      const mesh = this.add(PG.makeTable(), x, y, z);
      this.solid(x, z, 0.9, 0.9, y, y + 0.45);
      const prompt = this.w.makePrompt('OS DOIS AQUI!', '#ffe14d', x, y + 1.7, z);
      this.locks.push({ kind: 'table', id: this.locks.length, x, y, z, hold: 0, done: false, mesh, prompt, last: -1 });
    }
    makePlate(x, y, z) {
      const mesh = this.add(PG.makePlate(), x, y, z);
      let lk = this.locks.find((l) => l.kind === 'plates' && Math.abs(l.z - z) < 0.5 && l.plates.length < 2);
      if (!lk) {
        lk = { kind: 'plates', id: this.locks.length, x: 0, y, z, plates: [], hold: 0, done: false, last: -1 };
        lk.prompt = this.w.makePrompt('UM EM CADA PLACA!', '#ffe14d', 0, y + 1.5, z);
        this.locks.push(lk);
      }
      lk.plates.push({ x, y, z, mesh, on: false });
    }
    makeGate(y, z) {
      const mesh = this.add(PG.makeGate(), 0, y, z);
      const solid = this.solid(0, z, this.w.half, 0.15, y, y + 2.7);
      this.gates.push({ z, y, mesh, solid, open: false, t: 0 });
    }

    init(seed) {
      if (this.mode === 'agility') {
        // cada porteira abre com a mesa ou as placas que vêm logo antes dela
        const gates = this.gates.slice().sort((a, b) => b.z - a.z);
        gates.forEach((g) => {
          const lk = this.locks.filter((l) => !l.gate && l.z > g.z).sort((a, b) => a.z - b.z)[0];
          if (lk) { lk.gate = g; g.lock = lk; } else { g.open = true; g.solid.off = true; g.mesh.visible = false; this.w.cullList = this.w.cullList.filter((c) => c.o !== g.mesh); }
        });
        return;
      }
      if (this.mode === 'treasure') this.setupTreasure(seed);
    }

    /* ---------- agility ---------- */
    bodies() {
      const out = [];
      for (const p of this.w.players) if (!p.dead) out.push({ id: 'p' + p.slot, x: p.x, y: p.y, z: p.z, p });
      const g = this.w.ghosts[0], gp = g && g.pos();
      if (gp && gp.an !== 3) out.push({ id: 'g', x: gp.x, y: gp.y, z: gp.z, g });
      return out;
    }
    track(p) {
      if (p.dead) return;
      const z0 = p.pz, z1 = p.z;
      for (const ob of this.obs) {
        const s = ob.st[p.slot];
        if (s.done) continue;
        if (ob.kind === 'ramp') {
          const on = p.grounded && p.groundObj && p.groundObj.ob === ob;
          if (on) { s.touched = true; s.maxY = Math.max(s.maxY == null ? -99 : s.maxY, p.y); }
          else if (s.touched && p.grounded && z1 < ob.z - 0.6 && z1 > ob.evalZ + 0.6) s.fell = true;
        } else if (ob.kind === 'tunnel') {
          if (z0 > ob.inZ && z1 <= ob.inZ && Math.abs(p.x - ob.x) < 0.6 && p.y < ob.y + 0.6) s.inside = true;
        } else if (ob.kind === 'weave') {
          ob.poles.forEach((pz, i) => {
            if (z0 > pz && z1 <= pz && s.sides[i] == null) s.sides[i] = Math.abs(p.x - ob.x) > 1.4 ? 0 : (p.x >= ob.x ? 1 : -1);
          });
        }
        if (z0 > ob.evalZ && z1 <= ob.evalZ) { s.done = true; this.judge(ob, p, s); this.autoCheckpoint(p, ob); }
      }
    }
    judge(ob, p, s) {
      if (ob.kind === 'hurdle') {
        if (Math.abs(p.x - ob.x) > 1.0) return this.fault(p, 'Pulou por fora');
        if (p.y < ob.y + 0.42) { this.knockBar(ob); return this.fault(p, 'Derrubou a barra'); }
        return this.clean(p, 'Barreira!', 100);
      }
      if (ob.kind === 'tire') {
        const dx = p.x - ob.x, dy = p.y + 0.35 - ob.cy;
        if (Math.hypot(dx, dy) < 0.62) return this.clean(p, 'Pelo pneu!', 120);
        return this.fault(p, Math.abs(dx) > 0.62 ? 'Por fora do pneu' : dy < 0 ? 'Por baixo do pneu' : 'Por cima do pneu');
      }
      if (ob.kind === 'tunnel') return s.inside ? this.clean(p, 'Túnel!', 100) : this.fault(p, 'Fora do túnel');
      if (ob.kind === 'weave') {
        const sd = s.sides;
        let ok = sd.length === ob.poles.length;
        for (let i = 0; ok && i < sd.length; i++) if (!sd[i] || (i > 0 && sd[i] === sd[i - 1])) ok = false;
        return ok ? this.clean(p, 'Slalom perfeito!', 200) : this.fault(p, 'Errou o slalom');
      }
      if (ob.kind === 'ramp') {
        if (!s.touched) return this.fault(p, 'Pulou a ' + ob.name.toLowerCase());
        if (s.fell || (s.maxY == null ? -99 : s.maxY) < ob.top - 0.3) return this.fault(p, 'Caiu da ' + ob.name.toLowerCase());
        return this.clean(p, ob.name + '!', 120);
      }
      return null;
    }
    // se cair depois de um obstáculo, volta logo depois dele (e não lá atrás)
    autoCheckpoint(p, ob) {
      const w = this.w, z = ob.evalZ - 0.75, top = w.groundTop(0, z);
      if (top <= PG.VOID || top >= PG.WALL) return;
      if (p.checkpoint && p.checkpoint.z < z) return;
      p.checkpoint = { x: 0, y: top, z };
    }
    fault(p, msg) {
      const w = this.w;
      this.faults[p.who] = (this.faults[p.who] || 0) + 1;
      w.fx.text('FALTA! ' + msg, p.x, p.y + 1.55, p.z, '#ff7b7b', true);
      w.fx.emit('x', p.x, p.y + 0.9, p.z, 8, { colors: [0xff5d6c, 0xffffff], speed: 2, up: 2.5, size: 0.08, life: 0.5 });
      PG.audio.play('fault');
      if (p.slot === 0) PG.vibrate(70);
      if (this.onEvent) this.onEvent('fault', p);
    }
    clean(p, msg, pts) {
      const w = this.w;
      this.cleans[p.who] = (this.cleans[p.who] || 0) + 1;
      p.addScore(pts);
      w.fx.text('+' + pts + ' ' + msg, p.x, p.y + 1.5, p.z, '#8fff9a');
      w.fx.emit('spark', p.x, p.y + 0.6, p.z, 8, { ball: true, colors: [0x8fff9a, 0xffffff], speed: 2, up: 2.5, size: 0.06, g: 3, life: 0.5 });
      PG.audio.play('clean');
    }
    knockBar(ob) {
      if (ob.barT > 0) return;
      ob.barT = 2.6;
      ob.barV = 0;
      PG.audio.play('clang');
    }
    updateBars(dt) {
      for (const ob of this.obs) {
        if (ob.kind !== 'hurdle' || ob.barT <= 0) continue;
        ob.barT -= dt;
        const b = ob.bar;
        if (ob.barT > 0.4) {
          ob.barV -= 14 * dt;
          b.position.y = Math.max(0.05, b.position.y + ob.barV * dt);
          if (b.position.y <= 0.05 && ob.barV < -1) ob.barV = -ob.barV * 0.25;
          b.rotation.z = PG.damp(b.rotation.z, 0.25, 6, dt);
        } else {
          b.position.y = PG.damp(b.position.y, 0.58, 10, dt);
          b.rotation.z = PG.damp(b.rotation.z, 0, 10, dt);
          if (ob.barT <= 0) { b.position.y = 0.58; b.rotation.z = 0; }
        }
      }
    }
    updateSeesaw(s, dt) {
      const r = s.r;
      let fwd = false, back = false;
      for (const b of this.bodies()) {
        if (Math.abs(b.x - s.x) > s.hw + 0.1 || b.z > r.z0 || b.z < r.z1) continue;
        let on;
        if (b.p) on = b.p.grounded && b.p.groundObj === r;
        else on = Math.abs(b.y - this.w.rampAt(r, b.z)) < 0.3;
        if (!on) continue;
        if (b.z < s.zc - 0.15) fwd = true; else if (b.z > s.zc + 0.15) back = true;
      }
      if (fwd) s.target = -s.th; else if (back) s.target = s.th;
      if (s.ang !== s.target) {
        const step = 2.8 * dt;
        s.ang = s.ang < s.target ? Math.min(s.target, s.ang + step) : Math.max(s.target, s.ang - step);
        if (s.ang === s.target) {
          PG.audio.play('thunk');
          const endZ = s.target < 0 ? r.z1 + 0.2 : r.z0 - 0.2;
          this.w.fx.emit('dust', s.x, s.y + 0.05, endZ, 8, { ball: true, colors: [0xe8dcc8, 0xffffff], speed: 2, up: 1.2, size: 0.1, g: 2, life: 0.4 });
        }
      }
      const sn = Math.sin(s.ang) * s.L;
      r.h0 = s.y + s.ph - sn;
      r.h1 = s.y + s.ph + sn;
      s.plank.rotation.x = s.ang;
    }
    updateLock(lk, dt) {
      if (lk.done) { if (lk.kind === 'plates') lk.plates.forEach((pl) => { pl.mesh.userData.glow.material.opacity = 0.3 + Math.sin(this.w.t * 4) * 0.08; }); return; }
      const bs = this.bodies();
      let ok = false, any = false;
      if (lk.kind === 'table') {
        const on = bs.filter((b) => Math.abs(b.x - lk.x) < 0.98 && Math.abs(b.z - lk.z) < 0.98 && b.y > lk.y + 0.3 && b.y < lk.y + 1.2);
        ok = on.length >= 2;
        any = on.length > 0 || bs.some((b) => Math.hypot(b.x - lk.x, b.z - lk.z) < 2.4);
      } else {
        const occ = lk.plates.map((pl) => bs.filter((b) => Math.hypot(b.x - pl.x, b.z - pl.z) < 0.62 && b.y < pl.y + 0.6).map((b) => b.id));
        lk.plates.forEach((pl, i) => {
          const on = occ[i].length > 0;
          if (on !== pl.on) { pl.on = on; if (on) PG.audio.play('beep'); }
          pl.mesh.userData.pad.position.y = PG.damp(pl.mesh.userData.pad.position.y, on ? 0.035 : 0.07, 14, dt);
          pl.mesh.userData.glow.material.opacity = on ? 0.35 : 0;
        });
        ok = occ.length === 2 && occ[0].length > 0 && occ[1].length > 0 && occ[0].some((a) => occ[1].some((b) => b !== a));
        any = occ.some((o) => o.length > 0) || bs.some((b) => Math.abs(b.z - lk.z) < 2.2);
      }
      const need = lk.kind === 'table' ? TABLE_HOLD : PLATE_HOLD;
      lk.hold = ok ? lk.hold + dt : 0;
      if (lk.prompt) { lk.prompt.visible = any && !ok; lk.prompt.position.y = lk.y + (lk.kind === 'table' ? 1.7 : 1.5) + Math.sin(this.w.t * 5) * 0.06; }
      if (ok && lk.kind === 'table') {
        const n = Math.ceil(need - lk.hold);
        if (n !== lk.last && n > 0) { lk.last = n; this.w.fx.text(String(n), lk.x, lk.y + 1.3, lk.z, '#ffe14d', true); PG.audio.play('count'); }
      } else lk.last = -1;
      if (lk.hold >= need) this.unlock(lk, true);
    }
    unlock(lk, mine) {
      if (lk.done) return;
      lk.done = true;
      if (lk.prompt) lk.prompt.visible = false;
      if (mine && this.online && !this.ev.lk.has(lk.id)) this.mine.lk.push(lk.id);
      this.ev.lk.add(lk.id);
      const w = this.w;
      PG.audio.play('gate');
      w.fx.text('JUNTOS!', lk.x || 0, lk.y + 1.8, lk.z, '#ffd04d', true);
      w.fx.emit('confetti', lk.x || 0, lk.y + 1.4, lk.z, 30, { colors: [0xffc83d, 0xe63946, 0x22b8c8, 0x7cc84c, 0xffffff], speed: 4, up: 6, size: 0.09, g: 6, life: 1.3 });
      if (lk.gate) this.openGate(lk.gate);
      for (const p of w.players) {
        if (p.dead) continue;
        p.addScore(200);
        p.checkpoint = { x: lk.kind === 'table' ? lk.x : 0, y: lk.kind === 'table' ? lk.y + 0.45 : lk.y, z: lk.z };
      }
      if (this.onEvent) this.onEvent('unlock', lk);
    }
    openGate(g) {
      if (g.open) return;
      g.open = true; g.t = 0;
      g.solid.off = true;
    }
    updateGate(g, dt) {
      if (!g.open || g.t >= 1) return;
      g.t = Math.min(1, g.t + dt / 0.8);
      const e = 1 - Math.pow(1 - g.t, 3);
      g.mesh.userData.L.rotation.y = 1.65 * e;
      g.mesh.userData.R.rotation.y = -1.65 * e;
      g.mesh.userData.sign.material.opacity = 1 - e;
    }

    /* ---------- tesouro em dupla ---------- */
    setupTreasure(seed) {
      const w = this.w, def = w.def;
      const rnd = PG.mulberry(((seed | 0) ^ 0x51ed27) >>> 0);
      const blocked = new Set();
      w.L.ents.forEach((e) => {
        if (e.ch !== 's' && e.ch !== '2' && e.ch !== 'j' && e.ch !== 'X') return;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) blocked.add((e.r + dr) * 100 + e.c + dc);
      });
      const cells = [];
      for (let r = 0; r < w.N; r++) for (let c = 0; c < w.W; c++) {
        const h = w.topAt(c, r);
        if (h <= PG.VOID || h >= PG.WALL || blocked.has(r * 100 + c)) continue;
        cells.push([c, r, h]);
      }
      for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = cells[i]; cells[i] = cells[j]; cells[j] = t; }
      const pick = [];
      for (const cell of cells) {
        if (pick.every((q) => Math.abs(q[0] - cell[0]) + Math.abs(q[1] - cell[1]) >= 2)) pick.push(cell);
        if (pick.length >= 24) break;
      }
      const types = def.critters || ['mole', 'frog', 'mouse'];
      let ci = 0;
      pick.forEach((cell, k) => {
        const roll = rnd();
        let out;
        if (roll < 0.4) out = { kind: 'treasure', val: [100, 150, 200, 250][Math.floor(rnd() * 4)] };
        else if (roll < 0.8) out = { kind: 'critter', val: 250, critter: types[ci++ % types.length] };
        else out = { kind: 'bones', val: 60 };
        const t = k < 9 ? 0 : 8 + (k - 9) * 6.2;
        this.makeMound(k + 1, this.w.colX(cell[0]), cell[2], -cell[1], t, false, out);
      });
      // montões: o do meio desde o começo e outro que aparece no meio da partida
      const bigs = (this.bigSpots || []).slice();
      if (bigs.length) {
        const far = pick.slice().sort((a, b) => Math.hypot(this.w.colX(b[0]) - bigs[0].x, -b[1] - bigs[0].z) - Math.hypot(this.w.colX(a[0]) - bigs[0].x, -a[1] - bigs[0].z))[0];
        bigs.forEach((b, i) => this.makeMound(100 + i, b.x, b.y, b.z, i === 0 ? 0 : 55, true, { kind: 'big', val: 400 }));
        if (far && bigs.length === 1) {
          // o segundo montão nasce num canto livre longe do primeiro
          const free = cells.find((c) => pick.every((q) => Math.abs(q[0] - c[0]) + Math.abs(q[1] - c[1]) >= 2) && Math.hypot(this.w.colX(c[0]) - bigs[0].x, -c[1] - bigs[0].z) > 3.5);
          const spot = free || far;
          this.makeMound(101, this.w.colX(spot[0]), spot[2], -spot[1], 55, true, { kind: 'big', val: 400 });
        }
      }
      this.seed = seed | 0;
    }
    makeMound(id, x, y, z, t, big, out) {
      const mesh = big ? PG.makeBigMound() : PG.makeMound();
      mesh.position.set(x, y, z);
      mesh.visible = false;
      this.w.scene.add(mesh);
      const m = { id, x, y, z, t, big, out, state: 0, done: false, coop: true, mesh, progress: 0, pop: 0, sp: Math.random(), promptY: big ? 1.5 : 1.0 };
      m.prompt = this.w.makePrompt(big ? 'CAVEM JUNTOS!' : 'CAVAR!', '#ffb36b', x, y + m.promptY, z);
      if (big) {
        const bg = new T.Mesh(new T.PlaneGeometry(1.2, 0.16), new T.MeshBasicMaterial({ color: 0x1b1320, transparent: true, opacity: 0.75, depthTest: false }));
        const fg = new T.Mesh(new T.PlaneGeometry(1.12, 0.1), new T.MeshBasicMaterial({ color: 0xffc83d, depthTest: false }));
        bg.renderOrder = 13; fg.renderOrder = 14;
        bg.position.set(x, y + 1.15, z); fg.position.set(x, y + 1.15, z + 0.01);
        bg.visible = fg.visible = false;
        this.w.scene.add(bg, fg);
        m.bar = { bg, fg };
      }
      this.mounds.push(m);
      return m;
    }
    moundById(id) { return this.mounds.find((m) => m.id === id) || null; }
    critterById(id) { return this.critters.find((c) => c.id === id) || null; }
    appear(m, quiet) {
      if (m.state !== 0) return;
      m.state = 1;
      m.mesh.visible = true;
      m.pop = 0.35;
      if (!quiet) {
        this.w.fx.emit('dirt', m.x, m.y + 0.2, m.z, 10, { colors: [0x8a5a33, 0x6b4426], speed: 2, up: 4, size: 0.09 });
        if (m.big) { PG.audio.play('pop'); this.w.fx.text('MONTÃO!', m.x, m.y + 1.6, m.z, '#ffb36b', true); }
      }
    }
    contexts(p) {
      if (this.mode !== 'treasure' || !this.running) return;
      let best = null, bd = 1.2;
      for (const c of this.critters) {
        if (!c.catchable || c.caught || c.gone) continue;
        if (c.big && c.bitBy.has(p.who)) continue;
        const d = Math.hypot(c.x - p.x, c.z - p.z);
        if (d < bd && Math.abs(c.y - p.y) < 1.1) { bd = d; best = c; }
      }
      if (best) { p.ctx = { kind: 'bite', t: best }; return; }
      for (const m of this.mounds) {
        if (m.state !== 1) continue;
        if (Math.hypot(m.x - p.x, m.z - p.z) < (m.big ? 1.55 : 1.1) && Math.abs(m.y - p.y) < 0.7) { p.ctx = { kind: 'dig', t: m }; return; }
      }
    }
    hidePrompts() {
      for (const m of this.mounds) if (m.prompt) m.prompt.visible = false;
      for (const c of this.critters) if (c.prompt) c.prompt.visible = false;
    }
    onDig(p, m) {
      if (m.big || m.state === 2) return;
      this.dug(m, p.who, true, this.clock);
    }
    diggersOf(m) {
      let n = 0;
      for (const p of this.w.players) if (!p.dead && p.action && p.action.kind === 'dig' && p.action.target === m) n++;
      const g = this.w.ghosts[0], gp = g && g.pos();
      if (gp && gp.an !== 3 && gp.act === 2 && Math.hypot(gp.x - m.x, gp.z - m.z) < 2.4) n++;
      return n;
    }
    dug(m, who, mine, t) {
      if (m.state === 2) {
        if (t < m.dugT) { m.dugT = t; const c = this.critterById(m.id); if (c && !c.caught) c.t0 = t; }
        return;
      }
      if (m.state === 0) this.appear(m, true);
      m.state = 2; m.done = true; m.dugT = t; m.pop = 0;
      if (mine && this.online) this.mine.dg.push([m.id, +t.toFixed(2)]);
      this.ev.dg.set(m.id, t);
      const w = this.w;
      m.mesh.userData.mound.visible = false;
      m.mesh.userData.hole.visible = true;
      m.mesh.scale.setScalar(1);
      if (m.bar) { m.bar.bg.visible = m.bar.fg.visible = false; }
      w.fx.emit('dirt', m.x, m.y + 0.2, m.z, m.big ? 26 : 14, { colors: [0x8a5a33, 0x6b4426], speed: 3, up: 5, size: 0.1 });
      const st = who === 0 || who === 1 ? this.stats[who] : null;
      if (st) st.dug++;
      const o = m.out;
      if (o.kind === 'treasure' || o.kind === 'big') {
        const ch = PG.makeChest();
        ch.position.set(m.x, m.y, m.z);
        w.scene.add(ch);
        w.chests.push({ mesh: ch, t: 0, y: m.y });
        PG.audio.play('treasure');
        w.fx.text('+' + o.val + (o.kind === 'big' ? ' Baú do montão!' : ' Tesouro!'), m.x, m.y + 1.9, m.z, '#ffd04d', true);
        if (st) st.tr++;
        if (o.kind === 'big') {
          if (!st) this.stats.forEach((x) => { x.dug++; x.tr++; });
          this.spawnCritter(m, t, 'giant');
        }
      } else if (o.kind === 'bones') {
        PG.audio.play('bone');
        for (let i = 0; i < 6; i++) w.fx.emit('bone', m.x, m.y + 0.4, m.z, 1, { colors: [0xfbf1dc], speed: 2.5, up: 4, size: 0.12, life: 0.7 });
        w.fx.text('+' + o.val + ' ossinhos', m.x, m.y + 1.5, m.z, '#fff4e0');
      } else {
        this.spawnCritter(m, t, o.critter);
      }
      if (this.onEvent) this.onEvent('dug', m);
    }
    spawnCritter(m, t0, type) {
      if (this.critterById(m.id)) return;
      const w = this.w, big = type === 'giant';
      const mesh = type === 'frog' ? PG.makeFrog() : type === 'mouse' ? PG.makeMouse() : PG.makeMole(big);
      mesh.position.set(m.x, m.y - 0.6, m.z);
      w.scene.add(mesh);
      const ring = new T.Mesh(new T.CylinderGeometry(big ? 0.7 : 0.32, big ? 0.8 : 0.38, 0.08, 14), new T.MeshLambertMaterial({ color: 0x6b4426 }));
      ring.visible = false;
      w.scene.add(ring);
      const rnd = PG.mulberry((this.seed * 31 + m.id * 977) >>> 0);
      const spots = [{ x: m.x, z: m.z }];
      for (let i = 0; i < 16; i++) {
        let p = null;
        for (let k = 0; k < 8 && !p; k++) {
          const prev = spots[spots.length - 1], a = rnd() * Math.PI * 2, r = (type === 'frog' ? 1.2 : 1.4) + rnd() * 1.4;
          const cx = (type === 'mole' ? m.x : prev.x) + Math.cos(a) * r, cz = (type === 'mole' ? m.z : prev.z) + Math.sin(a) * r;
          if (this.okSpot(cx, cz, m.y)) p = { x: cx, z: cz };
        }
        spots.push(p || { x: m.x, z: m.z });
      }
      const dur = big ? 16 : type === 'mole' ? 8 : type === 'frog' ? 9 : 7.5;
      const c = { id: m.id, type, big, mx: m.x, my: m.y, mz: m.z, t0, dur, mesh, ring, spots, a0: rnd() * Math.PI * 2, dir: rnd() < 0.5 ? -1 : 1, x: m.x, y: m.y, z: m.z, caught: false, gone: false, bitBy: new Set(), catchable: false, stuns: [], val: big ? 800 : m.out.val, promptY: big ? 1.7 : 0.95 };
      c.prompt = w.makePrompt('MORDE!', '#ff9a5c', m.x, m.y + c.promptY, m.z);
      this.critters.push(c);
      PG.audio.play('pop');
      PG.audio.play('squeak');
      w.fx.text(big ? 'TOUPEIRÃO! Mordam os dois!' : 'Saiu um bicho! MORDA!', m.x, m.y + 1.6, m.z, '#ff9a5c', true);
      if (this.onEvent) this.onEvent('critter', c);
    }
    okSpot(x, z, y) {
      const w = this.w;
      if (Math.abs(x) > w.half - 0.6 || z > -0.5 || z < -w.N + 1.4) return false;
      const top = w.groundTop(x, z);
      return Math.abs(top - y) < 0.01;
    }
    tauOf(c, t) {
      let tau = t - c.t0;
      for (const s of c.stuns) if (s < t) tau -= Math.min(t - s, STUN);
      return tau;
    }
    critterPose(c, tau) {
      // posição determinística: os dois aparelhos veem o bicho no mesmo lugar
      const sp = c.spots;
      let x = c.mx, z = c.mz, lift = 0, vis = true, catchable = true, face = c.a0;
      if (c.type === 'mole') {
        const k = Math.floor(tau / 2.0), u = tau - k * 2.0, s = sp[Math.min(sp.length - 1, k)];
        x = s.x; z = s.z;
        if (u < 0.3) { lift = -0.45 + (u / 0.3) * 0.45; catchable = u > 0.2; }
        else if (u > 1.7) { lift = -((u - 1.7) / 0.3) * 0.45; catchable = u < 1.78; }
        vis = lift > -0.44;
        face = c.a0 + k;
      } else if (c.type === 'frog') {
        const hop = 0.75, k = Math.floor(tau / hop), u = (tau - k * hop) / hop;
        const a = sp[Math.min(sp.length - 1, k)], b = sp[Math.min(sp.length - 1, k + 1)];
        const e = u < 0.55 ? u / 0.55 : 1;
        x = a.x + (b.x - a.x) * e; z = a.z + (b.z - a.z) * e;
        lift = u < 0.55 ? Math.sin(e * Math.PI) * 0.55 : 0;
        face = Math.atan2(-(b.x - a.x), -(b.z - a.z));
      } else {
        const big = c.type === 'giant';
        const ang = c.a0 + c.dir * (big ? 0.7 : 2.3) * tau;
        let r = big ? 2.1 : 1.3 + 0.5 * Math.sin(1.7 * tau);
        for (let k = 0; k < 4; k++) {
          const tx = c.mx + Math.cos(ang) * r, tz = c.mz + Math.sin(ang) * r;
          if (this.okSpot(tx, tz, c.my)) { x = tx; z = tz; break; }
          r *= 0.6;
        }
        face = Math.atan2(-(-Math.sin(ang) * c.dir), -(Math.cos(ang) * c.dir));
        lift = big ? Math.abs(Math.sin(tau * 5)) * 0.05 : Math.abs(Math.sin(tau * 16)) * 0.04;
      }
      return { x, z, lift, vis, catchable, face };
    }
    updateCritter(c, dt) {
      if (c.done) return;
      const w = this.w, t = this.clock;
      if (c.caught || c.gone) {
        c.fade = (c.fade || 0) + dt;
        c.prompt.visible = false;
        if (c.caught) { c.mesh.position.y += dt * 2.5; c.mesh.rotation.y += dt * 12; c.mesh.scale.multiplyScalar(Math.max(0.01, 1 - dt * 2.4)); }
        else { c.mesh.position.y -= dt * 1.2; }
        c.ring.visible = !c.caught && c.fade < 0.6;
        if (c.fade > 0.7) { c.mesh.visible = false; c.ring.visible = false; c.done = true; }
        return;
      }
      const tau = this.tauOf(c, t);
      const stunned = c.stuns.some((s) => s <= t && t < s + STUN);
      if (tau >= c.dur) {
        c.gone = true;
        PG.audio.play('escape');
        w.fx.text('Fugiu com o tesouro!', c.x, c.y + 1.2, c.z, '#c9c9ff');
        w.fx.emit('dirt', c.x, c.y + 0.1, c.z, 10, { colors: [0x8a5a33, 0x6b4426], speed: 2, up: 3, size: 0.08 });
        if (this.onEvent) this.onEvent('escape', c);
        return;
      }
      const pose = this.critterPose(c, Math.max(0, tau));
      c.x = pose.x; c.z = pose.z;
      const top = w.groundTop(c.x, c.z);
      c.y = top > PG.VOID && top < PG.WALL ? top : c.my;
      c.catchable = pose.catchable && pose.vis && tau >= 0;
      c.mesh.visible = pose.vis;
      c.mesh.position.set(c.x, c.y + pose.lift, c.z);
      c.mesh.rotation.y = stunned ? c.mesh.rotation.y + dt * 6 : PG.angleLerp(c.mesh.rotation.y, pose.face, 1 - Math.exp(-10 * dt));
      c.ring.visible = c.type === 'mole' && pose.vis;
      c.ring.position.set(c.x, c.y + 0.02, c.z);
      c.prompt.position.set(c.x, c.y + c.promptY, c.z);
      if (stunned && Math.random() < 0.3) w.fx.emit('stars', c.x, c.y + (c.big ? 1.2 : 0.55), c.z, 1, { ball: true, colors: [0xffe066], speed: 0.8, up: 1, size: 0.05, g: 0, life: 0.4 });
      if (c.big && c.bitBy.size === 1) c.mesh.scale.setScalar(2.1 + Math.sin(w.t * 18) * 0.06);
    }
    bite(p, c) {
      if (!c || c.caught || c.gone) return;
      if (Math.hypot(c.x - p.x, c.z - p.z) > 1.6) return;
      if (c.big && c.bitBy.has(p.who)) return;
      this.addBite(c, p.who, this.clock, true);
    }
    addBite(c, who, t, mine) {
      const key = c.id + ':' + who;
      if (this.ev.bt.has(key)) return;
      this.ev.bt.set(key, t);
      if (mine && this.online) this.mine.bt.push([c.id, who, +t.toFixed(2)]);
      c.bitBy.add(who);
      const w = this.w;
      w.fx.emit('stars', c.x, c.y + 0.5, c.z, 8, { ball: true, colors: [0xffe066, 0xffffff], speed: 3, up: 3, size: 0.08, g: 6 });
      if (c.big && c.bitBy.size < 2) {
        w.fx.text('NHAC! Agora a dupla!', c.x, c.y + 1.8, c.z, '#ffb36b', true);
        PG.audio.play('yelp');
        return;
      }
      this.catchIt(c, who);
    }
    catchIt(c, who) {
      if (c.caught) return;
      const wasGone = c.gone;
      c.caught = true; c.gone = false; c.fade = 0;
      c.mesh.visible = true;
      const w = this.w;
      if (who === 0 || who === 1) this.stats[who].bit++;
      PG.audio.play('treasure');
      w.fx.text((wasGone ? 'Pegou no último segundo! +' : 'Pegou! +') + c.val, c.x, c.y + 1.6, c.z, '#ffd04d', true);
      w.fx.emit('confetti', c.x, c.y + 0.6, c.z, c.big ? 40 : 18, { colors: [0xffc83d, 0xe63946, 0x22b8c8, 0xffffff], speed: 3.5, up: 5, size: 0.08, g: 6, life: 1.1 });
      if (this.onEvent) this.onEvent('caught', c);
    }
    onBark(p, hit) {
      if (this.mode !== 'treasure') return;
      for (const c of this.critters) {
        if (c.caught || c.gone || !c.catchable) continue;
        if (!hit(c.x, c.y + 0.25, c.z)) continue;
        this.addStun(c, this.clock, true);
      }
    }
    addStun(c, t, mine) {
      if (c.stuns.some((s) => Math.abs(s - t) < STUN)) return;
      c.stuns.push(t);
      c.stuns.sort((a, b) => a - b);
      this.ev.sn.set(c.id + '@' + t.toFixed(2), t);
      if (mine && this.online) this.mine.sn.push([c.id, +t.toFixed(2)]);
      if (mine) this.w.fx.text('TONTO!', c.x, c.y + 1.1, c.z, '#ffe066');
    }
    computeTeam() {
      let s = 0;
      for (const m of this.mounds) if (m.state === 2 && m.out.kind !== 'critter') s += m.out.val;
      for (const c of this.critters) if (c.caught) s += c.val;
      return s;
    }
    counts() {
      let tr = 0, caught = 0, esc = 0, dug = 0;
      for (const m of this.mounds) if (m.state === 2) { dug++; if (m.out.kind === 'treasure' || m.out.kind === 'big') tr++; }
      for (const c of this.critters) { if (c.caught) caught++; else if (c.gone) esc++; }
      return { tr, caught, esc, dug };
    }
    updateTreasure(dt) {
      const w = this.w;
      for (const m of this.mounds) {
        if (m.state === 0 && this.running && this.clock >= m.t) this.appear(m, m.t === 0);
        if (m.pop > 0) {
          m.pop -= dt;
          const k = 1 - Math.max(0, m.pop) / 0.35;
          const q = k - 1;
          m.mesh.scale.setScalar(Math.max(0.01, 1 + 2.70158 * q * q * q + 1.70158 * q * q));
        }
        if (m.state === 1) {
          m.sp -= dt;
          if (m.sp <= 0) { m.sp = m.big ? 0.25 : 0.5; w.fx.emit('spark', m.x + (Math.random() - 0.5) * (m.big ? 1 : 0.4), m.y + 0.3, m.z + (Math.random() - 0.5) * (m.big ? 1 : 0.4), 1, { ball: true, colors: [0xffd04d, 0xffffff], speed: 0.3, up: 1, size: 0.05, g: 0, life: 0.6 }); }
          if (m.big) {
            const n = this.diggersOf(m);
            if (n >= 2) m.progress = Math.min(BIG_NEED, m.progress + dt);
            else if (n === 1) { this.hintT -= dt; if (this.hintT <= 0) { this.hintT = 2.2; w.fx.text('Chame a dupla pra cavar junto!', m.x, m.y + 1.9, m.z, '#ffe14d'); } }
            if (m.bar) {
              const show = m.progress > 0 || n > 0;
              m.bar.bg.visible = m.bar.fg.visible = show;
              m.bar.fg.scale.x = Math.max(0.001, m.progress / BIG_NEED);
              m.bar.fg.position.x = m.x - 0.56 * (1 - m.progress / BIG_NEED);
            }
            if (m.progress >= BIG_NEED) this.dug(m, -1, true, this.clock);
          }
        }
      }
      for (const c of this.critters) this.updateCritter(c, dt);
      this.team = this.computeTeam();
    }

    update(dt) {
      if (this.running) this.clock += dt;
      if (this.mode === 'agility') {
        for (const p of this.w.players) this.track(p);
        for (const s of this.seesaws) this.updateSeesaw(s, dt);
        for (const lk of this.locks) this.updateLock(lk, dt);
        for (const g of this.gates) this.updateGate(g, dt);
        this.updateBars(dt);
      } else if (this.mode === 'treasure') this.updateTreasure(dt);
    }

    /* ---------- online: o que vai pra dupla e o que chega dela ---------- */
    payload() {
      if (this.mode === 'agility') return { f: this.faults[this.myWho] || 0, c: this.cleans[this.myWho] || 0, lk: this.mine.lk.slice(0, 20) };
      return { dg: this.mine.dg.slice(-40), bt: this.mine.bt.slice(-40), sn: this.mine.sn.slice(-40) };
    }
    mergeRemote(co) {
      if (!co || typeof co !== 'object') return;
      const other = this.myWho ? 0 : 1;
      if (this.mode === 'agility') {
        this.remoteFaults = Math.min(99, num(co.f));
        this.remoteCleans = Math.min(99, num(co.c));
        if (Array.isArray(co.lk)) co.lk.forEach((id) => { const lk = this.locks[id | 0]; if (lk && !lk.done) this.unlock(lk, false); });
        return;
      }
      if (Array.isArray(co.dg)) co.dg.forEach((e) => {
        if (!Array.isArray(e)) return;
        const m = this.moundById(e[0] | 0);
        if (m) this.dug(m, m.big ? -1 : other, false, Math.max(0, num(e[1])));
      });
      if (Array.isArray(co.sn)) co.sn.forEach((e) => {
        if (!Array.isArray(e)) return;
        const c = this.critterById(e[0] | 0);
        if (c) this.addStun(c, num(e[1]), false);
      });
      if (Array.isArray(co.bt)) co.bt.forEach((e) => {
        if (!Array.isArray(e)) return;
        const c = this.critterById(e[0] | 0);
        if (!c || c.caught) return;
        const t = num(e[2]);
        if (t > c.t0 + c.dur + c.stuns.length * STUN + 0.6) return;
        this.addBite(c, (e[1] | 0) === 1 ? 1 : 0, t, false);
      });
    }
  }
  PG.CoopWorld = CoopWorld;
})();
