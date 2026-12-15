/* Pingo: Fúria de Bolso — núcleo: utilidades, armazenamento e controles */
(function () {
  'use strict';
  const PG = (window.PG = window.PG || {});

  PG.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  PG.lerp = (a, b, t) => a + (b - a) * t;
  PG.damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  PG.rand = (a, b) => a + Math.random() * (b - a);
  PG.mulberry = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  PG.angleLerp = (a, b, t) => {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  };
  PG.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  PG.nickKey = (n) => {
    const k = String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '').slice(0, 20);
    return k || 'jogador';
  };
  PG.cleanNick = (n) => String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14);
  PG.fmtTime = (s) => {
    s = Math.max(0, s || 0);
    const m = Math.floor(s / 60), r = s - m * 60;
    return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1);
  };
  PG.store = {
    get(k, def) {
      try { const v = localStorage.getItem('pingo.' + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; }
    },
    set(k, v) { try { localStorage.setItem('pingo.' + k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } },
  };
  PG.isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
  PG.vibrate = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignorado */ } };

  /* ---------------- Controles ---------------- */
  const KEYS = {
    p1: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], jump: ['Space', 'KeyG', 'KeyC'], bark: ['KeyF', 'KeyE', 'KeyQ', 'ShiftLeft', 'KeyV'] },
    p2: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['KeyL', 'Enter', 'Numpad0', 'Period', 'NumpadEnter'], bark: ['KeyK', 'ShiftRight', 'Numpad1', 'Comma', 'KeyJ'] },
    solo: { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], jump: ['Space', 'KeyZ', 'KeyK', 'KeyG', 'Enter'], bark: ['KeyX', 'KeyJ', 'KeyF', 'ShiftLeft', 'ShiftRight', 'KeyE'] },
  };
  const GAME_CODES = new Set();
  Object.values(KEYS).forEach((m) => Object.values(m).forEach((arr) => arr.forEach((c) => GAME_CODES.add(c))));

  function blankSlot() {
    return { x: 0, y: 0, jump: false, bark: false, jumpP: false, barkP: false, pauseP: false, _j: false, _b: false, _p: false };
  }

  class Input {
    constructor() {
      this.keys = new Set();
      this.mode = 'solo'; // 'solo' | 'duo'
      this.slots = [blankSlot(), blankSlot()];
      this.touch = [{ x: 0, y: 0, jump: false, bark: false }, { x: 0, y: 0, jump: false, bark: false }];
      this.lastDevice = PG.isTouch ? 'touch' : 'kb';
      this.onAny = null;
      this.tapped = new Set();
      addEventListener('keydown', (e) => {
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (GAME_CODES.has(e.code) && PG.playing) e.preventDefault();
        if (!e.repeat) this.tapped.add(e.code);
        this.keys.add(e.code);
        this.lastDevice = 'kb';
        if (this.onAny) this.onAny(e);
      });
      addEventListener('keyup', (e) => this.keys.delete(e.code));
      addEventListener('blur', () => this.keys.clear());
    }
    _k(list) { for (let i = 0; i < list.length; i++) if (this.keys.has(list[i])) return true; return false; }
    _t(list) { for (let i = 0; i < list.length; i++) if (this.tapped.has(list[i])) return true; return false; }
    _readKeys(map, s) {
      let x = 0, y = 0;
      if (this._k(map.left)) x -= 1;
      if (this._k(map.right)) x += 1;
      if (this._k(map.up)) y += 1;
      if (this._k(map.down)) y -= 1;
      if (x || y) { s.x += x; s.y += y; }
      if (this._k(map.jump)) s.jump = true;
      if (this._k(map.bark)) s.bark = true;
    }
    _readPad(p, s) {
      if (!p) return;
      const dz = 0.25;
      let ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      if (Math.abs(ax) < dz) ax = 0;
      if (Math.abs(ay) < dz) ay = 0;
      const b = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
      if (b(14)) ax = -1;
      if (b(15)) ax = 1;
      if (b(12)) ay = -1;
      if (b(13)) ay = 1;
      if (ax || ay) { s.x += ax; s.y -= ay; this.lastDevice = 'pad'; }
      if (b(0)) { s.jump = true; this.lastDevice = 'pad'; }
      if (b(2) || b(1) || b(3) || b(5) || b(7)) { s.bark = true; this.lastDevice = 'pad'; }
      if (b(9)) s.pause = true;
    }
    poll() {
      let pads = [];
      try { pads = Array.prototype.filter.call(navigator.getGamepads ? navigator.getGamepads() : [], (p) => p && p.connected); } catch (e) { pads = []; }
      for (let i = 0; i < 2; i++) {
        const s = this.slots[i];
        const prevJ = s.jump, prevB = s.bark, prevP = s.pause;
        s.x = 0; s.y = 0; s.jump = false; s.bark = false; s.pause = false;
        if (this.mode === 'solo') {
          if (i === 0) {
            this._readKeys(KEYS.solo, s);
            pads.forEach((p) => this._readPad(p, s));
          }
        } else {
          this._readKeys(i === 0 ? KEYS.p1 : KEYS.p2, s);
          if (pads.length >= 2) this._readPad(pads[i], s);
          else if (pads.length === 1 && i === 1) this._readPad(pads[0], s);
        }
        const t = this.touch[i];
        if (t.x || t.y) { s.x += t.x; s.y += t.y; }
        if (t.jump) s.jump = true;
        if (t.bark) s.bark = true;
        const m = Math.hypot(s.x, s.y);
        if (m > 1) { s.x /= m; s.y /= m; }
        const map = this.mode === 'solo' ? (i === 0 ? KEYS.solo : null) : (i === 0 ? KEYS.p1 : KEYS.p2);
        const qJ = t.jumpQ || (map && this._t(map.jump));
        const qB = t.barkQ || (map && this._t(map.bark));
        t.jumpQ = false; t.barkQ = false;
        s.jumpP = (s.jump && !prevJ) || !!qJ;
        s.barkP = (s.bark && !prevB) || !!qB;
        s.pauseP = s.pause && !prevP;
      }
      this.tapped.clear();
    }
    clear() {
      this.keys.clear();
      this.tapped.clear();
      this.touch.forEach((t) => { t.x = 0; t.y = 0; t.jump = false; t.bark = false; t.jumpQ = false; t.barkQ = false; });
    }
  }
  PG.Input = Input;

  /* Controles de toque: analógico dinâmico + botões, um conjunto por jogador */
  class TouchUI {
    constructor(root, input) {
      this.root = root;
      this.input = input;
      this.pads = [];
      this.acts = [];
    }
    clear() {
      this.root.innerHTML = '';
      this.pads = [];
      this.acts = [];
      this.input.touch.forEach((t) => { t.x = 0; t.y = 0; t.jump = false; t.bark = false; });
    }
    // cada área de toque é posicionada em % da tela: mesmo que a medida chegue atrasada (iPhone ao girar),
    // os botões nunca ficam fora da tela. Se só mudou o tamanho, reposiciona sem recriar (não solta o dedo).
    layout(rects) {
      if (this.pads.length !== rects.length) {
        this.clear();
        rects.forEach((r) => this._makePad(r));
      } else rects.forEach((r, i) => this._place(this.pads[i], r));
    }
    _place(pad, r) {
      const f = r.f;
      Object.assign(pad.wrap.style, { left: f.l + '%', top: f.t + '%', width: f.w + '%', height: f.h + '%' });
      const small = r.pw < 420;
      pad.jb.classList.toggle('small', small);
      pad.bb.classList.toggle('small', small);
    }
    _makePad(r) {
      const slot = r.slot;
      const t = this.input.touch[slot];
      const wrap = document.createElement('div');
      wrap.className = 'tpad';
      const zone = document.createElement('div');
      zone.className = 'tzone';
      const base = document.createElement('div');
      base.className = 'tbase';
      const knob = document.createElement('div');
      knob.className = 'tknob';
      base.appendChild(knob);
      zone.appendChild(base);
      const hint = document.createElement('div');
      hint.className = 'thint';
      hint.textContent = 'arraste para andar';
      zone.appendChild(hint);
      wrap.appendChild(zone);
      const jb = document.createElement('div');
      jb.className = 'tbtn tjump';
      jb.innerHTML = '<span>PULAR</span>';
      const bb = document.createElement('div');
      bb.className = 'tbtn tbark';
      bb.innerHTML = '<span>LATIR</span>';
      wrap.appendChild(jb);
      wrap.appendChild(bb);
      this.root.appendChild(wrap);

      let pid = null, ox = 0, oy = 0;
      const R = 52;
      const setKnob = (dx, dy) => { knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; };
      zone.addEventListener('pointerdown', (e) => {
        if (pid !== null) return;
        e.preventDefault();
        pid = e.pointerId;
        try { zone.setPointerCapture(pid); } catch (er) { /* ok */ }
        const zr = zone.getBoundingClientRect();
        ox = e.clientX; oy = e.clientY;
        base.style.left = (ox - zr.left) + 'px';
        base.style.top = (oy - zr.top) + 'px';
        base.classList.add('on');
        hint.style.opacity = '0';
        setKnob(0, 0);
        if (PG.audio) PG.audio.unlock();
      });
      zone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== pid) return;
        let dx = e.clientX - ox, dy = e.clientY - oy;
        const d = Math.hypot(dx, dy);
        if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
        setKnob(dx, dy);
        let x = dx / R, y = -dy / R;
        const m = Math.hypot(x, y);
        if (m < 0.12) { x = 0; y = 0; }
        t.x = x; t.y = y;
      });
      const end = (e) => {
        if (e.pointerId !== pid) return;
        pid = null;
        t.x = 0; t.y = 0;
        base.classList.remove('on');
        setKnob(0, 0);
      };
      zone.addEventListener('pointerup', end);
      zone.addEventListener('pointercancel', end);
      zone.addEventListener('lostpointercapture', end);
      const btn = (el, key) => {
        let bp = null;
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          bp = e.pointerId;
          try { el.setPointerCapture(bp); } catch (er) { /* ok */ }
          t[key] = true;
          t[key + 'Q'] = true;
          el.classList.add('down');
          if (PG.audio) PG.audio.unlock();
        });
        const up = (e) => { if (e.pointerId !== bp) return; bp = null; t[key] = false; el.classList.remove('down'); };
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        el.addEventListener('lostpointercapture', up);
      };
      btn(jb, 'jump');
      btn(bb, 'bark');
      const pad = { wrap, jb, bb };
      this.pads.push(pad);
      this._place(pad, r);
      this.acts[slot] = { el: bb, span: bb.querySelector('span'), mode: '' };
    }
    setAction(slot, mode) {
      const a = this.acts[slot];
      if (!a || a.mode === mode) return;
      a.mode = mode;
      a.span.textContent = { pee: 'XIXI', dig: 'CAVAR', growl: 'ROSNAR', bite: 'MORDER' }[mode] || 'LATIR';
      a.el.classList.toggle('pee', mode === 'pee');
      a.el.classList.toggle('dig', mode === 'dig');
      a.el.classList.toggle('growl', mode === 'growl');
      a.el.classList.toggle('bite', mode === 'bite');
    }
  }
  PG.TouchUI = TouchUI;
})();
