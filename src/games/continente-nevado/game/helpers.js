/**
 * Ajudantes que andam pelo terreno (2.6.0). Cada unidade sai da fábrica, escolhe um lugar com neve,
 * cava de verdade (os mesmos buracos que o jogador faz) até encher a bolsa, volta, descarrega no funil
 * e sai de novo. Velocidade (andar, cavar e descarregar) vem da melhoria do tipo (economy.js: hPace).
 *
 * Quem simula é o jogo sozinho ou o anfitrião da sala (as escavações vão para os outros como as do
 * jogador); quem entrou na sala recebe só as posições (crewSnap/applyCrewSnap) e desenha.
 * As estruturas da base (orbital, engenho, sol) não andam: continuam em simulation.js (baseRate).
 */
import { FLEET, WALKERS } from '../config/catalog.js';
import { FACTORY_POS, HANGAR_POS } from '../config/constants.js';
import { state } from './state.js';
import { hSpeed, hDig, hPace } from './economy.js';
import { digAt, looseSnowAt } from '../world/snowField.js';
import { lvl } from '../world/level.js';
import { netDig, isClient } from '../net/session.js';

export const MODE = { GO: 0, DIG: 1, BACK: 2, DUMP: 3 };
/** As unidades: { id, t, x, z, yaw, v, mode, bag, tx, tz, … } (a ordem é por tipo). */
export const crew = [];
const MIN_SNOW = 0.15; // m de neve para valer a pena cavar ali
const DIG_STEP = 0.3; // s entre uma pazada e outra (junta o volume: menos atualizações do terreno)

/** Lugar com neve para o ajudante u: o mais perto da fábrica entre alguns sorteios (no anel do tipo). */
function pickSpot(u, near = null) {
  const F = FLEET[u.t],
    fx = FACTORY_POS.x,
    fz = FACTORY_POS.z;
  // primeiro tenta perto de onde já estava cavando (abre uma vala em vez de pular de lugar)
  if (near)
    for (let n = 0; n < 6; n++) {
      const a = Math.random() * Math.PI * 2,
        r = F.r * (1 + Math.random() * 1.5),
        x = near[0] + Math.cos(a) * r,
        z = near[1] + Math.sin(a) * r;
      if (okSpot(x, z)) return [x, z];
    }
  let best = null,
    bd = Infinity;
  for (let grow = 1; grow <= 16 && !best; grow *= 2)
    for (let n = 0; n < 12; n++) {
      let x, z;
      if (lvl.on) {
        x = lvl.x0 + 1 + Math.random() * (lvl.W - 2);
        z = lvl.z0 + 1 + Math.random() * (lvl.L - 2);
      } else {
        const a = Math.random() * Math.PI * 2,
          r = F.ring[0] + Math.random() * (F.ring[1] * grow - F.ring[0]);
        x = fx + Math.cos(a) * r;
        z = fz + Math.sin(a) * r;
      }
      if (!okSpot(x, z)) continue;
      const d = Math.hypot(x - fx, z - fz) * (0.8 + Math.random() * 0.4);
      if (d < bd) {
        bd = d;
        best = [x, z];
      }
    }
  return best;
}
const okSpot = (x, z) => looseSnowAt(x, z) > MIN_SNOW && (!lvl.on || (x > lvl.x0 + 0.5 && x < lvl.x1 - 0.5 && z > lvl.z0 + 0.5 && z < lvl.z1 - 0.5));
/** Ponto de descarga: a borda da fábrica, do lado de onde o ajudante vem. */
function dropPoint(u) {
  const dx = u.x - FACTORY_POS.x,
    dz = u.z - FACTORY_POS.z,
    d = Math.hypot(dx, dz) || 1,
    r = FACTORY_POS.r + 1.5 + FLEET[u.t].r * 0.5;
  return [FACTORY_POS.x + (dx / d) * r, FACTORY_POS.z + (dz / d) * r];
}
function goDig(u) {
  const s = pickSpot(u, u.last);
  if (!s) {
    // sem neve por perto (nível quase limpo): leva o que tiver para a fábrica; vazio, espera e tenta de novo
    [u.tx, u.tz] = dropPoint(u);
    if (u.bag > 0) u.mode = MODE.BACK;
    else {
      u.mode = MODE.DUMP;
      u.wait = 3;
    }
    return;
  }
  [u.tx, u.tz] = s;
  u.mode = MODE.GO;
}

/** Acerta a lista com o que foi comprado. fromDoor: os novos saem do hangar (senão, já espalhados). */
export function syncCrew(fromDoor = false) {
  if (isClient()) return; // quem entrou numa sala recebe a lista do anfitrião
  for (let t = 0; t < WALKERS; t++) {
    const want = state.help[t] | 0,
      mine = crew.filter(u => u.t === t);
    for (let k = mine.length; k < want; k++) {
      const u = { id: t + ':' + k, t, x: HANGAR_POS.x, z: HANGAR_POS.z + 8, yaw: 0, v: 0, mode: MODE.GO, bag: 0, tx: 0, tz: 0, acc: 0, step: Math.random() * DIG_STEP, dry: 0, wait: 0, last: null };
      if (!fromDoor) {
        // ao carregar o jogo: cada um já está em algum ponto do caminho
        const s = pickSpot(u);
        if (s) [u.x, u.z] = [u.x + (s[0] - u.x) * Math.random(), u.z + (s[1] - u.z) * Math.random()];
      }
      goDig(u);
      crew.push(u);
    }
    for (let k = mine.length; k > want; k--) crew.splice(crew.indexOf(mine[k - 1]), 1);
  }
  crew.sort((a, b) => a.t - b.t || a.id.localeCompare(b.id));
}
export function clearCrew() {
  crew.length = 0;
}

/** Um passo de todos os ajudantes (jogo sozinho ou anfitrião). */
export function updateCrew(dt) {
  if (isClient()) return smoothRemote(dt);
  for (const u of crew) {
    if (u.tx === undefined) {
      // unidade que veio de uma sala (a sala acabou e este jogo voltou a simular sozinho)
      Object.assign(u, { acc: 0, step: 0, dry: 0, wait: 0, last: null, v: 0 });
      goDig(u);
    }
    const F = FLEET[u.t],
      pace = hPace(u.t),
      dx = u.tx - u.x,
      dz = u.tz - u.z,
      d = Math.hypot(dx, dz);
    // anda até o alvo: acelera até a velocidade do tipo e freia ao chegar
    const moving = u.mode === MODE.GO || u.mode === MODE.BACK,
      want = moving && d > 0.3 ? Math.min(hSpeed(u.t), d * 1.2 + 0.5) : 0;
    u.v += Math.sign(want - u.v) * Math.min(Math.abs(want - u.v), hSpeed(u.t) * 1.5 * dt);
    if (d > 0.05 && u.v > 0) {
      const st = Math.min(d, u.v * dt);
      u.x += (dx / d) * st;
      u.z += (dz / d) * st;
      let dy = Math.atan2(-dx, -dz) - u.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      u.yaw += dy * Math.min(1, dt * 4);
    }
    if (u.mode === MODE.GO && d < 0.6) {
      u.mode = MODE.DIG;
      u.v = 0;
    } else if (u.mode === MODE.DIG) {
      // cava na frente de onde está, em pazadas (o volume da pazada sai do ritmo de escavação)
      u.acc += hDig(u.t) * dt;
      if ((u.step += dt) >= DIG_STEP) {
        u.step = 0;
        const fx = -Math.sin(u.yaw),
          fz = -Math.cos(u.yaw),
          px = u.x + fx * F.r * 0.7,
          pz = u.z + fz * F.r * 0.7,
          room = F.bag - u.bag,
          vol = u.acc;
        u.acc = 0;
        const got = digAt(px, pz, F.r, vol, room);
        netDig(px, pz, F.r, vol, room);
        u.bag += got;
        state.remP += got;
        u.last = [px, pz];
        // pouca neve saindo: o lugar acabou; procura outro ali perto (ou longe, se não houver)
        if (got < vol * 0.2) u.dry++;
        else u.dry = 0;
        if (u.bag >= F.bag * 0.999) {
          u.mode = MODE.BACK;
          [u.tx, u.tz] = dropPoint(u);
        } else if (u.dry >= 2) {
          u.dry = 0;
          goDig(u);
        }
      }
    } else if (u.mode === MODE.BACK && d < 0.8) {
      u.mode = MODE.DUMP;
      u.v = 0;
      u.wait = F.un / pace;
    } else if (u.mode === MODE.DUMP && (u.wait -= dt) <= 0) {
      if (u.bag > 0) {
        state.hop += u.bag; // o funil (no multijogador, o do anfitrião, que é o da sala)
        u.bag = 0;
      }
      goDig(u);
    }
  }
}

/* ---------- multijogador ---------- */
const r1 = n => Math.round(n * 10) / 10;
/** O que o anfitrião manda junto com as poses: [tipo, x, z, direção, modo, carga 0–1, velocidade]. */
export const crewSnap = () => crew.map(u => [u.t, r1(u.x), r1(u.z), Math.round(u.yaw * 100) / 100, u.mode, Math.round((u.bag / FLEET[u.t].bag) * 100) / 100, r1(u.v)]);
/** (quem entrou na sala) Recebe as posições: cria/remove unidades e guarda o alvo para suavizar. */
export function applyCrewSnap(list) {
  if (!Array.isArray(list)) return;
  list.forEach(([t, x, z, yaw, mode, fill, v], i) => {
    let u = crew[i];
    if (!u || u.t !== t) {
      u = crew[i] = { id: t + ':r' + i, t, x, z, yaw, v: 0, mode, bag: 0 };
    }
    Object.assign(u, { nx: x, nz: z, nyaw: yaw, mode, bag: fill * FLEET[t].bag, v });
  });
  crew.length = list.length;
}
function smoothRemote(dt) {
  const k = Math.min(1, dt * 8);
  for (const u of crew) {
    if (u.nx === undefined) continue;
    if (Math.hypot(u.nx - u.x, u.nz - u.z) > 30) [u.x, u.z] = [u.nx, u.nz];
    u.x += (u.nx - u.x) * k;
    u.z += (u.nz - u.z) * k;
    let dy = u.nyaw - u.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    u.yaw += dy * k;
  }
}
