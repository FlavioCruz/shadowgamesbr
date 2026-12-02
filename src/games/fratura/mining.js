/**
 * A mineração, sem tela: o equipamento (o que as receitas feitas dão), a carga do laser na rocha (subindo
 * com a potência, balançando com a instabilidade), a faixa certa, a fratura, a sobrecarga que estoura a
 * rocha, a divisão do minério em fragmentos e o refino no posto.
 */
import { LASER, RECIPES, BASE_GEAR, ROCKS, ORES } from './config.js';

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
  else drill.fracture = Math.max(0, drill.fracture - LASER.fractureDecay * dt);
  if (drill.zone === 'over') drill.over += dt;
  else drill.over = Math.max(0, drill.over - dt * 0.5);
  if (drill.shown >= LASER.burst || drill.over > LASER.grace * gear.grace) return 'burst';
  if (drill.fracture >= 1) return 'fractured';
  return null;
}

/* ---------- fragmentos e refino ---------- */
/**
 * Divide o minério da rocha em fragmentos (1 a 3 por minério, conforme a massa). keep: fração que sobra
 * (1 quebrando certo; 1 − LASER.lost quando estoura). rng: sorteio (0 a 1).
 */
export function splitContent(content, rng, keep = 1) {
  const fragments = [];
  for (const { ore, kg, purity } of content) {
    const mass = kg * keep,
      pieces = Math.max(1, Math.min(3, Math.round(mass / 1.6)));
    let left = mass;
    for (let i = 0; i < pieces; i++) {
      const share = i === pieces - 1 ? left : mass * (0.6 + 0.8 * rng()) / pieces;
      left -= share;
      fragments.push({ ore, kg: share, purity: clamp(purity + (rng() - 0.5) * 0.08, 0.05, 0.99) });
    }
  }
  return fragments.filter(f => f.kg > 0.05);
}

/** kg de minério puro que um fragmento rende no refino. */
export const refined = fragment => fragment.kg * fragment.purity;
export const bagWeight = bag => bag.reduce((sum, f) => sum + f.kg, 0);

/** Descarrega a mochila no posto: refina tudo e guarda no depósito. Devolve { ore: kg refinados }. */
export function depositBag(state) {
  const got = {};
  for (const fragment of state.bag) got[fragment.ore] = (got[fragment.ore] || 0) + refined(fragment);
  for (const [ore, kg] of Object.entries(got)) state.storage[ore] = (state.storage[ore] || 0) + kg;
  state.stats.refined += Object.values(got).reduce((a, b) => a + b, 0);
  state.bag = [];
  return got;
}

/* ---------- bancada ---------- */
export const recipeById = id => RECIPES.find(r => r.id === id);
export const hasMaterials = (state, recipe) => Object.entries(recipe.cost).every(([ore, kg]) => (state.storage[ore] || 0) >= kg - 1e-9);
export const canCraft = (state, recipe) => !state.crafted.includes(recipe.id) && hasMaterials(state, recipe);
/** Faz a receita (gasta o minério refinado); devolve se fez. */
export function craft(state, id) {
  const recipe = recipeById(id);
  if (!recipe || !canCraft(state, recipe)) return false;
  for (const [ore, kg] of Object.entries(recipe.cost)) state.storage[ore] = Math.max(0, state.storage[ore] - kg);
  state.crafted.push(id);
  state.stats.crafted++;
  return true;
}
/** Os minérios em ordem (do mais comum ao mais raro). */
export const ORE_ORDER = Object.keys(ORES);
