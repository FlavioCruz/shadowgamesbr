// Testes da Bordada: navios (forma, flutuação, vento), dano (rombos, alagamento, mastros, paiol,
// tripulação e rendição), balística, colisões, fortes, abordagem, a batalha entre capitães da IA,
// as missões e o save.
// Rodar: node tests/bordada.mjs
import { createShip, stepShip, hitShip, toLocal, toWorld, shipStatus, magazineBlast, checkMasts } from '../src/games/bordada/core/ship.js';
import { createBattle } from '../src/games/bordada/core/battle.js';
import { generateSea, SEA_Y, waveHeight } from '../src/games/bordada/world/sea.js';
import { SHIPS, SHOTS, UPGRADES, shipById, shotById } from '../src/games/bordada/config/ships.js';
import { MISSIONS, SEAS } from '../src/games/bordada/config/missions.js';
import { sanitize } from '../src/games/bordada/state.js';
import { makeRng } from '../src/shared/voxel/noise.js';
import { M, SOLID } from '../src/shared/voxel/materials.js';

let failed = 0;
const ok = (cond, msg) => {
  if (!cond) failed++;
  console.log(`${cond ? '  ✓' : '  ✘'} ${msg}`);
};
const env = (o = {}) => ({ wind: [Math.PI / 2, 1], amp: 1, time: 0, seaY: SEA_Y, ...o });
const sail = (s, seconds, e = env()) => {
  for (let i = 0; i < seconds * 60; i++) {
    e.time += 1 / 60;
    stepShip(s, 1 / 60, e);
  }
};

console.log('Navios');
for (const cls of SHIPS) {
  const s = createShip(cls);
  const guns = s.info.cannons.length;
  ok(guns === cls.guns * 2 && s.info.masts.length === cls.masts.length && s.info.magazine.length > 0 && s.rig0 > 50, `${cls.n}: ${guns} canhões, ${cls.masts.length} mastro(s), paiol e velas (${s.info.solidCount} voxels)`);
}
ok(SHIPS.every((s, i) => !i || (s.guns > SHIPS[i - 1].guns && s.speed < SHIPS[i - 1].speed && s.gold > SHIPS[i - 1].gold)), 'quanto maior, mais canhões, mais lento e mais caro');
{
  const s = createShip(shipById('fragata'), { x: 50, z: 50 });
  const w = toWorld(s, 7, 4, 30);
  const back = toLocal(s, ...w);
  ok(Math.abs(back[0] - 7) + Math.abs(back[1] - 4) + Math.abs(back[2] - 30) < 1e-6, 'grade ↔ mundo: ida e volta');
  ok(s.draft > s.info.D * 0.3 && s.draft < s.info.D * 0.6, `vazio, o navio cala ${Math.round((s.draft / s.info.D) * 100)}% do pontal`);
}

console.log('Vento');
{
  const speeds = {};
  for (const [name, yaw] of [
    ['popa', Math.PI / 2],
    ['través', 0],
    ['contra', -Math.PI / 2]
  ]) {
    const s = createShip(shipById('fragata'), { yaw, sail: 1 });
    sail(s, 40);
    speeds[name] = s.speed;
  }
  ok(speeds['través'] > speeds.popa && speeds.popa > speeds.contra * 3, `de través ${speeds['través'].toFixed(1)} > com o vento ${speeds.popa.toFixed(1)} > contra ${speeds.contra.toFixed(1)} m/s`);
  const s = createShip(shipById('chalupa'), { yaw: 0, sail: 0 });
  sail(s, 20);
  ok(s.speed < 0.3, 'velas recolhidas: parado');
  const a = createShip(shipById('chalupa'), { yaw: 0, sail: 1 });
  sail(a, 30);
  const y0 = a.yaw;
  a.rudder = 1;
  sail(a, 3);
  ok(a.yaw > y0 + 0.3, 'o leme vira o navio andando');
}

console.log('Dano');
{
  const s = createShip(shipById('fragata'), { sail: 0 });
  const low = [...s.info.shell.keys()].map(k => s.grid.unkey(k, [0, 0, 0])).filter(([x, y]) => y === 3 && x < s.info.cx);
  for (let k = 0; k < 6; k++) {
    const [x, y, z] = low[Math.floor((k * low.length) / 6)];
    hitShip(s, x, y, z, shotById('bala'));
  }
  sail(s, 10);
  ok(s.water > 0 && s.draft > s.info.D * 0.42, `rombos abaixo da linha d'água: entra água (${Math.round(s.water)}) e o navio afunda mais`);
  ok(s.roll > 0.05, 'aderna para o lado dos rombos');
  let t = 0;
  while (s.alive && t < 200) {
    sail(s, 1);
    t++;
  }
  ok(!s.alive, `vai a pique em ${t} s`);
}
{
  const s = createShip(shipById('fragata'), { sail: 0 });
  const above = [...s.info.shell.keys()].map(k => s.grid.unkey(k, [0, 0, 0])).filter(([, y]) => y === s.info.D - 1);
  for (let k = 0; k < 6; k++) hitShip(s, ...above[k * 9], shotById('bala'));
  sail(s, 20);
  ok(s.water < 5 && s.alive, 'rombo acima da linha d’água não alaga');
  s.repairing = true;
  const br = s.breaches;
  sail(s, 30);
  ok(s.breaches < br, `o conserto tapa os rombos (${br} → ${s.breaches})`);
}
{
  const s = createShip(shipById('bergantim'), { sail: 1 });
  const m = s.info.masts[0];
  const at = s.grid.unkey(m.column[m.column.length - 20], [0, 0, 0]);
  for (let i = 0; i < 4; i++) hitShip(s, at[0], at[1], at[2], shotById('corrente'));
  ok(m.down && s.rigNow < s.rig0, `corrente no mastro: ele cai e as velas vão junto (${s.rig0} → ${s.rigNow})`);
  ok(s.events.some(e => e[0] === 'mast'), 'aviso do mastro caindo (para o desenho)');
}
{
  const s = createShip(shipById('fragata'));
  const c0 = s.crew;
  const deck = s.info.D + 1;
  for (let i = 0; i < 6; i++) hitShip(s, Math.floor(s.info.cx), deck, s.info.z0 + 20 + i * 4, shotById('metralha'));
  ok(s.crew < c0 * 0.85, `metralha no convés derruba a tripulação (${c0} → ${s.crew})`);
  const mag = s.grid.unkey(s.info.magazine[0], [0, 0, 0]);
  const before = s.breaches;
  magazineBlast(s, ...mag);
  sail(s, 0.1);
  ok(s.breaches > before + 30 && s.water > 0, 'o paiol explode e abre o casco por dentro');
  void checkMasts;
}
{
  const s = createShip(shipById('chalupa'));
  const f0 = s.fire.burning.size;
  hitShip(s, Math.floor(s.info.cx), s.info.D, s.info.z0 + 15, shotById('incendiaria'));
  ok(s.fire.burning.size > f0, 'bala incendiária põe fogo no convés');
}

console.log('Mar e batalha');
const sea = generateSea({ seed: 77, islands: 6, forts: [{ at: [0.8, 0.2] }] });
ok(sea.info.forts.length === 1 && sea.info.forts[0].cannons.length === 8, 'forte com 8 canhões');
ok(Math.abs(waveHeight(10, 20, 3, 1)) < 1, 'ondas pequenas com o mar calmo');
{
  const b = createBattle({ sea, rng: makeRng(1), windDir: Math.PI / 2 });
  const c = b.center;
  const a = b.addShip('fragata', { team: 0, x: c - 40, z: c, yaw: 0 });
  const e = b.addShip('bergantim', { team: 1, x: c + 40, z: c, yaw: 0 });
  const n = b.fire(a, 1, [e.x, SEA_Y + 1, e.z], 'bala');
  ok(n === a.cls.guns, `bordada de boreste: ${n} canhões`);
  ok(b.fire(a, 1, [e.x, SEA_Y, e.z]) === 0, 'sem recarregar, não atira de novo');
  const b0 = e.breaches;
  const kinds = new Set();
  for (let i = 0; i < 180; i++) {
    b.step(1 / 60);
    for (const ev of b.events) kinds.add(ev.t);
  }
  ok(kinds.has('hit') && e.damage > 0, `as balas acertam o navio a 80 m (${e.damage} voxels arrancados)`);
  void b0;
  // colisão entre navios
  const r = b.addShip('chalupa', { team: 1, x: a.x - 18, z: a.z, yaw: -Math.PI / 2 });
  r.speed = 8;
  for (let i = 0; i < 120; i++) b.step(1 / 60);
  ok(Math.hypot(r.x - a.x, r.z - a.z) > 4, 'navios não atravessam um ao outro');
  ok(b.events.some(ev => ev.t === 'ram') || r.breaches > 16, 'abalroar estraga os dois cascos');
}
{
  // abordagem num navio rendido
  const b = createBattle({ sea, rng: makeRng(2) });
  const c = b.center;
  const a = b.addShip('fragata', { team: 0, x: c, z: c, yaw: 0, player: 0 });
  const d = b.addShip('chalupa', { team: 1, x: c + 9, z: c, yaw: 0 });
  d.crew = 2;
  b.step(1 / 60);
  ok(d.struck, 'quase sem tripulação, arria a bandeira');
  ok(b.board(a) === 'ok', 'abordagem começa colado e parado');
  for (let i = 0; i < 300; i++) b.step(1 / 60);
  ok(d.team === 0 && d.captured, 'navio rendido é tomado e passa para o seu lado');
}
{
  // o forte atira em quem chega perto
  const b = createBattle({ sea, rng: makeRng(3) });
  const f = b.forts[0];
  const s = b.addShip('fragata', { team: 0, x: f.x - 90, z: f.z + 30, yaw: 0 });
  for (let i = 0; i < 60 * 12; i++) b.step(1 / 60);
  ok(s.damage > 0, `o forte atira e acerta (${s.damage} voxels arrancados)`);
  // acertar a muralha cala o canhão de cima
  const gun = f.cannons[0];
  for (let k = 0; k < 6; k++) b.isle.explode(gun.vx + 0.5, gun.vy + 0.5, gun.vz + 0.5, 2.2, 9, {});
  b.step(1 / 60);
  ok(!gun.alive && b.fortGunsLeft() === 7, 'derrubar a muralha embaixo cala o canhão');
}
{
  // batalha de IA contra IA: alguém sai perdendo
  const b = createBattle({ sea, rng: makeRng(4), windDir: 1.2 });
  const c = b.center;
  b.addShip('fragata', { team: 0, x: c - 120, z: c, yaw: -Math.PI / 2, ai: {} });
  b.addShip('bergantim', { team: 0, x: c - 120, z: c + 40, yaw: -Math.PI / 2, ai: {} });
  b.addShip('fragata', { team: 1, x: c + 120, z: c, yaw: Math.PI / 2, ai: {} });
  b.addShip('chalupa', { team: 1, x: c + 120, z: c - 40, yaw: Math.PI / 2, ai: {} });
  const seen = new Set();
  let t = 0;
  for (; t < 300; t++) {
    for (let i = 0; i < 60; i++) {
      b.step(1 / 60);
      for (const e of b.events) seen.add(e.t);
      b.events.length = 0;
    }
    const alive = [0, 1].map(team => b.ships.filter(s => s.team === team && s.alive && !s.sinking && !s.struck).length);
    if (!alive[0] || !alive[1]) break;
  }
  ok(seen.has('broadside') && seen.has('hit'), 'os capitães manobram e disparam bordadas');
  ok(seen.has('sinking') || seen.has('struck'), `em ${t} s, navios vão a pique ou se rendem (${[...seen].filter(x => x !== 'shard').join(', ')})`);
}

console.log('Missões e save');
ok(MISSIONS.length === 6 && MISSIONS.every(m => m.n && m.d && m.g && m.reward > 0 && m.enemies.length), '6 missões com nome, briefing, objetivo, inimigos e recompensa');
ok(MISSIONS.some(m => m.goal === 'escort') && MISSIONS.some(m => m.goal === 'fort') && MISSIONS.some(m => m.goal === 'capture') && MISSIONS.some(m => m.goal === 'boss'), 'objetivos variados: escolta, forte, captura e capitânia');
ok(SEAS.length === 4 && SHOTS.length === 4 && UPGRADES.length === 5, '4 mares, 4 munições e 5 melhorias');
{
  const p = sanitize({ name: 'y'.repeat(30), campaign: { done: ['m1', 'xx'], gold: -5, owned: ['fragata', 'nada'], ship: 'galeao', upgrades: { casco: 9 } } });
  ok(p.name.length === 16 && p.campaign.done.join() === 'm1' && p.campaign.gold === 0, 'save mexido: missões e ouro válidos');
  ok(p.campaign.owned.includes('chalupa') && p.campaign.owned.includes('fragata') && p.campaign.ship === 'chalupa' && p.campaign.upgrades.casco === 2, 'a chalupa é sempre sua; navio que não é seu não comanda; melhoria no limite');
}
void M;
void SOLID;

console.log(failed ? `\n${failed} verificação(ões) falharam.` : '\nTudo certo.');
process.exit(failed ? 1 : 0);
