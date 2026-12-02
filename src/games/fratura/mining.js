/**
 * A mineração, sem tela: o equipamento (o que as receitas feitas dão), a carga do laser na rocha (subindo
 * com a potência, balançando com a instabilidade), a faixa certa, a fratura, a sobrecarga (o minério vai se
 * perdendo e a rocha estoura), a divisão do minério em fragmentos, a refinaria (fila que refina aos poucos),
 * as peças e as ordens de serviço (os níveis).
 */
import { LASER, RECIPES, BASE_GEAR, ROCKS, ORES, PARTS, ORDERS, REFINERY } from './config.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- equipamento ---------- */
const LOWER_IS_BETTER = new Set(['stability']);
/** O equipamento com as receitas feitas: vale o melhor de cada atributo. */
export function gearOf(crafted) {
  const gear = { ...BASE_GEAR };
  for (const recipe of RECIPES)
    if (crafted.includes(recipe.id))
      for (const [key, value] of Object.entries(recipe.effect)) gear[key] = LOWER_IS_BETTER.has(key) ? Math.min(gear[key], value) : Math.max(gear[key], value);
  return gear;
}

/* ---------- carga do laser ---------- */
/** A carga em que a rocha para com essa potência (ganho × potência × (1 − resistência) / leak). */
export const settleCharge = (gear, kind, power) => (LASER.gain * gear.gain * power * (1 - ROCKS[kind].resistance)) / LASER.leak;
/** A faixa certa da rocha com esse equipamento. */
export function windowOf(gear, kind) {
  const [low, high] = ROCKS[kind].window;
  return [clamp(low - gear.window, 0.05, 0.9), clamp(high + gear.window, 0.1, LASER.burst - 0.02)];
}
/** Com a potência no máximo, a carga chega na faixa? (senão o laser é fraco demais para essa rocha) */
export const reachable = (gear, kind) => settleCharge(gear, kind, 1) >= windowOf(gear, kind)[0] + 0.02;
/** Potência que deixa a carga parada no meio da faixa (para a dica e os testes). */
export function idealPower(gear, kind) {
  const [low, high] = windowOf(gear, kind);
  return clamp((low + high) / 2 / settleCharge(gear, kind, 1), 0, 1);
}

/** Balanço de -1 a 1, suave, diferente em cada rocha (phase). */
export const wobbleAt = (time, phase) => 0.6 * Math.sin(time * 1.7 + phase) + 0.4 * Math.sin(time * 3.3 + phase * 2.1);

export const freshDrill = () => ({ charge: 0, shown: 0, fracture: 0, over: 0, zone: 'low', time: 0 });

/**
 * Um passo do laser numa rocha. firing: segurando o gatilho. Devolve 'fractured' (quebrou), 'burst'
 * (estourou com a sobrecarga) ou null. Em drill: charge (a carga de verdade), shown (com o balanço, a que
 * vale para a faixa), fracture (0 a 1), over (s em sobrecarga) e zone ('low', 'ok' ou 'over').
 * Na sobrecarga, o minério da rocha vai se perdendo (rock.kept diminui).
 */
export function stepDrill(drill, { rock, gear, power, firing, dt }) {
  const def = ROCKS[rock.kind];
  drill.time += dt;
  const push = firing ? LASER.gain * gear.gain * power * (1 - def.resistance) : 0;
  drill.charge = clamp(drill.charge + (push - LASER.leak * drill.charge) * dt, 0, 1);
  const wobble = firing ? def.instability * gear.stability * LASER.wobble * wobbleAt(drill.time, rock.phase) : 0;
  drill.shown = clamp(drill.charge * (1 + wobble), 0, 1);
  const [low, high] = windowOf(gear, rock.kind);
  drill.zone = drill.shown > high ? 'over' : drill.shown >= low ? 'ok' : 'low';
  if (firing && drill.zone === 'ok') drill.fracture += dt / (def.fracture * rock.size);
  else drill.fracture = Math.max(0, drill.fracture - (drill.zone === 'over' ? LASER.overDecay : LASER.fractureDecay) * dt);
  if (drill.zone === 'over') {
    drill.over += dt;
    rock.kept = (rock.kept ?? 1) * Math.max(0, 1 - LASER.overLoss * dt);
  } else drill.over = Math.max(0, drill.over - dt * 0.5);
  if (drill.shown >= LASER.burst || drill.over > LASER.grace * gear.grace) return 'burst';
  if (drill.fracture >= 1) return 'fractured';
  return null;
}

/** O minério que ainda está na rocha (menos o que se perdeu na sobrecarga). */
export const rockContent = rock => rock.content.map(c => ({ ...c, kg: c.kg * (rock.kept ?? 1) }));

/* ---------- fragmentos ---------- */
/** Divide o minério em fragmentos (1 a 3 por minério, conforme a massa). rng: sorteio (0 a 1). */
export function splitContent(content, rng) {
  const fragments = [];
  for (const { ore, kg, purity } of content) {
    const pieces = Math.max(1, Math.min(3, Math.round(kg / 1.6)));
    let left = kg;
    for (let i = 0; i < pieces; i++) {
      const share = i === pieces - 1 ? left : (kg * (0.6 + 0.8 * rng())) / pieces;
      left -= share;
      fragments.push({ ore, kg: share, purity: clamp(purity + (rng() - 0.5) * 0.08, 0.05, 0.99) });
    }
  }
  return fragments.filter(f => f.kg > 0.05);
}
export const bagWeight = bag => bag.reduce((sum, f) => sum + f.kg, 0);

/* ---------- refinaria ---------- */
/** kg de minério puro que um fragmento rende no refino. */
export const refined = fragment => fragment.kg * fragment.purity;
/** Descarrega a mochila na fila da refinaria. Devolve os kg de minério bruto descarregados. */
export function depositBag(state) {
  const kg = bagWeight(state.bag);
  state.refinery.push(...state.bag.map(f => ({ ...f })));
  state.bag = [];
  return kg;
}
export const refineRate = gear => REFINERY.rate * gear.refine;
/** A refinaria trabalha `seconds` s: refina a fila na ordem. Devolve { minério: kg refinados }. */
export function runRefinery(state, gear, seconds) {
  let budget = refineRate(gear) * seconds;
  const got = {};
  while (budget > 1e-9 && state.refinery.length) {
    const f = state.refinery[0],
      kg = Math.min(budget, f.kg);
    budget -= kg;
    f.kg -= kg;
    got[f.ore] = (got[f.ore] || 0) + kg * f.purity;
    if (f.kg <= 1e-9) state.refinery.shift();
  }
  for (const [ore, kg] of Object.entries(got)) {
    state.storage[ore] = (state.storage[ore] || 0) + kg;
    state.stats.refined += kg;
  }
  return got;
}
/** s que falta para a fila da refinaria acabar. */
export const refineryEta = (state, gear) => bagWeight(state.refinery) / refineRate(gear);

/* ---------- peças ---------- */
export const partById = id => PARTS.find(p => p.id === id);
const have = (state, key) => (ORES[key] ? state.storage[key] || 0 : state.parts[key] || 0);
export const hasInputs = (state, cost) => Object.entries(cost).every(([key, amount]) => have(state, key) >= amount - 1e-9);
/** Faz uma peça (gasta o minério refinado e as peças da receita); devolve se fez. */
export function makePart(state, id) {
  const part = partById(id);
  if (!part || !hasInputs(state, part.cost)) return false;
  for (const [key, amount] of Object.entries(part.cost))
    if (ORES[key]) state.storage[key] = Math.max(0, state.storage[key] - amount);
    else state.parts[key] -= amount;
  state.parts[id] = (state.parts[id] || 0) + 1;
  state.stats.parts++;
  return true;
}
/** As peças que aparecem na bancada neste nível (e as que a ordem atual pede, mesmo que mais adiante). */
export function partsShown(state) {
  const needed = new Set(),
    walk = id => {
      needed.add(id);
      for (const key of Object.keys(partById(id).cost)) if (!ORES[key]) walk(key);
    };
  for (const id of Object.keys(orderAt(state.level).items)) walk(id);
  return PARTS.filter(p => p.level <= state.level + 1 || needed.has(p.id));
}

/* ---------- ordens de serviço ---------- */
/** A ordem do nível (0 = o primeiro). Depois das da lista, pedidos livres cada vez maiores. */
export function orderAt(level) {
  if (level < ORDERS.length) return { ...ORDERS[level], free: false };
  const extra = level - ORDERS.length,
    pool = ['motor', 'casco', 'navegacao', 'reator', 'sensor', 'celula'],
    a = pool[extra % pool.length],
    b = pool[(extra * 2 + 3) % pool.length],
    items = { [a]: 1 + Math.floor(extra / 3) };
  items[b] = (items[b] || 0) + 1 + Math.floor(extra / 4);
  return { client: null, text: null, items, pay: 4000 + 700 * (extra + 1), free: true, number: extra + 1 };
}
export const canDeliver = state => Object.entries(orderAt(state.level).items).every(([id, n]) => (state.parts[id] || 0) >= n);
/** Entrega a ordem: gasta as peças, recebe os créditos e passa de nível. Devolve a ordem entregue (ou null). */
export function deliver(state) {
  if (!canDeliver(state)) return null;
  const order = orderAt(state.level);
  for (const [id, n] of Object.entries(order.items)) state.parts[id] -= n;
  state.credits += order.pay;
  state.level++;
  state.stats.orders++;
  return order;
}

/**
 * O minério refinado que ainda falta para fazer tudo o que a ordem pede (contando as peças prontas, o
 * depósito, a fila da refinaria e a mochila). Devolve { minério: kg }.
 */
export function missingOres(state) {
  const parts = { ...state.parts },
    need = {};
  function require(id, qty) {
    const ready = Math.min(Math.max(0, parts[id] || 0), qty);
    parts[id] = (parts[id] || 0) - ready;
    const left = qty - ready;
    if (left <= 0) return;
    for (const [key, amount] of Object.entries(partById(id).cost))
      if (ORES[key]) need[key] = (need[key] || 0) + amount * left;
      else require(key, amount * left);
  }
  for (const [id, n] of Object.entries(orderAt(state.level).items)) require(id, n);
  const coming = {};
  for (const f of [...state.refinery, ...state.bag]) coming[f.ore] = (coming[f.ore] || 0) + refined(f);
  const missing = {};
  for (const [ore, kg] of Object.entries(need)) {
    const left = kg - (state.storage[ore] || 0) - (coming[ore] || 0);
    if (left > 0.01) missing[ore] = left;
  }
  return missing;
}

/* ---------- equipamento na bancada ---------- */
export const recipeById = id => RECIPES.find(r => r.id === id);
export const hasMaterials = (state, recipe) => hasInputs(state, recipe.cost) && state.credits >= (recipe.credits || 0);
export const canCraft = (state, recipe) => !state.crafted.includes(recipe.id) && hasMaterials(state, recipe);
/** Faz o equipamento (gasta o minério refinado e os créditos); devolve se fez. */
export function craft(state, id) {
  const recipe = recipeById(id);
  if (!recipe || !canCraft(state, recipe)) return false;
  for (const [ore, kg] of Object.entries(recipe.cost)) state.storage[ore] = Math.max(0, state.storage[ore] - kg);
  state.credits -= recipe.credits || 0;
  state.crafted.push(id);
  state.stats.crafted++;
  return true;
}
/** Os minérios em ordem (do mais comum ao mais raro). */
export const ORE_ORDER = Object.keys(ORES);
