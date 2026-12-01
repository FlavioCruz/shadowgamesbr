// Testes de unidade dos jogos de arcade (sem navegador): a base comum em src/shared/arcade/ e as
// regras de cada jogo, mais partidas inteiras simuladas com controles programados.
// Uso: node tests/arcade.mjs (também roda em `npm run test:unit`).
const A = '../src/shared/arcade/';
const G = '../src/games/';
const M = await import(A + 'math.js');
const E = await import(A + 'entities.js');
const S = await import(A + 'storage.js');
const { createInput } = await import(A + 'input.js');
const { createScore, createPilotGuard } = await import(A + 'pilot.js');
const W = await import(A + 'weapons.js');
const { FIGHTERS, damagePerSecond, fighterStats } = await import(A + 'fighters.js');
const { DESIGNS, designToSvg } = await import(A + 'designs.js');
const { ENEMIES, FACTIONS } = await import(A + 'factions.js');
const { games, gameVersion } = await import('../games.config.js');

let failures = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? '  ✔' : '  ✘'} ${msg}`);
  if (!cond) failures++;
};
const near = (a, b, msg, eps = 1e-6) => ok(Math.abs(a - b) <= eps, `${msg} (${a} ≈ ${b})`);

console.log('\n=== matemática e entidades ===');
{
  near(M.wrap(-10, 100), 90, 'wrap leva negativo para o outro lado');
  near(M.angleDelta(0.1, M.TAU - 0.1), -0.2, 'menor giro atravessa o zero');
  const target = { x: 30, y: -40 },
    dir = M.heading(M.angleTowards({ x: 0, y: 0 }, target));
  near(dir.x * 50, 30, 'angleTowards e heading apontam para o alvo (x)', 1e-9);
  near(dir.y * 50, -40, 'angleTowards e heading apontam para o alvo (y)', 1e-9);
  const a = M.createRng(42),
    b = M.createRng(42);
  ok([1, 2, 3].every(() => a() === b()), 'mesma semente, mesma sequência');
  const rng = M.createRng(9),
    counts = { x: 0, y: 0 };
  for (let i = 0; i < 4000; i++) counts[M.pickWeighted(rng, { x: 3, y: 1, z: 0 })]++;
  ok(counts.x > counts.y * 2.4 && counts.x < counts.y * 3.6 && !counts.z, `sorteio com peso respeita as proporções (${counts.x}:${counts.y})`);
  const list = [{ dead: false }, { dead: true }, { dead: false }];
  ok(E.removeDead(list).length === 2, 'removeDead tira os mortos sem trocar a lista');
  ok(E.overlaps({ x: 0, y: 0, r: 5 }, { x: 9, y: 0, r: 5 }) && !E.overlaps({ x: 0, y: 0, r: 5 }, { x: 11, y: 0, r: 5 }), 'círculos se tocam só quando perto');
  let copies = 0;
  E.forEachWrappedCopy({ x: 2, y: 2, r: 10 }, 100, 100, () => copies++);
  ok(copies === 4, 'no canto de um mundo que dá a volta, a coisa é desenhada 4 vezes');
}

console.log('\n=== recordes e save ===');
{
  let scores = [];
  for (const score of [500, 100, 900, 300, 700, 50]) scores = S.recordScore(scores, { score }).scores;
  ok(scores.length === S.TOP_SCORES && scores.map(s => s.score).join() === '900,700,500,300,100', 'guarda os 5 melhores, do maior para o menor');
  ok(S.recordScore(scores, { score: 1000 }).rank === 0 && S.recordScore(scores, { score: 10 }).rank === -1, 'posição do novo resultado (ou -1 se não entrou)');
  ok(S.recordScore([], { score: 0 }).rank === -1, 'zero ponto não vira recorde');
  const memory = new Map();
  globalThis.localStorage = { getItem: k => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) };
  S.createStore('t', 1, { a: 1, list: [] }).update({ a: 5 });
  ok(S.createStore('t', 1, { a: 1, list: [] }).get().a === 5, 'o que foi gravado volta');
  ok(S.createStore('t', 2, { a: 1 }).get().a === 1, 'formato de outra versão: começa do padrão');
  memory.set('t', '{quebrado');
  ok(S.createStore('t', 1, { a: 1 }).get().a === 1, 'save corrompido não quebra o jogo');
  delete globalThis.localStorage;
  ok(S.createStore('t', 1, { a: 1 }).get().a === 1, 'sem localStorage o jogo segue com o padrão');
}

console.log('\n=== controles ===');
{
  const target = new EventTarget(),
    input = createInput({ target });
  const key = (type, code, extra = {}) => {
    const event = new Event(type);
    Object.assign(event, { code, ...extra });
    target.dispatchEvent(event);
  };
  key('keydown', 'ArrowLeft');
  ok(input.isDown('left') && input.wasPressed('left'), 'seta segura e aperto registrado');
  input.endStep();
  ok(input.isDown('left') && !input.wasPressed('left'), 'depois do passo, continua segurando mas o aperto já foi');
  key('keydown', 'ArrowLeft', { repeat: true });
  ok(!input.wasPressed('left'), 'repetição automática da tecla não conta como aperto novo');
  key('keyup', 'ArrowLeft');
  ok(!input.isDown('left'), 'soltou');
  input.press('fire');
  ok(input.isDown('fire') && input.take('fire') && !input.take('fire'), 'botão de toque: segura, e cada aperto se consome uma vez');
  input.release('fire');
  ok(!input.isDown('fire'), 'botão de toque solto');
}

console.log('\n=== vidas, escudo e tiros ===');
{
  let extra = 0;
  const score = createScore({ lives: 3, extraLifeEvery: 1000, onExtraLife: () => extra++ });
  score.add(2500);
  ok(score.lives === 5 && extra === 2, 'vida extra a cada 1000 pontos (2 de uma vez)');
  ok(score.loseLife() && score.lives === 4, 'perder vida');
  const vespa = FIGHTERS.find(f => f.id === 'vespa'),
    guard = createPilotGuard(vespa);
  guard.respawn(0);
  ok(guard.takeHit() === 'absorbed' && guard.shields === 0, 'escudo da Vespa segura o primeiro golpe');
  ok(guard.takeHit() === 'ignored', 'logo depois do escudo, um instante invulnerável');
  guard.update(1);
  ok(guard.takeHit() === 'destroyed', 'segundo golpe derruba');
  guard.respawn(2);
  ok(guard.takeHit() === 'ignored' && guard.takeHit({ force: true }) === 'destroyed', 'renascido fica invulnerável, menos para batida em parede (force)');
  const trigger = W.createTrigger(4);
  ok(trigger.pull() && !trigger.pull(), 'gatilho respeita a cadência');
  trigger.update(0.25);
  ok(trigger.pull(), 'depois do intervalo, atira de novo');
  const gladio = FIGHTERS[0],
    volley = W.fireVolley({ x: 100, y: 100, angle: Math.PI / 2, r: 10, design: gladio.design }, { speed: 500, owner: 'player' });
  ok(volley.length === 2 && volley.every(b => b.vx > 499 && Math.abs(b.vy) < 1e-9), 'caça virado para a direita: os dois tiros saem para a direita');
  near(volley[0].y, 100 - 8.75, 'canhão da asa esquerda gira junto com a nave', 1e-9);
  const pierce = { damage: 2, pierce: 1 },
    small = { hp: 1 },
    big = { hp: 5 };
  ok(W.hitTarget(pierce, small) && !pierce.dead, 'tiro do Sabre destrói a nave pequena e continua');
  ok(!W.hitTarget(pierce, big) && pierce.dead, '…e para na próxima que não destrói');
}

console.log('\n=== caças, inimigos e desenhos ===');
{
  ok(FIGHTERS.length === 4 && new Set(FIGHTERS.map(f => f.id)).size === 4, '4 caças diferentes');
  const dps = FIGHTERS.map(damagePerSecond);
  ok(Math.max(...dps) / Math.min(...dps) < 1.6, `poder de fogo equilibrado (${dps.map(d => d.toFixed(1)).join(', ')})`);
  ok(FIGHTERS.find(f => f.speed === 1).id === 'flecha' && FIGHTERS.filter(f => f.shields).map(f => f.id).join() === 'vespa', 'cada caça tem o seu ponto forte (Flecha é o mais rápido, só a Vespa tem escudo)');
  ok(FIGHTERS.every(f => fighterStats(f).every(s => s.value > 0 && s.value <= 1)), 'barras da tela de escolha entre 0 e 1');
  ok(Object.values(ENEMIES).every(e => FACTIONS[e.faction]) && Object.values(ENEMIES).some(e => e.faction === 'vandull') && Object.values(ENEMIES).some(e => e.faction === 'piratas'), 'inimigos das duas facções: Vandull e Piratas');
  const points = Object.values(DESIGNS).flatMap(d => d.parts.flatMap(p => p.points));
  ok(points.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) <= 1.05 && Math.abs(y) <= 1.05), `todos os desenhos cabem no raio da nave (${points.length} pontos)`);
  ok(Object.values(DESIGNS).every(d => d.guns.length && d.engines.length && d.glow && d.flame.length === 2), 'todo desenho tem canhões, motores, brilho e chama');
  ok(/<polygon/.test(designToSvg(DESIGNS.gladio)), 'desenho vira SVG (imagens de compartilhamento)');
}

console.log('\n=== Patrulha do Cânion ===');
{
  const C = await import(G + 'patrulha-do-canion/canyon.js');
  const K = await import(G + 'patrulha-do-canion/config.js');
  const sections = Array.from({ length: 30 }, (_, i) => C.generateSection(i));
  const edges = sections.flatMap(s => s.edges);
  const narrowest = Math.min(...edges.flatMap(e => C.passagesOf(e).map(([l, r]) => r - l)));
  ok(narrowest >= K.CANYON.minPassage, `sempre dá para passar: trecho mais estreito ${narrowest.toFixed(0)} m`);
  ok(edges.every(e => e.center - e.width / 2 >= K.CANYON.wallMargin - 1e-9 && e.center + e.width / 2 <= K.VIEW.width - K.CANYON.wallMargin + 1e-9), 'paredes nunca somem da tela');
  ok(edges.every((e, i) => i === 0 || Math.abs(e.center - edges[i - 1].center) <= K.CANYON.centerStep + 1e-9), 'o canal não pula: curvas que o caça mais lento consegue fazer');
  const slowestLateral = K.PLAYER.lateral.slow,
    fastestForward = K.SCROLL.fast * 1.15;
  ok((K.CANYON.centerStep * fastestForward) / K.SEGMENT < slowestLateral, 'mesmo acelerando, o caça mais lento acompanha a curva mais fechada');
  ok(sections.every((s, i) => i === 0 || (s.edges[0].center === sections[i - 1].edges[K.SECTION_EDGES - 1].center && s.edges[0].width === sections[i - 1].edges[K.SECTION_EDGES - 1].width)), 'as seções emendam sem degrau');
  ok(sections.every(s => s.spawns.filter(x => x.kind === 'gate').length === 1 && s.edges[K.GATE_EDGE].islandHalf < 1), 'uma barreira pirata por seção, num canal sem ilha');
  ok(JSON.stringify(C.generateSection(7)) === JSON.stringify(sections[7]), 'a mesma seção sai sempre igual');
  const inside = sections.every(s => s.spawns.filter(x => x.kind !== 'gate' && x.kind !== 'lamina').every(x => C.passagesOf(s.edges[x.k]).some(([l, r]) => x.x > l && x.x < r)));
  ok(inside, 'inimigos e tanques nascem dentro do canal');
  const depotEdges = sections.flatMap((s, i) => s.spawns.filter(x => x.kind === 'depot').map(x => i * K.SECTION_EDGES + x.k)),
    longestGap = Math.max(...depotEdges.slice(1).map((k, i) => k - depotEdges[i])),
    slowest = K.SCROLL.slow * 0.85,
    fuelUsed = ((longestGap * K.SEGMENT) / slowest) * K.FUEL.drainPerSecond;
  ok(fuelUsed < 1, `do tanque ao próximo tanque dá para ir até devagar (${longestGap} bordas, ${(fuelUsed * 100).toFixed(0)}% do combustível)`);
  ok(new Set(sections.slice(0, 1).flatMap(s => s.spawns.map(x => x.kind))).has('lamina') === false, 'a primeira seção só tem piratas (Vandull a partir da segunda)');
}

console.log('\n=== Invasão Vandull ===');
{
  const F = await import(G + 'invasao-vandull/formation.js');
  const B = await import(G + 'invasao-vandull/bunkers.js');
  const K = await import(G + 'invasao-vandull/config.js');
  const formation = F.createFormation(1, K.VIEW.width);
  ok(formation.ships.length === K.FORMATION.rows.length * K.FORMATION.columns, `formação completa (${formation.ships.length} naves)`);
  const slow = F.beatInterval(formation);
  formation.ships.slice(0, 40).forEach(s => (s.dead = true));
  ok(F.beatInterval(formation) < slow / 4, 'com poucas naves a marcha acelera muito');
  formation.ships.forEach(s => (s.dead = false));
  const startX = formation.ships[0].x,
    startY = formation.ships[0].y;
  F.marchFormation(formation, 10, K.VIEW.width);
  near(formation.ships[0].x - startX, K.FORMATION.stepX, 'cada batida anda um passo de lado');
  let beats = 0;
  while (!formation.dropNext && beats++ < 100) F.marchFormation(formation, 10, K.VIEW.width);
  F.marchFormation(formation, 10, K.VIEW.width);
  ok(formation.ships[0].y - startY === K.FORMATION.drop && formation.direction === -1, 'ao chegar na borda, desce e volta');
  ok(Math.max(...formation.ships.map(s => s.x + s.r)) <= K.VIEW.width - K.FORMATION.margin + 1e-9, 'a formação não sai da tela');
  const shooters = F.shootersOf(formation);
  ok(shooters.length === K.FORMATION.columns && shooters.every(s => s.row === K.FORMATION.rows.length - 1), 'só a nave mais baixa de cada coluna atira');
  const later = F.createFormation(20, K.VIEW.width);
  ok(later.ships[0].y === K.FORMATION.lowestTop, 'ondas seguintes começam mais baixo, até um limite');
  const bunkers = B.createBunkers(K.VIEW.width),
    target = bunkers[0],
    solidBefore = target.cells.filter(Boolean).length,
    shot = { x: target.x + 9, y: target.y + 9 };
  ok(B.shotHitsBunker(bunkers, shot) && target.cells.filter(Boolean).length < solidBefore, 'tiro abre um buraco na rocha');
  ok(!B.shotHitsBunker(bunkers, { x: target.x + 9, y: target.y - 30 }), 'tiro fora da rocha passa');
}

console.log('\n=== Cinturão Perdido ===');
{
  const R = await import(G + 'cinturao-perdido/rocks.js');
  const K = await import(G + 'cinturao-perdido/config.js');
  const rng = M.createRng(3),
    big = R.createRock(3, 100, 100, rng),
    pieces = R.splitRock(big, rng);
  ok(pieces.length === 2 && pieces.every(p => p.size === 2 && p.r < big.r), 'rocha grande se parte em duas médias');
  ok(R.splitRock(R.createRock(1, 0, 0, rng), rng).length === 0, 'a pequena vira poeira');
  const view = { width: 1000, height: 600 },
    wave = R.createWave(3, view, rng, { x: 500, y: 300 }, K.WAVES);
  ok(wave.length === K.WAVES.firstRocks + 2 && wave.every(r => Math.hypot(r.x - 500, r.y - 300) >= K.WAVES.safeDistance), 'onda nova: mais rochas, nenhuma em cima do jogador');
}

console.log('\n=== bônus: armas, tiro rápido, escudo e vida ===');
{
  const { createRunKit } = await import(A + 'kit.js');
  const { WEAPONS, POWERUPS } = await import(A + 'powerups.js');
  const env = { fighter: FIGHTERS[0], audio: { play() {} }, banner() {} };
  const ship = { x: 100, y: 100, r: 15, angle: 0, design: FIGHTERS[0].design };
  const kitWith = type => {
    const kit = createRunKit(env, { extraLifeEvery: 1e9 });
    kit.capsules.push({ type, x: 100, y: 100, r: 12, vx: 0, vy: 0, age: 0, life: Infinity });
    kit.collectPowerups(ship);
    return kit;
  };
  const shotsIn = (kit, seconds) => {
    for (let t = 0; t < seconds; t += 1 / 120) {
      kit.firePlayer(ship, { speed: 500, life: 1 });
      kit.updateEffects(1 / 120);
    }
    return kit;
  };
  ok(kitWith('triplo').capsules.length === 0, 'passar por cima pega a cápsula');
  const volley = type => {
    const kit = kitWith(type);
    kit.firePlayer(ship, { speed: 500, life: 1 });
    return kit.playerShots;
  };
  ok(volley('duplo').length === 2 && volley('triplo').length === 3, 'tiro duplo sai em 2, tiro triplo em 3');
  ok(new Set(volley('triplo').map(s => Math.sign(s.vx))).size === 3, 'tiro triplo abre em leque');
  const cannon = volley('canhao')[0];
  ok(cannon.damage === WEAPONS.canhao.damage && cannon.pierce === WEAPONS.canhao.pierce && cannon.r > 5, 'canhão: tiro grande, forte e que atravessa');
  ok(volley('torpedo').every(s => s.homing > 0 && s.splash > 0), 'torpedos perseguem e explodem em área');
  ok(kitWith('triplo').hud().items[0].value === WEAPONS.triplo.name && kitWith('triplo').hud().items[0].gauge === 1, 'o placar mostra a arma e quanto tempo falta');
  const normal = shotsIn(createRunKit(env, { extraLifeEvery: 1e9 }), 1).playerShots.length,
    rapid = shotsIn(kitWith('rapido'), 1).playerShots.length;
  ok(rapid > normal * 1.5, `tiro rápido quase dobra a cadência (${normal} → ${rapid} tiros em 1 s)`);
  const shielded = kitWith('escudo');
  ok(shielded.guard.shields === 1 && shielded.hitPlayer(ship) === false, 'cápsula de escudo segura um golpe');
  ok(kitWith('vida').score.lives === 4, 'cápsula de vida dá uma vida a mais');
  const armed = kitWith('canhao');
  armed.hitPlayer(ship, { force: true });
  ok(armed.hud().items[0].value === 'Canhões', 'a arma especial se perde junto com a nave');
  const expiring = kitWith('duplo');
  for (let t = 0; t < 19; t += 0.5) expiring.updateEffects(0.5);
  ok(expiring.hud().items[0].value === 'Canhões', 'a arma especial acaba depois do tempo');
  ok(Object.values(POWERUPS).every(p => p.weight > 0 && p.color && p.label), 'toda cápsula tem cor, letra e chance');

  const torpedo = { x: 0, y: 0, vx: 300, vy: 0, homing: 5, life: 5 },
    target = { x: 0, y: -200, r: 10 };
  for (let i = 0; i < 30; i++) W.updateBullets([torpedo], 1 / 60, [target]);
  ok(torpedo.vy < -100, 'torpedo vira na direção do alvo');
  const cluster = [0, 20, 40, 300].map(x => ({ x, y: 0, r: 10, hp: 3 }));
  ok(W.blastArea(20, 0, 48, 3, cluster).length === 3, 'a explosão do torpedo pega quem está perto, não quem está longe');
  const kit = createRunKit(env, { extraLifeEvery: 1e9 }),
    pack = [0, 20, 40].map(x => ({ x, y: 0, r: 10, hp: 2 })),
    destroyed = [];
  kit.playerShots.push({ x: 20, y: 0, r: 5, damage: 3, pierce: 0, splash: 48, vx: 0, vy: -1, life: 1 });
  kit.strike(pack, t => destroyed.push(t));
  ok(destroyed.length === 3, 'strike: um torpedo derruba o grupo inteiro');
}

console.log('\n=== partidas simuladas (sem tela) ===');
{
  /** Roda uma partida por `seconds` com as ações seguradas que `script(t)` devolve. */
  async function simulate(slug, { seconds, script, fighter = FIGHTERS[0] }) {
    const { createRun } = await import(G + slug + '/run.js');
    const { VIEW } = await import(G + slug + '/config.js');
    let held = new Set();
    const input = { isDown: a => held.has(a), wasPressed: a => held.has(a), take: () => false, endStep() {} };
    const banners = [];
    const run = createRun({ fighter, view: { ...VIEW }, input, audio: { play() {} }, sprites: { drawShip() {} }, banner: t => banners.push(t) });
    const step = 1 / 60;
    let t = 0;
    for (; t < seconds && !run.over; t += step) {
      held = new Set(script(t));
      run.update(step);
    }
    return { run, banners, t };
  }

  const canyon = await simulate('patrulha-do-canion', { seconds: 120, script: () => ['fire'] });
  ok(canyon.run.over && canyon.t < 120, `cânion: voando reto sem desviar, o caça acaba batendo (fim em ${canyon.t.toFixed(0)} s)`);
  ok(canyon.banners.includes('Seção 1'), 'cânion: avisa a seção');
  const fuelAtStart = (await simulate('patrulha-do-canion', { seconds: 0.1, script: () => [] })).run.hud().items.find(i => i.id === 'fuel').gauge;
  const fuelLater = (await simulate('patrulha-do-canion', { seconds: 3, script: () => ['down'] })).run.hud().items.find(i => i.id === 'fuel').gauge;
  ok(fuelLater < fuelAtStart, `cânion: o combustível acaba com o tempo (${fuelAtStart.toFixed(3)} → ${fuelLater.toFixed(3)})`);

  for (const fighter of FIGHTERS) {
    const belt = await simulate('cinturao-perdido', { seconds: 90, fighter, script: t => ['fire', t % 4 < 2 ? 'left' : 'right'] });
    ok(belt.run.score > 0, `cinturão com ${fighter.name}: girando e atirando, faz pontos (${belt.run.score})`);
  }
  for (const fighter of FIGHTERS) {
    const invasion = await simulate('invasao-vandull', { seconds: 120, fighter, script: t => ['fire', Math.floor(t / 1.5) % 2 ? 'left' : 'right'] });
    ok(invasion.run.score > 200, `invasão com ${fighter.name}: varrendo e atirando, derruba os Vandull (${invasion.run.score} pontos)`);
  }
  const idle = await simulate('invasao-vandull', { seconds: 400, script: () => [] });
  ok(idle.run.over, `invasão: parado e sem atirar, o jogo acaba (${idle.t.toFixed(0)} s)`);
  const F = await import(G + 'invasao-vandull/formation.js');
  const K = await import(G + 'invasao-vandull/config.js');
  const untouched = F.createFormation(1, K.VIEW.width);
  let marchTime = 0;
  while (F.formationBottom(untouched) < K.INVASION_LINE && marchTime < 600) {
    marchTime += 1 / 60;
    F.marchFormation(untouched, 1 / 60, K.VIEW.width);
  }
  ok(marchTime > 60 && marchTime < 180, `a formação inteira, sem levar tiro, chega ao chão em ${marchTime.toFixed(0)} s`);
}

console.log('\n=== versões ===');
{
  const semver = /^\d+\.\d+\.\d+$/;
  ok(games.every(g => semver.test(g.version)), 'todo jogo tem versão própria no formato MAIOR.MENOR.CORREÇÃO');
  const { readFileSync, existsSync } = await import('node:fs');
  for (const g of games) {
    const changelog = new URL(`../src/games/${g.slug}/CHANGELOG.md`, import.meta.url);
    ok(existsSync(changelog) && readFileSync(changelog, 'utf8').includes(`## [${g.version}]`), `${g.slug}: o CHANGELOG do jogo tem a versão atual (${g.version})`);
  }
  ok(gameVersion('nao-existe') === 'dev', 'jogo desconhecido: dev');
}

console.log(failures ? `\n${failures} teste(s) falharam.` : '\nTudo certo.');
process.exit(failures ? 1 : 0);
