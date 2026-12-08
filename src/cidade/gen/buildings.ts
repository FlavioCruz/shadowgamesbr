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
import { facadeCode, facadeWall, floorsWithWindows, openingOf, apartmentCell, type FacadeBuilding } from './facade.ts';

type MB = MeshBuilder;

export interface BuildingSink {
  ox: number;
  oz: number;
  buildings: MeshBuilder;
  details: number[];
  /** As peças das fachadas em relevo (gen/facade.ts, PIECE números cada). */
  facade: number[];
  solids: Solid[];
}

export function genBuilding(plan: BuildingPlan, parts: BuildingSink): void {
  const { id, outer, holes, cx, cz, area, h, gmin, top, bottom, st, lm } = plan;
  // na encosta, o rés-do-chão fica no chão do prédio (top - h) e por baixo dele há um soco de pedra (o embasamento):
  // a fachada (janelas, portas, lojas, varandas) conta os andares a partir dele
  const floor0 = top - h;
  const steep = !lm?.bowl && floor0 - gmin > 0.8 && bottom < gmin;
  const g0 = steep ? floor0 : gmin;
  const bayW = lm?.bay || BAY,
    floorH = lm?.floor || FLOOR;
  const streetEdge = (i: number) => ((plan.street[i >> 3] >> (i & 7)) & 1) === 1;
  // paredes meeiras (encostadas a outro prédio): empenas cegas
  const partyEdge = (i: number) => !!plan.party && ((plan.party[i >> 3] >> (i & 7)) & 1) === 1;
  const detail = (p: BuildingSink, x: number, y: number, z: number, yaw: number, kind: number, size: number) => p.details.push(x - p.ox, y, z - p.oz, yaw, kind, size);
    // portas-janelas com varanda (bit baixo do azul: o shader lê-o)
    const facade = st.cell === CELL.reboco || st.cell === CELL.azulejo || st.cell === CELL.granito;
    const french = facade && rnd(id, 21) < 0.7;
    const blue = (st.color[2] & ~1) | (french ? 1 : 0);
    // o rés-do-chão comercial (o pipeline marca-o no bit 4 do trim): o shader lê-o no bit baixo do verde
    const shopsAll = (plan.trim & 16) !== 0;
    const green = (st.color[1] & ~1) | (shopsAll ? 1 : 0);
    const wallA = [st.color[0], green, blue, st.cell] as const;
    const blankA = [st.color[0], green, blue, st.cell + 128] as const;
    const code = facadeCode(id);
    // os andares com janela inteira; acima, até ao topo, a parede é lisa (sem meias janelas debaixo do beiral)
    const winTop = st.cell === CELL.tijolo ? 2.2 : apartmentCell(st.cell) ? 2.5 : 2.7;
    const floorsW = floorsWithWindows(g0, top, floorH, winTop);
    const yWin = Math.min(top, g0 + floorsW * floorH);
    const floorsUp = Math.floor((top - g0) / floorH);
    const surround = (plan.trim >> 2) & 3;
    // sobre pilotis (bit 5 do trim): o rés-do-chão aberto, com colunas, o átrio de vidro recuado e a laje por cima
    const pilotis = (plan.trim & 32) !== 0 && !lm && !steep && apartmentCell(st.cell) && top - g0 > floorH * 3;
    const pf = g0 + floorH;
    const kitB: FacadeBuilding = { id, cell: st.cell, code, french, gmin: g0, floorH, floors: floorsW, surround, color: st.color, shops: shopsAll, pilotis, ac: (plan.trim & 64) !== 0 };
    const kits = !lm && (surround > 0 || apartmentCell(st.cell) || st.cell === CELL.vidro || st.cell === CELL.moderno);
    const shopSign = facade || apartmentCell(st.cell) || shopsAll;
    const m = parts.buildings;
    // os marcos de forma própria (lm.bowl < 0): o tronco de cone da Catedral do Rio, o poliedro da Casa da Música
    if (lm && lm.bowl < 0) {
      if (lm.bowl <= -2) grandstand(m, outer, -lm.bowl - 2, bottom, gmin, top, wallA, blankA);
      else if (lm.bowl <= -1) facetedSolid(m, id, outer, bottom, gmin, top, [236, 234, 226, blankA[3]] as const, [170, 186, 196, CELL.vidro] as const);
      else taperedSolid(m, id, outer, bottom, gmin, top, -lm.bowl, wallA, floorH);
      parts.solids.push({ bottom, top, pts: Float32Array.from(outer.flat().map((v, k) => v - (k % 2 ? parts.oz : parts.ox))) });
      return;
    }
    // paredes
    for (const [ri, ring] of [outer, ...holes].entries()) {
      for (let i = 0; i < ring.length; i++) {
        const [ax, az] = ring[i],
          [bx, bz] = ring[(i + 1) % ring.length];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 0.01) continue;
        const n: V3 = [bz - az, 0, -(bx - ax)];
        // rés-do-chão a partir da rua de baixo; o andar fica inteiro (o shader desenha a porta embaixo)
        const v0 = (bottom - g0) / floorH,
          v1 = (top - g0) / floorH;
        // cada parede tem um número inteiro de vãos (as janelas ficam centradas e nunca dobram a esquina);
        // as paredes curtas ficam com u < 0,28: só parede, sem janela
        const bays = Math.round(len / bayW);
        // o u começa num número que identifica a parede (o shader tira daí as lojas) e, se a parede dá para
        // a rua, com +32 (lá as varandas são de verdade, com laje e grade)
        const nl = Math.hypot(n[0], n[2]) || 1;
        const nx = n[0] / nl,
          nz = n[2] / nl;
        const party = ri === 0 && partyEdge(i);
        const street = ri === 0 && streetEdge(i) && !party;
        const base = 64 * ((id * 31 + i * 7 + ri * 13) % 200) + (street ? 32 : 0);
        const u = base,
          u1 = base + (bays >= 1 ? bays : Math.min(len / bayW, 0.28));
        if (street && bays >= 1 && floorsUp >= 1 && !lm) {
          const yaw = Math.atan2(nx, nz);
          const bayLen = len / bays;
          const proud = kits ? 0.15 : 0.02;
          for (let k = 0; k < bays; k++) {
            const t = (k + 0.5) / bays;
            const x = ax + (bx - ax) * t,
              z = az + (bz - az) * t;
            // varandas de sacada nos andares de cima
            if (french && st.cell !== CELL.vidro)
              for (let fl = 1; fl < floorsW; fl++) if (g0 + fl * floorH + 2.7 < top - 0.5) detail(parts, x, g0 + fl * floorH + 0.05, z, yaw, DETAIL.balcony, Math.min(2.1, bayLen * 0.58));
            // lojas no rés-do-chão: letreiro por cima da montra e, em algumas, um toldo
            if ((shopsAll || shopBay(base + k)) && shopSign && !pilotis) {
              const r = rnd(id, 100 + i * 37 + k);
              // nas ruas de comércio, os letreiros grandes (2,6 vezes mais altos: +100 no tamanho), como nos subúrbios do Rio
              if (r < (shopsAll ? 0.88 : 0.65)) detail(parts, x + nx * proud, g0 + 2.83, z + nz * proud, yaw, DETAIL.sign, bayLen * 0.78 + (shopsAll && rnd(id, 300 + i * 37 + k) < 0.6 ? 100 : 0));
              if (r > (shopsAll ? 0.45 : 0.55)) detail(parts, x + nx * (proud - 0.02), g0 + 3.25, z + nz * (proud - 0.02), yaw, DETAIL.awning, bayLen * 0.82);
            }
          }
        }
        const quadWall = (y0: number, y1: number, a: readonly [number, number, number, number]) => {
          if (y1 - y0 < 0.01) return;
          const va = (y0 - g0) / floorH,
            vb = (y1 - g0) / floorH;
          m.quad(
            [
              [ax, y0, az],
              [bx, y0, bz],
              [bx, y1, bz],
              [ax, y1, az]
            ],
            n,
            [
              [u, va],
              [u1, va],
              [u1, vb],
              [u, vb]
            ],
            a
          );
        };
        m.tag = code;
        // o embasamento de pedra debaixo do rés-do-chão; acima de 3 m, em dois degraus (o de baixo sai 25 cm)
        const wallFrom = steep ? g0 : pilotis && ri === 0 && !party ? pf : bottom;
        if (steep) {
          const stone = [176, 168, 156, CELL.granito + 128] as const;
          const tall = g0 - gmin > 3;
          const mid = tall ? gmin + (g0 - gmin) * 0.5 : bottom;
          if (tall) {
            const o = 0.25;
            const pa: V3 = [ax + nx * o, bottom, az + nz * o],
              pb: V3 = [bx + nx * o, bottom, bz + nz * o];
            m.quad([pa, pb, [pb[0], mid, pb[2]], [pa[0], mid, pa[2]]], n, [[0, 0], [len / 2, 0], [len / 2, (mid - bottom) / 2], [0, (mid - bottom) / 2]], stone);
            m.quad([[pa[0], mid, pa[2]], [pb[0], mid, pb[2]], [bx, mid, bz], [ax, mid, az]], [0, 1, 0], [[0, 0], [len / 2, 0], [len / 2, 0.1], [0, 0.1]], stone);
          }
          quadWall(mid, g0, stone);
        }
        if (party) quadWall(wallFrom, top, blankA);
        else {
          quadWall(wallFrom, Math.max(wallFrom, yWin), wallA);
          quadWall(Math.max(wallFrom, yWin), top, blankA);
        }
        m.tag = 0;
        void v0;
        void v1;
        // as peças em relevo (molduras, peitoris, lojas, varandas) e o soco de pedra junto ao passeio
        if (kits && ri === 0 && !party && bays >= 1) {
          const dx = (bx - ax) / len,
            dz = (bz - az) / len;
          facadeWall(kitB, { ax, az, dx, dz, nx, nz, bays, bayLen: len / bays, base, street }, parts.facade, parts.ox, parts.oz);
          if (street && !pilotis && (facade || apartmentCell(st.cell)) && bottom < g0 + 0.3) plinth(m, kitB, ax, az, dx, dz, nx, nz, bays, len / bays, base, surround === 1 || st.cell === CELL.granito);
        }
      }
    }
    // as partes que começam no ar (passadiços entre prédios, coberturas, andares em balanço: o min_height do OSM): a face
    // de baixo; sem ela, vistas de baixo só se viam as paredes, como barras soltas no céu
    // (as coberturas grandes de vidro, o pipeline marca-as com o telhado de vidro e as paredes de betão: vidro também por
    // baixo, como nas gares e no aeroporto; antes eram betão cinzento visto de baixo)
    const glassCanopy = st.roof === CELL.vidro && st.cell === CELL.betao;
    if (!pilotis && bottom > gmin + 2) slabUnder(m, outer, bottom, glassCanopy ? [...st.roofColor, CELL.vidro] : [212, 208, 200, CELL.betao], holes);
    // os pilotis: a laje do primeiro andar vista de baixo, o átrio de vidro recuado 2,4 m e as colunas de betão nos cantos
    // e a cada ~5 m (o prédio de apartamentos do Rio dos anos 50 a 80)
    if (pilotis) {
      const concrete = [212, 208, 200, CELL.betao] as const;
      slabUnder(m, outer, pf, concrete);
      const core = offsetRing(outer, -2.4);
      if (Math.abs(ringArea(core)) > 25 && Math.sign(ringArea(core)) === Math.sign(ringArea(outer)))
        for (let i = 0; i < core.length; i++) {
          const [ax, az] = core[i],
            [bx, bz] = core[(i + 1) % core.length];
          const len = Math.hypot(bx - ax, bz - az);
          if (len < 0.3) continue;
          m.quad(
            [
              [ax, g0, az],
              [bx, g0, bz],
              [bx, pf, bz],
              [ax, pf, az]
            ],
            [(bz - az) / len, 0, -(bx - ax) / len],
            [
              [0, 0],
              [len / BAY, 0],
              [len / BAY, 1],
              [0, 1]
            ],
            [186, 200, 210, CELL.vidro]
          );
        }
      const inset = offsetRing(outer, -0.35);
      for (let i = 0; i < outer.length; i++) {
        const [ax, az] = inset[i],
          [bx, bz] = inset[(i + 1) % inset.length];
        const len = Math.hypot(bx - ax, bz - az);
        const steps = Math.max(1, Math.round(len / 5));
        for (let k = 0; k < steps; k++) {
          const t = k / steps;
          m.box(ax + (bx - ax) * t, g0 - 0.2, az + (bz - az) * t, bx - ax || 1, bz - az, 0.42, 0.42, pf - g0 + 0.2, concrete);
        }
      }
    }
    // cornija de pedra por baixo do beiral, em três degraus (faz linhas de sombra no alto da fachada)
    if (h > 6 && st.cell !== CELL.vidro && st.cell !== CELL.moderno && st.cell !== CELL.tijolo && !apartmentCell(st.cell) && !st.spire) {
      const cA = [...tint(0xd8d2c4, 1), CELL.cornija] as const;
      const steps: [number, number, number][] = [
        [0.06, top - 0.46, top - 0.3],
        [0.2, top - 0.3, top - 0.12],
        [0.34, top - 0.12, top]
      ];
      let prev = outer;
      for (const [out, y0, y1] of steps) {
        const ring = offsetRing(outer, out);
        for (let i = 0; i < outer.length; i++) {
          if (partyEdge(i)) continue;
          const j = (i + 1) % outer.length;
          const len = Math.hypot(outer[j][0] - outer[i][0], outer[j][1] - outer[i][1]);
          if (len < 0.3) continue;
          const nx = (outer[j][1] - outer[i][1]) / len,
            nz = -(outer[j][0] - outer[i][0]) / len;
          const uv = (l: number, v: number): [number, number] => [l / 4, v / 4];
          m.quad([[ring[i][0], y0, ring[i][1]], [ring[j][0], y0, ring[j][1]], [ring[j][0], y1, ring[j][1]], [ring[i][0], y1, ring[i][1]]], [nx, 0, nz], [uv(0, 0), uv(len, 0), uv(len, (y1 - y0)), uv(0, (y1 - y0))], cA);
          // a face de baixo (vê-se da rua)
          m.quad([[prev[i][0], y0, prev[i][1]], [prev[j][0], y0, prev[j][1]], [ring[j][0], y0, ring[j][1]], [ring[i][0], y0, ring[i][1]]], [0, -1, 0], [uv(0, 0), uv(len, 0), uv(len, out), uv(0, out)], cA);
        }
        prev = ring;
      }
      // o topo do último degrau (quando o telhado não cobre: terraços)
      if (st.roof !== CELL.telha)
        for (let i = 0; i < outer.length; i++) {
          if (partyEdge(i)) continue;
          const j = (i + 1) % outer.length;
          m.quad([[outer[i][0], top, outer[i][1]], [outer[j][0], top, outer[j][1]], [prev[j][0], top, prev[j][1]], [prev[i][0], top, prev[i][1]]], [0, 1, 0], [[0, 0], [1, 0], [1, 0.1], [0, 0.1]], cA);
        }
    }
    // cantarias em relevo: cunhais nas esquinas que dão para a rua e a cinta por cima do rés-do-chão
    const quoin = plan.trim & 3;
    if (quoin) {
      const tA = (quoin === 1 ? [...tint(0xd2cdc2, 1), CELL.cornija] : [...st.color.map(c => Math.min(255, Math.round(c * 1.12 + 18))), CELL.cornija]) as unknown as readonly [number, number, number, number];
      const n = outer.length;
      const yTop = h > 6 ? top - 0.46 : top;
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
        if (!streetEdge(i) || partyEdge(i)) continue;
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
          const y0 = g0 + floorH - 0.02,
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
    // fibrocimento ondulado: águas baixas, beiral curto
    const fibro = st.roof === CELL.fibro;
    const pitched = tiled || fibro;
    // o beiral: o telhado de telha sai 30 cm da parede (e vê-se o lado de baixo)
    const eave = pitched && !lm && !st.spire && !holes.length ? offsetRing(outer, fibro ? 0.22 : 0.32) : outer;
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
    // a cobertura dos estádios é de membrana branca
    if (lm?.bowl) stadiumBowl(m, outer, top, gmin, lm.bowl, [240, 240, 236, CELL.terraco] as const, [...st.color, CELL.betao] as const);
    else if (lm?.mansard) roofMansard(m, outer, top, lm.mansard, [...tint(0xffffff, 0.9), CELL.ardosia] as const);
    else if (st.spire > 0) roofSpire(m, outer, top, st.spire, [...st.roofColor, st.spireCell] as const);
    else if (st.spire < 0) roofDome(m, outer, top, -st.spire, [...st.roofColor, st.spireCell] as const);
    else if (st.hip && !holes.length && eave.length === 4 && isConvex(eave)) {
      ridge = roofHip(m, eave, top, roofA, fibro ? 0.2 : 0.47);
      // trapeiras nos lados compridos que dão para a rua, por cima de cada vão (casas antigas de telha)
      if (tiled && !lm && facade && h >= 8.5 && rnd(id, 180) < 0.55) {
        const e = [0, 1].map(i => Math.hypot(eave[i + 1][0] - eave[i][0], eave[i + 1][1] - eave[i][1]));
        const W = Math.min(e[0], e[1]);
        const k = ridge / (W / 2);
        const back = Math.min(4, W / 2 - 0.92 - 0.15);
        if (ridge - 0.92 * k > 1.55 && back > 1.5)
          for (let i = 0; i < 4; i++) {
            if (!streetEdge(i) || partyEdge(i)) continue;
            const [ax, az] = outer[i],
              [bx, bz] = outer[(i + 1) % 4];
            const len = Math.hypot(bx - ax, bz - az);
            if (len < W * 0.9 + 0.64 || len < 5) continue; // só os lados compridos
            const nx = (bz - az) / len,
              nz = -(bx - ax) / len;
            const bays = Math.round(len / bayW);
            for (let b = 0; b < bays; b++) {
              const t = (b + 0.5) / bays;
              if (t * len < 1.6 || (1 - t) * len < 1.6) continue;
              detail(parts, ax + (bx - ax) * t - nx * 0.6, top + 0.92 * k, az + (bz - az) * t - nz * 0.6, Math.atan2(nx, nz), DETAIL.dormer, back);
            }
          }
      }
    }
    else if (pitched && !holes.length && eave.length === 4 && isConvex(eave) && Math.abs(ringArea(eave)) >= 500) {
      // os telhados grandes retangulares: naves paralelas, cada uma com a sua cumeeira ao longo do lado comprido (as caves
      // de Gaia, os armazéns antigos); de cima eram uma laje cor de telha
      ridge = roofNaves(m, eave, top, roofA, blankA, fibro ? 0.22 : 0.45);
    } else if (pitched && !holes.length) {
      // plantas complicadas: águas de telha à volta e o topo plano (de baixo parece um telhado inteiro)
      let per = 0;
      for (let i = 0; i < eave.length; i++) per += Math.hypot(eave[(i + 1) % eave.length][0] - eave[i][0], eave[(i + 1) % eave.length][1] - eave[i][1]);
      const inset = Math.min(2.4, Math.max(0.8, (0.45 * Math.abs(ringArea(eave))) / (per / 2)));
      ridge = inset * (fibro ? 0.22 : 0.55);
      roofMansard(m, eave, top, ridge, roofA, inset);
    } else {
      roofFlat(m, outer, holes, top, roofA);
      // platibanda à volta do terraço (nas favelas, às vezes só o começo de uma parede)
      if (!lm && !st.spire && st.roof === CELL.terraco) {
        const ph =
          st.cell === CELL.tijolo ? (rnd(id, 160) < 0.45 ? 0 : 0.25 + rnd(id, 161) * 0.7) : st.cell === CELL.industrial ? 0.6 : apartmentCell(st.cell) || st.cell === CELL.moderno || st.cell === CELL.vidro ? 1.1 : 0.9;
        if (ph > 0) parapet(m, outer, top, ph, blankA, [...tint(0xcfcac0, 1), CELL.cornija] as const, partyEdge);
        // casa das máquinas do elevador (e, no Rio, a caixa d'água por cima) nos prédios altos
        if (h > 15 && area > 120 && !holes.length && pointInRing(cx, cz, outer)) {
          let best = 0,
            dir: [number, number] = [1, 0];
          for (let i = 0; i < outer.length; i++) {
            const j = (i + 1) % outer.length;
            const l = Math.hypot(outer[j][0] - outer[i][0], outer[j][1] - outer[i][1]);
            if (l > best) (best = l), (dir = [outer[j][0] - outer[i][0], outer[j][1] - outer[i][1]]);
          }
          const L = 3.6 + rnd(id, 170) * 2.4,
            W = 3 + rnd(id, 171) * 1.4,
            H = 2.6 + rnd(id, 172) * 0.8;
          const ok = [-1, 1].every(a => [-1, 1].every(b => pointInRing(cx + (dir[0] / best) * a * L * 0.6 - (dir[1] / best) * b * W * 0.6, cz + (dir[1] / best) * a * L * 0.6 + (dir[0] / best) * b * W * 0.6, outer)));
          if (ok) {
            m.box(cx, top, cz, dir[0], dir[1], L, W, H, blankA);
            if (apartmentCell(st.cell) || rnd(id, 173) < 0.4) m.box(cx + (dir[0] / best) * L * 0.18, top + H, cz + (dir[1] / best) * L * 0.18, dir[0], dir[1], L * 0.55, W * 0.9, 1.6, blankA);
          }
        }
      }
    }
    // a cúpula da esquina (os prédios altos do centro histórico do Porto com ardósia: a Avenida dos Aliados, Sá da
    // Bandeira): uma torre redonda no canto que dá para duas ruas, com o tambor de janelas, a cornija, a cúpula de
    // ardósia e a lanterna (os pares da Avenida dos Aliados: "prédios sem as cúpulas")
    if (!lm && !st.spire && st.roof === CELL.ardosia && h >= 16 && !holes.length && rnd(id, 230) < 0.85) cornerCupola(m, plan, streetEdge, g0, floorH, wallA, [...st.roofColor, CELL.ardosia] as const);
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
        // casas das favelas: o "puxadinho" (mais um quarto em cima de parte da laje) ou os ferros de espera
        // nos cantos (a obra continua um dia), e a caixa d'água azul (tamanho 2 = a azul)
        let best = 0,
          bi = 0;
        for (let i = 0; i < outer.length; i++) {
          const l = Math.hypot(outer[(i + 1) % outer.length][0] - outer[i][0], outer[(i + 1) % outer.length][1] - outer[i][1]);
          if (l > best) (best = l), (bi = i);
        }
        const [ax, az] = outer[bi],
          [bx, bz] = outer[(bi + 1) % outer.length];
        const dx = (bx - ax) / (best || 1),
          dz = (bz - az) / (best || 1);
        const ix = -dz,
          iz = dx; // para dentro (contorno positivo)
        const r = rnd(id, 145);
        if (r < 0.45 && area > 20 && best > 4) {
          const L = best * (0.45 + rnd(id, 146) * 0.3),
            W = Math.min(4.5, Math.sqrt(area) * (0.5 + rnd(id, 147) * 0.25));
          const t0 = rnd(id, 148) < 0.5 ? 0.3 : best - L - 0.3;
          const c0x = ax + dx * (t0 + L / 2) + ix * (W / 2 + 0.25),
            c0z = az + dz * (t0 + L / 2) + iz * (W / 2 + 0.25);
          const corners = [-1, 1].flatMap(a => [-1, 1].map(b => [c0x + dx * a * L * 0.5 + ix * b * W * 0.5, c0z + dz * a * L * 0.5 + iz * b * W * 0.5]));
          if (corners.every(([x, z]) => pointInRing(x, z, outer))) {
            const ph = 2.5 + rnd(id, 149) * 0.4;
            m.box(c0x, top, c0z, dx, dz, L, W, ph, wallA);
            detail(parts, c0x + ix * W * 0.1, top + ph, c0z + iz * W * 0.1, 0, DETAIL.tank, 2);
          }
        } else if (r < 0.8)
          for (let i = 0; i < outer.length; i++) {
            const [px, pz] = outer[i];
            const [qx, qz] = outer[(i + 1) % outer.length];
            const l = Math.hypot(qx - px, qz - pz);
            if (l < 2) continue;
            // um pouco para dentro do canto
            const [nx2, nz2] = [-(qz - pz) / l, (qx - px) / l];
            detail(parts, px + ((qx - px) / l) * 0.2 + nx2 * 0.2, top, pz + ((qz - pz) / l) * 0.2 + nz2 * 0.2, rnd(id, 160 + i), DETAIL.rebar, 0.5 + rnd(id, 170 + i) * 0.7);
          }
        if (rnd(id, 140) < 0.85 && r >= 0.45) {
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
        rooftopExtras(parts, id, outer, holes, cx, cz, top, h, area, st.cell, detail);
      }
    }
    // sobre pilotis, passa-se por baixo (a colisão começa na laje)
    parts.solids.push({ bottom: pilotis ? pf - 0.2 : bottom, top: top + (Math.abs(st.spire) || (st.hip ? 2 : 0)), pts: Float32Array.from(outer.flat().map((v, k) => v - (k % 2 ? parts.oz : parts.ox))) });
}

type Attr = readonly [number, number, number, number];

/**
 * Bancada em degraus (o Sambódromo, as bancadas dos estádios): na caixa da planta orientada pelo lado da frente, os
 * degraus sobem de 1,5 m na frente até ao topo atrás (0,9 m de piso cada), com o muro de trás e os lados a toda a
 * altura.
 */
function grandstand(m: MB, outer: Ring, front: number, bottom: number, gmin: number, top: number, wall: Attr, blank: Attr): void {
  const [ax, az] = outer[front],
    [bx, bz] = outer[(front + 1) % outer.length];
  const L = Math.hypot(bx - ax, bz - az) || 1;
  const ux = (bx - ax) / L,
    uz = (bz - az) / L;
  // para dentro (o contorno está no sentido positivo: o interior fica à esquerda do lado)
  const ix = -uz,
    iz = ux;
  let s0 = Infinity,
    s1 = -Infinity,
    d1 = 0;
  for (const [x, z] of outer) {
    const s = (x - ax) * ux + (z - az) * uz,
      d = (x - ax) * ix + (z - az) * iz;
    (s0 = Math.min(s0, s)), (s1 = Math.max(s1, s)), (d1 = Math.max(d1, d));
  }
  if (d1 < 2 || s1 - s0 < 2) return;
  const W = s1 - s0,
    sm = (s0 + s1) / 2;
  const front0 = gmin + 1.5;
  const n = Math.max(1, Math.min(60, Math.round(d1 / 0.9)));
  for (let k = 0; k < n; k++) {
    const dA = (k * d1) / n;
    const depth = d1 - dA;
    const y1 = front0 + ((top - front0) * (k + 1)) / n;
    const cx = ax + ux * sm + ix * (dA + depth / 2),
      cz = az + uz * sm + iz * (dA + depth / 2);
    // a caixa de cada degrau vai do piso dele até ao muro de trás (o de baixo começa no chão)
    const y0 = k === 0 ? bottom : front0 + ((top - front0) * k) / n;
    m.box(cx, y0, cz, ux, uz, W, depth, y1 - y0, k % 2 ? blank : wall);
  }
  // por trás (o lado da rua): a estrutura de betão à vista (as nervuras a cada 7,5 m e duas vigas ao comprido), as
  // arcadas escuras do corredor por baixo e os mastros dos holofotes a cada 60 m (o par do Sambódromo: "uma caixa")
  if (W < 20 || top - gmin < 8) return;
  const back = (s: number, out: number): [number, number] => [ax + ux * s + ix * (d1 + out), az + uz * s + iz * (d1 + out)];
  const dark: Attr = [46, 46, 50, blank[3]];
  const steel: Attr = [150, 152, 156, blank[3]];
  // (as nervuras e as vigas um pouco mais claras que a parede: da cor dela quase não se viam)
  const rib: Attr = [Math.min(255, Math.round(wall[0] * 1.2)), Math.min(255, Math.round(wall[1] * 1.2)), Math.min(255, Math.round(wall[2] * 1.2)), wall[3]];
  for (let s = s0 + 3.75; s < s1 - 0.5; s += 7.5) {
    const [x, z] = back(s, 0.3);
    m.box(x, gmin - 0.5, z, ux, uz, 0.9, 0.6, top - gmin + 0.5, rib);
  }
  for (const f of [0.36, 0.7]) {
    const [x, z] = back(sm, 0.15);
    m.box(x, gmin + (top - gmin) * f, z, ux, uz, W, 0.3, 0.7, rib);
  }
  for (let s = s0 + 3.75; s + 7.5 < s1; s += 7.5) {
    const [x, z] = back(s + 3.75, 0.03);
    m.box(x, gmin, z, ux, uz, 5.6, 0.06, Math.min(4.2, (top - gmin) * 0.3), dark);
  }
  for (let s = s0 + 20; s < s1 - 10; s += 60) {
    const [x, z] = back(s, 4);
    const H = top - gmin + 16;
    m.box(x, gmin - 0.5, z, ux, uz, 0.7, 0.7, H + 0.5, steel);
    m.box(x - ix * 0.6, gmin + H - 0.4, z - iz * 0.6, ux, uz, 4.2, 0.5, 2.2, [236, 236, 228, blank[3]]);
  }
}

/**
 * A vida nos terraços: filas de painéis solares (nos armazéns, um terço; nas casas e prédios baixos, alguns) e a
 * piscina na cobertura de parte dos prédios de apartamentos altos (ao lado da casa das máquinas). Cada peça só entra
 * se os cantos ficam dentro da planta.
 */
function rooftopExtras(
  parts: BuildingSink,
  id: number,
  outer: Ring,
  holes: Ring[],
  cx: number,
  cz: number,
  top: number,
  h: number,
  area: number,
  cell: number,
  detail: (p: BuildingSink, x: number, y: number, z: number, yaw: number, kind: number, size: number) => void
): void {
  if (holes.length || !pointInRing(cx, cz, outer)) return;
  // o lado mais comprido dá a direção das filas
  let best = 0,
    dx = 1,
    dz = 0;
  for (let i = 0; i < outer.length; i++) {
    const j = (i + 1) % outer.length;
    const l = Math.hypot(outer[j][0] - outer[i][0], outer[j][1] - outer[i][1]);
    if (l > best) (best = l), (dx = (outer[j][0] - outer[i][0]) / l), (dz = (outer[j][1] - outer[i][1]) / l);
  }
  const px = -dz,
    pz = dx;
  // a meia extensão da planta ao longo das filas e de través
  let ea = 0,
    eb = 0;
  for (const [x, z] of outer) (ea = Math.max(ea, Math.abs((x - cx) * dx + (z - cz) * dz))), (eb = Math.max(eb, Math.abs((x - cx) * px + (z - cz) * pz)));
  const inside = (x: number, z: number) => pointInRing(x, z, outer);
  const yaw = Math.atan2(-dz, dx);
  const solarShare = cell === CELL.industrial ? 0.35 : h < 14 ? 0.08 : 0;
  if (area > 80 && rnd(id, 200) < solarShare) {
    const L = Math.min(40, ea * 1.5);
    const rows = Math.min(12, Math.floor((eb * 1.4) / 2.6));
    for (let k = 0; k < rows; k++) {
      const o = (k - (rows - 1) / 2) * 2.6;
      const x = cx + px * o,
        z = cz + pz * o;
      const hx = dx * (L / 2 + 0.4),
        hz = dz * (L / 2 + 0.4);
      if (L < 2 || !inside(x - hx + px, z - hz + pz) || !inside(x + hx + px, z + hz + pz) || !inside(x - hx - px, z - hz - pz) || !inside(x + hx - px, z + hz - pz)) continue;
      detail(parts, x, top, z, yaw, DETAIL.solar, L);
    }
  }
  if (apartmentCell(cell) && h > 20 && area > 250 && rnd(id, 210) < 0.25) {
    const size = 5 + rnd(id, 211) * 5;
    for (const side of [1, -1]) {
      const off = side * (4.5 + size / 2);
      const x = cx + dx * off,
        z = cz + dz * off;
      const a = size / 2 + 0.6,
        b = size / 4 + 0.6;
      if (![-1, 1].every(s => [-1, 1].every(t => inside(x + dx * a * s + px * b * t, z + dz * a * s + pz * b * t)))) continue;
      detail(parts, x, top, z, yaw, DETAIL.pool, size);
      break;
    }
  }
}

/** A normal de fora de uma face com a base p→q (no sentido do contorno) e r por cima. */
function faceNormal(p: V3, q: V3, r: V3): V3 {
  const ax = r[0] - p[0],
    ay = r[1] - p[1],
    az = r[2] - p[2];
  const bx = q[0] - p[0],
    by = q[1] - p[1],
    bz = q[2] - p[2];
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

/** Triângulo de faces planas (vértices próprios, a normal da face). */
function flatTri(m: MB, p: V3, q: V3, r: V3, n: V3, uv: [number, number][], a: Attr): void {
  const ids = [p, q, r].map((v, k) => m.vert(v, n, uv[k][0], uv[k][1], a));
  m.tri(ids[0], ids[1], ids[2], n);
}

/**
 * Tronco de cone (a Catedral do Rio): as paredes sobem inclinadas da planta até ela encolhida por k no topo, que é
 * plano. Quatro faces opostas são os vitrais que sobem da base ao topo (verde, vermelho, azul e amarelo).
 */
function taperedSolid(m: MB, id: number, outer: Ring, bottom: number, gmin: number, top: number, k: number, wall: Attr, floorH: number): void {
  const [cx, cz] = centroid(outer);
  const up: Ring = outer.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]);
  const n = outer.length;
  const glass = [0, 1, 2, 3].map(q => Math.round((q * n) / 4) % n);
  const tint4: Attr[] = [
    [70, 140, 90, CELL.vidro],
    [170, 60, 50, CELL.vidro],
    [60, 90, 170, CELL.vidro],
    [210, 170, 60, CELL.vidro]
  ];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a0: V3 = [outer[i][0], bottom, outer[i][1]],
      b0: V3 = [outer[j][0], bottom, outer[j][1]],
      a1: V3 = [up[i][0], top, up[i][1]],
      b1: V3 = [up[j][0], top, up[j][1]];
    const nn = faceNormal(a0, b0, a1);
    const len = Math.hypot(b0[0] - a0[0], b0[2] - a0[2]);
    const bays = Math.max(1, Math.round(len / BAY));
    const u = 64 * ((id * 31 + i * 7) % 200);
    const v0 = (bottom - gmin) / floorH,
      v1 = (top - gmin) / floorH;
    const g = glass.indexOf(i);
    m.quad([a0, b0, b1, a1], nn, [[u, v0], [u + bays, v0], [u + bays * k, v1], [u, v1]], g >= 0 ? tint4[g] : wall);
  }
  roofFlat(m, up, [], top, [200, 198, 190, CELL.terraco]);
}

/**
 * Poliedro de faces inclinadas (a Casa da Música): a planta reduzida a 8 cantos; da base (mais estreita) sobe até a
 * cintura (a planta, cada canto à sua altura) e daí até ao topo (mais estreito, deslocado e inclinado). Cada face é
 * um triângulo plano; duas faces opostas de cima são as vidraças das salas.
 */
function facetedSolid(m: MB, id: number, outer: Ring, bottom: number, gmin: number, top: number, wall: Attr, glass: Attr): void {
  const r: Ring = outer.slice();
  const tri = (a: [number, number], b: [number, number], c: [number, number]) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]));
  while (r.length > 8) {
    let best = 0,
      bestA = Infinity;
    for (let i = 0; i < r.length; i++) {
      const a = tri(r[(i + r.length - 1) % r.length], r[i], r[(i + 1) % r.length]);
      if (a < bestA) (bestA = a), (best = i);
    }
    r.splice(best, 1);
  }
  const [cx, cz] = centroid(r);
  const H = top - gmin;
  const n = r.length;
  const sh = [(rnd(id, 380) - 0.5) * 0.1, (rnd(id, 381) - 0.5) * 0.1];
  const ring0: V3[] = r.map(([x, z]) => [cx + (x - cx) * 0.78, bottom, cz + (z - cz) * 0.78]);
  const ring1: V3[] = r.map(([x, z], i) => {
    const s = 0.97 + rnd(id, 300 + i) * 0.06;
    return [cx + (x - cx) * s, gmin + H * (0.3 + rnd(id, 320 + i) * 0.25), cz + (z - cz) * s];
  });
  const ring2: V3[] = r.map(([x, z], i) => {
    const s = 0.72 + rnd(id, 340 + i) * 0.12;
    return [cx + (x - cx) * s + sh[0] * (x - cx), top - rnd(id, 360 + i) * H * 0.14, cz + (z - cz) * s + sh[1] * (z - cz)];
  });
  const band = (lo: V3[], hi: V3[], glassAt: number[]) => {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a = glassAt.includes(i) ? glass : wall;
      const w = Math.hypot(lo[j][0] - lo[i][0], lo[j][2] - lo[i][2]) / 4;
      const v0 = (lo[i][1] - gmin) / 4,
        v1 = (hi[i][1] - gmin) / 4;
      flatTri(m, lo[i], lo[j], hi[j], faceNormal(lo[i], lo[j], hi[j]), [[0, v0], [w, v0], [w, v1]], a);
      flatTri(m, lo[i], hi[j], hi[i], faceNormal(lo[i], hi[j], hi[i]), [[0, v0], [w, v1], [0, v1]], a);
    }
  };
  band(ring0, ring1, []);
  band(ring1, ring2, [1, (1 + n / 2) % n]);
  // o topo, inclinado: um leque a partir do centro
  let ym = 0;
  for (const p of ring2) ym += p[1];
  const c: V3 = [cx + sh[0], ym / n, cz + sh[1]];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const nn = faceNormal(ring2[i], ring2[j], c);
    const up: V3 = nn[1] < 0 ? [-nn[0], -nn[1], -nn[2]] : nn;
    flatTri(m, ring2[i], ring2[j], c, up, [[ring2[i][0] / 4, ring2[i][2] / 4], [ring2[j][0] / 4, ring2[j][2] / 4], [c[0] / 4, c[2] / 4]], wall);
  }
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

/** A face de baixo de uma laje (os pilotis, as partes no ar): o contorno triangulado à altura y, virado para baixo. */
function slabUnder(m: MB, outer: Ring, y: number, a: readonly [number, number, number, number], holes: Ring[] = []): void {
  let faces: number[][];
  try {
    faces = ShapeUtils.triangulateShape(
      outer.map(([x, z]) => new Vector2(x, z)),
      holes.map(h => h.map(([x, z]) => new Vector2(x, z)))
    );
  } catch {
    return;
  }
  const ids = [outer, ...holes].flat().map(([x, z]) => m.vert([x, y, z], [0, -1, 0], x / 4, z / 4, a));
  for (const [p, q, r] of faces) m.tri(ids[p], ids[q], ids[r], [0, -1, 0]);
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

function roofHip(m: MB, r: Ring, y: number, a: readonly [number, number, number, number], pitch = 0.47): number {
  const e0 = Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]),
    e1 = Math.hypot(r[2][0] - r[1][0], r[2][1] - r[1][1]);
  // q[0]-q[1] e q[2]-q[3] são os lados compridos
  const q = e0 >= e1 ? r : [r[1], r[2], r[3], r[0]];
  const L = Math.max(e0, e1),
    W = Math.min(e0, e1);
  const rise = Math.min(4, (W / 2) * pitch);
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

/** Naves paralelas: o retângulo dividido ao longo do lado comprido em faixas de ~10 m, cada uma com duas águas e a
 * cumeeira ao meio, e as empenas (triângulos de parede) nas pontas. Devolve a altura das cumeeiras. */
function roofNaves(m: MB, r: Ring, y: number, a: readonly [number, number, number, number], wall: readonly [number, number, number, number], pitch: number): number {
  const e0 = Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]),
    e1 = Math.hypot(r[2][0] - r[1][0], r[2][1] - r[1][1]);
  // q[0]-q[1] é um lado comprido; q[0]-q[3] o curto (dividido em naves)
  const q = e0 >= e1 ? r : [r[1], r[2], r[3], r[0]];
  const W = Math.min(e0, e1);
  const n = Math.max(1, Math.round(W / 10));
  const rise = Math.min(3, (W / n / 2) * pitch);
  const lerp = (p: [number, number], s: [number, number], t: number): [number, number] => [p[0] + (s[0] - p[0]) * t, p[1] + (s[1] - p[1]) * t];
  const faceN = (p: V3, s: V3, t: V3): V3 => {
    const ux = s[0] - p[0],
      uy = s[1] - p[1],
      uz = s[2] - p[2],
      vx = t[0] - p[0],
      vy = t[1] - p[1],
      vz = t[2] - p[2];
    const nn: V3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    return nn[1] < 0 ? [-nn[0], -nn[1], -nn[2]] : nn;
  };
  const uvOf = (p: V3): [number, number] => [p[0] / 4 + p[2] / 9, p[1] / 2 + p[2] / 4];
  for (let i = 0; i < n; i++) {
    const t0 = i / n,
      t1 = (i + 1) / n,
      tm = (t0 + t1) / 2;
    const A = lerp(q[0], q[3], t0),
      B = lerp(q[1], q[2], t0),
      C = lerp(q[1], q[2], t1),
      D = lerp(q[0], q[3], t1),
      Ra = lerp(q[0], q[3], tm),
      Rb = lerp(q[1], q[2], tm);
    const a3: V3 = [A[0], y, A[1]],
      b3: V3 = [B[0], y, B[1]],
      c3: V3 = [C[0], y, C[1]],
      d3: V3 = [D[0], y, D[1]],
      ra: V3 = [Ra[0], y + rise, Ra[1]],
      rb: V3 = [Rb[0], y + rise, Rb[1]];
    m.quad([a3, b3, rb, ra], faceN(a3, b3, rb), [uvOf(a3), uvOf(b3), uvOf(rb), uvOf(ra)], a);
    m.quad([c3, d3, ra, rb], faceN(c3, d3, ra), [uvOf(c3), uvOf(d3), uvOf(ra), uvOf(rb)], a);
    // as empenas: triângulos verticais nas duas pontas, virados para fora
    for (const [p, s, t, o] of [
      [a3, d3, ra, q[1]],
      [b3, c3, rb, q[0]]
    ] as [V3, V3, V3, [number, number]][]) {
      const ex = s[0] - p[0],
        ez = s[2] - p[2];
      let nx = ez,
        nz = -ex;
      // para fora: ao contrário da ponta oposta
      if (nx * (p[0] - o[0]) + nz * (p[2] - o[1]) < 0) (nx = -nx), (nz = -nz);
      const l = Math.hypot(nx, nz) || 1;
      const nv: V3 = [nx / l, 0, nz / l];
      const ids = [p, s, t].map(v => m.vert(v, nv, 0, 0, wall));
      m.tri(ids[0], ids[1], ids[2], nv);
    }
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

/** A torre redonda da esquina: no canto convexo (60° a 120°) entre dois lados da rua (o de pares mais compridos), um
 * tambor de 3,4 m acima da cornija, tangente às duas fachadas, com as janelas do prédio (o shader desenha-as pelos UV:
 * vãos e andares), a cornija saliente, a cúpula de ardósia e a lanterna com o pináculo. */
/** O canto da cúpula de um prédio (exportado para os testes): o canto virtual V, as direções das duas fachadas (u1,
 * u2, de V para as pontas delas) e, numa esquina cortada ou redonda, o meio dela (M); ou null. */
export function findCupolaCorner(outer: Ring, streetEdge: (i: number) => boolean): { V: [number, number]; u1: [number, number]; u2: [number, number]; M: [number, number] | null } | null {
  const n = outer.length;
  const L = (k: number) => Math.hypot(outer[(k + 1) % n][0] - outer[k][0], outer[(k + 1) % n][1] - outer[k][1]);
  // os cantos possíveis: o vértice entre dois lados de rua, ou o chanfro (um lado curto de rua entre dois compridos: a
  // esquina cortada, comum nos Aliados), com o canto virtual onde as duas fachadas se cruzam
  let best: { V: [number, number]; u1: [number, number]; u2: [number, number]; score: number; M: [number, number] | null } | null = null;
  const consider = (V: [number, number], A: [number, number], B: [number, number], score: number, M: [number, number] | null = null) => {
    const u1: [number, number] = [A[0] - V[0], A[1] - V[1]],
      u2: [number, number] = [B[0] - V[0], B[1] - V[1]];
    const l1 = Math.hypot(u1[0], u1[1]),
      l2 = Math.hypot(u2[0], u2[1]);
    if (l1 < 5 || l2 < 5) return;
    const ang = Math.acos(Math.max(-1, Math.min(1, (u1[0] * u2[0] + u1[1] * u2[1]) / (l1 * l2))));
    if (ang < (60 * Math.PI) / 180 || ang > (120 * Math.PI) / 180) return;
    const mx = V[0] + (u1[0] / l1 + u2[0] / l2) * 1.5,
      mz = V[1] + (u1[1] / l1 + u2[1] / l2) * 1.5;
    if (!pointInRing(mx, mz, outer)) return;
    if (!best || score > best.score) best = { V, u1, u2, score, M };
  };
  // de cada lado de rua para a frente, pelos lados de rua seguintes, cada um a virar pouco (menos de 40°), até a
  // volta somar 60° a 120° em menos de 30 m de curva: um canto vivo (nenhum lado pelo meio), um chanfro ou uma esquina
  // redonda (feita de lados curtos ou médios); o canto virtual é o cruzamento das retas do primeiro e do último lado
  const dir = (k: number): [number, number] => {
    const l = L(k) || 1;
    return [(outer[(k + 1) % n][0] - outer[k][0]) / l, (outer[(k + 1) % n][1] - outer[k][1]) / l];
  };
  for (let k0 = 0; k0 < n; k0++) {
    if (!streetEdge(k0) || L(k0) < 4) continue;
    const d0 = dir(k0);
    let prev = d0,
      arc = 0,
      k = (k0 + 1) % n,
      steps = 0;
    // (nas curvas feitas de lados muito curtos o teste da rua falha nalguns: os curtos passam sem ele)
    for (; steps < 40 && k !== k0; steps++, k = (k + 1) % n) {
      if (!streetEdge(k) && L(k) >= 3) break;
      const dk = dir(k);
      const step = Math.acos(Math.max(-1, Math.min(1, prev[0] * dk[0] + prev[1] * dk[1])));
      if (step > (40 * Math.PI) / 180 && steps > 0) break;
      const turn = Math.acos(Math.max(-1, Math.min(1, d0[0] * dk[0] + d0[1] * dk[1])));
      if (turn >= (60 * Math.PI) / 180 && turn <= (120 * Math.PI) / 180 && L(k) >= 4 && streetEdge(k)) {
        const P0 = outer[k0],
          P1 = outer[(k0 + 1) % n],
          Q1 = outer[k],
          Q0 = outer[(k + 1) % n];
        let V: [number, number],
          M: [number, number] | null = null;
        if (steps === 0) V = [P1[0], P1[1]];
        else {
          const d1x = P1[0] - P0[0],
            d1z = P1[1] - P0[1],
            d2x = Q1[0] - Q0[0],
            d2z = Q1[1] - Q0[1];
          const den = d1x * d2z - d1z * d2x;
          if (Math.abs(den) < 1e-6) break;
          const t = ((Q0[0] - P0[0]) * d2z - (Q0[1] - P0[1]) * d2x) / den;
          V = [P0[0] + d1x * t, P0[1] + d1z * t];
          // (a frente da torre no meio da curva: tangente às retas, numa esquina redonda larga saía para fora dela)
          let sx = 0,
            sz = 0,
            c = 0;
          for (let q = (k0 + 1) % n; ; q = (q + 1) % n) {
            sx += outer[q][0];
            sz += outer[q][1];
            c++;
            if (q === k) break;
          }
          M = [sx / c, sz / c];
        }
        consider(V, P0 as [number, number], Q0 as [number, number], L(k0) + L(k), M);
        break;
      }
      if (turn > (120 * Math.PI) / 180) break;
      arc += L(k);
      if (arc > 30) break;
      prev = dk;
    }
  }
  return best;
}

function cornerCupola(m: MB, plan: BuildingPlan, streetEdge: (i: number) => boolean, g0: number, floorH: number, wallA: readonly [number, number, number, number], slateA: readonly [number, number, number, number]): void {
  const { outer, h, id } = plan;
  const top = plan.top;
  const best = findCupolaCorner(outer, streetEdge);
  if (!best) return;
  const { V, u1, u2, M } = best as { V: [number, number]; u1: [number, number]; u2: [number, number]; M: [number, number] | null };
  const [vx0, vz0] = V;
  const l1 = Math.hypot(u1[0], u1[1]),
    l2 = Math.hypot(u2[0], u2[1]);
  const dx = u1[0] / l1 + u2[0] / l2,
    dz = u1[1] / l1 + u2[1] / l2;
  const dl = Math.hypot(dx, dz) || 1;
  const half = Math.acos(Math.max(-1, Math.min(1, (u1[0] * u2[0] + u1[1] * u2[1]) / (l1 * l2)))) / 2;
  const R = Math.max(2.2, Math.min(3.4, h * 0.11));
  // (o centro a R das duas fachadas; 0,25 m para fora, a torre sobressai um pouco)
  const dist = R / Math.sin(half) - 0.25;
  const cx = M ? M[0] + (dx / dl) * (R - 0.25) : vx0 + (dx / dl) * dist,
    cz = M ? M[1] + (dz / dl) * (R - 0.25) : vz0 + (dz / dl) * dist;
  const K = 16;
  const sgn = Math.sign(ringArea(outer)) || 1;
  const circle = (r: number): Ring => {
    const c: Ring = [];
    for (let k = 0; k < K; k++) {
      const t = (k / K) * Math.PI * 2;
      c.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r]);
    }
    return Math.sign(ringArea(c)) === sgn ? c : c.reverse();
  };
  const drumH = 3.4,
    y0 = top - 0.05,
    y1 = top + drumH;
  const c0 = circle(R);
  // o tambor: as janelas do prédio continuam (u em vãos, v em andares a partir do rés-do-chão)
  let arc = 0;
  for (let k = 0; k < K; k++) {
    const j = (k + 1) % K;
    const L = Math.hypot(c0[j][0] - c0[k][0], c0[j][1] - c0[k][1]);
    const mx = (c0[k][0] + c0[j][0]) / 2 - cx,
      mz = (c0[k][1] + c0[j][1]) / 2 - cz;
    const ml = Math.hypot(mx, mz) || 1;
    m.quad(
      [
        [c0[k][0], y0, c0[k][1]],
        [c0[j][0], y0, c0[j][1]],
        [c0[j][0], y1, c0[j][1]],
        [c0[k][0], y1, c0[k][1]]
      ],
      [mx / ml, 0, mz / ml],
      [
        [arc / BAY, (y0 - g0) / floorH],
        [(arc + L) / BAY, (y0 - g0) / floorH],
        [(arc + L) / BAY, (y1 - g0) / floorH],
        [arc / BAY, (y1 - g0) / floorH]
      ],
      wallA
    );
    arc += L;
  }
  // a cornija: um anel saliente por cima do tambor (a face de baixo, a de fora e a de cima)
  const CORN = [...tint(0xd8d0c0, 1), CELL.cornija] as const;
  const c1 = circle(R + 0.35);
  for (let k = 0; k < K; k++) {
    const j = (k + 1) % K;
    const mx = (c1[k][0] + c1[j][0]) / 2 - cx,
      mz = (c1[k][1] + c1[j][1]) / 2 - cz;
    const ml = Math.hypot(mx, mz) || 1;
    m.quad([[c0[k][0], y1, c0[k][1]], [c0[j][0], y1, c0[j][1]], [c1[j][0], y1, c1[j][1]], [c1[k][0], y1, c1[k][1]]], [0, -1, 0], [[0, 0], [0.1, 0], [0.1, 1], [0, 1]], CORN);
    m.quad([[c1[k][0], y1, c1[k][1]], [c1[j][0], y1, c1[j][1]], [c1[j][0], y1 + 0.4, c1[j][1]], [c1[k][0], y1 + 0.4, c1[k][1]]], [mx / ml, 0, mz / ml], [[0, 0], [0.5, 0], [0.5, 0.1], [0, 0.1]], CORN);
  }
  // a cúpula de ardósia (começa dentro da cornija) e a lanterna com o pináculo
  const dh = R * (0.9 + rnd(id, 231) * 0.25);
  roofDome(m, circle(R + 0.1), y1 + 0.4, dh, slateA);
  const domeTop = y1 + 0.4 + dh;
  const lr = Math.max(0.5, R * 0.2);
  const lan = circle(lr).map(([x, z]) => [cx + (x - cx), cz + (z - cz)] as [number, number]);
  for (let k = 0; k < K; k += 2) {
    const j = (k + 2) % K;
    const mx = (lan[k][0] + lan[j][0]) / 2 - cx,
      mz = (lan[k][1] + lan[j][1]) / 2 - cz;
    const ml = Math.hypot(mx, mz) || 1;
    m.quad([[lan[k][0], domeTop - 0.3, lan[k][1]], [lan[j][0], domeTop - 0.3, lan[j][1]], [lan[j][0], domeTop + 1.1, lan[j][1]], [lan[k][0], domeTop + 1.1, lan[k][1]]], [mx / ml, 0, mz / ml], [[0, 0], [0.3, 0], [0.3, 0.4], [0, 0.4]], CORN);
  }
  roofSpire(m, lan.filter((_, k) => k % 2 === 0), domeTop + 1.1, 1.3, slateA);
}

/** Cúpula: a planta a encolher para o centro em anéis, num quarto de círculo (semiesfera achatada pela planta). */
function roofDome(m: MB, r: Ring, y: number, height: number, a: readonly [number, number, number, number]): void {
  const [cx, cz] = centroid(r);
  const K = 7;
  const ring = (k: number): V3[] => {
    const th = (k / K) * (Math.PI / 2);
    const sc = Math.cos(th),
      hy = y + height * Math.sin(th);
    return r.map(([x, z]) => [cx + (x - cx) * sc, hy, cz + (z - cz) * sc] as V3);
  };
  let prev = ring(0);
  for (let k = 1; k <= K; k++) {
    const cur = ring(k);
    for (let i = 0; i < r.length; i++) {
      const j = (i + 1) % r.length;
      // a normal: para fora e para cima, conforme a altura do anel
      const th = ((k - 0.5) / K) * (Math.PI / 2);
      const ox = (prev[i][0] + prev[j][0]) / 2 - cx,
        oz = (prev[i][2] + prev[j][2]) / 2 - cz;
      const ol = Math.hypot(ox, oz) || 1;
      const n: V3 = [(ox / ol) * Math.cos(th), Math.sin(th), (oz / ol) * Math.cos(th)];
      if (k < K) m.quad([prev[i], prev[j], cur[j], cur[i]], n, [[0, (k - 1) / 2], [1, (k - 1) / 2], [1, k / 2], [0, k / 2]], a);
      else {
        const ids = [m.vert(prev[i], n, 0, 0, a), m.vert(prev[j], n, 1, 0, a), m.vert(cur[0], [0, 1, 0], 0.5, 0.5, a)];
        m.tri(ids[0], ids[1], ids[2], n);
      }
    }
    prev = cur;
  }
}

/** Platibanda: a parede continua acima do terraço, com a face de dentro e o capeamento por cima. */
function parapet(m: MB, outer: Ring, top: number, ph: number, wallA: readonly [number, number, number, number], capA: readonly [number, number, number, number], party: (i: number) => boolean): void {
  const inner = offsetRing(outer, -0.2);
  const n = outer.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const len = Math.hypot(outer[j][0] - outer[i][0], outer[j][1] - outer[i][1]);
    if (len < 0.2) continue;
    const nx = (outer[j][1] - outer[i][1]) / len,
      nz = -(outer[j][0] - outer[i][0]) / len;
    const y1 = top + ph;
    if (!party(i)) m.quad([[outer[i][0], top, outer[i][1]], [outer[j][0], top, outer[j][1]], [outer[j][0], y1, outer[j][1]], [outer[i][0], y1, outer[i][1]]], [nx, 0, nz], [[0, 9], [len / BAY, 9], [len / BAY, 9 + ph / FLOOR], [0, 9 + ph / FLOOR]], wallA);
    m.quad([[inner[i][0], top, inner[i][1]], [inner[j][0], top, inner[j][1]], [inner[j][0], y1, inner[j][1]], [inner[i][0], y1, inner[i][1]]], [-nx, 0, -nz], [[0, 9], [len / BAY, 9], [len / BAY, 9 + ph / FLOOR], [0, 9 + ph / FLOOR]], wallA);
    m.quad([[outer[i][0], y1, outer[i][1]], [outer[j][0], y1, outer[j][1]], [inner[j][0], y1, inner[j][1]], [inner[i][0], y1, inner[i][1]]], [0, 1, 0], [[0, 0], [len / 4, 0], [len / 4, 0.05], [0, 0.05]], capA);
  }
}

/** O soco de pedra (ou pintado mais escuro) ao longo do passeio, interrompido pelas portas e montras. */
function plinth(m: MB, b: FacadeBuilding, ax: number, az: number, dx: number, dz: number, nx: number, nz: number, bays: number, bayLen: number, base: number, stone: boolean): void {
  const s = bayLen / BAY;
  const y0 = b.gmin - 1.5,
    y1 = b.gmin + 0.62,
    o = 0.05;
  const a = (stone ? [...tint(0xc8c2b6, 1), CELL.cornija] : [...b.color.map(c => Math.round(c * 0.72)), CELL.cornija]) as unknown as readonly [number, number, number, number];
  const seg = (t0: number, t1: number) => {
    if (t1 - t0 < 0.05) return;
    const p0: V3 = [ax + dx * t0, 0, az + dz * t0],
      p1: V3 = [ax + dx * t1, 0, az + dz * t1];
    const f = (p: V3, y: number, out: number): V3 => [p[0] + nx * out, y, p[2] + nz * out];
    const l = t1 - t0;
    m.quad([f(p0, y0, o), f(p1, y0, o), f(p1, y1, o), f(p0, y1, o)], [nx, 0, nz], [[0, 0], [l / 2, 0], [l / 2, 1], [0, 1]], a);
    m.quad([f(p0, y1, o), f(p1, y1, o), f(p1, y1, 0), f(p0, y1, 0)], [0, 1, 0], [[0, 0], [l / 2, 0], [l / 2, 0.03], [0, 0.03]], a);
    m.quad([f(p0, y0, 0), f(p0, y0, o), f(p0, y1, o), f(p0, y1, 0)], [-dx, 0, -dz], [[0, 0], [0.03, 0], [0.03, 1], [0, 1]], a);
    m.quad([f(p1, y0, o), f(p1, y0, 0), f(p1, y1, 0), f(p1, y1, o)], [dx, 0, dz], [[0, 0], [0.03, 0], [0.03, 1], [0, 1]], a);
  };
  for (let k = 0; k < bays; k++) {
    const o0 = openingOf(b.cell, 0, base + k, b.code, b.french, b.shops);
    const t = k * bayLen;
    if (!o0) seg(t, t + bayLen);
    else {
      seg(t, t + o0.lo[0] * s - (o0.kind === 3 ? 0.3 : 0.17));
      seg(t + o0.hi[0] * s + (o0.kind === 3 ? 0.3 : 0.17), t + bayLen);
    }
  }
}

/**
 * Estádio aberto: o anel do telhado (do muro de fora até perto do relvado, como a cobertura do Maracanã), a
 * borda de dentro do anel e a bancada, que desce de debaixo do telhado até ao relvado; no meio fica o chão
 * (o relvado do OSM).
 */
function stadiumBowl(m: MB, outer: Ring, top: number, gmin: number, bowl: number, roofA: readonly [number, number, number, number], seatA: readonly [number, number, number, number]): void {
  const roofIn = offsetRing(outer, -bowl * 0.82);
  const pitch = offsetRing(outer, -bowl);
  roofFlat(m, outer, [roofIn.slice().reverse()], top, roofA);
  const n = outer.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    // a borda de dentro do anel (1,2 m) e o lado de baixo do telhado
    const a = roofIn[i],
      b = roofIn[j];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.05) continue;
    const nx = -(b[1] - a[1]) / len,
      nz = (b[0] - a[0]) / len; // para dentro do estádio
    m.quad([[a[0], top - 1.2, a[1]], [b[0], top - 1.2, b[1]], [b[0], top, b[1]], [a[0], top, a[1]]], [nx, 0, nz], [[0, 0], [len / 4, 0], [len / 4, 0.3], [0, 0.3]], roofA);
    m.quad([[outer[i][0], top - 1.2, outer[i][1]], [outer[j][0], top - 1.2, outer[j][1]], [b[0], top - 1.2, b[1]], [a[0], top - 1.2, a[1]]], [0, -1, 0], [[0, 0], [len / 4, 0], [len / 4, 1], [0, 1]], roofA);
    // a bancada: de junto ao muro (debaixo do telhado) até ao relvado
    const p = pitch[i],
      q = pitch[j];
    const y0 = top - 5,
      y1 = gmin + 1.2;
    const run = Math.hypot(outer[i][0] - p[0], outer[i][1] - p[1]) || 1;
    const k = (y0 - y1) / run;
    const nl = Math.hypot(k, 1);
    m.quad([[outer[i][0], y0, outer[i][1]], [outer[j][0], y0, outer[j][1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], [(nx * k) / nl, 1 / nl, (nz * k) / nl], [[0, 0], [len / 3, 0], [len / 3, run / 3], [0, run / 3]], seatA);
    // o muro baixo à volta do relvado
    m.quad([[p[0], gmin - 0.5, p[1]], [q[0], gmin - 0.5, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], [nx, 0, nz], [[0, 0], [len / 3, 0], [len / 3, 0.5], [0, 0.5]], seatA);
  }
}
