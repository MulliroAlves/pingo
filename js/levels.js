/* Pingo: Fúria de Bolso — temas, trechos de fase e as fases */
(function () {
  'use strict';
  const PG = window.PG;

  PG.THEMES = {
    casa: {
      label: 'A Casa', sky: [0xffc88f, 0xfff0dc], fog: 0xf7dcbc, fogNear: 17, fogFar: 46, hemi: [0xfff6ea, 0x9c6b47, 1.0], dir: 0.55,
      cap: [0xd9a066, 0xcd9358], side: 0x8e5a31, raised: [0xeec08a, 0xe3b37c], rside: 0xa86b3b,
      voidKind: 'lava', voidY: -1.6, edge: 'books', music: 'casa',
    },
    banheiro: {
      label: 'O Banheiro', sky: [0xb5e6ff, 0xf2fbff], fog: 0xdff4ff, fogNear: 17, fogFar: 46, hemi: [0xffffff, 0x7fb6cc, 1.0], dir: 0.5,
      cap: [0xf7fbff, 0xd6eff9], side: 0x8ccde3, raised: [0xffffff, 0xeaf7fd], rside: 0xa7dcee,
      voidKind: 'foam', voidY: -0.9, edge: 'tiles', music: 'casa',
    },
    quintal: {
      label: 'O Quintal', sky: [0x62bdff, 0xd8f2ff], fog: 0xcdeeff, fogNear: 18, fogFar: 50, hemi: [0xffffff, 0x5d8a3a, 1.0], dir: 0.6,
      cap: [0x86d354, 0x76c548], side: 0x7a5232, raised: [0xa0de6c, 0x92d45f], rside: 0x8a6240,
      voidKind: 'water', voidY: -0.7, edge: 'picket', music: 'quintal',
    },
    cidade: {
      label: 'A Cidade', sky: [0x0a1030, 0x46307a], fog: 0x2a2150, fogNear: 14, fogFar: 44, hemi: [0xaab8ff, 0x2a2040, 0.9], dir: 0.38,
      cap: [0x9397a7, 0x878b9b], side: 0x4c4f60, raised: [0xb0b4c3, 0xa4a8b7], rside: 0x5d6072,
      voidKind: 'street', voidY: -10, edge: 'ledge', music: 'cidade', night: true,
    },
    fabrica: {
      label: 'A Fábrica', sky: [0x2b2f3a, 0x5a6070], fog: 0x40454f, fogNear: 15, fogFar: 42, hemi: [0xe8eef5, 0x4a4f5a, 0.95], dir: 0.5,
      cap: [0xa3acb7, 0x96a0ab], side: 0x555c66, raised: [0xe2b53c, 0xd4a733], rside: 0x8a6e22,
      voidKind: 'pit', voidY: -8, edge: 'rail', music: 'fabrica',
    },
    arena: {
      label: 'Parque de Agility', sky: [0x4fb2ff, 0xe3f5ff], fog: 0xd2edff, fogNear: 20, fogFar: 56, hemi: [0xffffff, 0x4f8a3a, 1.0], dir: 0.62,
      cap: [0x6fcb4c, 0x62bf42], side: 0x6a4a2e, raised: [0xe8c58a, 0xdcb87c], rside: 0x9a7448,
      voidKind: 'water', voidY: -0.7, edge: 'rope', music: 'agility', decor: 'agility',
    },
    arenaTarde: {
      label: 'Parque ao Pôr do Sol', sky: [0xff9a5a, 0xffe2b8], fog: 0xffd2a6, fogNear: 19, fogFar: 54, hemi: [0xfff0dd, 0x6a5a3a, 1.0], dir: 0.55,
      cap: [0x78c450, 0x6bb846], side: 0x6a4a2e, raised: [0xe8c58a, 0xdcb87c], rside: 0x9a7448,
      voidKind: 'water', voidY: -0.7, edge: 'rope', music: 'agility', decor: 'agility',
    },
    arenaNoite: {
      label: 'Estádio à Noite', sky: [0x0c1236, 0x3a3a7a], fog: 0x262a58, fogNear: 16, fogFar: 48, hemi: [0xc8d2ff, 0x2a3040, 0.95], dir: 0.42,
      cap: [0x4fae44, 0x46a03d], side: 0x4a3a2a, raised: [0xcfb07a, 0xc2a36e], rside: 0x7a5c38,
      voidKind: 'water', voidY: -0.7, edge: 'rope', music: 'agility', decor: 'agility', night: true,
    },
  };

  const CH = {
    start: ['_______|.......', '_______|...s...', '_______|.......', '_______|.......'],
    end: ['_______|.......', '_______|.......', '_______|...e...', '_______|.......', '_______|.......', '_______|.......'],
    cp: ['_______|.......', '_______|.h.....', '_______|.......'],
    cpR: ['_______|.......', '_______|.....h.', '_______|.......'],
    trail: ['_______|...o...', '_______|...o...', '_______|...o...', '_______|.......'],
    zig: ['_______|..o....', '_______|...o...', '_______|....o..', '_______|...o...', '_______|..o....', '_______|.......'],
    boxes1: ['_______|.......', '_______|..b.b..', '_______|.......', '_______|...x...', '_______|.......'],
    boxes2: ['_______|.......', '_______|.b.d.b.', '_______|.......', '_______|.......'],
    boxWall: ['_______|.......', '_______|.bb.bb.', '_______|.......', '_______|...o...'],
    collar: ['_______|.......', '_______|...k...', '_______|.......'],
    life: ['_______|.......', '_______|.....l.', '_______|.o.....'],
    enemy1: ['_______|.......', '_______|...E...', '_______|.......', '_______|.o...o.', '_______|.......'],
    enemy2: ['_______|.......', '_______|.E...E.', '_______|.......', '_______|...o...', '_______|.......'],
    enemyF: ['_______|.......', '_______|...F...', '_______|.......', '_______|..o.o..', '_______|.......'],
    gap1: ['_______|...o...', '.......|.......', '_______|...o...', '_______|.......'],
    gap2: ['_______|.......', '.......|...O...', '.......|.......', '_______|.......', '_______|..b.b..', '_______|.......'],
    gap3: ['_______|.......', '.......|.......', '.......|...O...', '.......|.......', '_______|.......', '_______|.......'],
    bridge: ['_______|.......', '..._...|.......', '..._...|...o...', '..._...|.......', '..._...|...o...', '..._...|.......', '_______|.......'],
    bridge3E: ['_______|.......', '..___..|.......', '..___..|...E...', '..___..|.......', '..___..|.......', '_______|.......'],
    islands: ['_______|.......', '.......|.......', '.___...|..o....', '.......|.......', '...___.|....o..', '.......|.......', '..___..|...b...', '.......|.......', '_______|.......'],
    stepUp: ['_______|.......', '-------|...o...', '-------|.......', '-------|..b.b..', '-------|.......', '_______|.......'],
    terrace: ['_______|.......', '--___--|o.....o', '--___--|.......', '==-_-==|O.....O', '==___==|.......', '_______|.......'],
    pillars: ['_______|.......', '_______|.i...i.', '_______|...o...', '_______|...i...', '_______|.o...o.', '_______|.......'],
    tramp: ['_______|.......', '_______|...j...', '_______|...Q...', '_______|...Q...', '_______|...Q...', '_______|.......'],
    trampHigh: ['_______|.......', '_______|.j.....', '==_____|.......', '==_____|O......', '==_____|x......', '_______|.......'],
    movers: ['_______|.......', '.......|.......', '.......|...P...', '.......|.......', '.......|.......', '.......|...P...', '.......|.......', '_______|.......'],
    moverZ: ['_______|.......', '.......|.......', '.......|...Z...', '.......|.......', '.......|.......', '.......|.......', '_______|.......'],
    crumble: ['_______|.......', '..ccc..|.......', '..ccc..|...o...', '..ccc..|.......', '..ccc..|...o...', '_______|.......'],
    bath: ['_______|.......', '_______|.b.t.b.', '_______|.......', '_______|..t.t..', '_______|.......', '_______|.......'],
    sprinkle: ['_______|.......', '_______|.q...q.', '_______|...o...', '_______|...q...', '_______|.o...o.', '_______|.......'],
    mowers: ['_______|.......', '_______|...m...', '_______|.......', '_______|.......', '_______|...m...', '_______|.......', '_______|.......'],
    yarn: ['_______|.......', '_______|.o...o.', '_______|.......', '_______|.......', '_______|.......', '_______|.......', '_______|...y...', '_______|.......'],
    conveyor: ['_______|.......', 'vvvvvvv|...o...', 'vvvvvvv|...o...', 'vvvvvvv|.b...b.', 'vvvvvvv|...o...', '_______|.......'],
    conveyorSide: ['_______|.......', '>>>>>>.|...o...', '>>>>>>.|.......', '.<<<<<<|...o...', '.<<<<<<|.......', '_______|.......'],
    crushers: ['_______|.......', '_______|...C...', '_______|.......', '_______|.C...C.', '_______|.......', '_______|.......'],
    treasureL: ['_______|.......', '_______|o......', '_______|T......', '_______|.......'],
    treasureR: ['_______|.......', '_______|......o', '_______|......T', '_______|.......'],
    /* agility em dupla: H barreira, U pneu, N túnel, W slalom, A rampa em A, G gangorra, K passarela,
       M mesa (os dois juntos), Y placas (uma pra cada), D porteira que abre com a mesa ou as placas */
    a_start: ['_______|.......', '_______|..s.2..', '_______|.......', '_______|...o...'],
    a_end: ['_______|.......', '_______|.......', '_______|...e...', '_______|.......', '_______|.......', '_______|.......'],
    a_run: ['_______|...o...', '_______|.......', '_______|...o...', '_______|.......'],
    a_hurdle: ['_______|.......', '_______|...H...', '_______|...O...', '_______|.......', '_______|.......'],
    a_tire: ['_______|.......', '_______|...U...', '_______|.......', '_______|...o...', '_______|.......'],
    a_tunnel: ['_______|.......', '_______|...N...', '_______|.......', '_______|.......', '_______|.......', '_______|.......', '_______|...o...', '_______|.......'],
    a_weave: ['_______|.......', '_______|...W...', '_______|.......', '_______|.......', '_______|.......', '_______|.......', '_______|.......', '_______|.......', '_______|.......', '_______|.......', '_______|...o...', '_______|.......'],
    a_aframe: ['_______|.......', '_______|...A...', '_______|.......', '_______|.......', '_______|.......', '_______|.......', '_______|.......', '_______|.......'],
    a_seesaw: ['_______|.......', '_______|...G...', '_______|.......', '_______|.......', '_______|.......', '_______|.......', '_______|.......'],
    a_walk: ['_______|.......', '_______|...K...', '_______|.......', '_______|.......', '_______|.......', '_______|.......', '_______|.......', '_______|.......', '_______|.......', '_______|.......', '_______|.......'],
    a_table: ['_______|.......', '_______|.......', '_______|...M...', '_______|.......', '_______|.......', '_______|...D...', '_______|.......', '_______|...o...'],
    a_plates: ['_______|.......', '_______|.Y...Y.', '_______|.......', '_______|.......', '_______|...D...', '_______|.......', '_______|...o...'],
    a_gap: ['_______|.......', '.......|...O...', '_______|.......', '_______|.......'],
    a_gap2: ['_______|.......', '.......|.......', '.......|...O...', '_______|.......', '_______|.......'],
    a_cp: ['_______|.......', '_______|.h...h.', '_______|.......'],
  };
  PG.CHUNKS = CH;

  const ARENA_FLAT = [];
  for (let i = 0; i < 13; i++) ARENA_FLAT.push('___________|...........');
  function arena(mod) {
    const rows = ARENA_FLAT.slice();
    mod(rows);
    return rows;
  }
  const put = (rows, r, c, ch) => {
    const line = rows[r];
    const g = line.slice(0, 11), e = line.slice(12).split('');
    e[c] = ch;
    rows[r] = g + '|' + e.join('');
  };
  const ground = (rows, r, g) => { rows[r] = g + rows[r].slice(11); };

  const HUNT = [
    '___________|...........',
    '_--_____--_|.....o.....',
    '_--_____--_|..o..j..o..',
    '___________|...........',
    '____---____|...........',
    '____-=-____|..j..O..j..',
    '____---____|...........',
    '___________|...........',
    '_--_____--_|.....j.....',
    '_--_____--_|...........',
    '___________|...s...2...',
  ];

  PG.LEVELS = [
    {
      id: '1-1', world: 1, name: 'Sala de Estar', theme: 'casa', E: 'r', F: 'v',
      chunks: ['start', 'tip:move', 'trail', 'tip:jump', 'gap1', 'trail', 'tip:box', 'boxes1', 'tip:enemy', 'enemy1', 'zig', 'tip:collar', 'collar', 'gap2', 'tip:hydrant', 'cp', 'enemyF', 'boxes2', 'stepUp', 'gap1', 'enemy2', 'cpR', 'islands', 'treasureL', 'tip:pound', 'boxWall', 'trail', 'enemy1', 'life', 'gap2', 'zig', 'end'],
    },
    {
      id: '1-2', world: 1, name: 'Hora do Banho', theme: 'banheiro', E: 'r', F: 'v',
      chunks: ['start', 'tip:bath', 'trail', 'bath', 'islands', 'cp', 'tip:mover', 'movers', 'boxes2', 'tip:crumble', 'crumble', 'collar', 'tip:tramp', 'tramp', 'treasureR', 'cpR', 'bath', 'moverZ', 'pillars', 'enemy2', 'gap3', 'cp', 'islands', 'collar', 'movers', 'boxWall', 'life', 'enemyF', 'gap2', 'end'],
    },
    { id: '1-B', world: 1, name: 'Aspira-Tudo 3000', theme: 'casa', boss: 'vac', rows: arena(() => {}) },
    {
      id: '2-1', world: 2, name: 'Quintal', theme: 'quintal', E: 'p', F: 'g',
      chunks: ['start', 'trail', 'enemy1', 'boxes1', 'tip:sprinkler', 'sprinkle', 'cp', 'gap2', 'enemyF', 'tip:mower', 'mowers', 'collar', 'bridge', 'cpR', 'terrace', 'treasureL', 'enemy2', 'yarn', 'boxes2', 'cp', 'islands', 'tramp', 'life', 'enemyF', 'zig', 'gap3', 'end'],
    },
    {
      id: '2-2', world: 2, name: 'Fuga do Cortador', theme: 'quintal', E: 'p', F: 'g', chase: true,
      chunks: ['start', 'tip:chase', 'trail', 'trail', 'boxes2', 'gap1', 'trail', 'zig', 'gap2', 'cp', 'trail', 'boxes1', 'gap1', 'zig', 'bridge', 'cpR', 'treasureR', 'trail', 'gap2', 'collar', 'trail', 'gap1', 'zig', 'cp', 'boxes2', 'gap3', 'trail', 'trail', 'end'],
    },
    {
      id: '2-B', world: 2, name: 'Dona Gatona', theme: 'quintal', boss: 'cat',
      rows: arena((r) => { ground(r, 10, '==========='); ground(r, 11, '==========='); ground(r, 12, '==========='); }),
    },
    {
      id: '3-1', world: 3, name: 'Telhados', theme: 'cidade', E: 'g', F: 'p',
      chunks: ['start', 'trail', 'gap2', 'enemy1', 'boxes1', 'cp', 'movers', 'pillars', 'enemyF', 'gap3', 'cpR', 'yarn', 'collar', 'bridge', 'moverZ', 'treasureL', 'cp', 'boxes2', 'enemy2', 'crumble', 'islands', 'life', 'enemyF', 'gap3', 'zig', 'end'],
    },
    {
      id: '3-2', world: 3, name: 'Fábrica de Ração', theme: 'fabrica', E: 'v', F: 'r',
      chunks: ['start', 'tip:conveyor', 'trail', 'conveyor', 'tip:crusher', 'crushers', 'cp', 'boxes1', 'bath', 'movers', 'enemy1', 'cpR', 'conveyorSide', 'crushers', 'collar', 'crumble', 'treasureR', 'moverZ', 'cp', 'pillars', 'enemy2', 'gap3', 'tramp', 'life', 'conveyor', 'enemyF', 'end'],
    },
    {
      id: '3-B', world: 3, name: 'Barão Bigodão', theme: 'cidade', boss: 'baron',
      rows: arena((r) => { put(r, 5, 2, 'i'); put(r, 5, 8, 'i'); put(r, 9, 1, 'i'); put(r, 9, 9, 'i'); }),
    },
  ];
  PG.LEVELS.forEach((l, i) => {
    l.index = i;
    if (l.boss) { put(l.rows, 2, 5, 's'); }
  });
  PG.levelById = (id) => PG.LEVELS.find((l) => l.id === id);

  PG.HUNT_ARENAS = [
    { id: 'h-casa', name: 'Tapete da Sala', theme: 'casa', rows: HUNT },
    { id: 'h-quintal', name: 'Gramado', theme: 'quintal', rows: HUNT },
    { id: 'h-cidade', name: 'Terraço', theme: 'cidade', rows: HUNT },
  ];

  /* ---------- modos juntos (cooperativos) ---------- */
  PG.AGILITY = [
    {
      id: 'ag-1', name: 'Treino no Parque', theme: 'arena', locks: 1, par: 32,
      chunks: ['a_start', 'tip:agility', 'a_run', 'a_hurdle', 'a_run', 'tip:tire', 'a_tire', 'a_hurdle', 'tip:tunnel', 'a_tunnel', 'a_run', 'tip:weave', 'a_weave', 'a_cp', 'tip:table', 'a_table', 'a_run', 'tip:aframe', 'a_aframe', 'a_hurdle', 'a_tire', 'a_run', 'a_end'],
    },
    {
      id: 'ag-2', name: 'Copa do Pôr do Sol', theme: 'arenaTarde', locks: 2, par: 58,
      chunks: ['a_start', 'tip:agility', 'a_hurdle', 'a_hurdle', 'a_tire', 'a_run', 'a_gap', 'tip:seesaw', 'a_seesaw', 'a_run', 'tip:plates', 'a_plates', 'tip:weave', 'a_weave', 'a_cp', 'a_tunnel', 'a_hurdle', 'a_run', 'a_gap2', 'tip:walk', 'a_walk', 'tip:table', 'a_table', 'a_tire', 'a_aframe', 'a_hurdle', 'a_end'],
    },
    {
      id: 'ag-3', name: 'Final Noturna', theme: 'arenaNoite', locks: 3, par: 85,
      chunks: ['a_start', 'tip:agility', 'a_hurdle', 'a_tire', 'a_run', 'a_gap2', 'a_weave', 'a_seesaw', 'tip:plates', 'a_plates', 'a_aframe', 'a_cp', 'movers', 'a_walk', 'a_tunnel', 'a_hurdle', 'a_hurdle', 'a_cp', 'islands', 'a_tire', 'tip:table', 'a_table', 'a_seesaw', 'a_weave', 'a_plates', 'a_hurdle', 'a_end'],
    },
  ];
  // arena da caça ao tesouro: X é o montão (precisa dos dois cavando juntos)
  const TREAS = [
    '___________|...........',
    '_--_____--_|...........',
    '_--_____--_|.....j.....',
    '___________|...........',
    '___________|...........',
    '___________|.....X.....',
    '___________|...........',
    '___________|...........',
    '_--_____--_|...........',
    '_--_____--_|...........',
    '___________|...s...2...',
  ];
  const TREAS2 = [
    '___________|...........',
    '_---___---_|...........',
    '_---___---_|...........',
    '___________|.....j.....',
    '___________|...........',
    '___________|.....X.....',
    '___________|...........',
    '__-_____-__|...........',
    '___________|...........',
    '___________|...........',
    '___________|...s...2...',
  ];
  PG.TREASURE_ARENAS = [
    { id: 't-quintal', name: 'Horta da Vovó', theme: 'quintal', rows: TREAS, critters: ['mole', 'frog', 'mouse', 'mole'] },
    { id: 't-casa', name: 'Sala Bagunçada', theme: 'casa', rows: TREAS2, critters: ['mouse', 'mole', 'frog', 'mouse'] },
    { id: 't-cidade', name: 'Terraço Noturno', theme: 'cidade', rows: TREAS, critters: ['mouse', 'frog', 'mole', 'frog'] },
  ];
  PG.COOP_MODES = { agility: true, treasure: true };
  PG.MODE_NAMES = { race: 'Corrida', hunt: 'Caça aos Ossos', agility: 'Agility em Dupla', treasure: 'Tesouro em Dupla' };
  PG.levelFor = function (mode, id) {
    if (mode === 'hunt') return PG.HUNT_ARENAS.find((a) => a.id === id) || null;
    if (mode === 'agility') return PG.AGILITY.find((a) => a.id === id) || null;
    if (mode === 'treasure') return PG.TREASURE_ARENAS.find((a) => a.id === id) || null;
    const l = PG.levelById(id);
    return l && !l.boss ? l : null;
  };

  PG.TIPS = {
    move: { kb: 'Ande com WASD ou as setas', touch: 'Arraste o dedo no lado esquerdo pra andar', pad: 'Ande com o analógico' },
    jump: { kb: 'ESPAÇO pula os buracos', touch: 'Toque em PULAR pra passar os buracos', pad: 'Botão A pula' },
    box: { kb: 'Pule em cima das caixas ou lata com F pra quebrar', touch: 'Pule em cima das caixas ou toque em LATIR', pad: 'Pule nas caixas ou lata com X' },
    enemy: { all: 'Pule em cima dos ratobôs ou dê um latido neles!' },
    collar: { all: 'Coleira de Ouro protege de 1 golpe. Junte 3 e vira FÚRIA DOURADA!' },
    hydrant: { all: 'Hidrante é ponto de controle: encoste e marque território' },
    pound: { kb: 'No ar, aperte F pra dar uma patada no chão', touch: 'No ar, toque em LATIR pra dar uma patada no chão', pad: 'No ar, aperte X pra dar uma patada no chão' },
    bath: { all: 'Bomba de Banho! Encostou, ela espuma e estoura. Lata de longe' },
    mover: { all: 'Plataformas andam: espere a hora certa' },
    crumble: { all: 'Piso rachado despenca! Não fique parado' },
    tramp: { all: 'Cama elástica: pule nela e voe até os ossos' },
    sprinkler: { all: 'Regador ligado é banho na certa. Passe quando ele parar' },
    mower: { all: 'O cortador não para e não quebra: desvie!' },
    chase: { kb: 'CORRA pra baixo (S ou seta pra baixo)! O cortador vem aí!', touch: 'CORRA puxando o analógico pra baixo! O cortador vem aí!', pad: 'CORRA pra baixo! O cortador vem aí!' },
    conveyor: { all: 'Esteiras empurram você: corra contra elas' },
    crusher: { all: 'Prensas descem com tudo: passe quando subirem' },
    pee: { kb: 'Aperte F perto do hidrante: xixi marca o ponto de controle!', touch: 'Toque em XIXI perto do hidrante pra marcar o ponto de controle!', pad: 'Aperte X perto do hidrante: xixi marca o ponto de controle!' },
    dig: { kb: 'Aperte F no montinho de terra pra cavar um tesouro!', touch: 'Toque em CAVAR no montinho de terra pra achar um tesouro!', pad: 'Aperte X no montinho de terra pra cavar um tesouro!' },
    growl: { kb: 'Pertinho da dupla, o latido vira ROSNADO: empurra o outro pra longe!', touch: 'Pertinho da dupla, o botão vira ROSNAR: empurra o outro pra longe!', pad: 'Pertinho da dupla, o latido vira ROSNADO: empurra o outro pra longe!' },
    bite: { kb: 'Saiu um bicho com o tesouro! Chegue perto e aperte F pra MORDER', touch: 'Saiu um bicho com o tesouro! Chegue perto e toque em MORDER', pad: 'Saiu um bicho com o tesouro! Chegue perto e aperte X pra MORDER' },
    bigdig: { kb: 'Montão: os dois segurando CAVAR ao mesmo tempo!', touch: 'Montão: os dois segurando CAVAR ao mesmo tempo!', pad: 'Montão: os dois segurando CAVAR ao mesmo tempo!' },
    agility: { all: 'Agility: passe por todos os obstáculos. Cada erro é FALTA e soma 5 segundos pra dupla' },
    tire: { all: 'Pneu: pule por dentro do pneu. Por baixo ou por cima é falta' },
    tunnel: { all: 'Túnel: entre por baixo e atravesse até o fim' },
    weave: { all: 'Slalom: zigue-zague entre as estacas, uma de cada lado' },
    table: { all: 'Mesa: os dois em cima ao mesmo tempo pra abrir a porteira!' },
    aframe: { all: 'Rampa em A: suba e desça por cima dela' },
    seesaw: { all: 'Gangorra: suba, ela vira, e desça pelo outro lado' },
    plates: { all: 'Placas: cada um numa placa ao mesmo tempo pra abrir a porteira!' },
    walk: { all: 'Passarela: suba e atravesse sem cair dos lados' },
  };

  PG.buildLevelData = function (def) {
    let lines = [];
    const tips = [];
    if (def.rows) lines = def.rows.slice();
    else {
      def.chunks.forEach((ch) => {
        if (ch.indexOf('tip:') === 0) { tips.push({ r: lines.length + 1, key: ch.slice(4) }); return; }
        const src = CH[ch];
        if (!src) throw new Error('Trecho desconhecido: ' + ch);
        src.forEach((l) => lines.push(l));
      });
    }
    const W = lines[0].indexOf('|');
    const N = lines.length;
    const H = new Float32Array(W * N);
    const K = new Uint8Array(W * N);
    const ents = [];
    lines.forEach((line, r) => {
      if (line.length !== W * 2 + 1) throw new Error('Linha ' + r + ' com largura errada em ' + def.id + ': ' + line);
      for (let c = 0; c < W; c++) {
        const g = line[c];
        let h = 0, k = 0;
        if (g === '.') h = NaN;
        else if (g === '-') h = 1;
        else if (g === '=') h = 2;
        else if (g === 'c') k = 4;
        else if (g === 'v') k = 1;
        else if (g === '<') k = 2;
        else if (g === '>') k = 3;
        H[r * W + c] = h;
        K[r * W + c] = k;
        let e = line[W + 1 + c];
        if (e === 'E') e = def.E || 'r';
        if (e === 'F') e = def.F || 'v';
        if (e !== '.') ents.push({ ch: e, c, r });
      }
    });
    return { W, N, H, K, ents, tips };
  };
})();
