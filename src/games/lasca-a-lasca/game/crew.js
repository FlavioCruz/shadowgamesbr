/**
 * Os ajudantes de verdade, andando pela floresta: cada um escolhe uma árvore adulta (de preferência a que
 * já começou, ou uma já aberta), anda até ela, corta até encher a carga, leva até o funil, descarrega e
 * volta. Contornam a fábrica. Sem desenho: o jogo lê as posições (render/crewView.js) e os eventos
 * ('chop' a cada golpe, 'felled' quando a árvore cai, 'deposit' no funil).
 */
import { HELPERS, CREW, FACTORY_SPOT } from '../config.js';
import * as E from '../economy.js';
import { growthOf } from '../world/forest.js';

const REACH = 0.7; // m entre a casca e quem corta
const ARRIVE = 0.25; // m: chegou
const BLOW_EVERY = { stab: 0.45, swing: 0.8, saw: 0.5, buzz: 0.3, rip: 0.5 }; // s entre golpes (o desenho bate junto)
const KEEP_TREE_BONUS = 25; // m: voltar para a árvore que já estava cortando vale a pena
const WOUNDED_BONUS = 10; // m: árvore já aberta (por outro ajudante ou pelo jogador)
const RETRY = 2; // s esperando no funil quando não acha árvore
/* a fábrica (com folga): quem cruzaria por ela contorna por uma das quinas */
const BLOCK = { x0: -8.6, x1: 8.6, z0: -6.4, z1: 6.4 };
const CORNERS = [
  { x: -9.6, z: -7.4 },
  { x: 9.6, z: -7.4 },
  { x: 9.6, z: 7.4 },
  { x: -9.6, z: 7.4 }
];

/** O segmento a→b passa por dentro do retângulo da fábrica? (recorte de Liang–Barsky) */
export function crossesFactory(a, b) {
  let t0 = 0,
    t1 = 1;
  const dx = b.x - a.x,
    dz = b.z - a.z;
  for (const [p, q] of [
    [-dx, a.x - BLOCK.x0],
    [dx, BLOCK.x1 - a.x],
    [-dz, a.z - BLOCK.z0],
    [dz, BLOCK.z1 - a.z]
  ]) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return false;
      continue;
    }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) return false;
  }
  return t1 - t0 > 1e-6;
}
/** Para onde andar agora rumo a `to`: direto, ou pela quina da fábrica que dá o caminho mais curto. */
export function waypoint(from, to) {
  if (!crossesFactory(from, to)) return to;
  let best = to,
    bestLength = Infinity;
  for (const corner of CORNERS) {
    // a quina onde já se está não conta (senão quem chega nela fica parado ali)
    if (Math.hypot(corner.x - from.x, corner.z - from.z) < 0.05 || crossesFactory(from, corner)) continue;
    const length = Math.hypot(corner.x - from.x, corner.z - from.z) + Math.hypot(to.x - corner.x, to.z - corner.z);
    if (length < bestLength) [best, bestLength] = [corner, length];
  }
  return best;
}

export function createCrew({ state, forest }) {
  const members = [],
    claimed = new Set(); // árvores com ajudante a caminho ou cortando

  /** Acerta quantos ajudantes de cada tipo estão na floresta (os novos saem do funil). */
  function sync() {
    for (const def of HELPERS) {
      const want = E.helpersOf(state, def.id),
        have = members.filter(m => m.def === def);
      for (let k = have.length; k < want; k++) members.push(spawn(def, members.length));
      for (const extra of have.slice(want)) {
        release(extra);
        members.splice(members.indexOf(extra), 1);
      }
    }
  }
  function spawn(def, index) {
    const angle = index * 2.4,
      spot = hopperSpot(index);
    return {
      def,
      index,
      x: spot.x + Math.cos(angle) * 1.5,
      z: spot.z + 1.5 + Math.abs(Math.sin(angle)) * 2,
      yaw: Math.PI,
      task: 'seek',
      tree: null,
      lastTree: null,
      load: 0,
      capacity: E.helperBag(state, def),
      timer: Math.random() * RETRY, // não saem todos ao mesmo tempo
      blow: 0,
      moving: false,
      cutting: false
    };
  }
  /** Lugar de cada um na frente do funil (não descarregam todos no mesmo ponto). */
  function hopperSpot(index) {
    const side = ((index % 5) - 2) * 0.9;
    return { x: CREW.hopper.x + side, z: CREW.hopper.z + 0.4 * (index % 2) };
  }
  function release(member) {
    if (member.tree) claimed.delete(member.tree.id);
    member.tree = null;
  }

  /** A árvore adulta mais em conta perto do ajudante (distância, menos o bônus de quem já foi aberta). */
  function chooseTree(member, now) {
    for (const radius of CREW.search) {
      let best = null,
        bestScore = Infinity;
      for (const tree of forest.near(member.x, member.z, radius)) {
        if (claimed.has(tree.id) || growthOf(tree, now) < 1 || Math.hypot(tree.x - FACTORY_SPOT.x, tree.z - FACTORY_SPOT.z) > CREW.maxFromFactory) continue;
        const score = Math.hypot(tree.x - member.x, tree.z - member.z) - (tree === member.lastTree ? KEEP_TREE_BONUS : 0) - (tree.wood < tree.maxWood ? WOUNDED_BONUS : 0);
        if (score < bestScore) [best, bestScore] = [tree, score];
      }
      if (best) return best;
    }
    return null;
  }
  /** Onde ficar para cortar: na casca, do lado de quem chega. */
  function cuttingSpot(member, tree) {
    const dx = member.x - tree.x,
      dz = member.z - tree.z,
      d = Math.hypot(dx, dz) || 1,
      r = tree.r + REACH;
    return { x: tree.x + (dx / d) * r, z: tree.z + (dz / d) * r };
  }

  /** Anda rumo a `to` (contornando a fábrica); devolve true quando chegou. */
  function walkTo(member, to, dt) {
    const step = waypoint(member, to),
      dx = step.x - member.x,
      dz = step.z - member.z,
      d = Math.hypot(dx, dz),
      move = E.helperSpeed(state, member.def) * dt;
    member.moving = true;
    if (d > 1e-6) member.yaw = Math.atan2(-dx, -dz);
    if (d <= move) {
      member.x = step.x;
      member.z = step.z;
      return step === to;
    }
    member.x += (dx / d) * move;
    member.z += (dz / d) * move;
    return step === to && d - move < ARRIVE;
  }

  /** Um passo de um ajudante; os eventos vão para `events`. */
  function stepMember(m, dt, now, events) {
    m.moving = m.cutting = false;
    m.capacity = E.helperBag(state, m.def);
    if (m.task === 'seek') {
      if ((m.timer -= dt) > 0) return;
      const tree = chooseTree(m, now);
      if (!tree) {
        m.timer = RETRY;
        return;
      }
      m.tree = tree;
      claimed.add(tree.id);
      m.spot = cuttingSpot(m, tree);
      m.task = 'toTree';
    }
    if (m.task === 'toTree') {
      if (growthOf(m.tree, now) < 1) return giveUp(m);
      if (walkTo(m, m.spot, dt)) {
        m.task = 'cut';
        m.blow = 0;
      }
      return;
    }
    if (m.task === 'cut') {
      const tree = m.tree;
      if (growthOf(tree, now) < 1) return giveUp(m); // alguém derrubou antes
      m.yaw = Math.atan2(-(tree.x - m.x), -(tree.z - m.z));
      m.cutting = true;
      const taken = forest.take(tree, Math.min(E.helperRate(state, m.def) * dt, m.capacity - m.load), now);
      m.load += taken;
      if ((m.blow += dt) >= BLOW_EVERY[m.def.kind]) {
        m.blow = 0;
        events.push({ type: 'chop', member: m, tree });
      }
      if (tree.felledAt) {
        events.push({ type: 'felled', member: m, tree });
        release(m);
        m.lastTree = null;
        m.task = m.load >= m.capacity * 0.6 ? 'toHopper' : 'seek';
        m.timer = 0;
      } else if (m.load >= m.capacity - 1e-9) {
        m.lastTree = tree;
        release(m);
        m.task = 'toHopper';
      }
      return;
    }
    if (m.task === 'toHopper') {
      if (walkTo(m, hopperSpot(m.index), dt)) {
        m.task = 'unload';
        m.timer = CREW.unload;
        m.yaw = Math.PI; // de frente para o funil
      }
      return;
    }
    if (m.task === 'unload' && (m.timer -= dt) <= 0) {
      state.stock += m.load;
      state.meta.stats.helperKg += m.load;
      events.push({ type: 'deposit', member: m, kg: m.load });
      m.load = 0;
      m.task = 'seek';
      m.timer = 0;
    }
  }
  function giveUp(m) {
    release(m);
    m.task = m.load > m.capacity * 0.5 ? 'toHopper' : 'seek';
    m.timer = 0;
  }

  return {
    members,
    sync,
    /** Um passo de todos; devolve os eventos do passo. */
    update(dt, now) {
      const events = [];
      for (const m of members) stepMember(m, dt, now, events);
      return events;
    },
    /** A árvore está com algum ajudante? (o jogador pode cortar junto, sem problema) */
    isClaimed: tree => claimed.has(tree.id)
  };
}
