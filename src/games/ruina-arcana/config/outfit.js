/**
 * O guarda-roupa do bruxo: cinco partes (cabeça, tronco, braços, pernas, pés), cada uma com peças sem
 * armadura (o traje de bruxo), leves (couro, gambeson), médias (cota de malha, brigantina) e pesadas
 * (placas de aço). Dá para misturar à vontade.
 *
 *   armor   quanto tira do dano de corte e golpe (soma das peças; magia sente 40% disso)
 *   speed   multiplica a velocidade de andar · mana = multiplica a mana que volta (armadura pesada
 *           atrapalha a magia, como nas tradições antigas)
 *   unlock  na história, a peça aparece depois desta missão; nos outros modos está tudo liberado
 */
import { localize } from '../i18n.js';

export const PARTS = [
  { id: 'head', n: 'Cabeça' },
  { id: 'torso', n: 'Tronco' },
  { id: 'arms', n: 'Braços' },
  { id: 'legs', n: 'Pernas' },
  { id: 'feet', n: 'Pés' }
];
localize(PARTS, ['n']);

export const WEIGHTS = { nenhuma: 'Traje', leve: 'Leve', media: 'Média', pesada: 'Pesada' };
for (const k of Object.keys(WEIGHTS)) WEIGHTS[k] = localize([{ n: WEIGHTS[k] }], ['n'])[0].n;

export const PIECES = [
  // cabeça
  { id: 'chapeu', part: 'head', n: 'Chapéu de bruxo', weight: 'nenhuma', armor: 0, speed: 1, mana: 1.05, look: 'hat' },
  { id: 'capuz', part: 'head', n: 'Capuz de viajante', weight: 'nenhuma', armor: 0.01, speed: 1, mana: 1, look: 'hood', unlock: '1-1' },
  { id: 'elmo_couro', part: 'head', n: 'Gorro de couro', weight: 'leve', armor: 0.03, speed: 1, mana: 1, look: 'leatherCap', unlock: '1-2' },
  { id: 'coifa', part: 'head', n: 'Coifa de malha', weight: 'media', armor: 0.06, speed: 0.99, mana: 0.97, look: 'coif', unlock: '2-1' },
  { id: 'elmo', part: 'head', n: 'Elmo de ferro', weight: 'pesada', armor: 0.09, speed: 0.98, mana: 0.93, look: 'helm', unlock: '3-1' },
  { id: 'elmo_fechado', part: 'head', n: 'Elmo fechado', weight: 'pesada', armor: 0.12, speed: 0.97, mana: 0.9, look: 'greatHelm', unlock: '3-3' },
  // tronco
  { id: 'manto', part: 'torso', n: 'Manto de bruxo', weight: 'nenhuma', armor: 0, speed: 1, mana: 1.05, look: 'robe' },
  { id: 'gambeson', part: 'torso', n: 'Gambeson acolchoado', weight: 'leve', armor: 0.06, speed: 0.99, mana: 1, look: 'gambeson', unlock: '1-1' },
  { id: 'couro', part: 'torso', n: 'Couraça de couro', weight: 'leve', armor: 0.08, speed: 0.98, mana: 0.98, look: 'leather', unlock: '1-3' },
  { id: 'cota', part: 'torso', n: 'Cota de malha', weight: 'media', armor: 0.13, speed: 0.96, mana: 0.94, look: 'mail', unlock: '2-2' },
  { id: 'brigantina', part: 'torso', n: 'Brigantina', weight: 'media', armor: 0.15, speed: 0.95, mana: 0.92, look: 'brigandine', unlock: '2-3' },
  { id: 'peitoral', part: 'torso', n: 'Peitoral de placas', weight: 'pesada', armor: 0.22, speed: 0.91, mana: 0.85, look: 'plate', unlock: '3-2' },
  // braços
  { id: 'mangas', part: 'arms', n: 'Mangas largas', weight: 'nenhuma', armor: 0, speed: 1, mana: 1, look: 'sleeves' },
  { id: 'luvas', part: 'arms', n: 'Luvas e braçadeiras de couro', weight: 'leve', armor: 0.03, speed: 1, mana: 0.99, look: 'leatherArms', unlock: '1-2' },
  { id: 'bracais', part: 'arms', n: 'Braçais de malha', weight: 'media', armor: 0.05, speed: 0.99, mana: 0.97, look: 'mailArms', unlock: '2-2' },
  { id: 'manoplas', part: 'arms', n: 'Manoplas e braçais de aço', weight: 'pesada', armor: 0.08, speed: 0.98, mana: 0.93, look: 'plateArms', unlock: '3-3' },
  // pernas
  { id: 'saia', part: 'legs', n: 'Calças de linho', weight: 'nenhuma', armor: 0, speed: 1, mana: 1, look: 'cloth' },
  { id: 'calca_couro', part: 'legs', n: 'Calças de couro', weight: 'leve', armor: 0.03, speed: 1, mana: 1, look: 'leatherLegs', unlock: '1-3' },
  { id: 'calca_malha', part: 'legs', n: 'Calças de malha', weight: 'media', armor: 0.06, speed: 0.98, mana: 0.97, look: 'mailLegs', unlock: '2-3' },
  { id: 'grevas', part: 'legs', n: 'Coxotes e grevas', weight: 'pesada', armor: 0.09, speed: 0.95, mana: 0.94, look: 'plateLegs', unlock: '3-2' },
  // pés
  { id: 'sapatos', part: 'feet', n: 'Sapatos de bruxo', weight: 'nenhuma', armor: 0, speed: 1.02, mana: 1, look: 'shoes' },
  { id: 'botas', part: 'feet', n: 'Botas de couro', weight: 'leve', armor: 0.02, speed: 1, mana: 1, look: 'boots', unlock: '1-1' },
  { id: 'botas_malha', part: 'feet', n: 'Botas reforçadas', weight: 'media', armor: 0.03, speed: 0.99, mana: 0.99, look: 'mailBoots', unlock: '2-1' },
  { id: 'escarpes', part: 'feet', n: 'Escarpes de aço', weight: 'pesada', armor: 0.05, speed: 0.97, mana: 0.97, look: 'sabatons', unlock: '3-1' }
];
localize(PIECES);
export const pieceById = id => PIECES.find(p => p.id === id);
export const DEFAULT_OUTFIT = { head: 'chapeu', torso: 'manto', arms: 'mangas', legs: 'saia', feet: 'sapatos' };

/** A peça está liberada? (na história, depois da missão; nos outros modos, sempre) */
export const pieceOpen = (p, done, free = false) => free || !p.unlock || done.includes(p.unlock);

/** O conjunto: armadura somada (até 0,6), velocidade e mana multiplicadas. */
export function outfitStats(outfit) {
  let armor = 0,
    speed = 1,
    mana = 1;
  for (const part of PARTS) {
    const p = pieceById(outfit?.[part.id]) || pieceById(DEFAULT_OUTFIT[part.id]);
    armor += p.armor;
    speed *= p.speed;
    mana *= p.mana;
  }
  return { armor: Math.min(0.6, armor), speed, mana };
}

/** Troca peças que não existem (save mexido) pelas do traje. */
export function sanitizeOutfit(o) {
  const out = {};
  for (const part of PARTS) {
    const p = pieceById(o?.[part.id]);
    out[part.id] = p && p.part === part.id ? p.id : DEFAULT_OUTFIT[part.id];
  }
  return out;
}
