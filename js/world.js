/* Pingo: Fúria de Bolso — mundo: cenário, física, objetos, inimigos e efeitos */
(function () {
  'use strict';
  const PG = window.PG;
  const T = THREE;
  const WALL = 60, VOID = -999;
  PG.WALL = WALL; PG.VOID = VOID;
  const BOXT = ['b', 'x', 'k', 'l', 't', 'i'];
  const ZERO = new T.Matrix4().makeScale(0, 0, 0);
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3(), _col = new T.Color();

  /* ---------------- efeitos: partículas, anéis e textos ---------------- */
  class FX {
    constructor(world) {
      this.w = world;
      const mk = (geo, mat, n) => {
        const im = new T.InstancedMesh(geo, mat, n);
        im.frustumCulled = false;
        for (let i = 0; i < n; i++) { im.setMatrixAt(i, ZERO); im.setColorAt(i, _col.set(0xffffff)); }
        im.instanceMatrix.setUsage(T.DynamicDrawUsage);
        world.scene.add(im);
        return im;
      };
      this.cap = 200;
      this.cube = mk(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ color: 0xffffff }), this.cap);
      this.ball = mk(new T.IcosahedronGeometry(1, 0), new T.MeshLambertMaterial({ color: 0xffffff }), this.cap);
      this.ps = [[], []];
      this.free = [[], []];
      for (let k = 0; k < 2; k++) for (let i = this.cap - 1; i >= 0; i--) this.free[k].push(i);
      this.rings = [];
      for (let i = 0; i < 8; i++) {
        const r = new T.Mesh(new T.RingGeometry(0.82, 1, 32), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
        r.visible = false;
        world.scene.add(r);
        this.rings.push({ m: r, t: 0, life: 0 });
      }
      this.texts = [];
    }
    emit(kind, x, y, z, n, o) {
      o = o || {};
      const sph = o.ball ? 1 : 0;
      for (let i = 0; i < n; i++) {
        const idx = this.free[sph].pop();
        if (idx === undefined) return;
        const sp = o.speed || 3;
        const a = Math.random() * Math.PI * 2;
        const up = o.up != null ? o.up : 4;
        const p = {
          idx, x: x + (Math.random() - 0.5) * (o.spread || 0.3), y: y + (Math.random() - 0.5) * (o.spreadY || 0.2), z: z + (Math.random() - 0.5) * (o.spread || 0.3),
          vx: Math.cos(a) * sp * Math.random(), vy: up * (0.5 + Math.random() * 0.7), vz: Math.sin(a) * sp * Math.random(),
          g: o.g != null ? o.g : 14, life: (o.life || 0.7) * (0.7 + Math.random() * 0.5), max: 0, size: (o.size || 0.12) * (0.6 + Math.random() * 0.7),
          rx: Math.random() * 6, ry: Math.random() * 6, spin: (Math.random() - 0.5) * 12, grow: o.grow || 0,
        };
        p.max = p.life;
        const cols = o.colors || [0xffffff];
        (sph ? this.ball : this.cube).setColorAt(idx, _col.set(cols[(Math.random() * cols.length) | 0]));
        this.ps[sph].push(p);
      }
      (sph ? this.ball : this.cube).instanceColor.needsUpdate = true;
    }
    ring(x, y, z, o) {
      const r = this.rings.find((q) => q.life <= 0);
      if (!r) return;
      r.life = r.max = o.life || 0.3;
      r.x = x; r.y = y; r.z = z;
      r.vx = o.vx || 0; r.vz = o.vz || 0;
      r.s0 = o.s0 || 0.2; r.s1 = o.s1 || 1.6;
      r.m.material.color.set(o.color || 0xffffff);
      r.m.rotation.set(o.flat ? -Math.PI / 2 : 0, o.flat ? 0 : (o.ry || 0), 0);
      r.m.visible = true;
    }
    text(str, x, y, z, color, big) {
      const tex = PG.textTex(str, color || '#ffffff', '#1b1320', big);
      let s = this.texts.find((q) => q.life <= 0);
      if (!s) {
        if (this.texts.length >= 14) return;
        s = { sp: new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false })), life: 0 };
        s.sp.renderOrder = 20;
        this.w.scene.add(s.sp);
        this.texts.push(s);
      }
      s.sp.material.map = tex;
      s.sp.material.needsUpdate = true;
      const h = big ? 0.7 : 0.42;
      s.sp.scale.set(h * tex.userData.aspect, h, 1);
      s.sp.position.set(x, y, z);
      s.sp.visible = true;
      s.life = s.max = big ? 1.4 : 0.9;
    }
    update(dt) {
      for (let k = 0; k < 2; k++) {
        const arr = this.ps[k], im = k ? this.ball : this.cube;
        let dirty = arr.length > 0;
        for (let i = arr.length - 1; i >= 0; i--) {
          const p = arr[i];
          p.life -= dt;
          if (p.life <= 0) {
            im.setMatrixAt(p.idx, ZERO);
            this.free[k].push(p.idx);
            arr[i] = arr[arr.length - 1]; arr.pop();
            continue;
          }
          p.vy -= p.g * dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          p.rx += p.spin * dt; p.ry += p.spin * dt * 0.7;
          const f = p.life / p.max;
          const s = p.size * (p.grow ? (1 + (1 - f) * p.grow) : Math.sqrt(f));
          _e.set(p.rx, p.ry, 0); _q.setFromEuler(_e); _v.set(p.x, p.y, p.z); _s.set(s, s, s);
          _m.compose(_v, _q, _s);
          im.setMatrixAt(p.idx, _m);
        }
        if (dirty) im.instanceMatrix.needsUpdate = true;
      }
      for (const r of this.rings) {
        if (r.life <= 0) continue;
        r.life -= dt;
        const f = 1 - Math.max(0, r.life) / r.max;
        const s = r.s0 + (r.s1 - r.s0) * f;
        r.x += r.vx * dt; r.z += r.vz * dt;
        r.m.position.set(r.x, r.y, r.z);
        r.m.scale.set(s, s, s);
        r.m.material.opacity = 0.75 * (1 - f);
        if (r.life <= 0) r.m.visible = false;
      }
      for (const t of this.texts) {
        if (t.life <= 0) continue;
        t.life -= dt;
        t.sp.position.y += dt * 1.1;
        t.sp.material.opacity = Math.min(1, t.life / t.max * 2.5);
        if (t.life <= 0) t.sp.visible = false;
      }
    }
  }

  /* ---------------- o mundo ---------------- */
  class World {
    constructor(def, opts) {
      this.def = def;
      this.opts = opts || {};
      this.mode = this.opts.mode || 'adventure';
      this.clockOn = this.mode === 'adventure';
      this.theme = PG.THEMES[def.theme];
      const L = PG.buildLevelData(def);
      this.L = L;
      this.W = L.W; this.N = L.N; this.H = L.H; this.K = L.K;
      this.H0 = Float32Array.from(L.H);
      this.half = this.W / 2;
      this.scene = new T.Scene();
      this.t = 0;
      this.players = []; this.ghosts = [];
      this.boxes = []; this.boxRows = new Map();
      this.bones = []; this.enemies = []; this.platforms = []; this.crumbles = []; this.tramps = [];
      this.hydrants = []; this.sprinklers = []; this.spawners = []; this.yarns = []; this.crushers = [];
      this.pickups = []; this.tips = L.tips.slice();
      this.digs = []; this.chests = [];
      this.solids = []; this.ramps = []; this.bowls = [];
      this.cullList = [];
      this.coop = null;
      this.coopMode = !!(PG.COOP_MODES && PG.COOP_MODES[this.mode]);
      this.versus = this.mode === 'race' || this.mode === 'hunt';
      this.start = { x: 0, y: 0, z: -1 };
      this.start2 = null;
      this.goal = null;
      this.totalBoxes = 0; this.brokenBoxes = 0;
      this.chaser = null; this.boss = null;
      this._ct = new Float32Array(96); this._cb = new Float32Array(96); this._co = new Array(96); this._n = 0;
      this.voidY = this.theme.voidY;
      this.killY = (this.theme.voidKind === 'street' || this.theme.voidKind === 'pit') ? -6 : this.voidY + 0.25;
      this.liquid = this.theme.voidKind !== 'street' && this.theme.voidKind !== 'pit';
      this.setupScene();
      this.buildGround();
      this.buildDecor();
      if (this.coopMode && PG.CoopWorld) this.coop = new PG.CoopWorld(this, this.opts);
      this.spawnEntities();
      this.fx = new FX(this);
      if (this.coop) this.coop.init(this.opts.seed || 1);
      if (this.mode === 'race') this.placeBowls();
      if (def.chase && this.mode !== 'hunt') this.makeChaser();
      if (def.boss && PG.makeBoss && this.mode === 'adventure') this.boss = PG.makeBoss(def.boss, this);
      if (this.mode === 'hunt') this.setupHunt(this.opts.seed || 1);
    }
    colX(c) { return c - this.half + 0.5; }
    rowZ(r) { return -r; }
    colOf(x) { return Math.floor(x + this.half); }
    rowOf(z) { return Math.floor(-z + 0.5); }
    topAt(c, r) {
      if (c < 0 || c >= this.W || r < 0 || r >= this.N) return WALL;
      const h = this.H[r * this.W + c];
      return h !== h ? VOID : h;
    }
    kindAt(x, z) {
      const c = this.colOf(x), r = this.rowOf(z);
      if (c < 0 || c >= this.W || r < 0 || r >= this.N) return 0;
      return this.K[r * this.W + c];
    }
    groundTop(x, z) { return this.topAt(this.colOf(x), this.rowOf(z)); }

    /* ---------- cena ---------- */
    setupScene() {
      const th = this.theme, s = this.scene;
      s.fog = new T.Fog(th.fog, th.fogNear, th.fogFar);
      s.background = new T.Color(th.fog);
      const hemi = new T.HemisphereLight(th.hemi[0], th.hemi[1], th.hemi[2]);
      s.add(hemi);
      const dir = new T.DirectionalLight(0xffffff, th.dir);
      dir.position.set(-3, 8, 4);
      s.add(dir);
      const sky = new T.SphereGeometry(90, 18, 12);
      const top = new T.Color(th.sky[0]), hor = new T.Color(th.sky[1]);
      const pos = sky.attributes.position, cols = [];
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i) / 90;
        const f = PG.clamp(y * 1.6, 0, 1);
        const c = hor.clone().lerp(top, f);
        cols.push(c.r, c.g, c.b);
      }
      sky.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
      this.sky = new T.Mesh(sky, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }));
      this.sky.renderOrder = -10;
      s.add(this.sky);
      if (th.night) {
        const g = new T.BufferGeometry(), p = [];
        const rnd = PG.mulberry(7);
        for (let i = 0; i < 220; i++) {
          const a = rnd() * Math.PI * 2, e = 0.15 + rnd() * 1.2, r = 80;
          p.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
        }
        g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
        const stars = new T.Points(g, new T.PointsMaterial({ color: 0xffffff, size: 0.5, fog: false }));
        this.sky.add(stars);
        const moon = new T.Mesh(new T.SphereGeometry(5, 16, 12), new T.MeshBasicMaterial({ color: 0xfff4d6, fog: false }));
        moon.position.set(-30, 34, -60);
        this.sky.add(moon);
      } else if (th.voidKind === 'water') {
        const sun = new T.Mesh(new T.SphereGeometry(5, 16, 12), new T.MeshBasicMaterial({ color: 0xfff3b0, fog: false }));
        sun.position.set(35, 40, -60);
        this.sky.add(sun);
      }
      const vk = th.voidKind;
      const w = 120, d = this.N + 90;
      const vcol = { lava: 0xff6a1f, foam: 0xe9fbff, water: 0x39a3ee, street: 0x2a2c38, pit: 0x1c1e25 }[vk];
      const mat = vk === 'lava' ? new T.MeshBasicMaterial({ color: vcol }) : new T.MeshLambertMaterial({ color: vcol, transparent: vk === 'water', opacity: vk === 'water' ? 0.88 : 1 });
      this.voidMat = mat;
      const plane = new T.Mesh(new T.PlaneGeometry(w, d), mat);
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(0, this.voidY, -this.N / 2 + 10);
      s.add(plane);
      if (vk === 'water' || vk === 'foam') {
        const under = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({ color: vk === 'water' ? 0x1d5f9c : 0xa8dff2 }));
        under.rotation.x = -Math.PI / 2;
        under.position.set(0, this.voidY - 2.5, -this.N / 2 + 10);
        s.add(under);
      }
    }

    buildGround() {
      const th = this.theme, m = new PG.Merge();
      const bottom = Math.min(this.voidY, -1.5) - 0.6;
      for (let r = 0; r < this.N; r++) {
        for (let c = 0; c < this.W; c++) {
          const h = this.H[r * this.W + c];
          if (h !== h) continue;
          const k = this.K[r * this.W + c];
          const x = this.colX(c), z = -r;
          if (k === 4) { this.crumbles.push({ c, r, x, z, h, state: 0, t: 0 }); continue; }
          const odd = (c + r) & 1;
          let cap = h > 0 ? th.raised[odd] : th.cap[odd];
          const side = h > 0 ? th.rside : th.side;
          if (k >= 1 && k <= 3) cap = odd ? 0x3b3f4a : 0x343842;
          m.box(cap, x, h - 0.07, z, 1, 0.14, 1);
          const bh = h - 0.14 - bottom;
          m.box(side, x, bottom + bh / 2, z, 1, bh, 1);
          if (k >= 1 && k <= 3) {
            const ry = k === 1 ? 0 : k === 2 ? -Math.PI / 2 : Math.PI / 2;
            m.at(x, h + 0.012, z, ry, 1);
            for (const oz of [-0.22, 0.18]) {
              m.box(0xffc83d, -0.09, 0, oz, 0.26, 0.012, 0.07, 0, -0.75, 0);
              m.box(0xffc83d, 0.09, 0, oz, 0.26, 0.012, 0.07, 0, 0.75, 0);
            }
            m.reset();
          }
        }
      }
      this.groundMesh = m.mesh();
      this.scene.add(this.groundMesh);
      this.crumbles.forEach((cr) => {
        cr.mesh = PG.makeCrumble(0xcbb79c, th.side);
        cr.mesh.position.set(cr.x, cr.h, cr.z);
        this.scene.add(cr.mesh);
      });
    }

    buildDecor() {
      const th = this.theme, m = new PG.Merge();
      const rnd = PG.mulberry(this.def.id.length * 977 + this.N);
      const half = this.half, N = this.N;
      // bordas da trilha
      for (let r = 0; r < N; r++) {
        for (const sd of [-1, 1]) {
          const c = sd < 0 ? 0 : this.W - 1;
          const h = this.H[r * this.W + c];
          if (h !== h) continue;
          const x = sd * (half + 0.07), z = -r;
          if (th.edge === 'books') {
            const cols = [0xe63946, 0x2a9d8f, 0xffc83d, 0x457b9d, 0xf4a261];
            m.box(cols[(r * 3 + (sd > 0 ? 1 : 0)) % 5], x, h + 0.12, z + 0.2, 0.14, 0.24, 0.5);
            m.box(cols[(r * 3 + 2) % 5], x, h + 0.09, z - 0.25, 0.14, 0.18, 0.4);
          } else if (th.edge === 'tiles') {
            m.box(0xffffff, x, h + 0.07, z, 0.14, 0.14, 1);
            m.box(0x7fd3ee, x, h + 0.15, z, 0.15, 0.03, 1);
          } else if (th.edge === 'picket') {
            PG.DECOR.picket(m, x, h, z, 1, 'z');
          } else if (th.edge === 'ledge') {
            m.box(0x6d7083, x, h + 0.16, z, 0.16, 0.32, 1);
            m.box(0x9a9db0, x, h + 0.33, z, 0.2, 0.04, 1);
          } else if (th.edge === 'rail') {
            if (r % 2 === 0) m.box(0x2b2d33, x, h + 0.3, z, 0.06, 0.6, 0.06);
            m.box(r % 2 ? 0xffc83d : 0x1f1f24, x, h + 0.55, z, 0.07, 0.07, 1);
          } else if (th.edge === 'rope') {
            if (r % 2 === 0) { m.box(0xffffff, x, h + 0.3, z, 0.08, 0.6, 0.08); m.sph(0xe63946, x, h + 0.62, z, 0.06); }
            m.box(r % 2 ? 0xe63946 : 0xffffff, x, h + 0.5, z, 0.035, 0.035, 1);
            m.cone([0xffc83d, 0x22b8c8, 0xe63946, 0x7cc84c][r % 4], x, h + 0.4, z + 0.25, 0.09, 0.16, Math.PI, 0, 0, 'cone4');
          }
        }
      }
      // decoração gigante dos lados
      const D = PG.DECOR, vy = this.voidY;
      const decorRows = [];
      for (let r = -10; r < N + 14; r += 3 + Math.floor(rnd() * 3)) decorRows.push(r);
      const sideX = (sd, extra) => sd * (half + 2.4 + extra);
      if (th.decor === 'agility') {
        this.agilityDecor(m, rnd);
      } else if (th.voidKind === 'lava') {
        decorRows.forEach((r, i) => {
          const sd = i % 2 ? 1 : -1, z = -r, pick = Math.floor(rnd() * 4);
          if (pick === 0) D.sofa(m, sideX(sd, 2.2), vy, z, sd > 0 ? -Math.PI / 2 : Math.PI / 2, 1.1, [0x2a9d8f, 0xe76f51, 0x6a4c93][i % 3]);
          else if (pick === 1) D.lamp(m, sideX(sd, 0.6), vy, z, 1.2);
          else if (pick === 2) D.plant(m, sideX(sd, 0.8), vy, z, 1.1);
          else D.shelf(m, sideX(sd, 1.6), vy, z, sd > 0 ? -Math.PI / 2 : Math.PI / 2, 1.2);
        });
        for (let z = 10; z > -N - 20; z -= 6) {
          for (const sd of [-1, 1]) {
            m.box(0xf2d6a2, sd * 15, 4, z, 0.5, 14, 6);
            if (Math.floor(-z / 6) % 2 === 0) PG.DECOR.wallFrame(m, sd * 14.7, 5, z, sd > 0 ? -Math.PI / 2 : Math.PI / 2, 2.2, 1.6, [0x8ecae6, 0xffb703, 0xfb8500][Math.abs(z) % 3]);
            else { m.box(0xffffff, sd * 14.7, 5.5, z, 0.1, 3.2, 2.6); m.box(0xbfe6ff, sd * 14.6, 5.5, z, 0.1, 2.8, 2.2); }
          }
        }
      } else if (th.voidKind === 'foam') {
        decorRows.forEach((r, i) => {
          const sd = i % 2 ? 1 : -1, z = -r, pick = Math.floor(rnd() * 3);
          if (pick === 0) D.tub(m, sideX(sd, 3), vy - 0.5, z, Math.PI / 2, 0.9);
          else if (pick === 1) D.sink(m, sideX(sd, 1.6), vy, z, sd > 0 ? -Math.PI / 2 : Math.PI / 2, 1.1);
          else D.duck(m, sideX(sd, 0.2 + rnd() * 2), vy - 0.15, z, 1.4);
        });
        for (let i = 0; i < 70; i++) m.sph(0xffffff, (rnd() - 0.5) * 30, vy + 0.05, 8 - rnd() * (N + 20), 0.25 + rnd() * 0.5, 0.2, 0.25 + rnd() * 0.5, 0, 0, 0, true);
        for (let z = 10; z > -N - 20; z -= 2) for (const sd of [-1, 1]) for (let y = 0; y < 6; y++) {
          m.box(((Math.abs(z / 2) + y) & 1) ? 0xf7fbff : 0xbfe9f7, sd * 14, vy + 1 + y * 2, z, 0.3, 2, 2);
        }
      } else if (th.voidKind === 'water') {
        for (const sd of [-1, 1]) m.box(0x79c94a, sd * (half + 22), vy - 0.2, -N / 2, 30, 0.6, N + 80);
        for (const sd of [-1, 1]) m.box(0x6a4a2e, sd * (half + 7.05), vy - 0.4, -N / 2, 0.1, 0.8, N + 80);
        decorRows.forEach((r, i) => {
          const z = -r;
          for (const sd of [-1, 1]) {
            const x = sd * (half + 9 + rnd() * 6), pick = Math.floor(rnd() * 4);
            if (pick === 0) D.tree(m, x, vy + 0.1, z, 1.1 + rnd() * 0.5);
            else if (pick === 1) D.pine(m, x, vy + 0.1, z, 1 + rnd() * 0.5);
            else if (pick === 2) D.bush(m, x - sd * 1.5, vy + 0.1, z, 1.2);
            else D.flowers(m, x - sd * 1.2, vy + 0.1, z);
          }
          if (i % 3 === 0) { const sd = i % 2 ? 1 : -1; m.box(0xffffff, sd * (half + 7.4), vy + 0.25, z, 0.1, 0.5, 2.5); }
          if (i % 2 === 0) {
            const cx = (rnd() - 0.5) * 40, cy = 12 + rnd() * 6, cz = z - 10;
            for (let k = 0; k < 4; k++) m.sph(0xffffff, cx + k * 1.3, cy + (k % 2) * 0.5, cz, 1.4, 0.9, 1.1, 0, 0, 0, true);
          }
        });
      } else if (th.voidKind === 'street') {
        for (let z = 10; z > -N - 30; z -= 3) m.box(0xffd23f, 0, vy + 0.02, z, 0.25, 0.02, 1.4);
        for (const sd of [-1, 1]) m.box(0x3a3d4a, sd * 6, vy + 0.1, -N / 2, 2, 0.2, N + 90);
        decorRows.forEach((r, i) => {
          const z = -r;
          for (const sd of [-1, 1]) {
            const x = sd * (half + 4.5 + rnd() * 4), hh = 6 + rnd() * 10, w = 3 + rnd() * 3;
            D.building(m, x, vy, z, w, hh, 3 + rnd() * 2, [0x3a3156, 0x2f3a5a, 0x4a3560][i % 3], [0xffe8a3, 0x9fe6ff, 0xffb3d9][(i + (sd > 0 ? 1 : 0)) % 3]);
            const topY = vy + hh;
            if (rnd() < 0.3) D.water(m, x, topY, z, 0.9);
            else if (rnd() < 0.4) D.antenna(m, x, topY, z);
            if (rnd() < 0.35) D.neon(m, x - sd * (w / 2 + 0.1), vy + hh * 0.6, z, [0xff4fd8, 0x4fffe1, 0xffe14f][i % 3]);
          }
        });
        for (let z = 6; z > -N - 10; z -= 9) for (const sd of [-1, 1]) D.lampPost(m, sd * 5.2, vy + 0.2, z, 1.4);
      } else {
        decorRows.forEach((r, i) => {
          const z = -r;
          for (const sd of [-1, 1]) {
            const x = sd * (half + 3 + rnd() * 3), pick = Math.floor(rnd() * 4);
            if (pick === 0) D.barrel(m, x, vy + 4, z, 1.2, [0x2a9d8f, 0xe63946, 0x457b9d][i % 3]);
            else if (pick === 1) D.sack(m, x, vy + 4, z, 1.5);
            else if (pick === 2) { m.box(0x6c7480, x, vy + 2, z, 3, 4 + rnd() * 6, 3); m.box(0xffc83d, x - sd * 1.52, vy + 3, z, 0.05, 0.4, 3); }
            else D.pipe(m, x, vy + 5 + rnd() * 3, z, 3);
          }
        });
        for (const sd of [-1, 1]) {
          m.box(0x2e323b, sd * 13, 2, -N / 2, 0.6, 20, N + 80);
          for (let z = 6; z > -N - 20; z -= 5) m.box(0xffe8a3, sd * 12.65, 5, z, 0.1, 1.6, 2.4);
          m.box(0x4a5060, sd * (half + 1.5), vy + 4, -N / 2, 0.3, 0.3, N + 80);
          for (let z = 6; z > -N - 20; z -= 4) m.box(0x4a5060, sd * (half + 1.5), vy + 2, z, 0.3, 4, 0.3);
        }
        m.box(0x1c1e25, 0, vy + 4, -N / 2, 2 * half + 1.5, 0.1, N + 80);
      }
      if (!m.empty) {
        this.decorMesh = m.mesh();
        this.scene.add(this.decorMesh);
      }
    }

    /* cenário do parque de agility: gramado, arquibancadas com torcida, placas e bandeiras */
    agilityDecor(m, rnd) {
      const th = this.theme, half = this.half, N = this.N, vy = this.voidY, D = PG.DECOR;
      const lawn = vy + 0.1;
      for (const sd of [-1, 1]) m.box(th.cap[1], sd * (half + 18.5), vy - 0.2, -N / 2, 37, 0.6, N + 90);
      const crowd = [0xe63946, 0xffc83d, 0x22b8c8, 0x7cc84c, 0xf4a261, 0x9b5de5, 0xffffff, 0x2a6fdb];
      const skin = [0xf1c27d, 0xc68642, 0x8d5524, 0xffdbac, 0xe0ac69];
      for (let z = 6; z > -N - 14; z -= 15) {
        for (const sd of [-1, 1]) {
          const x0 = sd * (half + 6.5);
          for (let s = 0; s < 3; s++) {
            const x = x0 + sd * s * 1.3, top = lawn + 0.55 * (s + 1);
            m.box(0x8a96a8, x, (lawn + top) / 2, z - 6, 1.3, top - lawn, 11.5);
            m.box(0x2a6fdb, x - sd * 0.62, top - 0.06, z - 6, 0.08, 0.12, 11.5);
            for (let k = 0; k < 10; k++) {
              if (rnd() < 0.32) continue;
              const pz = z - 0.8 - k * 1.05 + (rnd() - 0.5) * 0.3;
              const c = crowd[Math.floor(rnd() * crowd.length)];
              m.box(c, x, top + 0.28, pz, 0.36, 0.5, 0.32);
              m.box(skin[Math.floor(rnd() * skin.length)], x, top + 0.68, pz, 0.26, 0.26, 0.26);
              if (rnd() < 0.25) m.box(c, x - sd * 0.12, top + 0.92, pz, 0.08, 0.36, 0.08, 0, 0, sd * 0.4);
            }
          }
          m.box(0xffffff, x0 + sd * 1.3, lawn + 3.7, z - 6, 4.4, 0.12, 12, 0, 0, -sd * 0.12);
          for (const zz of [z - 0.4, z - 11.6]) m.box(0xd9dde6, x0 + sd * 3.1, lawn + 1.85, zz, 0.12, 3.7, 0.12);
          m.box(0xffffff, sd * (half + 4.6), lawn + 2.6, z - 13.5, 0.1, 5.2, 0.1);
          m.box(crowd[(Math.abs(z) / 15 + (sd > 0 ? 3 : 0)) % 8 | 0], sd * (half + 4.6) - sd * 0.55, lawn + 4.8, z - 13.5, 1.0, 0.6, 0.04);
        }
      }
      const words = ['AGILITY', 'VAI, DUPLA!', 'AU AU!', 'COPA PINGO', 'JUNTOS!'];
      let wi = 0;
      for (let z = 2, i = 0; z > -N - 8; z -= 8, i++) {
        for (const sd of [-1, 1]) {
          const bx = sd * (half + 1.9);
          m.box([0x2a6fdb, 0xe63946, 0xffc83d, 0x22b8c8][(i + (sd > 0 ? 1 : 0)) % 4], bx, lawn + 0.42, z, 0.12, 0.84, 3.6);
          if ((i + (sd > 0 ? 1 : 0)) % 3 === 0) {
            const tex = PG.textTex(words[wi++ % words.length], '#ffffff');
            const pl = new T.Mesh(new T.PlaneGeometry(0.62 * tex.userData.aspect, 0.62), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
            pl.position.set(bx - sd * 0.08, lawn + 0.44, z);
            pl.rotation.y = sd > 0 ? -Math.PI / 2 : Math.PI / 2;
            this.scene.add(pl);
            this.cullList.push({ o: pl, z0: z + 1, z1: z - 1 });
          }
        }
      }
      for (let z = 0; z > -N - 24; z -= 8) for (const sd of [-1, 1]) D.tree(m, sd * (half + 18 + rnd() * 9), lawn, z - rnd() * 4, 1.2 + rnd() * 0.6);
      if (th.night) {
        const lm = new PG.Merge();
        for (let z = -4; z > -N - 10; z -= 26) {
          for (const sd of [-1, 1]) {
            const x = sd * (half + 15);
            m.box(0x6d7083, x, lawn + 5, z, 0.3, 10, 0.3);
            m.box(0x3a3d4a, x - sd * 0.4, lawn + 10, z, 0.4, 1.4, 2.6);
            for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) lm.box(0xfffbe0, x - sd * 0.62, lawn + 9.6 + b * 0.7, z - 0.8 + a * 0.8, 0.05, 0.5, 0.6);
          }
        }
        const lmesh = lm.mesh(PG.MAT.vcGlow);
        this.scene.add(lmesh);
      }
    }

    spawnEntities() {
      const th = this.theme;
      const boxSpecs = [];
      const boneSpecs = [];
      for (const e of this.L.ents) {
        const x = this.colX(e.c), z = -e.r;
        let top = this.topAt(e.c, e.r);
        if (top <= VOID || top >= WALL) top = 0;
        switch (e.ch) {
          case 's': this.start = { x, y: top, z }; break;
          case '2': this.start2 = { x, y: top, z }; break;
          case 'e': this.makeGoal(x, top, z); break;
          case 'o': boneSpecs.push([x, top + 0.45, z]); break;
          case 'O': boneSpecs.push([x, top + 1.45, z]); break;
          case 'Q': boneSpecs.push([x, top + 3.4, z]); break;
          case 'b': case 'x': case 'k': case 'l': case 't': case 'i': boxSpecs.push([e.ch, x, top, z]); break;
          case 'd': boxSpecs.push(['b', x, top, z]); boxSpecs.push(['b', x, top + 0.8, z]); break;
          case 'j': this.makeTramp(x, top, z); break;
          case 'h': this.makeHydrant(x, top, z); break;
          case 'T': this.makeDig(x, top, z); break;
          case 'P': this.makePlatform(x, top, z, 'x'); break;
          case 'Z': this.makePlatform(x, top, z, 'z'); break;
          case 'C': this.makeCrusher(x, top, z); break;
          case 'q': this.makeSprinkler(x, top, z); break;
          case 'y': this.makeSpawner(x, top, z); break;
          default:
            if (this.coop && this.coop.spawn(e.ch, x, top, z, e)) break;
            this.makeEnemy(e.ch, x, top, z);
        }
      }
      // caixas (instanciadas por tipo)
      this.boxMeshes = {};
      BOXT.forEach((tp) => {
        const list = boxSpecs.filter((b) => b[0] === tp);
        if (!list.length) return;
        const im = new T.InstancedMesh(new T.BoxGeometry(0.8, 0.8, 0.8), new T.MeshLambertMaterial({ map: PG.boxTex(tp) }), list.length);
        im.frustumCulled = false;
        this.boxMeshes[tp] = im;
        list.forEach((b, i) => {
          const box = { type: tp, x: b[1], y: b[2], z: b[3], alive: true, idx: i, im, fizz: 0, bob: 0 };
          this.boxes.push(box);
          const r = this.rowOf(box.z);
          if (!this.boxRows.has(r)) this.boxRows.set(r, []);
          this.boxRows.get(r).push(box);
          if (tp !== 'i') this.totalBoxes++;
          this.setBoxMatrix(box);
        });
        this.scene.add(im);
      });
      // ossos
      const cap = boneSpecs.length + (this.mode === 'hunt' ? 140 : 0);
      this.boneIM = new T.InstancedMesh(PG.boneGeo, PG.MAT.vc, Math.max(1, cap));
      this.boneIM.frustumCulled = false;
      for (let i = 0; i < Math.max(1, cap); i++) this.boneIM.setMatrixAt(i, ZERO);
      boneSpecs.forEach((b, i) => this.bones.push({ id: i, x: b[0], y: b[1], z: b[2], alive: true, idx: i, gold: false, ph: i * 0.7 }));
      this.boneFree = [];
      for (let i = cap - 1; i >= boneSpecs.length; i--) this.boneFree.push(i);
      this.scene.add(this.boneIM);
      this.goldIM = new T.InstancedMesh(PG.goldBoneGeo, PG.MAT.vc, 24);
      this.goldIM.frustumCulled = false;
      for (let i = 0; i < 24; i++) this.goldIM.setMatrixAt(i, ZERO);
      this.goldFree = [];
      for (let i = 23; i >= 0; i--) this.goldFree.push(i);
      this.scene.add(this.goldIM);
      this.flyIM = new T.InstancedMesh(PG.boneGeo, PG.MAT.vc, 40);
      this.flyIM.frustumCulled = false;
      for (let i = 0; i < 40; i++) this.flyIM.setMatrixAt(i, ZERO);
      this.flyFree = [];
      for (let i = 39; i >= 0; i--) this.flyFree.push(i);
      this.scene.add(this.flyIM);
      void th;
    }
    setBoxMatrix(b) {
      if (!b.alive) { b.im.setMatrixAt(b.idx, ZERO); b.im.instanceMatrix.needsUpdate = true; return; }
      let s = 1;
      if (b.fizz > 0) s = 1 + Math.sin(this.t * 30) * 0.08 + (1.6 - b.fizz) * 0.08;
      if (b.bob > 0) s *= 1 + b.bob * 0.25;
      _e.set(0, 0, 0); _q.setFromEuler(_e); _v.set(b.x, b.y + 0.4, b.z); _s.set(s, s, s);
      _m.compose(_v, _q, _s);
      b.im.setMatrixAt(b.idx, _m);
      b.im.instanceMatrix.needsUpdate = true;
    }

    makeGoal(x, y, z) {
      if (this.mode === 'agility') {
        const a = PG.makeFinishArch();
        a.position.set(0, y, z - 0.2);
        this.scene.add(a);
        this.goal = { x: 0, y, z, mesh: a, wide: true };
        return;
      }
      const g = PG.makeGoal();
      g.position.set(x, y, z - 0.6);
      g.rotation.y = Math.PI;
      this.scene.add(g);
      this.goal = { x, y, z, mesh: g };
    }
    /* potes de ração turbo da corrida: um a cada ~14 fileiras, alternando os lados */
    placeBowls() {
      const used = new Set(this.L.ents.map((e) => e.r * 100 + e.c));
      let side = 0;
      for (let r = 12; r < this.N - 10; r += 14) {
        const order = side++ % 2 ? [5, 4, 1, 2, 3] : [1, 2, 5, 4, 3];
        for (const c of order) {
          const h = this.topAt(c, r), k = this.K[r * this.W + c];
          if (h <= VOID || h >= WALL || k || used.has(r * 100 + c) || this.topAt(c, r - 1) !== h || this.topAt(c, r + 1) !== h) continue;
          const x = this.colX(c), z = -r;
          const m = PG.makeBowl();
          m.position.set(x, h, z);
          this.scene.add(m);
          this.bowls.push({ x, y: h, z, mesh: m, full: true, t: 0 });
          break;
        }
      }
    }
    updateBowls(dt) {
      for (const b of this.bowls) {
        const u = b.mesh.userData;
        if (!b.full) {
          b.t -= dt;
          if (b.t <= 0) { b.full = true; u.kib.visible = true; u.glow.visible = true; this.fx.emit('spark', b.x, b.y + 0.3, b.z, 6, { ball: true, colors: [0xffb347, 0xfff3c4], speed: 1.2, up: 2, size: 0.06, g: 2, life: 0.5 }); }
          continue;
        }
        u.glow.material.opacity = 0.18 + Math.sin(this.t * 5 + b.z) * 0.08;
        for (const p of this.players) {
          if (p.dead || p.finished) continue;
          if (Math.abs(p.x - b.x) < 0.62 && Math.abs(p.z - b.z) < 0.62 && p.y < b.y + 0.9 && p.y > b.y - 0.4) {
            b.full = false; b.t = 7;
            u.kib.visible = false; u.glow.visible = false;
            p.boost(3.2);
            if (this.onBoost && p.slot === 0) this.onBoost(p);
            this.fx.emit('kibble', b.x, b.y + 0.25, b.z, 10, { colors: [0x9a5a2a, 0xc8843a], speed: 2.4, up: 4, size: 0.07, life: 0.6 });
            this.fx.text('RAÇÃO TURBO!', b.x, b.y + 1.3, b.z, '#ffb347', true);
            break;
          }
        }
      }
    }
    makeTramp(x, y, z) {
      const m = PG.makeTrampoline();
      m.position.set(x, y, z);
      this.scene.add(m);
      const t = { x, y, z, mesh: m, squash: 0, isTramp: true };
      this.tramps.push(t);
    }
    makePrompt(text, color, x, y, z) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: PG.textTex(text, color), depthTest: false, transparent: true }));
      sp.scale.set(0.36 * sp.material.map.userData.aspect, 0.36, 1);
      sp.position.set(x, y, z);
      sp.renderOrder = 12;
      sp.visible = false;
      this.scene.add(sp);
      return sp;
    }
    makeHydrant(x, y, z) {
      const m = PG.makeHydrant();
      m.position.set(x, y, z);
      this.scene.add(m);
      this.hydrants.push({ x, y, z, mesh: m, on: false, by: {}, prompt: this.makePrompt('XIXI!', '#ffe14d', x, y + 1.35, z) });
    }
    makeDig(x, y, z) {
      const m = PG.makeMound();
      m.position.set(x, y, z);
      this.scene.add(m);
      this.digs.push({ x, y, z, mesh: m, done: false, sp: 0, prompt: this.makePrompt('CAVAR!', '#ffb36b', x, y + 1.0, z) });
    }
    markHydrant(h, p, peed) {
      h.by[p.slot] = true;
      const cx = this.topAt(this.colOf(0), this.rowOf(h.z)) > VOID ? 0 : h.x;
      p.checkpoint = { x: cx, y: this.groundTop(cx, h.z), z: h.z };
      if (!h.on) { h.on = true; h.mesh.userData.flag.visible = true; }
      PG.audio.play('checkpoint');
      this.fx.emit('water', h.x, h.y + 0.75, h.z, 16, { ball: true, colors: [0x9be3ff, 0xffffff], speed: 2.5, up: 5, size: 0.08, g: 12, life: 0.8 });
      this.fx.text('Território marcado!', h.x, h.y + 1.6, h.z, '#ffe066');
      if (peed) p.addScore(50);
    }
    finishAction(p, ac) {
      if (ac.kind === 'pee') { if (!ac.target.by[p.slot]) this.markHydrant(ac.target, p, true); return; }
      if (ac.kind === 'bite') return;
      if (ac.target.coop) { if (this.coop) this.coop.onDig(p, ac.target); return; }
      const d = ac.target;
      if (d.done) return;
      d.done = true;
      d.prompt.visible = false;
      d.mesh.userData.mound.visible = false;
      d.mesh.userData.hole.visible = true;
      const ch = PG.makeChest();
      ch.position.set(d.x, d.y, d.z);
      ch.rotation.y = Math.atan2(p.x - d.x, p.z - d.z);
      this.scene.add(ch);
      this.chests.push({ mesh: ch, t: 0, y: d.y });
      PG.audio.play('treasure');
      this.fx.emit('dirt', d.x, d.y + 0.2, d.z, 14, { colors: [0x8a5a33, 0x6b4426], speed: 3, up: 5, size: 0.1 });
      const r = this.onTreasure ? this.onTreasure(p) : null;
      if (r && r.isNew) { p.addScore(500); this.fx.text('Tesouro: ' + r.name + '!', d.x, d.y + 1.9, d.z, '#ffd04d', true); }
      else { p.addBones(5); this.fx.text(r && r.name ? 'Já tinha esse: +5 ossos' : 'Tesouro: +5 ossos!', d.x, d.y + 1.9, d.z, '#ffd04d', true); }
    }
    makePlatform(x, y, z, axis) {
      const th = this.theme;
      const m = PG.makePlatform(th.raised[0], th.rside);
      this.scene.add(m);
      const p = { x, y: 0, z, x0: x, z0: z, axis, hx: 0.9, hz: 0.8, th: 0.3, period: axis === 'x' ? 3.4 : 3.8, phase: (Math.abs(z) * 1.3) % 6.28, dx: 0, dz: 0, dy: 0, mesh: m, isPlat: true };
      this.platforms.push(p);
      this.posPlatform(p, 0);
    }
    posPlatform(p, t) {
      const ox = p.x, oz = p.z;
      if (p.axis === 'x') p.x = p.x0 + Math.sin((t * Math.PI * 2) / p.period + p.phase) * 2.2;
      else p.z = p.z0 - (1 - Math.cos((t * Math.PI * 2) / p.period + p.phase)) * 1.05;
      p.dx = p.x - ox; p.dz = p.z - oz;
      p.mesh.position.set(p.x, p.y, p.z);
    }
    makeCrusher(x, y, z) {
      const m = PG.makeCrusher();
      this.scene.add(m);
      const k = { x, z, base: y, y: y + 2.2, state: 0, t: (Math.abs(x) * 0.7 + Math.abs(z) * 0.37) % 2.4, hx: 0.48, hz: 0.48, dy: 0, dx: 0, dz: 0, mesh: m, isCrusher: true };
      m.position.set(x, k.y, z);
      this.crushers.push(k);
    }
    makeSprinkler(x, y, z) {
      const m = PG.makeSprinkler();
      m.position.set(x, y, z);
      this.scene.add(m);
      this.sprinklers.push({ x, y, z, mesh: m, on: false, ph: (Math.abs(x) * 0.9 + Math.abs(z) * 0.31) % 3.2 });
    }
    makeSpawner(x, y, z) {
      const g = new T.Group();
      const m = new PG.Merge();
      m.cyl(0xa0673a, 0, 0.25, 0, 0.5, 0.5, 0, 0, 0, 'cylT');
      m.sph(0xe85d9e, -0.15, 0.52, 0.05, 0.22);
      m.sph(0x7fd3ee, 0.18, 0.5, -0.05, 0.2);
      m.sph(0xffd23f, 0.02, 0.6, 0.18, 0.18);
      g.add(m.mesh());
      g.position.set(x, y, z);
      this.scene.add(g);
      this.spawners.push({ x, y, z, t: (Math.abs(z) * 0.53) % 2.6 });
    }
    makeEnemy(ch, x, y, z) {
      let e = null;
      const base = { x, y, z, hx: x, hz: z, dir: 1, alive: true, dying: 0, t: Math.random() * 3 };
      if (ch === 'r' || ch === 'R') e = Object.assign(base, { kind: 'rat', axis: ch === 'r' ? 'x' : 'z', speed: 1.7, range: 1.6, r: 0.3, h: 0.42, mesh: PG.makeRat() });
      else if (ch === 'v' || ch === 'V') e = Object.assign(base, { kind: 'vac', axis: ch === 'v' ? 'z' : 'x', speed: 1.3, range: 1.8, r: 0.36, h: 0.22, mesh: PG.makeVac() });
      else if (ch === 'g') e = Object.assign(base, { kind: 'cat', r: 0.32, h: 0.85, st: 0, mesh: PG.makeCat([0xf08a2c, 0x7d7f8c, 0x2b2b33][Math.floor(Math.abs(z)) % 3], 0xfff0dc) });
      else if (ch === 'p') e = Object.assign(base, { kind: 'pigeon', r: 0.32, h: 0.3, fly: 1.05, amp: 2.2, mesh: PG.makePigeon() });
      else if (ch === 'm') e = Object.assign(base, { kind: 'mower', axis: 'x', speed: 2.6, range: 2.4, r: 0.62, h: 0.95, inv: true, mesh: PG.makeMower() });
      if (!e) return;
      e.mesh.position.set(x, y + (e.fly || 0), z);
      e.shadow = PG.makeShadow(e.r + 0.05);
      e.shadow.position.set(x, y + 0.02, z);
      this.scene.add(e.mesh, e.shadow);
      this.enemies.push(e);
    }
    makeChaser() {
      const g = PG.makeMower(4.4);
      this.scene.add(g);
      const ch = { z: this.start.z + 10, speed: 5.15, mesh: g, delay: 2.6, active: false, front: 2.0 };
      g.position.set(0, -0.2, ch.z);
      this.chaser = ch;
    }

    /* ---------- consultas de colisão ---------- */
    _gather(x0, x1, z0, z1) {
      const CT = this._ct, CB = this._cb, CO = this._co;
      let n = 0;
      const c0 = Math.floor(x0 + this.half), c1 = Math.floor(x1 + this.half);
      const r0 = Math.floor(-z1 + 0.5), r1 = Math.floor(-z0 + 0.5);
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const t = this.topAt(c, r);
        if (t <= VOID) continue;
        CT[n] = t; CB[n] = -60; CO[n] = null; n++;
      }
      for (let r = r0 - 1; r <= r1 + 1; r++) {
        const list = this.boxRows.get(r);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (!b.alive) continue;
          if (b.x + 0.4 > x0 && b.x - 0.4 < x1 && b.z + 0.4 > z0 && b.z - 0.4 < z1) { CT[n] = b.y + 0.8; CB[n] = b.y; CO[n] = b; n++; }
        }
      }
      for (const p of this.platforms) if (p.x + p.hx > x0 && p.x - p.hx < x1 && p.z + p.hz > z0 && p.z - p.hz < z1) { CT[n] = p.y; CB[n] = p.y - p.th; CO[n] = p; n++; }
      for (const k of this.crushers) if (k.x + k.hx > x0 && k.x - k.hx < x1 && k.z + k.hz > z0 && k.z - k.hz < z1) { CT[n] = k.y + 0.8; CB[n] = k.y; CO[n] = k; n++; }
      for (const s of this.solids) if (!s.off && s.x + s.hx > x0 && s.x - s.hx < x1 && s.z + s.hz > z0 && s.z - s.hz < z1 && n < 90) { CT[n] = s.top; CB[n] = s.bot; CO[n] = s; n++; }
      for (const t of this.tramps) if (t.x + 0.42 > x0 && t.x - 0.42 < x1 && t.z + 0.42 > z0 && t.z - 0.42 < z1) { CT[n] = t.y + 0.3; CB[n] = t.y; CO[n] = t; n++; }
      for (const cr of this.crumbles) if (cr.state < 3 && cr.x + 0.5 > x0 && cr.x - 0.5 < x1 && cr.z + 0.5 > z0 && cr.z - 0.5 < z1) { CT[n] = cr.h; CB[n] = cr.h - 0.7; CO[n] = cr; n++; }
      if (this.boss && this.boss.solid) {
        const s = this.boss.solid;
        if (s.x + s.hx > x0 && s.x - s.hx < x1 && s.z + s.hz > z0 && s.z - s.hz < z1) { CT[n] = s.top; CB[n] = s.bot; CO[n] = s; n++; }
      }
      this._n = n;
    }
    overlaps(x, z, hx, hz, yLo, yHi) {
      this._gather(x - hx, x + hx, z - hz, z + hz);
      for (let i = 0; i < this._n; i++) {
        const o = this._co[i];
        if (o && o.isTramp) continue;
        if (this._ct[i] > yLo && this._cb[i] < yHi) return true;
      }
      // rampas (agility): só bloqueiam quando são altas demais pra subir andando
      for (const r of this.ramps) {
        const top = this.rampMax(r, x - hx, x + hx, z - hz, z + hz);
        if (top > yLo + 0.32 && r.bot < yHi) return true;
      }
      return false;
    }
    support(x, z, hx, hz, maxTop, rampTol) {
      this._gather(x - hx, x + hx, z - hz, z + hz);
      let best = -Infinity, obj = null;
      for (let i = 0; i < this._n; i++) {
        const t = this._ct[i];
        if (t <= maxTop && t > best) { best = t; obj = this._co[i]; }
      }
      for (const r of this.ramps) {
        if (r.off || r.x + r.hw <= x - hx || r.x - r.hw >= x + hx || z + hz < r.z1 || z - hz > r.z0) continue;
        const t = this.rampAt(r, z);
        if (t <= maxTop + (rampTol || 0) && t > best) { best = t; obj = r; }
      }
      return { top: best, obj };
    }
    // altura da prancha no ponto z (preso às pontas) e a maior altura dentro de uma caixa
    rampAt(r, z) {
      const f = PG.clamp((r.z0 - z) / (r.z0 - r.z1), 0, 1);
      return r.h0 + (r.h1 - r.h0) * f;
    }
    rampMax(r, x0, x1, z0, z1) {
      if (r.off || r.x + r.hw <= x0 || r.x - r.hw >= x1) return -Infinity;
      const za = Math.max(z0, r.z1), zb = Math.min(z1, r.z0);
      if (za > zb) return -Infinity;
      return Math.max(this.rampAt(r, za), this.rampAt(r, zb));
    }
    ceiling(x, z, hx, hz, yFrom, yTo) {
      this._gather(x - hx, x + hx, z - hz, z + hz);
      let best = Infinity, obj = null;
      for (let i = 0; i < this._n; i++) {
        const b = this._cb[i];
        if (b >= yFrom - 0.05 && b < yTo && b < best) { best = b; obj = this._co[i]; }
      }
      return best < Infinity ? { bot: best, obj } : null;
    }
    floorBelow(x, z, y) {
      const s = this.support(x, z, 0.05, 0.05, y + 0.05);
      return s.top;
    }

    /* ---------- ações ---------- */
    breakBox(b, by, silent) {
      if (!b.alive || b.type === 'i') return;
      if (b.type === 't' && !silent) { if (b.fizz <= 0) { b.fizz = 1.6; PG.audio.play('fizz'); this.fx.text('3', b.x, b.y + 1.2, b.z, '#7fd3ff'); } return; }
      b.alive = false;
      this.brokenBoxes++;
      this.setBoxMatrix(b);
      const cy = b.y + 0.4;
      const cols = b.type === 'k' ? [0xffc83d, 0xe63946] : b.type === 'l' ? [0x4db8ff, 0xffffff] : b.type === 't' ? [0xa8ecff, 0xffffff] : [0xc99a5e, 0x8a6236, 0xe9d4a4];
      this.fx.emit('debris', b.x, cy, b.z, 12, { colors: cols, speed: 3.5, up: 5, size: 0.14 });
      if (!silent) PG.audio.play('box');
      // caixas empilhadas caem
      const list = this.boxRows.get(this.rowOf(b.z)) || [];
      list.forEach((o) => { if (o.alive && o !== b && Math.abs(o.x - b.x) < 0.2 && Math.abs(o.z - b.z) < 0.2 && o.y > b.y) { o.y -= 0.8; this.setBoxMatrix(o); } });
      const p = by && by.isPlayer ? by : null;
      if (p) { p.boxes++; p.addScore(20); }
      if (b.type === 'b') this.popBones(b.x, cy, b.z, 1, p);
      else if (b.type === 'x') this.popBones(b.x, cy, b.z, 5, p);
      else if (b.type === 'k') this.spawnCollar(b.x, cy, b.z, p);
      else if (b.type === 'l') {
        if (p) {
          if (this.mode === 'adventure') { p.lives++; PG.audio.play('life'); this.fx.text('+1 VIDA', b.x, cy + 0.6, b.z, '#7fe0ff', true); }
          else this.popBones(b.x, cy, b.z, 5, p);
        }
      }
    }
    burstBath(b) {
      b.alive = false; b.fizz = 0;
      this.brokenBoxes++;
      this.setBoxMatrix(b);
      const cy = b.y + 0.4;
      PG.audio.play('splash');
      this.fx.emit('bub', b.x, cy, b.z, 26, { ball: true, colors: [0xffffff, 0xbfefff, 0x8fdcff], speed: 4, up: 5, size: 0.2, g: 4, life: 1.0 });
      this.fx.ring(b.x, b.y + 0.15, b.z, { flat: true, s0: 0.3, s1: 2.0, color: 0xbfefff, life: 0.35 });
      this.shake(0.25);
      for (const p of this.players) {
        if (Math.hypot(p.x - b.x, p.z - b.z) < 1.75 && Math.abs(p.y - b.y) < 1.6) p.hurt('bath', b.x, b.z);
      }
      for (const o of this.boxes) if (o.alive && o !== b && Math.hypot(o.x - b.x, o.z - b.z) < 1.3 && Math.abs(o.y - b.y) < 1.2) {
        if (o.type === 't') { if (o.fizz <= 0) o.fizz = 0.35; } else this.breakBox(o, null, true);
      }
      for (const e of this.enemies) if (e.alive && !e.dying && !e.inv && Math.hypot(e.x - b.x, e.z - b.z) < 1.8) this.killEnemy(e, null);
    }
    popBones(x, y, z, n, p) {
      for (let i = 0; i < n; i++) {
        const idx = this.flyFree.pop();
        if (idx === undefined) { if (p) p.addBones(1); continue; }
        const a = Math.random() * Math.PI * 2;
        this.pickups.push({ kind: 'bone', idx, x, y, z, vx: Math.cos(a) * 2, vy: 4 + Math.random() * 2, vz: Math.sin(a) * 2, t: 0, p });
      }
    }
    spawnCollar(x, y, z, p) {
      const m = PG.makeCollarPickup();
      m.position.set(x, y, z);
      this.scene.add(m);
      this.pickups.push({ kind: 'collar', mesh: m, x, y, z, vx: 0, vy: 3, vz: 0, t: 0, p });
    }
    killEnemy(e, p) {
      if (!e.alive || e.dying) return;
      e.dying = 1.1;
      const dx = p ? e.x - p.x : 0, dz = p ? e.z - p.z : 1, d = Math.hypot(dx, dz) || 1;
      e.vx = (dx / d) * 5; e.vz = (dz / d) * 5; e.vy = 7;
      e.shadow.visible = false;
      PG.audio.play('enemy');
      this.fx.emit('stars', e.x, e.y + 0.5 + (e.fly || 0), e.z, 8, { ball: true, colors: [0xffe066, 0xffffff], speed: 3, up: 3, size: 0.09, g: 6 });
      if (p) { p.kills++; p.addScore(100); this.fx.text('+100', e.x, e.y + 1.2 + (e.fly || 0), e.z, '#ffe066'); }
    }
    bark(p) {
      const fx = -Math.sin(p.ry), fz = -Math.cos(p.ry);
      const reach = p.fury ? 3.0 : 2.5;
      const hit = (x, y, z) => {
        const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
        if (d > reach || Math.abs(y - p.y) > 1.7) return false;
        if (d < 1.0) return true;
        return (dx * fx + dz * fz) / d > 0.35;
      };
      this.fx.ring(p.x + fx * 0.5, p.y + 0.62, p.z + fz * 0.5, { ry: p.ry, s0: 0.15, s1: 1.25, vx: fx * 4, vz: fz * 4, life: 0.28, color: p.fury ? 0xffd04d : 0xffffff });
      this.fx.ring(p.x + fx * 0.3, p.y + 0.62, p.z + fz * 0.3, { ry: p.ry, s0: 0.1, s1: 0.8, vx: fx * 3, vz: fz * 3, life: 0.22, color: 0xffffff });
      this.fx.text('AU!', p.x + fx * 0.6, p.y + 1.25, p.z + fz * 0.6, p.fury ? '#ffd04d' : '#ffffff');
      for (const e of this.enemies) if (e.alive && !e.dying && hit(e.x, e.y + (e.fly || 0), e.z)) {
        if (e.inv) { PG.audio.play('clang'); continue; }
        this.killEnemy(e, p);
      }
      for (const r of [-1, 0, 1, 2]) {
        const list = this.boxRows.get(this.rowOf(p.z) + r * (fz < 0 ? 1 : -1));
        if (!list) continue;
        for (const b of list) if (b.alive && hit(b.x, b.y + 0.2, b.z)) this.breakBox(b, p);
      }
      for (const b of this.boxRows.get(this.rowOf(p.z) - 1) || []) if (b.alive && hit(b.x, b.y + 0.2, b.z)) this.breakBox(b, p);
      for (const y of this.yarns) if (y.alive && hit(y.x, y.y, y.z)) this.killYarn(y, p);
      if (!this.coopMode) for (const o of this.players) if (o !== p && !o.dead && hit(o.x, o.y, o.z)) o.stunBy(p);
      if (this.coop) this.coop.onBark(p, hit);
      if (this.boss && this.boss.onBark) this.boss.onBark(p, hit);
    }
    /* rosnado (modos contra): empurra a dupla pra longe */
    growl(p) {
      this.fx.ring(p.x, p.y + 0.08, p.z, { flat: true, s0: 0.3, s1: 2.3, life: 0.4, color: 0xff7a3d });
      this.fx.ring(p.x, p.y + 0.5, p.z, { ry: p.ry, s0: 0.2, s1: 1.4, life: 0.3, color: 0xffb08a });
      this.fx.text('GRRR!', p.x, p.y + 1.35, p.z, '#ff9a5c', true);
      for (const o of this.players) {
        if (o === p || o.dead || o.finished) continue;
        if (Math.hypot(o.x - p.x, o.z - p.z) < 2.1 && Math.abs(o.y - p.y) < 1.5) o.scareBy(p);
      }
      if (this.ghosts.length) { p.growlN = (p.growlN || 0) + 1; p.growlAt = [+p.x.toFixed(2), +p.z.toFixed(2)]; }
    }
    rivalOf(p) {
      for (const o of this.players) if (o !== p && !o.dead) return o;
      const g = this.ghosts[0], gp = g && g.pos();
      return gp && gp.an !== 3 ? gp : null;
    }
    pound(p) {
      this.fx.ring(p.x, p.y + 0.06, p.z, { flat: true, s0: 0.3, s1: 1.7, life: 0.3, color: 0xffffff });
      this.fx.emit('dust', p.x, p.y + 0.1, p.z, 10, { ball: true, colors: [0xe8dcc8, 0xffffff], speed: 3, up: 1.5, size: 0.14, g: 3, life: 0.5 });
      PG.audio.play('stomp');
      this.shake(0.3);
      const R = 1.55;
      for (const e of this.enemies) if (e.alive && !e.dying && !e.inv && Math.hypot(e.x - p.x, e.z - p.z) < R && Math.abs(e.y - p.y) < 1) this.killEnemy(e, p);
      for (const b of this.boxes) if (b.alive && Math.hypot(b.x - p.x, b.z - p.z) < R && b.y < p.y + 0.5 && b.y > p.y - 0.9) this.breakBox(b, p);
      for (const y of this.yarns) if (y.alive && Math.hypot(y.x - p.x, y.z - p.z) < R) this.killYarn(y, p);
      if (!this.coopMode) for (const o of this.players) if (o !== p && !o.dead && Math.hypot(o.x - p.x, o.z - p.z) < R) o.stunBy(p);
      if (this.boss && this.boss.onPound) this.boss.onPound(p);
    }
    killYarn(y, p) {
      y.alive = false;
      this.scene.remove(y.mesh);
      this.fx.emit('yarn', y.x, y.y, y.z, 10, { colors: [0xe85d9e, 0xf590c0], speed: 3, up: 3, size: 0.1 });
      if (p) p.addScore(20);
    }
    shake(a) { for (const p of this.players) if (p.rig) p.rig.shake = Math.max(p.rig.shake, a); }
    respawnPoint(p) {
      const cp = p.checkpoint || this.start;
      return { x: cp.x, y: cp.y, z: cp.z };
    }

    /* ---------- caça aos ossos ---------- */
    setupHunt(seed) {
      const rnd = PG.mulberry(seed);
      this.huntSpawns = [];
      const cells = [];
      for (let r = 0; r < this.N; r++) for (let c = 0; c < this.W; c++) { const h = this.topAt(c, r); if (h > VOID && h < WALL) cells.push([c, r, h]); }
      let t = 0.6;
      let id = 1000;
      while (t < 92) {
        const n = t < 3 ? 6 : 1 + (rnd() < 0.35 ? 1 : 0);
        for (let i = 0; i < n; i++) {
          const cell = cells[Math.floor(rnd() * cells.length)];
          this.huntSpawns.push({ id: id++, t, x: this.colX(cell[0]) + (rnd() - 0.5) * 0.5, y: cell[2] + 0.45, z: -cell[1] + (rnd() - 0.5) * 0.5, gold: rnd() < 0.08 });
        }
        t += 0.9 + rnd() * 0.9;
      }
      this.huntIdx = 0;
      this.huntClock = 0;
    }
    spawnBone(x, y, z, gold, id) {
      const pool = gold ? this.goldFree : this.boneFree;
      const idx = pool.pop();
      if (idx === undefined) return null;
      const b = { id: id != null ? id : -1, x, y, z, alive: true, idx, gold, ph: Math.random() * 6, born: this.t };
      this.bones.push(b);
      this.fx.emit('spark', x, y, z, 6, { ball: true, colors: gold ? [0xffd04d] : [0xffffff, 0xfff3c4], speed: 1.5, up: 2, size: 0.07, g: 2, life: 0.5 });
      return b;
    }
    removeBoneById(id) {
      for (const b of this.bones) if (b.alive && b.id === id) { this.killBone(b); return true; }
      return false;
    }
    killBone(b) {
      b.alive = false;
      (b.gold ? this.goldIM : this.boneIM).setMatrixAt(b.idx, ZERO);
      (b.gold ? this.goldFree : this.boneFree).push(b.idx);
    }

    /* ---------- atualização ---------- */
    update(dt) {
      this.t += dt;
      const t = this.t;
      for (const p of this.platforms) this.posPlatform(p, t);
      for (const k of this.crushers) {
        const oy = k.y;
        k.t += dt;
        const cyc = 3.0, ph = k.t % cyc;
        const top = k.base + 2.2;
        if (ph < 1.3) k.y = top;
        else if (ph < 1.45) k.y = PG.lerp(top, k.base, (ph - 1.3) / 0.15);
        else if (ph < 2.1) k.y = k.base;
        else k.y = PG.lerp(k.base, top, (ph - 2.1) / 0.9);
        k.dy = k.y - oy;
        if (oy > k.base + 0.01 && k.y <= k.base + 0.01) { PG.audio.play('crush'); this.fx.emit('dust', k.x, k.base + 0.05, k.z, 6, { ball: true, colors: [0xcfd6e0], speed: 2.5, up: 1, size: 0.12, g: 2, life: 0.4 }); }
        k.mesh.position.y = k.y;
        if (k.dy < 0) {
          for (const p of this.players) {
            if (p.dead) continue;
            if (Math.abs(p.x - k.x) < 0.48 + 0.25 && Math.abs(p.z - k.z) < 0.48 + 0.25 && p.y < k.y && p.y + 0.7 > k.y - 0.02 && p.y >= k.base - 0.05) {
              p.hurt('crush', k.x, k.z);
              const sx = p.x >= k.x ? 1 : -1;
              p.x = k.x + sx * 0.8;
            }
          }
        }
      }
      for (const cr of this.crumbles) {
        if (cr.state === 1) { cr.t -= dt; cr.mesh.position.x = cr.x + (Math.random() - 0.5) * 0.06; if (cr.t <= 0) { cr.state = 2; cr.t = 0; cr.vy = 0; } }
        else if (cr.state === 2) { cr.vy -= 18 * dt; cr.mesh.position.y += cr.vy * dt; cr.t += dt; if (cr.t > 0.35) { cr.state = 3; cr.t = 3.2; } }
        else if (cr.state === 3) { cr.mesh.position.y += -6 * dt; cr.t -= dt; if (cr.t <= 0) { cr.state = 0; cr.mesh.position.set(cr.x, cr.h, cr.z); } }
      }
      for (const tr of this.tramps) if (tr.squash > 0) { tr.squash -= dt * 4; tr.mesh.userData.pad.position.y = 0.26 - Math.max(0, tr.squash) * 0.12; }
      for (const s of this.sprinklers) {
        const on = ((t + s.ph) % 3.2) < 1.4;
        if (on !== s.on) { s.on = on; s.mesh.userData.water.visible = on; }
        if (on) {
          s.mesh.userData.water.scale.set(1 + Math.sin(t * 20) * 0.08, 1, 1 + Math.cos(t * 17) * 0.08);
          if (Math.random() < 0.5) this.fx.emit('drop', s.x, s.y + 2.3, s.z, 1, { ball: true, colors: [0xbfefff, 0xffffff], speed: 2, up: 2, size: 0.06, g: 10, life: 0.5 });
          for (const p of this.players) if (!p.dead && Math.abs(p.x - s.x) < 0.5 && Math.abs(p.z - s.z) < 0.5 && p.y < s.y + 2.3) p.hurt('bath', s.x, s.z);
        }
      }
      for (const sp of this.spawners) {
        sp.t += dt;
        if (sp.t > 2.6) {
          sp.t = 0;
          const near = this.players.some((p) => Math.abs(p.z - sp.z) < 16);
          if (near) {
            const m = PG.makeYarn();
            this.scene.add(m);
            this.yarns.push({ x: sp.x, y: sp.y + 0.32, z: sp.z + 0.4, vz: 3.6, vy: 0, alive: true, mesh: m, dist: 0 });
          }
        }
      }
      for (const y of this.yarns) {
        if (!y.alive) continue;
        if (y.arc) { y.mesh.position.set(y.x, y.y, y.z); y.mesh.rotation.z += dt * 6; continue; }
        y.z += y.vz * dt;
        y.dist += y.vz * dt;
        const top = this.groundTop(y.x, y.z);
        if (top >= WALL) { y.alive = false; this.scene.remove(y.mesh); continue; }
        if (top <= VOID || y.y - 0.32 > top + 0.05) { y.vy -= 18 * dt; y.y += y.vy * dt; }
        y.mesh.position.set(y.x, y.y, y.z);
        y.mesh.rotation.x += y.vz * dt / 0.3;
        if (y.dist > 11 || y.y < -4) { y.alive = false; this.scene.remove(y.mesh); continue; }
        for (const p of this.players) {
          if (p.dead) continue;
          if (Math.hypot(p.x - y.x, p.z - y.z) < 0.55 && p.y < y.y + 0.3 && p.y + 0.7 > y.y - 0.3) {
            if (p.fury || (p.vy < -0.5 && p.y > y.y)) { this.killYarn(y, p); if (!p.fury) p.bounce(); }
            else p.hurt('hit', y.x, y.z);
          }
        }
      }
      this.yarns = this.yarns.filter((y) => y.alive);
      // caixas de banho espumando
      for (const b of this.boxes) {
        if (!b.alive) continue;
        if (b.fizz > 0) {
          const before = b.fizz;
          b.fizz -= dt;
          if (Math.ceil(before / 0.55) !== Math.ceil(Math.max(0, b.fizz) / 0.55) && b.fizz > 0.05) this.fx.text(String(Math.ceil(b.fizz / 0.55)), b.x, b.y + 1.2, b.z, '#7fd3ff');
          if (Math.random() < 0.4) this.fx.emit('bub', b.x, b.y + 0.8, b.z, 1, { ball: true, colors: [0xffffff, 0xbfefff], speed: 0.6, up: 1.5, size: 0.08, g: -1, life: 0.6 });
          if (b.fizz <= 0) this.burstBath(b); else this.setBoxMatrix(b);
        } else if (b.bob > 0) { b.bob = Math.max(0, b.bob - dt * 5); this.setBoxMatrix(b); }
      }
      this.updateEnemies(dt);
      this.updateBones(dt);
      this.updatePickups(dt);
      for (const p of this.players) p.update(dt);
      this.contacts(dt);
      if (this.coop) this.coop.update(dt);
      if (this.bowls.length) this.updateBowls(dt);
      if (this.cullList.length) this.cullFar();
      if (this.chaser) this.updateChaser(dt);
      if (this.boss) this.boss.update(dt);
      for (const c of this.chests) {
        c.t += dt;
        const u = c.mesh.userData;
        c.mesh.position.y = c.y + Math.min(1, c.t / 0.3) * 0.3;
        u.lid.rotation.x = -Math.min(1, Math.max(0, (c.t - 0.3) / 0.35)) * 1.7;
        u.glow.material.opacity = c.t > 0.4 ? 0.35 + Math.sin(c.t * 10) * 0.1 : 0;
        if (c.t > 2.2) c.mesh.scale.setScalar(Math.max(0.01, 1 - (c.t - 2.2) * 3));
        if (c.t > 2.6) { this.scene.remove(c.mesh); c.gone = true; }
      }
      if (this.chests.length) this.chests = this.chests.filter((c) => !c.gone);
      if (this.goal) { const gl = this.goal.mesh.userData.glow; gl.material.opacity = 0.14 + Math.sin(t * 3) * 0.06; gl.rotation.y += dt; }
      if (this.theme.voidKind === 'lava') this.voidMat.color.setHSL(0.055 + Math.sin(t * 1.3) * 0.012, 1, 0.55 + Math.sin(t * 2.1) * 0.04);
      for (const g of this.ghosts) g.update(dt);
      this.fx.update(dt);
      if (this.mode === 'hunt') this.updateHunt(dt);
    }
    // esconde o que está longe demais (já sumiu na neblina): menos coisas pra desenhar no celular
    cullFar() {
      const ps = this.players;
      if (!ps.length) return;
      for (const c of this.cullList) {
        let on = false;
        for (const p of ps) if (c.z1 < p.z + 9 && c.z0 > p.z - 58) { on = true; break; }
        if (c.o.visible !== on) c.o.visible = on;
      }
    }
    updateHunt(dt) {
      if (!this.huntRunning) return;
      this.huntClock += dt;
      while (this.huntIdx < this.huntSpawns.length && this.huntSpawns[this.huntIdx].t <= this.huntClock) {
        const s = this.huntSpawns[this.huntIdx++];
        if (this.takenIds && this.takenIds.has(s.id)) continue;
        this.spawnBone(s.x, s.y, s.z, s.gold, s.id);
      }
    }
    updateEnemies(dt) {
      const near = (e) => this.players.some((p) => Math.abs(p.z - e.z) < 26) || this.ghosts.some((g) => Math.abs(g.z - e.z) < 26);
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const m = e.mesh;
        if (e.dying > 0) {
          e.dying -= dt;
          e.vy -= 20 * dt;
          e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt;
          m.position.set(e.x, e.y + (e.fly || 0), e.z);
          m.rotation.x += dt * 12; m.rotation.z += dt * 9;
          if (e.dying <= 0) { e.alive = false; m.visible = false; }
          continue;
        }
        const vis = near(e);
        m.visible = vis; e.shadow.visible = vis;
        if (!vis) continue;
        e.t += dt;
        if (e.kind === 'rat' || e.kind === 'vac' || e.kind === 'mower') {
          const ax = e.axis === 'x';
          const nx = e.x + (ax ? e.dir * e.speed * dt : 0), nz = e.z + (ax ? 0 : e.dir * e.speed * dt);
          const ahead = this.groundTop(nx + (ax ? e.dir * (e.r + 0.05) : 0), nz + (ax ? 0 : e.dir * (e.r + 0.05)));
          const off = ax ? nx - e.hx : nz - e.hz;
          if (Math.abs(off) > e.range || Math.abs(ahead - e.y) > 0.05) e.dir *= -1;
          else { e.x = nx; e.z = nz; }
          m.position.set(e.x, e.y, e.z);
          m.rotation.y = ax ? (e.dir > 0 ? -Math.PI / 2 : Math.PI / 2) : (e.dir > 0 ? Math.PI : 0);
          if (e.kind === 'rat') { m.userData.spin.rotation.z += dt * 8; m.position.y = e.y + Math.abs(Math.sin(e.t * 14)) * 0.03; }
          if (e.kind === 'vac') { m.userData.brushes.forEach((b) => { b.rotation.y += dt * 14; }); }
          if (e.kind === 'mower') { m.position.y = e.y + Math.sin(e.t * 40) * 0.015; if (Math.random() < 0.3) this.fx.emit('grass', e.x, e.y + 0.2, e.z, 1, { colors: [0x5cbf4a, 0x86d354], speed: 2, up: 3, size: 0.08 }); }
        } else if (e.kind === 'cat') {
          let tp = null, best = 99;
          for (const p of this.players) { if (p.dead) continue; const d = Math.hypot(p.x - e.x, p.z - e.z); if (d < best) { best = d; tp = p; } }
          if (tp) m.rotation.y = PG.angleLerp(m.rotation.y, Math.atan2(-(tp.x - e.x), -(tp.z - e.z)), 1 - Math.exp(-6 * dt));
          const arm = m.userData.arm;
          e.reach = 0;
          if (e.st === 0) { arm.rotation.x = Math.sin(e.t * 2) * 0.1; m.scale.y = 1 + Math.sin(e.t * 3) * 0.02; if (tp && best < 2.4) { e.st = 1; e.st_t = 0.4; PG.audio.play('meow'); } }
          else if (e.st === 1) { e.st_t -= dt; arm.rotation.x = PG.damp(arm.rotation.x, -2.4, 12, dt); if (e.st_t <= 0) { e.st = 2; e.st_t = 0.25; } }
          else if (e.st === 2) { e.st_t -= dt; e.reach = 1.05; arm.rotation.x = PG.damp(arm.rotation.x, 0.6, 30, dt); if (e.st_t <= 0) { e.st = 3; e.st_t = 1.0; } }
          else { e.st_t -= dt; arm.rotation.x = PG.damp(arm.rotation.x, 0, 6, dt); if (e.st_t <= 0) e.st = 0; }
        } else if (e.kind === 'pigeon') {
          e.x = e.hx + Math.sin(e.t * 1.1) * e.amp;
          const dx = Math.cos(e.t * 1.1);
          m.position.set(e.x, e.y + e.fly + Math.sin(e.t * 4) * 0.12, e.z);
          m.rotation.y = dx > 0 ? -Math.PI / 2 : Math.PI / 2;
          const w = Math.sin(e.t * 22) * 0.9;
          m.userData.wings[0].rotation.z = w; m.userData.wings[1].rotation.z = -w;
        }
        const gy = e.kind === 'pigeon' ? this.floorBelow(e.x, e.z, e.y + 0.1) : e.y;
        if (gy > VOID + 1) { e.shadow.visible = true; e.shadow.position.set(e.x, gy + 0.02, e.z); } else e.shadow.visible = false;
      }
    }
    updateBones(dt) {
      const t = this.t;
      let n = 0, g = 0;
      for (const b of this.bones) {
        if (!b.alive) continue;
        const im = b.gold ? this.goldIM : this.boneIM;
        const sp = b.born != null ? Math.min(1, (t - b.born) * 3) : 1;
        _e.set(0.35, t * 2.4 + b.ph, 0); _q.setFromEuler(_e);
        _v.set(b.x, b.y + Math.sin(t * 3 + b.ph) * 0.08, b.z);
        const s = (b.gold ? 1.35 : 1.15) * sp;
        _s.set(s, s, s);
        _m.compose(_v, _q, _s);
        im.setMatrixAt(b.idx, _m);
        if (b.gold) g++; else n++;
      }
      this.boneIM.instanceMatrix.needsUpdate = true;
      this.goldIM.instanceMatrix.needsUpdate = true;
      if (this.bones.length > 400) this.bones = this.bones.filter((b) => b.alive);
      void n; void g;
    }
    updatePickups(dt) {
      for (const k of this.pickups) {
        k.t += dt;
        const p = k.p && !k.p.dead ? k.p : null;
        if (k.t < 0.35 || !p) {
          k.vy -= (k.kind === 'collar' ? 2 : 14) * dt;
          k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt;
          if (!p && k.t > 2) k.done = true;
        } else {
          const tx = p.x, ty = p.y + 0.5, tz = p.z;
          const dx = tx - k.x, dy = ty - k.y, dz = tz - k.z, d = Math.hypot(dx, dy, dz);
          const sp = 9 + k.t * 14;
          if (d < 0.35) {
            k.done = true;
            if (k.kind === 'bone') p.addBones(1);
            else p.addCollar();
          } else { k.x += (dx / d) * sp * dt; k.y += (dy / d) * sp * dt; k.z += (dz / d) * sp * dt; }
        }
        if (k.kind === 'bone') {
          if (k.done) { this.flyIM.setMatrixAt(k.idx, ZERO); this.flyFree.push(k.idx); }
          else {
            _e.set(0.3, k.t * 9, 0); _q.setFromEuler(_e); _v.set(k.x, k.y, k.z); _s.set(1, 1, 1);
            _m.compose(_v, _q, _s);
            this.flyIM.setMatrixAt(k.idx, _m);
          }
        } else {
          k.mesh.position.set(k.x, k.y, k.z);
          k.mesh.rotation.y += dt * 5;
          if (k.done) this.scene.remove(k.mesh);
        }
      }
      this.flyIM.instanceMatrix.needsUpdate = true;
      this.pickups = this.pickups.filter((k) => !k.done);
    }
    contacts() {
      for (const h of this.hydrants) h.prompt.visible = false;
      for (const d of this.digs) d.prompt.visible = false;
      if (this.coop) this.coop.hidePrompts();
      for (const p of this.players) {
        if (p.dead || p.finished) { p.ctx = null; continue; }
        // ossos
        for (const b of this.bones) {
          if (!b.alive) continue;
          if (Math.abs(b.z - p.z) > 0.8 || Math.abs(b.x - p.x) > 0.8) continue;
          if (Math.hypot(b.x - p.x, b.z - p.z) < 0.62 && b.y > p.y - 0.25 && b.y < p.y + 1.15) {
            this.killBone(b);
            p.addBones(b.gold ? 5 : 1, b);
            if (b.gold) { this.fx.text('+5', b.x, b.y + 0.6, b.z, '#ffd04d'); PG.audio.play('collar'); }
          }
        }
        // inimigos
        for (const e of this.enemies) {
          if (!e.alive || e.dying) continue;
          if (Math.abs(e.z - p.z) > 2.2 || Math.abs(e.x - p.x) > 2.2) continue;
          const ey = e.y + (e.fly || 0);
          const reach = (e.reach || 0) + 0.28 + e.r;
          const d = Math.hypot(p.x - e.x, p.z - e.z);
          if (d < reach && p.y < ey + e.h && p.y + 0.7 > ey) {
            if (p.fury) { if (!e.inv) this.killEnemy(e, p); continue; }
            if (!e.inv && p.vy < -0.5 && p.y > ey + e.h * 0.4) { this.killEnemy(e, p); p.bounce(); continue; }
            p.hurt('hit', e.x, e.z);
          }
        }
        // hidrantes (xixi marca o ponto de controle) e tesouros enterrados
        p.ctx = null;
        for (const h of this.hydrants) {
          if (h.by[p.slot]) continue;
          if (Math.abs(h.z - p.z) < 1.15 && Math.abs(h.x - p.x) < 1.8) {
            if (this.def.chase) this.markHydrant(h, p, false);
            else if (!p.action) p.ctx = { kind: 'pee', t: h };
          }
        }
        for (const d of this.digs) {
          if (d.done || p.action) continue;
          if (Math.hypot(d.x - p.x, d.z - p.z) < 1.1 && Math.abs(d.y - p.y) < 0.6) p.ctx = { kind: 'dig', t: d };
        }
        if (this.coop && !p.action) this.coop.contexts(p);
        // rosnar: nos modos contra, quando a dupla está pertinho
        if (this.versus && !p.action && p.growlCd <= 0 && p.stunT <= 0) {
          const rv = this.rivalOf(p);
          if (rv && Math.hypot(rv.x - p.x, rv.z - p.z) < 1.8 && Math.abs(rv.y - p.y) < 1.3) p.ctx = { kind: 'growl', t: rv };
        }
        // chegada
        if (this.goal && Math.abs(p.z - (this.goal.z - 0.2)) < 0.9 && Math.abs(p.x - this.goal.x) < (this.goal.wide ? 3.6 : 1.3)) p.finish();
        // dicas
        if (p.slot === 0 && this.tips.length && (this.mode === 'adventure' || this.mode === 'agility')) {
          const r = this.rowOf(p.z);
          while (this.tips.length && this.tips[0].r <= r) { const tp = this.tips.shift(); if (this.onTip) this.onTip(tp.key); }
        }
        // queda
        if (!p.dead && p.y < this.killY) p.die(this.liquid ? 'liquid' : 'fall');
        if (p.ctx && p.ctx.t.prompt) { const pr = p.ctx.t.prompt; pr.visible = true; pr.position.y = p.ctx.t.y + (p.ctx.t.promptY || (p.ctx.kind === 'pee' ? 1.35 : 1.0)) + Math.sin(this.t * 6) * 0.06; }
      }
      for (const d of this.digs) {
        if (d.done) continue;
        d.sp -= 1 / 60;
        if (d.sp <= 0) { d.sp = 0.5; this.fx.emit('spark', d.x + (Math.random() - 0.5) * 0.4, d.y + 0.25, d.z + (Math.random() - 0.5) * 0.4, 1, { ball: true, colors: [0xffd04d, 0xffffff], speed: 0.3, up: 1, size: 0.05, g: 0, life: 0.6 }); }
      }
    }
    updateChaser(dt) {
      const ch = this.chaser;
      const p = this.players[0];
      if (!p) return;
      if (p.dead) { ch.mesh.position.y = -0.2 + Math.sin(this.t * 40) * 0.03; return; }
      if (!ch.active) { ch.delay -= dt; if (ch.delay <= 0) { ch.active = true; PG.audio.play('vacuum'); } }
      if (ch.active && !p.finished) {
        const gap = ch.z - p.z;
        const sp = ch.speed + (gap > 12 ? 2.5 : 0);
        ch.z -= sp * dt;
      }
      ch.mesh.position.set(0, -0.2 + Math.sin(this.t * 40) * 0.03, ch.z);
      if (Math.random() < 0.6) this.fx.emit('grass', (Math.random() - 0.5) * 6, 0.3, ch.z - 1.5, 2, { colors: [0x5cbf4a, 0x86d354, 0x3f9f4a], speed: 3, up: 6, size: 0.1 });
      for (const b of this.boxes) if (b.alive && b.z > ch.z - 2.2 && b.z < ch.z) this.breakBox(b, null, true);
      for (const e of this.enemies) if (e.alive && !e.dying && e.z > ch.z - 2.2 && e.z < ch.z) this.killEnemy(e, null);
      for (const pl of this.players) if (!pl.dead && !pl.finished && pl.z > ch.z - ch.front) pl.die('chase');
    }
    onRespawn(p) {
      if (this.chaser) { this.chaser.z = p.z + 9; this.chaser.active = false; this.chaser.delay = 1.4; }
    }
    dispose() {
      this.scene.traverse((o) => {
        if (o.geometry && !Object.values(PG.BASE).includes(o.geometry) && o.geometry !== PG.boneGeo && o.geometry !== PG.goldBoneGeo) o.geometry.dispose();
      });
    }
  }
  PG.World = World;
})();
