/**
 * As contas do Bota-Abaixo, sem desenho (os testes rodam no Node): em que etapa você está, quanto as
 * equipes demolem e rendem por segundo, preços, compras, o tempo passando (inclusive com o jogo fechado,
 * atravessando etapas) e a Nova Terra (recomeçar com bônus depois de pôr o planeta abaixo).
 */
import { STAGES, STAGE_START, TOTAL_BUILDINGS, STAGE_BONUS, CREWS, GROWTH, CREW_TIERS, TOOLS, UPGRADES, HANDS, OFFLINE_CAP, PRESTIGE } from '../config/economy.js';

export const freshGame = () => ({
  money: 0,
  earned: 0, // dinheiro ganho nesta Terra
  done: 0, // prédios postos abaixo nesta Terra (as equipes e você)
  crews: {}, // id → quantas
  tiers: {}, // id da equipe → quantas melhorias dela
  upgrades: [], // ids das melhorias gerais
  tools: ['marreta'],
  tool: 'marreta',
  block: 0, // quarteirões limpos nesta Terra
  planets: 0, // Terras inteiras postas abaixo (Nova Terra)
  won: false,
  stats: { buildings: 0, blocks: 0, voxels: 0, hands: 0, time: 0 }
});

/** Índice da etapa atual (a primeira que ainda não acabou). */
export function stageIndex(g) {
  for (let i = 0; i < STAGES.length; i++) if (g.done < STAGE_START[i + 1] - 1e-6) return i;
  return STAGES.length - 1;
}
export const stageOf = g => STAGES[stageIndex(g)];
/** Quanto da etapa atual já foi: { done, count, f }. */
export function stageProgress(g) {
  const i = stageIndex(g);
  const done = Math.min(STAGES[i].count, Math.max(0, g.done - STAGE_START[i]));
  return { i, done, count: STAGES[i].count, f: done / STAGES[i].count };
}
export const planetFraction = g => Math.min(1, g.done / TOTAL_BUILDINGS);

/* ---------------- multiplicadores ---------------- */
const upMult = (g, kind) => UPGRADES.reduce((m, u) => (u.kind === kind && g.upgrades.includes(u.id) ? m * u.mult : m), 1);
export const prestigeMult = g => 1 + PRESTIGE * g.planets;
/** O que cada prédio da etapa paga. */
export const buildingValue = (g, i = stageIndex(g)) => STAGES[i].value * upMult(g, 'money') * prestigeMult(g);
/** Multiplicador da obra (ferramenta escolhida e melhorias da obra). */
export const handsMult = g => (TOOLS.find(t => t.id === g.tool)?.mult || 1) * upMult(g, 'hands');

/* ---------------- equipes ---------------- */
export const crewById = id => CREWS.find(c => c.id === id);
export const owned = (g, id) => g.crews[id] || 0;
export const crewCost = (g, crew, n = 1) => {
  // soma de n compras seguidas
  const k = owned(g, crew.id);
  return (crew.cost * Math.pow(GROWTH, k) * (Math.pow(GROWTH, n) - 1)) / (GROWTH - 1);
};
/** Quantas dá para comprar com o dinheiro que tem. */
export function crewAffordable(g, crew) {
  const c0 = crew.cost * Math.pow(GROWTH, owned(g, crew.id));
  return Math.max(0, Math.floor(Math.log((g.money * (GROWTH - 1)) / c0 + 1) / Math.log(GROWTH) + 1e-9));
}
export const tierOf = (g, id) => g.tiers[id] || 0;
/** Prédios por segundo de UMA unidade da equipe (com as melhorias dela). */
export const crewUnitRate = (g, crew, i = stageIndex(g)) => crew.rate * Math.pow(2, tierOf(g, crew.id)) * crewMult(g, i);
/** O que vale para todas as equipes: melhorias, etapas vencidas e a Nova Terra. */
export const crewMult = (g, i = stageIndex(g)) => upMult(g, 'crews') * Math.pow(STAGE_BONUS, i) * prestigeMult(g);
/** Prédios por segundo de todas as equipes (zero na Antártida: lá é só no braço). */
export function crewRate(g, i = stageIndex(g)) {
  if (STAGES[i].manual) return 0;
  let r = 0;
  for (const c of CREWS) r += owned(g, c.id) * crewUnitRate(g, c, i);
  return r;
}
/** Dinheiro por segundo das equipes. */
export const income = (g, i = stageIndex(g)) => crewRate(g, i) * buildingValue(g, i);

/** A próxima melhoria da equipe (ou null): { at, cost }. */
export function nextTier(g, crew) {
  const t = CREW_TIERS[tierOf(g, crew.id)];
  return t ? { at: t.at, cost: crew.cost * t.mult } : null;
}
/** Uma equipe aparece na loja quando a anterior já tem alguém (ou quando dá quase para pagar). */
export const crewVisible = (g, idx) => idx === 0 || owned(g, CREWS[idx - 1].id) > 0 || owned(g, CREWS[idx].id) > 0 || g.earned >= CREWS[idx].cost * 0.5;

/* ---------------- compras ---------------- */
export function buyCrew(g, id, n = 1) {
  const crew = crewById(id);
  if (!crew || n < 1) return false;
  const cost = crewCost(g, crew, n);
  if (g.money < cost) return false;
  g.money -= cost;
  g.crews[id] = owned(g, id) + n;
  return true;
}
export function buyTier(g, id) {
  const crew = crewById(id);
  const t = crew && nextTier(g, crew);
  if (!t || owned(g, id) < t.at || g.money < t.cost) return false;
  g.money -= t.cost;
  g.tiers[id] = tierOf(g, id) + 1;
  return true;
}
export function buyUpgrade(g, id) {
  const u = UPGRADES.find(x => x.id === id);
  if (!u || g.upgrades.includes(id) || g.money < u.cost) return false;
  g.money -= u.cost;
  g.upgrades.push(id);
  return true;
}
export function buyTool(g, id) {
  const t = TOOLS.find(x => x.id === id);
  if (!t || g.tools.includes(id) || g.money < t.cost) return false;
  g.money -= t.cost;
  g.tools.push(id);
  g.tool = id;
  return true;
}

/* ---------------- o tempo passando ---------------- */
export function earn(g, v) {
  g.money += v;
  g.earned += v;
}
/**
 * As equipes trabalham `dt` segundos. Atravessa etapas (cada uma paga o seu valor e deixa as equipes mais
 * rápidas) e para no começo da Antártida. Devolve { buildings, money, stages: [índices das etapas novas] }.
 */
export function advance(g, dt) {
  const out = { buildings: 0, money: 0, stages: [] };
  let guard = 0;
  while (dt > 1e-9 && guard++ < 40) {
    const i = stageIndex(g);
    const r = crewRate(g, i);
    if (r <= 0) break;
    const left = STAGE_START[i + 1] - g.done;
    const need = left / r;
    const step = Math.min(dt, need);
    const b = step >= need ? left : r * step;
    const v = b * buildingValue(g, i);
    g.done = step >= need ? STAGE_START[i + 1] : g.done + b;
    earn(g, v);
    g.stats.buildings += b;
    out.buildings += b;
    out.money += v;
    dt -= step;
    if (step >= need) out.stages.push(i + 1);
  }
  return out;
}
/** Com o jogo fechado: as equipes trabalharam (até OFFLINE_CAP). */
export const offline = (g, seconds) => advance(g, Math.min(OFFLINE_CAP, Math.max(0, seconds)));

/**
 * A obra: um prédio do quarteirão foi abaixo. Conta 1 prédio (sem passar da etapa) e paga.
 * Devolve { money, stage } (stage = índice da etapa nova se mudou).
 */
export function handsBuilding(g) {
  const i = stageIndex(g);
  const money = buildingValue(g, i) * HANDS.perBuilding * handsMult(g);
  earn(g, money);
  g.done = Math.min(STAGE_START[i + 1], g.done + 1);
  g.stats.buildings += 1;
  g.stats.hands += 1;
  const j = stageIndex(g);
  if (STAGES[i].manual && g.done >= TOTAL_BUILDINGS - 1e-6) g.won = true;
  return { money, stage: j !== i ? j : null };
}
/** O dinheiro que pinga a cada bloco que sai de um prédio do quarteirão (`share` = fração do prédio). */
export function handsVoxels(g, share) {
  const money = buildingValue(g) * HANDS.perVoxels * handsMult(g) * share;
  earn(g, money);
  return money;
}
/** Quarteirão limpo. */
export function handsBlock(g) {
  const i = stageIndex(g);
  const money = buildingValue(g, i) * HANDS.blockBonus * handsMult(g) + income(g, i) * HANDS.blockSeconds;
  earn(g, money);
  g.block++;
  g.stats.blocks++;
  return money;
}

/* ---------------- Nova Terra ---------------- */
export function newEarth(g) {
  const keep = { planets: g.planets + 1, stats: g.stats };
  Object.assign(g, freshGame(), keep);
  g.won = false;
  return g;
}

/** Save mexido ou antigo: só valores válidos. */
export function sanitizeGame(s) {
  const g = freshGame();
  if (!s || typeof s !== 'object') return g;
  const num = (v, max = Infinity) => (Number.isFinite(+v) && +v >= 0 ? Math.min(+v, max) : 0);
  g.money = num(s.money);
  g.earned = num(s.earned);
  g.done = num(s.done, TOTAL_BUILDINGS);
  for (const c of CREWS) {
    const n = Math.floor(num(s.crews?.[c.id], 1e5));
    if (n) g.crews[c.id] = n;
    const t = Math.floor(num(s.tiers?.[c.id], CREW_TIERS.length));
    if (t) g.tiers[c.id] = t;
  }
  g.upgrades = UPGRADES.map(u => u.id).filter(id => Array.isArray(s.upgrades) && s.upgrades.includes(id));
  g.tools = TOOLS.map(t => t.id).filter(id => id === 'marreta' || (Array.isArray(s.tools) && s.tools.includes(id)));
  g.tool = g.tools.includes(s.tool) ? s.tool : 'marreta';
  g.block = Math.floor(num(s.block, 1e9));
  g.planets = Math.floor(num(s.planets, 1000));
  g.won = !!s.won && g.done >= TOTAL_BUILDINGS - 1e-6;
  for (const k of Object.keys(g.stats)) g.stats[k] = num(s.stats?.[k]);
  return g;
}
