/**
 * Prédios: extrusão das plantas do OSM com a altura das tags (height, building:levels, min_height) ou,
 * sem elas, por tipo e zona. Paredes com uv em vãos × andares (o atlas desenha janelas e portas), pátios
 * internos, telhado de quatro águas nas casas retangulares do centro, telhado plano no resto e coruchéu
 * nas torres. Também a Muralha Fernandina e outros muros com tag.
 */
import { ShapeUtils, Vector2 } from 'three';
import { project } from '../../src/games/a-invicta/data/geo.ts';
import { CELL, BAY, FLOOR, ESTACAO_BAY, ESTACAO_FLOOR } from '../../src/games/a-invicta/data/atlas.ts';
import type { Terrain } from './terrain.ts';
import type { Building, Ring, Wall, Road } from './osm.ts';
import { ROAD, DETAIL } from '../../src/games/a-invicta/data/format.ts';
import { ringArea, pointInRing } from './osm.ts';
import type { ChunkSet } from './chunks.ts';
import type { V3 } from './mesh.ts';

const num = (v: string | undefined): number => {
  if (!v) return NaN;
  const m = /-?\d+(?:[.,]\d+)?/.exec(v);
  return m ? parseFloat(m[0].replace(',', '.')) : NaN;
};

/** Sorteio estável por id (o mesmo prédio sai igual a cada geração). */
function rnd(id: number, salt: number): number {
  let s = (id * 2654435761 + salt * 40503) >>> 0;
  s ^= s >>> 15;
  s = Math.imul(s, 2246822519) >>> 0;
  s ^= s >>> 13;
  s = Math.imul(s, 3266489917) >>> 0;
  s ^= s >>> 16;
  return (s >>> 0) / 4294967296;
}

// zonas históricas: o centro do Porto e a frente ribeirinha de Gaia
const CORES: { c: [number, number]; r: number }[] = [
  { c: project(-8.6115, 41.1445), r: 1150 },
  { c: project(-8.6125, 41.1368), r: 650 },
  { c: project(-8.6235, 41.1425), r: 700 } // Miragaia e Massarelos
];
export const historicWeight = (x: number, z: number): number => {
  let w = 0;
  for (const { c, r } of CORES) w = Math.max(w, 1 - Math.hypot(x - c[0], z - c[1]) / r);
  return Math.max(0, w);
};

const REBOCO = [0xd9a441, 0xd98b6c, 0xe3a6a0, 0x8fb3d1, 0xe8cf6a, 0x9cbf8a, 0xece6d8, 0xc46a4a, 0xb9a1c9, 0xf0dcb4, 0x7fa7a0];
const rgb = (c: number): [number, number, number] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const tint = (c: number, k: number): [number, number, number] => rgb(c).map(v => Math.max(0, Math.min(255, Math.round(v * k)))) as [number, number, number];

/** Marcos: nome (regex) → estilo e alturas mínimas. */
const LANDMARKS: { re: RegExp; cell: number; minH?: number; spire?: number; spireCell?: number; mansard?: number; bay?: number; floor?: number }[] = [
  { re: /torre dos cl[ée]rigos/i, cell: CELL.granito, minH: 66, spire: 10, spireCell: CELL.granito },
  { re: /igreja dos cl[ée]rigos/i, cell: CELL.granito, minH: 22 },
  { re: /^s[ée] (do porto|catedral)|catedral do porto|^s[ée]$/i, cell: CELL.granito, minH: 24 },
  { re: /c[âa]mara municipal do porto|paços do concelho/i, cell: CELL.granito, minH: 28 },
  { re: /pal[áa]cio da bolsa/i, cell: CELL.granito, minH: 20 },
  { re: /esta[çc][ãa]o (ferrovi[áa]ria )?de s[ãa]o bento/i, cell: CELL.estacao, minH: 17, mansard: 5, bay: ESTACAO_BAY, floor: ESTACAO_FLOOR },
  { re: /serra do pilar/i, cell: CELL.granito, minH: 20 },
  { re: /igreja|capela|convento|mosteiro|bas[íi]lica/i, cell: CELL.granito },
  { re: /mercado do bolh[ãa]o|teatro|museu|pal[áa]cio/i, cell: CELL.granito }
];

interface Style {
  cell: number;
  color: [number, number, number];
  roof: number;
  roofColor: [number, number, number];
  hip: boolean;
  spire: number;
  spireCell: number;
}

function heightOf(b: Building, hw: number, area: number): { h: number; minH: number } {
  const t = b.tags;
  let h = num(t.height);
  const lv = num(t['building:levels']),
    rl = num(t['roof:levels']);
  if (!(h > 0)) h = lv > 0 ? lv * FLOOR + (rl > 0 ? rl * 2.5 : 1) : NaN;
  if (!(h > 0)) {
    const kind = t.building || t['building:part'] || 'yes';
    const floors =
      kind === 'house' || kind === 'detached' || kind === 'semidetached_house' || kind === 'terrace'
        ? 2 + (rnd(b.id, 1) < 0.4 ? 1 : 0)
        : kind === 'apartments' || kind === 'residential'
          ? hw > 0.3
            ? 4 + Math.floor(rnd(b.id, 2) * 2)
            : 5 + Math.floor(rnd(b.id, 2) * 4)
          : kind === 'commercial' || kind === 'office'
            ? hw > 0.3
              ? 4
              : 6 + Math.floor(rnd(b.id, 3) * 4)
            : kind === 'retail'
              ? 2
              : kind === 'hotel'
                ? 6
                : kind === 'hospital' || kind === 'university'
                  ? 5
                  : kind === 'school' || kind === 'public' || kind === 'civic'
                    ? 3
                    : kind === 'garage' || kind === 'garages' || kind === 'shed' || kind === 'hut' || kind === 'kiosk' || kind === 'carport'
                      ? 1
                      : kind === 'industrial' || kind === 'warehouse' || kind === 'train_station'
                        ? 3
                        : kind === 'church' || kind === 'chapel'
                          ? 5
                          : kind === 'cathedral'
                            ? 8
                            : kind === 'roof'
                              ? 1.2
                              : hw > 0.3
                                ? 3 + Math.floor(rnd(b.id, 4) * 3)
                                : area < 80
                                  ? 2
                                  : 3 + Math.floor(rnd(b.id, 4) * 3);
    h = floors * FLOOR + 1;
  }
  let minH = num(t.min_height);
  if (!(minH > 0)) {
    const ml = num(t['building:min_level']);
    minH = ml > 0 ? ml * FLOOR : 0;
  }
  return { h: Math.min(200, Math.max(2.5, h)), minH: Math.max(0, Math.min(minH, h - 1)) };
}

function styleOf(b: Building, hw: number, h: number, area: number): Style {
  const t = b.tags;
  const kind = t.building || t['building:part'] || 'yes';
  const name = t.name || '';
  const mat = (t['building:material'] || t['building:facade:material'] || '').toLowerCase();
  const r = rnd(b.id, 7);
  let cell: number;
  if (/stone|granite|masonry/.test(mat) || /church|cathedral|chapel|monastery|basilica|palace|castle/.test(kind) || t.historic) cell = CELL.granito;
  else if (/glass/.test(mat)) cell = CELL.vidro;
  else if (/metal|steel|brick/.test(mat) || kind === 'industrial' || kind === 'warehouse' || kind === 'garage' || kind === 'garages' || kind === 'shed') cell = CELL.industrial;
  else if (hw > 0.15 && h < 26) cell = r < 0.62 ? CELL.reboco : r < 0.86 ? CELL.azulejo : CELL.granito;
  else if (h > 22) cell = r < 0.35 ? CELL.vidro : CELL.moderno;
  else cell = r < 0.55 ? CELL.reboco : r < 0.7 ? CELL.azulejo : CELL.moderno;
  let spire = 0,
    spireCell: number = CELL.ardosia;
  for (const lm of LANDMARKS)
    if (lm.re.test(name)) {
      cell = lm.cell;
      if (lm.spire) (spire = lm.spire), (spireCell = lm.spireCell ?? CELL.ardosia);
      break;
    }
  if (!spire && (t['roof:shape'] === 'pyramidal' || t['roof:shape'] === 'spire' || t['roof:shape'] === 'dome' || t['roof:shape'] === 'onion') && area < 400) spire = Math.min(14, Math.sqrt(area) * 1.2);
  let color: [number, number, number];
  const colour = t['building:colour'];
  if (colour && /^#?[0-9a-f]{6}$/i.test(colour)) color = rgb(parseInt(colour.replace('#', ''), 16));
  else if (cell === CELL.reboco) color = tint(REBOCO[Math.floor(rnd(b.id, 9) * REBOCO.length)], 0.92 + rnd(b.id, 10) * 0.12);
  else if (cell === CELL.granito) color = tint(0xffffff, 0.82 + rnd(b.id, 11) * 0.2);
  else if (cell === CELL.vidro) color = tint(0xc8dcec, 0.9 + rnd(b.id, 12) * 0.15);
  else color = tint(0xffffff, 0.86 + rnd(b.id, 13) * 0.16);
  const shape = t['roof:shape'];
  const flatTag = shape === 'flat';
  const tileRoof = !flatTag && (shape === 'gabled' || shape === 'hipped' || (hw > 0.1 && h < 26) || (cell === CELL.reboco && h < 20));
  return {
    cell,
    color,
    roof: tileRoof ? CELL.telha : CELL.terraco,
    roofColor: tileRoof ? tint(0xffffff, 0.88 + rnd(b.id, 14) * 0.2) : tint(0xffffff, 0.85 + rnd(b.id, 15) * 0.2),
    hip: tileRoof && area < 900,
    spire,
    spireCell
  };
}

/** Deixa o contorno externo no sentido positivo e os pátios no negativo (a normal da parede sai certa). */
function orient(r: Ring, positive: boolean): Ring {
  return ringArea(r) > 0 === positive ? r : r.slice().reverse();
}

function isConvex(r: Ring): boolean {
  let sign = 0;
  for (let i = 0; i < r.length; i++) {
    const [ax, az] = r[i],
      [bx, bz] = r[(i + 1) % r.length],
      [cx, cz] = r[(i + 2) % r.length];
    const c = (bx - ax) * (cz - bz) - (bz - az) * (cx - bx);
    if (Math.abs(c) < 1e-6) continue;
    const s = Math.sign(c);
    if (sign && s !== sign) return false;
    sign = s;
  }
  return true;
}

/** Tira pontos quase repetidos e quase alinhados (plantas do OSM têm muitos). */
function simplify(r: Ring): Ring {
  const out: Ring = [];
  for (const p of r) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.25) out.push(p);
  }
  if (out.length > 3 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 0.25) out.pop();
  return out;
}

/** A regra das lojas no rés-do-chão (a mesma do shader das fachadas): 2 em cada 5 vãos. */
export const shopBay = (bay: number): boolean => (bay * 7 + Math.floor(bay / 3)) % 5 < 2;

/** Contorno deslocado d metros (para fora se d > 0), com os cantos em mitra. */
function offsetRing(r: Ring, d: number): Ring {
  const n = r.length;
  const nrm = r.map((_, i) => {
    const [ax, az] = r[i],
      [bx, bz] = r[(i + 1) % n];
    const l = Math.hypot(bx - ax, bz - az) || 1;
    return [(bz - az) / l, -(bx - ax) / l]; // para fora (contorno positivo)
  });
  return r.map((p, i) => {
    const a = nrm[(i + n - 1) % n],
      b = nrm[i];
    let mx = a[0] + b[0],
      mz = a[1] + b[1];
    const ml = Math.hypot(mx, mz) || 1;
    mx /= ml;
    mz /= ml;
    const k = Math.min(2.5, 1 / Math.max(0.3, mx * b[0] + mz * b[1]));
    return [p[0] + mx * d * k, p[1] + mz * d * k];
  });
}

export function buildBuildings(list: Building[], walls: Wall[], terrain: Terrain, chunks: ChunkSet, roads: Road[] = []): number {
  // grelha das vias (para saber que paredes dão para a rua)
  const RG = 25;
  const roadGrid = new Map<string, [number, number, number, number, number][]>();
  for (const r of roads) {
    if (r.cls > ROAD.pedestrian || r.tunnel || r.cls === ROAD.rail) continue;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i],
        [bx, bz] = r.pts[i + 1];
      for (let gx = Math.floor(Math.min(ax, bx) / RG); gx <= Math.floor(Math.max(ax, bx) / RG); gx++)
        for (let gz = Math.floor(Math.min(az, bz) / RG); gz <= Math.floor(Math.max(az, bz) / RG); gz++) {
          const k = `${gx},${gz}`;
          if (!roadGrid.has(k)) roadGrid.set(k, []);
          roadGrid.get(k)!.push([ax, az, bx, bz, r.width / 2]);
        }
    }
  }
  const nearRoad = (x: number, z: number, extra: number): boolean => {
    for (const s of roadGrid.get(`${Math.floor(x / RG)},${Math.floor(z / RG)}`) ?? []) {
      const vx = s[2] - s[0],
        vz = s[3] - s[1];
      const l2 = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((x - s[0]) * vx + (z - s[1]) * vz) / l2));
      if (Math.hypot(s[0] + vx * t - x, s[1] + vz * t - z) < s[4] + extra) return true;
    }
    return false;
  };
  const detail = (parts: { ox: number; oz: number; details: number[] }, x: number, y: number, z: number, yaw: number, kind: number, size: number) =>
    parts.details.push(x - parts.ox, y, z - parts.oz, yaw, kind, size);
  // partes de prédio (building:part) substituem o contorno onde existem
  const parts = list.filter(b => b.part);
  const covered = new Set<Building>();
  // cada parte fica a saber de que prédio é (para herdar o estilo dos marcos: as alas da estação, etc.)
  const parent = new Map<Building, Building>();
  for (const b of list) {
    if (b.part) continue;
    const area = Math.abs(ringArea(b.outer));
    for (const p of parts) {
      if (!pointInRing(...centroid(p.outer), b.outer) || Math.abs(ringArea(p.outer)) >= area * 1.01) continue;
      covered.add(b);
      const cur = parent.get(p);
      if (!cur || Math.abs(ringArea(cur.outer)) > area) parent.set(p, b);
    }
  }
  let made = 0;
  for (const b of list) {
    if (covered.has(b)) continue;
    const outer = orient(simplify(b.outer), true);
    if (outer.length < 3) continue;
    const area = Math.abs(ringArea(outer));
    if (area < 4) continue;
    const holes = b.holes.map(h => orient(simplify(h), false)).filter(h => h.length >= 3);
    const [cx, cz] = centroid(outer);
    const parts = chunks.at(cx, cz);
    if (!parts) continue;
    const hw = historicWeight(cx, cz);
    const lmName = b.tags.name || (b.part ? parent.get(b)?.tags.name : '') || '';
    const lm0 = LANDMARKS.find(l => l.re.test(lmName));
    // os torreões dos marcos sobem mais
    const lm = lm0 && lm0.mansard && /torre[ãa]o/i.test(b.tags.name || '') ? { ...lm0, minH: (lm0.minH ?? 0) + 4, mansard: lm0.mansard + 2.5 } : lm0;
    const hm = heightOf(b, hw, area);
    const h = Math.max(hm.h, lm?.minH ?? 0),
      minH = hm.minH;
    const st = styleOf(b, hw, h, area);
    if (lm) st.cell = lm.cell;
    const bayW = lm?.bay ?? BAY,
      floorH = lm?.floor ?? FLOOR;
    let gmin = Infinity,
      gmax = -Infinity;
    for (const [x, z] of outer) {
      const g = terrain.at(x, z);
      gmin = Math.min(gmin, g);
      gmax = Math.max(gmax, g);
    }
    const g0 = terrain.at(cx, cz);
    gmin = Math.min(gmin, g0);
    gmax = Math.max(gmax, g0);
    const base = gmin + Math.min(gmax - gmin, 6) * 0.5; // o "chão" do prédio (rua de baixo + meia rampa)
    const top = base + h;
    const bottom = minH > 0 ? base + minH : gmin - 1.2;
    // portas-janelas com varanda (bit baixo do azul: o shader lê-o)
    const facade = st.cell === CELL.reboco || st.cell === CELL.azulejo || st.cell === CELL.granito;
    const french = facade && rnd(b.id, 21) < 0.7;
    const blue = (st.color[2] & ~1) | (french ? 1 : 0);
    const wallA = [st.color[0], st.color[1], blue, st.cell] as const;
    const floorsUp = Math.floor((top - gmin) / floorH);
    const m = parts.buildings;
    // paredes
    for (const [ri, ring] of [outer, ...holes].entries()) {
      for (let i = 0; i < ring.length; i++) {
        const [ax, az] = ring[i],
          [bx, bz] = ring[(i + 1) % ring.length];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 0.01) continue;
        const n: V3 = [bz - az, 0, -(bx - ax)];
        // rés-do-chão a partir da rua de baixo; o andar fica inteiro (o shader desenha a porta embaixo)
        const v0 = (bottom - gmin) / floorH,
          v1 = (top - gmin) / floorH;
        // cada parede tem um número inteiro de vãos (as janelas ficam centradas e nunca dobram a esquina);
        // as paredes curtas ficam com u < 0,28: só parede, sem janela
        const bays = Math.round(len / bayW);
        // o u começa num número que identifica a parede (o shader tira daí as lojas) e, se a parede dá para
        // a rua, com +32 (lá as varandas são de verdade, com laje e grade)
        const nl = Math.hypot(n[0], n[2]) || 1;
        const nx = n[0] / nl,
          nz = n[2] / nl;
        const street = ri === 0 && nearRoad((ax + bx) / 2 + nx * 6, (az + bz) / 2 + nz * 6, 3);
        const base = 64 * ((b.id * 31 + i * 7 + ri * 13) % 200) + (street ? 32 : 0);
        const u = base,
          u1 = base + (bays >= 1 ? bays : Math.min(len / bayW, 0.28));
        if (street && bays >= 1 && floorsUp >= 1 && !lm) {
          const yaw = Math.atan2(nx, nz);
          const bayLen = len / bays;
          for (let k = 0; k < bays; k++) {
            const t = (k + 0.5) / bays;
            const x = ax + (bx - ax) * t,
              z = az + (bz - az) * t;
            // varandas de sacada nos andares de cima
            if (french && st.cell !== CELL.vidro)
              for (let fl = 1; fl < floorsUp; fl++) if (gmin + fl * floorH + 2.7 < top - 0.5) detail(parts, x, gmin + fl * floorH + 0.05, z, yaw, DETAIL.balcony, Math.min(2.1, bayLen * 0.58));
            // lojas no rés-do-chão: letreiro por cima da montra e, em algumas, um toldo
            if (shopBay(base + k) && facade) {
              const r = rnd(b.id, 100 + i * 37 + k);
              if (r < 0.65) detail(parts, x + nx * 0.02, gmin + 2.83, z + nz * 0.02, yaw, DETAIL.sign, bayLen * 0.78);
              if (r > 0.55) detail(parts, x, gmin + 3.25, z, yaw, DETAIL.awning, bayLen * 0.82);
            }
          }
        }
        m.quad(
          [
            [ax, bottom, az],
            [bx, bottom, bz],
            [bx, top, bz],
            [ax, top, az]
          ],
          n,
          [
            [u, v0],
            [u1, v0],
            [u1, v1],
            [u, v1]
          ],
          wallA
        );
      }
    }
    // cornija de pedra por baixo do beiral (faz uma linha de sombra no alto da fachada)
    if (h > 6 && st.cell !== CELL.vidro && st.cell !== CELL.moderno && !st.spire) {
      const cA = [...tint(0xd8d2c4, 1), CELL.cornija] as const;
      const out = 0.28,
        hgt = 0.42;
      for (let i = 0; i < outer.length; i++) {
        const [ax, az] = outer[i],
          [bx, bz] = outer[(i + 1) % outer.length];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 0.5) continue;
        const nx = (bz - az) / len,
          nz = -(bx - ax) / len;
        const pa: V3 = [ax + nx * out, top - hgt, az + nz * out],
          pb: V3 = [bx + nx * out, top - hgt, bz + nz * out];
        const pc: V3 = [bx + nx * out, top, bz + nz * out],
          pd: V3 = [ax + nx * out, top, az + nz * out];
        const uv = (l: number, v: number): [number, number] => [l / 4, v / 4];
        m.quad([pa, pb, pc, pd], [nx, 0, nz], [uv(0, 0), uv(len, 0), uv(len, 1), uv(0, 1)], cA);
        // a face de baixo (vê-se da rua)
        m.quad([[ax, top - hgt, az], [bx, top - hgt, bz], pb, pa], [0, -1, 0], [uv(0, 0), uv(len, 0), uv(len, out), uv(0, out)], cA);
      }
    }
    // telhado
    const roofA = [...st.roofColor, st.roof] as const;
    const tiled = st.roof === CELL.telha;
    // o beiral: o telhado de telha sai 30 cm da parede (e vê-se o lado de baixo)
    const eave = tiled && !lm && !st.spire && !holes.length ? offsetRing(outer, 0.32) : outer;
    if (eave !== outer)
      for (let i = 0; i < outer.length; i++) {
        const j = (i + 1) % outer.length;
        m.quad(
          [
            [outer[i][0], top - 0.02, outer[i][1]],
            [eave[i][0], top - 0.02, eave[i][1]],
            [eave[j][0], top - 0.02, eave[j][1]],
            [outer[j][0], top - 0.02, outer[j][1]]
          ],
          [0, -1, 0],
          [[0, 0], [0.1, 0], [0.1, 1], [0, 1]],
          [...tint(0xd8d0c0, 1), CELL.cornija] as const
        );
      }
    let ridge = 0;
    if (lm?.mansard) roofMansard(m, outer, top, lm.mansard, [...tint(0xffffff, 0.9), CELL.ardosia] as const);
    else if (st.spire > 0) roofSpire(m, outer, top, st.spire, [...st.roofColor, st.spireCell] as const);
    else if (st.hip && !holes.length && eave.length === 4 && isConvex(eave)) ridge = roofHip(m, eave, top, roofA);
    else if (tiled && !holes.length) {
      // plantas complicadas: águas de telha à volta e o topo plano (de baixo parece um telhado inteiro)
      let per = 0;
      for (let i = 0; i < eave.length; i++) per += Math.hypot(eave[(i + 1) % eave.length][0] - eave[i][0], eave[(i + 1) % eave.length][1] - eave[i][1]);
      const inset = Math.min(2.4, Math.max(0.8, (0.45 * Math.abs(ringArea(eave))) / (per / 2)));
      ridge = inset * 0.55;
      roofMansard(m, eave, top, ridge, roofA, inset);
    } else roofFlat(m, outer, holes, top, roofA);
    if (!lm && !st.spire) {
      if (tiled) {
        // chaminés a sair do telhado
        const nCh = area > 140 ? 2 : 1;
        for (let k = 0; k < nCh; k++) {
          const p = outer[Math.floor(rnd(b.id, 40 + k) * outer.length)];
          const t = 0.35 + rnd(b.id, 50 + k) * 0.2;
          const x = p[0] + (cx - p[0]) * t,
            z = p[1] + (cz - p[1]) * t;
          if (pointInRing(x, z, outer)) detail(parts, x, top, z, rnd(b.id, 60 + k) * Math.PI, DETAIL.chimney, ridge + 0.9 + rnd(b.id, 70 + k) * 0.6);
        }
      } else if (st.roof === CELL.terraco && area > 40) {
        // um outdoor no terraço de alguns prédios baixos, virado para a rua
        if (h < 24 && rnd(b.id, 130) < 0.1)
          for (let i = 0; i < outer.length; i++) {
            const [ax, az] = outer[i],
              [bx, bz] = outer[(i + 1) % outer.length];
            const len = Math.hypot(bx - ax, bz - az);
            if (len < 5) continue;
            const nx = (bz - az) / len,
              nz = -(bx - ax) / len;
            if (!nearRoad((ax + bx) / 2 + nx * 6, (az + bz) / 2 + nz * 6, 3)) continue;
            detail(parts, (ax + bx) / 2 - nx * 1.2, top, (az + bz) / 2 - nz * 1.2, Math.atan2(nx, nz), DETAIL.billboard, 1);
            break;
          }
        // terraços: aparelhos de ar condicionado, antenas e depósitos
        const n = Math.min(7, Math.floor(area / 70) + 1);
        for (let k = 0; k < n; k++) {
          const p = outer[Math.floor(rnd(b.id, 80 + k) * outer.length)];
          const t = 0.2 + rnd(b.id, 90 + k) * 0.6;
          const x = p[0] + (cx - p[0]) * t,
            z = p[1] + (cz - p[1]) * t;
          if (!pointInRing(x, z, outer)) continue;
          const r = rnd(b.id, 110 + k);
          detail(parts, x, top, z, rnd(b.id, 120 + k) * Math.PI * 2, r < 0.6 ? DETAIL.aircon : r < 0.8 ? DETAIL.antenna : DETAIL.tank, 1);
        }
      }
    }
    parts.solids.push({ bottom, top: top + (st.spire || (st.hip ? 2 : 0)), pts: Float32Array.from(outer.flat().map((v, k) => v - (k % 2 ? parts.oz : parts.ox))) });
    made++;
  }
  // muralhas e muros
  for (const w of walls) {
    for (let i = 0; i + 1 < w.pts.length; i++) {
      const [ax, az] = w.pts[i],
        [bx, bz] = w.pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.3) continue;
      const mx = (ax + bx) / 2,
        mz = (az + bz) / 2;
      const parts = chunks.at(mx, mz);
      if (!parts) continue;
      const g = Math.min(terrain.at(ax, az), terrain.at(bx, bz), terrain.at(mx, mz));
      // muralhas e muros de suporte do Porto: granito (o reboco claro parecia neve nas margens do Douro)
      const color = w.kind === 'city' ? tint(0xffffff, 0.9) : tint(0xc8c0b4, 1);
      parts.buildings.box(mx, g - 1, mz, bx - ax, bz - az, len + w.thick * 0.5, w.thick, w.height + 1, [...color, CELL.muralha] as const);
      const sx = (-(bz - az) / len) * (w.thick / 2),
        sz = ((bx - ax) / len) * (w.thick / 2);
      parts.solids.push({
        bottom: g - 1,
        top: g + w.height,
        pts: Float32Array.from([ax - sx - parts.ox, az - sz - parts.oz, bx - sx - parts.ox, bz - sz - parts.oz, bx + sx - parts.ox, bz + sz - parts.oz, ax + sx - parts.ox, az + sz - parts.oz])
      });
    }
  }
  return made;
}

export function centroid(r: Ring): [number, number] {
  let a = 0,
    x = 0,
    z = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const f = r[j][0] * r[i][1] - r[i][0] * r[j][1];
    a += f;
    x += (r[j][0] + r[i][0]) * f;
    z += (r[j][1] + r[i][1]) * f;
  }
  if (Math.abs(a) < 1e-9) {
    let sx = 0,
      sz = 0;
    for (const p of r) (sx += p[0]), (sz += p[1]);
    return [sx / r.length, sz / r.length];
  }
  return [x / (3 * a), z / (3 * a)];
}

type MB = import('./mesh.ts').MeshBuilder;

function roofFlat(m: MB, outer: Ring, holes: Ring[], y: number, a: readonly [number, number, number, number]): void {
  const contour = outer.map(([x, z]) => new Vector2(x, z));
  const hv = holes.map(h => h.map(([x, z]) => new Vector2(x, z)));
  let faces: number[][];
  try {
    faces = ShapeUtils.triangulateShape(contour, hv);
  } catch {
    return;
  }
  const all = [...outer, ...holes.flat()];
  const ids = all.map(([x, z]) => m.vert([x, y, z], [0, 1, 0], x / 4, z / 4, a));
  for (const [p, q, r] of faces) m.tri(ids[p], ids[q], ids[r], [0, 1, 0]);
}

/** Quatro águas: cumeeira no eixo maior, inclinação de ~25°. */
/** Mansarda: as águas íngremes de ardósia sobem das paredes até ao contorno recuado, e em cima é plano. */
function roofMansard(m: MB, r: Ring, y: number, height: number, a: readonly [number, number, number, number], inset = height * 0.42): void {
  const n = r.length;
  // o contorno recuado: cada lado desloca-se para dentro e os cantos ficam no cruzamento (mitra)
  const off = r.map((_, i) => {
    const [ax, az] = r[i],
      [bx, bz] = r[(i + 1) % n];
    const l = Math.hypot(bx - ax, bz - az) || 1;
    // o contorno está no sentido positivo: o interior fica à esquerda
    return { nx: -(bz - az) / l, nz: (bx - ax) / l };
  });
  const inner: Ring = r.map((p, i) => {
    const a1 = off[(i + n - 1) % n],
      a2 = off[i];
    let mx = a1.nx + a2.nx,
      mz = a1.nz + a2.nz;
    const ml = Math.hypot(mx, mz) || 1;
    mx /= ml;
    mz /= ml;
    const k = Math.min(2.5, 1 / Math.max(0.3, mx * a2.nx + mz * a2.nz));
    return [p[0] + mx * inset * k, p[1] + mz * inset * k];
  });
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const p0: V3 = [r[i][0], y, r[i][1]],
      p1: V3 = [r[j][0], y, r[j][1]];
    const q1: V3 = [inner[j][0], y + height, inner[j][1]],
      q0: V3 = [inner[i][0], y + height, inner[i][1]];
    const ux = p1[0] - p0[0],
      uz = p1[2] - p0[2];
    const l = Math.hypot(ux, uz) || 1;
    // normal para fora e para cima
    const nn: V3 = [(uz / l) * height, inset, (-ux / l) * height];
    const nl = Math.hypot(nn[0], nn[1], nn[2]);
    m.quad([p0, p1, q1, q0], [nn[0] / nl, nn[1] / nl, nn[2] / nl], [[0, 0], [l / 4, 0], [l / 4, 1], [0, 1]], a);
  }
  roofFlat(m, inner, [], y + height, a);
}

function roofHip(m: MB, r: Ring, y: number, a: readonly [number, number, number, number]): number {
  const e0 = Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]),
    e1 = Math.hypot(r[2][0] - r[1][0], r[2][1] - r[1][1]);
  // q[0]-q[1] e q[2]-q[3] são os lados compridos
  const q = e0 >= e1 ? r : [r[1], r[2], r[3], r[0]];
  const L = Math.max(e0, e1),
    W = Math.min(e0, e1);
  const rise = Math.min(4, (W / 2) * 0.47);
  const mid = (p: [number, number], s: [number, number]): [number, number] => [(p[0] + s[0]) / 2, (p[1] + s[1]) / 2];
  const sa = mid(q[0], q[3]),
    sb = mid(q[1], q[2]); // meio dos lados curtos
  const k = L > W ? W / 2 / L : 0.5;
  const ra: [number, number] = [sa[0] + (sb[0] - sa[0]) * k, sa[1] + (sb[1] - sa[1]) * k];
  const rb: [number, number] = [sb[0] + (sa[0] - sb[0]) * k, sb[1] + (sa[1] - sb[1]) * k];
  const R1: V3 = [ra[0], y + rise, ra[1]],
    R2: V3 = [rb[0], y + rise, rb[1]];
  const c = q.map(([x, z]) => [x, y, z] as V3);
  const faceN = (p: V3, s: V3, t: V3): V3 => {
    const ux = s[0] - p[0],
      uy = s[1] - p[1],
      uz = s[2] - p[2],
      vx = t[0] - p[0],
      vy = t[1] - p[1],
      vz = t[2] - p[2];
    const n: V3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    return n[1] < 0 ? [-n[0], -n[1], -n[2]] : n;
  };
  const uvOf = (p: V3): [number, number] => [p[0] / 4 + p[2] / 9, p[1] / 2 + p[2] / 4];
  // lados compridos (trapézios) e lados curtos (triângulos)
  const trap = (p: V3, s: V3, t: V3, w: V3) => m.quad([p, s, t, w], faceN(p, s, t), [uvOf(p), uvOf(s), uvOf(t), uvOf(w)], a);
  trap(c[0], c[1], R2, R1);
  trap(c[2], c[3], R1, R2);
  for (const [p, s, t] of [
    [c[1], c[2], R2],
    [c[3], c[0], R1]
  ] as [V3, V3, V3][]) {
    const n = faceN(p, s, t);
    const ids = [p, s, t].map(v => m.vert(v, n, uvOf(v)[0], uvOf(v)[1], a));
    m.tri(ids[0], ids[1], ids[2], n);
  }
  return rise;
}

/** Coruchéu (pirâmide) a partir do contorno. */
function roofSpire(m: MB, r: Ring, y: number, height: number, a: readonly [number, number, number, number]): void {
  const [cx, cz] = centroid(r);
  const apex: V3 = [cx, y + height, cz];
  for (let i = 0; i < r.length; i++) {
    const p: V3 = [r[i][0], y, r[i][1]],
      s: V3 = [r[(i + 1) % r.length][0], y, r[(i + 1) % r.length][1]];
    const ex = s[0] - p[0],
      ez = s[2] - p[2];
    const n: V3 = [ez, Math.hypot(ex, ez) * 0.4, -ex];
    const ids = [m.vert(p, n, 0, 0, a), m.vert(s, n, Math.hypot(ex, ez) / 4, 0, a), m.vert(apex, n, Math.hypot(ex, ez) / 8, height / 4, a)];
    m.tri(ids[0], ids[1], ids[2], n);
  }
}
