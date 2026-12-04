/**
 * Construções detalhadas (Ruína Arcana): desenhadas em metros e desenhadas em voxels finos. Com voxel de
 * 0,25 m ganham enxaimel com mãos-francesas, janelas com caixilho, peitoril, venezianas e floreiras,
 * portas com batente, folha aberta e lanterna, beirais, testeiras, chaminés com lareira acesa, escadas de
 * verdade entre os andares, móveis (mesa, bancos, cama, barris, prateleiras, tapete) e oficinas que
 * funcionam (forja com brasa, bigorna e tina; forno de padaria; pátio de carpinteiro; moinho com pás de
 * treliça). Com voxel de 0,5 m o mesmo desenho sai mais simples (o detalhe fino some sem quebrar nada).
 *
 * Coordenadas locais (lx, ly, lz) em voxels finos, frente em lz = 0, girado de 90° em 90° como o Builder.
 * ly = 0 é a primeira camada acima do chão (o piso). Cada função recebe (b, rng) e gasta um único número
 * do rng (o resto vem de um gerador próprio): o mapa sai com as mesmas casas nos mesmos lugares em
 * qualquer tamanho de voxel. Devolve { chimneys, doors, lamps, workshop } em voxels do mundo (para a
 * fumaça, os moradores e as missões).
 */
import { M, AIR, SOLID } from './materials.js';

export class FineBuilder {
  /** (ox, oy, oz) = canto (voxels finos); w × d = tamanho local; sc = voxels finos por 0,5 m. */
  constructor(world, ox, oy, oz, w, d, rot = 0, sc = 1) {
    Object.assign(this, { world, ox, oy, oz, w, d, rot, sc });
    this.v = 0.5 / sc; // metros por voxel
    this.F = sc > 1; // detalhe fino
  }
  /** Metros → voxels (pelo menos 1). */
  q(m) {
    return Math.max(1, Math.round(m / this.v));
  }
  pos(lx, lz) {
    const { w, d, rot } = this;
    switch (rot & 3) {
      case 1:
        return [d - 1 - lz, lx];
      case 2:
        return [w - 1 - lx, d - 1 - lz];
      case 3:
        return [lz, w - 1 - lx];
      default:
        return [lx, lz];
    }
  }
  /** Voxel do mundo de um ponto local. */
  at(lx, ly, lz) {
    const [x, z] = this.pos(lx, lz);
    return [this.ox + x, this.oy + ly, this.oz + z];
  }
  set(lx, ly, lz, m) {
    const [x, z] = this.pos(lx, lz);
    this.world.setRaw(this.ox + x, this.oy + ly, this.oz + z, m);
  }
  get(lx, ly, lz) {
    const [x, z] = this.pos(lx, lz);
    return this.world.get(this.ox + x, this.oy + ly, this.oz + z);
  }
  /** Caixa (cantos em qualquer ordem). m pode ser função (x, y, z) → material ou null (não mexe). */
  box(x0, y0, z0, x1, y1, z1, m) {
    const ax = Math.min(x0, x1),
      bx = Math.max(x0, x1),
      ay = Math.min(y0, y1),
      by = Math.max(y0, y1),
      az = Math.min(z0, z1),
      bz = Math.max(z0, z1);
    for (let y = ay; y <= by; y++)
      for (let z = az; z <= bz; z++)
        for (let x = ax; x <= bx; x++) {
          const mm = typeof m === 'function' ? m(x, y, z) : m;
          if (mm != null) this.set(x, y, z, mm);
        }
  }
  /** Fundação: enche de pedra do chão do terreno até a base (a casa não flutua no morro). */
  foundation(x0, z0, x1, z1, m = M.cobble, depth = this.q(7)) {
    for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++)
      for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
        for (let y = -1; y >= -depth; y--) {
          const cur = this.get(x, y, z);
          if (cur !== AIR && cur !== M.water && cur !== M.tallgrass && cur !== M.flowers && cur !== M.crop) break;
          this.set(x, y, z, m);
        }
  }
}

/** Gerador próprio da construção (um número do rng do mapa vira a semente). */
function localRng(rng) {
  let s = (Math.floor(rng() * 2147483646) + 1) | 0;
  const R = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  R.pick = a => a[Math.floor(R() * a.length)];
  R.int = (a, b) => a + Math.floor(R() * (b - a + 1));
  return R;
}
const fine = fn => ((fn.fine = true), fn);
const newOut = kind => ({ kind, chimneys: [], doors: [], lamps: [], workshop: null });

/* ------------------------------------------------------------------ móveis */

function table(b, x, z, lx, lz, top = M.planks) {
  if (!b.F) {
    b.box(x, 1, z, x + lx - 1, 1, z + lz - 1, top);
    return;
  }
  for (const [a, c] of [
    [x, z],
    [x + lx - 1, z],
    [x, z + lz - 1],
    [x + lx - 1, z + lz - 1]
  ])
    b.box(a, 1, c, a, 2, c, M.darkwood);
  b.box(x, 3, z, x + lx - 1, 3, z + lz - 1, top);
}
function bench(b, x, z, lx, lz) {
  if (!b.F) return;
  b.box(x, 1, z, x, 1, z + lz - 1, M.darkwood);
  b.box(x + lx - 1, 1, z, x + lx - 1, 1, z + lz - 1, M.darkwood);
  b.box(x, 2, z, x + lx - 1, 2, z + lz - 1, M.planks);
}
/** Cama ao longo de x, cabeceira em x. */
function bed(b, R, x, z, lx, lz) {
  const blanket = R.pick([M.clothRed, M.clothBlue, M.clothRed]);
  if (!b.F) {
    b.box(x, 1, z, x + lx - 1, 1, z + lz - 1, blanket);
    b.box(x, 1, z, x, 1, z + lz - 1, M.clothCream);
    return;
  }
  b.box(x, 1, z, x + lx - 1, 1, z + lz - 1, M.darkwood);
  b.box(x, 2, z, x + lx - 1, 2, z + lz - 1, M.clothCream);
  b.box(x + 2, 2, z, x + lx - 1, 2, z + lz - 1, blanket);
  b.box(x - 1, 1, z, x - 1, 4, z + lz - 1, M.darkwood); // cabeceira
}
function barrel(b, x, y, z) {
  if (!b.F) {
    b.set(x + 1, y, z + 1, M.darkwood);
    return;
  }
  for (let k = 0; k < 3; k++)
    for (let dz = 0; dz < 3; dz++)
      for (let dx = 0; dx < 3; dx++) {
        if ((dx !== 1 && dz !== 1) || (dx === 1 && dz === 1 && k < 2)) continue;
        b.set(x + dx, y + k, z + dz, k === 1 ? M.darkwood : M.planks);
      }
  b.set(x + 1, y + 2, z + 1, M.darkwood);
}
function crate(b, x, y, z) {
  if (!b.F) {
    b.set(x, y, z, M.planks);
    return;
  }
  b.box(x, y, z, x + 1, y + 1, z + 1, M.planks);
}
/** Prateleira encostada numa parede ao longo de x (fundo em z). */
function shelf(b, R, x0, x1, z, dz) {
  if (!b.F) return;
  for (const y of [3, 6]) {
    b.box(x0, y, z, x1, y, z, M.darkwood);
    for (let x = x0; x <= x1; x++) if (R() < 0.45) b.set(x, y + 1, z, R.pick([M.brass, M.clothBlue, M.autumn, M.planks, M.clothCream, M.glass]));
  }
  void dz;
}
function rug(b, R, x0, z0, x1, z1) {
  if (!b.F) return;
  const c = R.pick([M.clothRed, M.clothBlue]);
  b.box(x0, 0, z0, x1, 0, z1, (x, y, z) => (x === x0 || x === x1 || z === z0 || z === z1 ? M.clothCream : c));
}

/* ------------------------------------------------------------------ paredes, aberturas e telhado */

/**
 * Lado da parede: s anda ao longo dela, l entra (0 = face de fora; -1 = do lado de fora).
 * Lados: 0 frente (z0), 1 direita (x1), 2 fundo (z1), 3 esquerda (x0).
 */
function sideMap(r, side) {
  switch (side) {
    case 0:
      return { L: r.x1 - r.x0 + 1, p: (s, l) => [r.x0 + s, r.z0 + l] };
    case 1:
      return { L: r.z1 - r.z0 + 1, p: (s, l) => [r.x1 - l, r.z0 + s] };
    case 2:
      return { L: r.x1 - r.x0 + 1, p: (s, l) => [r.x1 - s, r.z1 - l] };
    default:
      return { L: r.z1 - r.z0 + 1, p: (s, l) => [r.x0 + l, r.z1 - s] };
  }
}

/**
 * Um andar de paredes no retângulo r (inclusive), de y0 até y0 + H − 1.
 * o: { frame, infill, low (parede de pedra/tijolo em vez de enxaimel), t (espessura), door (lado da
 *      porta ou -1), openFront (frente aberta, só pilares), shutters, flowerbox, ground (térreo),
 *      noWindows: [lados], balcony (porta de sacada na frente, andar de cima) }
 */
function storyWalls(b, R, r, y0, H, o, out) {
  const F = b.F,
    t = o.t;
  const ww = F ? 5 : 2,
    wh = F ? 5 : 2,
    wk0 = b.q(0.75),
    dw = F ? 4 : 2,
    dh = F ? 8 : 4;
  const timber = !o.low;
  for (let side = 0; side < 4; side++) {
    const { L, p } = sideMap(r, side);
    const nb = Math.max(1, Math.round((L * b.v) / 1.75));
    const posts = [];
    for (let i = 0; i <= nb; i++) posts.push(Math.round((i * (L - 1)) / nb));
    const isPost = s => posts.includes(s);
    // aberturas desta parede: [s0, s1, k0, k1, tipo]
    const opens = [];
    const doorBay = Math.floor(nb / 2);
    for (let i = 0; i < nb; i++) {
      const a = posts[i],
        c = posts[i + 1],
        mid = (a + c) / 2;
      const room = c - a - 1;
      if (side === 0 && o.door === 0 && i === doorBay && room >= dw) {
        const s0 = Math.round(mid - dw / 2 + 0.01);
        opens.push([s0, s0 + dw - 1, 0, dh - 1, 'door']);
        continue;
      }
      if (side === 0 && o.balcony && i === doorBay && room >= dw) {
        const s0 = Math.round(mid - dw / 2 + 0.01);
        opens.push([s0, s0 + dw - 1, 0, dh - 1, 'balcony']);
        continue;
      }
      if (o.noWindows?.includes(side)) continue;
      const skip = R() < (side === 0 ? 0.08 : 0.3);
      if (skip || room < ww) continue;
      const s0 = Math.round(mid - ww / 2 + 0.01);
      opens.push([s0, s0 + ww - 1, wk0, wk0 + wh - 1, 'window']);
    }
    const inOpen = (s, k) => opens.find(op => s >= op[0] && s <= op[1] && k >= op[2] && k <= op[3]);
    const bayHasOpen = i => opens.some(op => op[0] > posts[i] && op[1] < posts[i + 1]);
    const midRail = wk0 - 1;
    const braceDir = (i, s, k) => {
      // mão-francesa: diagonal do pé de um poste ao alto do outro
      const a = posts[i] + 1,
        c = posts[i + 1] - 1;
      if (c - a < 2 || k < 1 || k > H - 2) return false;
      const f = (k - 1) / Math.max(1, H - 3);
      const at = i % 2 ? a + f * (c - a) : c - f * (c - a);
      return Math.abs(s - at) < 0.6;
    };
    for (let s = 0; s < L; s++) {
      const bay = posts.findIndex((ps, i) => i < posts.length - 1 && s > ps && s < posts[i + 1]);
      for (let k = 0; k < H; k++) {
        const y = y0 + k;
        const op = inOpen(s, k);
        for (let l = 0; l < t; l++) {
          const [x, z] = p(s, l);
          if (op) {
            b.set(x, y, z, AIR);
            continue;
          }
          if (o.openFront && side === 0) {
            // frente aberta (oficina): só os pilares e a viga de cima
            b.set(x, y, z, isPost(s) || k === H - 1 ? o.frame : AIR);
            continue;
          }
          let m;
          if (!timber) {
            m = o.low;
            // cunhais de cantaria nos cantos (fiadas alternadas)
            if (F && l === 0 && (s <= 1 || s >= L - 2) && Math.floor(k / 2) % 2 === 0) m = o.quoin ?? M.castle;
          } else if (l > 0) m = o.infill;
          else if (isPost(s) || k === 0 || k === H - 1) m = o.frame;
          else if (F && k === midRail && bay >= 0 && bayHasOpen(bay)) m = o.frame;
          else if (F && bay >= 0 && !bayHasOpen(bay) && braceDir(bay, s, k)) m = o.frame;
          else m = o.infill;
          b.set(x, y, z, m);
        }
      }
    }
    // detalhes das aberturas
    for (const [s0, s1, k0, k1, kind] of opens) {
      if (kind === 'window') {
        const lg = F ? Math.min(1, t - 1) : 0; // o vidro fica recuado no voxel fino
        for (let s = s0; s <= s1; s++)
          for (let k = k0; k <= k1; k++) {
            const [x, z] = p(s, lg);
            const cross = F && (s === (s0 + s1) / 2 || k === (k0 + k1) / 2);
            b.set(x, y0 + k, z, cross ? M.darkwood : M.glass);
          }
        if (!F) continue;
        // verga, peitoril saliente, venezianas abertas e floreira
        for (let s = s0 - 1; s <= s1 + 1; s++) {
          const [x, z] = p(s, 0);
          b.set(x, y0 + k1 + 1, z, o.frame);
          const [xo, zo] = p(s, -1);
          b.set(xo, y0 + k0 - 1, zo, o.low ? M.castle : o.frame);
        }
        if (o.shutters)
          for (let k = k0; k <= k1; k++)
            for (const s of [s0 - 2, s0 - 1, s1 + 1, s1 + 2]) {
              const [x, z] = p(s, -1);
              b.set(x, y0 + k, z, o.shutters);
            }
        if (o.flowerbox && o.ground && R() < 0.5)
          for (let s = s0; s <= s1; s++) {
            const [x, z] = p(s, -2);
            b.set(x, y0 + k0 - 1, z, M.planks);
            b.set(x, y0 + k0, z, M.flowers);
          }
      } else {
        // porta: batente e verga escuros, folha aberta para dentro, lanterna e degrau
        const [hx, hz] = p(s0, t);
        out.doors.push(b.at(hx, y0, hz));
        if (!F) {
          if (kind === 'door')
            for (let s = s0; s <= s1; s++) {
              const [x, z] = p(s, -1);
              if (!SOLID[b.get(x, y0 - 1, z)]) b.set(x, y0 - 1, z, M.cobble);
            }
          continue;
        }
        for (let k = 0; k <= k1 + 1; k++)
          for (const s of [s0 - 1, s1 + 1]) {
            const [x, z] = p(s, 0);
            b.set(x, y0 + k, z, M.darkwood);
          }
        for (let s = s0 - 1; s <= s1 + 1; s++) {
          const [x, z] = p(s, 0);
          b.set(x, y0 + k1 + 1, z, M.darkwood);
        }
        const leaf = o.doorColor ?? M.darkwood;
        for (let l = t; l < t + (s1 - s0 + 1); l++)
          for (let k = 0; k <= k1; k++) {
            const [x, z] = p(s0, l);
            b.set(x, y0 + k, z, leaf);
          }
        if (kind === 'door') {
          // lanterna num suporte, do lado da porta
          const [bx, bz] = p(s1 + 2, -1);
          b.set(bx, y0 + k1, bz, M.darkwood);
          b.set(bx, y0 + k1 - 1, bz, M.lamp);
          out.lamps.push(b.at(bx, y0 + k1 - 1, bz));
          for (let s = s0 - 1; s <= s1 + 1; s++)
            for (let l = -2; l <= -1; l++) {
              const [x, z] = p(s, l);
              b.set(x, y0 - 1, z, M.cobble);
            }
        } else {
          // sacada: piso de tábuas para fora, com guarda-corpo
          const depth = b.q(0.75);
          for (let s = s0 - 2; s <= s1 + 2; s++)
            for (let l = -depth; l <= -1; l++) {
              const [x, z] = p(s, l);
              b.set(x, y0 - 1, z, M.planks);
              const edge = l === -depth || s === s0 - 2 || s === s1 + 2;
              if (edge) {
                b.set(x, y0, z, (s + l) % 2 === 0 ? M.darkwood : AIR);
                b.set(x, y0 + 1, z, AIR);
                b.set(x, y0 + 2, z, M.darkwood);
              }
            }
          // mãos-francesas embaixo da sacada
          for (const s of [s0 - 2, s1 + 2]) {
            const [x, z] = p(s, -1);
            b.set(x, y0 - 2, z, M.darkwood);
          }
        }
      }
    }
  }
}

/**
 * Telhado de duas águas com a cumeeira ao longo de x, sobre o retângulo r, começando em y0.
 * Beiral `e` para todos os lados; empenas (triângulos das pontas) com enxaimel e uma janelinha.
 * Devolve a altura da cumeeira.
 */
function gableRoof(b, R, r, y0, roof, o) {
  const F = b.F,
    e = o.eave ?? (F ? 2 : 1),
    t = o.t;
  const depth = r.z1 - r.z0 + 1;
  let ridge = y0;
  for (let i = 0; ; i++) {
    const y = y0 + i;
    const za = r.z0 - e + i,
      zb = r.z1 + e - i;
    if (za > zb) break;
    ridge = y;
    for (let x = r.x0 - e; x <= r.x1 + e; x++) {
      const verge = F && o.verge && (x === r.x0 - e || x === r.x1 + e);
      const m = verge ? M.darkwood : roof;
      b.set(x, y, za, m);
      b.set(x, y, zb, m);
      if (za + 1 < zb) {
        b.set(x, y, za + 1, roof);
        b.set(x, y, zb - 1, roof);
      }
      if (F && o.ridgeCap && za + 1 >= zb - 1) b.set(x, y + 1, (za + zb) >> 1, o.ridgeCap);
    }
    // empenas
    if (za + 2 <= zb - 2)
      for (const [xa, xb] of [
        [r.x0, r.x0 + t - 1],
        [r.x1 - t + 1, r.x1]
      ])
        for (let x = xa; x <= xb; x++)
          for (let z = za + 2; z <= zb - 2; z++) {
            const outer = x === r.x0 || x === r.x1;
            const zc = (r.z0 + r.z1) / 2;
            let m = o.gable;
            if (F && outer && o.gableFrame && (i === 0 || Math.abs(z - zc) < 0.6)) m = o.gableFrame;
            b.set(x, y, z, m);
          }
  }
  // janelinha nas empenas (voxel fino)
  if (F && depth * b.v >= 4.5) {
    const zc = Math.floor((r.z0 + r.z1) / 2);
    for (const x of [r.x0, r.x1])
      for (let k = 2; k <= 4; k++)
        for (let z = zc - 1; z <= zc + 1; z++) {
          if (z === zc && o.gableFrame) {
            b.set(x, y0 + k, z, o.gableFrame);
            continue;
          }
          b.set(x, y0 + k, z, M.glass);
        }
  }
  void depth;
  void R;
  return ridge;
}

/** Chaminé de pedra do piso até acima da cumeeira, com lareira acesa no térreo (voxel fino). */
function chimney(b, x0, z0, ridge, faceX, mat, out, from = 1, hearth = true) {
  const F = b.F,
    cw = F ? 3 : 2;
  const top = ridge + (F ? 3 : 2);
  b.box(x0, from, z0, x0 + cw - 1, top, z0 + cw - 1, mat);
  if (F) {
    b.box(x0 - 1, top - 1, z0 - 1, x0 + cw, top - 1, z0 + cw, mat);
    b.set(x0 + 1, top, z0 + 1, AIR);
  }
  if (F && hearth) {
    // lareira: boca aberta para dentro da casa, brasa no fundo
    const fx = faceX > 0 ? x0 + cw - 1 : x0;
    b.box(fx, 1, z0 + 1, fx, 3, z0 + 1, AIR);
    b.set(x0 + 1, 1, z0 + 1, M.lamp);
    b.set(fx, 1, z0 + 1, M.char);
    out.lamps.push(b.at(x0 + 1, 1, z0 + 1));
  }
  out.chimneys.push(b.at(x0 + (cw >> 1), F ? top : top + 1, z0 + (cw >> 1))); // a boca (no fino, o buraco no topo)
}

/** Escada reta ao longo de x (sobe para +x), largura `wd` em z, do piso até a laje em yTop. */
function stairs(b, x0, z0, wd, yTop, mat = M.planks) {
  const n = yTop; // um degrau por voxel de altura
  for (let i = 1; i <= n; i++) b.box(x0 + i - 1, i, z0, x0 + i - 1, i, z0 + wd - 1, mat);
  // buraco na laje em cima da escada (cabeça livre)
  b.box(x0 - 1, yTop, z0, x0 + n - 2, yTop, z0 + wd - 1, AIR);
  if (b.F) for (let i = 2; i <= n; i += 2) b.set(x0 + i - 1, i + 1, z0 + wd, AIR);
}

/**
 * Casa de enxaimel genérica (vila e cidade): r = corpo da casa, floors andares, o = estilo.
 * Monta piso, paredes (o térreo pode ser de pedra), lajes, escada, telhado, chaminé e devolve as medidas.
 */
function frameHouse(b, R, r, o, out) {
  const F = b.F,
    t = F ? 2 : 1;
  const H = b.q(2.5);
  const SH = H + 1;
  const floors = o.floors ?? 1;
  b.foundation(r.x0, r.z0, r.x1, r.z1);
  b.box(r.x0, 0, r.z0, r.x1, 0, r.z1, M.cobble);
  b.box(r.x0 + t, 0, r.z0 + t, r.x1 - t, 0, r.z1 - t, M.planks);
  let top = r;
  for (let f = 0; f < floors; f++) {
    const y0 = f * SH;
    const jet = f > 0 && o.jetty && F ? 1 : 0;
    const rr = { x0: r.x0, z0: r.z0 - jet, x1: r.x1, z1: r.z1 };
    if (f > 0) {
      b.box(rr.x0, y0, rr.z0, rr.x1, y0, rr.z1, (x, y, z) => (x === rr.x0 || x === rr.x1 || z === rr.z0 || z === rr.z1 ? o.frame : M.planks));
      // cachorros (pontas das vigas) embaixo do balanço
      if (jet) for (let x = rr.x0; x <= rr.x1; x += 3) b.set(x, y0 - 1, rr.z0, o.frame);
    }
    storyWalls(
      b,
      R,
      rr,
      y0 + 1,
      H,
      {
        t,
        frame: o.frame,
        infill: o.infill ?? M.plaster,
        low: f === 0 ? o.low : o.upperLow,
        quoin: o.quoin,
        door: f === 0 && !o.openFront ? 0 : -1,
        openFront: f === 0 && o.openFront,
        balcony: f === 1 && o.balcony && b.F,
        shutters: o.shutters,
        flowerbox: o.flowerbox,
        ground: f === 0,
        doorColor: o.doorColor,
        noWindows: f === 0 ? o.noWindows : null
      },
      out
    );
    top = rr;
  }
  const yr = floors * SH;
  // forro do último andar (vira o sótão)
  b.box(top.x0 + t, yr, top.z0 + t, top.x1 - t, yr, top.z1 - t, M.planks);
  b.box(top.x0, yr, top.z0, top.x1, yr, top.z1, (x, y, z) => (x < top.x0 + t || x > top.x1 - t || z < top.z0 + t || z > top.z1 - t ? o.frame : null));
  const ridge = gableRoof(b, R, top, yr + 1, o.roof, {
    t,
    gable: o.gable ?? o.infill ?? M.plaster,
    gableFrame: o.low && floors === 1 ? null : o.frame,
    verge: o.roof !== M.thatch,
    ridgeCap: o.roof === M.thatch ? null : o.roof === M.slate ? M.slate : M.tile
  });
  return { t, H, SH, yr, ridge, top };
}

/* ------------------------------------------------------------------ casas da vila */

/** Casa de vila: enxaimel, palha ou telha, lareira, cama, mesa e bancos. */
export const cottage = fine(function cottage(b, rng) {
  const R = localRng(rng);
  const out = newOut('house');
  const r = { x0: 0, z0: 0, x1: b.w - 1, z1: b.d - 1 };
  const frame = R() < 0.5 ? M.darkwood : M.log;
  const roof = R() < 0.7 ? M.thatch : R() < 0.6 ? M.tile : M.slate;
  const m = frameHouse(b, R, r, { frame, roof, shutters: R.pick([M.redPaint, M.bluePaint, M.darkwood, M.redPaint]), flowerbox: true, doorColor: R.pick([M.darkwood, M.redPaint, M.bluePaint]) }, out);
  const { t } = m;
  const ix0 = t,
    ix1 = b.w - 1 - t,
    iz0 = t,
    iz1 = b.d - 1 - t;
  // chaminé no canto do fundo à esquerda, lareira virada para dentro
  chimney(b, ix0, iz1 - (b.F ? 2 : 1), m.ridge, 1, M.cobble, out);
  if (b.F) {
    bed(b, R, ix1 - 7, iz1 - 3, 8, 4);
    table(b, ((ix0 + ix1) >> 1) - 2, ((iz0 + iz1) >> 1) - 1, 5, 3);
    bench(b, ((ix0 + ix1) >> 1) - 2, ((iz0 + iz1) >> 1) - 3, 5, 1);
    bench(b, ((ix0 + ix1) >> 1) - 2, ((iz0 + iz1) >> 1) + 3, 5, 1);
    barrel(b, ix1 - 2, 1, iz0 + 1);
    shelf(b, R, ix0 + 4, ix0 + 8, iz1, -1);
    rug(b, R, ((ix0 + ix1) >> 1) - 4, ((iz0 + iz1) >> 1) - 4, ((ix0 + ix1) >> 1) + 4, ((iz0 + iz1) >> 1) + 4);
  } else {
    bed(b, R, ix1 - 3, iz1 - 1, 4, 2);
    table(b, (ix0 + ix1) >> 1, (iz0 + iz1) >> 1, 2, 1);
  }
  return out;
});

/** Sobrado de cidade: térreo de pedra ou tijolo, andar de cima de enxaimel em balanço, sacada, escada. */
export const townhouse = fine(function townhouse(b, rng) {
  const R = localRng(rng);
  const out = newOut('townhouse');
  const r = { x0: 0, z0: b.F ? 2 : 0, x1: b.w - 1, z1: b.d - 1 };
  const low = R() < 0.5 ? M.cobble : M.brick;
  const roof = R() < 0.7 ? M.tile : M.slate;
  const m = frameHouse(
    b,
    R,
    r,
    { floors: 2, low, quoin: low === M.brick ? M.castle : M.castle, frame: M.darkwood, roof, jetty: true, balcony: true, shutters: R.pick([M.bluePaint, M.redPaint, M.darkwood]), flowerbox: true, doorColor: R.pick([M.redPaint, M.bluePaint, M.darkwood]) },
    out
  );
  const { t, SH } = m;
  const ix0 = t,
    ix1 = b.w - 1 - t,
    iz0 = r.z0 + t,
    iz1 = b.d - 1 - t;
  const wd = b.F ? 4 : 2;
  stairs(b, ix0 + 1, iz1 - wd + 1, wd, SH);
  chimney(b, ix1 - (b.F ? 2 : 1), iz1 - (b.F ? 7 : 3), m.ridge, -1, low, out);
  if (b.F) {
    // térreo: loja (balcão e prateleiras); em cima: quarto
    b.box(ix0 + 2, 1, iz0 + 6, ix1 - 6, 3, iz0 + 6, M.planks);
    shelf(b, R, ix0 + 2, ix1 - 6, iz1 - wd - 1, -1);
    crate(b, ix1 - 3, 1, iz0 + 1);
    barrel(b, ix1 - 4, 1, iz0 + 3);
    // a cama do andar de cima (bed() usa ly a partir de 1: desenha à mão)
    const y = SH;
    b.box(ix1 - 8, y + 1, iz0 + 1, ix1 - 1, y + 1, iz0 + 4, M.darkwood);
    b.box(ix1 - 8, y + 2, iz0 + 1, ix1 - 1, y + 2, iz0 + 4, M.clothCream);
    b.box(ix1 - 6, y + 2, iz0 + 1, ix1 - 1, y + 2, iz0 + 4, R.pick([M.clothRed, M.clothBlue]));
    b.box(ix1 - 9, y + 1, iz0 + 1, ix1 - 9, y + 4, iz0 + 4, M.darkwood);
  }
  return out;
});

/** Taverna: comprida, dois andares, placa pendurada, balcão, barris, mesas compridas e lareira. */
export const tavern = fine(function tavern(b, rng) {
  const R = localRng(rng);
  const out = newOut('tavern');
  const r = { x0: 0, z0: b.F ? 1 : 0, x1: b.w - 1, z1: b.d - 1 };
  const m = frameHouse(b, R, r, { floors: 2, low: M.cobble, frame: M.darkwood, roof: M.tile, jetty: true, shutters: M.darkwood, flowerbox: true, doorColor: M.redPaint }, out);
  const { t, SH } = m;
  const ix0 = t,
    ix1 = b.w - 1 - t,
    iz0 = r.z0 + t,
    iz1 = b.d - 1 - t;
  const wd = b.F ? 4 : 2;
  stairs(b, ix0 + 1, iz1 - wd + 1, wd, SH);
  chimney(b, ix1 - (b.F ? 2 : 1), ((iz0 + iz1) >> 1) - 1, m.ridge, -1, M.cobble, out);
  // placa pendurada na frente
  const sx = Math.floor(b.w * 0.75);
  if (b.F) {
    b.box(sx, SH - 2, r.z0 - 1, sx, SH - 2, r.z0 - 4, M.darkwood);
    b.box(sx, SH - 6, r.z0 - 3, sx, SH - 3, r.z0 - 4, M.planks);
    b.set(sx, SH - 5, r.z0 - 3, M.gold);
    b.set(sx, SH - 4, r.z0 - 4, M.gold);
    // balcão com barris atrás, mesas compridas com bancos
    b.box(ix0 + 1, 1, iz0 + 5, ix0 + 7, 4, iz0 + 5, M.darkwood);
    for (let z = iz0 + 1; z <= iz0 + 3; z += 3) for (let x = ix0 + 1; x <= ix0 + 6; x += 3) barrel(b, x, 1, z);
    for (let x = ix0 + 11; x + 8 <= ix1 - 4; x += 10) {
      table(b, x, iz0 + 6, 3, 9);
      bench(b, x - 2, iz0 + 6, 1, 9);
      bench(b, x + 4, iz0 + 6, 1, 9);
    }
    // lá fora: barris do lado da porta
    barrel(b, 1, 1, r.z0 - 4);
    barrel(b, 4, 1, r.z0 - 4);
  } else {
    b.box(sx, SH - 1, r.z0 - 1, sx, SH - 1, r.z0 - 2, M.darkwood);
    b.box(sx, SH - 3, r.z0 - 2, sx + 1, SH - 2, r.z0 - 2, M.planks);
  }
  return out;
});

/** Forja: oficina de pedra com a frente aberta, fornalha acesa com coifa e chaminé, bigorna, tina, ferramentas. */
export const smithy = fine(function smithy(b, rng) {
  const R = localRng(rng);
  const out = newOut('forge');
  out.workshop = 'forge';
  const r = { x0: 0, z0: 0, x1: b.w - 1, z1: b.d - 1 };
  const m = frameHouse(b, R, r, { low: M.cobble, frame: M.darkwood, roof: R() < 0.5 ? M.slate : M.tile, openFront: true, noWindows: [0] }, out);
  const { t } = m;
  const ix0 = t,
    ix1 = b.w - 1 - t,
    iz1 = b.d - 1 - t;
  const F = b.F;
  // piso de pedra (fagulha não pega fogo)
  b.box(ix0, 0, t, ix1, 0, iz1, M.cobble);
  // fornalha no fundo à esquerda
  const fw = F ? 5 : 3,
    fh = F ? 3 : 2;
  const fx0 = ix0,
    fz0 = iz1 - fw + 1;
  b.box(fx0, 1, fz0, fx0 + fw - 1, fh, iz1, M.brick);
  const cx = fx0 + (fw >> 1),
    cz = fz0 + (fw >> 1);
  b.set(cx, fh, cz, M.lamp);
  if (F) {
    b.set(cx - 1, fh, cz, M.char);
    b.set(cx + 1, fh, cz, M.char);
    b.set(cx, fh, cz - 1, M.char);
  }
  out.lamps.push(b.at(cx, fh, cz));
  // coifa e chaminé
  const hy = fh + (F ? 4 : 2);
  b.box(fx0, hy, fz0, fx0 + fw - 1, hy, iz1, M.brick);
  chimney(b, cx - (F ? 1 : 0), cz - (F ? 1 : 0), m.ridge, 1, M.brick, out, hy + 1, false);
  out.doors.push(b.at(b.w >> 1, 1, t));
  // bigorna num toco, na frente da fornalha
  const ax = fx0 + fw + (F ? 3 : 1),
    az = cz;
  b.box(ax, 1, az, ax, F ? 2 : 1, az, M.log);
  if (F) {
    b.box(ax - 1, 3, az, ax + 2, 3, az, M.iron);
    b.set(ax, 4, az, M.iron);
    b.set(ax + 1, 4, az, M.iron);
  } else b.set(ax, 2, az, M.iron);
  // tina de água
  if (F) {
    const tx = ix1 - 5,
      tz = iz1 - 4;
    b.box(tx, 1, tz, tx + 4, 2, tz + 3, M.planks);
    b.box(tx + 1, 2, tz + 1, tx + 3, 2, tz + 2, M.water);
    // ferramentas penduradas na parede da direita
    b.box(ix1, 5, t + 3, ix1, 5, iz1 - 6, M.darkwood);
    for (let z = t + 4; z <= iz1 - 7; z += 2) b.box(ix1, 3, z, ix1, 4, z, M.iron);
    // monte de carvão
    b.box(ix1 - 2, 1, t + 1, ix1, 1, t + 3, M.char);
    b.set(ix1 - 1, 2, t + 2, M.char);
  }
  out.workshop = 'forge';
  return out;
});

/** Padaria: casa com forno de tijolo em domo do lado de fora (aceso), sacos de farinha e pães. */
export const bakery = fine(function bakery(b, rng) {
  const R = localRng(rng);
  const out = newOut('bakery');
  out.workshop = 'bakery';
  const F = b.F;
  const ow = b.q(2.25); // largura do forno
  const r = { x0: 0, z0: 0, x1: b.w - 1 - ow, z1: b.d - 1 };
  const m = frameHouse(b, R, r, { frame: M.darkwood, roof: M.tile, shutters: M.redPaint, flowerbox: true, doorColor: M.darkwood }, out);
  const { t } = m;
  // forno em domo encostado na parede da direita
  const ocx = r.x1 + ow / 2 + 0.5,
    ocz = (r.z0 + r.z1) / 2,
    orad = ow / 2 + 0.3;
  b.foundation(r.x1 + 1, Math.floor(ocz - orad), b.w - 1, Math.ceil(ocz + orad));
  for (let y = 0; y <= Math.ceil(orad) + 1; y++)
    for (let z = Math.floor(ocz - orad - 1); z <= ocz + orad + 1; z++)
      for (let x = r.x1 + 1; x <= b.w - 1; x++) {
        const d = Math.hypot(x - ocx, (y - 0.5) * 1.1, z - ocz);
        if (y === 0 && Math.hypot(x - ocx, z - ocz) <= orad) b.set(x, 0, z, M.cobble);
        else if (d <= orad && d > orad - (F ? 1.3 : 1)) b.set(x, y, z, M.brick);
      }
  // boca do forno virada para a frente, com a brasa
  const mz = Math.floor(ocz - orad);
  const mx = Math.round(ocx);
  b.box(mx - (F ? 1 : 0), 1, mz, mx + (F ? 1 : 0), F ? 2 : 1, mz + (F ? 1 : 0), AIR);
  b.set(mx, 1, Math.round(ocz), M.lamp);
  out.lamps.push(b.at(mx, 1, Math.round(ocz)));
  // chaminezinha no alto do domo
  b.box(mx, Math.ceil(orad), Math.round(ocz) + 1, mx, Math.ceil(orad) + (F ? 3 : 2), Math.round(ocz) + 1, M.brick);
  out.chimneys.push(b.at(mx, Math.ceil(orad) + (F ? 4 : 3), Math.round(ocz) + 1));
  const ix0 = t,
    ix1 = r.x1 - t,
    iz0 = t,
    iz1 = r.z1 - t;
  if (F) {
    // balcão com pães, sacos de farinha, mesa de sovar
    b.box(ix0 + 1, 1, iz0 + 6, ix1 - 1, 3, iz0 + 6, M.planks);
    for (let x = ix0 + 1; x <= ix1 - 1; x += 2) b.set(x, 4, iz0 + 6, R() < 0.6 ? M.hay : M.planks);
    for (let i = 0; i < 4; i++) {
      const x = ix0 + 1 + i * 2,
        z = iz1 - 1;
      b.box(x, 1, z, x + 1, 2, z + 1, M.clothCream);
    }
    table(b, ix1 - 6, iz1 - 4, 5, 3);
    shelf(b, R, ix0 + 1, ix0 + 6, iz1, -1);
  }
  return out;
});

/** Carpintaria: casa pequena com pátio — pilha de toras, cavalete com tábua, tábuas empilhadas. */
export const carpenter = fine(function carpenter(b, rng) {
  const R = localRng(rng);
  const out = newOut('carpenter');
  out.workshop = 'carpenter';
  const F = b.F;
  const yard = b.q(2.5);
  const r = { x0: yard, z0: 0, x1: b.w - 1, z1: b.d - 1 };
  const m = frameHouse(b, R, r, { frame: M.log, roof: R() < 0.5 ? M.thatch : M.planks, shutters: M.darkwood, doorColor: M.darkwood }, out);
  void m;
  // pátio: pilha de toras deitadas (pirâmide), cavalete, tábuas
  b.foundation(0, 0, yard - 1, b.d - 1, M.dirt, b.q(2));
  const L = b.d - (F ? 4 : 2);
  const lw = F ? 2 : 1;
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 3 - row; i++) {
      const x = 1 + (row * lw) / 2 + i * lw;
      b.box(Math.round(x), 1 + row * lw, 2, Math.round(x) + lw - 1, row * lw + lw, 2 + L - 1, M.log);
    }
  if (F) {
    // cavalete com uma tábua serrada pela metade
    const sx = yard - 3,
      sz = 3;
    b.box(sx, 1, sz, sx, 3, sz, M.darkwood);
    b.box(sx, 1, sz + 5, sx, 3, sz + 5, M.darkwood);
    b.box(sx, 4, sz - 1, sx, 4, sz + 7, M.planks);
    // tábuas empilhadas encostadas na casa
    b.box(yard - 1, 1, b.d - 6, yard - 1, 8, b.d - 2, (x, y, z) => ((z + y) % 3 === 0 ? null : M.planks));
  }
  return out;
});

/** Celeiro: tábuas em pé, portão grande aberto, palheiro com escada, fardos de feno. */
export const barn = fine(function barn(b, rng) {
  const R = localRng(rng);
  const out = newOut('barn');
  const F = b.F,
    t = F ? 2 : 1;
  const W = b.w - 1,
    D = b.d - 1;
  const H = b.q(3.75);
  b.foundation(0, 0, W, D);
  b.box(0, 0, 0, W, 0, D, M.planks);
  const post = (x, z) => (x === 0 || x === W) && (z === 0 || z === D);
  b.box(0, 1, 0, W, H, D, (x, y, z) => {
    const edge = x < t || x > W - t || z < t || z > D - t;
    if (!edge) return null;
    if (post(x, z) || ((x === 0 || x === W) && z % (F ? 8 : 4) === 0) || y === H) return M.darkwood;
    if (F && (x === 0 || x === W || z === 0 || z === D) && (x + z) % 2 === 0) return M.planks; // tábuas em pé
    return M.planks;
  });
  // portão grande (abertura) com as duas folhas abertas para fora, em X de reforço
  const gw = b.q(2.5),
    gx0 = (b.w >> 1) - (gw >> 1);
  const gh = b.q(3);
  b.box(gx0, 1, 0, gx0 + gw - 1, gh, t - 1, AIR);
  if (F) {
    // folhas abertas, encostadas na parede dos dois lados do vão
    const half = gw >> 1;
    for (const [hx, dir] of [
      [gx0 - 1, -1],
      [gx0 + gw, 1]
    ])
      for (let i = 0; i < half; i++)
        for (let k = 1; k <= gh; k++) {
          const f = i / Math.max(1, half - 1);
          const diag = Math.abs(f * (gh - 1) - (k - 1)) < 0.8 || Math.abs((1 - f) * (gh - 1) - (k - 1)) < 0.8;
          b.set(hx + dir * i, k, -1, diag || k === 1 || k === gh ? M.darkwood : M.gate);
        }
  }
  // palheiro no fundo, com escada de mão
  const loft = b.q(2.5);
  const lz = Math.floor(D / 2);
  b.box(t, loft, lz, W - t, loft, D - t, M.planks);
  if (F) for (let y = 1; y < loft; y += 2) b.box(3, y, lz - 1, 4, y, lz - 1, M.darkwood);
  else for (let y = 1; y < loft; y++) b.set(2, y, lz - 1, M.planks);
  // fardos de feno no chão e no palheiro
  const bale = F ? 2 : 1;
  for (let i = 0; i < 6; i++) {
    const x = t + 1 + Math.floor(R() * (W - 2 * t - bale - 1)),
      z = lz + 1 + Math.floor(R() * (D - lz - t - bale - 1));
    const y = R() < 0.5 ? 1 : loft + 1;
    b.box(x, y, z, x + bale * 2 - 1, y + bale - 1, z + bale - 1, M.hay);
  }
  gableRoof(b, R, { x0: 0, z0: 0, x1: W, z1: D }, H + 1, R() < 0.5 ? M.thatch : M.planks, { t, gable: M.planks, gableFrame: M.darkwood, verge: true, ridgeCap: null });
  out.doors.push(b.at(gx0 + (gw >> 1), 1, t));
  return out;
});

/** Moinho de vento: torre afunilada (pedra embaixo, tábuas em cima), telhado de palha, pás de treliça. */
export const windmill = fine(function windmill(b, rng) {
  const R = localRng(rng);
  const out = newOut('windmill');
  out.workshop = 'mill';
  const F = b.F;
  const c = (b.w - 1) / 2;
  const R0 = b.w / 2 - 0.6,
    R1 = R0 * 0.72;
  const H = b.q(9.5);
  const stoneH = b.q(1.5);
  b.foundation(0, 0, b.w - 1, b.d - 1);
  const wallT = F ? 1.6 : 1.05;
  for (let y = 0; y <= H; y++) {
    const r = R0 + (R1 - R0) * (y / H);
    for (let z = 0; z < b.d; z++)
      for (let x = 0; x < b.w; x++) {
        const dd = Math.hypot(x - c, z - c);
        if (dd > r) continue;
        if (y === 0) b.set(x, y, z, M.cobble);
        else if (dd > r - wallT) b.set(x, y, z, y <= stoneH ? M.cobble : F && y % 4 === 0 ? M.darkwood : M.planks);
      }
  }
  // assoalho do meio, escada de mão, porta, janelinhas
  const mid = b.q(4.5);
  for (let z = 0; z < b.d; z++) for (let x = 0; x < b.w; x++) if (Math.hypot(x - c, z - c) < R0 + (R1 - R0) * (mid / H) - wallT) b.set(x, mid, z, M.planks);
  const lx = Math.round(c),
    lz = Math.round(c + R1 * 0.4);
  for (let y = 1; y <= mid; y++) b.set(lx, y, lz, y % 2 ? M.darkwood : AIR);
  b.set(lx, mid, lz, AIR);
  b.set(lx, mid, lz - 1, AIR);
  const dw = F ? 4 : 2,
    dh = F ? 8 : 4;
  const front = Math.round(c - R0);
  b.box(Math.round(c - dw / 2 + 0.01), 1, front - 1, Math.round(c - dw / 2 + 0.01) + dw - 1, dh, front + (F ? 2 : 1), AIR);
  out.doors.push(b.at(Math.round(c), 1, front + 2));
  for (const y of [b.q(3), b.q(6.5)]) {
    const r = R0 + (R1 - R0) * (y / H);
    b.box(Math.round(c + r) - 1, y, Math.round(c) - (F ? 1 : 0), Math.round(c + r) + 1, y + (F ? 2 : 1), Math.round(c) + (F ? 1 : 0), (x, yy, z) => (SOLID[b.get(x, yy, z)] ? M.glass : null));
  }
  // mó (pedra de moer) no térreo e sacos de farinha
  if (F) {
    for (let z = 0; z < b.d; z++) for (let x = 0; x < b.w; x++) if (Math.hypot(x - c, z - c - 1) < 2.8) b.box(x, 1, z, x, 2, z, M.stone);
    b.set(Math.round(c), 3, Math.round(c) + 1, M.darkwood);
    for (let i = 0; i < 3; i++) b.box(Math.round(c) + 3 + (i % 2), 1 + (i >> 1) * 2, Math.round(c) - 3 + i, Math.round(c) + 3 + (i % 2), 2 + (i >> 1) * 2, Math.round(c) - 3 + i, M.clothCream);
  }
  // telhado em cone
  const roofH = b.q(3.5);
  for (let k = 0; k <= roofH; k++) {
    const r = (R1 + (F ? 0.8 : 0.6)) * (1 - k / (roofH + 1));
    for (let z = -2; z < b.d + 2; z++) for (let x = -2; x < b.w + 2; x++) if (Math.hypot(x - c, z - c) <= r + 0.3) b.set(x, H + 1 + k, z, M.thatch);
  }
  // eixo e pás em X, na frente (z negativo)
  const hubY = H - b.q(0.5),
    hubZ = Math.round(c - R1) - (F ? 2 : 1);
  b.box(Math.round(c), hubY, hubZ, Math.round(c), hubY, Math.round(c - R1) + 1, M.darkwood);
  const arm = b.q(5.5),
    s0 = b.q(1.25),
    sw = b.q(1.25);
  for (let v = -arm; v <= arm; v++)
    for (let u = -arm; u <= arm; u++) {
      // girado 45°: a e e são as coordenadas ao longo e através da pá
      const a = (u + v) / Math.SQRT2,
        e = (u - v) / Math.SQRT2;
      let m = null;
      for (const [aa, ee] of [
        [a, e],
        [-a, -e],
        [e, -a],
        [-e, a]
      ]) {
        if (aa < 0.5 || aa > arm) continue;
        if (Math.abs(ee) < 0.55) m = M.darkwood;
        else if (aa >= s0 && ee > 0 && ee <= sw) {
          if (F) m = m ?? (Math.round(aa) % 3 === 0 || Math.round(ee) === Math.round(sw) ? M.darkwood : M.clothCream);
          else m = m ?? M.clothCream;
        }
      }
      if (m) b.set(Math.round(c) + u, hubY + v, hubZ, m);
    }
  b.set(Math.round(c), hubY, hubZ - 1, M.darkwood);
  void R;
  return out;
});

/** Poço: anel redondo de pedra com água, dois esteios, sarilho com manivela, balde e telhadinho. */
export const well = fine(function well(b, rng) {
  const R = localRng(rng);
  const out = newOut('well');
  const F = b.F;
  const c = (b.w - 1) / 2;
  const ro = b.w / 2 - 0.4,
    ri = ro - (F ? 1.6 : 1);
  const ringH = b.q(0.75);
  b.foundation(0, 0, b.w - 1, b.d - 1);
  for (let z = 0; z < b.d; z++)
    for (let x = 0; x < b.w; x++) {
      const d = Math.hypot(x - c, z - c);
      if (d > ro) continue;
      if (d > ri) b.box(x, 0, z, x, ringH, z, M.cobble);
      else b.box(x, -b.q(1.75), z, x, 0, z, M.water);
    }
  const top = b.q(2.25);
  const px0 = 0,
    px1 = b.w - 1,
    pz = Math.round(c);
  b.box(px0, ringH + 1, pz, px0, top, pz, M.darkwood);
  b.box(px1, ringH + 1, pz, px1, top, pz, M.darkwood);
  const axleY = top - (F ? 2 : 1);
  b.box(px0, axleY, pz, px1, axleY, pz, M.darkwood);
  if (F) {
    // manivela
    b.box(px1 + 1, axleY, pz, px1 + 1, axleY - 2, pz, M.darkwood);
    b.set(px1 + 2, axleY - 2, pz, M.darkwood);
    // corda e balde
    const bx = Math.round(c);
    b.box(bx, axleY - 1, pz, bx, axleY - 3, pz, M.darkwood);
    b.box(bx, axleY - 5, pz, bx + 1, axleY - 4, pz + 1, M.planks);
  }
  // telhadinho de duas águas
  gableRoof(b, R, { x0: 0, z0: pz - (F ? 2 : 1), x1: b.w - 1, z1: pz + (F ? 2 : 1) }, top + 1, M.tile, { t: 1, gable: M.darkwood, gableFrame: null, verge: false, ridgeCap: null, eave: F ? 1 : 1 });
  return out;
});

/** Barraca de feira: tábuas, balcão com mercadoria e um toldo listrado com babado. */
export const stall = fine(function stall(b, rng) {
  const R = localRng(rng);
  const out = newOut('stall');
  const F = b.F;
  const cloth = R.pick([M.clothRed, M.clothBlue, M.clothCream]);
  const W = b.w - 1,
    D = b.d - 1;
  b.box(0, 0, 0, W, 0, D, M.planks);
  const ph = b.q(2.25);
  for (const [x, z] of [
    [0, 0],
    [W, 0],
    [0, D],
    [W, D]
  ])
    b.box(x, 1, z, x, ph, z, M.darkwood);
  const ch = b.q(1);
  b.box(0, 1, 0, W, ch, 0, M.planks);
  if (F) {
    // mercadoria no balcão
    for (let x = 1; x < W; x++) if (R() < 0.7) b.set(x, ch + 1, 1, R.pick([M.autumn, M.leaves, M.hay, M.clothBlue, M.clothRed, M.brass]));
    crate(b, 2, 1, D - 2);
    barrel(b, W - 4, 1, D - 3);
  }
  // toldo listrado, inclinado para a frente, com babado
  for (let z = -1; z <= D + 1; z++) {
    const y = ph + 1 + Math.floor(((z + 1) / (D + 3)) * (F ? 2 : 1));
    for (let x = -1; x <= W + 1; x++) b.set(x, y, z, F && Math.floor((x + 1) / 2) % 2 ? M.clothCream : cloth);
  }
  if (F) for (let x = -1; x <= W + 1; x += 2) b.set(x, ph, -1, cloth);
  return out;
});

/** Igreja: nave de cantaria com contrafortes, janelas ogivais, rosácea, bancos, altar e torre com escada. */
export const church = fine(function church(b, rng) {
  const R = localRng(rng);
  const out = newOut('church');
  const F = b.F,
    t = F ? 2 : 1;
  const W = b.w - 1,
    D = b.d - 1;
  const T = b.q(4); // fundo da torre (z)
  const H = b.q(5.5);
  b.foundation(0, 0, W, D, M.castle);
  b.box(0, 0, 0, W, 0, D, M.castle);
  // nave
  b.box(0, 1, T, W, H, D, (x, y, z) => (x < t || x > W - t || z > D - t || z < T + t ? M.castle : null));
  b.box(t, 0, T + t, W - t, 0, D - t, M.planks);
  // contrafortes e janelas ogivais entre eles
  const bay = b.q(2);
  for (let z = T + bay; z < D - 1; z += bay) {
    for (const [x, dir] of [
      [0, -1],
      [W, 1]
    ]) {
      if (F) for (let k = 1; k <= H - 2; k++) b.box(x + dir, k, z, x + dir * (k < H / 2 ? 2 : 1), k, z, M.castle);
      else b.set(x + dir, 1, z, M.castle);
    }
    const wz = z + (bay >> 1) - (F ? 1 : 0);
    if (wz + (F ? 2 : 1) >= D - 1) continue;
    const y0 = b.q(1.75),
      y1 = H - b.q(1);
    for (const x of [0, W])
      for (let y = y0; y <= y1; y++)
        for (let dz = 0; dz < (F ? 3 : 1); dz++) {
          // ponta em arco ogival: a última fileira só no meio
          if (F && y === y1 && dz !== 1) continue;
          for (let l = 0; l < t; l++) b.set(x === 0 ? l : W - l, y, wz + dz, l === t - 1 || !F ? M.glass : AIR);
        }
  }
  // bancos com corredor no meio e o altar
  if (F) {
    const aisle = W >> 1;
    for (let z = T + t + 4; z < D - 9; z += 3)
      for (let x = t + 1; x <= W - t - 1; x++) {
        if (Math.abs(x - aisle) <= 1) continue;
        b.set(x, 1, z, M.planks);
        b.set(x, 2, z + 1, M.darkwood);
        b.set(x, 1, z + 1, M.darkwood);
      }
    const az = D - 5;
    b.box(aisle - 3, 1, az, aisle + 3, 3, az + 1, M.castle);
    b.box(aisle - 3, 3, az, aisle + 3, 3, az + 1, M.clothRed);
    b.set(aisle - 2, 4, az, M.lamp);
    b.set(aisle + 2, 4, az, M.lamp);
    b.box(aisle, 4, az + 1, aisle, 6, az + 1, M.gold);
    b.box(aisle - 1, 5, az + 1, aisle + 1, 5, az + 1, M.gold);
    out.lamps.push(b.at(aisle - 2, 4, az), b.at(aisle + 2, 4, az));
    b.box(t, 0, D - 7, W - t, 0, D - t, M.clothRed);
  }
  // telhado de ardósia da nave
  gableRoofZ(b, { x0: 0, z0: T, x1: W, z1: D }, H + 1, M.slate, M.castle, t);
  // rosácea no fundo
  if (F) {
    const rc = W / 2,
      ry = H + b.q(1.5),
      rr = b.q(1.25);
    for (let y = ry - rr; y <= ry + rr; y++)
      for (let x = Math.floor(rc - rr); x <= rc + rr; x++) {
        const d = Math.hypot(x - rc, y - ry);
        if (d > rr) continue;
        const spoke = Math.abs(x - rc) < 0.6 || Math.abs(y - ry) < 0.6 || d > rr - 0.8;
        b.set(x, y, D, spoke ? M.castle : M.glass);
        b.set(x, y, D - 1, spoke ? M.castle : AIR);
      }
  }
  // a torre
  const tw = b.q(4);
  const tx0 = (b.w >> 1) - (tw >> 1),
    tx1 = tx0 + tw - 1;
  const TH = b.q(15);
  b.box(tx0, 1, 0, tx1, TH, T, (x, y, z) => (x < tx0 + t || x > tx1 - t || z < t || z > T - t ? M.castle : null));
  b.box(tx0 + t, 0, t, tx1 - t, 0, T - t, M.planks);
  const belfry = TH - b.q(3);
  b.box(tx0 + t, belfry, t, tx1 - t, belfry, T - t, M.planks);
  // porta em arco
  const dw = F ? 6 : 3,
    dh = F ? 11 : 6;
  const dx0 = (b.w >> 1) - (dw >> 1);
  b.box(dx0, 1, 0, dx0 + dw - 1, dh, t - 1, (x, y) => (F && y === dh && (x === dx0 || x === dx0 + dw - 1) ? null : AIR));
  b.box(dx0, 1, T - t + 1, dx0 + dw - 1, dh, T + t - 1, AIR);
  out.doors.push(b.at(b.w >> 1, 1, t));
  if (F) b.box(dx0 - 1, dh + 1, 0, dx0 + dw, dh + 1, 0, M.darkwood);
  // janelas do sino (arcos nos quatro lados) e o sino
  const ow = F ? 5 : 3;
  const oy0 = belfry + b.q(0.75),
    oy1 = TH - b.q(0.75);
  const ocx = (tx0 + tx1) >> 1,
    ocz = T >> 1;
  b.box(ocx - (ow >> 1), oy0, 0, ocx + (ow >> 1), oy1, t - 1, (x, y) => (F && y === oy1 && Math.abs(x - ocx) > 1 ? null : AIR));
  b.box(ocx - (ow >> 1), oy0, T - t + 1, ocx + (ow >> 1), oy1, T, (x, y) => (F && y === oy1 && Math.abs(x - ocx) > 1 ? null : AIR));
  b.box(tx0, oy0, ocz - (ow >> 1), tx0 + t - 1, oy1, ocz + (ow >> 1), (x, y, z) => (F && y === oy1 && Math.abs(z - ocz) > 1 ? null : AIR));
  b.box(tx1 - t + 1, oy0, ocz - (ow >> 1), tx1, oy1, ocz + (ow >> 1), (x, y, z) => (F && y === oy1 && Math.abs(z - ocz) > 1 ? null : AIR));
  if (F) {
    for (let k = 0; k < 4; k++) {
      const r = 0.6 + k * 0.45;
      for (let z = ocz - 2; z <= ocz + 2; z++) for (let x = ocx - 2; x <= ocx + 2; x++) if (Math.hypot(x - ocx, z - ocz) <= r && Math.hypot(x - ocx, z - ocz) > r - 1) b.set(x, TH - 2 - k, z, M.gold);
    }
    b.box(ocx, TH - 1, ocz, ocx, TH, ocz, M.darkwood);
  } else b.box(ocx - 1, oy0 + 1, ocz - 1, ocx + 1, oy0 + 2, ocz + 1, M.gold);
  // escada dentro da torre: lances encostados nas paredes (esquerda, fundo, direita, frente), em volta
  const sw = F ? 3 : 1;
  const ix0 = tx0 + t,
    ix1 = tx1 - t,
    iz0 = t,
    iz1 = T - t;
  const nA = iz1 - sw - iz0 + 1,
    nB = ix1 - sw - ix0 + 1;
  const runs = [
    [nA, i => [ix0, iz0 + i, ix0 + sw - 1, iz0 + i]],
    [nB, i => [ix0 + i, iz1 - sw + 1, ix0 + i, iz1]],
    [nA, i => [ix1 - sw + 1, iz1 - i, ix1, iz1 - i]],
    [nB, i => [ix1 - i, iz0, ix1 - i, iz0 + sw - 1]]
  ];
  const head = b.q(2);
  for (let y = 1, run = 0; y < belfry && nA > 0 && nB > 0; run = (run + 1) % 4)
    for (let i = 0; i < runs[run][0] && y < belfry; i++, y++) {
      const [x0, z0, x1, z1] = runs[run][1](i);
      b.box(x0, y, z0, x1, y, z1, M.castle);
      // cabeça livre em cima do degrau (e o buraco no piso do sino no fim)
      b.box(x0, y + 1, z0, x1, Math.min(belfry, y + head), z1, AIR);
    }
  // flecha (pirâmide alta) com cruz de ouro
  const SP = b.q(6);
  for (let k = 0; k <= SP; k++) {
    const f = 1 - k / (SP + 1);
    const hx = (tw / 2 + (F ? 0.5 : 0.5)) * f;
    for (let zz = -1; zz <= T + 1; zz++)
      for (let xx = tx0 - 1; xx <= tx1 + 1; xx++) {
        if (Math.abs(xx - (tx0 + tx1) / 2) <= hx && Math.abs(zz - T / 2) <= hx * ((T + 1) / tw)) b.set(xx, TH + 1 + k, zz, M.slate);
      }
  }
  const cy = TH + SP + 2;
  b.box(ocx, cy, ocz, ocx, cy + (F ? 4 : 2), ocz, M.gold);
  if (F) b.box(ocx - 1, cy + 3, ocz, ocx + 1, cy + 3, ocz, M.gold);
  void R;
  return out;
});

/** Telhado de duas águas com a cumeeira ao longo de z (igreja: a nave é comprida para trás). */
function gableRoofZ(b, r, y0, roof, gable, t) {
  const e = b.F ? 1 : 1;
  for (let i = 0; ; i++) {
    const y = y0 + i;
    const xa = r.x0 - e + i,
      xb = r.x1 + e - i;
    if (xa > xb) break;
    for (let z = r.z0; z <= r.z1 + e; z++) {
      b.set(xa, y, z, roof);
      b.set(xb, y, z, roof);
      if (xa + 1 < xb) {
        b.set(xa + 1, y, z, roof);
        b.set(xb - 1, y, z, roof);
      }
    }
    if (xa + 2 <= xb - 2) for (let x = xa + 2; x <= xb - 2; x++) for (let l = 0; l < t; l++) b.set(x, y, r.z1 - l, gable);
  }
}

/** Cerca fina (voxel de 0,25 m): mourões a cada 2 m e duas travessas. groundF: chão fino. */
export function fineFence(world, x0, z0, x1, z1, groundF, sc) {
  const len = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) || 1;
  const every = 4 * sc;
  for (let i = 0; i <= len; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / len),
      z = Math.round(z0 + ((z1 - z0) * i) / len);
    const g = groundF(x, z) + 1;
    if (i % every === 0) for (let k = -1; k < 2 * sc + 1; k++) world.setRaw(x, g + k, z, M.darkwood);
    else {
      world.setRaw(x, g + sc - 1, z, M.planks);
      world.setRaw(x, g + 2 * sc - 1, z, M.planks);
    }
  }
}
