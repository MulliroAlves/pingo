/* Mira Real — você: vida, escudo, armas, tiro e o seu soldado na tela (3ª pessoa, como no vídeo) */
(function (MR) {
  'use strict';
  const T = THREE;
  const P = (MR.player = {
    hp: 100, maxHp: 100, sh: 0, maxSh: 50, alive: true, wid: 'viper', ammo: {}, reloading: 0, reloadStart: 0,
    trig: false, lastShot: 0, lastEmpty: 0, bloom: 0, ads: false, fury: 0, fastReload: 0, locked: false,
    stats: null, avatar: null, av: { recoil: 0, reload: 0, hit: 0, dead: 0, breathe: 0, x: 0, flash: 0 }, color: '#35e86c', allowed: null,
  });
  let flash = null;
  const fwd = new T.Vector3(), tgt = new T.Vector3(), mpos = new T.Vector3();

  P.init = () => {
    makeAvatar();
    flash = MR.models.flash();
    MR.ar.scene.add(flash);
  };
  function makeAvatar() {
    if (P.avatar) { MR.ar.camera.remove(P.avatar.root); P.avatar.dispose(); }
    P.avatar = MR.models.soldier('jogador', { gun: P.wid, visor: new T.Color(P.color).getHex() });
    P.avatar.root.rotation.y = Math.PI;
    P.avatar.shadow.visible = false;
    MR.ar.camera.add(P.avatar.root);
    placeAvatar();
  }
  // posição do soldado na tela: embaixo à esquerda, a arma apontando pro centro (como no vídeo)
  P.avOff = { x: -0.66, y: -2.08, z: -2.45, ry: -0.3 };
  function placeAvatar() {
    const r = P.avatar.root, a = MR.ar.W / MR.ar.H, o = P.avOff;
    const ads = P.ads ? 1 : 0;
    const wide = MR.clamp((a - 1.6) * 0.25, -0.2, 0.25);
    r.position.set(o.x - wide - ads * 0.15, o.y - ads * 0.3 - P.av.dead * 1.2, o.z);
    r.rotation.y = Math.PI + o.ry;
    r.visible = MR.settings.avatar && !(P.ads && MR.WEAPONS[P.wid].scope);
  }

  P.reset = (o) => {
    o = o || {};
    P.maxHp = o.hp || 100; P.hp = P.maxHp; P.sh = 0; P.alive = true;
    P.allowed = o.allowed || null;
    P.color = o.color || MR.COLORS[MR.profile.color % MR.COLORS.length].c;
    const w = o.weapon || MR.profile.weapon;
    P.wid = MR.WEAPONS[w] ? w : 'viper';
    MR.WEAPON_ORDER.forEach((id) => { P.ammo[id] = MR.WEAPONS[id].mag; });
    P.reloading = 0; P.trig = false; P.bloom = 0; P.ads = false; P.fury = 0; P.fastReload = 0; P.locked = false;
    P.stats = { shots: 0, hits: 0, heads: 0, kills: 0, dmg: 0, taken: 0, crates: 0 };
    Object.assign(P.av, { recoil: 0, reload: 0, hit: 0, dead: 0, flash: 0 });
    makeAvatar();
    MR.ar.setZoom(1);
  };

  P.weapon = () => MR.WEAPONS[P.wid];
  P.canUse = (id) => (P.allowed ? P.allowed.indexOf(id) >= 0 : MR.unlocked(id));
  P.cycleWeapon = () => {
    const list = MR.WEAPON_ORDER.filter(P.canUse);
    if (list.length < 2) { MR.toast('Suba de nível pra liberar mais armas'); return; }
    const i = list.indexOf(P.wid);
    P.setWeapon(list[(i + 1) % list.length]);
  };
  P.setWeapon = (id) => {
    if (!MR.WEAPONS[id] || id === P.wid) return;
    P.wid = id; P.reloading = 0; P.ads = false; MR.ar.setZoom(1);
    makeAvatar();
    MR.audio.reload(0.4);
    MR.emit('weapon', id);
  };

  P.setTrigger = (on) => { P.trig = !!on; };
  P.toggleAds = () => {
    if (!P.alive) return;
    P.ads = !P.ads;
    MR.ar.setZoom(P.ads ? P.weapon().zoom : 1);
    placeAvatar();
    MR.audio.click();
  };

  P.reload = () => {
    const W = P.weapon();
    if (P.reloading || P.ammo[P.wid] >= W.mag || !P.alive) return;
    const dur = W.reload * (P.fastReload > MR.now() ? 0.4 : 1);
    P.reloadStart = MR.now(); P.reloading = P.reloadStart + dur;
    MR.audio.reload(dur / 1000);
  };

  P.update = (dt, now) => {
    const W = P.weapon();
    if (P.reloading && now >= P.reloading) { P.ammo[P.wid] = W.mag; P.reloading = 0; MR.emit('ammo'); }
    P.bloom = Math.max(0, P.bloom - dt * 0.06);
    if (P.trig && P.alive && !P.locked) tryFire(now, W);
    // avatar
    const av = P.av;
    av.recoil = Math.max(0, av.recoil - dt * 7);
    av.hit = Math.max(0, av.hit - dt * 4);
    av.flash = Math.max(0, av.flash - dt * 20);
    av.breathe += dt * 1.6;
    av.reload = P.reloading ? Math.sin(MR.clamp((now - P.reloadStart) / (P.reloading - P.reloadStart), 0, 1) * Math.PI) : Math.max(0, av.reload - dt * 4);
    av.dead = P.alive ? Math.max(0, av.dead - dt * 2) : Math.min(1, av.dead + dt * 1.5);
    if (P.avatar) {
      P.avatar.pose({ aim: 1 - av.reload * 0.6, walk: 0, breathe: av.breathe, recoil: av.recoil, reload: av.reload });
      P.avatar.body.rotation.z = av.hit * 0.12;
      P.avatar.body.rotation.x = -av.dead * 1.1;
      placeAvatar();
      // arma do avatar aponta pro centro da mira
      MR.ar.camera.updateMatrixWorld();
      fwd.set(0, 0, -1).applyQuaternion(MR.ar.camera.quaternion);
      tgt.copy(MR.ar.camera.position).addScaledVector(fwd, 40);
      P.avatar.root.updateMatrixWorld(true);
      if (av.reload < 0.3) P.avatar.gun.lookAt(tgt);
    }
    if (flash) {
      flash.visible = av.flash > 0;
      if (flash.visible && P.avatar && P.avatar.root.visible) {
        P.avatar.gun.userData.muzzle.getWorldPosition(mpos);
        flash.position.copy(mpos);
        flash.material.rotation = Math.random() * 6;
        flash.scale.setScalar(0.22 + Math.random() * 0.12);
      } else flash.visible = false;
    }
  };

  function tryFire(now, W) {
    if (P.reloading) return;
    if (now - P.lastShot < W.rate) return;
    if (P.ammo[P.wid] <= 0) {
      if (now - P.lastEmpty > 350) { MR.audio.empty(); P.lastEmpty = now; }
      P.reload();
      return;
    }
    P.lastShot = now;
    P.ammo[P.wid]--;
    const spread = (W.scope ? (P.ads ? W.scoped : W.spread) : W.spread * (P.ads ? 0.55 : 1)) + P.bloom;
    P.bloom = Math.min(P.bloom + W.bloom, 0.045);
    P.stats.shots++;
    MR.audio.shot(P.wid);
    MR.vib(W.id === 'trovao' || W.id === 'falcao' ? 25 : 8);
    P.av.recoil = 1; P.av.flash = 1;
    MR.fx.kick(W.id === 'falcao' ? 1 : W.id === 'trovao' ? 0.8 : 0.35);
    MR.game.shoot(W, spread);
    MR.emit('ammo');
    if (P.ammo[P.wid] === 0) setTimeout(() => { if (P.ammo[P.wid] === 0) P.reload(); }, 260);
  }

  P.dmgMul = () => (P.fury > MR.now() ? 2 : 1);

  // dano no modo solo e no Juntos (a vida é do próprio aparelho)
  P.damage = (dmg, pan) => {
    if (!P.alive) return 0;
    let rest = dmg;
    if (P.sh > 0) { const a = Math.min(P.sh, rest); P.sh -= a; rest -= a; }
    P.hp = Math.max(0, P.hp - rest);
    P.stats.taken += dmg;
    P.hurtFx(dmg, pan);
    if (P.hp <= 0) { P.alive = false; P.trig = false; if (P.ads) P.toggleAds(); MR.emit('playerDown'); }
    return dmg;
  };
  P.hurtFx = (dmg, pan) => {
    MR.fx.hurt(MR.clamp(dmg / 25, 0.35, 1), pan);
    MR.audio.hurt();
    MR.vib(dmg > 20 ? [40, 30, 60] : 50);
    P.av.hit = 1;
  };
  P.heal = (n) => { P.hp = Math.min(P.maxHp, P.hp + n); };
  P.addShield = (n) => { P.sh = Math.min(P.maxSh, P.sh + n); };
  P.revive = (hp) => { P.alive = true; P.hp = Math.min(P.maxHp, hp || 50); P.av.dead = Math.min(P.av.dead, 1); MR.audio.revive(); };
  P.refreshAvatar = () => makeAvatar();
})(window.MR);
