/** Estado do jogo que é salvo, mais as posições vivas do jogador, do veículo e da câmera. */
export const freshState = () => ({
  money: 0,
  bag: 0,
  hop: 0,
  men: 0,
  stock: 0,
  tool: 0,
  sled: 0,
  boots: 0,
  /* melhorias a pé: [Força, Reforço do trenó] */
  fup: [0, 0],
  motor: 0,
  lines: 0,
  deco: 0,
  auto: false,
  tele: false,
  det: false,
  postos: [],
  help: Array(9).fill(0),
  /* nível da melhoria Velocidade de cada tipo de ajudante (2.6.0) */
  hsp: Array(9).fill(0),
  own: Array(12).fill(false),
  cur: -1,
  vc: Array(12).fill(0),
  /* melhorias de cada veículo: vup[veículo * 3 + trilha] (trilhas em VEHICLE_UPGRADES) */
  vup: Array(36).fill(0),
  vp: { x: 0, z: -12, yaw: 0, alt: 25 },
  inV: false,
  px: 0,
  pz: 0,
  yaw: 0,
  pitch: -0.3,
  remH: 0,
  remP: 0,
  earned: 0,
  chests: [],
  started: false,
  day: 0.33,
  /* prestígio (sobrevivem ao novo inverno) */
  crystals: 0,
  prestiges: 0,
  totalEarned: 0,
  /* ganho do jogo original (economia antiga): guardado como histórico, não conta para cristais */
  legacyEarned: 0,
  /* momento do último save (ms desde 1970), para os ganhos offline */
  lastSavedAt: 0,
  /* modo Níveis: nível atual (1…10), tempos dos níveis concluídos (s), tempo no nível atual (s) e
     quanto da neve do nível a frota já afinou por igual (0…1) */
  lv: 1,
  lvTimes: [],
  lvT: 0,
  lgf: 0,
  /* gelo: formações mexidas (chave → pedaços quebrados), gelo na carga ainda não entregue (valor extra
     em m³ de neve), achados congelados encontrados */
  ice: {},
  iceCarry: 0,
  iceFinds: 0,
  /* áreas descobertas (Infinito), camadas de neve alcançadas (bits) e áreas limpas (mapas) */
  areas: [],
  layersSeen: 0,
  zonesDone: []
});
/** Campos que passam de um nível para o próximo (o resto recomeça: sempre com as mãos). */
export const KEEP_ON_LEVEL = ['lv', 'lvTimes', 'started', 'day'];
/** Campos que um novo inverno (prestígio) mantém. */
export const KEEP_ON_PRESTIGE = ['crystals', 'prestiges', 'totalEarned', 'legacyEarned', 'started', 'day'];
/** Progresso salvo. Nunca é substituído, só alterado, para que todos os módulos vejam a mesma instância. */
export const state = freshState();
export function replaceState(data = {}) {
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, freshState(), data);
}
/** Jogador a pé (coordenadas do mundo, em metros). */
export const player = { x: 0, z: 0, y: 0, vy: 0, ground: true };
/** O veículo atual: posição, direção, velocidade e inclinação. */
export const ride = { x: 0, z: -12, yaw: 0, alt: 25, y: 0, speed: 0, pitch: 0, roll: 0 };
/** Para onde a câmera olha: yaw/pitch a pé, lookYaw/lookPitch relativos dentro do veículo. */
export const view = { yaw: 0, pitch: -0.3, lookYaw: 0, lookPitch: 0 };
/** Baús já encontrados (chave "i,j" da célula). */
export const chestSet = new Set();
