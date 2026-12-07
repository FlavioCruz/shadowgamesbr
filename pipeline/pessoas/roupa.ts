/**
 * As peças que vestem o corpo (roupa, sapatos, cabelo, sobrancelhas, olhos) e as malhas leves do corpo (proxies):
 * os ficheiros .mhclo / .proxy do MakeHuman (CC0). Cada vértice da peça é uma mistura de 3 vértices da malha de
 * base mais um desvio medido à escala do corpo; assim a peça segue qualquer corpo, e os pesos do esqueleto vêm
 * dos mesmos 3 vértices.
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const ASSETS = 'pipeline/cache/makehuman/sistema';

export interface Piece {
  name: string;
  dir: string;
  /** Por vértice da peça: os 3 vértices da base, os pesos e o desvio (decímetros, à escala de referência). */
  refs: Int32Array;
  w: Float32Array;
  off: Float32Array;
  /** As medidas de referência (x, y, z): dois vértices da base e a distância entre eles quando a peça foi feita. */
  scales: [number, number, number][];
  /** Faces da peça (índices dos vértices e das coordenadas de textura) e as coordenadas de textura. */
  faces: { v: number[]; t: number[] }[];
  uv: Float32Array;
  /** Os vértices do corpo que a peça tapa (e que saem). */
  hide: Set<number>;
  /** A textura de cor e se tem transparência (cabelo, pestanas). */
  texture: string | null;
  transparent: boolean;
  z: number;
}

/** Lê uma peça; `matFile` troca o material (os olhos: a cor da íris está em eyes/materials). */
export function readPiece(file: string, matFile?: string): Piece {
  const dir = dirname(file);
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  const refs: number[] = [],
    w: number[] = [],
    off: number[] = [];
  const scales: [number, number, number][] = [
    [0, 0, 1],
    [0, 0, 1],
    [0, 0, 1]
  ];
  const hide = new Set<number>();
  let obj = '',
    mat = '',
    z = 50,
    mode = '';
  for (const raw of lines) {
    const l = raw.trim();
    if (!l || l.startsWith('#')) continue;
    const p = l.split(/\s+/);
    if (mode === 'verts' && /^-?\d/.test(p[0])) {
      if (p.length >= 9) {
        refs.push(+p[0], +p[1], +p[2]);
        w.push(+p[3], +p[4], +p[5]);
        off.push(+p[6], +p[7], +p[8]);
      } else {
        refs.push(+p[0], +p[0], +p[0]);
        w.push(1, 0, 0);
        off.push(0, 0, 0);
      }
      continue;
    }
    if (mode === 'delete' && /^\d/.test(p[0])) {
      for (let k = 0; k < p.length; k++) {
        if (p[k + 1] === '-') {
          for (let v = +p[k]; v <= +p[k + 2]; v++) hide.add(v);
          k += 2;
        } else hide.add(+p[k]);
      }
      continue;
    }
    // as palavras-chave não mudam o modo dos números (em alguns cabelos o material vem depois de "verts 0")
    if (p[0] === 'verts') mode = 'verts';
    else if (p[0] === 'delete_verts') mode = 'delete';
    else if (p[0] === 'obj_file') obj = p[1];
    else if (p[0] === 'material') mat = p[1];
    else if (p[0] === 'z_depth') z = +p[1];
    else if (p[0] === 'x_scale') scales[0] = [+p[1], +p[2], +p[3]];
    else if (p[0] === 'y_scale') scales[1] = [+p[1], +p[2], +p[3]];
    else if (p[0] === 'z_scale') scales[2] = [+p[1], +p[2], +p[3]];
  }
  // a malha da peça: faces e coordenadas de textura
  const faces: Piece['faces'] = [];
  const uv: number[] = [];
  for (const l of readFileSync(join(dir, obj), 'utf8').split(/\r?\n/)) {
    const p = l.trim().split(/\s+/);
    if (p[0] === 'vt') uv.push(+p[1], +p[2]);
    else if (p[0] === 'f') {
      const v: number[] = [],
        t: number[] = [];
      for (const c of p.slice(1)) {
        const [a, b] = c.split('/');
        v.push(+a - 1);
        t.push(b ? +b - 1 : -1);
      }
      faces.push({ v, t });
    }
  }
  // o material: a textura de cor
  let texture: string | null = null,
    transparent = false;
  const mf = matFile ?? (mat ? join(dir, mat) : '');
  if (mf && existsSync(mf))
    for (const l of readFileSync(mf, 'utf8').split(/\r?\n/)) {
      const p = l.trim().split(/\s+/);
      if (p[0] === 'diffuseTexture' && p[1]) texture = join(dirname(mf), p[1].split('/').pop()!);
      else if (p[0] === 'transparent') transparent = p[1] === 'True';
    }
  if (texture && !existsSync(texture)) texture = null;
  return { name: dir.split(/[\\/]/).pop()!, dir, refs: Int32Array.from(refs), w: Float32Array.from(w), off: Float32Array.from(off), scales, faces, uv: Float32Array.from(uv), hide, texture, transparent, z };
}

/** As posições da peça sobre o corpo deformado (decímetros). */
export function fitPiece(pc: Piece, pos: Float32Array): Float32Array {
  const s = pc.scales.map(([a, b, ref], ax) => (ref ? Math.abs(pos[a * 3 + ax] - pos[b * 3 + ax]) / ref : 1));
  const n = pc.refs.length / 3;
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++)
    for (let ax = 0; ax < 3; ax++) {
      let v = pc.off[i * 3 + ax] * s[ax];
      for (let k = 0; k < 3; k++) v += pc.w[i * 3 + k] * pos[pc.refs[i * 3 + k] * 3 + ax];
      out[i * 3 + ax] = v;
    }
  return out;
}
