// Testes de unidade de Brigada Sombra (sem navegador): mapas percorríveis (grafo dos bots), armas,
// especialização e kits, física e pulos, combate (tiro, cabeça, explosão, escudo), bots brigando numa
// arena, as missões da história (montagem, objetivos alcançáveis, chefes que morrem), placar e save.
// Uso: node tests/brigada.mjs (também roda em `npm run test:unit`).
const G = '../src/games/brigada-sombra/';
const { ARENAS, CHUNKS } = await import(G + 'config/maps.js');
const { CLASSES, CLASS_IDS, ABILITIES, rankFor } = await import(G + 'config/classes.js');
const W = await import(G + 'config/weapons.js');
const P = await import(G + 'config/progression.js');
const { MISSIONS, missionOpen } = await import(G + 'config/story.js');
const { ENEMIES } = await import(G + 'config/enemies.js');
const { buildMap, raycast, TILE } = await import(G + 'core/tiles.js');
const N = await import(G + 'core/nav.js');
const { createWorld } = await import(G + 'core/world.js');
const { createSoldier, spawnAt } = await import(G + 'core/actor.js');
const { createBrain, brainProfile } = await import(G + 'core/bot.js');
const { createMatch } = await import(G + 'core/match.js');
const { buildMissionMap, createMission } = await import(G + 'core/mission.js');
const { spawnShot, explode, hurt } = await import(G + 'core/combat.js');
const S = await import(G + 'state.js');

let failures = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? '  ✔' : '  ✘'} ${msg}`);
  if (!cond) failures++;
};
let seed = 11;
const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

console.log('\n=== mapas ===');
for (const p of ['single', 'double', 'jet']) {
  const tab = N.jumpTable(p);
  ok(tab.some(j => j.dy === -3), `${p}: o pulo alcança 3 blocos de altura (${tab.length} pulos medidos)`);
}
for (const def of ARENAS) {
  const map = buildMap(def),
    spots = map.markers.filter(m => 'Sha'.includes(m.ch));
  ok(map.markers.filter(m => m.ch === 'S').length >= 8, `${def.id}: ${map.markers.filter(m => m.ch === 'S').length} pontos de nascimento`);
  for (const p of ['single', 'double', 'jet']) {
    const nav = N.buildNav(map, p),
      ids = spots.map(s => N.nodeAt(nav, s.x, s.y));
    const all = ids.every(a => a >= 0 && ids.every(b => N.reachableFrom(nav, a).has(b)));
    ok(all, `${def.id}: com ${p}, todo ponto de nascimento e caixa alcança todos os outros`);
  }
}
for (const [id, rows] of Object.entries(CHUNKS)) {
  const map = buildMap({ id, rows, closedTop: false }),
    nav = N.buildNav(map, 'single'),
    a = nav.at(0, 15),
    b = nav.at(map.w - 1, 15);
  ok(rows.length === 20 && a >= 0 && b >= 0 && N.reachableFrom(nav, a).has(b), `trecho ${id}: dá para atravessar da esquerda para a direita com um pulo simples`);
}

console.log('\n=== armas e especialização ===');
{
  const numeric = ['dmg', 'rate', 'mag', 'reload', 'spread', 'pellets'];
  const bad = Object.values(W.WEAPONS).filter(w => numeric.some(k => !Number.isFinite(w[k])) || (w.kind !== 'arc' && !(w.speed > 0)));
  ok(!bad.length, `${Object.keys(W.WEAPONS).length} armas com todos os números${bad.length ? ': ' + bad.map(w => w.id).join(', ') : ''}`);
  for (const c of CLASS_IDS) ok(CLASSES[c].primaries.length === 6 && CLASSES[c].primaries.every(id => W.WEAPONS[id]?.slot === 'primary'), `${CLASSES[c].n}: 6 armas principais`);
  ok(P.levelInfo(0).level === 1 && P.levelInfo(P.xpForLevel(50)).level === 50 && P.levelInfo(P.xpForLevel(50)).max, 'nível 1 com 0 XP; 50 é o máximo');
  ok(P.levelInfo(P.xpForLevel(10)).level === 10 && P.levelInfo(P.xpForLevel(10) - 1).level === 9, 'o XP de cada nível bate com a curva');
  const total = P.xpForLevel(50);
  ok(total > 80000 && total < 200000, `do 1 ao 50: ${total} XP`);
  const list = P.unlockList('assalto');
  ok(list.filter(i => i.type === 'primary').length === 6 && list.filter(i => i.type === 'secondary').length === 5 && list.filter(i => i.type === 'equipment').length === 5 && list.filter(i => i.type === 'perk').length === 5, 'a especialização libera 6 principais, 5 secundárias, 5 equipamentos e 5 vantagens');
  ok(list.some(i => i.level === 50 && i.id === 'fuzil_sombra'), 'o Fuzil Sombra fica para o nível 50');
  const at1 = P.unlockedAt('blindado', 1),
    at50 = P.unlockedAt('blindado', 50);
  ok(at1.primary.join() === 'metralhadora' && at1.ability === 0 && at50.primary.length === 6 && at50.ability === 3 && at50.paint.length === 5, 'nível 1: só o básico; nível 50: tudo, habilidade no degrau máximo e todas as pinturas');
  const fixed = P.sanitizeKit('atirador', 3, { p: 'ferrolho', s: 'revolver', e: 'mina', k: 'colete' });
  ok(fixed.p === 'precisao' && fixed.s === 'pistola' && fixed.e === 'frag' && fixed.k === null, 'item ainda bloqueado no kit volta ao padrão');
  ok(rankFor(1) === 'Recruta' && rankFor(27) === 'Tenente' && rankFor(50) === 'Sombra', 'patentes pelo nível');
  ok(Object.keys(ABILITIES).length === 5, 'cinco habilidades');
}

console.log('\n=== física, pulo e combate ===');
{
  const map = buildMap(ARENAS[0]),
    world = createWorld({ map, rng });
  world.localId = 'a';
  const a = createSoldier({ id: 'a', name: 'A', cls: 'assalto', kit: P.defaultKit('assalto'), team: 10, local: true });
  const b = createSoldier({ id: 'b', name: 'B', cls: 'blindado', kit: P.defaultKit('blindado'), team: 11 });
  world.add(a);
  world.add(b);
  const floor = map.markers.find(m => m.ch === 'S' && m.cy === 28);
  spawnAt(a, floor.x, floor.y, 0);
  spawnAt(b, floor.x + 200, floor.y, 0); // antes da caixa de cobertura (blocos 12 e 13)
  for (let i = 0; i < 60; i++) world.step(1 / 120);
  ok(a.onGround && Math.abs(a.y - floor.y) < 1, 'o soldado fica de pé no chão');
  a.input = { ...a.input, jump: true, jumpPressed: true, aimX: a.x + 100, aimY: a.y - 30 };
  let top = a.y;
  for (let i = 0; i < 90; i++) {
    world.step(1 / 120);
    top = Math.min(top, a.y);
    a.input.jumpPressed = false;
  }
  ok(floor.y - top > 3 * TILE, `o pulo segurado passa de 3 blocos (${Math.round(floor.y - top)} px)`);
  for (let i = 0; i < 120; i++) world.step(1 / 120);
  // tiro reto acerta e tira a vida certa
  const hp = b.hp,
    sid = spawnShot(world, 'a', 10, 'fuzil', a.x + 20, b.y - 20, [0]);
  for (let i = 0; i < 60; i++) world.step(1 / 120);
  ok(sid && b.hp === hp - W.WEAPONS.fuzil.dmg, `um tiro de Fuzil padrão tira ${W.WEAPONS.fuzil.dmg} de vida`);
  const before = b.hp;
  spawnShot(world, 'a', 10, 'precisao', a.x + 20, b.y - b.h + 4, [0]);
  for (let i = 0; i < 30; i++) world.step(1 / 120);
  ok(Math.abs(before - b.hp - W.WEAPONS.precisao.dmg * W.WEAPONS.precisao.head) < 0.01, 'tiro na cabeça tira 1,5×');
  b.hp = b.maxHp;
  b.status.shield = 2;
  b.face = -1;
  const shielded = b.hp;
  spawnShot(world, 'a', 10, 'fuzil', a.x + 20, b.y - 20, [0]);
  for (let i = 0; i < 40; i++) world.step(1 / 120);
  ok(b.hp === shielded, 'o escudo de energia segura o tiro de frente');
  b.status.shield = 0;
  const far = raycast(map, a.x, a.y - 30, a.x, a.y - 3000);
  ok(far.hit, 'o raio para no teto da arena');
  explode(world, b.x, b.y - 10, W.WEAPONS.frag, 'a', 10);
  ok(b.hp < b.maxHp && b.vy < 0, 'a granada machuca e empurra para cima');
  hurt(world, b, 9999, 'a', 'fuzil');
  ok(!b.alive, 'sem vida, morre');
}

console.log('\n=== bots numa arena ===');
for (const def of ARENAS) {
  const world = createWorld({ map: buildMap(def), rng });
  const match = createMatch(world, { mode: 'tdm', scoreLimit: 999, timeLimit: 999 });
  world.rules = match;
  for (let i = 0; i < 6; i++) {
    const cls = CLASS_IDS[i % 5],
      a = createSoldier({ id: 'b' + i, name: 'Bot' + i, cls, kit: P.defaultKit(cls), team: i % 2, bot: true, level: 30 });
    a.ai = createBrain({ difficulty: 'veterano', profile: brainProfile(a) });
    world.add(a);
    match.join(a);
    match.respawn(a);
  }
  const start = world.actors.map(a => a.x);
  for (let s = 0; s < 120 * 60; s++) world.step(1 / 120);
  const kills = match.board().reduce((n, r) => n + r.kills, 0),
    moved = world.actors.filter((a, i) => Math.abs(a.x - start[i]) > 64).length;
  ok(kills >= 8 && match.teamScore[0] + match.teamScore[1] === kills, `${def.id}: em 1 minuto, ${kills} abates (placar das equipes ${match.teamScore.join(' × ')})`);
  ok(moved >= 4 && world.actors.every(a => Number.isFinite(a.x) && Number.isFinite(a.y)), `${def.id}: os bots andam pelo mapa`);
}

console.log('\n=== história ===');
ok(MISSIONS.length === 12 && new Set(MISSIONS.map(m => m.ch)).size === 4, '12 missões em 4 capítulos');
ok(missionOpen([], '1-1') && !missionOpen([], '1-2') && missionOpen(['1-1'], '1-2'), 'cada missão libera a seguinte');
for (const m of MISSIONS) {
  const map = buildMissionMap(m),
    world = createWorld({ map, mode: 'story', rng });
  const me = createSoldier({ id: 'me', name: 'Eu', cls: 'assalto', kit: P.defaultKit('assalto'), team: 0, local: true });
  world.add(me);
  world.localId = 'me';
  const ms = createMission(world, m, {});
  world.rules = ms;
  ms.spawnPlayer(me);
  const nav = world.nav('single'),
    from = N.nodeAt(nav, me.x, me.y);
  const goal = m.objective.type === 'reach' ? ms.exit : m.objective.type === 'interact' ? ms.console : m.objective.type === 'survive' ? ms.protect : m.objective.type === 'destroy' ? ms.props[ms.props.length - 1] : ms.boss;
  const to = goal ? N.nodeAt(nav, goal.x, Math.min(goal.y, map.ph - 4 * TILE)) : -1;
  const reach = from >= 0 && to >= 0 && N.reachableFrom(nav, from).has(to);
  const count = m.objective.type === 'destroy' ? ms.props.length : 1;
  ok(reach && (m.objective.type !== 'destroy' || count >= 3), `${m.id} ${m.n}: ${map.w} blocos, ${world.actors.length - 1} inimigos; o objetivo (${m.objective.type}) é alcançável`);
  // o jogador imortal vai até o fim, atirando no que aparecer (só nas missões de chefe e de destruir)
  if (m.objective.type === 'boss' || m.objective.type === 'destroy') {
    me.god = true;
    let done = false;
    for (const target of m.objective.type === 'boss' ? [ms.boss] : ms.props) {
      // teleporta perto do alvo e atira nele
      for (let s = 0; s < 120 * 90 && target.alive; s++) {
        if (s % 240 === 0) spawnAt(me, Math.max(TILE * 2, target.x - 260), 16 * TILE, 0), (me.god = true), (me.weapons[0].reserve = 999);
        me.input = { ...me.input, fire: true, firePressed: s % 10 === 0, aimX: target.x, aimY: target.y - target.h / 2, reloadPressed: me.weapons[0].mag === 0 };
        world.step(1 / 120);
      }
    }
    for (let s = 0; s < 120 * 4 && ms.state === 'play'; s++) world.step(1 / 120);
    done = ms.state === 'won';
    ok(done, `${m.id}: ${m.objective.type === 'boss' ? 'o chefe cai' : 'os alvos estouram'} e a missão termina`);
  }
}

console.log('\n=== save ===');
{
  const fresh = S.freshProfile();
  const saved = S.sanitize({ ...fresh, cls: 'ninja', xp: { assalto: P.xpForLevel(4) + 5, batedor: -3 }, kits: { assalto: [{ p: 'rajada', s: 'revolver', e: 'mina', k: 'maos' }] }, paint: { assalto: 4 }, story: { done: ['1-1', 'x'] } });
  ok(saved.cls === 'assalto' && saved.xp.batedor === 0 && saved.xp.assalto > 0, 'classe e XP inválidos voltam ao padrão');
  ok(saved.kits.assalto[0].p === 'rajada' && saved.kits.assalto[0].k === 'maos' && saved.kits.assalto[0].s === 'pistola' && saved.kits.assalto[0].e === 'frag', 'kit: o que está liberado no nível 4 fica; o resto volta ao padrão');
  ok(saved.kits.assalto.length === 3 && saved.paint.assalto === 0, 'três kits por classe; pintura bloqueada volta à padrão');
  ok(saved.story.done.join() === '1-1', 'missões desconhecidas saem do save');
}

console.log(failures ? `\n${failures} falha(s)` : '\nTudo certo.');
process.exit(failures ? 1 : 0);
