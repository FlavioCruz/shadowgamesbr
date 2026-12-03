/**
 * Regras da história: monta o mapa da missão com os trechos, põe os inimigos, caixas, alvos e o chefe
 * nos marcadores, guarda o ponto de controle (o começo de cada trecho), toca as falas do rádio e
 * acompanha o objetivo (chegar, segurar E no painel, aguentar as ondas protegendo a nave, destruir os
 * alvos, vencer o chefe). Morrer volta ao último ponto de controle.
 */
import { CHUNKS } from '../config/maps.js';
import { STORY_DIFFICULTY } from '../config/story.js';
import { ENEMIES } from '../config/enemies.js';
import { buildMap, markers, TILE, cellAt, SOLID, PLATFORM } from './tiles.js';
import { spawnAt } from './actor.js';
import { t } from '../i18n.js';

const INDOOR = { minas: true, base: true, nave: true };
export const RESPAWN_STORY = 2.5;

/** O mapa da missão: os trechos lado a lado (teto nos lugares fechados; ácido nos buracos, se pedir). */
export function buildMissionMap(mission) {
  const rows = Array.from({ length: 20 }, () => ''),
    starts = [];
  for (const id of mission.chunks) {
    starts.push(rows[0].length);
    CHUNKS[id].forEach((r, y) => (rows[y] += r));
  }
  const grid = rows.map(r => [...r]),
    w = grid[0].length,
    indoor = !!INDOOR[mission.theme];
  if (indoor) for (let y = 0; y < 2; y++) for (let x = 0; x < w; x++) grid[y][x] = '#';
  if (mission.acid)
    for (let x = 0; x < w; x++)
      if (grid[19][x] === ' ') {
        grid[19][x] = '#';
        if (grid[18][x] === ' ') grid[18][x] = '~';
      }
  const map = buildMap({ id: mission.id, n: mission.n, theme: mission.theme, rows: grid.map(r => r.join('')), closedTop: indoor });
  map.chunkStarts = starts.map(c => c * TILE);
  map.chunkIds = mission.chunks;
  return map;
}

export function createMission(world, mission, { difficulty = 'normal', onEnd = null } = {}) {
  const diff = STORY_DIFFICULTY[difficulty] || STORY_DIFFICULTY.normal,
    map = world.map;
  world.enemyDmg = diff.dmg;
  world.enemyHp = diff.hp;
  const ms = {
    mission,
    state: 'play',
    checkpoint: 0,
    kills: 0,
    deaths: 0,
    xp: 0,
    time: 0,
    radioDone: new Set(),
    boss: null,
    bossChunk: -1,
    exit: markers(map, 'X')[0] || null,
    console: null,
    progress: 0,
    survive: null,
    waves: markers(map, 'w'),
    waveT: 4,
    waveEnemies: [],
    protect: null,
    props: [],
    endT: 0
  };
  const obj = mission.objective;
  const chunkOf = x => {
    let k = 0;
    map.chunkStarts.forEach((s, i) => x >= s && (k = i));
    return k;
  };

  /* povoa os marcadores */
  const counters = { e: 0, f: 0, t: 0 };
  for (const m of map.markers) {
    if (m.ch === 'e' || m.ch === 'f' || m.ch === 't') {
      const list = mission.enemies[m.ch] || [];
      if (!list.length) continue;
      const type = list[counters[m.ch]++ % list.length];
      world.spawnEnemy(type, m.x, m.ch === 'f' ? m.y - 20 : m.y, { dormant: true });
    } else if (m.ch === 'h' || m.ch === 'a') world.addPickup(m.ch, m.x, m.y);
    else if (m.ch === 'o') {
      if (obj.type === 'destroy') ms.props.push(world.spawnEnemy(obj.prop, m.x, m.y));
      else if (obj.type === 'survive') {
        ms.protect = world.spawnEnemy(obj.protect, m.x, m.y);
        ms.surviveChunk = chunkOf(m.x);
      } else if (obj.type === 'interact') ms.console = { x: m.x, y: m.y };
    } else if (m.ch === 'b' && obj.type === 'boss') {
      ms.bossChunk = chunkOf(m.x);
      const start = map.chunkStarts[ms.bossChunk],
        anchor = { x: start + 24 * TILE, y: 7 * TILE };
      ms.boss = world.spawnEnemy(obj.boss, ENEMIES[obj.boss].kind === 'core' ? anchor.x : m.x, ENEMIES[obj.boss].kind === 'core' ? anchor.y : m.y, { dormant: true, anchor });
      // o chefe não sai da arena dele
      ms.boss.bounds = [start + 2 * TILE + ms.boss.w / 2, start + 46 * TILE - ms.boss.w / 2];
      if (ms.boss.kind === 'soldier') Object.assign(ms.boss.ai, { leash: 18 * TILE, home: { x: anchor.x, y: 16 * TILE } });
    }
  }
  ms.start = markers(map, 'P')[0] || { x: 3 * TILE, y: 16 * TILE };

  ms.spawnPlayer = a => {
    const x = ms.checkpoint === 0 ? ms.start.x : map.chunkStarts[ms.checkpoint] + 2.5 * TILE;
    spawnAt(a, x, 16 * TILE, 2);
    world.events.push({ type: 'spawn', actor: a.id });
  };

  function complete() {
    if (ms.state !== 'play') return;
    ms.state = 'won';
    world.events.push({ type: 'missionWon' });
    world.sound('victory');
    onEnd?.(ms);
  }

  ms.update = (w, dt) => {
    if (ms.state !== 'play') return;
    ms.time += dt;
    const p = world.player();
    if (!p) return;
    if (!p.alive) {
      if (p.deadT >= RESPAWN_STORY) ms.spawnPlayer(p);
      return;
    }
    /* ponto de controle e rádio */
    const k = chunkOf(p.x);
    if (k > ms.checkpoint && p.onGround && p.x > map.chunkStarts[k] + 2 * TILE) {
      ms.checkpoint = k;
      world.events.push({ type: 'checkpoint' });
    }
    for (let i = 0; i <= k; i++)
      if (!ms.radioDone.has(i) && mission.radio[i] && p.x > map.chunkStarts[i] + (i ? 2 * TILE : 0)) {
        ms.radioDone.add(i);
        const [speaker, text] = mission.radio[i];
        world.events.push({ type: 'radio', speaker, text });
      }
    /* chefe acorda quando o jogador entra no trecho dele */
    if (ms.boss && ms.boss.ai && !ms.boss.ai.active && k >= ms.bossChunk && p.x > map.chunkStarts[ms.bossChunk] + 3 * TILE) {
      ms.boss.ai.active = true;
      ms.boss.ai.dormant = false;
      world.events.push({ type: 'boss', name: ms.boss.name });
      world.sound('alarm');
    }
    /* objetivo */
    if (obj.type === 'reach' && ms.exit && Math.abs(p.x - ms.exit.x) < 44 && Math.abs(p.y - ms.exit.y) < 70) complete();
    else if (obj.type === 'interact' && ms.console) {
      const near = Math.abs(p.x - ms.console.x) < 60 && Math.abs(p.y - ms.console.y) < 70;
      ms.near = near;
      if (near && p.input.interact) {
        if (!ms.interacted) {
          ms.interacted = true;
          for (const dx of [-500, 500]) world.spawnEnemy('zangao', ms.console.x + dx, ms.console.y - 260, { dormant: false });
        }
        ms.progress += dt;
        if (ms.progress >= obj.seconds) complete();
      } else ms.progress = Math.max(0, ms.progress - dt * 0.5);
    } else if (obj.type === 'destroy') {
      if (ms.props.length && ms.props.every(a => !a.alive)) complete();
    } else if (obj.type === 'boss') {
      if (ms.boss && !ms.boss.alive) {
        ms.endT += dt;
        if (ms.endT > 2.2) complete();
      }
    } else if (obj.type === 'survive') updateSurvive(dt, p, k);
  };

  function updateSurvive(dt, p, k) {
    if (!ms.survive && k >= ms.surviveChunk && p.x > map.chunkStarts[ms.surviveChunk] + 3 * TILE) {
      ms.survive = { left: obj.seconds, elapsed: 0 };
      world.events.push({ type: 'objective' });
    }
    if (!ms.survive) return;
    if (ms.protect && !ms.protect.alive) {
      // a nave caiu: tenta de novo a defesa
      world.events.push({ type: 'failed', text: t('A nave foi destruída! De novo.') });
      for (const e of ms.waveEnemies) if (e.alive) (e.alive = false), world.fx.death(e);
      ms.waveEnemies = [];
      ms.protect.alive = true;
      ms.protect.hp = ms.protect.maxHp;
      ms.survive = null;
      ms.waveT = 4;
      ms.checkpoint = ms.surviveChunk;
      ms.spawnPlayer(p);
      return;
    }
    ms.survive.left -= dt;
    ms.survive.elapsed += dt;
    ms.waveT -= dt;
    ms.waveEnemies = ms.waveEnemies.filter(e => e.alive);
    if (ms.waveT <= 0 && ms.waves.length) {
      ms.waveT = 7;
      const n = Math.min(6, 2 + Math.floor(ms.survive.elapsed / 25));
      for (let i = 0; i < n && ms.waveEnemies.length < 10; i++) {
        const type = obj.waves[Math.floor(world.rng() * obj.waves.length)],
          flying = ENEMIES[type].kind === 'drone',
          spots = ms.waves.filter(s => (s.y < 8 * TILE) === flying),
          s = (spots.length ? spots : ms.waves)[Math.floor(world.rng() * (spots.length || ms.waves.length))];
        const e = world.spawnEnemy(type, s.x + (world.rng() - 0.5) * 40, s.y, { dormant: false });
        if (e) ms.waveEnemies.push(e);
      }
    }
    if (ms.survive.left <= 0) {
      for (const e of ms.waveEnemies) if (e.alive) (e.alive = false), world.fx.death(e);
      complete();
    }
  }

  ms.onKill = (w, victim, byId) => {
    const p = world.player();
    if (victim === p) {
      ms.deaths++;
      return;
    }
    if (victim.kind === 'soldier' && !victim.enemy) return;
    const by = byId && world.byId.get(byId),
      mine = byId === world.localId || by?.owner === world.localId;
    if (mine && victim.team !== 0) {
      ms.kills++;
      ms.xp += victim.xp || 0;
    }
    // às vezes o inimigo deixa cair vida ou munição
    if (victim.enemy && victim.kind !== 'prop' && !victim.boss) {
      const r = world.rng();
      const y = groundBelow(map, victim.x, victim.y);
      if (y !== null && r < 0.16) world.addPickup('hs', victim.x, y);
      else if (y !== null && r < 0.3) world.addPickup('as', victim.x, y);
    }
  };
  ms.objectiveText = () => objectiveText(ms);
  return ms;
}

/** O texto do objetivo para o painel. */
function objectiveText(ms) {
  const obj = ms.mission.objective;
  if (obj.type === 'reach') return t('Chegue à saída');
  if (obj.type === 'interact') return ms.progress > 0 ? t('Religando o painel: {n}%', { n: Math.round((ms.progress / obj.seconds) * 100) }) : t('Religue o painel da torre (segure E)');
  if (obj.type === 'destroy') return t('Destrua os alvos: faltam {n}', { n: ms.props.filter(a => a.alive).length });
  if (obj.type === 'boss') return ms.boss?.ai?.active ? t('Derrote: {name}', { name: ms.boss.name }) : t('Encontre o chefe');
  if (obj.type === 'survive') return ms.survive ? t('Proteja a nave: {n} s', { n: Math.ceil(ms.survive.left) }) : t('Vá até a pista de pouso');
  return '';
}

/** O chão embaixo de um ponto (para o que cai de um inimigo voando); null se for o vazio. */
function groundBelow(map, x, y) {
  const cx = Math.floor(x / TILE);
  for (let cy = Math.max(0, Math.floor((y - 1) / TILE)); cy < map.h; cy++) {
    const k = cellAt(map, cx, cy);
    if (k === SOLID || k === PLATFORM) return cy * TILE;
  }
  return null;
}
