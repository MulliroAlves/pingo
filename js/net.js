/* Pingo: Fúria de Bolso — ranking compartilhado e sala online */
(function () {
  'use strict';
  const PG = window.PG;
  const N = (PG.net = { user: null, db: null, room: null, me: null, status: 'local', scores: [], matches: [], listeners: [], writeFail: false, loaded: false });

  N.on = (fn) => N.listeners.push(fn);
  N.emit = () => N.listeners.forEach((f) => { try { f(); } catch (e) { /* ignorado */ } });

  N.init = function () {
    const C = window.claude;
    if (!C || typeof C.use !== 'function') { N.mode = 'p2p'; N.status = 'p2p'; N.emit(); return; }
    N.mode = 'claude';
    N.status = 'checking';
    C.use('user').then(async (u) => {
      N.user = u;
      if (u) {
        try { N.me = await u.me(); } catch (e) { /* sem perfil */ }
        try { N.canWrite = await u.can('data.write'); } catch (e) { N.canWrite = null; }
      }
      N.emit();
    }).catch(() => {});
    C.use('db').then((d) => {
      N.db = d;
      N.status = d ? 'online' : 'local';
      if (d) N.subscribe();
      N.emit();
    }).catch(() => { N.status = 'local'; N.emit(); });
    C.use('room').then((r) => { N.room = r; N.emit(); }).catch(() => {});
    setTimeout(() => { if (N.status === 'checking') { N.status = 'local'; N.emit(); } }, 15000);
  };

  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);
  const str = (v, n) => (typeof v === 'string' ? v.slice(0, n || 20) : '');

  N.subscribe = function () {
    const timer = setTimeout(() => { if (!N.loaded) { N.slow = true; N.emit(); } }, 10000);
    try {
      N.db.collection('scores').onSnapshot((snap) => {
        N.scores = snap.docs.map((d) => d.data() || {});
        if (!snap.metadata.fromCache) { N.loaded = true; N.slow = false; clearTimeout(timer); }
        N.emit();
      }, (err) => { N.scoreErr = err && err.code; clearTimeout(timer); N.emit(); });
      N.db.collection('matches').orderBy('at', 'desc').limit(400).onSnapshot((snap) => {
        N.matches = snap.docs.map((d) => d.data() || {});
        N.emit();
      }, (err) => { N.matchErr = err && err.code; N.emit(); });
      N.db.collection('coop').orderBy('at', 'desc').limit(400).onSnapshot((snap) => {
        N.coop = snap.docs.map((d) => d.data() || {});
        N.emit();
      }, (err) => { N.coopErr = err && err.code; N.emit(); });
    } catch (e) { N.status = 'local'; N.emit(); }
  };

  /* ---------- recordes de fase ---------- */
  N.saveScore = async function (rec) {
    const key = PG.nickKey(rec.nick) + '~' + rec.lvl;
    const local = PG.store.get('scores', {});
    const prev = local[key];
    const better = !prev || rec.score > prev.score;
    const merged = Object.assign({}, rec, { stars: Math.max(rec.stars, prev ? prev.stars || 0 : 0), at: Date.now() });
    if (better) local[key] = merged;
    else if (prev && rec.stars > (prev.stars || 0)) local[key] = Object.assign({}, prev, { stars: rec.stars });
    PG.store.set('scores', local);
    if (!N.db) return { better, shared: false };
    try {
      const ref = N.db.collection('scores').doc(key);
      const snap = await ref.get();
      const cur = snap.exists ? snap.data() : null;
      const curScore = cur ? num(cur.score) : -1;
      const curStars = cur ? num(cur.stars) : 0;
      if (cur && curScore >= rec.score && curStars >= rec.stars) return { better, shared: true, record: false };
      const doc = curScore >= rec.score
        ? Object.assign({}, cur, { stars: Math.max(curStars, rec.stars) })
        : { nick: rec.nick, key: PG.nickKey(rec.nick), lvl: rec.lvl, score: rec.score, time: rec.time, stars: Math.max(curStars, rec.stars), boxes: rec.boxes, coat: rec.coat, at: Date.now() };
      await ref.set(doc);
      N.writeFail = false;
      return { better, shared: true, record: curScore < rec.score };
    } catch (e) {
      N.writeFail = true; N.emit();
      return { better, shared: false };
    }
  };

  /* ---------- partidas de 2 jogadores ---------- */
  N.saveMatch = async function (m) {
    const local = PG.store.get('matches', []);
    if (!local.find((x) => x.id === m.id)) { local.unshift(m); PG.store.set('matches', local.slice(0, 300)); }
    if (!N.db) return false;
    try { await N.db.collection('matches').doc(m.id).set(m); N.writeFail = false; return true; } catch (e) { N.writeFail = true; N.emit(); return false; }
  };

  N.adventureTable = function () {
    const map = new Map();
    const add = (r) => {
      if (!r || typeof r.nick !== 'string') return;
      const lvl = str(r.lvl, 8);
      if (!PG.levelById(lvl)) return;
      const k = PG.nickKey(r.nick);
      if (!map.has(k)) map.set(k, { nick: str(r.nick, 14), coat: str(r.coat, 12), levels: {} });
      const row = map.get(k);
      const cur = row.levels[lvl];
      const sc = num(r.score);
      if (!cur || sc > cur.score) row.levels[lvl] = { score: sc, stars: Math.max(num(r.stars), cur ? cur.stars : 0), time: num(r.time) };
      else cur.stars = Math.max(cur.stars, num(r.stars));
      if (r.coat && PG.COATS[r.coat]) row.coat = r.coat;
    };
    N.scores.forEach(add);
    Object.values(PG.store.get('scores', {})).forEach(add);
    const rows = Array.from(map.values()).map((r) => {
      let total = 0, stars = 0, done = 0;
      Object.values(r.levels).forEach((l) => { total += l.score; stars += l.stars; done++; });
      return Object.assign(r, { total, stars, done });
    });
    rows.sort((a, b) => b.total - a.total);
    return rows;
  };

  N.matchTable = function () {
    const seen = new Set(), all = [];
    const add = (m) => {
      if (!m || typeof m.id !== 'string' || seen.has(m.id)) return;
      if (!m.a || !m.b || typeof m.a.nick !== 'string' || typeof m.b.nick !== 'string') return;
      seen.add(m.id);
      all.push(m);
    };
    N.matches.forEach(add);
    PG.store.get('matches', []).forEach(add);
    all.sort((x, y) => num(y.at) - num(x.at));
    const pairs = new Map(), players = new Map();
    const P = (nick) => {
      const k = PG.nickKey(nick);
      if (!players.has(k)) players.set(k, { nick: str(nick, 14), wins: 0, losses: 0, draws: 0, played: 0 });
      return players.get(k);
    };
    all.forEach((m) => {
      const ka = PG.nickKey(m.a.nick), kb = PG.nickKey(m.b.nick);
      const pk = [ka, kb].sort().join('|');
      if (!pairs.has(pk)) pairs.set(pk, { keys: [ka, kb].sort(), names: {}, wins: {}, draws: 0, modes: { race: {}, hunt: {} }, list: [] });
      const pr = pairs.get(pk);
      pr.names[ka] = str(m.a.nick, 14); pr.names[kb] = str(m.b.nick, 14);
      const wk = m.w ? PG.nickKey(m.w) : '';
      const pa = P(m.a.nick), pb = P(m.b.nick);
      pa.played++; pb.played++;
      if (!wk) { pr.draws++; pa.draws++; pb.draws++; }
      else {
        pr.wins[wk] = (pr.wins[wk] || 0) + 1;
        const mm = pr.modes[m.mode === 'hunt' ? 'hunt' : 'race'];
        mm[wk] = (mm[wk] || 0) + 1;
        if (wk === ka) { pa.wins++; pb.losses++; } else { pb.wins++; pa.losses++; }
      }
      if (pr.list.length < 12) pr.list.push(m);
    });
    const pl = Array.from(pairs.values()).sort((a, b) => b.list.length - a.list.length || 0);
    return { pairs: pl, players: Array.from(players.values()).sort((a, b) => b.wins - a.wins), total: all.length };
  };

  /* ---------- partidas dos modos juntos (a dupla contra o relógio) ---------- */
  N.coop = [];
  const coopOk = (r) => r && typeof r.id === 'string' && (r.mode === 'agility' || r.mode === 'treasure') && PG.levelFor(r.mode, String(r.lvl)) &&
    r.a && r.b && typeof r.a.nick === 'string' && typeof r.b.nick === 'string';
  const cleanCoop = (r) => ({
    id: str(r.id, 40), mode: r.mode, lvl: String(r.lvl).slice(0, 12), online: !!r.online, at: num(r.at),
    a: { nick: str(r.a.nick, 14), coat: PG.COATS[r.a.coat] ? r.a.coat : 'classico' }, b: { nick: str(r.b.nick, 14), coat: PG.COATS[r.b.coat] ? r.b.coat : 'classico' },
    fin: !!r.fin, time: num(r.time), faults: Math.min(99, num(r.faults)), score: num(r.score), stars: Math.min(3, num(r.stars)), tr: num(r.tr), caught: num(r.caught),
  });
  N.pairKey = (a, b) => [PG.nickKey(a), PG.nickKey(b)].sort().join('|');
  N.saveCoop = async function (r) {
    const local = PG.store.get('coop', []);
    if (!local.find((x) => x.id === r.id)) { local.unshift(r); PG.store.set('coop', local.slice(0, 300)); }
    N.emit();
    if (!N.db) return false;
    try { await N.db.collection('coop').doc(r.id).set(r); N.writeFail = false; return true; } catch (e) { N.writeFail = true; N.emit(); return false; }
  };
  const coopBetter = (r, cur) => !cur || (r.mode === 'agility' ? (r.fin && (!cur.fin || r.time < cur.time)) : r.score > cur.score);
  N.coopTable = function () {
    const seen = new Set(), all = [];
    const add = (r) => { if (!coopOk(r) || seen.has(r.id)) return; seen.add(r.id); all.push(cleanCoop(r)); };
    N.coop.forEach(add);
    PG.store.get('coop', []).forEach(add);
    all.sort((x, y) => y.at - x.at);
    const best = {}, pairBest = {};
    all.forEach((r) => {
      if (coopBetter(r, best[r.lvl])) best[r.lvl] = r;
      const k = N.pairKey(r.a.nick, r.b.nick) + '~' + r.lvl;
      if (coopBetter(r, pairBest[k])) pairBest[k] = r;
    });
    return { all, best, pairBest };
  };
  N.coopPairBest = function (a, b, lvl, skipId) {
    const k = N.pairKey(a, b) + '~' + lvl;
    let out = null;
    N.coopTable().all.forEach((r) => { if (r.id !== skipId && N.pairKey(r.a.nick, r.b.nick) + '~' + r.lvl === k && coopBetter(r, out)) out = r; });
    return out;
  };

  /* ---------- ranking levado de um aparelho pro outro (modo sem login) ---------- */
  N.syncPayload = function () {
    return { scores: PG.store.get('scores', {}), matches: PG.store.get('matches', []).slice(0, 300), coop: PG.store.get('coop', []).slice(0, 300) };
  };
  N.mergeSync = function (d) {
    if (!d || typeof d !== 'object') return;
    const local = PG.store.get('scores', {});
    let changed = false;
    if (d.scores && typeof d.scores === 'object') {
      Object.keys(d.scores).slice(0, 600).forEach((k) => {
        const r = d.scores[k];
        if (!r || typeof r.nick !== 'string' || !PG.levelById(String(r.lvl))) return;
        const key = PG.nickKey(r.nick) + '~' + r.lvl;
        const cur = local[key];
        const rec = { nick: str(r.nick, 14), coat: PG.COATS[r.coat] ? r.coat : 'classico', lvl: String(r.lvl), score: num(r.score), time: num(r.time), stars: Math.min(3, num(r.stars)), boxes: num(r.boxes), at: num(r.at) };
        if (!cur || rec.score > num(cur.score)) { rec.stars = Math.max(rec.stars, cur ? num(cur.stars) : 0); local[key] = rec; changed = true; }
        else if (rec.stars > num(cur.stars)) { cur.stars = rec.stars; changed = true; }
      });
    }
    const ms = PG.store.get('matches', []);
    const ids = new Set(ms.map((m) => m && m.id));
    if (Array.isArray(d.matches)) {
      d.matches.slice(0, 300).forEach((m) => {
        if (!m || typeof m.id !== 'string' || ids.has(m.id) || !m.a || !m.b || typeof m.a.nick !== 'string' || typeof m.b.nick !== 'string') return;
        ids.add(m.id);
        ms.push(m);
        changed = true;
      });
    }
    const cs = PG.store.get('coop', []);
    const cids = new Set(cs.map((r) => r && r.id));
    let cchanged = false;
    if (Array.isArray(d.coop)) {
      d.coop.slice(0, 300).forEach((r) => {
        if (!coopOk(r) || cids.has(r.id)) return;
        cids.add(r.id);
        cs.push(cleanCoop(r));
        cchanged = true;
      });
    }
    if (cchanged) {
      cs.sort((x, y) => num(y.at) - num(x.at));
      PG.store.set('coop', cs.slice(0, 300));
    }
    if (changed) {
      PG.store.set('scores', local);
      ms.sort((x, y) => num(y.at) - num(x.at));
      PG.store.set('matches', ms.slice(0, 300));
    }
    if (changed || cchanged) N.emit();
  };

  /* ---------- sala online direta entre aparelhos (fora do Claude) ---------- */
  const PEER_LIBS = ['https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js'];
  function loadPeer() {
    if (window.Peer) return Promise.resolve();
    const cfg = window.PINGO_PEER || {};
    const urls = cfg.lib ? [cfg.lib] : PEER_LIBS;
    return new Promise((res, rej) => {
      let i = 0;
      const next = () => {
        if (window.Peer) { res(); return; }
        if (i >= urls.length) { rej(new Error('lib')); return; }
        const sc = document.createElement('script');
        sc.src = urls[i++];
        sc.onload = () => (window.Peer ? res() : next());
        sc.onerror = next;
        document.head.appendChild(sc);
      };
      next();
    });
  }
  const ICE = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    { urls: 'stun:global.stun.twilio.com:3478' },
    { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' },
  ];
  function peerOpts() {
    const cfg = window.PINGO_PEER || {};
    const o = { debug: 0, config: { iceServers: ICE } };
    if (cfg.host) { o.host = cfg.host; o.port = cfg.port; o.path = cfg.path || '/'; o.secure = !!cfg.secure; o.config = { iceServers: [] }; }
    return o;
  }
  const within = (pr, ms, code) => Promise.race([pr, new Promise((_, rej) => setTimeout(() => rej({ type: code }), ms))]);
  class P2POnline {
    constructor() { this.code = ''; this.role = ''; this.peer = null; this.conn = null; this.me = {}; this.rp = null; this.onChange = null; this.last = 0; this.timer = null; }
    async join(code, role, me) {
      await within(loadPeer(), 15000, 'lib');
      this.code = code.toUpperCase();
      this.role = role;
      this.me = { v: 1, nick: me.nick, coat: me.coat, acc: me.acc || '', role, st: 'lobby', mid: '', at: Date.now() };
      const hostId = 'pingo-ffb-' + this.code.toLowerCase();
      const opened = (peer) => new Promise((res, rej) => { peer.on('open', res); peer.on('error', rej); });
      if (role === 'host') {
        this.peer = new window.Peer(hostId, peerOpts());
        this.peer.on('connection', (c) => this.attach(c));
        await within(opened(this.peer), 15000, 'timeout');
      } else {
        this.peer = new window.Peer(peerOpts());
        await within(opened(this.peer), 15000, 'timeout');
        const c = this.peer.connect(hostId, { reliable: true, serialization: 'json' });
        this.attach(c);
        await within(new Promise((res, rej) => { c.on('open', res); c.on('error', rej); this.peer.on('error', rej); }), 20000, 'connect');
      }
      this.peer.on('error', (e) => { this.err = e && e.type; this.fire(); });
      this.peer.on('disconnected', () => { try { if (this.peer && !this.peer.destroyed) this.peer.reconnect(); } catch (e) { /* ok */ } });
      return this;
    }
    attach(c) {
      if (this.conn && this.conn !== c) { try { this.conn.close(); } catch (e) { /* ok */ } }
      this.conn = c;
      const hello = () => { this.flush(); this.sync(); this.fire(); };
      if (c.open) hello(); else c.on('open', hello);
      c.on('data', (d) => {
        if (!d || typeof d !== 'object') return;
        if (d.t === 'p' && d.p && typeof d.p === 'object') { this.rp = d.p; this.fire(); }
        else if (d.t === 'sync') N.mergeSync(d.d);
      });
      c.on('close', () => { if (this.conn === c) { this.conn = null; this.rp = null; this.fire(); } });
      c.on('error', () => {});
    }
    fire() { if (this.onChange) { try { this.onChange(); } catch (e) { /* ok */ } } }
    set(patch) {
      for (const k in patch) { if (patch[k] === null) delete this.me[k]; else this.me[k] = patch[k]; }
      if (performance.now() - this.last >= 45) this.flush();
      else if (!this.timer) this.timer = setTimeout(() => { this.timer = null; this.flush(); }, 50);
    }
    flush() {
      this.last = performance.now();
      if (this.conn && this.conn.open) { try { this.conn.send({ t: 'p', p: this.me }); } catch (e) { /* ok */ } }
    }
    sync() { if (this.conn && this.conn.open) { try { this.conn.send({ t: 'sync', d: N.syncPayload() }); } catch (e) { /* ok */ } } }
    rival() { return this.rp && this.conn && this.conn.open ? { sameTab: false, presence: this.rp } : null; }
    count() { return 1 + (this.rival() ? 1 : 0); }
    connected() { return !!(this.peer && !this.peer.destroyed); }
    leave() {
      clearTimeout(this.timer);
      if (this.conn && this.conn.open) { try { this.me.st = 'left'; this.conn.send({ t: 'p', p: this.me }); } catch (e) { /* ok */ } }
      const peer = this.peer, conn = this.conn;
      this.conn = null; this.peer = null; this.rp = null;
      setTimeout(() => { try { if (conn) conn.close(); } catch (e) { /* ok */ } try { if (peer) peer.destroy(); } catch (e) { /* ok */ } }, 200);
    }
  }
  N.makeOnline = () => (N.mode === 'p2p' ? new P2POnline() : new Online());
  N.canOnline = () => N.mode === 'p2p' || !!N.room;

  /* ---------- sala online pelo Claude ---------- */
  class Online {
    constructor() { this.r = null; this.code = ''; this.peers = []; this.unsubs = []; this.onChange = null; this.last = 0; this.err = null; }
    static code() {
      const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let s = '';
      for (let i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)];
      return s;
    }
    async join(code, role, me) {
      if (!N.room) throw new Error('sem sala');
      this.code = code.toUpperCase();
      this.role = role;
      this.r = await N.room.join('pingo-' + this.code.toLowerCase());
      this.unsubs.push(this.r.onPeers((ch) => { this.peers = ch.peers; if (this.onChange) this.onChange(); }, (e) => { this.err = e && e.code; if (this.onChange) this.onChange(); }));
      this.set({ v: 1, nick: me.nick, coat: me.coat, acc: me.acc || '', role, st: 'lobby', mid: '', at: Date.now() });
      return this;
    }
    set(patch) { if (this.r) this.r.presence(patch).catch(() => {}); }
    rival() {
      const list = (this.r ? this.r.peers() : this.peers) || [];
      for (const p of list) {
        if (p.sameTab || !p.presence || p.presence.v !== 1) continue;
        return p;
      }
      return null;
    }
    count() { return ((this.r ? this.r.peers() : this.peers) || []).filter((p) => p.presence && p.presence.v === 1).length; }
    connected() { try { return this.r ? this.r.connected() : false; } catch (e) { return false; } }
    leave() {
      this.unsubs.forEach((u) => { try { u(); } catch (e) { /* ok */ } });
      this.unsubs = [];
      if (this.r) { const r = this.r; r.presence({ st: 'left' }).catch(() => {}).finally(() => r.leave().catch(() => {})); }
      this.r = null;
    }
  }
  PG.Online = Online;
})();
