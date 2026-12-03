/**
 * Os soldados: jogador, bots e os inimigos que andam como gente (Lâminas, piratas, a Capitã Rasga).
 * Criar, equipar com um kit, nascer, e o passo de cada um: mira, habilidade, movimento, perigos do mapa,
 * armas, efeitos (fogo, pulso, escudo, camuflagem, adrenalina, impulso) e a vida que volta sozinha.
 */
import { CLASSES, ABILITIES, ABILITY_TIERS } from '../config/classes.js';
import { EQUIPMENT_COUNT } from '../config/weapons.js';
import { unlockedAt } from '../config/progression.js';
import { stepMovement, bodyState, MOVE } from './movement.js';
import { hazardAt } from './physics.js';
import { weaponState, refill, updateWeapons, hurt, kill, shoulder } from './combat.js';

export const blankInput = () => ({
  left: false,
  right: false,
  jump: false,
  jumpPressed: false,
  down: false,
  fire: false,
  firePressed: false,
  throwPressed: false,
  abilityPressed: false,
  reloadPressed: false,
  swapPressed: false,
  slot: null,
  interact: false,
  aimX: 0,
  aimY: 0
});
export const blankStatus = () => ({ burn: 0, burnDps: 0, burnBy: null, burnAcc: 0, emp: 0, invis: 0, shield: 0, adren: 0, dash: 0 });
export const blankStats = () => ({ kills: 0, deaths: 0, assists: 0, score: 0, heads: 0, dmg: 0 });

/** Um soldado da Brigada (jogador ou bot), com a classe e o kit. */
export function createSoldier({ id, name, cls, kit, paint = 0, team = 0, level = 1, local = false, remote = false, bot = false }) {
  const a = {
    ...bodyState(0, 0),
    id,
    name,
    kind: 'soldier',
    look: 'soldier',
    team,
    local,
    remote,
    bot,
    hittable: true,
    alive: false,
    deadT: 0,
    spawnT: 0,
    aim: 0,
    face: 1,
    status: blankStatus(),
    lastHurt: -99,
    attackers: new Map(),
    hazardCd: 0,
    envAcc: 0,
    stats: blankStats(),
    input: blankInput(),
    anim: { run: 0, fire: 0, hurt: 0 },
    slot: 0,
    throwCd: 0
  };
  equip(a, cls, kit, level, paint);
  return a;
}

/** Troca classe e kit (vale a partir do próximo nascimento, ou na hora se estiver morto). */
export function equip(a, cls, kit, level = a.level || 1, paint = a.paint || 0) {
  const c = CLASSES[cls];
  Object.assign(a, {
    cls,
    kit: { ...kit },
    level,
    paint,
    maxHp: c.hp,
    speed: c.speed * (kit.k === 'pes' ? 1.1 : 1),
    jump: c.jump,
    move: c.move,
    heavy: !!c.heavy,
    perk: kit.k || null,
    w: c.heavy ? 26 : MOVE.width,
    standH: c.heavy ? 50 : MOVE.standH,
    h: c.heavy ? 50 : MOVE.standH,
    weapons: [weaponState(kit.p, kit.k), weaponState(kit.s, kit.k)],
    slot: 0,
    equip: { id: kit.e, count: EQUIPMENT_COUNT + (kit.k === 'bolsos' ? 1 : 0), max: EQUIPMENT_COUNT + (kit.k === 'bolsos' ? 1 : 0) },
    ability: { id: c.ability, tier: unlockedAt(cls, level).ability, cd: 0 }
  });
  a.hp = Math.min(a.hp ?? c.hp, c.hp);
}

/** Nasce (ou renasce) em x, y: vida cheia, armas cheias, 1,5 s de proteção. */
export function spawnAt(a, x, y, protect = 1.5) {
  Object.assign(a, { x, y, vx: 0, vy: 0, alive: true, hp: a.maxHp, spawnT: protect, onGround: false, crouch: false, h: a.standH, fuel: MOVE.jetFuel, deadT: 0, slot: 0, lastHurt: -99 });
  a.status = blankStatus();
  a.attackers.clear();
  for (const ws of a.weapons) refill(ws);
  if (a.equip) a.equip.count = a.equip.max;
  if (a.ability) a.ability.cd = 0;
}

/** Recarrega munição e equipamentos (caixa de munição). */
export function resupply(a) {
  for (const ws of a.weapons) ws.reserve = ws.maxReserve;
  if (a.equip) a.equip.count = a.equip.max;
}

/** Usa a habilidade da classe (Q). */
export function useAbility(world, a) {
  const ab = a.ability;
  if (!ab || ab.cd > 0 || a.status.emp > 0) return false;
  const def = ABILITIES[ab.id],
    tier = ABILITY_TIERS[ab.tier] || ABILITY_TIERS[0],
    dur = def.dur * tier.dur;
  ab.cd = def.cd * tier.cd;
  ab.max = ab.cd;
  if (ab.id === 'adrenalina') a.status.adren = dur;
  else if (ab.id === 'impulso') {
    a.status.dash = dur;
    a.dashVx = Math.cos(a.aim) * def.power;
    a.dashVy = Math.sin(a.aim) * def.power * 0.7;
  } else if (ab.id === 'escudo') a.status.shield = dur;
  else if (ab.id === 'camuflagem') a.status.invis = dur;
  else if (ab.id === 'torreta') world.deployTurret?.(a, dur * 1, def.hp * (1 + 0.15 * ab.tier));
  world.sound('ability', a);
  world.events.push({ type: 'ability', id: ab.id, actor: a.id });
  return true;
}

/** Os efeitos que passam com o tempo (fogo queima aos poucos; o dono do soldado decide o dano). */
export function tickStatus(world, a, dt) {
  const s = a.status;
  for (const k of ['emp', 'invis', 'shield', 'adren', 'dash']) if (s[k] > 0) s[k] = Math.max(0, s[k] - dt);
  if (s.burn > 0) {
    s.burn -= dt;
    s.burnAcc += s.burnDps * dt;
    if (s.burnAcc >= 4 || s.burn <= 0) {
      if (world.owns(a)) hurt(world, a, s.burnAcc, s.burnBy, 'fogo', {});
      s.burnAcc = 0;
    }
    if (world.rng() < dt * 14) world.fx.flame(a.x + (world.rng() - 0.5) * a.w, a.y - world.rng() * a.h);
  }
}

/** Um passo de um soldado vivo controlado aqui (a.input já preenchido pelo teclado ou pelo bot). */
export function stepSoldier(world, a, dt) {
  const inp = a.input;
  a.spawnT = Math.max(0, a.spawnT - dt);
  a.anim.fire = Math.max(0, a.anim.fire - dt);
  a.anim.hurt = Math.max(0, a.anim.hurt - dt);
  if (a.ability) a.ability.cd = Math.max(0, a.ability.cd - dt);
  tickStatus(world, a, dt);
  if (!a.alive) return;

  /* mira */
  const sh = shoulder(a);
  a.aim = Math.atan2(inp.aimY - sh.y, inp.aimX - sh.x);
  a.face = Math.cos(a.aim) >= 0 ? 1 : -1;
  if (inp.abilityPressed) useAbility(world, a);

  /* movimento */
  const ws = a.weapons[a.slot],
    slow = ws?.def.slow && inp.fire && ws.mag > 0 ? ws.def.slow : 1,
    speedMult = slow * (a.status.adren > 0 ? 1.2 : 1) * (a.status.emp > 0 ? 0.7 : 1);
  if (a.status.dash > 0) {
    a.vx = a.dashVx;
    a.vy = a.dashVy - 2000 * dt;
  }
  const wasGround = a.onGround;
  const res = stepMovement(world.map, a, inp, dt, { speed: a.speed, jump: a.jump, move: a.move, speedMult, jetOk: a.status.emp <= 0 });
  if (res.jumped) world.sound('jump', a);
  if (a.jetting && world.rng() < dt * 40) world.fx.jet(a.x - a.face * 8, a.y - a.h * 0.45);
  if (!wasGround && a.onGround && res.landed > 650) world.fx.dust(a.x, a.y, res.landed);

  /* perigos e queda */
  a.hazardCd -= dt;
  const hz = hazardAt(world.map, a);
  if (hz && world.owns(a)) {
    if (hz === 'acid') {
      a.envAcc += 55 * dt;
      if (a.envAcc >= 8) {
        hurt(world, a, a.envAcc, recentAttacker(world, a), 'acido', {});
        a.envAcc = 0;
      }
      if (world.rng() < dt * 10) world.fx.acid(a.x, a.y);
    } else if (a.hazardCd <= 0) {
      a.hazardCd = 0.6;
      a.vy = -460;
      a.onGround = false;
      hurt(world, a, 25, recentAttacker(world, a), 'espinhos', {});
    }
  }
  if (a.alive && a.y > world.map.ph + 260 && world.owns(a)) kill(world, a, recentAttacker(world, a), 'queda', {});
  if (!a.alive) return;

  updateWeapons(world, a, dt);

  /* a vida volta sozinha depois de um tempo sem levar dano */
  if (world.regen && a.hp < a.maxHp) {
    const delay = a.perk === 'folego' ? 2.5 : 5,
      rate = a.perk === 'folego' ? 24 : 12;
    if (world.time - a.lastHurt > delay) a.hp = Math.min(a.maxHp, a.hp + rate * dt);
  }
  a.anim.run = a.onGround && Math.abs(a.vx) > 20 ? a.anim.run + (a.vx * dt) / 16 : a.anim.run * 0.9;
}

/** Quem empurrou por último (para a queda e os perigos contarem para quem atirou). */
export function recentAttacker(world, a) {
  let best = null,
    t = world.time - 5;
  for (const [id, rec] of a.attackers) if (rec.t > t) (t = rec.t), (best = id);
  return best;
}
