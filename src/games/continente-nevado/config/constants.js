/** Constantes do mundo. Distâncias em metros, volumes em m³. */
export const STORAGE_KEY = 'continenteNevado.v1';
/** Save do modo Níveis (cada modo tem o seu). */
export const LEVELS_KEY = 'continenteNevado.niveis.v1';
/** Sala do multijogador (no navegador de quem hospeda) e o jogador deste navegador (id e nome). */
export const MULTI_KEY = 'continenteNevado.multi.v1';
export const PLAYER_KEY = 'continenteNevado.jogador';
export const MAP_HALF = 5e5; // o mapa vai de -500 km a +500 km
export const SNOWMAN_VOLUME = 0.05; // m³ de neve por boneco
/** Fábrica e hangar. No modo Níveis os dois passam para a fábrica pequena do nível (render/base.js). */
export const FACTORY_POS = { x: 0, z: -40, r: 24 };
export const HANGAR_POS = { x: -38, z: -22 };
export const DAY_LENGTH = 960; // segundos de um ciclo de dia e noite
/** Neve caindo nos buracos escavados: metros de profundidade repostos por segundo.
 *  Era 0,004 m/s; reduzido a 1% (v1.1.0) para os buracos durarem muito mais. */
export const SNOW_REFILL = 0.00004;
export const BLIZZARD_REFILL_MULT = 10; // durante a nevasca a neve repõe 10× mais rápido
/** Densidade da névoa (FogExp2) no auge da nevasca: um véu leve, não uma parede.
 *  Era 0,0045 (parede a ~300 m); 0,0012 deixa ~600 m pela metade e o horizonte sumido. */
export const BLIZZARD_FOG = 0.0012;
