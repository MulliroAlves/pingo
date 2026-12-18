/* Mira Real — realidade aumentada: câmera de fundo, giroscópio, cena 3D e vitrine das armas */
(function (MR) {
  'use strict';
  const T = THREE;
  const AR = (MR.ar = {
    mode: 'off', hasCam: false, facing: 'environment', zoom: 1, red: 0, gray: 0, gyro: false,
    W: 1, H: 1, yawOff: 0, dragYaw: 0, dragPitch: 0, inputMode: 'drag', camErr: '',
  });
  let renderer, bgScene, bgCam, bgMat, video, videoTex, stream;
  let scene, camera, room, showScene, showCam, showGun, showPanel, showId = '';
  const qDev = new T.Quaternion(), qTarget = new T.Quaternion(), qYaw = new T.Quaternion();
  const euler = new T.Euler(), zee = new T.Vector3(0, 0, 1), q0 = new T.Quaternion();
  const q1 = new T.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
  const yAxis = new T.Vector3(0, 1, 0);
  const ori = { a: 0, b: 0, g: 0, at: 0 };

  AR.init = (canvas, vid) => {
    video = vid;
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    renderer.setClearColor(0x0d1240, 1);
    AR.renderer = renderer;

    // fundo: vídeo da câmera com filtro
    bgScene = new T.Scene();
    bgCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    bgMat = new T.ShaderMaterial({
      uniforms: {
        tex: { value: null }, uvScale: { value: new T.Vector2(1, 1) }, zoom: { value: 1 }, mirror: { value: 0 },
        grade: { value: 1 }, gray: { value: 0 },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: [
        'precision mediump float;',
        'uniform sampler2D tex; uniform vec2 uvScale; uniform float zoom, mirror, grade, gray;',
        'varying vec2 vUv;',
        'void main(){',
        '  vec2 p = (vUv - 0.5) * uvScale / zoom;',
        '  if (mirror > 0.5) p.x = -p.x;',
        '  vec3 c = texture2D(tex, p + 0.5).rgb;',
        '  float l = dot(c, vec3(0.299, 0.587, 0.114));',
        '  vec3 cool = mix(c, vec3(l), 0.32) * vec3(0.95, 0.93, 1.08) + vec3(0.04, 0.03, 0.08);',
        '  c = mix(c, cool, grade);',
        '  c = mix(c, vec3(l * 0.85), gray);',
        '  vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.5;',
        '  gl_FragColor = vec4(c, 1.0);',
        '}',
      ].join('\n'),
      depthTest: false, depthWrite: false,
    });
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), bgMat); quad.frustumCulled = false; bgScene.add(quad);

    // mundo 3D
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(40, 1, 0.05, 120);
    camera.position.set(0, 0, 0);
    scene.add(camera);
    scene.add(new T.HemisphereLight(0xeef0ff, 0x4a4560, 0.95));
    const sun = new T.DirectionalLight(0xffffff, 0.75); sun.position.set(2, 5, 3); scene.add(sun);
    room = MR.models.virtualRoom(); room.position.y = -1.45; room.visible = false; scene.add(room);
    AR.scene = scene; AR.camera = camera;

    // vitrine das armas (menus e vitória)
    showScene = new T.Scene();
    showScene.background = (() => {
      const c = document.createElement('canvas'); c.width = 4; c.height = 256;
      const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#2446ff'); gr.addColorStop(0.55, '#1532e0'); gr.addColorStop(1, '#0b1a8f');
      g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
      return new T.CanvasTexture(c);
    })();
    showCam = new T.PerspectiveCamera(30, 1, 0.1, 50); showCam.position.set(0, 0.05, 2.6);
    showScene.add(new T.AmbientLight(0xb8c4ff, 0.7));
    const key = new T.DirectionalLight(0xffffff, 1.1); key.position.set(1.5, 2, 2.5); showScene.add(key);
    const rim = new T.DirectionalLight(0x7fe8ff, 0.9); rim.position.set(-2, 1, -2); showScene.add(rim);
    showPanel = new T.Mesh(new T.PlaneGeometry(3.2, 1.1), new T.MeshBasicMaterial({ color: 0x3a63ff, transparent: true, opacity: 0.55 }));
    showPanel.position.set(0, -0.02, -0.6); showPanel.rotation.z = 0.06;
    showPanel.geometry.attributes.position.setX(0, -1.45); showPanel.geometry.attributes.position.setX(2, -1.75);
    showScene.add(showPanel);
    AR.showX = 0;

    window.addEventListener('deviceorientation', onOrient, true);
    AR.resize();
    window.addEventListener('resize', AR.resize);
    if (screen.orientation) screen.orientation.addEventListener('change', () => setTimeout(AR.resize, 120));
    setupDrag(canvas);
  };

  /* ---------- tamanho e campo de visão ---------- */
  AR.resize = () => {
    const W = window.innerWidth, H = window.innerHeight;
    AR.W = W; AR.H = H;
    const pr = Math.min(window.devicePixelRatio || 1, MR.settings.hq ? 2 : 1.35);
    renderer.setPixelRatio(pr);
    renderer.setSize(W, H, false);
    showCam.aspect = W / H; showCam.updateProjectionMatrix();
    // celular em pé: afasta a câmera da vitrine e sobe a arma pra não cobrir os textos
    const asp = W / H, z = asp < 1 ? Math.min(6.5, 2.7 / asp) : 2.6;
    showCam.position.set(0, 0.05, z);
    AR.showY = asp < 1 ? z * 0.268 * 0.42 : 0.04;
    if (showPanel) showPanel.position.y = AR.showY - 0.06;
    updateFov();
    MR.emit('resize', W, H);
  };
  function videoDims() {
    if (AR.hasCam && video.videoWidth) return [video.videoWidth, video.videoHeight];
    return [16, 9];
  }
  function updateFov() {
    const As = AR.W / AR.H;
    const [vw, vh] = videoDims();
    const Av = vw / vh;
    let sx = 1, sy = 1;
    if (As > Av) sy = Av / As; else sx = As / Av;
    bgMat.uniforms.uvScale.value.set(sx, sy);
    bgMat.uniforms.zoom.value = AR.zoom;
    // campo de visão horizontal mostrado na tela
    const full = (AR.hasCam ? MR.settings.fov : 74) * Math.PI / 180;
    const vwFov = (AR.hasCam && vw < vh) ? full * vw / vh : full; // câmera em pé (raro)
    const hf = 2 * Math.atan(Math.tan(vwFov / 2) * (AR.hasCam ? sx : 1) / AR.zoom);
    const vf = 2 * Math.atan(Math.tan(hf / 2) / As);
    camera.fov = vf * 180 / Math.PI; camera.aspect = As; camera.updateProjectionMatrix();
    AR.hfov = hf;
    AR.pxPerRad = AR.W / 2 / Math.tan(hf / 2);
    AR.uvScale = [sx, sy];
  }
  AR.setZoom = (z) => { AR.zoom = z; updateFov(); };

  // ponto normalizado do vídeo (0..1, y pra baixo) → pixels da tela
  AR.videoToScreen = (nx, ny) => {
    const [sx, sy] = AR.uvScale, z = AR.zoom;
    let ux = nx - 0.5;
    if (bgMat.uniforms.mirror.value > 0.5) ux = -ux;
    const vx = ux * z / sx + 0.5, vy = (0.5 - ny) * z / sy + 0.5;
    return [vx * AR.W, (1 - vy) * AR.H];
  };

  /* ---------- câmera do celular ---------- */
  AR.startCamera = async (facing) => {
    AR.stopCamera();
    AR.facing = facing || 'environment';
    AR.camErr = '';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { AR.camErr = 'nocam'; useRoom(); return false; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: AR.facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } },
      });
      video.srcObject = stream;
      video.muted = true; video.playsInline = true;
      await video.play().catch(() => {});
      const t0 = MR.now();
      while (!video.videoWidth && MR.now() - t0 < 4000) await new Promise((r) => setTimeout(r, 50));
      if (!videoTex) {
        videoTex = new T.VideoTexture(video);
        videoTex.minFilter = T.LinearFilter; videoTex.magFilter = T.LinearFilter; videoTex.generateMipmaps = false;
      }
      bgMat.uniforms.tex.value = videoTex;
      bgMat.uniforms.mirror.value = AR.facing === 'user' ? 1 : 0;
      AR.hasCam = true;
      room.visible = false;
      updateFov();
      return true;
    } catch (e) {
      AR.camErr = (e && e.name) || 'erro';
      useRoom();
      return false;
    }
  };
  function useRoom() { AR.hasCam = false; room.visible = true; updateFov(); }
  AR.useRoom = useRoom;
  AR.stopCamera = () => {
    if (stream) { stream.getTracks().forEach((t) => { try { t.stop(); } catch (e) { /* ok */ } }); stream = null; }
    AR.hasCam = false;
  };
  AR.video = () => video;

  /* ---------- giroscópio ---------- */
  function onOrient(e) {
    if (e.alpha == null && e.beta == null) return;
    ori.a = (e.alpha || 0) * Math.PI / 180; ori.b = (e.beta || 0) * Math.PI / 180; ori.g = (e.gamma || 0) * Math.PI / 180;
    if (!AR.gyro) { AR.gyro = true; AR.inputMode = 'gyro'; ori.first = true; }
    ori.at = MR.now();
  }
  AR.feedOrientation = (a, b, g) => onOrient({ alpha: a, beta: b, gamma: g }); // testes
  function screenAngle() {
    const a = screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : (window.orientation || 0);
    return a * Math.PI / 180;
  }
  function deviceQuat(out) {
    euler.set(ori.b, ori.a, -ori.g, 'YXZ');
    out.setFromEuler(euler);
    out.multiply(q1);
    out.multiply(q0.setFromAxisAngle(zee, -screenAngle()));
    return out;
  }
  const fwd = new T.Vector3();
  const yawOf = (q) => { fwd.set(0, 0, -1).applyQuaternion(q); return Math.atan2(fwd.x, -fwd.z); };
  AR.camYaw = () => yawOf(camera.quaternion);
  AR.camPitch = () => { fwd.set(0, 0, -1).applyQuaternion(camera.quaternion); return Math.asin(MR.clamp(fwd.y, -1, 1)); };

  // "recentralizar": a direção atual vira a frente do jogo
  AR.recenter = () => {
    if (AR.gyro) { deviceQuat(qDev); AR.yawOff = yawOf(qDev); }
    else { AR.dragYaw = 0; AR.dragPitch = 0; }
    AR.snap = true;
  };

  /* ---------- arrastar pra olhar (PC ou celular sem giroscópio) ---------- */
  function setupDrag(canvas) {
    let drag = null;
    const target = document.getElementById('look') || canvas;
    target.addEventListener('pointerdown', (e) => {
      if (AR.mode !== 'game' || AR.gyro) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try { target.setPointerCapture(e.pointerId); } catch (er) { /* ok */ }
    });
    target.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const k = 0.0042 * MR.settings.sens / AR.zoom;
      AR.dragYaw += (e.clientX - drag.x) * k; AR.dragPitch -= (e.clientY - drag.y) * k;
      AR.dragPitch = MR.clamp(AR.dragPitch, -1.2, 1.2);
      drag.x = e.clientX; drag.y = e.clientY;
    });
    const end = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
    target.addEventListener('pointerup', end); target.addEventListener('pointercancel', end);
    // mouse travado (PC)
    document.addEventListener('mousemove', (e) => {
      if (AR.mode !== 'game' || AR.gyro || document.pointerLockElement !== target) return;
      const k = 0.0022 * MR.settings.sens / AR.zoom;
      AR.dragYaw += e.movementX * k; AR.dragPitch -= e.movementY * k;
      AR.dragPitch = MR.clamp(AR.dragPitch, -1.2, 1.2);
    });
    AR.lockTarget = target;
  }
  const keys = {};
  window.addEventListener('keydown', (e) => { keys[e.key] = true; });
  window.addEventListener('keyup', (e) => { keys[e.key] = false; });

  /* ---------- atualização por quadro ---------- */
  AR.update = (dt) => {
    if (AR.gyro && MR.now() - ori.at < 1500) {
      deviceQuat(qDev);
      if (ori.first) { ori.first = false; AR.yawOff = yawOf(qDev); AR.snap = true; }
      qYaw.setFromAxisAngle(yAxis, AR.yawOff);
      qTarget.copy(qYaw).multiply(qDev);
    } else {
      if (keys.ArrowLeft) AR.dragYaw -= dt * 1.6; if (keys.ArrowRight) AR.dragYaw += dt * 1.6;
      if (keys.ArrowUp) AR.dragPitch = Math.min(1.2, AR.dragPitch + dt * 1.2); if (keys.ArrowDown) AR.dragPitch = Math.max(-1.2, AR.dragPitch - dt * 1.2);
      euler.set(AR.dragPitch, -AR.dragYaw, 0, 'YXZ');
      qTarget.setFromEuler(euler);
    }
    if (AR.snap) { camera.quaternion.copy(qTarget); AR.snap = false; }
    else camera.quaternion.slerp(qTarget, 1 - Math.exp(-dt * (AR.gyro ? 38 : 60)));
    camera.updateMatrixWorld();
    if (AR.hasCam && video.videoWidth && (AR._vw !== video.videoWidth || AR._vh !== video.videoHeight)) {
      AR._vw = video.videoWidth; AR._vh = video.videoHeight; updateFov();
    }
    bgMat.uniforms.gray.value = AR.gray;
    bgMat.uniforms.grade.value = MR.settings.filter ? 1 : 0;
    if (AR.mode === 'showcase' && showGun) {
      showGun.rotation.y += dt * 0.5;
      showGun.position.y = (AR.showY || 0.04) + Math.sin(MR.now() / 900) * 0.025;
    }
  };

  /* ---------- desenho ---------- */
  AR.render = () => {
    renderer.autoClear = false;
    renderer.clear();
    if (AR.mode === 'showcase') { renderer.render(showScene, showCam); return; }
    if (AR.mode === 'off') return;
    if (AR.hasCam) renderer.render(bgScene, bgCam);
    if (AR.mode === 'game') renderer.render(scene, camera);
  };

  /* ---------- projeção pra tela ---------- */
  const pv = new T.Vector3();
  AR.project = (v, out) => {
    pv.copy(v).applyMatrix4(camera.matrixWorldInverse);
    const behind = pv.z > -0.05;
    pv.applyMatrix4(camera.projectionMatrix);
    out = out || {};
    out.x = (pv.x * 0.5 + 0.5) * AR.W; out.y = (-pv.y * 0.5 + 0.5) * AR.H;
    out.behind = behind;
    out.on = !behind && out.x >= 0 && out.x <= AR.W && out.y >= 0 && out.y <= AR.H;
    return out;
  };
  // direção (no mundo) de um ponto da tela
  const ndc = new T.Vector3();
  AR.screenRay = (sx, sy, out) => {
    ndc.set((sx / AR.W) * 2 - 1, -(sy / AR.H) * 2 + 1, 0.5).unproject(camera);
    return (out || new T.Vector3()).copy(ndc).sub(camera.position).normalize();
  };

  /* ---------- vitrine ---------- */
  AR.showWeapon = (id, x) => {
    AR.showX = x == null ? AR.showX : x;
    if (showId !== id) {
      if (showGun) { showScene.remove(showGun); showGun.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
      showGun = MR.models.weapon(id);
      const len = showGun.userData.length + 0.3;
      const s = 1.25 / Math.max(0.45, len);
      showGun.scale.setScalar(s);
      showGun.rotation.set(0.12, -Math.PI / 2 + 0.5, 0);
      showScene.add(showGun);
      showId = id;
    }
    showGun.position.x = AR.showX;
    showPanel.position.x = AR.showX;
  };
})(window.MR);
