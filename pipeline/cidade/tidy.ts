/**
 * A arrumação final de cada bloco (Fase 5): o que ficou em cima da faixa de rodagem, dos trilhos ou dentro de um
 * prédio sai do caminho. Numa grelha de 1 m por bloco desenham-se a faixa das vias de carros (a meia largura menos
 * 0,4 m, a mesma conta de auditoria/ferramentas/construcao.ts), os trilhos e as plantas dos prédios (também os dos
 * blocos vizinhos que passam a borda). Depois:
 * - as árvores soltas e os objetos de rua (candeeiros, bancos, papeleiras, pilaretes, paragens) que caem numa célula
 *   ocupada passam para a célula livre mais perto, até 3 m; se não há, saem. Os candeeiros de parede ficam (estão
 *   na fachada de propósito);
 * - as matas e os parques deixam de ter classe nos pontos do terreno cuja célula de 4 m toca uma via ou um prédio
 *   (as árvores deles nascem na leitura do bloco, em qualquer ponto da célula);
 * - os painéis das cercas (fences.ts) cujo meio cai numa célula ocupada saem (a cerca do OSM que atravessa a rua
 *   onde há um portão, ou que passa rente a um prédio).
 */
import { CHUNK, chunkKey } from '../../src/cidade/data/geo.ts';
import type { ChunkSet, Parts } from './chunks.ts';
import { WALL_LAMP } from './roads.ts';
import type { Terrain } from './terrain.ts';
import { pointInRing } from './osm.ts';
import { FENCE_KINDS } from './fences.ts';

const FREE = 0,
  ROAD = 1,
  RAIL = 2,
  BUILDING = 3;

/** Desenha numa grelha de CHUNK × CHUNK células (origem ox, oz) as vias e os prédios dos blocos em `list`. */
function raster(list: Parts[], ox: number, oz: number): Uint8Array {
  const N = CHUNK;
  const g = new Uint8Array(N * N);
  const set = (i: number, j: number, v: number) => {
    if (i < 0 || j < 0 || i >= N || j >= N) return;
    const k = i + N * j;
    if (g[k] < v) g[k] = v;
  };
  for (const p of list) {
    for (const r of p.roadPlans) {
      const cls = r.attr[0];
      const car = cls <= 6,
        rail = cls === 10 || cls === 11;
      if (!car && !rail) continue;
      const v = car ? ROAD : RAIL;
      const hw = Math.max(0.5, r.half - 0.4);
      const n = r.pts.length / 2;
      const i0 = r.ctxPrev ? 1 : 0,
        i1 = n - (r.ctxNext ? 1 : 0);
      for (let s = i0; s + 1 < i1; s++) {
        const ax = r.pts[s * 2] - ox,
          az = r.pts[s * 2 + 1] - oz,
          bx = r.pts[s * 2 + 2] - ox,
          bz = r.pts[s * 2 + 3] - oz;
        if (Math.max(ax, bx) < -hw - 2 || Math.min(ax, bx) > N + hw + 2 || Math.max(az, bz) < -hw - 2 || Math.min(az, bz) > N + hw + 2) continue;
        // como a medida: pontos a cada 0,7 m ao longo do troço e, à volta de cada um, as células a menos de meia
        // largura da célula do ponto (a faixa fica até uma célula mais larga que a conta exata)
        const L = Math.hypot(bx - ax, bz - az),
          steps = Math.max(1, Math.ceil(L / 0.7)),
          rr = Math.ceil(hw);
        for (let q = 0; q <= steps; q++) {
          const px = Math.floor(ax + ((bx - ax) * q) / steps),
            pz = Math.floor(az + ((bz - az) * q) / steps);
          for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) if (dx * dx + dz * dz <= hw * hw) set(px + dx, pz + dz, v);
        }
      }
    }
    for (const b of p.plans) {
      // as partes no ar (projeções por cima de outro prédio) não ocupam o chão
      if (b.bottom > b.gmin + 1) continue;
      let x0 = Infinity,
        x1 = -Infinity,
        z0 = Infinity,
        z1 = -Infinity;
      for (const [x, z] of b.outer) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (z0 = Math.min(z0, z)), (z1 = Math.max(z1, z));
      if (x1 < ox || x0 > ox + N || z1 < oz || z0 > oz + N) continue;
      // linha a linha: os cruzamentos de cada linha com o contorno e os buracos
      for (let j = Math.max(0, Math.floor(z0 - oz)); j <= Math.min(N - 1, Math.floor(z1 - oz)); j++) {
        const zc = oz + j + 0.5;
        const xs: number[] = [];
        for (const ring of [b.outer, ...b.holes])
          for (let k = 0, m = ring.length - 1; k < ring.length; m = k++) {
            const [xa, za] = ring[k],
              [xb, zb] = ring[m];
            if (za > zc !== zb > zc) xs.push(xa + ((zc - za) * (xb - xa)) / (zb - za));
          }
        xs.sort((a, c) => a - c);
        for (let q = 0; q + 1 < xs.length; q += 2)
          for (let i = Math.max(0, Math.ceil(xs[q] - ox - 0.5)); i <= Math.min(N - 1, Math.floor(xs[q + 1] - ox - 0.5)); i++) set(i, j, BUILDING);
      }
    }
  }
  return g;
}

export function tidyChunks(chunks: ChunkSet, terrain: Terrain): { moved: number; removed: number; woods: number; hidden: number; fences: number } {
  const N = CHUNK;
  let moved = 0,
    removed = 0,
    woods = 0,
    hidden = 0,
    fences = 0;
  // a célula livre mais perto (até 3 m), em anéis
  const RING: [number, number][] = [];
  for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) if ((di || dj) && Math.hypot(di, dj) <= 3) RING.push([di, dj]);
  RING.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
  for (const p of chunks.map.values()) {
    const near: Parts[] = [];
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const q = chunks.map.get(chunkKey(p.cx + dx, p.cz + dz));
        if (q) near.push(q);
      }
    if (!near.includes(p)) near.push(p);
    const g = raster(near, p.ox, p.oz);
    // as partes no ar que ficam inteiras dentro de um prédio no chão mais alto (as projeções e os andares do IPP
    // dentro do prédio que subiu para ficar acima do terreno de cima): não se veem, saem
    {
      const ground = near.flatMap(q => q.plans.filter(b => b.bottom <= b.gmin + 0.5));
      const box = (r: [number, number][]) => {
        let x0 = Infinity,
          z0 = Infinity,
          x1 = -Infinity,
          z1 = -Infinity;
        for (const [x, z] of r) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
        return [x0, z0, x1, z1];
      };
      const gb = ground.map(b => box(b.outer));
      const keep = p.plans.filter(b => {
        if (b.bottom <= b.gmin + 0.5) return true;
        const [x0, z0, x1, z1] = box(b.outer);
        for (let k = 0; k < ground.length; k++) {
          const q = ground[k],
            [a0, c0, a1, c1] = gb[k];
          if (q.top < b.top - 0.05 || a0 > x0 + 0.5 || c0 > z0 + 0.5 || a1 < x1 - 0.5 || c1 < z1 - 0.5) continue;
          const inside = b.outer.filter(([x, z]) => pointInRing(x, z, q.outer)).length;
          if (inside >= b.outer.length * 0.8) return false;
        }
        return true;
      });
      hidden += p.plans.length - keep.length;
      p.plans.length = 0;
      p.plans.push(...keep);
    }
    const busy = (x: number, z: number) => {
      const i = Math.floor(x),
        j = Math.floor(z);
      return i >= 0 && j >= 0 && i < N && j < N ? g[i + N * j] : FREE;
    };
    const freeNear = (x: number, z: number, marginOnly = false): [number, number] | null => {
      // primeiro com uma célula de folga à volta (as vias gravadas no bloco ficam arredondadas e a borda da faixa pode
      // mudar de célula); sem lugar assim, a célula livre mais perto
      const ok = (i: number, j: number, margin: boolean) =>
        i >= 0 && j >= 0 && i < N && j < N && busy(i, j) === FREE && (!margin || (busy(i - 1, j) === FREE && busy(i + 1, j) === FREE && busy(i, j - 1) === FREE && busy(i, j + 1) === FREE));
      const ci = Math.floor(x),
        cj = Math.floor(z);
      for (const margin of marginOnly ? [true] : [true, false])
        for (const [di, dj] of RING) if (ok(ci + di, cj + dj, margin)) return [ci + di + 0.5, cj + dj + 0.5];
      return null;
    };
    // as árvores soltas (x, y, z, escala, rotação, tipo, do bloco)
    const trees: number[] = [];
    for (let i = 0; i < p.trees.length; i += 6) {
      const x = p.trees[i],
        z = p.trees[i + 2];
      if (busy(x, z) === FREE) {
        trees.push(...p.trees.slice(i, i + 6));
        continue;
      }
      const f = freeNear(x, z);
      if (!f) {
        removed++;
        continue;
      }
      trees.push(f[0], terrain.at(f[0] + p.ox, f[1] + p.oz), f[1], p.trees[i + 3], p.trees[i + 4], p.trees[i + 5]);
      moved++;
    }
    p.trees.length = 0;
    for (const v of trees) p.trees.push(v);
    // os objetos de rua (x, y, z, rumo + código × 100)
    const lamps: number[] = [];
    for (let i = 0; i < p.lamps.length; i += 4) {
      const x = p.lamps[i],
        z = p.lamps[i + 2];
      const code = Math.floor((p.lamps[i + 3] + 50) / 100);
      // no ar (os candeeiros dos tabuleiros das pontes): ficam onde estão (a grelha é a do chão)
      if (p.lamps[i + 1] > terrain.at(x + p.ox, z + p.oz) + 3) {
        lamps.push(p.lamps[i], p.lamps[i + 1], p.lamps[i + 2], p.lamps[i + 3]);
        continue;
      }
      const b = busy(x, z);
      // à beira da faixa (uma célula ao lado é via): passa para um lugar com folga, se houver perto; senão fica
      const edge = b === FREE && [busy(x - 1, z), busy(x + 1, z), busy(x, z - 1), busy(x, z + 1)].includes(ROAD);
      if (!edge && (b === FREE || b === RAIL || (b === BUILDING && code === WALL_LAMP / 100))) {
        lamps.push(p.lamps[i], p.lamps[i + 1], p.lamps[i + 2], p.lamps[i + 3]);
        continue;
      }
      const f = freeNear(x, z, edge);
      if (edge && (!f || busy(f[0] - 1, f[1]) === ROAD || busy(f[0] + 1, f[1]) === ROAD || busy(f[0], f[1] - 1) === ROAD || busy(f[0], f[1] + 1) === ROAD)) {
        lamps.push(p.lamps[i], p.lamps[i + 1], p.lamps[i + 2], p.lamps[i + 3]);
        continue;
      }
      if (!f) {
        removed++;
        continue;
      }
      // a mesma altura acima do chão (os bancos e as paragens ficam no passeio, uns centímetros acima)
      const dy = p.lamps[i + 1] - terrain.at(x + p.ox, z + p.oz);
      lamps.push(f[0], terrain.at(f[0] + p.ox, f[1] + p.oz) + dy, f[1], p.lamps[i + 3]);
      moved++;
    }
    p.lamps.length = 0;
    for (const v of lamps) p.lamps.push(v);
    // os painéis das cercas (x, y, z, rumo, tipo, tamanho)
    if (p.details.some((_, i) => i % 6 === 4 && FENCE_KINDS.has(p.details[i]))) {
      const keep: number[] = [];
      for (let i = 0; i < p.details.length; i += 6) {
        if (FENCE_KINDS.has(p.details[i + 4]) && busy(p.details[i], p.details[i + 2]) !== FREE) {
          fences++;
          continue;
        }
        for (let k = 0; k < 6; k++) keep.push(p.details[i + k]);
      }
      p.details.length = 0;
      for (const v of keep) p.details.push(v);
    }
    // as matas e os parques: sem classe onde a célula do ponto toca uma via ou um prédio
    if (terrain.woods) {
      const st = terrain.step,
        h = st / 2;
      const i0 = Math.round((p.ox - terrain.x0) / st),
        j0 = Math.round((p.oz - terrain.z0) / st);
      const per = Math.round(N / st);
      for (let lj = 0; lj < per; lj++)
        for (let li = 0; li < per; li++) {
          const gi = i0 + li,
            gj = j0 + lj;
          if (gi < 0 || gj < 0 || gi >= terrain.nx || gj >= terrain.nz) continue;
          const k = gi + terrain.nx * gj;
          if (!terrain.woods[k]) continue;
          const cx = li * st,
            cz = lj * st;
          let hit = false;
          for (let z = Math.floor(cz - h); z < cz + h && !hit; z++) for (let x = Math.floor(cx - h); x < cx + h && !hit; x++) if (busy(x + 0.5, z + 0.5) !== FREE) hit = true;
          if (hit) {
            terrain.woods[k] = 0;
            woods++;
          }
        }
    }
  }
  return { moved, removed, woods, hidden, fences };
}
