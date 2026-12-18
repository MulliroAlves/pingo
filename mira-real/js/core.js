/* Mira Real — núcleo: utilidades, perfil, ajustes, recordes e armas */
window.MR = window.MR || {};
(function (MR) {
  'use strict';

  MR.VERSION = '1.0.3';
  MR.$ = (id) => document.getElementById(id);
  MR.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  MR.lerp = (a, b, t) => a + (b - a) * t;
  MR.rand = (a, b) => a + Math.random() * (b - a);
  MR.randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  MR.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  MR.now = () => performance.now();
  MR.wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  MR.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  MR.ease = { out: (t) => 1 - (1 - t) * (1 - t), inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2), back: (t) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2) };

  // gerador previsível (para ondas iguais em todos os aparelhos no modo Juntos)
  MR.rng = (seed) => {
    let s = seed >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return (s % 100000) / 100000; };
  };

  /* ---------- armazenamento local ---------- */
  const KEY = 'mirareal.v1.';
  MR.store = {
    get(k, def) { try { const v = localStorage.getItem(KEY + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
    set(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) { /* sem espaço ou bloqueado */ } },
  };

  /* ---------- cores dos jogadores ---------- */
  MR.COLORS = [
    { n: 'Verde', c: '#35e86c' }, { n: 'Azul', c: '#3b82ff' }, { n: 'Laranja', c: '#ff8a1f' }, { n: 'Rosa', c: '#ff4fa3' },
    { n: 'Amarelo', c: '#ffd60a' }, { n: 'Roxo', c: '#a066ff' }, { n: 'Ciano', c: '#19e3ea' }, { n: 'Vermelho', c: '#ff3b3b' },
    { n: 'Branco', c: '#f4f4f4' }, { n: 'Lima', c: '#b6ff3b' },
  ];
  MR.TEAMS = [{ n: 'Azul', c: '#3b82ff' }, { n: 'Laranja', c: '#ff8a1f' }];

  /* ---------- armas (melhoria 1: arsenal com níveis) ---------- */
  // dmg: dano por tiro no modo solo; pvp: dano em pessoas; head: multiplicador na cabeça (melhoria 2)
  MR.WEAPONS = {
    viper: { id: 'viper', name: 'VIPER', kind: 'Pistola', lvl: 1, dmg: 23, pvp: 20, head: 2, rate: 210, auto: false, mag: 12, reload: 1150, spread: 0.007, bloom: 0.006, zoom: 1.3, color: '#35e86c', desc: 'Precisa, leve e recarrega rápido. A arma do vídeo.' },
    vespa: { id: 'vespa', name: 'VESPA', kind: 'Submetralhadora', lvl: 2, dmg: 10, pvp: 9, head: 2, rate: 85, auto: true, mag: 32, reload: 1600, spread: 0.018, bloom: 0.004, zoom: 1.2, color: '#ffd60a', desc: 'Segura o botão e não para de atirar.' },
    trovao: { id: 'trovao', name: 'TROVÃO', kind: 'Escopeta', lvl: 4, dmg: 14, pellets: 7, pvp: 60, pvpFar: 18, head: 1.6, rate: 850, auto: false, mag: 6, reload: 2100, spread: 0.055, bloom: 0, zoom: 1.15, near: 3, far: 10, color: '#ff8a1f', desc: 'Devastadora de perto, fraca de longe.' },
    falcao: { id: 'falcao', name: 'FALCÃO', kind: 'Rifle de precisão', lvl: 6, dmg: 80, pvp: 70, head: 2, rate: 1300, auto: false, mag: 5, reload: 2400, spread: 0.03, scoped: 0.0015, bloom: 0, zoom: 2.6, scope: true, color: '#19e3ea', desc: 'Luneta de 2,6x. Na cabeça, derruba de uma vez.' },
  };
  MR.WEAPON_ORDER = ['viper', 'vespa', 'trovao', 'falcao'];

  /* ---------- nível e XP ---------- */
  // nível n começa em 100 * n * (n - 1) / 2 de XP: 2 → 100, 3 → 300, 4 → 600, 5 → 1000, 6 → 1500 ...
  MR.levelInfo = (xp) => {
    let n = 1;
    while (xp >= 50 * (n + 1) * n) n++;
    const base = 50 * n * (n - 1), next = 50 * (n + 1) * n;
    return { lvl: n, cur: xp - base, need: next - base, pct: (xp - base) / (next - base) };
  };
  MR.unlocked = (wid) => MR.levelInfo(MR.profile.xp).lvl >= MR.WEAPONS[wid].lvl;

  /* ---------- perfil ---------- */
  const defProfile = { name: '', color: 0, xp: 0, coins: 0, weapon: 'viper', safetyOk: false, played: 0, pid: '' };
  MR.profile = Object.assign({}, defProfile, MR.store.get('profile', {}));
  if (!MR.profile.pid) MR.profile.pid = 'p' + Math.random().toString(36).slice(2, 10);
  if (!MR.WEAPONS[MR.profile.weapon]) MR.profile.weapon = 'viper';
  MR.saveProfile = () => MR.store.set('profile', MR.profile);
  MR.saveProfile();

  /* ---------- ajustes ---------- */
  const defSettings = { sfx: 0.85, music: 0.45, vib: true, filter: 1, avatar: true, safe: true, rec: true, fov: 67, sens: 1, tags: true, hq: false };
  MR.settings = Object.assign({}, defSettings, MR.store.get('settings', {}));
  MR.saveSettings = () => MR.store.set('settings', MR.settings);

  /* ---------- recordes (ranking local) ---------- */
  const defRecords = { mission: {}, survival: [], mp: { matches: 0, wins: 0, kills: 0, deaths: 0, heads: 0, coop: 0 }, history: [] };
  MR.records = Object.assign({}, defRecords, MR.store.get('records', {}));
  MR.records.mp = Object.assign({}, defRecords.mp, MR.records.mp || {});
  MR.saveRecords = () => MR.store.set('records', MR.records);
  MR.addHistory = (h) => {
    MR.records.history.unshift(Object.assign({ at: Date.now() }, h));
    MR.records.history = MR.records.history.slice(0, 40);
    MR.saveRecords();
  };

  /* ---------- eventos simples ---------- */
  const handlers = {};
  MR.on = (ev, fn) => { (handlers[ev] = handlers[ev] || []).push(fn); };
  MR.emit = (ev, a, b, c) => { (handlers[ev] || []).forEach((fn) => { try { fn(a, b, c); } catch (e) { console.error(ev, e); } }); };

  /* ---------- vibração ---------- */
  MR.vib = (p) => { if (MR.settings.vib && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) { /* ok */ } } };

  /* ---------- aviso rápido ---------- */
  let toastTimer = 0;
  MR.toast = (msg, ms) => {
    const el = MR.$('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('on'), ms || 2600);
  };

  /* ---------- configuração externa (testes) ---------- */
  const q = new URLSearchParams(location.search);
  MR.cfg = Object.assign({
    mpBase: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21',
    mpBase2: 'https://unpkg.com/@mediapipe/tasks-vision@0.10.21',
    model: 'models/pose_landmarker_lite.task',
    model2: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
    debug: q.has('debug'),
  }, window.MR_CFG || {});
})(window.MR);
