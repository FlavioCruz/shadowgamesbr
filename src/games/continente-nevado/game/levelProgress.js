/**
 * Modo Níveis: quanto da neve do nível ainda existe (medido no terreno de verdade, por amostragem),
 * a frota afinando a neve por igual e o momento em que o nível fica limpo.
 */
import { LEVEL_DONE, LEVEL_MULT, LEVELS, MULTI } from '../config/levels.js';
import { isMulti } from '../config/mode.js';
import { lvl, zoneAt } from '../world/level.js';
import { snowBaseAt } from '../world/terrain.js';
import { snowState, dugAt } from '../world/snowField.js';
import { state } from './state.js';

/** rem = m³ que faltam; live = soma da neve-base onde ainda há neve (quanto a frota tira por unidade de gf). */
export const progress = { rem: 0, live: 0, frac: 0, done: false, t: 9 };
const N = 80;
export function measureLevel() {
  if (!lvl.on) return progress;
  const cx = lvl.W / N,
    cz = lvl.L / N,
    k = 1 - snowState.gf;
  let rem = 0,
    live = 0;
  const zr = [0, 0, 0, 0],
    zt = [0, 0, 0, 0];
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = lvl.x0 + (i + 0.5) * cx,
        z = lvl.z0 + (j + 0.5) * cz,
        b = snowBaseAt(x, z),
        s = b * k - dugAt(x, z),
        zk = zoneAt(x, z);
      if (zk >= 0) zt[zk] += b;
      if (s > 0.002) {
        rem += s;
        live += b;
        if (zk >= 0) zr[zk] += s;
      }
    }
  progress.zoneRem = zr;
  progress.zoneTot = zt;
  progress.rem = rem * cx * cz;
  progress.live = live * cx * cz;
  progress.frac = lvl.total > 0 ? Math.min(1, Math.max(0, 1 - progress.rem / lvl.total)) : 1;
  return progress;
}
/**
 * A frota tira `v` m³ do nível, por igual, de toda a neve que ainda existe (a espessura cai em todo
 * lugar). Devolve quanto tirou de fato (no máximo o que falta).
 */
export function levelFleet(v) {
  if (!(v > 0) || progress.live <= 0 || progress.rem <= 0) return 0;
  v = Math.min(v, progress.rem);
  snowState.gf = Math.min(1, snowState.gf + v / progress.live);
  progress.rem -= v;
  return v;
}
/** Multiplicador de dinheiro do nível atual (×LEVEL_MULT por nível já concluído). */
export const levelMult = (lv = state.lv) => (isMulti() ? MULTI.mult : Math.pow(LEVEL_MULT, Math.max(0, lv - 1)));
/** Já passou do último nível? */
export const allLevelsDone = () => !isMulti() && state.lv > LEVELS.length;
/** Avança o relógio do nível e mede a neve a cada segundo. Devolve true no quadro em que o nível fica limpo. */
export function updateLevel(dt) {
  if (!lvl.on) return false;
  state.lvT += dt;
  if ((progress.t += dt) >= 1) {
    progress.t = 0;
    measureLevel();
  }
  if (!progress.done && progress.frac >= LEVEL_DONE && !allLevelsDone()) {
    progress.done = true;
    snowState.gf = 1; // o restinho some na comemoração
    measureLevel();
    return true;
  }
  return false;
}
