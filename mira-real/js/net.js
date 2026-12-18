/* Mira Real — rede: sala com código, conexão direta entre os aparelhos (PeerJS), anfitrião no meio */
(function (MR) {
  'use strict';
  const N = (MR.net = { peer: null, role: '', code: '', conns: new Map(), host: null, onMsg: null, onClose: null, err: '' });
  const PREFIX = 'mirareal-v1-';
  const ICE = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    { urls: 'stun:global.stun.twilio.com:3478' },
    { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' },
  ];
  const LIBS = ['vendor/peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js'];
  function loadLib() {
    if (window.Peer) return Promise.resolve();
    return new Promise((res, rej) => {
      let i = 0;
      const next = () => {
        if (window.Peer) { res(); return; }
        if (i >= LIBS.length) { rej({ type: 'lib' }); return; }
        const s = document.createElement('script');
        s.src = LIBS[i++];
        s.onload = () => (window.Peer ? res() : next());
        s.onerror = next;
        document.head.appendChild(s);
      };
      next();
    });
  }
  function opts() {
    const c = window.MR_PEER || {};
    const o = { debug: 0, config: { iceServers: ICE } };
    if (c.host) { o.host = c.host; o.port = c.port; o.path = c.path || '/'; o.secure = !!c.secure; o.config = { iceServers: [] }; }
    return o;
  }
  const within = (p, ms, code) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ type: code }), ms))]);
  const opened = (peer) => new Promise((res, rej) => { peer.on('open', res); peer.on('error', rej); });

  N.ok = () => (N.role === 'host' ? !!(N.peer && !N.peer.destroyed) : !!(N.host && N.host.open));

  N.hostRoom = async (code) => {
    await within(loadLib(), 15000, 'lib');
    N.close();
    N.role = 'host'; N.code = code;
    N.peer = new window.Peer(PREFIX + code.toLowerCase(), opts());
    N.peer.on('connection', attach);
    await within(opened(N.peer), 15000, 'timeout');
    N.peer.on('error', (e) => { N.err = (e && e.type) || 'erro'; MR.emit('netError', N.err); });
    N.peer.on('disconnected', () => { try { if (N.peer && !N.peer.destroyed) N.peer.reconnect(); } catch (e) { /* ok */ } });
  };
  N.joinRoom = async (code) => {
    await within(loadLib(), 15000, 'lib');
    N.close();
    N.role = 'guest'; N.code = code;
    N.peer = new window.Peer(opts());
    await within(opened(N.peer), 15000, 'timeout');
    const c = N.peer.connect(PREFIX + code.toLowerCase(), { reliable: true, serialization: 'json' });
    N.host = c;
    c.on('data', (d) => { if (d && typeof d === 'object' && N.onMsg) N.onMsg(d, 'host'); });
    c.on('close', () => { if (N.host === c) { N.host = null; if (N.onClose) N.onClose('host'); } });
    c.on('error', () => {});
    await within(new Promise((res, rej) => { c.on('open', res); c.on('error', rej); N.peer.on('error', rej); }), 20000, 'connect');
    N.peer.on('error', (e) => { N.err = (e && e.type) || 'erro'; MR.emit('netError', N.err); });
    N.peer.on('disconnected', () => { try { if (N.peer && !N.peer.destroyed) N.peer.reconnect(); } catch (e) { /* ok */ } });
  };
  function attach(c) {
    c.on('open', () => { N.conns.set(c.peer, c); });
    c.on('data', (d) => { if (d && typeof d === 'object' && N.onMsg) N.onMsg(d, c.peer); });
    c.on('close', () => { if (N.conns.get(c.peer) === c) { N.conns.delete(c.peer); if (N.onClose) N.onClose(c.peer); } });
    c.on('error', () => {});
  }
  N.send = (msg) => { if (N.host && N.host.open) { try { N.host.send(msg); } catch (e) { /* ok */ } } };
  N.sendTo = (peerId, msg) => { const c = N.conns.get(peerId); if (c && c.open) { try { c.send(msg); } catch (e) { /* ok */ } } };
  N.broadcast = (msg) => { N.conns.forEach((c) => { if (c.open) { try { c.send(msg); } catch (e) { /* ok */ } } }); };
  N.close = () => {
    const peer = N.peer, conns = Array.from(N.conns.values()), host = N.host;
    N.peer = null; N.host = null; N.conns = new Map(); N.role = '';
    setTimeout(() => {
      conns.forEach((c) => { try { c.close(); } catch (e) { /* ok */ } });
      try { if (host) host.close(); } catch (e) { /* ok */ }
      try { if (peer) peer.destroy(); } catch (e) { /* ok */ }
    }, 150);
  };
  N.errText = (t) => ({
    'peer-unavailable': 'Sala não encontrada. Confira o código com quem criou.',
    'unavailable-id': 'Esse código de sala já está em uso.',
    lib: 'Não consegui carregar a parte de rede. Confira a internet.',
    timeout: 'O servidor de salas não respondeu. Confira a internet e tente de novo.',
    connect: 'Não consegui conectar no celular de quem criou a sala. Tentem no mesmo Wi-Fi.',
    network: 'Sem conexão com o servidor de salas.',
    'server-error': 'O servidor de salas está com problema. Tente daqui a pouco.',
    'socket-error': 'A conexão caiu. Tente de novo.',
    'browser-incompatible': 'Esse navegador não suporta o multijogador. Use o Chrome atualizado.',
  }[t] || 'Deu ruim na conexão (' + t + '). Tente de novo.');
})(window.MR);
