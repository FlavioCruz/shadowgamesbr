/**
 * Personagens: os bruxos (jogador e bots) e as criaturas (inimigos da história e invocações). Aqui ficam
 * a criação, os efeitos que duram (queimando, molhado, lento, tonto, com medo, invisível, barreira,
 * égide, renascer, sem conjurar, desarmado, em fúria; e os das trevas: sangrando, desespero, pacto,
 * dormindo e o filactério), o dano (armadura, resistências, escudo,
 * barreira, dificuldade) e a morte.
 */
import { CREATURES, WIZARD } from '../config/creatures.js';
import { DEFAULT_LOADOUT, SLOTS, spellById, schoolPower } from '../config/spells.js';
import { VOXEL } from '../../../shared/voxel/materials.js';
import { outfitStats, DEFAULT_OUTFIT } from '../config/outfit.js';

let nextId = 1;
export const newId = () => nextId++;
/** Multijogador: cada navegador usa a sua faixa de ids (100000 por jogador), para não repetir. */
export const setNextId = n => (nextId = n);

export const blankInput = () => ({ mx: 0, mz: 0, jump: false, sprint: false, cast: false, castStart: false, castEnd: false, slot: -1, yaw: 0, pitch: 0, aim: [0, 0, 0], origin: [0, 0, 0] });

export const blankStatus = () => ({ stone: 0, root: 0, reflect: 0, blind: 0, burn: 0, wet: 0, slow: 0, stun: 0, fear: 0, invis: 0, barrier: 0, ward: 0, revive: 0, silence: 0, disarm: 0, frenzy: 0, spawnShield: 0, knock: 0, bleed: 0, dread: 0, undying: 0, sleep: 0, phyl: 0 });

/** Bruxo (jogador, bot ou outro jogador). levels = nível de cada escola. */
/**
 * Vida e mana crescem com o bruxo (a soma dos níveis das cinco escolas, de 0 a 500): no começo 100 de
 * mana; no máximo 500, voltando três vezes mais rápido — as magias de Mestre custam caro.
 */
export function wizardPool(levels = {}) {
  const total = Object.values(levels).reduce((s, v) => s + (+v || 0), 0);
  return { hp: Math.round(WIZARD.hp + total * 0.2), mana: Math.round(WIZARD.mana + total * 0.8), regen: WIZARD.manaRegen * (1 + total / 250) };
}

export function createWizard(opts = {}) {
  const outfit = { ...DEFAULT_OUTFIT, ...(opts.outfit || {}) };
  const gear = outfitStats(outfit);
  const pool = wizardPool(opts.levels);
  // o corpo de Tenébrio (DARK_BODY): mais vida, mana e tudo o mais
  const body = opts.body || null;
  pool.hp = Math.round(pool.hp * (body?.hp ?? 1));
  pool.mana = Math.round(pool.mana * (body?.mana ?? 1));
  return {
    body,
    manaRegen: pool.regen * (body?.regen ?? 1),
    outfit,
    armor: gear.armor,
    speedMul: gear.speed * (body?.speed ?? 1),
    manaMul: gear.mana,
    id: opts.id ?? newId(),
    kind: 'wizard',
    name: opts.name || 'Bruxo',
    team: opts.team ?? 0,
    robe: opts.robe ?? 0,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    r: 0.32,
    h: 1.8,
    yaw: 0,
    pitch: 0,
    onGround: false,
    hp: pool.hp,
    maxHp: pool.hp,
    mana: pool.mana,
    maxMana: pool.mana,
    alive: true,
    deadFor: 0,
    spells: (opts.spells || DEFAULT_LOADOUT).slice(0, SLOTS),
    slot: 0,
    cds: {},
    levels: opts.levels || {},
    st: blankStatus(),
    input: blankInput(),
    channel: null,
    grab: null,
    hurtFrom: null,
    lastHit: 0,
    regenWait: 0,
    stats: { kills: 0, deaths: 0, dmg: 0, destroyed: 0, casts: 0 },
    local: !!opts.local,
    human: !opts.bot,
    bot: !!opts.bot,
    remote: !!opts.remote,
    owner: opts.owner ?? null,
    anim: { walk: 0, cast: 0, hurt: 0 }
  };
}

/** Criatura (inimigo ou invocação). */
export function createCreature(type, opts = {}) {
  const c = CREATURES[type];
  const scale = opts.hpScale ?? 1;
  return {
    id: opts.id ?? newId(),
    kind: type,
    def: c,
    name: opts.name || c.n,
    team: opts.team ?? 1,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    r: c.big ? 0.55 : c.small ? 0.35 : 0.32,
    h: c.big ? 2.8 : c.small ? 1 : 1.8,
    yaw: 0,
    pitch: 0,
    onGround: false,
    hp: c.hp * scale,
    maxHp: c.hp * scale,
    mana: c.mana || 0,
    maxMana: c.mana || 0,
    alive: true,
    deadFor: 0,
    spells: c.mage ? c.mage.slice() : [],
    slot: 0,
    cds: {},
    levels: opts.levels || { destruicao: 30, alteracao: 30, conjuracao: 30, restauracao: 30, ilusao: 30 },
    st: blankStatus(),
    input: blankInput(),
    channel: null,
    grab: null,
    hurtFrom: null,
    life: opts.life ?? null,
    owner: opts.owner ?? null,
    boss: !!c.boss,
    stats: { kills: 0, deaths: 0, dmg: 0, destroyed: 0, casts: 0 },
    anim: { walk: 0, cast: 0, hurt: 0, swing: 0 },
    attackT: 0,
    windup: 0
  };
}

/** Veste o bruxo (e aplica o que a roupa muda). */
export function dress(a, outfit) {
  a.outfit = { ...DEFAULT_OUTFIT, ...(outfit || {}) };
  const g = outfitStats(a.outfit);
  a.armor = g.armor;
  a.speedMul = g.speed * (a.body?.speed ?? 1);
  a.manaMul = g.mana;
}

/** Força de uma magia para este personagem (pelo nível da escola; o corpo de Tenébrio soma mais). */
export const powerOf = (a, spell) => schoolPower(a.levels?.[spell.school] ?? 0) * (a.body?.power ?? 1);

/** Altura dos olhos e ponta da varinha (metros). */
export const eyeY = a => a.y + a.h * 0.9;
export function wandTip(a, out = [0, 0, 0]) {
  const s = Math.sin(a.yaw),
    c = Math.cos(a.yaw);
  // mão direita, um pouco à frente
  out[0] = a.x - s * 0.55 + c * 0.32;
  out[1] = a.y + a.h * 0.72;
  out[2] = a.z - c * 0.55 - s * 0.32;
  return out;
}

/** Hostis entre si? (fúria deixa qualquer um hostil) */
export function hostile(a, b) {
  if (!a || !b || a === b) return false;
  if (a.st?.frenzy > 0 || b.st?.frenzy > 0) return a.id !== b.id;
  if (a.team === -1 || b.team === -1) return true; // todos contra todos
  return a.team !== b.team;
}

/**
 * Dano. info: { from, type: 'fire'|'frost'|'shock'|'cut'|'blunt'|'magic'|'fall'|'water', dir: [x,z],
 * spell }. Devolve o dano aplicado. `rules` traz a dificuldade e o modo.
 */
export function applyDamage(a, amount, info = {}, rules = {}) {
  if (!a.alive || amount <= 0) return 0;
  const st = a.st;
  if (st.spawnShield > 0 && info.type !== 'fall') return 0;
  if (st.barrier > 0 && info.type !== 'fall') return 0;
  let dmg = amount;
  const type = info.type || 'magic';
  const def = a.def;
  if (def?.armor && (type === 'cut' || type === 'blunt')) dmg *= 1 - def.armor;
  else if (def?.armor && type !== 'fall') dmg *= 1 - def.armor * 0.35;
  // armadura do bruxo (guarda-roupa): segura bem corte e golpe; magia, menos
  if (a.armor && (type === 'cut' || type === 'blunt')) dmg *= 1 - a.armor;
  else if (a.armor && type !== 'fall' && type !== 'fire-tick') dmg *= 1 - a.armor * 0.4;
  const res = def?.resist?.[type];
  if (res) dmg *= 1 - res;
  if (st.ward > 0 && (type === 'fire' || type === 'frost' || type === 'shock')) dmg *= 0.4;
  // pele de pedra: metade do corte e do golpe, um quarto a menos do resto
  if (st.stone > 0 && type !== 'fall') dmg *= type === 'cut' || type === 'blunt' ? 0.5 : 0.75;
  if (st.dread > 0 && type !== 'fall') dmg *= 1.3; // sol negro: o medo deixa fraco
  if (type === 'shock' && st.wet > 0) dmg *= 1.5;
  if (type === 'fire' && st.wet > 0) dmg *= 0.5;
  if (a.channel?.spell === 'escudo' && info.dir && type !== 'fall' && type !== 'fire-tick') {
    // escudo de frente segura (custa mana)
    const fx = -Math.sin(a.yaw),
      fz = -Math.cos(a.yaw);
    const facing = -(info.dir[0] * fx + info.dir[1] * fz);
    if (facing > 0.25 && a.mana > 0) {
      const blocked = dmg * spellById('escudo').block;
      a.mana = Math.max(0, a.mana - blocked * 0.6);
      dmg -= blocked;
      a.anim.block = 0.25;
    }
  }
  // dificuldade: inimigos e bots levam mais (ou menos) dano e batem menos (ou mais) em gente
  if (a.body) dmg *= a.body.taken; // o corpo de Tenébrio aguenta muito mais
  if (rules.dmgTaken && !a.human) dmg *= rules.dmgTaken;
  if (rules.dmgDone && info.from && !info.from.human && a.human) dmg *= rules.dmgDone;
  dmg = Math.max(0, dmg);
  if (st.undying > 0) dmg = Math.min(dmg, Math.max(0, a.hp - 1)); // pacto das cinzas: não desce de 1
  if (st.sleep > 0 && dmg > 0) st.sleep = st.stun = 0; // sono da morte: quem leva dano acorda
  a.hp -= dmg;
  a.lastHit = 0;
  a.regenWait = 4;
  a.anim.hurt = 0.25;
  if (info.from && info.from !== a) a.hurtFrom = { id: info.from.id, t: 0, spell: info.spell, type };
  return dmg;
}

/** Os efeitos ruins (os que o corpo de Tenébrio sacode mais depressa). */
const BAD = ['burn', 'bleed', 'slow', 'stun', 'sleep', 'fear', 'root', 'blind', 'silence', 'disarm', 'frenzy', 'dread'];

/** Atualiza os efeitos que duram. Devolve o dano de queimadura deste passo (para quem causou). */
export function tickStatus(a, dt) {
  const st = a.st;
  for (const k of Object.keys(st)) if (st[k] > 0) st[k] = Math.max(0, st[k] - dt);
  // o corpo de Tenébrio sacode os efeitos ruins mais depressa
  if (a.body?.shake > 1) for (const k of BAD) if (st[k] > 0) st[k] = Math.max(0, st[k] - dt * (a.body.shake - 1));
  if (st.wet > 0) st.burn = 0;
  let burn = 0;
  if (st.burn > 0) burn = 7 * dt;
  if (st.bleed > 0) burn += 6 * dt; // maldição dilacerante: sangra (conta como o fogo, para quem causou)
  if (a.wet > 0.4) {
    st.burn = 0;
    st.wet = Math.max(st.wet, 2);
  }
  if (a.kind === 'wizard') {
    a.mana = Math.min(a.maxMana, a.mana + (a.manaRegen ?? WIZARD.manaRegen) * (a.manaMul ?? 1) * dt * (a.channel ? 0.15 : 1));
    a.regenWait -= dt;
    if (a.regenWait <= 0 && a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + 3 * dt * (a.body?.heal ?? 1));
  } else if (a.maxMana) a.mana = Math.min(a.maxMana, a.mana + 14 * dt);
  for (const k of Object.keys(a.cds)) if (a.cds[k] > 0) a.cds[k] = Math.max(0, a.cds[k] - dt);
  for (const k of Object.keys(a.anim)) if (a.anim[k] > 0 && k !== 'walk') a.anim[k] = Math.max(0, a.anim[k] - dt);
  if (a.hurtFrom) a.hurtFrom.t += dt;
  if (a.life != null) a.life -= dt;
  // encanto: volta para o time de antes
  if (a.charm) {
    a.charm.t -= dt;
    if (a.charm.t <= 0) {
      a.team = a.charm.team;
      a.charm = null;
      if (a.brain) a.brain.target = null;
    }
  }
  return burn;
}

/** Centro do corpo (para mirar e para a física de golpes). */
export const centerY = a => a.y + a.h * 0.55;

/** Distância de um ponto ao "tronco" do personagem (segmento vertical). */
export function distToBody(a, px, py, pz) {
  const y0 = a.y + a.r,
    y1 = a.y + a.h - a.r;
  const cy = Math.max(y0, Math.min(y1, py));
  return Math.hypot(px - a.x, py - cy, pz - a.z);
}

/** Segmento (p → q) passa a até `rad` do personagem? Devolve t (0..1) do encontro ou -1. */
export function segmentHits(a, p, q, rad) {
  const dx = q[0] - p[0],
    dy = q[1] - p[1],
    dz = q[2] - p[2];
  const len2 = dx * dx + dy * dy + dz * dz || 1e-9;
  // aproxima: testa alguns pontos ao longo do segmento (o passo é curto)
  const n = Math.max(1, Math.ceil(Math.sqrt(len2) / 0.25));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (distToBody(a, p[0] + dx * t, p[1] + dy * t, p[2] + dz * t) <= a.r + rad) return t;
  }
  return -1;
}

export const metersToVoxel = m => Math.floor(m / VOXEL);
