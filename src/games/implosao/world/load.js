/**
 * O peso no prédio: o motor comum só derruba o que perde a ligação com o chão — e aí um pilar sozinho
 * seguraria o prédio inteiro. Aqui cada material só alcança uma distância para o lado a partir de algo
 * que o apoie por baixo (concreto 3,5 m, tijolo 2 m, vidro quase nada); subir e descer não gasta.
 * Diferente do Fortim, a conta olha o prédio inteiro de uma vez (ele é pequeno o bastante): o que passou
 * do alcance vira um grupo solto, que o motor faz cair e tombar.
 */
import { M } from '../../../shared/voxel/materials.js';
import { checkLoad as check } from '../../../shared/voxel/load.js';

export const REACH = new Uint8Array(256);
REACH[M.concrete] = 7;
REACH[M.oldBrick] = 4;
REACH[M.glass] = 8; // a janela vai junto com a parede (não segura nada sozinha: está sempre entre tijolos)
REACH[M.rubble] = 1;

/** O que passou do alcance (a conta fica no motor comum: shared/voxel/load.js). */
export const checkLoad = (world, seeds) => check(world, seeds, REACH);
