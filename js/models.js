/* Pingo: Fúria de Bolso — modelos 3D procedurais (tudo desenhado em código, original) */
(function () {
  'use strict';
  const PG = window.PG;
  const T = THREE;

  const BASE = {
    box: new T.BoxGeometry(1, 1, 1),
    sph: new T.SphereGeometry(1, 12, 9),
    sphL: new T.SphereGeometry(1, 8, 6),
    cyl: new T.CylinderGeometry(1, 1, 1, 12),
    cyl6: new T.CylinderGeometry(1, 1, 1, 6),
    cylT: new T.CylinderGeometry(0.75, 1, 1, 10),
    cone: new T.ConeGeometry(1, 1, 10),
    cone4: new T.ConeGeometry(1, 1, 4),
    tor: new T.TorusGeometry(1, 0.24, 6, 16),
    ico: new T.IcosahedronGeometry(1, 0),
    oct: new T.OctahedronGeometry(1, 0),
  };
  const NI = {};
  Object.keys(BASE).forEach((k) => { NI[k] = BASE[k].index ? BASE[k].toNonIndexed() : BASE[k]; });
  PG.BASE = BASE;

  const _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();
  function M(x, y, z, rx, ry, rz, sx, sy, sz) {
    _e.set(rx || 0, ry || 0, rz || 0);
    _q.setFromEuler(_e);
    _p.set(x || 0, y || 0, z || 0);
    if (sx == null) sx = 1;
    _s.set(sx, sy == null ? sx : sy, sz == null ? sx : sz);
    return new T.Matrix4().compose(_p, _q, _s);
  }
  PG.M = M;

  const _v = new T.Vector3(), _c = new T.Color(), _nm = new T.Matrix3(), _tm = new T.Matrix4();
  class Merge {
    constructor() { this.pos = []; this.nor = []; this.col = []; this.xf = new T.Matrix4(); }
    at(x, y, z, ry, s) { this.xf = M(x, y, z, 0, ry || 0, 0, s || 1); return this; }
    reset() { this.xf = new T.Matrix4(); return this; }
    add(g, color, m) {
      if (typeof g === 'string') g = NI[g];
      _tm.multiplyMatrices(this.xf, m);
      _nm.getNormalMatrix(_tm);
      _c.set(color);
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) {
        _v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(_tm);
        this.pos.push(_v.x, _v.y, _v.z);
        _v.set(n[i], n[i + 1], n[i + 2]).applyMatrix3(_nm).normalize();
        this.nor.push(_v.x, _v.y, _v.z);
        this.col.push(_c.r, _c.g, _c.b);
      }
      return this;
    }
    box(c, x, y, z, sx, sy, sz, rx, ry, rz) { return this.add('box', c, M(x, y, z, rx, ry, rz, sx, sy, sz)); }
    sph(c, x, y, z, sx, sy, sz, rx, ry, rz, low) { return this.add(low ? 'sphL' : 'sph', c, M(x, y, z, rx, ry, rz, sx, sy == null ? sx : sy, sz == null ? sx : sz)); }
    cyl(c, x, y, z, r, h, rx, ry, rz, kind) { return this.add(kind || 'cyl', c, M(x, y, z, rx, ry, rz, r, h, r)); }
    cone(c, x, y, z, r, h, rx, ry, rz, kind) { return this.add(kind || 'cone', c, M(x, y, z, rx, ry, rz, r, h, r)); }
    tor(c, x, y, z, R, rx, ry, rz, sz) { return this.add('tor', c, M(x, y, z, rx, ry, rz, R, R, R * (sz || 1))); }
    get empty() { return this.pos.length === 0; }
    geo() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(this.nor, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
      g.computeBoundingSphere();
      return g;
    }
    mesh(mat) { return new T.Mesh(this.geo(), mat || MAT.vc); }
  }
  PG.Merge = Merge;

  const MAT = (PG.MAT = {
    vc: new T.MeshLambertMaterial({ vertexColors: true }),
    vcGlow: new T.MeshBasicMaterial({ vertexColors: true }),
    white: new T.MeshLambertMaterial({ color: 0xffffff }),
    gold: new T.MeshLambertMaterial({ color: 0xffc83d, emissive: 0x7a5200 }),
    shadow: new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }),
  });

  /* ---------------- texturas desenhadas em canvas ---------------- */
  function canvasTex(size, draw) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const g = cv.getContext('2d');
    draw(g, size);
    const t = new T.CanvasTexture(cv);
    t.anisotropy = 4;
    return t;
  }
  function drawBone(g, cx, cy, w, col) {
    g.fillStyle = col;
    const r = w * 0.17;
    g.fillRect(cx - w * 0.32, cy - r * 0.55, w * 0.64, r * 1.1);
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sy]) => {
      g.beginPath(); g.arc(cx + sx * w * 0.34, cy + sy * r * 0.75, r, 0, Math.PI * 2); g.fill();
    });
  }
  function drawPaw(g, cx, cy, s, col) {
    g.fillStyle = col;
    g.beginPath(); g.ellipse(cx, cy + s * 0.18, s * 0.3, s * 0.24, 0, 0, Math.PI * 2); g.fill();
    [[-0.32, -0.12], [-0.12, -0.3], [0.12, -0.3], [0.32, -0.12]].forEach(([dx, dy]) => {
      g.beginPath(); g.ellipse(cx + dx * s, cy + dy * s, s * 0.11, s * 0.14, 0, 0, Math.PI * 2); g.fill();
    });
  }
  PG.drawBone = drawBone;
  PG.drawPaw = drawPaw;
  const TEX = {};
  PG.boxTex = function (type) {
    if (TEX[type]) return TEX[type];
    TEX[type] = canvasTex(128, (g, S) => {
      const edge = (fill, line) => {
        g.fillStyle = fill; g.fillRect(0, 0, S, S);
        g.strokeStyle = line; g.lineWidth = 10; g.strokeRect(5, 5, S - 10, S - 10);
      };
      if (type === 'b' || type === 'x') {
        edge('#c99a5e', '#8a6236');
        g.fillStyle = '#e9d4a4'; g.fillRect(S * 0.42, 0, S * 0.16, S);
        g.fillStyle = 'rgba(90,60,30,.35)'; g.fillRect(S * 0.42, 0, 3, S); g.fillRect(S * 0.58 - 3, 0, 3, S);
        if (type === 'x') { g.fillStyle = '#8a6236'; g.beginPath(); g.arc(S / 2, S / 2, S * 0.3, 0, Math.PI * 2); g.fill(); drawBone(g, S / 2, S / 2, S * 0.5, '#fff6e2'); }
      } else if (type === 'k') {
        edge('#ffc83d', '#c48a00');
        g.fillStyle = '#e63946'; g.fillRect(S * 0.42, 0, S * 0.16, S); g.fillRect(0, S * 0.42, S, S * 0.16);
        g.strokeStyle = '#fff3c4'; g.lineWidth = 7; g.beginPath(); g.arc(S / 2, S / 2, S * 0.2, 0, Math.PI * 2); g.stroke();
      } else if (type === 'l') {
        edge('#4db8ff', '#1f6fb3');
        drawPaw(g, S / 2, S / 2, S * 0.62, '#ffffff');
      } else if (type === 't') {
        edge('#a8ecff', '#3aa6d0');
        g.fillStyle = 'rgba(255,255,255,.85)';
        [[0.22, 0.25, 0.09], [0.78, 0.22, 0.07], [0.2, 0.78, 0.06], [0.8, 0.8, 0.1]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x * S, y * S, r * S, 0, Math.PI * 2); g.fill(); });
        g.fillStyle = '#ffd23f'; g.beginPath(); g.ellipse(S * 0.52, S * 0.6, S * 0.22, S * 0.15, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(S * 0.36, S * 0.42, S * 0.12, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ff8c1a'; g.beginPath(); g.moveTo(S * 0.24, S * 0.42); g.lineTo(S * 0.15, S * 0.46); g.lineTo(S * 0.25, S * 0.48); g.fill();
        g.fillStyle = '#222'; g.beginPath(); g.arc(S * 0.34, S * 0.4, S * 0.022, 0, Math.PI * 2); g.fill();
      } else if (type === 'i') {
        edge('#8d97a5', '#4f5866');
        g.strokeStyle = '#6b7482'; g.lineWidth = 9;
        g.beginPath(); g.moveTo(14, 14); g.lineTo(S - 14, S - 14); g.moveTo(S - 14, 14); g.lineTo(14, S - 14); g.stroke();
        g.fillStyle = '#c7ced8';
        [[16, 16], [S - 16, 16], [16, S - 16], [S - 16, S - 16]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); });
      }
    });
    return TEX[type];
  };
  PG.textTex = (function () {
    const cache = {};
    return function (text, color, stroke, big) {
      const key = text + '|' + color + '|' + (big ? 1 : 0);
      if (cache[key]) return cache[key];
      const cv = document.createElement('canvas');
      const fs = big ? 72 : 48;
      const g0 = cv.getContext('2d');
      g0.font = fs + 'px "Lilita One", "Arial Black", sans-serif';
      const w = Math.ceil(g0.measureText(text).width) + 28;
      cv.width = w; cv.height = Math.ceil(fs * 1.45);
      const g = cv.getContext('2d');
      g.font = fs + 'px "Lilita One", "Arial Black", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = big ? 12 : 9; g.strokeStyle = stroke || '#1b1320';
      g.strokeText(text, w / 2, cv.height / 2);
      g.fillStyle = color || '#ffffff';
      g.fillText(text, w / 2, cv.height / 2);
      const t = new T.CanvasTexture(cv);
      t.userData = { aspect: w / cv.height };
      cache[key] = t;
      return t;
    };
  })();

  /* ---------------- o pinscher ---------------- */
  PG.COATS = {
    classico: { name: 'Preto e fogo', main: 0x221c24, tan: 0xc8743a },
    chocolate: { name: 'Chocolate', main: 0x5b3421, tan: 0xd99357 },
    ruivo: { name: 'Ruivo', main: 0xa5502a, tan: 0xe19a62 },
    azulado: { name: 'Azulado', main: 0x55607a, tan: 0xcf9e6c },
    malhado: { name: 'Branco e preto', main: 0xf2eee7, tan: 0xf2eee7, ear: 0x221c24, saddle: 0x221c24, patch: 0x221c24, cheek: 0xc8743a, brow: 0xc8743a, sw: [0x221c24, 0xc8743a] },
    caramelo: { name: 'Branco e caramelo', main: 0xf2eee7, tan: 0xf2eee7, ear: 0xd08a45, saddle: 0xd08a45, patch: 0xd08a45, cheek: 0xd08a45, brow: 0xd08a45, sw: [0xd08a45, 0xf2eee7] },
  };
  PG.coatSwatch = (k) => { const c = PG.COATS[k] || PG.COATS.classico; return c.sw || [c.main, c.tan]; };
  PG.COLLARS = [0xe63946, 0x22b8c8];

  PG.makeDog = function (coatKey, collarColor, acc) {
    const coat = PG.COATS[coatKey] || PG.COATS.classico;
    const root = new T.Group();
    const body = new T.Group();
    root.add(body);
    const m = new Merge();
    m.sph(coat.main, 0, 0.42, 0.03, 0.19, 0.17, 0.31);
    if (coat.saddle) m.sph(coat.saddle, 0, 0.475, 0.09, 0.172, 0.128, 0.24);
    m.sph(coat.tan, 0, 0.34, -0.18, 0.13, 0.12, 0.13);
    m.sph(coat.tan, 0, 0.3, 0.05, 0.12, 0.08, 0.2);
    m.cyl(coat.main, 0, 0.55, -0.22, 0.085, 0.24, -0.62, 0, 0);
    m.sph(coat.tan, 0, 0.5, -0.27, 0.07, 0.07, 0.05);
    body.add(m.mesh());

    const head = new T.Group();
    head.position.set(0, 0.69, -0.31);
    body.add(head);
    const h = new Merge();
    h.sph(coat.main, 0, 0, 0, 0.145, 0.135, 0.155);
    if (coat.patch) h.sph(coat.patch, -0.07, 0.04, -0.085, 0.07, 0.066, 0.06);
    h.box(coat.tan, 0, -0.045, -0.15, 0.1, 0.075, 0.15);
    h.sph(coat.tan, 0, -0.03, -0.2, 0.055, 0.045, 0.06);
    h.sph(0x15101a, 0, -0.012, -0.252, 0.032, 0.026, 0.024);
    h.sph(0xffffff, -0.066, 0.036, -0.112, 0.045, 0.05, 0.036);
    h.sph(0xffffff, 0.066, 0.036, -0.112, 0.045, 0.05, 0.036);
    h.sph(0x17121c, -0.069, 0.034, -0.142, 0.026, 0.03, 0.012);
    h.sph(0x17121c, 0.069, 0.034, -0.142, 0.026, 0.03, 0.012);
    h.sph(0xffffff, -0.062, 0.048, -0.153, 0.009);
    h.sph(0xffffff, 0.076, 0.048, -0.153, 0.009);
    h.sph(coat.brow || coat.tan, -0.062, 0.094, -0.1, 0.024, 0.014, 0.015);
    h.sph(coat.brow || coat.tan, 0.062, 0.094, -0.1, 0.024, 0.014, 0.015);
    h.sph(coat.cheek || coat.tan, -0.1, -0.05, -0.08, 0.045, 0.043, 0.052);
    h.sph(coat.cheek || coat.tan, 0.1, -0.05, -0.08, 0.045, 0.043, 0.052);
    h.box(0x7a1d2a, 0, -0.088, -0.15, 0.07, 0.02, 0.09);
    head.add(h.mesh());

    const em = new Merge();
    em.cone(coat.ear || coat.main, 0, 0.11, 0, 0.065, 0.24, 0, Math.PI / 4, 0, 'cone4');
    em.cone(0xe8a0a0, 0, 0.1, -0.02, 0.035, 0.16, 0, Math.PI / 4, 0, 'cone4');
    const earGeo = em.geo();
    const earL = new T.Mesh(earGeo, MAT.vc);
    earL.position.set(-0.085, 0.09, 0.02); earL.rotation.set(0.05, 0.15, 0.34);
    const earR = new T.Mesh(earGeo, MAT.vc);
    earR.position.set(0.085, 0.09, 0.02); earR.rotation.set(0.05, -0.15, -0.34);
    head.add(earL, earR);

    const jaw = new T.Group();
    jaw.position.set(0, -0.075, -0.09);
    const jm = new Merge();
    jm.box(coat.tan, 0, -0.012, -0.065, 0.085, 0.032, 0.13);
    jm.box(0xff7c8a, 0, 0.006, -0.08, 0.05, 0.01, 0.07);
    jaw.add(jm.mesh());
    head.add(jaw);

    const legGeo = (() => {
      const l = new Merge();
      l.cyl(coat.main, 0, -0.085, 0, 0.042, 0.18, 0, 0, 0, 'cylT');
      l.cyl(coat.tan, 0, -0.24, 0, 0.032, 0.16);
      l.sph(coat.tan, 0, -0.325, -0.012, 0.042, 0.028, 0.054);
      return l.geo();
    })();
    const legs = [];
    [[-1, -0.17], [1, -0.17], [-1, 0.2], [1, 0.2]].forEach(([sx, z]) => {
      const g = new T.Group();
      g.position.set(sx * 0.095, 0.335, z);
      g.add(new T.Mesh(legGeo, MAT.vc));
      body.add(g);
      legs.push(g);
    });
    const tail = new T.Group();
    tail.position.set(0, 0.52, 0.3);
    const tm = new Merge();
    tm.cyl(coat.main, 0, 0.085, 0, 0.026, 0.17, 0, 0, 0, 'cylT');
    tail.add(tm.mesh());
    tail.rotation.x = -0.55;
    body.add(tail);

    const collarMat = new T.MeshLambertMaterial({ color: collarColor != null ? collarColor : 0xe63946, emissive: 0x000000 });
    const collar = new T.Mesh(new T.TorusGeometry(0.098, 0.03, 6, 16), collarMat);
    collar.position.set(0, 0.6, -0.26);
    collar.rotation.set(Math.PI / 2 - 0.62, 0, 0);
    const tag = new T.Mesh(BASE.cyl, MAT.gold);
    tag.scale.set(0.035, 0.012, 0.035);
    tag.position.set(0, -0.11, 0.0);
    tag.rotation.x = Math.PI / 2;
    collar.add(tag);
    body.add(collar);

    const aura = new T.Mesh(new T.SphereGeometry(0.62, 16, 12), new T.MeshBasicMaterial({ color: 0xffd04d, transparent: true, opacity: 0.0, depthWrite: false, blending: T.AdditiveBlending }));
    aura.position.y = 0.45;
    aura.visible = false;
    root.add(aura);

    root.userData = { body, head, earL, earR, jaw, legs, tail, collar, collarMat, baseCollar: collarColor != null ? collarColor : 0xe63946, aura, phase: 0 };
    if (acc) PG.setAccessory(root, acc);
    return root;
  };

  /* ---------- acessórios (prêmios dos tesouros) ---------- */
  PG.ACCS = [
    { id: 'laco', name: 'Laço vermelho', lvl: '1-1' },
    { id: 'touca', name: 'Touca de banho', lvl: '1-2' },
    { id: 'oculos', name: 'Óculos escuros', lvl: '1-B' },
    { id: 'bandana', name: 'Bandana', lvl: '2-1' },
    { id: 'palha', name: 'Chapéu de palha', lvl: '2-2' },
    { id: 'coroa', name: 'Coroa', lvl: '2-B' },
    { id: 'bone', name: 'Boné', lvl: '3-1' },
    { id: 'capacete', name: 'Capacete de obra', lvl: '3-2' },
    { id: 'cartola', name: 'Cartola do Barão', lvl: '3-B' },
  ];
  PG.accByLevel = (lvl) => PG.ACCS.find((a) => a.lvl === lvl);
  function accMesh(id) {
    const m = new Merge();
    if (id === 'laco') {
      m.at(-0.07, 0.135, -0.02, 0, 1.15);
      m.sph(0xe63946, -0.05, 0, 0, 0.055, 0.04, 0.024, 0, 0, 0.35);
      m.sph(0xe63946, 0.05, 0, 0, 0.055, 0.04, 0.024, 0, 0, -0.35);
      m.sph(0xb3202d, 0, 0, 0, 0.026);
      m.reset();
    } else if (id === 'touca') {
      m.sph(0x9fd8ff, 0, 0.07, 0.01, 0.152, 0.095, 0.162);
      m.tor(0xffffff, 0, 0.055, 0.01, 0.15, Math.PI / 2, 0, 0, 0.6);
      [[0.05, 0.13, -0.06], [-0.07, 0.12, 0.04], [0.06, 0.11, 0.07]].forEach(([x, y, z]) => m.sph(0xffffff, x, y, z, 0.018));
    } else if (id === 'oculos') {
      m.box(0x14141c, -0.065, 0.036, -0.158, 0.078, 0.052, 0.016);
      m.box(0x14141c, 0.065, 0.036, -0.158, 0.078, 0.052, 0.016);
      m.box(0x14141c, 0, 0.047, -0.16, 0.06, 0.012, 0.012);
      m.box(0x14141c, -0.118, 0.045, -0.1, 0.008, 0.012, 0.12);
      m.box(0x14141c, 0.118, 0.045, -0.1, 0.008, 0.012, 0.12);
      m.box(0x6a6a8a, -0.08, 0.05, -0.167, 0.02, 0.01, 0.004);
    } else if (id === 'palha') {
      m.at(0, 0, 0.01, 0, 1);
      m.cyl(0xe8c76a, 0, 0.14, 0, 0.23, 0.014, -0.15, 0, 0);
      m.cyl(0xdcb757, 0, 0.19, 0.008, 0.1, 0.085, -0.15, 0, 0);
      m.cyl(0xe63946, 0, 0.165, 0.004, 0.103, 0.026, -0.15, 0, 0);
      m.reset();
    } else if (id === 'coroa') {
      m.cyl(0xffc83d, 0, 0.165, 0, 0.088, 0.06);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; m.cone(0xffc83d, Math.cos(a) * 0.075, 0.215, Math.sin(a) * 0.075, 0.022, 0.05); }
      m.sph(0xe63946, 0, 0.17, -0.09, 0.016);
      m.sph(0x2a9df4, 0.06, 0.17, -0.065, 0.013);
      m.sph(0x2a9df4, -0.06, 0.17, -0.065, 0.013);
    } else if (id === 'bone') {
      m.sph(0x2a6fdb, 0, 0.095, 0.01, 0.138, 0.085, 0.148);
      m.box(0x2a6fdb, 0, 0.1, -0.16, 0.15, 0.012, 0.11, -0.12, 0, 0);
      m.sph(0xffffff, 0, 0.18, 0.01, 0.018);
      m.box(0xffffff, 0, 0.13, -0.13, 0.05, 0.03, 0.005, -0.5, 0, 0);
    } else if (id === 'capacete') {
      m.sph(0xffc83d, 0, 0.085, 0.01, 0.152, 0.105, 0.162);
      m.cyl(0xf2b51c, 0, 0.075, 0.01, 0.172, 0.014);
      m.box(0xf2b51c, 0, 0.17, 0.01, 0.02, 0.03, 0.26);
      m.cyl(0xffffff, 0, 0.12, -0.15, 0.024, 0.02, Math.PI / 2, 0, 0);
    } else if (id === 'cartola') {
      m.at(0.02, 0, 0, 0, 1);
      m.cyl(0x1b1420, 0, 0.15, 0, 0.17, 0.016, 0, 0, -0.18);
      m.cyl(0x1b1420, 0.03, 0.27, 0, 0.1, 0.22, 0, 0, -0.18);
      m.cyl(0x8a2be2, 0.014, 0.185, 0, 0.103, 0.03, 0, 0, -0.18);
      m.reset();
    }
    return m.empty ? null : m.mesh();
  }
  PG.setAccessory = function (dog, id) {
    const u = dog.userData;
    if (u.acc) { u.acc.parent.remove(u.acc); u.acc = null; }
    if (!id) return;
    if (id === 'bandana') {
      const m = new Merge();
      m.tor(0xd62f2f, 0, 0.58, -0.25, 0.104, Math.PI / 2 - 0.62, 0, 0, 1.3);
      m.cone(0xd62f2f, 0, 0.47, -0.355, 0.12, 0.16, Math.PI - 0.35, Math.PI / 4, 0, 'cone4');
      [[0.03, 0.5, -0.38], [-0.04, 0.46, -0.37], [0.0, 0.42, -0.35]].forEach(([x, y, z]) => m.sph(0xffffff, x, y, z, 0.012));
      u.acc = m.mesh();
      u.body.add(u.acc);
      return;
    }
    const mesh = accMesh(id);
    if (!mesh) return;
    u.acc = mesh;
    u.head.add(mesh);
  };

  PG.makeMound = function () {
    const g = new T.Group();
    const m = new Merge();
    m.sph(0x8a5a33, 0, 0.02, 0, 0.36, 0.15, 0.34, 0, 0, 0, true);
    m.sph(0x7a4d2a, 0.22, 0.03, 0.15, 0.1, 0.07, 0.1, 0, 0, 0, true);
    m.sph(0x9a6a40, -0.2, 0.03, -0.14, 0.09, 0.06, 0.09, 0, 0, 0, true);
    m.box(0x4a2c16, 0, 0.165, 0, 0.32, 0.012, 0.05, 0, Math.PI / 4, 0);
    m.box(0x4a2c16, 0, 0.165, 0, 0.32, 0.012, 0.05, 0, -Math.PI / 4, 0);
    g.add(m.mesh());
    const hole = new Merge();
    hole.cyl(0x2a1a10, 0, 0.012, 0, 0.26, 0.02);
    hole.sph(0x8a5a33, 0.38, 0.04, 0.1, 0.16, 0.1, 0.14, 0, 0, 0, true);
    const hm = hole.mesh();
    hm.visible = false;
    g.add(hm);
    g.userData = { mound: g.children[0], hole: hm };
    return g;
  };

  PG.makeChest = function () {
    const g = new T.Group();
    const m = new Merge();
    m.box(0x8a5a2b, 0, 0.13, 0, 0.44, 0.26, 0.3);
    m.box(0xffc83d, 0, 0.13, 0, 0.45, 0.04, 0.31);
    m.box(0xffc83d, -0.18, 0.13, 0, 0.04, 0.27, 0.31);
    m.box(0xffc83d, 0.18, 0.13, 0, 0.04, 0.27, 0.31);
    m.box(0xffc83d, 0, 0.2, -0.16, 0.06, 0.07, 0.02);
    g.add(m.mesh());
    const lid = new T.Group();
    lid.position.set(0, 0.26, 0.15);
    const l = new Merge();
    l.box(0x9a6a35, 0, 0.05, -0.15, 0.44, 0.1, 0.3);
    l.box(0xffc83d, 0, 0.05, -0.15, 0.45, 0.03, 0.31);
    lid.add(l.mesh());
    g.add(lid);
    const glow = new T.Mesh(new T.SphereGeometry(0.32, 12, 10), new T.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
    glow.position.y = 0.3;
    g.add(glow);
    g.userData = { lid, glow };
    return g;
  };

  const _gold = new T.Color(0xffc83d);
  PG.animateDog = function (dog, a, dt) {
    const u = dog.userData;
    const run = PG.clamp(a.run || 0, 0, 1.4);
    u.phase += dt * (5 + run * 13) * (run > 0.05 ? 1 : 0);
    const ph = u.phase;
    const sw = Math.sin(ph) * 0.85 * Math.min(1, run * 1.4);
    if (a.air) {
      const tuck = a.vy > 0 ? 0.7 : 0.35;
      u.legs[0].rotation.x = PG.damp(u.legs[0].rotation.x, -tuck, 18, dt);
      u.legs[1].rotation.x = PG.damp(u.legs[1].rotation.x, -tuck, 18, dt);
      u.legs[2].rotation.x = PG.damp(u.legs[2].rotation.x, tuck, 18, dt);
      u.legs[3].rotation.x = PG.damp(u.legs[3].rotation.x, tuck, 18, dt);
    } else {
      u.legs[0].rotation.x = sw;
      u.legs[3].rotation.x = sw;
      u.legs[1].rotation.x = -sw;
      u.legs[2].rotation.x = -sw;
    }
    let bx = 0, by = Math.abs(Math.sin(ph)) * 0.035 * Math.min(1, run * 1.5), bz = 0, rz = 0;
    if (!a.air && run < 0.05 && a.idle > 1.2) {
      const k = Math.min(1, (a.idle - 1.2) * 1.5);
      bx = (Math.random() - 0.5) * 0.018 * k;
      by += (Math.random() - 0.5) * 0.01 * k;
      rz = (Math.random() - 0.5) * 0.05 * k;
      u.earL.rotation.z = 0.34 + (Math.random() - 0.5) * 0.14 * k;
      u.earR.rotation.z = -0.34 + (Math.random() - 0.5) * 0.14 * k;
    } else {
      u.earL.rotation.z = PG.damp(u.earL.rotation.z, a.air ? 0.6 : 0.34, 12, dt);
      u.earR.rotation.z = PG.damp(u.earR.rotation.z, a.air ? -0.6 : -0.34, 12, dt);
    }
    u.body.position.set(bx, by, bz);
    u.body.rotation.z = rz;
    u.body.rotation.x = a.air ? PG.clamp(-a.vy * 0.03, -0.35, 0.35) : 0;
    if (a.pound) { u.body.rotation.x = 0.5; }
    if (a.pee > 0) {
      const k = Math.min(1, a.pee * 5);
      u.legs[3].rotation.x = 0;
      u.legs[3].rotation.z = 1.15 * k;
      u.body.rotation.z = -0.12 * k;
      u.earL.rotation.z = 0.5; u.earR.rotation.z = -0.5;
    } else u.legs[3].rotation.z = 0;
    if (a.dig > 0) {
      const w = Math.sin(a.t * 32) * 0.9;
      u.legs[0].rotation.x = -0.7 + w;
      u.legs[1].rotation.x = -0.7 - w;
      u.body.rotation.x = -0.32;
    }
    const bk = a.bark > 0 ? Math.sin(Math.min(1, a.bark / 0.3) * Math.PI) : 0;
    u.jaw.rotation.x = bk * 0.65;
    u.head.rotation.x = -bk * 0.25 + (a.air ? -0.1 : 0);
    u.tail.rotation.z = Math.sin(a.t * (run > 0.1 || a.dig > 0 ? 22 : 9)) * 0.55;
    // rosnado: cabeça baixa, dentes à mostra, orelhas pra trás e o corpo tremendo
    const gr = a.growl > 0 ? Math.min(1, a.growl * 4) : 0;
    if (gr > 0) {
      u.jaw.rotation.x = 0.3 + Math.sin(a.t * 46) * 0.07;
      u.head.rotation.x = 0.3 * gr;
      u.body.position.y -= 0.035 * gr;
      u.body.rotation.z += (Math.random() - 0.5) * 0.07 * gr;
    }
    // mordida: boca bem aberta e o corpo vai pra frente
    const bt = a.bite > 0 ? Math.sin(Math.min(1, a.bite / 0.32) * Math.PI) : 0;
    if (bt > 0) { u.jaw.rotation.x = bt * 0.95; u.head.rotation.x = -0.12 - bt * 0.22; u.body.position.z = -bt * 0.1; }
    const back = gr > 0 || a.scared > 0;
    u.earL.rotation.x = PG.damp(u.earL.rotation.x, back ? 1.0 : 0.05, 14, dt);
    u.earR.rotation.x = PG.damp(u.earR.rotation.x, back ? 1.0 : 0.05, 14, dt);
    u.tail.rotation.x = PG.damp(u.tail.rotation.x, a.scared > 0 ? 2.0 : -0.55, 10, dt);
    const lvl = a.collar || 0;
    if (a.fury) {
      u.collarMat.color.copy(_gold);
      u.collarMat.emissive.setRGB(0.9, 0.6, 0.0);
      u.aura.visible = true;
      u.aura.material.opacity = 0.22 + Math.sin(a.t * 18) * 0.08;
      u.aura.scale.setScalar(1 + Math.sin(a.t * 9) * 0.08);
      dog.scale.setScalar((u.baseScale || 1) * 1.18);
    } else {
      dog.scale.setScalar(u.baseScale || 1);
      if (lvl > 0) {
        u.collarMat.color.copy(_gold);
        const glow = lvl >= 2 ? 0.45 + Math.sin(a.t * 6) * 0.2 : 0.25;
        u.collarMat.emissive.setRGB(glow, glow * 0.65, 0);
        u.aura.visible = lvl >= 2;
        u.aura.material.opacity = 0.08;
        u.aura.scale.setScalar(0.8);
      } else {
        u.collarMat.color.setHex(u.baseCollar);
        u.collarMat.emissive.setRGB(0, 0, 0);
        u.aura.visible = false;
      }
    }
  };

  PG.makeShadow = function (r) {
    const s = new T.Mesh(new T.CircleGeometry(r || 0.34, 18), MAT.shadow);
    s.rotation.x = -Math.PI / 2;
    s.renderOrder = 1;
    return s;
  };

  /* ---------------- coletáveis e objetos ---------------- */
  PG.boneGeo = (function () {
    const m = new Merge();
    m.cyl(0xfbf1dc, 0, 0, 0, 0.055, 0.34, 0, 0, Math.PI / 2, 'cyl6');
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sy]) => m.sph(0xfbf1dc, sx * 0.17, sy * 0.05, 0, 0.07, 0.07, 0.07, 0, 0, 0, true));
    return m.geo();
  })();
  PG.goldBoneGeo = (function () {
    const m = new Merge();
    m.cyl(0xffcf3d, 0, 0, 0, 0.06, 0.38, 0, 0, Math.PI / 2, 'cyl6');
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sy]) => m.sph(0xffcf3d, sx * 0.19, sy * 0.055, 0, 0.08, 0.08, 0.08, 0, 0, 0, true));
    return m.geo();
  })();

  PG.makeCollarPickup = function () {
    const g = new T.Group();
    const ring = new T.Mesh(new T.TorusGeometry(0.22, 0.06, 8, 20), MAT.gold);
    const tag = new T.Mesh(BASE.cyl, MAT.gold);
    tag.scale.set(0.07, 0.02, 0.07); tag.rotation.x = Math.PI / 2; tag.position.y = -0.27;
    ring.add(tag);
    g.add(ring);
    const glow = new T.Mesh(new T.SphereGeometry(0.4, 12, 10), new T.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.25, depthWrite: false, blending: T.AdditiveBlending }));
    g.add(glow);
    return g;
  };

  PG.makeHydrant = function () {
    const g = new T.Group();
    const m = new Merge();
    m.cyl(0xd62f2f, 0, 0.04, 0, 0.24, 0.08);
    m.cyl(0xe63946, 0, 0.32, 0, 0.16, 0.5);
    m.sph(0xe63946, 0, 0.58, 0, 0.17, 0.12, 0.17);
    m.cyl(0xc42b37, 0, 0.7, 0, 0.05, 0.08);
    m.cyl(0xc42b37, -0.19, 0.4, 0, 0.07, 0.12, 0, 0, Math.PI / 2);
    m.cyl(0xc42b37, 0.19, 0.4, 0, 0.07, 0.12, 0, 0, Math.PI / 2);
    m.cyl(0xffe066, 0, 0.47, 0, 0.165, 0.04);
    g.add(m.mesh());
    const f = new Merge();
    f.cyl(0xffffff, 0, 0.45, 0, 0.015, 0.9);
    f.box(0xffc83d, 0.16, 0.78, 0, 0.3, 0.2, 0.02);
    const flag = f.mesh();
    flag.position.y = 0.3;
    flag.visible = false;
    g.add(flag);
    g.userData.flag = flag;
    return g;
  };

  PG.makeTrampoline = function () {
    const g = new T.Group();
    const m = new Merge();
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => m.cyl(0x555a66, sx * 0.3, 0.1, sz * 0.3, 0.03, 0.2));
    m.cyl(0xe63946, 0, 0.22, 0, 0.45, 0.07);
    g.add(m.mesh());
    const pad = new Merge();
    pad.cyl(0x2b2d42, 0, 0, 0, 0.38, 0.04);
    pad.cyl(0xffc83d, 0, 0.025, 0, 0.14, 0.01);
    const p = pad.mesh();
    p.position.y = 0.26;
    g.add(p);
    g.userData.pad = p;
    return g;
  };

  PG.makePlatform = function (top, edge) {
    const m = new Merge();
    m.box(edge, 0, -0.17, 0, 1.8, 0.3, 1.6);
    m.box(top, 0, -0.01, 0, 1.7, 0.04, 1.5);
    m.box(0xffc83d, -0.8, -0.02, 0, 0.08, 0.05, 1.5);
    m.box(0xffc83d, 0.8, -0.02, 0, 0.08, 0.05, 1.5);
    return m.mesh();
  };

  PG.makeCrumble = function (c1, c2) {
    const m = new Merge();
    m.box(c2, 0, -0.35, 0, 0.98, 0.7, 0.98);
    m.box(c1, 0, -0.02, 0, 0.98, 0.06, 0.98);
    m.box(0x5b4a3a, 0.1, 0.012, 0.05, 0.6, 0.02, 0.04, 0, 0.6, 0);
    m.box(0x5b4a3a, -0.15, 0.012, -0.12, 0.4, 0.02, 0.04, 0, -0.9, 0);
    return m.mesh();
  };

  PG.makeCrusher = function () {
    const g = new T.Group();
    const m = new Merge();
    m.box(0x6c7480, 0, 0.4, 0, 0.96, 0.8, 0.96);
    for (let i = 0; i < 5; i++) m.box(i % 2 ? 0x1f1f24 : 0xffc83d, -0.4 + i * 0.2, 0.06, 0, 0.2, 0.12, 0.98, 0, 0, 0);
    m.cyl(0xb8c0cc, 0, 2.6, 0, 0.12, 3.6);
    g.add(m.mesh());
    return g;
  };

  PG.makeGoal = function () {
    const g = new T.Group();
    const m = new Merge();
    m.box(0xc98b52, 0, 0.7, 0, 1.9, 1.4, 1.6);
    m.box(0xb07444, 0, 0.06, 0, 2.0, 0.12, 1.7);
    m.box(0xd23a3a, -0.55, 1.68, 0, 1.25, 0.12, 1.9, 0, 0, 0.62);
    m.box(0xd23a3a, 0.55, 1.68, 0, 1.25, 0.12, 1.9, 0, 0, -0.62);
    m.box(0x2a1b14, 0, 0.55, -0.81, 0.8, 1.0, 0.04);
    m.cyl(0x2a1b14, 0, 1.05, -0.81, 0.4, 0.04, Math.PI / 2, 0, 0);
    m.box(0xfff4e0, 0, 1.55, -0.84, 0.9, 0.3, 0.04);
    g.add(m.mesh());
    const sign = new T.Sprite(new T.SpriteMaterial({ map: PG.textTex('CASINHA', '#ffc83d'), depthWrite: false }));
    const asp = sign.material.map.userData.aspect;
    sign.scale.set(0.5 * asp, 0.5, 1);
    sign.position.set(0, 2.55, 0);
    g.add(sign);
    const glow = new T.Mesh(new T.CylinderGeometry(1.25, 1.25, 3.2, 20, 1, true), new T.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.18, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }));
    glow.position.y = 1.6;
    g.add(glow);
    g.userData.glow = glow;
    return g;
  };

  /* ---------------- inimigos ---------------- */
  PG.makeRat = function () {
    const g = new T.Group();
    const m = new Merge();
    m.sph(0x9aa3ad, 0, 0.19, 0.02, 0.2, 0.16, 0.29);
    m.sph(0xb5bdc7, 0, 0.23, -0.25, 0.13, 0.12, 0.14);
    m.cone(0xffa3b5, 0, 0.21, -0.4, 0.05, 0.1, -Math.PI / 2, 0, 0);
    m.sph(0x2b2b2b, 0, 0.21, -0.45, 0.025);
    m.cyl(0xd9a0aa, -0.09, 0.35, -0.22, 0.075, 0.02, Math.PI / 2 - 0.3, 0, 0.3);
    m.cyl(0xd9a0aa, 0.09, 0.35, -0.22, 0.075, 0.02, Math.PI / 2 - 0.3, 0, -0.3);
    m.sph(0xff2e4a, -0.055, 0.27, -0.34, 0.025);
    m.sph(0xff2e4a, 0.055, 0.27, -0.34, 0.025);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => m.cyl(0x2b2d33, sx * 0.15, 0.05, sz * 0.15, 0.05, 0.04, 0, 0, Math.PI / 2));
    m.cyl(0x7d8590, 0, 0.12, 0.34, 0.015, 0.3, 1.2, 0, 0);
    g.add(m.mesh());
    const k = new Merge();
    k.cyl(0xffc83d, 0, 0.05, 0, 0.02, 0.1);
    k.box(0xffc83d, 0, 0.12, 0, 0.16, 0.06, 0.03);
    const key = k.mesh();
    key.position.set(0, 0.33, 0.08);
    g.add(key);
    g.userData.spin = key;
    return g;
  };

  PG.makeCat = function (fur, belly) {
    const g = new T.Group();
    const m = new Merge();
    fur = fur || 0xf08a2c; belly = belly || 0xfff0dc;
    m.sph(fur, 0, 0.28, 0.05, 0.22, 0.27, 0.22);
    m.sph(belly, 0, 0.27, -0.1, 0.13, 0.2, 0.1);
    m.sph(fur, 0, 0.62, -0.05, 0.17, 0.15, 0.16);
    m.cone(fur, -0.1, 0.78, -0.05, 0.065, 0.13, 0, Math.PI / 4, 0.25, 'cone4');
    m.cone(fur, 0.1, 0.78, -0.05, 0.065, 0.13, 0, Math.PI / 4, -0.25, 'cone4');
    m.sph(belly, 0, 0.57, -0.17, 0.08, 0.06, 0.05);
    m.sph(0xff8fa3, 0, 0.6, -0.215, 0.02);
    m.sph(0xc7f464, -0.06, 0.66, -0.17, 0.035, 0.04, 0.02);
    m.sph(0xc7f464, 0.06, 0.66, -0.17, 0.035, 0.04, 0.02);
    m.box(0x1b1b1b, -0.06, 0.66, -0.185, 0.012, 0.05, 0.01);
    m.box(0x1b1b1b, 0.06, 0.66, -0.185, 0.012, 0.05, 0.01);
    m.box(0x3a2a1a, -0.13, 0.58, -0.19, 0.12, 0.006, 0.006, 0, 0, 0.1);
    m.box(0x3a2a1a, 0.13, 0.58, -0.19, 0.12, 0.006, 0.006, 0, 0, -0.1);
    m.sph(fur, 0.11, 0.07, -0.14, 0.06, 0.05, 0.08);
    m.cyl(fur, 0.0, 0.2, 0.28, 0.035, 0.36, 0.9, 0, 0.4);
    m.cyl(fur, -0.12, 0.38, 0.4, 0.035, 0.26, -0.2, 0, 0.4);
    for (let i = 0; i < 3; i++) m.box(0xc46514, 0, 0.42 + i * 0.1, 0.12, 0.3, 0.03, 0.2);
    g.add(m.mesh());
    const arm = new T.Group();
    arm.position.set(-0.13, 0.38, -0.08);
    const a = new Merge();
    a.cyl(fur, 0, -0.12, 0, 0.045, 0.24);
    a.sph(belly, 0, -0.25, -0.01, 0.055);
    arm.add(a.mesh());
    g.add(arm);
    g.userData.arm = arm;
    return g;
  };

  PG.makePigeon = function () {
    const g = new T.Group();
    const m = new Merge();
    m.sph(0x8a94a6, 0, 0, 0, 0.16, 0.14, 0.24);
    m.sph(0x9aa3b4, 0, 0.12, -0.17, 0.1);
    m.tor(0x5fbf8f, 0, 0.06, -0.15, 0.085, Math.PI / 2 - 0.4, 0, 0, 1.2);
    m.cone(0xff9f43, 0, 0.11, -0.3, 0.025, 0.09, -Math.PI / 2, 0, 0);
    m.sph(0xff5b5b, -0.05, 0.15, -0.24, 0.02);
    m.sph(0xff5b5b, 0.05, 0.15, -0.24, 0.02);
    m.box(0x5c6475, 0, 0.02, 0.27, 0.16, 0.04, 0.14);
    m.cyl(0xff9f43, -0.05, -0.16, 0, 0.012, 0.1);
    m.cyl(0xff9f43, 0.05, -0.16, 0, 0.012, 0.1);
    g.add(m.mesh());
    const wm = new Merge();
    wm.box(0x6d778a, 0.16, 0, 0.02, 0.32, 0.03, 0.2);
    const wg = wm.geo();
    const wl = new T.Group(), wr = new T.Group();
    const wlm = new T.Mesh(wg, MAT.vc); wlm.scale.x = -1;
    wl.add(wlm); wr.add(new T.Mesh(wg, MAT.vc));
    wl.position.set(-0.1, 0.05, 0); wr.position.set(0.1, 0.05, 0);
    g.add(wl, wr);
    g.userData.wings = [wl, wr];
    return g;
  };

  PG.makeVac = function () {
    const g = new T.Group();
    const m = new Merge();
    m.cyl(0x2d2f36, 0, 0.08, 0, 0.36, 0.13);
    m.cyl(0x4a4e5a, 0, 0.15, 0, 0.28, 0.02);
    m.cyl(0x8d96a8, 0, 0.165, 0.05, 0.08, 0.02);
    m.box(0xff3355, 0, 0.12, -0.33, 0.18, 0.04, 0.05);
    g.add(m.mesh());
    const bm = new Merge();
    bm.box(0xcfd6e0, 0, 0, 0, 0.26, 0.01, 0.03);
    bm.box(0xcfd6e0, 0, 0, 0, 0.03, 0.01, 0.26);
    const bg = bm.geo();
    const b1 = new T.Mesh(bg, MAT.vc), b2 = new T.Mesh(bg, MAT.vc);
    b1.position.set(-0.24, 0.02, -0.24); b2.position.set(0.24, 0.02, -0.24);
    g.add(b1, b2);
    g.userData.brushes = [b1, b2];
    return g;
  };

  PG.makeMower = function (scale) {
    const g = new T.Group();
    const m = new Merge();
    m.box(0xd62828, 0, 0.42, 0, 1.0, 0.36, 0.8);
    m.box(0x2b2d33, 0, 0.18, 0, 1.06, 0.14, 0.86);
    m.box(0x9aa3ad, 0, 0.7, 0.05, 0.5, 0.24, 0.4);
    m.cyl(0x4b4f5a, 0, 0.86, 0.05, 0.12, 0.1);
    m.box(0xffc83d, 0, 0.45, -0.41, 0.6, 0.1, 0.02);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => m.cyl(0x1d1d22, sx * 0.48, 0.15, sz * 0.32, 0.15, 0.1, 0, 0, Math.PI / 2));
    m.cyl(0x3a3d46, -0.3, 0.95, 0.65, 0.03, 0.9, -0.75, 0, 0);
    m.cyl(0x3a3d46, 0.3, 0.95, 0.65, 0.03, 0.9, -0.75, 0, 0);
    m.cyl(0x3a3d46, 0, 1.3, 0.95, 0.03, 0.64, 0, 0, Math.PI / 2);
    g.add(m.mesh());
    if (scale) g.scale.setScalar(scale);
    return g;
  };

  PG.makeYarn = function () {
    const m = new Merge();
    m.sph(0xe85d9e, 0, 0, 0, 0.3);
    m.tor(0xc23a7e, 0, 0, 0, 0.29, 0, 0, 0.3, 0.35);
    m.tor(0xc23a7e, 0, 0, 0, 0.29, Math.PI / 2, 0.5, 0, 0.35);
    m.tor(0xf590c0, 0, 0, 0, 0.3, 0.8, 1.2, 0, 0.3);
    return m.mesh();
  };

  PG.makeSprinkler = function () {
    const g = new T.Group();
    const m = new Merge();
    m.cyl(0x2f8f4e, 0, 0.06, 0, 0.18, 0.12);
    m.cyl(0x9aa3ad, 0, 0.18, 0, 0.05, 0.16);
    m.sph(0xb5bdc7, 0, 0.27, 0, 0.07);
    g.add(m.mesh());
    const water = new T.Mesh(new T.CylinderGeometry(0.22, 0.12, 2.2, 10, 1, true), new T.MeshBasicMaterial({ color: 0x9be3ff, transparent: true, opacity: 0.55, depthWrite: false, side: T.DoubleSide }));
    water.position.y = 1.35;
    water.visible = false;
    g.add(water);
    g.userData.water = water;
    return g;
  };

  /* ---------------- agility em dupla ---------------- */
  // asas: as cercas baixas dos lados de cada obstáculo, de x0 até a borda da pista
  function wings(m, x0, z, col) {
    for (const sx of [-1, 1]) {
      const a = sx * x0, b = sx * 3.45, cx = (a + b) / 2, w = Math.abs(b - a);
      m.box(0xffffff, cx, 0.86, z, w, 0.08, 0.08);
      m.box(0xffffff, cx, 0.12, z, w, 0.06, 0.06);
      const n = Math.max(2, Math.floor(w / 0.33));
      for (let k = 0; k < n; k++) m.box(k % 2 ? col : 0xffffff, a + sx * (0.17 + k * (w - 0.2) / n), 0.5, z, 0.18, 0.68, 0.05);
      m.box(0xffffff, b, 0.45, z, 0.09, 0.9, 0.09);
      m.box(0xffffff, a, 0.45, z, 0.09, 0.9, 0.09);
    }
  }
  PG.makeHurdle = function () {
    const g = new T.Group();
    const m = new Merge();
    for (const sx of [-1, 1]) {
      m.box(0xffffff, sx * 1.05, 0.55, 0, 0.1, 1.1, 0.1);
      for (let i = 0; i < 4; i++) m.box(0x2a6fdb, sx * 1.05, 0.14 + i * 0.27, 0, 0.115, 0.1, 0.115);
      m.box(0xd9dde6, sx * 1.05, 0.02, 0, 0.36, 0.04, 0.5);
      m.box(0x1b1320, sx * 0.98, 0.53, 0, 0.05, 0.05, 0.09);
    }
    wings(m, 1.12, 0, 0xe63946);
    g.add(m.mesh());
    const b = new Merge();
    for (let i = 0; i < 6; i++) b.cyl(i % 2 ? 0xffffff : 0xe63946, -0.875 + i * 0.35, 0, 0, 0.045, 0.35, 0, 0, Math.PI / 2);
    const bar = b.mesh();
    bar.position.y = 0.58;
    g.add(bar);
    g.userData = { bar };
    return g;
  };
  PG.makeTire = function () {
    const g = new T.Group();
    const m = new Merge();
    for (const sx of [-1, 1]) {
      m.box(0xffffff, sx * 0.95, 1.12, 0, 0.1, 2.24, 0.1);
      m.box(0x22b8c8, sx * 0.95, 1.6, 0, 0.115, 0.12, 0.115);
      m.box(0x22b8c8, sx * 0.95, 0.6, 0, 0.115, 0.12, 0.115);
      m.box(0xd9dde6, sx * 0.95, 0.03, 0, 0.3, 0.06, 0.8);
      m.box(0xb8c0cc, sx * 0.84, 1.1, 0, 0.14, 0.03, 0.03);
      for (let i = 0; i < 4; i++) m.sph(0xb8c0cc, sx * 0.4, 2.1 - i * 0.13, 0, 0.03, 0.05, 0.03);
    }
    m.box(0xffffff, 0, 2.22, 0, 2.0, 0.1, 0.1);
    m.tor(0x1f1f24, 0, 1.1, 0, 0.62);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; m.box(0xffc83d, Math.cos(a) * 0.62, 1.1 + Math.sin(a) * 0.62, 0, 0.33, 0.08, 0.33, 0, 0, a); }
    wings(m, 1.02, 0, 0x22b8c8);
    g.add(m.mesh());
    return g;
  };
  let tunnelTex = null;
  PG.makeTunnel = function (len) {
    const g = new T.Group();
    if (!tunnelTex) {
      tunnelTex = canvasTex(64, (c, S) => {
        for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffc83d' : '#2a6fdb'; c.fillRect(0, (i * S) / 8, S, S / 8); }
      });
      tunnelTex.wrapS = tunnelTex.wrapT = T.RepeatWrapping;
      tunnelTex.repeat.set(3, Math.max(1, Math.round(len)));
    }
    const tube = new T.Mesh(new T.CylinderGeometry(0.58, 0.58, len, 18, 1, true), new T.MeshLambertMaterial({ map: tunnelTex, transparent: true, opacity: 0.5, side: T.DoubleSide, depthWrite: false }));
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.5, -len / 2);
    tube.renderOrder = 3;
    g.add(tube);
    const m = new Merge();
    m.tor(0x1b4fa8, 0, 0.5, 0, 0.58, 0, 0, 0, 0.5);
    m.tor(0x1b4fa8, 0, 0.5, -len, 0.58, 0, 0, 0, 0.5);
    for (let z = 0.5; z < len; z += 1.2) for (const sx of [-1, 1]) m.box(0xc9b07a, sx * 0.66, 0.1, -z, 0.22, 0.2, 0.36);
    wings(m, 0.7, 0, 0x2a6fdb);
    g.add(m.mesh());
    return g;
  };
  PG.makeWeave = function (n, sp) {
    const m = new Merge();
    m.box(0xd9dde6, 0, 0.02, -((n - 1) * sp) / 2, 0.18, 0.04, (n - 1) * sp + 0.6);
    for (let i = 0; i < n; i++) {
      const z = -i * sp;
      m.cyl(0xffffff, 0, 0.55, z, 0.045, 1.1);
      for (let k = 0; k < 4; k++) m.cyl(i % 2 ? 0x2a6fdb : 0xe63946, 0, 0.2 + k * 0.27, z, 0.05, 0.1);
      m.sph(0xffc83d, 0, 1.13, z, 0.065);
    }
    return m.mesh();
  };
  // prancha inclinada: de (z0, h0) até (z1, h1), com faixa amarela de contato nas pontas no chão
  function plank(m, z0, h0, z1, h1, W, col, contactStart, contactEnd) {
    const dz = z0 - z1, dh = h1 - h0, len = Math.hypot(dz, dh), ang = Math.atan2(dh, dz);
    const zc = (z0 + z1) / 2, yc = (h0 + h1) / 2;
    m.box(col, 0, yc - 0.045, zc, W, 0.09, len, ang, 0, 0);
    const dirz = -dz / len, diry = dh / len;
    const seg = (from, to, c) => { const a = (from + to) / 2; m.box(c, 0, h0 + diry * a - 0.04, z0 + dirz * a, W + 0.01, 0.092, to - from, ang, 0, 0); };
    if (contactStart) seg(0, Math.min(0.9, len), 0xffc83d);
    if (contactEnd) seg(Math.max(0, len - 0.9), len, 0xffc83d);
    for (let a = 0.3; a < len - 0.1; a += 0.32) m.box(0x6a4a2e, 0, h0 + diry * a + 0.005, z0 + dirz * a, W - 0.06, 0.03, 0.035, ang, 0, 0);
  }
  PG.plankInto = plank;
  PG.makeAFrame = function (L, H, W) {
    const m = new Merge();
    plank(m, 0, 0, -L, H, W, 0x2a9d8f, true, false);
    plank(m, -L, H, -2 * L, 0, W, 0x2a9d8f, false, true);
    for (const sx of [-1, 1]) {
      m.box(0x8a5a33, sx * (W / 2 - 0.05), H / 2, -L, 0.08, H, 0.08);
      m.box(0x8a5a33, sx * (W / 2 - 0.05), H * 0.45, -L, 0.06, 0.06, L * 1.1);
    }
    m.box(0xe63946, 0, H + 0.02, -L, W + 0.04, 0.06, 0.12);
    return m.mesh();
  };
  PG.makeSeesaw = function (L, W, ph) {
    const g = new T.Group();
    const m = new Merge();
    m.box(0x8a5a33, 0, ph / 2, 0, 0.5, ph, 0.12, 0, 0, 0);
    m.box(0x6a4a2e, 0, 0.03, 0, 0.8, 0.06, 0.5);
    m.box(0x6a4a2e, -0.2, ph / 2, 0, 0.08, ph, 0.4, 0, 0, 0.35);
    m.box(0x6a4a2e, 0.2, ph / 2, 0, 0.08, ph, 0.4, 0, 0, -0.35);
    m.cyl(0xb8c0cc, 0, ph, 0, 0.06, W + 0.1, 0, 0, Math.PI / 2);
    g.add(m.mesh());
    const pg = new T.Group();
    pg.position.y = ph;
    const p = new Merge();
    plank(p, L, 0, -L, 0, W, 0xe76f51, true, true);
    pg.add(p.mesh());
    g.add(pg);
    g.userData = { plank: pg };
    return g;
  };
  PG.makeDogWalk = function (Lr, Lf, H, W) {
    const m = new Merge();
    plank(m, 0, 0, -Lr, H, W, 0x457b9d, true, false);
    plank(m, -Lr, H, -Lr - Lf, H, W, 0x457b9d, false, false);
    plank(m, -Lr - Lf, H, -2 * Lr - Lf, 0, W, 0x457b9d, false, true);
    for (const z of [-Lr - 0.15, -Lr - Lf + 0.15]) for (const sx of [-1, 1]) m.box(0x8a5a33, sx * (W / 2 - 0.06), H / 2, z, 0.08, H, 0.08);
    return m.mesh();
  };
  PG.makeTable = function () {
    const m = new Merge();
    m.box(0xffffff, 0, 0.4, 0, 1.84, 0.1, 1.84);
    m.box(0x2a6fdb, 0, 0.41, 0, 1.6, 0.1, 1.6);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.box(0xd9dde6, sx * 0.8, 0.18, sz * 0.8, 0.1, 0.36, 0.1);
    [[0, 0.12], [-0.13, -0.05], [-0.05, -0.16], [0.05, -0.16], [0.13, -0.05]].forEach(([x, z], i) => m.sph(0xffc83d, x * 2.2, 0.465, z * 2.2, i ? 0.08 : 0.15, 0.01, i ? 0.1 : 0.13));
    return m.mesh();
  };
  PG.makeGate = function () {
    const g = new T.Group();
    const m = new Merge();
    for (const sx of [-1, 1]) {
      m.box(0x6a4a2e, sx * 3.45, 1.4, 0, 0.22, 2.8, 0.22);
      m.sph(0xffc83d, sx * 3.45, 2.88, 0, 0.16);
    }
    g.add(m.mesh());
    const door = (sx) => {
      const pivot = new T.Group();
      pivot.position.set(sx * 3.4, 0, 0);
      const d = new Merge();
      const cx = -sx * 1.7;
      d.box(0x9a6a40, cx, 0.2, 0, 3.4, 0.14, 0.1);
      d.box(0x9a6a40, cx, 2.45, 0, 3.4, 0.14, 0.1);
      for (let i = 0; i < 9; i++) d.box(i % 2 ? 0xc98b52 : 0xb07444, -sx * (0.19 + i * 0.37), 1.3, 0, 0.3, 2.3, 0.08);
      d.box(0x7a4d2a, cx, 1.3, 0.02, 3.3, 0.12, 0.06, 0, 0, sx * 0.6);
      pivot.add(d.mesh());
      g.add(pivot);
      return pivot;
    };
    const L = door(-1), R = door(1);
    const sign = new T.Sprite(new T.SpriteMaterial({ map: PG.textTex('JUNTOS!', '#ffc83d'), depthWrite: false }));
    sign.scale.set(0.55 * sign.material.map.userData.aspect, 0.55, 1);
    sign.position.set(0, 3.0, 0);
    g.add(sign);
    g.userData = { L, R, sign };
    return g;
  };
  PG.makePlate = function () {
    const g = new T.Group();
    const m = new Merge();
    m.cyl(0x8a6a2a, 0, 0.02, 0, 0.56, 0.04);
    g.add(m.mesh());
    const top = new Merge();
    top.cyl(0xffc83d, 0, 0, 0, 0.5, 0.06);
    [[0, 0.1, 0.17, 0.14], [-0.17, -0.07, 0.07, 0.09], [-0.06, -0.18, 0.07, 0.09], [0.06, -0.18, 0.07, 0.09], [0.17, -0.07, 0.07, 0.09]].forEach(([x, z, rx, rz]) => top.sph(0x1b1320, x, 0.03, z, rx, 0.02, rz));
    const pad = top.mesh();
    pad.position.y = 0.07;
    g.add(pad);
    const glow = new T.Mesh(new T.CylinderGeometry(0.6, 0.6, 1.2, 18, 1, true), new T.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }));
    glow.position.y = 0.6;
    g.add(glow);
    g.userData = { pad, glow };
    return g;
  };
  PG.makeFinishArch = function () {
    const g = new T.Group();
    const m = new Merge();
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 8; i++) m.box(i % 2 ? 0x1b1320 : 0xffffff, sx * 3.3, 0.2 + i * 0.4, 0, 0.36, 0.4, 0.36);
      [0xe63946, 0xffc83d, 0x22b8c8].forEach((c, i) => m.sph(c, sx * 3.3 + (i - 1) * 0.22, 3.55 + (i % 2) * 0.12, 0, 0.2, 0.25, 0.2));
    }
    m.box(0xe63946, 0, 3.05, 0, 6.6, 0.72, 0.14);
    for (let i = 0; i < 16; i++) m.box(i % 2 ? 0x1b1320 : 0xffffff, -3.0 + i * 0.4, 2.62, 0, 0.4, 0.14, 0.16);
    g.add(m.mesh());
    const sign = new T.Sprite(new T.SpriteMaterial({ map: PG.textTex('CHEGADA', '#ffc83d'), depthWrite: false }));
    sign.scale.set(0.62 * sign.material.map.userData.aspect, 0.62, 1);
    sign.position.set(0, 3.08, 0.12);
    g.add(sign);
    const glow = new T.Mesh(new T.PlaneGeometry(6.4, 2.5), new T.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.14, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }));
    glow.position.y = 1.3;
    g.add(glow);
    g.userData.glow = glow;
    return g;
  };

  /* ---------------- bichos da caça ao tesouro ---------------- */
  function loot(m, y, z, s) {
    m.sph(0xd9b382, 0, y, z, 0.1 * s, 0.11 * s, 0.09 * s);
    m.cyl(0xb08850, 0, y + 0.1 * s, z, 0.04 * s, 0.05 * s);
    m.cyl(0xffc83d, 0.06 * s, y + 0.02 * s, z - 0.07 * s, 0.045 * s, 0.012 * s, Math.PI / 2, 0, 0);
  }
  PG.makeMole = function (big) {
    const g = new T.Group();
    const m = new Merge();
    const fur = big ? 0x4a3a52 : 0x5b4a5e;
    m.sph(fur, 0, 0.21, 0, 0.21, 0.22, 0.21);
    m.sph(0x8a7a8e, 0, 0.17, -0.1, 0.13, 0.15, 0.11);
    m.sph(0xff8fb0, 0, 0.27, -0.215, 0.05, 0.042, 0.042);
    m.sph(0x1b1320, -0.065, 0.34, -0.165, 0.022);
    m.sph(0x1b1320, 0.065, 0.34, -0.165, 0.022);
    for (const sx of [-1, 1]) {
      m.sph(0xffc9d6, sx * 0.17, 0.15, -0.13, 0.075, 0.04, 0.065);
      for (let k = -1; k <= 1; k++) m.box(0xffffff, sx * 0.19 + k * 0.03, 0.13, -0.19, 0.016, 0.016, 0.05);
    }
    if (big) {
      m.sph(0xffc83d, 0, 0.4, 0, 0.17, 0.1, 0.18);
      m.cyl(0xf2b51c, 0, 0.385, 0, 0.21, 0.02);
      m.cyl(0xfff3b0, 0, 0.44, -0.16, 0.035, 0.03, Math.PI / 2, 0, 0);
    }
    loot(m, 0.33, 0.14, 1);
    g.add(m.mesh());
    if (big) g.scale.setScalar(2.1);
    return g;
  };
  PG.makeFrog = function () {
    const g = new T.Group();
    const m = new Merge();
    m.sph(0x4fc24a, 0, 0.15, 0.02, 0.2, 0.14, 0.22);
    m.sph(0xc8f27a, 0, 0.12, -0.08, 0.15, 0.09, 0.12);
    for (const sx of [-1, 1]) {
      m.sph(0x4fc24a, sx * 0.09, 0.28, -0.1, 0.075);
      m.sph(0xffffff, sx * 0.09, 0.31, -0.13, 0.055);
      m.sph(0x1b1320, sx * 0.09, 0.32, -0.175, 0.025);
      m.sph(0x3a9a38, sx * 0.17, 0.08, 0.1, 0.09, 0.06, 0.13);
      m.sph(0x3a9a38, sx * 0.1, 0.05, -0.16, 0.05, 0.03, 0.06);
    }
    m.box(0x2a6a28, 0, 0.165, -0.2, 0.16, 0.012, 0.02);
    loot(m, 0.29, 0.12, 0.9);
    g.add(m.mesh());
    return g;
  };
  PG.makeMouse = function () {
    const g = new T.Group();
    const m = new Merge();
    m.sph(0xa7adb8, 0, 0.13, 0.03, 0.13, 0.12, 0.2);
    m.sph(0xb8bec8, 0, 0.16, -0.17, 0.1, 0.09, 0.11);
    m.sph(0xff8fb0, 0, 0.15, -0.28, 0.025);
    for (const sx of [-1, 1]) {
      m.cyl(0xa7adb8, sx * 0.08, 0.27, -0.15, 0.075, 0.02, Math.PI / 2 - 0.2, 0, sx * 0.25);
      m.cyl(0xffb8c8, sx * 0.08, 0.27, -0.14, 0.05, 0.022, Math.PI / 2 - 0.2, 0, sx * 0.25);
      m.sph(0x1b1320, sx * 0.045, 0.19, -0.25, 0.018);
    }
    for (let i = 0; i < 5; i++) m.sph(0xe0a8b8, Math.sin(i * 0.9) * 0.05, 0.08 + i * 0.015, 0.22 + i * 0.07, 0.018);
    loot(m, 0.26, 0.06, 0.8);
    g.add(m.mesh());
    return g;
  };
  PG.makeBigMound = function () {
    const g = new T.Group();
    const m = new Merge();
    m.sph(0x8a5a33, 0, 0.02, 0, 0.75, 0.32, 0.7, 0, 0, 0, true);
    m.sph(0x7a4d2a, 0.45, 0.04, 0.3, 0.22, 0.14, 0.2, 0, 0, 0, true);
    m.sph(0x9a6a40, -0.42, 0.04, -0.3, 0.2, 0.12, 0.2, 0, 0, 0, true);
    m.box(0xe63946, 0, 0.36, 0, 0.62, 0.03, 0.1, 0, Math.PI / 4, 0);
    m.box(0xe63946, 0, 0.36, 0, 0.62, 0.03, 0.1, 0, -Math.PI / 4, 0);
    m.box(0x6a4a2e, 0.72, 0.55, 0.2, 0.06, 1.1, 0.06);
    m.box(0xc98b52, 0.72, 0.95, 0.2, 0.5, 0.32, 0.05);
    m.box(0xe63946, 0.72, 0.95, 0.17, 0.3, 0.05, 0.02, 0, 0, 0.7);
    m.box(0xe63946, 0.72, 0.95, 0.17, 0.3, 0.05, 0.02, 0, 0, -0.7);
    g.add(m.mesh());
    const hole = new Merge();
    hole.cyl(0x2a1a10, 0, 0.012, 0, 0.55, 0.02);
    hole.sph(0x8a5a33, 0.75, 0.05, 0.2, 0.32, 0.18, 0.28, 0, 0, 0, true);
    hole.sph(0x8a5a33, -0.7, 0.05, -0.25, 0.28, 0.15, 0.25, 0, 0, 0, true);
    const hm = hole.mesh();
    hm.visible = false;
    g.add(hm);
    g.userData = { mound: g.children[0], hole: hm };
    return g;
  };

  // pote de ração turbo da corrida
  PG.makeBowl = function () {
    const g = new T.Group();
    const m = new Merge();
    m.cyl(0xe63946, 0, 0.09, 0, 0.32, 0.18, 0, 0, 0, 'cylT');
    m.cyl(0xb3202d, 0, 0.18, 0, 0.3, 0.02);
    m.cyl(0x3a1d14, 0, 0.17, 0, 0.26, 0.01);
    m.tor(0xffffff, 0, 0.13, 0, 0.3, Math.PI / 2, 0, 0, 0.5);
    g.add(m.mesh());
    const k = new Merge();
    const rnd = PG.mulberry(5);
    for (let i = 0; i < 22; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.22;
      k.sph(i % 3 ? 0x9a5a2a : 0xc8843a, Math.cos(a) * r, 0.2 + (0.22 - r) * 0.5 + rnd() * 0.03, Math.sin(a) * r, 0.045, 0.035, 0.045, 0, 0, 0, true);
    }
    const kib = k.mesh();
    g.add(kib);
    const glow = new T.Mesh(new T.SphereGeometry(0.42, 12, 10), new T.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.22, depthWrite: false, blending: T.AdditiveBlending }));
    glow.position.y = 0.25;
    g.add(glow);
    g.userData = { kib, glow };
    return g;
  };

  /* ---------------- chefões ---------------- */
  PG.makeVacBoss = function () {
    const g = new T.Group();
    const m = new Merge();
    m.cyl(0x34373f, 0, 0.32, 0, 1.25, 0.56);
    m.cyl(0x5c6270, 0, 0.62, 0, 1.08, 0.06);
    m.cyl(0x23252b, 0, 0.08, 0, 1.28, 0.12);
    m.box(0x1c1d22, 0, 0.36, -1.05, 1.5, 0.3, 0.35);
    m.cyl(0x8d96a8, 0.45, 0.67, 0.3, 0.18, 0.04);
    m.cyl(0x8d96a8, -0.45, 0.67, 0.3, 0.18, 0.04);
    m.cyl(0x9aa3ad, 0, 0.9, 0.55, 0.02, 0.5);
    m.sph(0xff3355, 0, 1.17, 0.55, 0.06);
    g.add(m.mesh());
    const visor = new T.Mesh(BASE.box, new T.MeshBasicMaterial({ color: 0xff2244 }));
    visor.scale.set(1.0, 0.1, 0.05);
    visor.position.set(0, 0.42, -1.24);
    g.add(visor);
    const btn = new T.Mesh(BASE.cyl, new T.MeshLambertMaterial({ color: 0xff3b3b, emissive: 0x330000 }));
    btn.scale.set(0.38, 0.16, 0.38);
    btn.position.set(0, 0.72, -0.1);
    g.add(btn);
    const bm = new Merge();
    bm.box(0xcfd6e0, 0, 0, 0, 0.8, 0.02, 0.08);
    bm.box(0xcfd6e0, 0, 0, 0, 0.08, 0.02, 0.8);
    const bg = bm.geo();
    const b1 = new T.Mesh(bg, MAT.vc), b2 = new T.Mesh(bg, MAT.vc);
    b1.position.set(-0.95, 0.05, -0.85); b2.position.set(0.95, 0.05, -0.85);
    g.add(b1, b2);
    const stars = new T.Group();
    for (let i = 0; i < 4; i++) {
      const s = new T.Mesh(BASE.oct, new T.MeshBasicMaterial({ color: 0xffe066 }));
      s.scale.setScalar(0.12);
      const a = (i / 4) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6);
      stars.add(s);
    }
    stars.position.y = 1.2;
    stars.visible = false;
    g.add(stars);
    g.userData = { visor, btn, brushes: [b1, b2], stars };
    return g;
  };

  PG.makeGatona = function () {
    const g = new T.Group();
    const m = new Merge();
    const fur = 0xe9e4ee, patch = 0x8d8f9c, belly = 0xfffaf2;
    m.sph(fur, 0, 0.95, 0.1, 0.95, 0.9, 0.9);
    m.sph(belly, 0, 0.85, -0.45, 0.6, 0.65, 0.4);
    m.sph(patch, 0.5, 1.2, 0.4, 0.45, 0.4, 0.4);
    m.sph(fur, 0, 2.05, -0.15, 0.62, 0.55, 0.58);
    m.sph(patch, -0.25, 2.25, -0.2, 0.3, 0.25, 0.3);
    m.cone(fur, -0.38, 2.58, -0.1, 0.2, 0.36, 0, Math.PI / 4, 0.3, 'cone4');
    m.cone(fur, 0.38, 2.58, -0.1, 0.2, 0.36, 0, Math.PI / 4, -0.3, 'cone4');
    m.cone(0xffb3c6, -0.38, 2.55, -0.15, 0.11, 0.22, 0, Math.PI / 4, 0.3, 'cone4');
    m.cone(0xffb3c6, 0.38, 2.55, -0.15, 0.11, 0.22, 0, Math.PI / 4, -0.3, 'cone4');
    m.sph(belly, 0, 1.88, -0.62, 0.3, 0.22, 0.18);
    m.sph(0xff8fa3, 0, 1.97, -0.76, 0.07, 0.05, 0.05);
    m.box(0x3a2a3a, -0.5, 1.85, -0.66, 0.5, 0.015, 0.015, 0, 0.2, 0.08);
    m.box(0x3a2a3a, 0.5, 1.85, -0.66, 0.5, 0.015, 0.015, 0, -0.2, -0.08);
    m.box(0x3a2a3a, -0.5, 1.92, -0.66, 0.5, 0.015, 0.015, 0, 0.2, -0.05);
    m.box(0x3a2a3a, 0.5, 1.92, -0.66, 0.5, 0.015, 0.015, 0, -0.2, 0.05);
    m.sph(0xff5fa2, 0.32, 2.48, -0.3, 0.16, 0.12, 0.08);
    m.sph(0xff5fa2, 0.56, 2.48, -0.3, 0.16, 0.12, 0.08);
    m.sph(0xd6337f, 0.44, 2.48, -0.32, 0.07);
    m.sph(fur, -0.45, 0.25, -0.55, 0.25, 0.18, 0.3);
    m.sph(fur, 0.45, 0.25, -0.55, 0.25, 0.18, 0.3);
    m.cyl(fur, 0.9, 0.45, 0.6, 0.13, 1.2, 0.5, 0, -1.2);
    m.sph(patch, 1.4, 0.85, 0.85, 0.16);
    g.add(m.mesh());
    const eo = new Merge();
    eo.sph(0x9be15d, -0.22, 2.12, -0.52, 0.13, 0.15, 0.06);
    eo.sph(0x9be15d, 0.22, 2.12, -0.52, 0.13, 0.15, 0.06);
    eo.box(0x15151a, -0.22, 2.12, -0.575, 0.03, 0.16, 0.02);
    eo.box(0x15151a, 0.22, 2.12, -0.575, 0.03, 0.16, 0.02);
    const eyesOpen = eo.mesh();
    const ec = new Merge();
    ec.box(0x3a2a3a, -0.22, 2.1, -0.56, 0.22, 0.03, 0.03, 0, 0, 0.15);
    ec.box(0x3a2a3a, 0.22, 2.1, -0.56, 0.22, 0.03, 0.03, 0, 0, -0.15);
    const eyesShut = ec.mesh();
    eyesShut.visible = false;
    g.add(eyesOpen, eyesShut);
    const arm = new T.Group();
    arm.position.set(-0.75, 1.3, -0.3);
    const am = new Merge();
    am.cyl(fur, 0, -0.35, 0, 0.16, 0.7);
    am.sph(belly, 0, -0.72, -0.05, 0.2, 0.15, 0.22);
    arm.add(am.mesh());
    g.add(arm);
    const zz = new T.Sprite(new T.SpriteMaterial({ map: PG.textTex('zZz', '#bfe3ff'), depthWrite: false }));
    zz.scale.set(1.0 * zz.material.map.userData.aspect, 1.0, 1);
    zz.position.set(0.6, 3.1, -0.2);
    zz.visible = false;
    g.add(zz);
    g.userData = { eyesOpen, eyesShut, arm, zz };
    return g;
  };

  PG.makeCushion = function () {
    const m = new Merge();
    m.box(0x7b4bb7, 0, 0.5, 0, 3.4, 1.0, 2.6);
    m.sph(0x8f5fcb, 0, 1.0, 0, 1.75, 0.22, 1.35);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => m.sph(0xffc83d, sx * 1.62, 1.0, sz * 1.22, 0.14));
    return m.mesh();
  };

  PG.makeBaron = function () {
    const g = new T.Group();
    const mech = new T.Group();
    g.add(mech);
    const m = new Merge();
    m.box(0x4b3f72, 0, 1.75, 0, 2.0, 1.3, 1.6);
    m.box(0x372d55, 0, 1.12, 0, 1.6, 0.25, 1.3);
    m.box(0xffc83d, 0, 1.75, -0.81, 1.4, 0.18, 0.04);
    m.box(0x5c4f8a, -1.2, 1.9, 0, 0.45, 0.45, 0.6);
    m.box(0x5c4f8a, 1.2, 1.9, 0, 0.45, 0.45, 0.6);
    m.cyl(0x2b2440, 1.2, 1.4, -0.15, 0.16, 0.7);
    m.cyl(0xff2244, 1.2, 1.02, -0.15, 0.09, 0.08);
    m.cyl(0x2b2440, -1.2, 1.4, 0, 0.18, 0.6);
    m.cyl(0x8a8fa0, 0.6, 2.5, 0.5, 0.12, 0.4);
    m.cyl(0x8a8fa0, -0.6, 2.5, 0.5, 0.12, 0.4);
    mech.add(m.mesh());
    const legs = [];
    [-0.6, 0.6].forEach((x) => {
      const lg = new T.Group();
      lg.position.set(x, 1.1, 0);
      const lm = new Merge();
      lm.box(0x2b2440, 0, -0.5, 0, 0.42, 1.0, 0.5);
      lm.box(0x1c1830, 0, -1.02, -0.1, 0.6, 0.18, 0.8);
      lg.add(lm.mesh());
      g.add(lg);
      legs.push(lg);
    });
    const cab = new T.Group();
    cab.position.set(0, 2.42, -0.1);
    const cm = new Merge();
    cm.sph(0x9a9aa6, 0, 0.32, 0, 0.42, 0.38, 0.4);
    cm.cone(0x9a9aa6, -0.26, 0.7, 0, 0.13, 0.25, 0, Math.PI / 4, 0.25, 'cone4');
    cm.cone(0x9a9aa6, 0.26, 0.7, 0, 0.13, 0.25, 0, Math.PI / 4, -0.25, 'cone4');
    cm.sph(0xfff2dc, 0, 0.22, -0.32, 0.18, 0.13, 0.1);
    cm.sph(0xffd23f, -0.14, 0.4, -0.32, 0.07, 0.08, 0.04);
    cm.sph(0xffd23f, 0.14, 0.4, -0.32, 0.07, 0.08, 0.04);
    cm.box(0x111111, -0.14, 0.4, -0.36, 0.02, 0.09, 0.02);
    cm.box(0x111111, 0.14, 0.4, -0.36, 0.02, 0.09, 0.02);
    cm.tor(0xffc83d, 0.14, 0.4, -0.37, 0.09, 0, 0, 0, 0.4);
    cm.sph(0x1b1420, -0.17, 0.2, -0.42, 0.2, 0.06, 0.06, 0, 0, 0.35);
    cm.sph(0x1b1420, 0.17, 0.2, -0.42, 0.2, 0.06, 0.06, 0, 0, -0.35);
    cm.sph(0x1b1420, -0.36, 0.3, -0.4, 0.07);
    cm.sph(0x1b1420, 0.36, 0.3, -0.4, 0.07);
    cm.cyl(0x1b1420, 0, 0.88, 0, 0.32, 0.05);
    cm.cyl(0x1b1420, 0, 1.08, 0, 0.21, 0.38);
    cm.cyl(0xb02040, 0, 0.94, 0, 0.215, 0.07);
    cab.add(cm.mesh());
    const dome = new T.Mesh(new T.SphereGeometry(0.66, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), new T.MeshLambertMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.32, depthWrite: false, emissive: 0x112233 }));
    dome.position.y = 0.05;
    cab.add(dome);
    mech.add(cab);
    const dot = new T.Group();
    const dm = new T.Mesh(new T.CircleGeometry(0.32, 18), new T.MeshBasicMaterial({ color: 0xff1133, transparent: true, opacity: 0.9, depthWrite: false }));
    dm.rotation.x = -Math.PI / 2;
    dot.add(dm);
    const halo = new T.Mesh(new T.CircleGeometry(0.6, 18), new T.MeshBasicMaterial({ color: 0xff4466, transparent: true, opacity: 0.3, depthWrite: false, blending: T.AdditiveBlending }));
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.01;
    dot.add(halo);
    g.userData = { mech, legs, cab, dome, dotProto: dot };
    return g;
  };

  PG.makeCan = function () {
    const m = new Merge();
    m.cyl(0xc7ced8, 0, 0.18, 0, 0.32, 0.36);
    m.cyl(0x2f6fd6, 0, 0.18, 0, 0.325, 0.2);
    m.cyl(0xe8edf2, 0, 0.365, 0, 0.3, 0.01);
    return m.mesh();
  };

  /* ---------------- cenários (decoração lateral em escala gigante) ---------------- */
  const D = (PG.DECOR = {});
  D.sofa = (m, x, y, z, ry, s, col) => {
    m.at(x, y, z, ry, s);
    m.box(col, 0, 0.9, 0, 4.2, 0.8, 1.8);
    m.box(col, 0, 1.8, 0.75, 4.2, 1.4, 0.45);
    m.box(col, -2.0, 1.45, 0, 0.45, 1.1, 1.8);
    m.box(col, 2.0, 1.45, 0, 0.45, 1.1, 1.8);
    m.box(0xfff1dc, -0.95, 1.4, -0.05, 1.85, 0.25, 1.4);
    m.box(0xffd9b0, 0.95, 1.4, -0.05, 1.85, 0.25, 1.4);
    [[-1.9, -0.75], [1.9, -0.75], [-1.9, 0.75], [1.9, 0.75]].forEach(([a, b]) => m.cyl(0x4a2e1e, a, 0.25, b, 0.1, 0.5));
    m.reset();
  };
  D.lamp = (m, x, y, z, s) => {
    m.at(x, y, z, 0, s);
    m.cyl(0x3d3a44, 0, 0.06, 0, 0.6, 0.12);
    m.cyl(0x8d8a96, 0, 2.2, 0, 0.06, 4.3);
    m.cyl(0xffe7a3, 0, 4.6, 0, 0.9, 1.0, 0, 0, 0, 'cylT');
    m.reset();
  };
  D.plant = (m, x, y, z, s) => {
    m.at(x, y, z, 0, s);
    m.cyl(0xd9653b, 0, 0.6, 0, 0.7, 1.2, 0, 0, 0, 'cylT');
    m.sph(0x3fa34d, 0, 1.9, 0, 0.9, 1.0, 0.9, 0, 0, 0, true);
    m.sph(0x56b95f, 0.5, 2.4, 0.2, 0.6, 0.8, 0.6, 0, 0, 0, true);
    m.sph(0x2f8f3e, -0.5, 2.3, -0.2, 0.6, 0.9, 0.6, 0, 0, 0, true);
    m.reset();
  };
  D.shelf = (m, x, y, z, ry, s) => {
    m.at(x, y, z, ry, s);
    m.box(0x8e5a31, 0, 2.5, 0, 2.6, 5, 1.0);
    const cols = [0xe63946, 0x2a9d8f, 0xffc83d, 0x457b9d, 0xf4a261, 0x6a4c93];
    for (let sh = 0; sh < 3; sh++) {
      m.box(0x6b3f20, 0, 0.6 + sh * 1.6, -0.1, 2.4, 0.1, 0.9);
      for (let b = 0; b < 6; b++) m.box(cols[(b + sh * 2) % 6], -0.95 + b * 0.38, 1.15 + sh * 1.6, -0.15, 0.3, 0.95 - (b % 3) * 0.12, 0.7);
    }
    m.reset();
  };
  D.wallFrame = (m, x, y, z, ry, w, h, col) => {
    m.at(x, y, z, ry, 1);
    m.box(0x6b3f20, 0, 0, 0, w + 0.3, h + 0.3, 0.12);
    m.box(col, 0, 0, -0.07, w, h, 0.04);
    m.reset();
  };
  D.tree = (m, x, y, z, s, col) => {
    m.at(x, y, z, 0, s);
    m.cyl(0x7a4b2a, 0, 1.2, 0, 0.35, 2.4, 0, 0, 0, 'cylT');
    m.sph(col || 0x4caf50, 0, 3.2, 0, 1.6, 1.4, 1.6, 0, 0, 0, true);
    m.sph(0x66bb6a, 0.7, 3.9, 0.3, 1.0, 0.9, 1.0, 0, 0, 0, true);
    m.sph(0x388e3c, -0.8, 3.6, -0.2, 1.0, 0.9, 1.0, 0, 0, 0, true);
    m.reset();
  };
  D.pine = (m, x, y, z, s) => {
    m.at(x, y, z, 0, s);
    m.cyl(0x6d4426, 0, 0.6, 0, 0.25, 1.2);
    m.cone(0x2e7d4f, 0, 2.0, 0, 1.3, 2.0);
    m.cone(0x388e5a, 0, 3.1, 0, 1.0, 1.7);
    m.cone(0x43a066, 0, 4.0, 0, 0.7, 1.3);
    m.reset();
  };
  D.bush = (m, x, y, z, s) => {
    m.at(x, y, z, 0, s);
    m.sph(0x3f9f4a, 0, 0.5, 0, 0.9, 0.7, 0.8, 0, 0, 0, true);
    m.sph(0x52b85c, 0.6, 0.4, 0.2, 0.6, 0.5, 0.6, 0, 0, 0, true);
    m.sph(0xff6fa3, 0.2, 1.05, -0.3, 0.12, 0.12, 0.12, 0, 0, 0, true);
    m.sph(0xffe066, -0.4, 0.95, -0.2, 0.12, 0.12, 0.12, 0, 0, 0, true);
    m.reset();
  };
  D.flowers = (m, x, y, z) => {
    const cols = [0xff6fa3, 0xffe066, 0xffffff, 0xb388ff];
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7, r = 0.3 + (i % 2) * 0.25;
      m.cyl(0x3f9f4a, x + Math.cos(a) * r, y + 0.15, z + Math.sin(a) * r, 0.02, 0.3);
      m.sph(cols[i], x + Math.cos(a) * r, y + 0.33, z + Math.sin(a) * r, 0.08, 0.06, 0.08, 0, 0, 0, true);
    }
  };
  D.picket = (m, x, y, z, len, axis) => {
    const n = Math.max(1, Math.round(len / 0.35));
    for (let i = 0; i < n; i++) {
      const o = -len / 2 + (i + 0.5) * (len / n);
      const px = axis === 'z' ? x : x + o, pz = axis === 'z' ? z + o : z;
      m.box(0xfffaf0, px, y + 0.3, pz, 0.12, 0.6, 0.12);
      m.cone(0xfffaf0, px, y + 0.66, pz, 0.09, 0.14, 0, Math.PI / 4, 0, 'cone4');
    }
    if (axis === 'z') { m.box(0xf2ead8, x, y + 0.42, z, 0.06, 0.08, len); m.box(0xf2ead8, x, y + 0.18, z, 0.06, 0.08, len); }
    else { m.box(0xf2ead8, x, y + 0.42, z, len, 0.08, 0.06); m.box(0xf2ead8, x, y + 0.18, z, len, 0.08, 0.06); }
  };
  D.building = (m, x, y, z, w, h, d, col, lit) => {
    m.box(col, x, y + h / 2, z, w, h, d);
    const fx = x > 0 ? x - w / 2 - 0.02 : x + w / 2 + 0.02;
    const rows = Math.floor(h / 1.6), cols = Math.max(1, Math.floor(d / 1.5));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const on = ((r * 7 + c * 13 + Math.floor(z)) % 3) !== 0;
      m.box(on ? lit : 0x2a2440, fx, y + 1 + r * 1.6, z - d / 2 + 0.75 + c * 1.5, 0.05, 0.8, 0.6);
    }
    m.box(0x3a3250, x, y + h + 0.15, z, w + 0.2, 0.3, d + 0.2);
  };
  D.lampPost = (m, x, y, z, s) => {
    m.at(x, y, z, 0, s);
    m.cyl(0x2b2d42, 0, 1.6, 0, 0.08, 3.2);
    m.box(0x2b2d42, 0, 3.2, -0.3, 0.1, 0.1, 0.7);
    m.reset();
  };
  D.water = (m, x, y, z, s) => {
    m.at(x, y, z, 0, s);
    [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].forEach(([a, b]) => m.cyl(0x5a4a3a, a, 1.0, b, 0.08, 2.0));
    m.cyl(0x8a6a4a, 0, 2.7, 0, 1.0, 1.6);
    m.cone(0x6a4a3a, 0, 3.8, 0, 1.15, 0.6);
    m.reset();
  };
  D.antenna = (m, x, y, z) => {
    m.cyl(0x8a8fa0, x, y + 1.5, z, 0.04, 3);
    m.box(0x8a8fa0, x, y + 2.6, z, 1.2, 0.05, 0.05);
    m.box(0x8a8fa0, x, y + 2.2, z, 0.9, 0.05, 0.05);
  };
  D.neon = (m, x, y, z, col) => {
    m.box(0x1b1530, x, y, z, 0.15, 1.0, 2.2);
    m.box(col, x + (x > 0 ? -0.09 : 0.09), y, z, 0.04, 0.6, 1.8);
  };
  D.tub = (m, x, y, z, ry, s) => {
    m.at(x, y, z, ry, s);
    m.box(0xf7fbff, 0, 1.0, 0, 5.5, 2.0, 2.6);
    m.box(0xbfe9ff, 0, 1.95, 0, 5.0, 0.1, 2.1);
    [[-2.4, -1.0], [2.4, -1.0], [-2.4, 1.0], [2.4, 1.0]].forEach(([a, b]) => m.sph(0xffc83d, a, 0.1, b, 0.25, 0.2, 0.25));
    m.cyl(0xc7ced8, 2.3, 2.6, 0, 0.1, 1.2);
    m.cyl(0xc7ced8, 2.0, 3.2, 0, 0.08, 0.8, 0, 0, Math.PI / 2);
    m.reset();
  };
  D.duck = (m, x, y, z, s) => {
    m.at(x, y, z, 0, s);
    m.sph(0xffd23f, 0, 0.3, 0, 0.45, 0.32, 0.55);
    m.sph(0xffd23f, 0, 0.75, -0.3, 0.27);
    m.cone(0xff8c1a, 0, 0.72, -0.6, 0.09, 0.22, -Math.PI / 2, 0, 0);
    m.sph(0x222222, -0.12, 0.82, -0.5, 0.04);
    m.sph(0x222222, 0.12, 0.82, -0.5, 0.04);
    m.reset();
  };
  D.sink = (m, x, y, z, ry, s) => {
    m.at(x, y, z, ry, s);
    m.box(0xe8eef5, 0, 1.6, 0, 2.2, 0.5, 1.5);
    m.cyl(0xf7fbff, 0, 0.8, 0, 0.35, 1.6);
    m.cyl(0xc7ced8, 0, 2.15, 0.5, 0.08, 0.6);
    m.box(0xbfe9ff, 0, 3.4, 0.7, 1.8, 1.8, 0.08);
    m.reset();
  };
  D.barrel = (m, x, y, z, s, col) => {
    m.at(x, y, z, 0, s);
    m.cyl(col || 0x2a9d8f, 0, 0.7, 0, 0.6, 1.4);
    m.cyl(0x1c6b62, 0, 0.35, 0, 0.62, 0.08);
    m.cyl(0x1c6b62, 0, 1.05, 0, 0.62, 0.08);
    m.reset();
  };
  D.pipe = (m, x, y, z, len) => {
    m.cyl(0x9aa3ad, x, y, z, 0.3, len, Math.PI / 2, 0, 0);
    m.cyl(0x7d8590, x, y, z - len / 2 + 0.3, 0.36, 0.2, Math.PI / 2, 0, 0);
  };
  D.sack = (m, x, y, z, s) => {
    m.at(x, y, z, 0, s);
    m.box(0xd9b382, 0, 0.6, 0, 1.0, 1.2, 0.6);
    m.box(0xe63946, 0, 0.7, -0.31, 0.7, 0.5, 0.02);
    m.sph(0xd9b382, 0, 1.25, 0, 0.5, 0.15, 0.3);
    m.reset();
  };
})();
