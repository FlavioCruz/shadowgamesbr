/**
 * O que vale entre as compras: conquistas (cada uma +2% de renda para sempre), as metas com prêmio, as
 * árvores douradas e o reflorestamento (recomeça a floresta em troca de Sementes douradas). Sem tela:
 * o jogo chama e mostra o que voltou.
 */
import { ACHIEVEMENTS, GOALS, ENDLESS_GOALS, PALITOS_PER_KG } from '../config.js';
import * as E from '../economy.js';
import { freshState } from '../state.js';

/** O que o jogador tem agora, para as conquistas e metas do tipo "tenha…". */
const HAVE = {
  tool: state => state.tool,
  bag: state => state.bag,
  lines: state => state.lines + 1,
  chainsaw: state => +(state.tool >= 6),
  vehicle: state => Object.keys(state.vehicles).length,
  auto: state => +state.auto,
  luxury: state => +(state.palito >= 6),
  helper: state => E.helperCount(state),
  helperType: state => +(E.helpersOf(state, 'lenhador') > 0),
  crew: state => E.helperCount(state)
};
const haveValue = (state, def) => HAVE[def.have](state);

/* ---------- conquistas ---------- */
export function achieved(state, def) {
  if (def.stat) return state.meta.stats[def.stat] >= def.at;
  return haveValue(state, def) >= (def.at ?? 1);
}
/** Libera as conquistas que acabaram de ser cumpridas; devolve as novas. */
export function checkAchievements(state) {
  const unlocked = [];
  for (const def of ACHIEVEMENTS)
    if (!state.meta.achievements.includes(def.id) && achieved(state, def)) {
      state.meta.achievements.push(def.id);
      unlocked.push(def);
    }
  return unlocked;
}

/* ---------- metas ---------- */
const goalDef = i => (i < GOALS.length ? GOALS[i] : ENDLESS_GOALS[(i - GOALS.length) % ENDLESS_GOALS.length]);
/** Quantas vezes a meta sem fim já foi feita antes desta (para crescer). */
const round = i => Math.max(0, Math.floor((i - GOALS.length) / ENDLESS_GOALS.length));

/** O alvo de uma meta que começa agora. */
function goalTarget(state, def, i) {
  if (def.factorySeconds) return Math.max(1e4, Math.round(E.factoryRate(state) * PALITOS_PER_KG * def.factorySeconds));
  return (def.at ?? 1) + (def.grow || 0) * round(i);
}
const metric = (state, def) => (def.stat ? state.meta.stats[def.stat] : haveValue(state, def));

/** Começa a meta i: o contador parte do que já foi feito (metas "tenha…" contam do zero). */
export function startGoal(state, i) {
  const def = goalDef(i);
  state.meta.goal = { i, base: def.stat ? metric(state, def) : 0, target: goalTarget(state, def, i) };
}

/**
 * A meta atual: { def, progress, target, done }. Num save sem alvo (target 0) a meta começa agora. Metas
 * "tenha…" valem o que se tem; as de contador, o que se fez desde que a meta começou.
 */
export function currentGoal(state) {
  if (!state.meta.goal.target) startGoal(state, state.meta.goal.i);
  const { i, base, target } = state.meta.goal,
    def = goalDef(i),
    progress = Math.max(0, metric(state, def) - base);
  return { def, i, progress: Math.min(progress, target), target, done: progress >= target * (1 - 1e-9) }; // (somas de kg quebrados)
}

/** O prêmio da meta: o dinheiro fixo ou `seconds` da renda do momento (income, R$/s), o que for maior. */
export const goalPrize = (state, def, income) => Math.max(def.prize * E.incomeMultiplier(state), (def.seconds || 0) * Math.max(0, income));

/** Se a meta atual foi cumprida: paga o prêmio, começa a próxima e devolve { def, prize }; senão null. */
export function checkGoal(state, income) {
  const goal = currentGoal(state);
  if (!goal.done) return null;
  const prize = goalPrize(state, goal.def, income);
  E.earn(state, prize);
  startGoal(state, goal.i + 1);
  return { def: goal.def, target: goal.target, prize };
}

/* ---------- árvores e estatísticas ---------- */
/** Uma árvore caiu (a pé, de veículo ou por um ajudante): conta e, se dourada, paga o prêmio (devolvido). */
export function treeFelled(state, tree) {
  state.meta.stats.trees++;
  if (!tree.golden) return 0;
  state.meta.stats.golden++;
  const prize = E.goldenPrize(state);
  E.earn(state, prize);
  return prize;
}

/* ---------- reflorestamento ---------- */
/**
 * Recomeça a floresta, as compras e o dinheiro; ganha as Sementes douradas da rodada. Ficam as sementes,
 * as conquistas, as estatísticas e a meta. Devolve as sementes ganhas (0 = ainda não dá).
 */
export function reforest(state) {
  const seeds = E.seedsFor(state.earned);
  if (seeds < 1) return 0;
  const meta = state.meta;
  meta.seeds += seeds;
  meta.stats.reforests++;
  Object.assign(state, freshState(), { meta, started: true, reforested: seeds });
  return seeds;
}
