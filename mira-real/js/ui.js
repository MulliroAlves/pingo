/* Mira Real — telas, menus e HUD */
(function (MR) {
  'use strict';
  const $ = MR.$;
  const U = (MR.ui = { cur: 'sBoot', history: [] });
  const H = (MR.hud = {});

  /* ---------- troca de telas ---------- */
  const SHOWCASE = { sMenu: 1, sEnd: 1 };
  U.show = (id, opts) => {
    document.querySelectorAll('.scr').forEach((s) => s.classList.toggle('on', s.id === id));
    if (id && U.cur !== id && !(opts && opts.noHistory)) U.history.push(U.cur);
    U.cur = id || '';
    if (SHOWCASE[id]) MR.ar.mode = 'showcase';
    else if (id === 'sScan') MR.ar.mode = 'scan';
    else if (!id || id === 'sPause') MR.ar.mode = MR.game.inMatch ? 'game' : 'off';
    else MR.ar.mode = 'off';
    if (id === 'sMenu') { renderMenu(); MR.audio.music('menu'); }
    if (id === 'sEnd') layoutShowcase();
    MR.game.checkRotate();
  };
  U.back = () => {
    const prev = U.history.pop() || 'sMenu';
    U.show(prev === 'sBoot' ? 'sMenu' : prev, { noHistory: true });
  };
  document.querySelectorAll('.back').forEach((b) => b.addEventListener('click', () => { MR.audio.click(); U.back(); }));

  /* ---------- menu e vitrine da arma ---------- */
  let wi = Math.max(0, MR.WEAPON_ORDER.indexOf(MR.profile.weapon));
  function layoutShowcase() {
    const land = window.innerWidth > window.innerHeight;
    if (U.cur === 'sMenu') MR.ar.showWeapon(MR.WEAPON_ORDER[wi], land ? -0.42 : 0);
    else if (U.cur === 'sEnd') MR.ar.showWeapon(U.endWeapon || MR.profile.weapon, land ? -0.5 : 0);
  }
  MR.on('resize', () => { if (SHOWCASE[U.cur]) layoutShowcase(); });
  function statBars(W) {
    const power = { viper: 0.38, vespa: 0.26, trovao: 0.92, falcao: 0.86 }[W.id];
    const rate = MR.clamp(1000 / W.rate / 12, 0.05, 1);
    const prec = MR.clamp(1 - (W.scope ? W.scoped : W.spread) / 0.06, 0.05, 1);
    const rows = [['Dano', power], ['Cadência', rate], ['Pente', W.mag / 32], ['Precisão', prec]];
    return rows.map(([n, v]) => `<span>${n}</span><div class="sb"><i style="width:${Math.round(v * 100)}%"></i></div>`).join('');
  }
  function renderMenu() {
    const p = MR.profile, L = MR.levelInfo(p.xp);
    $('mLvl').textContent = L.lvl;
    $('mName').textContent = p.name || 'Jogador';
    $('mXp').style.width = Math.round(L.pct * 100) + '%';
    $('mCoins').textContent = p.coins;
    const id = MR.WEAPON_ORDER[wi], W = MR.WEAPONS[id];
    $('wName').textContent = W.name; $('wKind').textContent = W.kind;
    $('wStats').innerHTML = statBars(W);
    $('wDesc').textContent = W.desc;
    const ok = MR.unlocked(id);
    $('wLock').textContent = ok ? (p.weapon === id ? 'Equipada' : 'Toque em SOLO pra usar') : 'Libera no nível ' + W.lvl;
    if (ok && p.weapon !== id) { p.weapon = id; MR.saveProfile(); $('wLock').textContent = 'Equipada'; }
    layoutShowcase();
  }
  U.renderMenu = renderMenu;
  $('wPrev').onclick = () => { wi = (wi + MR.WEAPON_ORDER.length - 1) % MR.WEAPON_ORDER.length; MR.audio.click(); renderMenu(); };
  $('wNext').onclick = () => { wi = (wi + 1) % MR.WEAPON_ORDER.length; MR.audio.click(); renderMenu(); };
  $('bProfile').onclick = () => { MR.audio.click(); U.show('sMp'); };
  $('bSolo').onclick = () => { MR.audio.click(); U.show('sSolo'); };
  $('bMulti').onclick = () => { MR.audio.click(); U.show('sMp'); };
  $('bRank').onclick = () => { MR.audio.click(); renderRank('missao'); U.show('sRank'); };
  $('bSet').onclick = () => { MR.audio.click(); loadSettings(); U.show('sSet'); };
  $('bHelp').onclick = () => { MR.audio.click(); U.show('sHelp'); };

  /* ---------- solo ---------- */
  const solo = { mode: 'missao', diff: 1 };
  const pick = (box, key, obj, cb) => {
    $(box).querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      $(box).querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      obj[key] = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v;
      MR.audio.click();
      if (cb) cb(obj[key]);
    }));
  };
  pick('soloMode', 'mode', solo);
  pick('soloDiff', 'diff', solo);
  $('bSoloGo').onclick = () => { MR.audio.click(); MR.game.startSolo({ mode: solo.mode, diff: solo.diff }); };

  /* ---------- multijogador ---------- */
  function renderColors() {
    $('mpColors').innerHTML = MR.COLORS.map((c, i) => `<button data-i="${i}" style="background:${c.c}" class="${i === MR.profile.color ? 'on' : ''}" aria-label="${c.n}"></button>`).join('');
    $('mpColors').querySelectorAll('button').forEach((b) => b.onclick = () => { MR.profile.color = +b.dataset.i; MR.saveProfile(); MR.audio.click(); renderColors(); });
  }
  renderColors();
  $('mpName').value = MR.profile.name || '';
  $('mpName').addEventListener('input', () => { MR.profile.name = $('mpName').value.trim().slice(0, 14); MR.saveProfile(); });
  $('mpCode').addEventListener('input', () => { $('mpCode').value = $('mpCode').value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); });
  const needName = () => {
    if (!MR.profile.name) { $('mpWarn').textContent = 'Escreve o seu nome pra turma saber quem é quem.'; $('mpName').focus(); return true; }
    return false;
  };
  $('bHost').onclick = () => { MR.audio.click(); if (needName()) return; MR.mp.host(); };
  $('bJoin').onclick = () => {
    MR.audio.click(); if (needName()) return;
    const code = $('mpCode').value.trim().toUpperCase();
    if (code.length !== 4) { $('mpWarn').textContent = 'O código da sala tem 4 letras.'; return; }
    MR.mp.join(code);
  };
  U.mpWarn = (t) => { $('mpWarn').textContent = t || ''; };
  // link de convite: #SALA-ABCD
  const m = location.hash.match(/SALA-([A-Z0-9]{4})/i);
  if (m) { $('mpCode').value = m[1].toUpperCase(); U.inviteCode = m[1].toUpperCase(); }

  /* ---------- sala ---------- */
  const MODE_TXT = {
    duelo: 'Sem renascer: quem zera a vida sai. O último de pé vence (é o modo do vídeo).',
    mata: 'Cada um por si. Quem cai volta depois de alguns segundos. Vence quem chegar primeiro na meta.',
    equipes: 'Azul contra Laranja. Combine roupas parecidas no mesmo time pra o jogo não confundir.',
    juntos: 'Todos contra as Sombras, cada um vê as suas. Se alguém cair, mire nele e segure REVIVER.',
  };
  const OPTS = {
    hp: { n: 'Vida', v: [[100, '100'], [150, '150'], [200, '200']] },
    goal: { n: 'Meta de eliminações', v: [[3, '3'], [5, '5'], [8, '8'], [10, '10'], [15, '15'], [20, '20']] },
    time: { n: 'Tempo', v: [[180, '3 min'], [300, '5 min'], [480, '8 min'], [0, 'Sem limite']] },
    respawn: { n: 'Volta depois de', v: [[5, '5 s'], [8, '8 s'], [12, '12 s']] },
    arms: { n: 'Armas', v: [['livres', 'Cada um a sua'], ['viper', 'Só Viper (justo)']] },
    waves: { n: 'Ondas', v: [[5, '5'], [8, '8'], [12, '12']] },
    diff: { n: 'Dificuldade', v: [[0, 'Recruta'], [1, 'Soldado'], [2, 'Elite']] },
  };
  const MODE_OPTS = { duelo: ['hp', 'arms'], mata: ['hp', 'goal', 'time', 'respawn', 'arms'], equipes: ['hp', 'goal', 'time', 'respawn', 'arms'], juntos: ['waves', 'diff'] };
  let lastModeHtml = '';
  U.renderLobby = () => {
    const R = MR.mp.room;
    if (!R) return;
    const host = MR.mp.isHost, st = R.settings, me = MR.mp.me;
    $('lCode').textContent = R.code;
    const ps = Object.values(R.players).sort((a, b) => a.joined - b.joined);
    $('lCount').textContent = ps.length + '/10';
    $('lStatus').textContent = host ? 'Você criou a sala' : (MR.net.ok() ? 'Conectado' : 'Reconectando…');
    $('lPlayers').innerHTML = ps.map((p) => {
      const team = st.mode === 'equipes' ? `<button class="team" data-pid="${MR.esc(p.pid)}" style="background:${MR.TEAMS[p.team || 0].c}">${MR.TEAMS[p.team || 0].n}</button>` : '';
      const scan = st.mode === 'juntos' && ps.length < 2 ? '' : (p.sig ? '<span class="tag ok">roupa ✓</span>' : '<span class="tag no">sem roupa</span>');
      return `<li><span class="dot" style="background:${MR.esc(p.color)}"></span><span class="nm">${MR.esc(p.name)}${p.pid === me ? ' (você)' : ''}${p.host ? ' ★' : ''}</span>${team}<span class="tag">${MR.esc(MR.WEAPONS[p.weapon] ? MR.WEAPONS[p.weapon].name : 'VIPER')}</span>${scan}${p.ready || p.host ? '<span class="tag ok">pronto</span>' : ''}</li>`;
    }).join('');
    $('lPlayers').querySelectorAll('.team').forEach((b) => b.onclick = () => {
      const pid = b.dataset.pid;
      if (!host && pid !== me) return;
      MR.mp.setTeam(pid, ((R.players[pid] && R.players[pid].team) || 0) ? 0 : 1);
      MR.audio.click();
    });
    $('lMode').querySelectorAll('button').forEach((b) => { b.classList.toggle('on', b.dataset.v === st.mode); b.disabled = !host; });
    const optHtml = MODE_OPTS[st.mode].map((k) => {
      const o = OPTS[k];
      return `<label>${o.n}<select data-k="${k}" ${host ? '' : 'disabled'}>${o.v.map(([v, t]) => `<option value="${v}" ${String(st[k]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
    }).join('');
    if (optHtml !== lastModeHtml) {
      $('lOpts').innerHTML = optHtml; lastModeHtml = optHtml;
      $('lOpts').querySelectorAll('select').forEach((s) => s.onchange = () => {
        const v = s.value;
        MR.mp.setSetting(s.dataset.k, isNaN(+v) ? v : +v);
      });
    }
    $('lHint').textContent = MODE_TXT[st.mode] + (st.mode !== 'juntos' && ps.length >= 3 ? ' Com 3 ou mais, todo mundo precisa escanear a roupa.' : '');
    const mine = R.players[me];
    $('bReady').classList.toggle('off', host);
    $('bReady').textContent = mine && mine.ready ? 'Não estou pronto' : 'Estou pronto';
    $('bStartMp').classList.toggle('off', !host);
    $('bScan').classList.toggle('off', st.mode === 'juntos' && ps.length < 2);
    if (host) $('bStartMp').textContent = U.forceStart ? 'COMEÇAR MESMO ASSIM' : 'COMEÇAR';
  };
  $('lMode').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { if (!MR.mp.isHost) return; MR.audio.click(); MR.mp.setSetting('mode', b.dataset.v); }));
  $('bLeave').onclick = () => { MR.audio.click(); MR.mp.leave(); U.show('sMp', { noHistory: true }); };
  $('bReady').onclick = () => { MR.audio.click(); const me = MR.mp.room && MR.mp.room.players[MR.mp.me]; MR.mp.setReady(!(me && me.ready)); };
  $('bStartMp').onclick = () => {
    MR.audio.click();
    const R = MR.mp.room, ps = Object.values(R.players);
    if (R.settings.mode !== 'juntos' && ps.length < 2) { MR.toast('Precisa de pelo menos 2 pessoas na sala'); return; }
    const missing = ps.filter((p) => !p.sig).map((p) => p.name);
    if (R.settings.mode !== 'juntos' && ps.length >= 3 && missing.length && !U.forceStart) {
      U.forceStart = true;
      $('lHint').textContent = 'Falta escanear a roupa de: ' + missing.join(', ') + '. Sem isso, o acerto pode ir pra pessoa errada.';
      U.renderLobby();
      return;
    }
    U.forceStart = false;
    MR.mp.start();
  };
  $('bInvite').onclick = async () => {
    MR.audio.click();
    const R = MR.mp.room; if (!R) return;
    const url = location.origin + location.pathname + '#SALA-' + R.code;
    const text = 'Bora jogar Mira Real? Sala ' + R.code + ': ' + url;
    try {
      if (navigator.share) { await navigator.share({ title: 'Mira Real', text: 'Sala ' + R.code, url }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); MR.toast('Link copiado'); } catch (e) { MR.toast('Código da sala: ' + R.code); }
  };
  $('bScan').onclick = () => { MR.audio.click(); MR.game.openScanner(); };

  /* ---------- scanner ---------- */
  U.renderScanWho = () => {
    const R = MR.mp.room; if (!R) return;
    const ps = Object.values(R.players).sort((a, b) => a.joined - b.joined);
    const cur = $('scWho').value || MR.mp.me;
    $('scWho').innerHTML = ps.map((p) => `<option value="${MR.esc(p.pid)}">${MR.esc(p.name)}${p.pid === MR.mp.me ? ' (eu)' : ''}${p.sig ? ' ✓' : ''}</option>`).join('');
    $('scWho').value = R.players[cur] ? cur : MR.mp.me;
  };

  /* ---------- pausa ---------- */
  U.renderPause = () => {
    $('pSfx').checked = MR.settings.sfx > 0.01;
    $('pVib').checked = MR.settings.vib;
    $('pAv').checked = MR.settings.avatar;
    const mp = MR.game.inMatch === 'mp';
    $('pCam').classList.toggle('off', MR.ar.hasCam);
    $('pCamHint').textContent = MR.ar.hasCam || !MR.ar.camErr ? '' : MR.game.camMsg(MR.ar.camErr).replace(' Por enquanto, sala virtual.', '').replace(' na pausa', '').replace(' pra tentar de novo', '');
    $('pAll').classList.toggle('off', !mp);
    $('pAll').textContent = mp && MR.mp.isPaused() ? 'Retomar pra todos' : 'Pausa geral (pra todos)';
    $('pTitle').textContent = mp ? 'Placar' : 'Pausa';
    $('pBoard').innerHTML = mp ? MR.mp.boardHtml() : '';
  };
  $('pSfx').onchange = () => { MR.settings.sfx = $('pSfx').checked ? 0.85 : 0; MR.saveSettings(); MR.audio.volumes(); };
  $('pVib').onchange = () => { MR.settings.vib = $('pVib').checked; MR.saveSettings(); };
  $('pAv').onchange = () => { MR.settings.avatar = $('pAv').checked; MR.saveSettings(); };

  /* ---------- fim de partida ---------- */
  U.showEnd = (r) => {
    // r: { win, title, sub, coins, xp, stats: [[n,v]], weapon, again, clip, mp }
    U.endWeapon = r.weapon;
    const before = MR.levelInfo(r.xpBefore);
    const after = MR.levelInfo(MR.profile.xp);
    $('eTitle').textContent = r.title;
    $('eTitle').classList.toggle('lose', !r.win);
    $('eSub').textContent = r.sub || '';
    $('eCoins').textContent = '+' + r.coins; $('eXp').textContent = '+' + r.xp;
    $('eLvl').textContent = after.lvl;
    $('eXpBar').style.width = Math.round(after.pct * 100) + '%';
    const newly = MR.WEAPON_ORDER.filter((id) => MR.WEAPONS[id].lvl > before.lvl && MR.WEAPONS[id].lvl <= after.lvl);
    $('eUnlock').textContent = after.lvl > before.lvl ? 'Subiu pro nível ' + after.lvl + (newly.length ? '! Liberou: ' + newly.map((id) => MR.WEAPONS[id].name).join(', ') : '!') : '';
    $('eStats').innerHTML = r.stats.map(([n, v]) => `<div><b>${MR.esc(v)}</b><span>${MR.esc(n)}</span></div>`).join('');
    $('eAgain').textContent = r.mp ? 'VOLTAR PRA SALA' : 'JOGAR DE NOVO';
    U.endAgain = r.again;
    setReplay(r.clip);
    U.show('sEnd', { noHistory: true });
    (r.win ? MR.audio.victory : MR.audio.defeat)();
  };
  let clipUrl = '';
  function setReplay(clip) {
    if (clipUrl) { URL.revokeObjectURL(clipUrl); clipUrl = ''; }
    const box = $('eReplay'), v = $('eVideo');
    if (!clip || !clip.blob) { box.classList.add('off'); v.removeAttribute('src'); return; }
    clipUrl = URL.createObjectURL(clip.blob);
    v.src = clipUrl; v.play().catch(() => {});
    $('eSave').href = clipUrl;
    $('eSave').download = 'mira-real-eliminacao.' + (clip.ext || 'webm');
    box.classList.remove('off');
    $('eShare').classList.toggle('off', !(navigator.canShare && window.File));
    $('eShare').onclick = async () => {
      try {
        const f = new File([clip.blob], 'mira-real-eliminacao.' + (clip.ext || 'webm'), { type: clip.blob.type });
        if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: 'Mira Real' });
        else MR.toast('Use o botão Salvar vídeo');
      } catch (e) { if (!e || e.name !== 'AbortError') MR.toast('Não deu pra compartilhar daqui. Use Salvar vídeo.'); }
    };
  }
  $('eMenu').onclick = () => { MR.audio.click(); if (MR.mp.room) MR.mp.leave(); U.show('sMenu', { noHistory: true }); };
  $('eAgain').onclick = () => { MR.audio.click(); if (U.endAgain) U.endAgain(); };

  /* ---------- ranking ---------- */
  const fmtTime = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  function renderRank(tab) {
    $('rTabs').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === tab));
    const R = MR.records;
    let html = '';
    if (tab === 'missao') {
      html = MR.solo.DIFF.map((d, i) => {
        const r = R.mission[i];
        return `<div class="r"><b>${i + 1}</b><span>${d.n}${r ? ` · ${r.kills} abates · ${r.heads} na cabeça · ${fmtTime(r.time)}` : ' · ainda sem vitória'}</span><span class="big">${r ? r.score : '–'}</span></div>`;
      }).join('');
    } else if (tab === 'sobrevivencia') {
      const list = (R.survival || []).slice(0, 10);
      html = list.length ? list.map((r, i) => `<div class="r"><b>${i + 1}</b><span>Onda ${r.wave} · ${r.kills} abates · ${MR.esc(MR.solo.DIFF[r.diff || 1].n)} · ${new Date(r.at).toLocaleDateString('pt-BR')}</span><span class="big">${r.score}</span></div>`).join('') : '<p class="empty">Jogue uma Sobrevivência pra aparecer aqui.</p>';
    } else {
      const m = R.mp;
      const kd = m.deaths ? (m.kills / m.deaths).toFixed(2) : m.kills;
      html = `<div class="r"><b>★</b><span>Vitórias em ${m.matches} partidas</span><span class="big">${m.wins}</span></div>
        <div class="r"><b>✕</b><span>Eliminações · ${m.heads} na cabeça</span><span class="big">${m.kills}</span></div>
        <div class="r"><b>÷</b><span>Eliminações por queda</span><span class="big">${kd}</span></div>
        <div class="r"><b>♥</b><span>Vitórias no Juntos</span><span class="big">${m.coop}</span></div>`;
      const hist = (R.history || []).filter((h) => h.mp).slice(0, 12);
      html += hist.map((h) => `<div class="r"><b>${h.win ? 'V' : '·'}</b><span>${MR.esc(h.mode)} · ${MR.esc(h.text || '')}</span><span>${new Date(h.at).toLocaleDateString('pt-BR')}</span></div>`).join('');
    }
    $('rBody').innerHTML = html;
  }
  $('rTabs').querySelectorAll('button').forEach((b) => b.onclick = () => { MR.audio.click(); renderRank(b.dataset.v); });

  /* ---------- ajustes ---------- */
  function loadSettings() {
    const s = MR.settings;
    $('sSfx').value = s.sfx; $('sMus').value = s.music; $('sSens').value = s.sens; $('sFov').value = s.fov; $('sFovV').textContent = s.fov + '°';
    $('sVib').checked = s.vib; $('sFilter').checked = !!s.filter; $('sAvatar').checked = s.avatar; $('sTags').checked = s.tags;
    $('sRec').checked = s.rec; $('sSafe').checked = s.safe; $('sHq').checked = s.hq;
  }
  const bindSet = (id, key, kind) => $(id).addEventListener(kind === 'chk' ? 'change' : 'input', () => {
    MR.settings[key] = kind === 'chk' ? $(id).checked : +$(id).value;
    if (key === 'filter') MR.settings.filter = $(id).checked ? 1 : 0;
    if (key === 'fov') $('sFovV').textContent = MR.settings.fov + '°';
    MR.saveSettings(); MR.audio.volumes();
    if (key === 'fov' || key === 'hq') MR.ar.resize();
  });
  bindSet('sSfx', 'sfx'); bindSet('sMus', 'music'); bindSet('sSens', 'sens'); bindSet('sFov', 'fov');
  bindSet('sVib', 'vib', 'chk'); bindSet('sFilter', 'filter', 'chk'); bindSet('sAvatar', 'avatar', 'chk'); bindSet('sTags', 'tags', 'chk');
  bindSet('sRec', 'rec', 'chk'); bindSet('sSafe', 'safe', 'chk'); bindSet('sHq', 'hq', 'chk');
  $('sSafety2').onclick = () => { MR.audio.click(); U.show('sSafety'); };
  let resetArm = 0;
  $('sReset').onclick = () => {
    if (MR.now() - resetArm > 3000) { resetArm = MR.now(); $('sReset').textContent = 'Toque de novo pra apagar tudo'; return; }
    MR.profile.xp = 0; MR.profile.coins = 0; MR.profile.weapon = 'viper'; MR.saveProfile();
    MR.records = { mission: {}, survival: [], mp: { matches: 0, wins: 0, kills: 0, deaths: 0, heads: 0, coop: 0 }, history: [] }; MR.saveRecords();
    $('sReset').textContent = 'Apagado'; wi = 0;
  };

  /* ================= HUD ================= */
  let bannerT = 0, lastHud = '';
  H.show = (on) => {
    $('hud').classList.toggle('off', !on);
    document.body.classList.toggle('playing', !!on);
  };
  H.mode = (t) => { $('hMode').textContent = t; };
  H.info = (t) => { if ($('hInfo').textContent !== t) $('hInfo').textContent = t; };
  H.banner = (title, sub, kind) => {
    const b = $('hBanner');
    b.querySelector('b').textContent = title; b.querySelector('span').textContent = sub || '';
    b.className = 'on ' + (kind || '');
    clearTimeout(bannerT);
    bannerT = setTimeout(() => b.classList.remove('on'), 2300);
  };
  H.feed = (text, color) => {
    const d = document.createElement('div');
    d.textContent = text;
    if (color) d.style.borderLeft = '4px solid ' + color;
    const f = $('hFeed');
    f.prepend(d);
    while (f.children.length > 4) f.lastChild.remove();
    setTimeout(() => d.remove(), 5200);
  };
  H.clearFeed = () => { $('hFeed').innerHTML = ''; };
  H.boss = (e) => {
    $('hBoss').classList.toggle('off', !e);
    if (e) $('hBossF').style.width = MR.clamp(e.hp / e.maxHp, 0, 1) * 100 + '%';
  };
  H.safe = (on) => $('hSafe').classList.toggle('off', !on);
  H.down = (on, title, sub) => {
    $('hDown').classList.toggle('off', !on);
    if (on) { $('hDownT').textContent = title || 'VOCÊ CAIU'; $('hDownS').textContent = sub || ''; }
  };
  H.revive = (show, active) => {
    $('hRevive').classList.toggle('off', !show);
    $('hRevive').classList.toggle('on', !!active);
  };
  // atualização barata (só mexe no DOM quando algo muda)
  H.update = () => {
    const P = MR.player, W = P.weapon();
    const ammo = P.ammo[P.wid];
    const key = [Math.ceil(P.hp), Math.ceil(P.sh), ammo, P.wid, !!P.reloading, P.ads, P.maxHp].join('|');
    if (key === lastHud) return;
    lastHud = key;
    $('hHpN').textContent = Math.ceil(P.hp);
    $('hHpF').style.setProperty('--v', MR.clamp(P.hp / P.maxHp, 0, 1) * 100 + '%');
    $('hShF').style.setProperty('--v', MR.clamp(P.sh / P.maxSh, 0, 1) * 100 + '%');
    $('hShN').textContent = P.sh > 0 ? '+' + Math.ceil(P.sh) : '';
    document.querySelector('.vbar').classList.toggle('low', P.hp < P.maxHp * 0.3);
    $('hAmmoN').textContent = P.reloading ? '…' : ammo;
    $('hWname').textContent = W.name;
    const n = Math.min(W.mag, 16), filled = Math.round((ammo / W.mag) * n);
    let pips = '';
    for (let i = 0; i < n; i++) pips += i < filled ? '<i></i>' : '<i class="e"></i>';
    $('hPips').innerHTML = pips;
    $('hReload').classList.toggle('busy', !!P.reloading);
    $('hAds').classList.toggle('on', P.ads);
  };
  H.reset = () => { lastHud = ''; H.clearFeed(); H.boss(null); H.safe(false); H.down(false); H.revive(false); $('hBanner').className = ''; };
})(window.MR);
