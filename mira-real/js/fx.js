/* Mira Real — camada 2D: mira, marcador de acerto, dano somado, setas, bússola, tela vermelha, nomes em cima das pessoas */
(function (MR) {
  'use strict';
  const F = (MR.fx = {});
  let cv, g, W = 1, H = 1, dpr = 1;
  let kickV = 0, redV = 0, hurtPan = 0, lowPulse = 0;
  const markers = [], nums = new Map(), floats = [];
  const pt = {};
  const FONT = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif';

  F.init = (canvas) => { cv = canvas; g = cv.getContext('2d'); F.resize(); MR.on('resize', F.resize); };
  F.resize = () => {
    W = window.innerWidth; H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  F.canvas = () => cv;
  F.kick = (k) => { kickV = Math.min(1.6, kickV + k); };
  F.hurt = (k, pan) => { redV = Math.min(1, redV + k); hurtPan = pan || 0; };
  F.marker = (kind) => { markers.push({ t: 0, kind }); if (markers.length > 6) markers.shift(); };
  F.dmgNumber = (key, target, total, head) => {
    const old = nums.get(key);
    nums.set(key, { target, total, head: head || (old && old.head && MR.now() - old.at < 400), at: MR.now(), pop: 1 });
  };
  F.float = (text, x, y, color, size) => floats.push({ text, x, y, color: color || '#fff', size: size || 22, t: 0 });
  F.reset = () => { markers.length = 0; nums.clear(); floats.length = 0; redV = 0; kickV = 0; };

  function txt(s, x, y, size, color, align, stroke) {
    g.font = 'italic 800 ' + size + 'px ' + FONT;
    g.textAlign = align || 'center'; g.textBaseline = 'middle';
    if (stroke !== false) { g.lineWidth = Math.max(3, size / 5); g.strokeStyle = 'rgba(8,10,30,0.75)'; g.strokeText(s, x, y); }
    g.fillStyle = color; g.fillText(s, x, y);
  }
  function rrect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  /* ---------- quadro ---------- */
  // c: { game, enemies, crates, people, scan, crossColor, spreadPx, scope, hpPct, revive, down }
  F.draw = (dt, c) => {
    g.clearRect(0, 0, W, H);
    kickV = Math.max(0, kickV - dt * 6);
    redV = Math.max(0, redV - dt * 1.6);
    if (c.scan) drawScan(c.scan);
    if (!c.game) return;
    if (c.people) drawPeople(c.people, c);
    if (c.enemies) drawEnemyBars(c.enemies);
    drawNums(dt);
    if (c.enemies || c.crates) drawArrows(c.enemies || [], c.crates || []);
    if (c.scope) drawScope();
    drawCompass(c.enemies || [], c.crates || []);
    if (!c.down) drawCross(c);
    drawMarkers(dt);
    if (c.revive > 0) drawRevive(c.revive);
    drawFloats(dt);
    drawRed(dt, c.hpPct == null ? 1 : c.hpPct, c.down);
  };

  /* ---------- mira ---------- */
  function drawCross(c) {
    const cx = W / 2, cy = H / 2;
    const gap = 6 + (c.spreadPx || 0) + kickV * 9;
    const len = 9, col = c.crossColor || '#ffffff';
    g.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      g.strokeStyle = pass ? col : 'rgba(0,0,0,0.45)';
      g.lineWidth = pass ? 2.2 : 4.5;
      g.beginPath();
      g.moveTo(cx - gap - len, cy); g.lineTo(cx - gap, cy);
      g.moveTo(cx + gap, cy); g.lineTo(cx + gap + len, cy);
      g.moveTo(cx, cy - gap - len); g.lineTo(cx, cy - gap);
      g.moveTo(cx, cy + gap); g.lineTo(cx, cy + gap + len);
      g.stroke();
    }
    g.fillStyle = col; g.beginPath(); g.arc(cx, cy, 1.8, 0, Math.PI * 2); g.fill();
  }
  function drawScope() {
    const cx = W / 2, cy = H / 2, r = Math.min(W, H) * 0.47;
    g.fillStyle = 'rgba(0,0,0,0.92)';
    g.beginPath(); g.rect(0, 0, W, H); g.arc(cx, cy, r, 0, Math.PI * 2, true); g.fill();
    g.strokeStyle = 'rgba(10,10,10,0.85)'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx - r * 0.25, cy); g.moveTo(cx + r * 0.25, cy); g.lineTo(cx + r, cy); g.moveTo(cx, cy + r * 0.25); g.lineTo(cx, cy + r); g.stroke();
    g.fillStyle = 'rgba(10,10,10,0.85)';
    for (let i = 1; i <= 4; i++) { const d = r * 0.06 * i; g.fillRect(cx + d * 2 - 1.5, cy - 1.5, 3, 3); g.fillRect(cx - d * 2 - 1.5, cy - 1.5, 3, 3); g.fillRect(cx - 1.5, cy + d * 2 - 1.5, 3, 3); }
    g.strokeStyle = 'rgba(25,227,234,0.55)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
  }
  function drawMarkers(dt) {
    const cx = W / 2, cy = H / 2;
    for (let i = markers.length - 1; i >= 0; i--) {
      const m = markers[i];
      m.t += dt;
      const life = m.kind === 'kill' ? 0.5 : 0.28;
      if (m.t > life) { markers.splice(i, 1); continue; }
      const k = 1 - m.t / life;
      const col = m.kind === 'kill' ? '#ff3b4a' : m.kind === 'head' ? '#ffd60a' : m.kind === 'ally' ? '#35e86c' : '#ffffff';
      const r0 = m.kind === 'kill' ? 10 : 8, r1 = (m.kind === 'kill' ? 22 : 16) + (1 - k) * 4;
      g.globalAlpha = k;
      for (let pass = 0; pass < 2; pass++) {
        g.strokeStyle = pass ? col : 'rgba(0,0,0,0.5)'; g.lineWidth = pass ? (m.kind === 'kill' ? 3.4 : 2.6) : 5;
        g.beginPath();
        for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { g.moveTo(cx + sx * r0, cy + sy * r0); g.lineTo(cx + sx * r1, cy + sy * r1); }
        g.stroke();
      }
      g.globalAlpha = 1;
    }
  }

  /* ---------- dano somado no alvo (como no vídeo: 23, 46, 69…) ---------- */
  function targetScreen(t) {
    if (t.head && t.head.isVector3) { MR.ar.project(t.head, pt); return pt.behind ? null : [pt.x, pt.y, 1]; }
    if (t.hx != null) return [t.hx, t.hy, t.hs || 1];
    return null;
  }
  function drawNums(dt) {
    const now = MR.now();
    nums.forEach((n, key) => {
      const age = (now - n.at) / 1000;
      if (age > 1.5) { nums.delete(key); return; }
      const p = targetScreen(n.target);
      if (!p) return;
      n.pop = Math.max(0, n.pop - dt * 7);
      const a = age > 1.1 ? 1 - (age - 1.1) / 0.4 : 1;
      const size = 26 * (1 + n.pop * 0.45) * MR.clamp(p[2], 0.8, 1.3);
      g.globalAlpha = a;
      txt(String(n.total), p[0] + 30, p[1] - 22 - age * 8, size, n.head ? '#ffd60a' : '#ffffff', 'left');
      if (n.head && age < 0.8) txt('CABEÇA!', p[0] + 32, p[1] - 46 - age * 8, 15, '#ffd60a', 'left');
      g.globalAlpha = 1;
    });
  }

  /* ---------- barra de vida em cima das Sombras ---------- */
  function drawEnemyBars(list) {
    for (const e of list) {
      if (e.state === 'dead' || e.boss || e.rise < 1) continue;
      if (e.hp >= e.maxHp && e.state !== 'aim') continue;
      MR.ar.project(e.head, pt);
      if (!pt.on) continue;
      const w = 50, h = 6, x = pt.x - w / 2, y = pt.y - 34;
      g.fillStyle = 'rgba(10,12,30,0.7)'; rrect(x - 2, y - 2, w + 4, h + 4, 4); g.fill();
      g.fillStyle = '#ff3b4a'; g.fillRect(x, y, w * MR.clamp(e.hp / e.maxHp, 0, 1), h);
      if (e.state === 'aim') {
        const k = MR.clamp(e.t / e.aimDur, 0, 1);
        g.strokeStyle = k > 0.75 ? '#ff3b4a' : '#ffd60a'; g.lineWidth = 2.5;
        g.beginPath(); g.arc(pt.x, y - 14, 7, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.stroke();
      }
    }
  }

  /* ---------- setas pra quem está fora da tela ---------- */
  function edgePoint(x, y, behind) {
    let dx = x - W / 2, dy = y - H / 2;
    if (behind) { dx = -dx; dy = -dy; if (Math.abs(dx) < 1 && Math.abs(dy) < 1) dy = 1; }
    const a = Math.atan2(dy, dx);
    const mx = W / 2 - 46, my = H / 2 - 46;
    const t = Math.min(mx / Math.abs(Math.cos(a) || 1e-6), my / Math.abs(Math.sin(a) || 1e-6));
    return [W / 2 + Math.cos(a) * t, H / 2 + Math.sin(a) * t, a];
  }
  function chevron(x, y, a, col, s, alpha) {
    g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = alpha;
    g.fillStyle = col; g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(s, 0); g.lineTo(-s * 0.7, -s * 0.75); g.lineTo(-s * 0.3, 0); g.lineTo(-s * 0.7, s * 0.75); g.closePath();
    g.fill(); g.stroke(); g.restore(); g.globalAlpha = 1;
  }
  function drawArrows(enemies, crates) {
    const t = MR.now() / 1000;
    for (const e of enemies) {
      if (e.state === 'dead' || e.rise < 0.5) continue;
      MR.ar.project(e.head, pt);
      if (pt.on) continue;
      const [x, y, a] = edgePoint(pt.x, pt.y, pt.behind);
      const danger = e.state === 'aim';
      chevron(x, y, a, danger ? '#ff3b4a' : '#ff8080', e.boss ? 17 : 13, danger ? 0.65 + Math.sin(t * 18) * 0.35 : 0.85);
    }
    for (const c of crates) {
      if (c.dead) continue;
      MR.ar.project(c.g.position, pt);
      if (pt.on) continue;
      const [x, y, a] = edgePoint(pt.x, pt.y, pt.behind);
      const col = MR.models.CRATES[c.kind].c;
      g.save(); g.translate(x, y);
      g.fillStyle = col; g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 2;
      g.rotate(Math.PI / 4); g.fillRect(-8, -8, 16, 16); g.strokeRect(-8, -8, 16, 16); g.restore();
      chevron(x + Math.cos(a) * 18, y + Math.sin(a) * 18, a, col, 8, 0.9);
    }
  }

  /* ---------- bússola no topo ---------- */
  function drawCompass(enemies, crates) {
    const yaw = MR.ar.camYaw();
    const w = Math.min(W * 0.4, 440), x0 = W / 2 - w / 2, y = 12, h = 24;
    const range = Math.PI / 2.4;
    const grad = g.createLinearGradient(x0, 0, x0 + w, 0);
    grad.addColorStop(0, 'rgba(8,10,40,0)'); grad.addColorStop(0.15, 'rgba(8,10,40,0.42)'); grad.addColorStop(0.85, 'rgba(8,10,40,0.42)'); grad.addColorStop(1, 'rgba(8,10,40,0)');
    g.fillStyle = grad; g.fillRect(x0, y, w, h);
    const toX = (b) => { const d = MR.wrap(b - yaw); return Math.abs(d) > range ? null : W / 2 + (d / range) * (w / 2); };
    g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 1.5;
    const labels = { 0: 'FRENTE', 90: 'DIR', 180: 'TRÁS', 270: 'ESQ' };
    for (let deg = 0; deg < 360; deg += 15) {
      const xx = toX(deg * Math.PI / 180);
      if (xx == null) continue;
      const fade = 1 - Math.abs(xx - W / 2) / (w / 2);
      g.globalAlpha = MR.clamp(fade * 1.6, 0, 1);
      if (labels[deg]) txt(labels[deg], xx, y + h / 2 + 1, 12, '#ffffff', 'center', false);
      else { g.beginPath(); g.moveTo(xx, y + (deg % 45 ? 9 : 6)); g.lineTo(xx, y + h - (deg % 45 ? 9 : 6)); g.stroke(); }
    }
    g.globalAlpha = 1;
    for (const e of enemies) {
      if (e.state === 'dead') continue;
      const xx = toX(Math.atan2(e.pos.x, -e.pos.z));
      if (xx == null) continue;
      g.fillStyle = e.state === 'aim' ? '#ff3b4a' : '#ff8a8a';
      g.beginPath(); g.moveTo(xx, y + h + 7); g.lineTo(xx - 5, y + h + 1); g.lineTo(xx + 5, y + h + 1); g.fill();
    }
    for (const c of crates) {
      if (c.dead) continue;
      const xx = toX(Math.atan2(c.g.position.x, -c.g.position.z));
      if (xx == null) continue;
      g.fillStyle = MR.models.CRATES[c.kind].c; g.fillRect(xx - 4, y + h + 2, 8, 8);
    }
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(W / 2, y - 1); g.lineTo(W / 2 - 4, y - 6); g.lineTo(W / 2 + 4, y - 6); g.fill();
  }

  /* ---------- tela vermelha quando leva tiro ---------- */
  function drawRed(dt, hpPct, down) {
    lowPulse += dt * (hpPct < 0.3 ? 5 : 0);
    let a = redV * 0.8;
    if (hpPct < 0.3 && !down) a = Math.max(a, 0.22 + Math.sin(lowPulse) * 0.12);
    if (a <= 0.01) return;
    const cx = W / 2 - hurtPan * W * 0.18;
    const r = g.createRadialGradient(cx, H / 2, Math.min(W, H) * 0.22, cx, H / 2, Math.max(W, H) * 0.72);
    r.addColorStop(0, 'rgba(255,20,50,0)'); r.addColorStop(1, 'rgba(235,10,40,' + MR.clamp(a, 0, 0.9) + ')');
    g.fillStyle = r; g.fillRect(0, 0, W, H);
  }

  function drawFloats(dt) {
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.t += dt;
      if (f.t > 1.3) { floats.splice(i, 1); continue; }
      g.globalAlpha = f.t > 0.9 ? 1 - (f.t - 0.9) / 0.4 : 1;
      txt(f.text, f.x, f.y - f.t * 30, f.size, f.color);
      g.globalAlpha = 1;
    }
  }
  function drawRevive(k) {
    const cx = W / 2, cy = H / 2;
    g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(cx, cy, 34, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#35e86c'; g.beginPath(); g.arc(cx, cy, 34, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.stroke();
    txt('REVIVENDO', cx, cy + 52, 16, '#35e86c');
  }

  /* ---------- pessoas reais (multijogador) ---------- */
  const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
  function drawSkeleton(s, col, width, alpha) {
    g.strokeStyle = col; g.lineWidth = width; g.lineCap = 'round'; g.globalAlpha = alpha;
    g.beginPath();
    for (const [a, b] of BONES) {
      const A = s[a], B = s[b];
      if (!A || !B || A[2] < 0.55 || B[2] < 0.55) continue;
      g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]);
    }
    g.stroke(); g.globalAlpha = 1;
  }
  function drawPeople(list, c) {
    for (const p of list) {
      if (!p.sc || MR.now() - p.seen > MR.vision.stale()) continue;
      const info = p.info || { name: '?', color: '#c9c9d6', hp: null, max: 100, unknown: true };
      const w = MR.clamp(p.size * 0.16, 4, 22);
      if (MR.settings.tags) {
        drawSkeleton(p.sc, 'rgba(0,0,0,0.5)', w + 3, 0.25);
        drawSkeleton(p.sc, info.color, w, info.ally ? 0.3 : 0.45);
      }
      const hx = p.hx, hy = p.hy - p.hr - 16;
      // etiqueta com nome e vida (como a etiqueta ao lado do alvo no vídeo)
      g.font = 'italic 800 15px ' + FONT;
      const name = info.down ? info.name + ' · CAÍDO' : info.name;
      const tw = Math.max(64, g.measureText(name).width + 18);
      g.fillStyle = 'rgba(8,10,34,0.72)'; rrect(hx - tw / 2, hy - 26, tw, info.hp == null ? 22 : 30, 6); g.fill();
      g.fillStyle = info.color; g.fillRect(hx - tw / 2, hy - 26, 4, info.hp == null ? 22 : 30);
      txt(name, hx + 2, hy - 15, 15, info.down ? '#ffd60a' : '#ffffff', 'center', false);
      if (info.hp != null) {
        g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(hx - tw / 2 + 9, hy - 3, tw - 18, 4);
        g.fillStyle = info.ally ? '#35e86c' : '#ff3b4a'; g.fillRect(hx - tw / 2 + 9, hy - 3, (tw - 18) * MR.clamp(info.hp / info.max, 0, 1), 4);
      }
      if (info.down) {
        g.globalAlpha = 0.6 + Math.sin(MR.now() / 160) * 0.3;
        g.fillStyle = '#ffd60a'; g.fillRect(hx - 4, p.hy - 12, 8, 24); g.fillRect(hx - 12, p.hy - 4, 24, 8);
        g.globalAlpha = 1;
      }
    }
  }

  /* ---------- scanner de roupa ---------- */
  function drawScan(s) {
    if (s.person && s.person.sc) {
      drawSkeleton(s.person.sc, 'rgba(0,0,0,0.5)', 9, 0.5);
      drawSkeleton(s.person.sc, '#35e86c', 5, 0.9);
      if (s.points) {
        for (const q of s.points) { g.fillStyle = q[2]; g.beginPath(); g.arc(q[0], q[1], 4, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1; g.stroke(); }
      }
    }
    if (s.progress > 0) {
      g.strokeStyle = '#35e86c'; g.lineWidth = 6;
      g.beginPath(); g.arc(W / 2, H / 2, 44, -Math.PI / 2, -Math.PI / 2 + s.progress * Math.PI * 2); g.stroke();
    }
  }
})(window.MR);
