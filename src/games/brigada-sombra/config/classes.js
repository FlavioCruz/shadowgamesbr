/**
 * As cinco classes da Brigada: vida, velocidade, pulo, jeito de se mover no ar, habilidade (Q) e as armas
 * principais de cada uma (na ordem em que a especialização libera). As secundárias, os equipamentos e as
 * vantagens são comuns a todas (config/weapons.js).
 *
 * move: 'single' (um pulo), 'double' (pulo duplo) ou 'jet' (mochila a jato: segure o pulo no ar).
 */
import { localize } from '../i18n.js';

export const CLASS_IDS = ['assalto', 'batedor', 'blindado', 'atirador', 'engenheiro'];

export const CLASSES = {
  assalto: {
    id: 'assalto',
    n: 'Assalto',
    d: 'Equilibrado: fuzis automáticos, pulo duplo e Adrenalina.',
    hp: 110,
    speed: 235,
    jump: 680,
    move: 'double',
    ability: 'adrenalina',
    primaries: ['fuzil', 'rajada', 'fuzil_pesado', 'fuzil_plasma', 'fuzil_tatico', 'fuzil_sombra'],
    color: '#d9822b'
  },
  batedor: {
    id: 'batedor',
    n: 'Batedor',
    d: 'Rápido, com mochila a jato: submetralhadoras e escopetas para lutar de perto.',
    hp: 85,
    speed: 275,
    jump: 650,
    move: 'jet',
    ability: 'impulso',
    primaries: ['smg', 'escopeta', 'smg_dupla', 'escopeta_auto', 'escopeta_plasma', 'ferrao'],
    color: '#3fae6a'
  },
  blindado: {
    id: 'blindado',
    n: 'Blindado',
    d: 'Lento e resistente: metralhadoras, foguetes e um escudo de energia.',
    hp: 170,
    speed: 195,
    jump: 650,
    move: 'single',
    ability: 'escudo',
    heavy: true,
    primaries: ['metralhadora', 'foguete', 'chamas', 'giratoria', 'foguete_triplo', 'canhao_sombra'],
    color: '#8a6fd6'
  },
  atirador: {
    id: 'atirador',
    n: 'Atirador',
    d: 'Longo alcance: um tiro na cabeça derruba. Agachado, a mira fica mais firme.',
    hp: 90,
    speed: 225,
    jump: 655,
    move: 'single',
    ability: 'camuflagem',
    primaries: ['precisao', 'semi', 'ferrolho', 'besta', 'trilho', 'trilho_sombra'],
    color: '#3f8fd8'
  },
  engenheiro: {
    id: 'engenheiro',
    n: 'Engenheiro',
    d: 'Suporte: monta torretas e usa armas de energia e de pregos.',
    hp: 105,
    speed: 230,
    jump: 665,
    move: 'double',
    ability: 'torreta',
    primaries: ['pregadora', 'escopeta_tatica', 'arco', 'lanca_granadas', 'ions', 'fagulha'],
    color: '#d8c13f'
  }
};

/**
 * Habilidades (tecla Q). cd = recarga em segundos; dur = quanto dura. A especialização melhora a
 * habilidade em três degraus (níveis 10, 30 e 44): recarga menor e efeito mais longo.
 */
export const ABILITIES = {
  adrenalina: { id: 'adrenalina', n: 'Adrenalina', d: 'Atira 35% mais rápido e corre mais por alguns segundos.', cd: 22, dur: 5 },
  impulso: { id: 'impulso', n: 'Impulso', d: 'Um arranque na direção da mira, que atravessa o tiroteio.', cd: 6, dur: 0.2, power: 950 },
  escudo: { id: 'escudo', n: 'Escudo de energia', d: 'Uma barreira na frente que segura os tiros.', cd: 18, dur: 4 },
  camuflagem: { id: 'camuflagem', n: 'Camuflagem', d: 'Fica quase invisível até atirar.', cd: 20, dur: 6 },
  torreta: { id: 'torreta', n: 'Torreta', d: 'Monta uma torreta que atira sozinha nos inimigos.', cd: 25, dur: 18, hp: 90 }
};
export const ABILITY_TIERS = [
  { cd: 1, dur: 1 },
  { cd: 0.88, dur: 1.2 },
  { cd: 0.78, dur: 1.4 },
  { cd: 0.68, dur: 1.6 }
];

/** Patentes (aparecem no placar e no arsenal): a cada 5 níveis de especialização. */
export const RANKS = [
  { from: 1, n: 'Recruta' },
  { from: 5, n: 'Soldado' },
  { from: 10, n: 'Cabo' },
  { from: 15, n: 'Sargento' },
  { from: 20, n: 'Subtenente' },
  { from: 25, n: 'Tenente' },
  { from: 30, n: 'Capitão' },
  { from: 35, n: 'Major' },
  { from: 40, n: 'Coronel' },
  { from: 45, n: 'General' },
  { from: 50, n: 'Sombra' }
];
export const rankFor = level => RANKS.reduce((name, r) => (level >= r.from ? r.n : name), RANKS[0].n);

/** Pinturas da armadura (a 0 é a cor da classe). body/trim/visor. */
export const PAINTS = [
  { n: 'Padrão', trim: '#262a36', visor: '#9fe6ff' },
  { n: 'Noite', body: '#39415e', trim: '#151824', visor: '#7fd4ff' },
  { n: 'Camuflado', body: '#5d6e3e', trim: '#2a321c', visor: '#e8f59a' },
  { n: 'Brasa', body: '#b8321f', trim: '#2a0d08', visor: '#ffb347' },
  { n: 'Ouro', body: '#d8b245', trim: '#5e4510', visor: '#fff3b0' }
];
export function paintOf(cls, index = 0) {
  const paint = PAINTS[index] || PAINTS[0];
  return { body: paint.body || CLASSES[cls]?.color || '#888', trim: paint.trim, visor: paint.visor };
}

/** As duas equipes do modo Equipes. */
export const TEAMS = [
  { n: 'Equipe Âmbar', color: '#ffb03a' },
  { n: 'Equipe Ciano', color: '#3ad7ff' }
];

localize(CLASSES);
localize(ABILITIES);
localize(RANKS);
localize(PAINTS);
localize(TEAMS);
