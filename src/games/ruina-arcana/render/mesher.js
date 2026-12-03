/**
 * Malha de um pedaço do mundo (32³ voxels, recebido com uma borda de 1 voxel: 34³). Faces só onde um
 * voxel sólido encosta em ar, água, planta ou vidro; faces vizinhas do mesmo material e com a mesma
 * sombra de canto (AO) viram um retângulo só (malha gulosa). A água sai numa malha separada (com a
 * superfície mais baixa conforme o nível) e as plantas como duas folhas cruzadas.
 *
 * Roda no worker (mesher.worker.js) e nos testes (Node): não toca em three.js nem no DOM.
 * Saída em unidades de voxel, relativas ao canto do pedaço. O atributo `mat` leva o padrão de desenho
 * do material (PATTERN), que é o que o shader precisa.
 */
import { OPAQUE, SOLID, PLANT, PALETTE, PATTERN, FLOW0 } from '../config/materials.js';

const N = 32,
  P = 34;
const STRIDE = [1, P * P, P]; // x, y, z no bloco com borda
const AO = [0.52, 0.7, 0.86, 1];
const WATERT = new Uint8Array(256);
WATERT[15] = 1;
for (let l = 1; l < 8; l++) WATERT[FLOW0 + l] = 1;
const levelOf = m => (m === 15 ? 8 : m - FLOW0);

class Buf {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.mat = [];
    this.idx = [];
    this.n = 0;
  }
  quad(p, nx, ny, nz, r, g, b, ao, mat, flip) {
    const n = this.n;
    for (let k = 0; k < 4; k++) {
      this.pos.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]);
      this.nor.push(nx, ny, nz);
      const f = ao ? AO[ao[k]] : 1;
      this.col.push(Math.round(r * f), Math.round(g * f), Math.round(b * f));
      this.mat.push(mat);
    }
    if (flip) this.idx.push(n + 1, n + 2, n + 3, n + 1, n + 3, n);
    else this.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    this.n += 4;
  }
  out() {
    return {
      pos: new Float32Array(this.pos),
      nor: new Int8Array(this.nor),
      col: new Uint8Array(this.col),
      mat: new Uint8Array(this.mat),
      idx: this.n > 65000 ? new Uint32Array(this.idx) : new Uint16Array(this.idx)
    };
  }
}

/** vox: Uint8Array(34³) do pedaço com borda. Devolve { solid, water } (arrays prontos para a GPU). */
export function meshChunk(vox) {
  const solid = new Buf(),
    water = new Buf();
  const mask = new Int32Array(N * N);
  const q = [0, 0, 0];
  const quad = new Float32Array(12);
  for (let d = 0; d < 3; d++) {
    const u = (d + 1) % 3,
      v = (d + 2) % 3;
    const sd = STRIDE[d],
      su = STRIDE[u],
      sv = STRIDE[v];
    for (const s of [-1, 1]) {
      const nrm = [0, 0, 0];
      nrm[d] = s;
      for (let k = 0; k < N; k++) {
        // máscara das faces nesta fatia
        let any = false;
        for (let j = 0; j < N; j++)
          for (let i = 0; i < N; i++) {
            const a = (k + 1) * sd + (i + 1) * su + (j + 1) * sv;
            const m = vox[a],
              b = vox[a + s * sd];
            let val = 0;
            if (SOLID[m]) {
              if (!OPAQUE[b] && b !== m) {
                // sombra de canto: vizinhos na camada da frente
                const f = a + s * sd;
                const s0 = OPAQUE[vox[f - su]],
                  s1 = OPAQUE[vox[f + su]],
                  t0 = OPAQUE[vox[f - sv]],
                  t1 = OPAQUE[vox[f + sv]];
                const c00 = OPAQUE[vox[f - su - sv]],
                  c10 = OPAQUE[vox[f + su - sv]],
                  c11 = OPAQUE[vox[f + su + sv]],
                  c01 = OPAQUE[vox[f - su + sv]];
                const a0 = s0 && t0 ? 0 : 3 - s0 - t0 - c00,
                  a1 = s1 && t0 ? 0 : 3 - s1 - t0 - c10,
                  a2 = s1 && t1 ? 0 : 3 - s1 - t1 - c11,
                  a3 = s0 && t1 ? 0 : 3 - s0 - t1 - c01;
                val = m | (a0 << 8) | (a1 << 10) | (a2 << 12) | (a3 << 14);
                // sombra que muda só num eixo: junta só no outro (a faixa ao pé de um degrau vira uma tira)
                if (!(a0 === a1 && a1 === a2 && a2 === a3)) val |= a0 === a1 && a3 === a2 ? 1 << 18 : a0 === a3 && a1 === a2 ? 1 << 19 : 1 << 16;
              }
            } else if (WATERT[m]) {
              if (!WATERT[b] && !OPAQUE[b] && !(d === 1 && s < 0 && SOLID[b])) val = m | (1 << 17);
            }
            mask[i + N * j] = val;
            if (val) any = true;
          }
        if (!any) continue;
        // retângulos gulosos
        for (let j = 0; j < N; j++)
          for (let i = 0; i < N; ) {
            const val = mask[i + N * j];
            if (!val) {
              i++;
              continue;
            }
            let w = 1,
              h = 1;
            if (val & (1 << 18)) while (i + w < N && mask[i + w + N * j] === val) w++;
            else if (val & (1 << 19)) while (j + h < N && mask[i + N * (j + h)] === val) h++;
            else if (!(val & (1 << 16))) {
              while (i + w < N && mask[i + w + N * j] === val) w++;
              outer: for (; j + h < N; h++) for (let x = 0; x < w; x++) if (mask[i + x + N * (j + h)] !== val) break outer;
            }
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) mask[i + x + N * (j + y)] = 0;
            const m = val & 255;
            const plane = k + (s > 0 ? 1 : 0);
            // cantos: (i,j) (i+w,j) (i+w,j+h) (i,j+h) nos eixos u, v
            const corners = [
              [i, j],
              [i + w, j],
              [i + w, j + h],
              [i, j + h]
            ];
            const order = s > 0 ? [0, 1, 2, 3] : [0, 3, 2, 1];
            for (let c = 0; c < 4; c++) {
              const [cu, cv] = corners[order[c]];
              q[d] = plane;
              q[u] = cu;
              q[v] = cv;
              quad[c * 3] = q[0];
              quad[c * 3 + 1] = q[1];
              quad[c * 3 + 2] = q[2];
            }
            const r = PALETTE[m * 3],
              g = PALETTE[m * 3 + 1],
              b = PALETTE[m * 3 + 2];
            if (val & (1 << 17)) {
              // água: a superfície fica abaixo do topo do voxel, mais baixa quanto menor o nível
              const lv = levelOf(m);
              const drop = lv === 8 ? 0.12 : 1 - Math.max(0.14, lv / 8.5);
              if (d === 1 && s > 0) for (let c = 0; c < 4; c++) quad[c * 3 + 1] -= drop;
              else if (d !== 1) {
                const topY = Math.max(quad[1], quad[4], quad[7], quad[10]);
                for (let c = 0; c < 4; c++) if (quad[c * 3 + 1] === topY) quad[c * 3 + 1] -= drop;
              }
              water.quad(quad, nrm[0], nrm[1], nrm[2], r, g, b, null, m, false);
            } else {
              const ao = [(val >> 8) & 3, (val >> 10) & 3, (val >> 12) & 3, (val >> 14) & 3];
              const aoOrdered = order.map(o => ao[o]);
              const flip = aoOrdered[0] + aoOrdered[2] < aoOrdered[1] + aoOrdered[3];
              solid.quad(quad, nrm[0], nrm[1], nrm[2], r, g, b, aoOrdered, PATTERN[m], flip);
            }
            i += w;
          }
      }
    }
  }
  // plantas: duas folhas cruzadas (as duas faces de cada), sem sombra de canto
  for (let y = 0; y < N; y++)
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        const a = x + 1 + (z + 1) * P + (y + 1) * P * P;
        const m = vox[a];
        if (!PLANT[m]) continue;
        if (!SOLID[vox[a - P * P]]) continue; // sem chão embaixo: não desenha (vai sumir)
        const hgt = m === 25 ? 1.3 : 0.9;
        const r = PALETTE[m * 3],
          g = PALETTE[m * 3 + 1],
          b = PALETTE[m * 3 + 2];
        const lo = 0.12,
          hi = 0.88;
        const diag = [
          [x + lo, z + lo, x + hi, z + hi],
          [x + hi, z + lo, x + lo, z + hi]
        ];
        for (const [x0, z0, x1, z1] of diag) {
          const pts = [x0, y, z0, x1, y, z1, x1, y + hgt, z1, x0, y + hgt, z0];
          solid.quad(pts, 0, 1, 0, r, g, b, null, PATTERN[m], false);
          const back = [x1, y, z1, x0, y, z0, x0, y + hgt, z0, x1, y + hgt, z1];
          solid.quad(back, 0, 1, 0, r, g, b, null, PATTERN[m], false);
        }
      }
  return { solid: solid.n ? solid.out() : null, water: water.n ? water.out() : null };
}
