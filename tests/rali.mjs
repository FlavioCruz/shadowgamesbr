// Testes do Rali de Terra: as etapas (traçado, altura sem degraus, pisos, portões), o carro (acelera,
// para, vira, pisos diferentes, salto), a corrida (grid, portões em ordem, chegada, posições, fantasma)
// e o save.
// Rodar: node tests/rali.mjs
import { generateStage, SURF, GRIP } from '../src/games/rali-de-terra/world/track.js';
import { createCar, stepCar, CARS, carById, yawOf, collideCars } from '../src/games/rali-de-terra/core/car.js';
import { createRace } from '../src/games/rali-de-terra/core/race.js';
import { STAGES, CAR_INFO, POINTS } from '../src/games/rali-de-terra/config/stages.js';
import { sanitize } from '../src/games/rali-de-terra/state.js';
import { SONGS, CHORDS, freq, parseLine } from '../src/games/rali-de-terra/music.js';

let failed = 0;
const ok = (cond, msg) => {
  if (!cond) failed++;
  console.log(`${cond ? '  ✓' : '  ✘'} ${msg}`);
};

console.log('Etapas');
ok(STAGES.length === 6 && STAGES.some(s => s.loop) && STAGES.some(s => !s.loop), '6 etapas: circuitos e especiais');
ok(CAR_INFO.length === CARS.length && CARS.every(c => c.mass > 0 && c.power > 0), `${CARS.length} carros`);
ok(POINTS[0] === 10 && POINTS.length === 8, 'pontos 10, 8, 6… para os oito primeiros');
for (const st of STAGES) {
  const t0 = performance.now();
  const tr = generateStage({ ...st, size: 900 });
  const ms = Math.round(performance.now() - t0);
  // a altura da estrada não pode ter degraus (o carro quicaria)
  let jump = 0;
  for (let i = 0; i < tr.N - 1; i++) {
    const [x, z] = tr.path[i],
      [x2, z2] = tr.path[i + 1];
    for (let k = 0; k < 4; k++) {
      const a = tr.height(x + (x2 - x) * (k / 4), z + (z2 - z) * (k / 4)),
        b = tr.height(x + (x2 - x) * ((k + 1) / 4), z + (z2 - z) * ((k + 1) / 4));
      jump = Math.max(jump, Math.abs(a - b));
    }
  }
  const kinds = new Set(tr.kind);
  ok(tr.length > 1000 && tr.gates.length >= 6 && jump < 0.5 && ms < 3000, `${st.n}: ${Math.round(tr.length)} m, ${tr.gates.length} portões, ${tr.props.length} árvores e pedras, maior degrau ${jump.toFixed(2)} m (${ms} ms)`);
  if (st.id === 'vale') ok(kinds.has(SURF.lama) && kinds.has(SURF.agua), 'Vale do Barro tem lama e riacho');
}

console.log('Carro');
const flat = { size: 4000, nearest: () => ({ i: 0, j: 0, j2: 0, u: 0, d: 0, dist: 0 }), height: () => 0, surface: () => SURF.terra, nearProps: () => [], path: [[0, 0]], dir: [[0, -1]] };
const drive = (car, tr, s, inp) => {
  Object.assign(car.input, inp);
  for (let i = 0; i < s * 120; i++) stepCar(car, tr, 1 / 120);
};
{
  const car = createCar(carById('hatch'));
  drive(car, flat, 6, { throttle: 1 });
  ok(car.speed > 20 && car.speed < 40, `acelera: ${Math.round(car.speed * 3.6)} km/h em 6 s`);
  ok(!car.upsideDown && car.grounded === 4, 'em pé, as quatro rodas no chão');
  const y0 = yawOf(car);
  drive(car, flat, 1.5, { throttle: 0.5, steer: 1 });
  ok(yawOf(car) < y0 - 0.3, 'volante para a direita vira para a direita');
  Object.assign(car.input, { throttle: 0, steer: 0, brake: 1 });
  let low = Infinity,
    tStop = 0;
  for (let i = 0; i < 120 * 5; i++) {
    stepCar(car, flat, 1 / 120);
    if (car.speed < low) {
      low = car.speed;
      tStop = i / 120;
    }
  }
  ok(low < 1 && tStop < 4, `freia até parar em ${tStop.toFixed(1)} s`);
  ok(car.fwdSpeed < -1, 'parado e segurando o freio: dá ré');
}
{
  const mud = { ...flat, surface: () => SURF.lama };
  const a = createCar(carById('hatch')),
    b = createCar(carById('hatch'));
  drive(a, flat, 5, { throttle: 1 });
  drive(b, mud, 5, { throttle: 1 });
  ok(b.speed < a.speed * 0.85, `a lama segura o carro (${Math.round(b.speed * 3.6)} contra ${Math.round(a.speed * 3.6)} km/h)`);
  const p = createCar(carById('picape')),
    h = createCar(carById('hatch'));
  drive(p, mud, 5, { throttle: 1 });
  drive(h, mud, 5, { throttle: 1 });
  ok(p.speed > h.speed, 'a picape anda melhor na lama que o hatch');
}
{
  // rampa: o carro sai do chão
  const ramp = { ...flat, height: (x, z) => (z < -40 && z > -55 ? (-40 - z) * 0.18 : 0) };
  const car = createCar(carById('buggy'));
  let air = 0;
  Object.assign(car.input, { throttle: 1 });
  for (let i = 0; i < 120 * 6; i++) {
    stepCar(car, ramp, 1 / 120);
    if (!car.grounded) air += 1 / 120;
  }
  ok(air > 0.25, `voa no salto (${air.toFixed(2)} s no ar)`);
  ok(!car.upsideDown, 'aterrissa em pé');
}
{
  // batida de frente: os carros não se atravessam, o mais pesado empurra, o momento se conserva
  const a = createCar(carById('picape'), { z: 0, yaw: 0 }),
    b = createCar(carById('hatch'), { z: -30, yaw: Math.PI });
  a.vel = [0, 0, -15];
  b.vel = [0, 0, 15];
  let hit = 0,
    minGap = Infinity;
  const p0 = a.spec.mass * a.vel[2] + b.spec.mass * b.vel[2];
  for (let i = 0; i < 120 * 2; i++) {
    for (const c of [a, b]) {
      c.pos[0] += c.vel[0] / 120;
      c.pos[2] += c.vel[2] / 120;
    }
    hit = Math.max(hit, collideCars(a, b));
    minGap = Math.min(minGap, a.pos[2] - b.pos[2]);
  }
  const p1 = a.spec.mass * a.vel[2] + b.spec.mass * b.vel[2];
  const half = (c, k) => (c.spec.wheelbase + 1.3) / 2;
  ok(hit > 0.5 && minGap > half(a) + half(b) - 0.3, `batida de frente: não se atravessam (força ${hit.toFixed(2)})`);
  ok(Math.abs(p1 - p0) < Math.abs(p0) * 0.01 + 50 && b.vel[2] < 0, 'o momento se conserva e a picape empurra o hatch para trás');
  // de lado, na traseira: o carro de baixo gira
  const c = createCar(carById('seda'), { x: 0, z: 0, yaw: 0 }),
    d = createCar(carById('hatch'), { x: -8, z: 1.6, yaw: -Math.PI / 2 });
  d.vel = [14, 0, 0];
  for (let i = 0; i < 120; i++) {
    d.pos[0] += d.vel[0] / 120;
    c.pos[0] += c.vel[0] / 120;
    c.pos[2] += c.vel[2] / 120;
    collideCars(c, d);
  }
  ok(Math.abs(c.w[1]) > 0.3 && c.vel[0] > 1, `batida na traseira: o carro gira (${c.w[1].toFixed(2)} rad/s) e é empurrado`);
  const r = createCar(carById('hatch'), { z: 0 }),
    s2 = createCar(carById('hatch'), { z: -4.5 });
  r.remote = true;
  s2.vel = [0, 0, 5];
  for (let i = 0; i < 60; i++) {
    s2.pos[2] += s2.vel[2] / 120;
    collideCars(r, s2);
  }
  ok(r.pos[2] === 0 && r.vel[2] === 0 && s2.vel[2] <= 0.5, 'carro de outro navegador não é empurrado aqui (só o nosso volta)');
}
{
  // lama: o pneu cava o sulco e o sulco fica (a altura da estrada desce ali)
  const st = STAGES.find(s => s.id === 'vale');
  const tr = generateStage({ ...st, size: 900 });
  const m = tr.muds[0];
  const i = (m.i0 + Math.floor(m.len / 2)) % tr.N;
  const [x, z] = tr.path[i];
  const h0 = tr.height(x, z, i);
  const car = createCar(carById('picape'), { x, z, y: h0, yaw: Math.atan2(-tr.dir[i][0], -tr.dir[i][1]) });
  car.hint = i;
  for (let k = 0; k < 120 * 1.5; k++) stepCar(car, tr, 1 / 120);
  Object.assign(car.input, { throttle: 0.6 });
  for (let k = 0; k < 120 * 2; k++) stepCar(car, tr, 1 / 120);
  let deepest = 0;
  for (let r0 = 0; r0 < m.rows; r0++) for (let c0 = 0; c0 < m.cols; c0++) deepest = Math.max(deepest, m.depth[r0 * m.cols + c0]);
  ok(m.ver > 0 && deepest > 0.1, `a lama guarda o sulco dos pneus (${Math.round(deepest * 100)} cm)`);
}

console.log('Corrida');
{
  const tr = generateStage({ ...STAGES[0], size: 900 });
  const race = createRace(tr, { laps: 1 });
  for (const id of ['hatch', 'seda', 'picape', 'buggy']) race.addCar(id, { ai: true, name: id, skill: 0.9 });
  race.step(1);
  ok(race.time < 0 && race.cars.every(c => c.speed < 1.5), 'no grid antes da largada');
  let t = 0;
  while (t < 260 && race.cars.some(c => !c.done)) {
    race.step(1 / 30);
    t += 1 / 30;
  }
  ok(race.cars.every(c => c.done), `os pilotos da IA completam a volta (${race.cars.map(c => c.finishTime?.toFixed(0)).join(', ')} s)`);
  const order = race.order();
  ok(order[0].finishTime <= order[order.length - 1].finishTime, 'a ordem de chegada segue o tempo');
  ok(race.events.some(e => e.t === 'go') && race.events.filter(e => e.t === 'gate').length >= tr.gates.length * 4, 'largada e portões contados');
}
{
  // cortar caminho não vale: pular para perto do último portão não conta
  const tr = generateStage({ ...STAGES[0], size: 900 });
  const race = createRace(tr, { laps: 1 });
  const me = race.addCar('hatch', { local: true, name: 'eu' });
  race.step(3.2);
  const gi = tr.gates[tr.gates.length - 2];
  const [x, z] = tr.path[gi];
  me.pos = [x, tr.height(x, z) + 0.8, z];
  me.hint = gi;
  race.step(0.5);
  ok(me.gate === 0, 'atalho: o portão longe não conta antes dos anteriores');
  ok(race.record.length > 0, 'grava o percurso para o fantasma');
  const ghost = createRace(tr, { ghost: [0, 0, 0, 0, 10, 0, 10, 0, 20, 0, 20, 0] });
  const g = ghost.ghostAt(0.15);
  ok(g && Math.abs(g[0] - 15) < 0.01, 'o fantasma interpola entre as amostras');
}

console.log('Música');
{
  ok(Math.abs(freq('A4') - 440) < 1e-9 && Math.abs(freq('C#5') - 554.365) < 0.01 && Math.abs(freq('Bb2') - 116.541) < 0.01, 'notas: A4 = 440 Hz, C#5, Bb2');
  const pl = parseLine('A2 - . C3 . . - -');
  ok(JSON.stringify(pl) === JSON.stringify([[0, 'A2', 2], [3, 'C3', 1]]), 'linha de notas: pausa (.) e nota segurada (-)');
  const lines = [...Object.values(SONGS.menu.bass), ...SONGS.menu.lead, ...SONGS.race.riff, ...SONGS.race.melodyB];
  for (const ch of new Set(SONGS.race.chords)) for (const sec of ['A', 'brk']) lines.push(SONGS.race.bassLine(ch, sec));
  const notes = lines.flat().map(n => n[1]);
  ok(notes.length > 100 && notes.every(n => freq(n) > 20 && freq(n) < 2000), `todas as notas das duas músicas existem (${notes.length})`);
  ok(lines.every(l => l.every(([st, , d]) => st + d <= 16)), 'cada linha cabe num compasso (16 semicolcheias)');
  const songs = [SONGS.menu, SONGS.race];
  ok(songs.every(s => s.chords.length === s.bars && s.chords.every(c => CHORDS[c])), 'a sequência de acordes cobre a música toda');
  ok(SONGS.menu.bpm < SONGS.race.bpm, `menu calmo (${SONGS.menu.bpm} BPM), corrida acelerada (${SONGS.race.bpm} BPM)`);
}

console.log('Save');
{
  const p = sanitize({ name: 'z'.repeat(30), car: 'tanque', quick: { stage: 'lua', rivals: 99 }, best: { vale: { time: 80, ghost: [1, 2] }, lua: { time: 1, ghost: [] } }, champ: { stage: 9, points: {} } });
  ok(p.name.length === 16 && p.car === 'hatch' && p.quick.stage === 'vale' && p.quick.rivals === 7, 'save mexido: valores válidos');
  ok(p.best.vale && !p.best.lua && p.champ === null, 'recordes de etapas que existem; campeonato inválido some');
}
void GRIP;

console.log(failed ? `\n${failed} verificação(ões) falharam.` : '\nTudo certo.');
process.exit(failed ? 1 : 0);
