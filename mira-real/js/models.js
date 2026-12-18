/* Mira Real — modelos 3D feitos com formas simples (sem arquivos externos) */
(function (MR) {
  'use strict';
  const T = THREE;
  const M = (MR.models = {});

  const lam = (color, extra) => new T.MeshLambertMaterial(Object.assign({ color, flatShading: true }, extra || {}));
  const basic = (color, extra) => new T.MeshBasicMaterial(Object.assign({ color }, extra || {}));
  const box = (w, h, d, mat) => new T.Mesh(new T.BoxGeometry(w, h, d), mat);
  const cyl = (rt, rb, h, mat, seg) => new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 10), mat);

  /* ---------- texturas geradas em canvas ---------- */
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.needsUpdate = true;
    return t;
  }
  M.tex = {};
  M.tex.shadow = canvasTex(64, 64, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(0,0,0,0.55)'); r.addColorStop(0.6, 'rgba(0,0,0,0.25)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
  M.tex.flash = canvasTex(64, 64, (g, w) => {
    const c = w / 2;
    const r = g.createRadialGradient(c, c, 0, c, c, c);
    r.addColorStop(0, 'rgba(255,255,230,1)'); r.addColorStop(0.25, 'rgba(255,220,120,0.9)'); r.addColorStop(1, 'rgba(255,120,20,0)');
    g.fillStyle = r; g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, rr = i % 2 ? c * 0.35 : c;
      g.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr);
    }
    g.fill();
  });
  M.tex.glow = canvasTex(64, 64, (g, w) => {
    const c = w / 2, r = g.createRadialGradient(c, c, 0, c, c, c);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
  M.tex.beam = canvasTex(8, 128, (g, w, h) => {
    const r = g.createLinearGradient(0, h, 0, 0);
    r.addColorStop(0, 'rgba(255,255,255,0.9)'); r.addColorStop(0.5, 'rgba(255,255,255,0.25)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });

  /* ---------- armas ---------- */
  const GUN_DARK = 0x17191e, GUN_MID = 0x2c3038, GUN_LIGHT = 0x4a505c;
  M.weapon = (id) => {
    const g = new T.Group();
    const W = MR.WEAPONS[id] || MR.WEAPONS.viper;
    const dark = lam(GUN_DARK), mid = lam(GUN_MID), light = lam(GUN_LIGHT);
    const accent = basic(new T.Color(W.color));
    const add = (m, x, y, z, rx) => { m.position.set(x, y, z); if (rx) m.rotation.x = rx; g.add(m); return m; };
    let muzzleZ = 0.16, muzzleY = 0.04;
    if (id === 'vespa') {
      add(box(0.05, 0.07, 0.27, mid), 0, 0.03, 0.05);
      add(box(0.052, 0.012, 0.2, accent), 0, 0.055, 0.05);
      add(box(0.02, 0.02, 0.2, dark), 0, 0.075, 0.04);
      add(cyl(0.019, 0.019, 0.15, dark), 0, 0.035, 0.26, Math.PI / 2);
      add(box(0.03, 0.16, 0.045, dark), 0, -0.07, 0.11, 0.18);
      add(box(0.035, 0.1, 0.045, dark), 0, -0.045, -0.04, 0.3);
      add(box(0.018, 0.05, 0.18, dark), 0, 0.02, -0.17);
      add(box(0.04, 0.07, 0.02, dark), 0, 0.0, -0.26);
      muzzleZ = 0.34; muzzleY = 0.035;
    } else if (id === 'trovao') {
      add(box(0.052, 0.075, 0.22, mid), 0, 0.02, 0.0);
      add(cyl(0.017, 0.017, 0.52, dark), 0, 0.045, 0.37, Math.PI / 2);
      add(cyl(0.014, 0.014, 0.42, dark), 0, 0.012, 0.32, Math.PI / 2);
      add(box(0.056, 0.05, 0.15, lam(new T.Color(W.color).multiplyScalar(0.9))), 0, 0.015, 0.31);
      const st = add(box(0.046, 0.09, 0.28, lam(0x3a2c22)), 0, -0.02, -0.23);
      st.rotation.x = -0.12;
      add(box(0.035, 0.08, 0.04, dark), 0, -0.04, -0.06, 0.4);
      add(box(0.054, 0.01, 0.2, accent), 0, 0.06, 0.0);
      muzzleZ = 0.63; muzzleY = 0.045;
    } else if (id === 'falcao') {
      add(box(0.05, 0.06, 0.32, mid), 0, 0.02, 0.0);
      add(cyl(0.012, 0.014, 0.62, dark), 0, 0.03, 0.46, Math.PI / 2);
      add(box(0.03, 0.03, 0.06, dark), 0, 0.03, 0.78);
      add(cyl(0.024, 0.024, 0.3, dark), 0, 0.085, 0.02, Math.PI / 2);
      add(cyl(0.031, 0.026, 0.06, dark), 0, 0.085, 0.18, Math.PI / 2);
      add(cyl(0.029, 0.024, 0.05, dark), 0, 0.085, -0.14, Math.PI / 2);
      const lens = add(new T.Mesh(new T.CircleGeometry(0.026, 14), basic(new T.Color(W.color))), 0, 0.085, 0.211);
      lens.rotation.y = 0;
      add(box(0.006, 0.05, 0.006, dark), 0, 0.05, 0.02);
      const st = add(box(0.046, 0.1, 0.34, lam(0x2a3a40)), 0, -0.02, -0.32);
      st.rotation.x = -0.08;
      add(box(0.05, 0.03, 0.14, lam(0x2a3a40)), 0, 0.04, -0.3);
      add(box(0.03, 0.06, 0.05, dark), 0, -0.04, 0.05);
      add(box(0.035, 0.09, 0.04, dark), 0, -0.05, -0.1, 0.35);
      add(box(0.052, 0.008, 0.26, accent), 0, 0.052, 0.0);
      const b1 = add(cyl(0.005, 0.005, 0.2, dark), 0.02, -0.01, 0.55, Math.PI / 2 - 0.1);
      const b2 = add(cyl(0.005, 0.005, 0.2, dark), -0.02, -0.01, 0.55, Math.PI / 2 - 0.1);
      b1.rotation.z = 0.08; b2.rotation.z = -0.08;
      muzzleZ = 0.81; muzzleY = 0.03;
    } else {
      // VIPER — pistola
      add(box(0.032, 0.034, 0.19, dark), 0, 0.042, 0.05);
      add(box(0.03, 0.024, 0.16, mid), 0, 0.016, 0.04);
      add(box(0.03, 0.11, 0.046, dark), 0, -0.042, -0.012, 0.26);
      add(cyl(0.008, 0.008, 0.02, light), 0, 0.042, 0.15, Math.PI / 2);
      add(box(0.006, 0.026, 0.05, dark), 0, -0.005, 0.045);
      add(box(0.034, 0.005, 0.12, accent), 0, 0.03, 0.05);
      add(box(0.006, 0.01, 0.008, dark), 0.009, 0.064, -0.035);
      add(box(0.006, 0.01, 0.008, dark), -0.009, 0.064, -0.035);
      add(box(0.006, 0.008, 0.008, dark), 0, 0.063, 0.13);
      muzzleZ = 0.16; muzzleY = 0.042;
    }
    const muzzle = new T.Object3D(); muzzle.position.set(0, muzzleY, muzzleZ); g.add(muzzle);
    g.userData.muzzle = muzzle;
    g.userData.length = muzzleZ;
    return g;
  };

  /* ---------- soldado (Sombras, chefe e o seu avatar) ---------- */
  const STYLES = {
    sombra: { cloak: 0x5d6169, pants: 0x25282e, helmet: 0x101216, visor: 0xff3344, gun: 'viper', scale: 1 },
    batedor: { cloak: 0x4b4660, pants: 0x221f2c, helmet: 0x0f0e14, visor: 0xb06bff, gun: 'vespa', scale: 0.92, slim: true },
    chefe: { cloak: 0x3c3f46, pants: 0x1b1d22, helmet: 0x0b0c0f, visor: 0xff2222, gun: 'trovao', scale: 1.38, bulky: true },
    jogador: { cloak: 0x80858f, pants: 0x30343b, helmet: 0x121418, visor: 0x35e86c, gun: 'viper', scale: 1 },
  };
  M.STYLES = STYLES;

  M.soldier = (kind, opts) => {
    const st = Object.assign({}, STYLES[kind] || STYLES.sombra, opts || {});
    const root = new T.Group();
    const body = new T.Group(); root.add(body);
    const mats = {
      cloak: lam(st.cloak, { side: T.DoubleSide }),
      cloth: lam(new T.Color(st.cloak).multiplyScalar(0.82)),
      pants: lam(st.pants),
      helmet: lam(st.helmet),
      visor: basic(st.visor),
      boot: lam(0x0d0e11),
    };
    const W = st.slim ? 0.88 : st.bulky ? 1.18 : 1;

    // pernas
    const hips = new T.Group(); hips.position.y = 0.92; body.add(hips);
    const mkLeg = (x) => {
      const leg = new T.Group(); leg.position.x = x; hips.add(leg);
      const thigh = cyl(0.075 * W, 0.065 * W, 0.44, mats.pants, 8); thigh.position.y = -0.22; leg.add(thigh);
      const knee = new T.Group(); knee.position.y = -0.44; leg.add(knee);
      const shin = cyl(0.062 * W, 0.052 * W, 0.42, mats.pants, 8); shin.position.y = -0.21; knee.add(shin);
      const boot = box(0.11 * W, 0.08, 0.2, mats.boot); boot.position.set(0, -0.44, 0.04); knee.add(boot);
      return { leg, knee };
    };
    const L = mkLeg(0.105 * W), R = mkLeg(-0.105 * W);

    // tronco, capa e capuz
    const torso = new T.Group(); hips.add(torso);
    const chest = box(0.36 * W, 0.52, 0.22 * W, mats.cloth); chest.position.y = 0.27; torso.add(chest);
    const pads = box(0.5 * W, 0.1, 0.26 * W, mats.cloak); pads.position.y = 0.5; torso.add(pads);
    const cg = new T.CylinderGeometry(0.21 * W, 0.45 * W, 1.0, 14, 4, true);
    const pos = cg.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const a = Math.atan2(z, x), k = (0.5 - y) / 1.0;
      const f = 1 + k * (0.07 * Math.sin(a * 5 + 1.3) + 0.04 * Math.sin(a * 9));
      pos.setXYZ(i, x * f, y, z * f * 0.92);
    }
    cg.computeVertexNormals();
    const cloak = new T.Mesh(cg, mats.cloak); cloak.position.y = 0.03; torso.add(cloak);

    const head = new T.Group(); head.position.y = 0.66; torso.add(head);
    const hood = new T.Mesh(new T.SphereGeometry(0.16, 10, 8), mats.cloak); hood.scale.set(1.05 * W, 1.12, 1.08); hood.position.set(0, 0.02, -0.02); head.add(hood);
    const peak = new T.Mesh(new T.ConeGeometry(0.11, 0.2, 8), mats.cloth); peak.position.set(0, 0.1, -0.13); peak.rotation.x = -1.05; head.add(peak);
    const drape = new T.Mesh(new T.CylinderGeometry(0.15, 0.24, 0.2, 10, 1, true), mats.cloak); drape.position.set(0, -0.12, -0.03); head.add(drape);
    const helmet = box(0.2, 0.17, 0.12, mats.helmet); helmet.position.set(0, 0.01, 0.1); head.add(helmet);
    const visor = box(0.17, 0.035, 0.02, mats.visor); visor.position.set(0, 0.025, 0.165); head.add(visor);
    const antL = box(0.035, 0.12, 0.04, mats.helmet); antL.position.set(0.06, 0.16, 0.08); antL.rotation.z = -0.2; head.add(antL);
    const antR = box(0.035, 0.12, 0.04, mats.helmet); antR.position.set(-0.06, 0.16, 0.08); antR.rotation.z = 0.2; head.add(antR);

    // braços
    const mkArm = (x) => {
      const arm = new T.Group(); arm.position.set(x, 0.47, 0); torso.add(arm);
      const up = cyl(0.062 * W, 0.055 * W, 0.29, mats.cloak, 8); up.position.y = -0.145; arm.add(up);
      const elbow = new T.Group(); elbow.position.y = -0.29; arm.add(elbow);
      const fore = cyl(0.052 * W, 0.045 * W, 0.27, mats.cloth, 8); fore.position.y = -0.135; elbow.add(fore);
      const hand = box(0.07, 0.08, 0.07, mats.boot); hand.position.y = -0.29; elbow.add(hand);
      return { arm, elbow };
    };
    const AL = mkArm(0.22 * W), AR = mkArm(-0.22 * W);

    // arma na mão direita, apontando pra frente
    const gun = M.weapon(st.gun);
    const mount = new T.Group(); mount.position.set(0.0, -0.3, 0.0); mount.rotation.x = Math.PI / 2; AR.elbow.add(mount);
    mount.add(gun);
    if (st.gun === 'trovao' || st.gun === 'falcao') gun.position.z = -0.12;

    // sombra no chão
    const shadow = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), new T.MeshBasicMaterial({ map: M.tex.shadow, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.012; root.add(shadow);

    root.scale.setScalar(st.scale);
    const rig = { root, body, hips, torso, head, L, R, AL, AR, gun, mount, mats, shadow, style: st, kind };
    rig.pose = (p) => M.pose(rig, p);
    rig.flash = (k) => {
      const v = MR.clamp(k, 0, 1);
      ['cloak', 'cloth', 'pants'].forEach((n) => mats[n].emissive.setRGB(v, v, v));
    };
    rig.setVisor = (c) => mats.visor.color.set(c);
    rig.dispose = () => {
      root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      Object.values(mats).forEach((m) => m.dispose());
    };
    rig.pose({ aim: 0, walk: 0, phase: 0 });
    return rig;
  };

  // pose procedural: aim (0 baixo → 1 mirando), walk (0 parado → 1 andando), phase (ciclo), recoil, reload, breathe
  M.pose = (r, p) => {
    const aim = p.aim || 0, walk = p.walk || 0, ph = p.phase || 0, rec = p.recoil || 0, rl = p.reload || 0, br = p.breathe || 0;
    const sw = Math.sin(ph) * 0.55 * walk;
    r.L.leg.rotation.x = sw; r.R.leg.rotation.x = -sw;
    r.L.knee.rotation.x = Math.max(0, -Math.sin(ph)) * 0.7 * walk;
    r.R.knee.rotation.x = Math.max(0, Math.sin(ph)) * 0.7 * walk;
    r.body.position.y = Math.abs(Math.cos(ph)) * 0.035 * walk + Math.sin(br) * 0.006;
    r.torso.rotation.y = Math.sin(ph) * 0.08 * walk;
    r.torso.rotation.x = 0.05 * walk - rec * 0.08;
    // braço direito (segura a arma)
    const upX = MR.lerp(-0.3, -1.6, aim) + rec * 0.25 + rl * 0.5;
    const elX = MR.lerp(-1.15, -0.12, aim) - rec * 0.3 - rl * 0.6;
    r.AR.arm.rotation.set(upX, 0, MR.lerp(0.05, 0.32, aim));
    r.AR.elbow.rotation.set(elX, 0, 0);
    // braço esquerdo apoia
    r.AL.arm.rotation.set(MR.lerp(-0.1 - sw * 0.4, -1.56, aim) + rec * 0.2 + rl * 0.3, 0, MR.lerp(-0.08, -0.34, aim));
    r.AL.elbow.rotation.set(MR.lerp(-0.35, -0.2, aim) - rl * 0.5, 0, 0);
    r.head.rotation.x = MR.lerp(0.05, -0.04, aim) + rec * -0.05;
  };

  /* ---------- caixa de suprimento (melhoria 4) ---------- */
  M.CRATES = {
    vida: { c: '#ff3b5c', n: 'Kit médico', fx: '+35 de vida' },
    escudo: { c: '#3b9dff', n: 'Escudo', fx: '+50 de escudo' },
    municao: { c: '#ffd60a', n: 'Munição', fx: 'Pente cheio e recarga rápida' },
    furia: { c: '#b05cff', n: 'Fúria', fx: 'Dano dobrado por 10 s' },
  };
  const iconTex = {};
  function crateIcon(kind) {
    if (iconTex[kind]) return iconTex[kind];
    const col = M.CRATES[kind].c;
    iconTex[kind] = canvasTex(128, 128, (g, w) => {
      g.fillStyle = '#15171c'; g.fillRect(0, 0, w, w);
      g.strokeStyle = col; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, w - 16);
      g.fillStyle = col; g.strokeStyle = col;
      const c = w / 2;
      if (kind === 'vida') { g.fillRect(c - 12, c - 36, 24, 72); g.fillRect(c - 36, c - 12, 72, 24); }
      else if (kind === 'escudo') {
        g.beginPath(); g.moveTo(c, c - 40); g.lineTo(c + 34, c - 26); g.lineTo(c + 28, c + 14); g.lineTo(c, c + 40); g.lineTo(c - 28, c + 14); g.lineTo(c - 34, c - 26); g.closePath(); g.fill();
      } else if (kind === 'municao') {
        for (let i = -1; i <= 1; i++) { g.fillRect(c + i * 26 - 8, c - 18, 16, 46); g.beginPath(); g.arc(c + i * 26, c - 18, 8, Math.PI, 0); g.fill(); }
      } else {
        g.beginPath(); g.moveTo(c, c - 42); g.quadraticCurveTo(c + 36, c - 4, c + 22, c + 30); g.quadraticCurveTo(c, c + 46, c - 22, c + 30);
        g.quadraticCurveTo(c - 36, c - 4, c, c - 42); g.fill();
        g.fillStyle = '#15171c'; g.beginPath(); g.arc(c, c + 16, 12, 0, Math.PI * 2); g.fill();
      }
    });
    return iconTex[kind];
  }
  M.crate = (kind) => {
    const g = new T.Group();
    const col = new T.Color(M.CRATES[kind].c);
    const inner = new T.Group(); g.add(inner);
    const faceMat = new T.MeshLambertMaterial({ map: crateIcon(kind), emissive: col.clone().multiplyScalar(0.25) });
    const cube = new T.Mesh(new T.BoxGeometry(0.42, 0.42, 0.42), faceMat); inner.add(cube);
    const edgeMat = basic(col);
    const e = 0.03, s = 0.44;
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => {
      const v1 = box(e, s, e, edgeMat); v1.position.set(a * s / 2, 0, b * s / 2); inner.add(v1);
      const v2 = box(s, e, e, edgeMat); v2.position.set(0, a * s / 2, b * s / 2); inner.add(v2);
      const v3 = box(e, e, s, edgeMat); v3.position.set(a * s / 2, b * s / 2, 0); inner.add(v3);
    });
    const halo = new T.Sprite(new T.SpriteMaterial({ map: M.tex.glow, color: col, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.8 }));
    halo.scale.set(1.4, 1.4, 1); g.add(halo);
    const beam = new T.Mesh(new T.CylinderGeometry(0.05, 0.09, 5, 8, 1, true), new T.MeshBasicMaterial({ map: M.tex.beam, color: col, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    beam.position.y = 2.5; g.add(beam);
    g.userData = { inner, halo, beam, kind };
    return g;
  };

  /* ---------- efeitos ---------- */
  M.flash = () => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: M.tex.flash, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    s.scale.set(0.35, 0.35, 1); s.visible = false;
    return s;
  };
  const beamGeo = new T.CylinderGeometry(1, 1, 1, 6, 1, true); beamGeo.translate(0, 0.5, 0);
  M.line = (color, radius, opacity) => {
    const m = new T.Mesh(beamGeo, new T.MeshBasicMaterial({ color, transparent: true, opacity: opacity == null ? 0.8 : opacity, blending: T.AdditiveBlending, depthWrite: false }));
    m.userData.r = radius || 0.008;
    m.visible = false; m.frustumCulled = false;
    return m;
  };
  const up = new T.Vector3(0, 1, 0), tmpV = new T.Vector3();
  M.setLine = (m, from, to) => {
    tmpV.subVectors(to, from);
    const len = tmpV.length();
    if (len < 1e-4) { m.visible = false; return; }
    m.position.copy(from);
    m.quaternion.setFromUnitVectors(up, tmpV.multiplyScalar(1 / len));
    m.scale.set(m.userData.r, len, m.userData.r);
    m.visible = true;
  };

  /* partículas simples (faíscas, poeira, confete) */
  M.Particles = class {
    constructor(scene, n) {
      this.n = n; this.items = [];
      for (let i = 0; i < n; i++) {
        const s = new T.Sprite(new T.SpriteMaterial({ map: M.tex.glow, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
        s.visible = false; scene.add(s);
        this.items.push({ s, v: new T.Vector3(), life: 0, max: 1, size: 0.1, g: 0 });
      }
      this.i = 0;
    }
    burst(pos, color, count, speed, size, life, grav) {
      for (let k = 0; k < count; k++) {
        const p = this.items[this.i]; this.i = (this.i + 1) % this.n;
        p.s.position.copy(pos);
        p.v.set(MR.rand(-1, 1), MR.rand(-0.3, 1), MR.rand(-1, 1)).normalize().multiplyScalar(speed * MR.rand(0.4, 1));
        p.life = p.max = life * MR.rand(0.6, 1); p.size = size * MR.rand(0.6, 1.2); p.g = grav == null ? -4 : grav;
        p.s.material.color.set(color); p.s.visible = true;
      }
    }
    update(dt) {
      for (const p of this.items) {
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) { p.s.visible = false; continue; }
        p.v.y += p.g * dt;
        p.s.position.addScaledVector(p.v, dt);
        const k = p.life / p.max;
        p.s.material.opacity = k;
        p.s.scale.setScalar(p.size * (0.5 + k * 0.5));
      }
    }
    clear() { for (const p of this.items) { p.life = 0; p.s.visible = false; } }
  };

  /* ---------- sala virtual (sem câmera ou no PC) ---------- */
  M.virtualRoom = () => {
    const g = new T.Group();
    const floorTex = canvasTex(256, 256, (c, w) => {
      c.fillStyle = '#c9c4d6'; c.fillRect(0, 0, w, w);
      c.strokeStyle = 'rgba(70,60,110,0.35)'; c.lineWidth = 3;
      for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * w / 4, 0); c.lineTo(i * w / 4, w); c.stroke(); c.beginPath(); c.moveTo(0, i * w / 4); c.lineTo(w, i * w / 4); c.stroke(); }
    });
    floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping; floorTex.repeat.set(10, 10);
    const floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshLambertMaterial({ map: floorTex }));
    floor.rotation.x = -Math.PI / 2; g.add(floor);
    const wallMat = new T.MeshLambertMaterial({ color: 0xdcd6ec, side: T.BackSide });
    const walls = new T.Mesh(new T.BoxGeometry(34, 6, 34), wallMat); walls.position.y = 3; g.add(walls);
    const propMat = lam(0x9a93b3), propDark = lam(0x5f5a78);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.2, d = 9 + (i % 3) * 3.2;
      const big = i % 4 === 0;
      const m = big ? cyl(0.5, 0.5, 5.6, propDark, 8) : box(1.2, 0.9 + (i % 2) * 0.6, 1.2, propMat);
      m.position.set(Math.sin(a) * d, big ? 2.8 : m.geometry.parameters.height / 2, -Math.cos(a) * d);
      m.rotation.y = a;
      g.add(m);
    }
    return g;
  };
})(window.MR);
