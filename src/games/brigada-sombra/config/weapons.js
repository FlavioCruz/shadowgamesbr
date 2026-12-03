/**
 * Todas as armas, equipamentos e vantagens. Cada arma tem um tipo (kind) que diz como o tiro anda:
 *   bullet  projétil rápido e reto (fuzis, pistolas, escopetas com pellets > 1)
 *   plasma  bola de energia mais lenta (pode ter dano em área: splash)
 *   rocket  foguete que explode no que tocar
 *   grenade arremessada, quica e explode no tempo (fuse); stick = gruda
 *   mine    mina: arma depois de `arm` s e explode com um inimigo perto
 *   flame   chamas de curto alcance que atravessam os alvos e queimam (burn = [dano/s, s])
 *   rail    trilho: quase instantâneo, atravessa até `pierce` alvos
 *   nail    prego: cai um pouco com a gravidade
 *   bolt    virote da besta: gruda e explode logo depois
 *   arc     arco elétrico: acerta direto o primeiro alvo no alcance e pula para `chain` vizinhos
 *   flare   sinalizador: cai em arco e incendeia
 *
 * Números: dmg por projétil (ou por toque, no arco e nas chamas); rate = tiros (ou rajadas) por segundo;
 * range em px (1 bloco = 32 px); spread = desvio máximo em radianos; reserve = carregadores extras
 * (Infinity nas secundárias). head = multiplicador do tiro na cabeça.
 */
import { localize } from '../i18n.js';

const KIND = {
  bullet: { speed: 1900, range: 1100, spread: 0.03, color: '#ffe08a', size: 2, sound: 'rifle', len: 26 },
  plasma: { speed: 1200, range: 1000, spread: 0.03, color: '#7ff0ff', size: 5, sound: 'plasma', len: 26, head: 1.25 },
  rocket: { speed: 760, range: 1500, spread: 0.01, color: '#ffb35a', size: 5, sound: 'rocket', splash: 100, knock: 620, head: 1, len: 34 },
  grenade: { speed: 780, range: 9999, spread: 0.02, grav: 1500, bounce: 0.42, fuse: 1.6, splash: 110, knock: 560, color: '#c4d06a', size: 5, sound: 'throw', head: 1, len: 20 },
  mine: { speed: 520, range: 9999, grav: 1500, bounce: 0.15, fuse: 40, arm: 0.8, trigger: 64, splash: 100, knock: 500, color: '#ff5a5a', size: 6, sound: 'throw', head: 1, len: 20 },
  flame: { speed: 520, range: 300, spread: 0.12, color: '#ff8a2a', size: 7, sound: 'flame', burn: [6, 2.5], pierce: 99, head: 1, len: 30 },
  rail: { speed: 9000, range: 2400, spread: 0.002, color: '#b98cff', size: 3, sound: 'rail', pierce: 3, len: 40 },
  nail: { speed: 1350, range: 950, spread: 0.04, grav: 380, color: '#cfd6e0', size: 2, sound: 'nail', len: 24 },
  bolt: { speed: 1500, range: 1500, spread: 0.004, grav: 520, stick: true, fuse: 0.55, splash: 90, knock: 420, color: '#a6ff6a', size: 4, sound: 'bolt', head: 1, len: 32 },
  arc: { range: 260, chain: 1, spread: 0, color: '#9fe6ff', sound: 'arc', len: 24, head: 1 },
  flare: { speed: 950, range: 1400, spread: 0.01, grav: 900, color: '#ff6a3a', size: 4, sound: 'pistol', burn: [10, 3], len: 18 }
};
const BASE = { pellets: 1, reserve: 4, reload: 1.6, mag: 10, rate: 2, auto: false, head: 1.5, crouch: 0.6, knock: 0, pierce: 0, spread: 0 };

export const WEAPONS = {};
function weapon(id, n, slot, kind, stats) {
  WEAPONS[id] = { id, n, slot, kind, ...BASE, ...KIND[kind], ...stats };
}

/* ---------- Assalto ---------- */
weapon('fuzil', 'Fuzil padrão', 'primary', 'bullet', { dmg: 15, rate: 9, auto: true, mag: 30, reload: 1.6, spread: 0.035, range: 1200 });
weapon('rajada', 'Carabina de rajada', 'primary', 'bullet', { dmg: 22, rate: 3, burst: 3, burstGap: 0.065, mag: 24, reload: 1.7, spread: 0.018, range: 1300 });
weapon('fuzil_pesado', 'Fuzil pesado', 'primary', 'bullet', { dmg: 30, rate: 5, auto: true, mag: 20, reload: 1.9, spread: 0.03, knock: 60, sound: 'heavy', len: 30 });
weapon('fuzil_plasma', 'Fuzil de plasma', 'primary', 'plasma', { dmg: 19, rate: 8, auto: true, mag: 32, reload: 1.8, splash: 28, splashDmg: 8, speed: 1300 });
weapon('fuzil_tatico', 'Fuzil tático', 'primary', 'bullet', { dmg: 21, rate: 8.5, auto: true, mag: 28, reload: 1.5, spread: 0.016, range: 1400 });
weapon('fuzil_sombra', 'Fuzil Sombra', 'primary', 'bullet', { dmg: 24, rate: 10, auto: true, mag: 36, reload: 1.5, spread: 0.018, pierce: 1, color: '#d79bff', range: 1400 });

/* ---------- Batedor ---------- */
weapon('smg', 'Submetralhadora', 'primary', 'bullet', { dmg: 10, rate: 14, auto: true, mag: 32, reload: 1.3, spread: 0.07, range: 800, sound: 'smg', len: 20 });
weapon('escopeta', 'Escopeta curta', 'primary', 'bullet', { dmg: 12, pellets: 7, rate: 1.4, mag: 6, reload: 2.1, spread: 0.2, range: 430, knock: 40, sound: 'shotgun', head: 1.2 });
weapon('smg_dupla', 'Submetralhadora dupla', 'primary', 'bullet', { dmg: 8, rate: 22, auto: true, mag: 50, reload: 1.8, spread: 0.1, range: 750, sound: 'smg', len: 20 });
weapon('escopeta_auto', 'Escopeta automática', 'primary', 'bullet', { dmg: 10, pellets: 6, rate: 3.2, auto: true, mag: 10, reload: 2.2, spread: 0.19, range: 420, knock: 30, sound: 'shotgun', head: 1.2 });
weapon('escopeta_plasma', 'Escopeta de plasma', 'primary', 'plasma', { dmg: 15, pellets: 5, rate: 1.7, mag: 8, reload: 2, spread: 0.15, range: 560, speed: 1150, sound: 'shotgun' });
weapon('ferrao', 'Ferrão Sombra', 'primary', 'bullet', { dmg: 14, rate: 16, auto: true, mag: 40, reload: 1.2, spread: 0.05, range: 950, color: '#d79bff', sound: 'smg', len: 22 });

/* ---------- Blindado ---------- */
weapon('metralhadora', 'Metralhadora pesada', 'primary', 'bullet', { dmg: 13, rate: 11, auto: true, mag: 80, reload: 3.2, spread: 0.06, range: 1100, slow: 0.8, sound: 'heavy', len: 34 });
weapon('foguete', 'Lança-foguetes', 'primary', 'rocket', { dmg: 85, rate: 1.1, mag: 3, reload: 2.4 });
weapon('chamas', 'Lança-chamas', 'primary', 'flame', { dmg: 4, rate: 28, auto: true, mag: 140, reload: 2.6 });
weapon('giratoria', 'Metralhadora giratória', 'primary', 'bullet', { dmg: 12, rate: 24, spin: 0.7, auto: true, mag: 150, reload: 4, spread: 0.075, slow: 0.65, sound: 'heavy', len: 36 });
weapon('foguete_triplo', 'Lança-foguetes triplo', 'primary', 'rocket', { dmg: 50, pellets: 3, splash: 80, rate: 0.8, mag: 3, reload: 2.8, spread: 0.13 });
weapon('canhao_sombra', 'Canhão Sombra', 'primary', 'plasma', { dmg: 110, splash: 130, splashDmg: 80, knock: 700, speed: 950, rate: 0.9, mag: 4, reload: 2.6, size: 10, color: '#d79bff', sound: 'cannon', head: 1, len: 36 });

/* ---------- Atirador ---------- */
weapon('precisao', 'Fuzil de precisão', 'primary', 'bullet', { dmg: 55, rate: 1.6, mag: 8, reload: 2, speed: 3200, spread: 0.004, range: 2200, crouch: 0.3, sound: 'sniper', len: 40 });
weapon('semi', 'Fuzil semiautomático', 'primary', 'bullet', { dmg: 34, rate: 4, mag: 12, reload: 1.8, speed: 2800, spread: 0.01, range: 1900, crouch: 0.3, sound: 'sniper', len: 36 });
weapon('ferrolho', 'Rifle de ferrolho', 'primary', 'bullet', { dmg: 95, rate: 0.85, mag: 5, reload: 2.4, speed: 3600, spread: 0.002, range: 2600, knock: 150, crouch: 0.3, sound: 'sniper', len: 44 });
weapon('besta', 'Besta de plasma', 'primary', 'bolt', { dmg: 85, rate: 1.2, mag: 4, reload: 2 });
weapon('trilho', 'Canhão de trilho', 'primary', 'rail', { dmg: 80, rate: 0.8, mag: 4, reload: 2.6, crouch: 0.3 });
weapon('trilho_sombra', 'Trilho Sombra', 'primary', 'rail', { dmg: 105, rate: 0.95, mag: 5, reload: 2.3, pierce: 6, crouch: 0.3, color: '#d79bff' });

/* ---------- Engenheiro ---------- */
weapon('pregadora', 'Pregadora', 'primary', 'nail', { dmg: 17, rate: 8, auto: true, mag: 40, reload: 1.7 });
weapon('escopeta_tatica', 'Escopeta tática', 'primary', 'bullet', { dmg: 12, pellets: 6, rate: 2, mag: 8, reload: 2, spread: 0.16, range: 500, knock: 30, sound: 'shotgun', head: 1.2 });
weapon('arco', 'Arco elétrico', 'primary', 'arc', { dmg: 7, rate: 16, auto: true, mag: 100, reload: 2.2, range: 270, chain: 1 });
weapon('lanca_granadas', 'Lança-granadas', 'primary', 'grenade', { dmg: 70, splash: 95, rate: 1.4, mag: 6, reload: 2.5, speed: 900, fuse: 1.2, impact: true, sound: 'launcher', len: 30 });
weapon('ions', 'Rifle de íons', 'primary', 'plasma', { dmg: 23, rate: 7, auto: true, mag: 30, reload: 1.7, speed: 1500, pierce: 1, color: '#9cff8a' });
weapon('fagulha', 'Fagulha Sombra', 'primary', 'arc', { dmg: 9, rate: 18, auto: true, mag: 120, reload: 2, range: 340, chain: 3, color: '#d79bff' });

/* ---------- secundárias (todas as classes) ---------- */
const SIDEARM = { reserve: Infinity, len: 14, sound: 'pistol' };
weapon('pistola', 'Pistola', 'secondary', 'bullet', { ...SIDEARM, dmg: 20, rate: 5, mag: 12, reload: 1.1, spread: 0.025, range: 950 });
weapon('revolver', 'Revólver', 'secondary', 'bullet', { ...SIDEARM, dmg: 45, rate: 2, mag: 6, reload: 1.8, spread: 0.012, range: 1200, sound: 'heavy', len: 18 });
weapon('pistola_auto', 'Pistola automática', 'secondary', 'bullet', { ...SIDEARM, dmg: 11, rate: 14, auto: true, mag: 20, reload: 1.3, spread: 0.07, range: 750 });
weapon('pistola_plasma', 'Pistola de plasma', 'secondary', 'plasma', { ...SIDEARM, dmg: 30, splash: 40, splashDmg: 12, rate: 3, mag: 10, reload: 1.4, speed: 1050, sound: 'plasma' });
weapon('sinalizador', 'Sinalizador', 'secondary', 'flare', { ...SIDEARM, dmg: 22, rate: 1.3, mag: 1, reload: 1.1, len: 18 });

/* ---------- equipamentos (botão direito ou G; 2 por vida) ---------- */
const THROWN = { mag: 1, reserve: 0, rate: 1.2 };
weapon('frag', 'Granada de fragmentação', 'equipment', 'grenade', { ...THROWN, dmg: 95, splash: 115, fuse: 1.6 });
weapon('granada_impulso', 'Granada de impulso', 'equipment', 'grenade', { ...THROWN, dmg: 25, splash: 150, knock: 1100, fuse: 1.1, color: '#7fd4ff' });
weapon('adesiva', 'Granada adesiva', 'equipment', 'grenade', { ...THROWN, dmg: 100, splash: 95, fuse: 1.3, stick: true, color: '#ff9b3a' });
weapon('mina', 'Mina de proximidade', 'equipment', 'mine', { ...THROWN, dmg: 110 });
weapon('pulso', 'Granada de pulso', 'equipment', 'grenade', { ...THROWN, dmg: 30, splash: 160, fuse: 1.4, emp: 3, mech: 3, color: '#9fe6ff' });

/* ---------- armas dos inimigos (não aparecem no arsenal) ---------- */
const XARN = { color: '#ff5adc', slot: 'npc' };
weapon('x_rifle', 'Lança-plasma Xarn', 'npc', 'plasma', { ...XARN, dmg: 9, rate: 3.5, auto: true, mag: 12, reload: 1.6, speed: 820, spread: 0.05, size: 5 });
weapon('x_shotgun', 'Escopeta Xarn', 'npc', 'plasma', { ...XARN, dmg: 9, pellets: 4, rate: 1, mag: 4, reload: 2, spread: 0.18, speed: 760, range: 560 });
weapon('x_drone', 'Ferrão de zangão', 'npc', 'plasma', { ...XARN, dmg: 7, rate: 1, mag: 99, speed: 640, size: 4, range: 900 });
weapon('x_turret', 'Espinho Xarn', 'npc', 'bullet', { ...XARN, dmg: 7, rate: 6, auto: true, mag: 12, reload: 1.8, speed: 1300, spread: 0.05 });
weapon('p_smg', 'Submetralhadora pirata', 'npc', 'bullet', { slot: 'npc', dmg: 6, rate: 8, auto: true, mag: 24, reload: 1.8, spread: 0.08, range: 800, sound: 'smg' });
weapon('p_rocket', 'Foguete pirata', 'npc', 'rocket', { slot: 'npc', dmg: 40, splash: 80, rate: 0.5, mag: 1, reload: 2.2, speed: 560 });
weapon('p_shotgun', 'Escopeta pirata', 'npc', 'bullet', { slot: 'npc', dmg: 7, pellets: 5, rate: 1, mag: 5, reload: 2, spread: 0.2, range: 480, sound: 'shotgun' });
weapon('turret_gun', 'Torreta', 'npc', 'bullet', { slot: 'npc', dmg: 8, rate: 7, auto: true, mag: 9999, reserve: Infinity, spread: 0.04, range: 900, sound: 'smg' });
weapon('b_shard', 'Estilhaço de rocha', 'npc', 'nail', { slot: 'npc', dmg: 12, speed: 700, grav: 900, size: 6, color: '#c9a26b', range: 1400 });
weapon('b_orb', 'Orbe da Matriarca', 'npc', 'plasma', { ...XARN, dmg: 12, speed: 420, size: 9, range: 1700 });
weapon('b_rasga', 'Escopeta da Capitã', 'npc', 'bullet', { slot: 'npc', dmg: 8, pellets: 6, rate: 1.2, mag: 6, reload: 1.6, spread: 0.18, speed: 1500, range: 600, sound: 'shotgun' });
weapon('b_rasga_rocket', 'Foguete da Capitã', 'npc', 'rocket', { slot: 'npc', dmg: 35, splash: 90, rate: 0.6, mag: 2, reload: 2, speed: 600 });

export const SECONDARIES = ['pistola', 'revolver', 'pistola_auto', 'pistola_plasma', 'sinalizador'];
export const EQUIPMENT = ['frag', 'granada_impulso', 'adesiva', 'mina', 'pulso'];
export const EQUIPMENT_COUNT = 2;

/** Vantagens: uma por kit. */
export const PERKS = {
  maos: { id: 'maos', n: 'Mãos rápidas', d: 'Recarrega 30% mais rápido.' },
  bolsos: { id: 'bolsos', n: 'Bolsos fundos', d: 'Um equipamento a mais e 50% mais munição de reserva.' },
  pes: { id: 'pes', n: 'Pés leves', d: 'Corre 10% mais rápido.' },
  colete: { id: 'colete', n: 'Colete antiexplosão', d: 'Explosões tiram 40% menos vida.' },
  folego: { id: 'folego', n: 'Fôlego', d: 'A vida volta mais cedo e mais rápido.' }
};
export const PERK_IDS = Object.keys(PERKS);

/**
 * Os números de uma arma para as barras do arsenal (0 a 1): dano por disparo, cadência, alcance,
 * precisão e carregador.
 */
export function weaponBars(w) {
  const shots = w.burst || 1,
    perShot = w.dmg * w.pellets * shots,
    dps = w.dmg * w.pellets * w.rate * shots,
    clamp = v => Math.max(0.04, Math.min(1, v));
  return {
    dmg: clamp(perShot / 110),
    dps: clamp(dps / 260),
    range: clamp((w.range || 300) / 2400),
    accuracy: clamp(1 - (w.spread || 0) / 0.22),
    mag: clamp(w.mag / 60)
  };
}

localize(WEAPONS);
localize(PERKS);
