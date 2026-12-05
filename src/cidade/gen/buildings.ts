/**
 * Os prédios a partir das plantas: paredes com os vãos (o shader desenha as janelas), cornijas, beirais,
 * telhados (quatro águas, mansarda, águas à volta de plantas complicadas, coruchéus, terraços), os pormenores
 * (varandas, letreiros, toldos, chaminés, ar condicionado, antenas, depósitos, outdoors) e a colisão.
 * Corre no gerador (para os testes) e no worker do jogo, que monta os blocos a partir das plantas.
 */
import { ShapeUtils, Vector2 } from 'three';
import { CELL, BAY, FLOOR } from '../data/atlas.ts';
import { DETAIL, type Solid, type BuildingPlan } from '../data/format.ts';

export type { BuildingPlan };
import { MeshBuilder, type V3 } from './mesh.ts';
import { type Ring, ringArea, pointInRing, centroid, rnd, tint, shopBay } from './geom.ts';

type MB = MeshBuilder;

export interface BuildingSink {
  ox: number;
  oz: number;
  buildings: MeshBuilder;
  details: number[];
  solids: Solid[];
}

export function genBuilding(plan: BuildingPlan, parts: BuildingSink): void {
  const { id, outer, holes, cx, cz, area, h, gmin, top, bottom, st, lm } = plan;
  const bayW = lm?.bay || BAY,
    floorH = lm?.floor || FLOOR;
  const streetEdge = (i: number) => ((plan.street[i >> 3] >> (i & 7)) & 1) === 1;
  const detail = (p: BuildingSink, x: number, y: number, z: number, yaw: number, kind: number, size: number) => p.details.push(x - p.ox, y, z - p.oz, yaw, kind, size);
    // portas-janelas com varanda (bit baixo do azul: o shader lê-o)
    const facade = st.cell === CELL.reboco || st.cell === CELL.azulejo || st.cell === CELL.granito;
    const french = facade && rnd(id, 21) < 0.7;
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
        const street = ri === 0 && streetEdge(i);
        const base = 64 * ((id * 31 + i * 7 + ri * 13) % 200) + (street ? 32 : 0);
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
              const r = rnd(id, 100 + i * 37 + k);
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
    // cantarias em relevo: cunhais nas esquinas que dão para a rua e a cinta por cima do rés-do-chão
    if (plan.trim) {
      const tA = (plan.trim === 1 ? [...tint(0xd2cdc2, 1), CELL.cornija] : [...st.color.map(c => Math.min(255, Math.round(c * 1.12 + 18))), CELL.cornija]) as unknown as readonly [number, number, number, number];
      const n = outer.length;
      const yTop = h > 6 ? top - 0.42 : top;
      const corner = (ax: number, az: number, dx: number, dz: number, ox: number, oz: number) => {
        // uma pilastra de 45 cm ao longo da parede (dx, dz), saliente 6 cm para fora (ox, oz)
        const w = 0.45,
          o = 0.06;
        const p0: V3 = [ax + ox * o, bottom, az + oz * o],
          p1: V3 = [ax + dx * w + ox * o, bottom, az + dz * w + oz * o];
        const uv = (l: number, v: number): [number, number] => [l / 2, v / 2];
        m.quad([p0, p1, [p1[0], yTop, p1[2]], [p0[0], yTop, p0[2]]], [ox, 0, oz], [uv(0, 0), uv(w, 0), uv(w, yTop - bottom), uv(0, yTop - bottom)], tA);
        // a face lateral (do lado de dentro da parede, onde a pilastra acaba)
        const q0: V3 = [ax + dx * w, bottom, az + dz * w];
        m.quad([q0, p1, [p1[0], yTop, p1[2]], [q0[0], yTop, q0[2]]], [dx, 0, dz], [uv(0, 0), uv(o, 0), uv(o, yTop - bottom), uv(0, yTop - bottom)], tA);
      };
      for (let i = 0; i < n; i++) {
        if (!streetEdge(i)) continue;
        const [ax, az] = outer[i],
          [bx, bz] = outer[(i + 1) % n];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 2.5) continue;
        const dx = (bx - ax) / len,
          dz = (bz - az) / len;
        const ox = dz,
          oz = -dx;
        // cunhais nas duas pontas (se a esquina for saliente)
        const convex = (k: number) => {
          const [px, pz] = outer[(k + n - 1) % n],
            [cx0, cz0] = outer[k],
            [qx, qz] = outer[(k + 1) % n];
          return (cx0 - px) * (qz - cz0) - (cz0 - pz) * (qx - cx0) > 0;
        };
        if (convex(i)) corner(ax, az, dx, dz, ox, oz);
        if (convex((i + 1) % n)) corner(bx, bz, -dx, -dz, ox, oz);
        // a cinta: 22 cm de altura, saliente 8 cm, com o topo à vista (apanha a luz)
        if (floorsUp >= 2) {
          const y0 = gmin + floorH - 0.02,
            y1 = y0 + 0.22,
            o = 0.08;
          const pa: V3 = [ax + ox * o, y0, az + oz * o],
            pb: V3 = [bx + ox * o, y0, bz + oz * o];
          const uv = (l: number, v: number): [number, number] => [l / 2, v / 2];
          m.quad([pa, pb, [pb[0], y1, pb[2]], [pa[0], y1, pa[2]]], [ox, 0, oz], [uv(0, 0), uv(len, 0), uv(len, 0.22), uv(0, 0.22)], tA);
          m.quad([[pa[0], y1, pa[2]], [pb[0], y1, pb[2]], [bx, y1, bz], [ax, y1, az]], [0, 1, 0], [uv(0, 0), uv(len, 0), uv(len, o), uv(0, o)], tA);
          m.quad([[ax, y0, az], [bx, y0, bz], pb, pa], [0, -1, 0], [uv(0, 0), uv(len, 0), uv(len, o), uv(0, o)], tA);
        }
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
          const p = outer[Math.floor(rnd(id, 40 + k) * outer.length)];
          const t = 0.35 + rnd(id, 50 + k) * 0.2;
          const x = p[0] + (cx - p[0]) * t,
            z = p[1] + (cz - p[1]) * t;
          if (pointInRing(x, z, outer)) detail(parts, x, top, z, rnd(id, 60 + k) * Math.PI, DETAIL.chimney, ridge + 0.9 + rnd(id, 70 + k) * 0.6);
        }
      } else if (st.cell === CELL.tijolo) {
        // casas das favelas: a caixa d'água azul na laje (tamanho 2 = a azul)
        if (rnd(id, 140) < 0.85) {
          const p = outer[Math.floor(rnd(id, 141) * outer.length)];
          const t = 0.35 + rnd(id, 142) * 0.3;
          const x = p[0] + (cx - p[0]) * t,
            z = p[1] + (cz - p[1]) * t;
          if (pointInRing(x, z, outer)) detail(parts, x, top, z, 0, DETAIL.tank, 2);
        }
      } else if (st.roof === CELL.terraco && area > 40) {
        // um outdoor no terraço de alguns prédios baixos, virado para a rua
        if (h < 24 && rnd(id, 130) < 0.1)
          for (let i = 0; i < outer.length; i++) {
            const [ax, az] = outer[i],
              [bx, bz] = outer[(i + 1) % outer.length];
            const len = Math.hypot(bx - ax, bz - az);
            if (len < 5) continue;
            const nx = (bz - az) / len,
              nz = -(bx - ax) / len;
            if (!streetEdge(i)) continue;
            detail(parts, (ax + bx) / 2 - nx * 1.2, top, (az + bz) / 2 - nz * 1.2, Math.atan2(nx, nz), DETAIL.billboard, 1);
            break;
          }
        // terraços: aparelhos de ar condicionado, antenas e depósitos
        const n = Math.min(7, Math.floor(area / 70) + 1);
        for (let k = 0; k < n; k++) {
          const p = outer[Math.floor(rnd(id, 80 + k) * outer.length)];
          const t = 0.2 + rnd(id, 90 + k) * 0.6;
          const x = p[0] + (cx - p[0]) * t,
            z = p[1] + (cz - p[1]) * t;
          if (!pointInRing(x, z, outer)) continue;
          const r = rnd(id, 110 + k);
          detail(parts, x, top, z, rnd(id, 120 + k) * Math.PI * 2, r < 0.6 ? DETAIL.aircon : r < 0.8 ? DETAIL.antenna : DETAIL.tank, 1);
        }
      }
    }
    parts.solids.push({ bottom, top: top + (st.spire || (st.hip ? 2 : 0)), pts: Float32Array.from(outer.flat().map((v, k) => v - (k % 2 ? parts.oz : parts.ox))) });
}

/** Contorno deslocado d metros (para fora se d > 0), com os cantos em mitra. */
export function offsetRing(r: Ring, d: number): Ring {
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

export function isConvex(r: Ring): boolean {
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
