/**
 * Os dados do MakeHuman (CC0; vêm na extensão MPFB e nos pacotes de recursos, extraídos para
 * pipeline/cache/makehuman): a malha de base, as deformações (targets), o esqueleto e os pesos.
 *
 * A malha de base está em decímetros, com y para cima e a frente para +z, na pose em A. Tudo o que sai daqui
 * fica nessas unidades; a passagem a metros faz-se na gravação.
 */
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

export const MH = 'pipeline/cache/makehuman/mpfb/data';

export interface BaseMesh {
  /** Posições (x, y, z por vértice), em decímetros. */
  pos: Float32Array;
  /** As coordenadas de textura (u, v) e, por canto de face, o vértice e a coordenada. */
  uv: Float32Array;
  /** Faces do corpo (quadrados e triângulos): os índices dos vértices e das coordenadas de textura. */
  faces: { v: number[]; t: number[]; group: string }[];
  /** Os vértices de cada grupo (os cubos das articulações, os auxiliares). */
  groups: Map<string, number[]>;
}

export function readBase(): BaseMesh {
  const text = readFileSync(`${MH}/3dobjs/base.obj`, 'utf8');
  const P: number[] = [],
    T: number[] = [];
  const faces: BaseMesh['faces'] = [];
  const groups = new Map<string, Set<number>>();
  let group = '';
  for (const line of text.split('\n')) {
    const p = line.trim().split(/\s+/);
    if (p[0] === 'v') P.push(+p[1], +p[2], +p[3]);
    else if (p[0] === 'vt') T.push(+p[1], +p[2]);
    else if (p[0] === 'g') group = p[1];
    else if (p[0] === 'f') {
      const v: number[] = [],
        t: number[] = [];
      for (const c of p.slice(1)) {
        const [a, b] = c.split('/');
        v.push(+a - 1);
        t.push(b ? +b - 1 : -1);
      }
      faces.push({ v, t, group });
      if (!groups.has(group)) groups.set(group, new Set());
      const g = groups.get(group)!;
      for (const i of v) g.add(i);
    }
  }
  return { pos: Float32Array.from(P), uv: Float32Array.from(T), faces, groups: new Map([...groups].map(([k, s]) => [k, [...s]])) };
}

/** Uma deformação: os vértices que mexe e quanto (decímetros). */
export interface Target {
  idx: Uint32Array;
  d: Float32Array;
}

const targetCache = new Map<string, Target | null>();
export function readTarget(path: string): Target | null {
  if (targetCache.has(path)) return targetCache.get(path)!;
  const f = `${MH}/targets/${path}.target.gz`;
  if (!existsSync(f)) {
    targetCache.set(path, null);
    return null;
  }
  const lines = gunzipSync(readFileSync(f)).toString('utf8').split('\n');
  const idx: number[] = [],
    d: number[] = [];
  for (const l of lines) {
    const p = l.trim().split(/\s+/);
    if (p.length < 4 || p[0].startsWith('#')) continue;
    idx.push(+p[0]);
    d.push(+p[1], +p[2], +p[3]);
  }
  const t = { idx: Uint32Array.from(idx), d: Float32Array.from(d) };
  targetCache.set(path, t);
  return t;
}

export function applyTarget(pos: Float32Array, t: Target | null, w: number): void {
  if (!t || Math.abs(w) < 1e-6) return;
  for (let k = 0; k < t.idx.length; k++) {
    const i = t.idx[k] * 3;
    pos[i] += t.d[k * 3] * w;
    pos[i + 1] += t.d[k * 3 + 1] * w;
    pos[i + 2] += t.d[k * 3 + 2] * w;
  }
}

/** O corpo: valores de 0 a 1 como no MakeHuman (0,5 é a média) e a mistura das três origens (somam 1). */
export interface Macro {
  gender: number;
  age: number;
  muscle: number;
  weight: number;
  height: number;
  proportions: number;
  african: number;
  asian: number;
  caucasian: number;
}

/** Pesos de um valor entre os pontos de uma escala (interpolação linear entre os dois vizinhos). */
function scale(v: number, stops: [number, string][]): [string, number][] {
  if (v <= stops[0][0]) return [[stops[0][1], 1]];
  for (let k = 0; k + 1 < stops.length; k++) {
    const [a, na] = stops[k],
      [b, nb] = stops[k + 1];
    if (v <= b) {
      const t = (v - a) / (b - a);
      return [
        [na, 1 - t],
        [nb, t]
      ].filter(([, w]) => (w as number) > 1e-6) as [string, number][];
    }
  }
  return [[stops[stops.length - 1][1], 1]];
}

/** Aplica as deformações macro (origem × sexo × idade; sexo × idade × músculo × peso; altura; proporções). */
export function applyMacro(pos: Float32Array, m: Macro): void {
  const gender = scale(m.gender, [
    [0, 'female'],
    [1, 'male']
  ]);
  const age = scale(m.age, [
    [0, 'baby'],
    [0.1875, 'child'],
    [0.5, 'young'],
    [1, 'old']
  ]);
  const muscle = scale(m.muscle, [
    [0, 'minmuscle'],
    [0.5, 'averagemuscle'],
    [1, 'maxmuscle']
  ]);
  const weight = scale(m.weight, [
    [0, 'minweight'],
    [0.5, 'averageweight'],
    [1, 'maxweight']
  ]);
  const race: [string, number][] = [
    ['african', m.african],
    ['asian', m.asian],
    ['caucasian', m.caucasian]
  ];
  for (const [r, wr] of race) for (const [g, wg] of gender) for (const [a, wa] of age) applyTarget(pos, readTarget(`macrodetails/${r}-${g}-${a}`), wr * wg * wa);
  for (const [g, wg] of gender)
    for (const [a, wa] of age)
      for (const [mu, wm] of muscle)
        for (const [we, ww] of weight) {
          const w = wg * wa * wm * ww;
          applyTarget(pos, readTarget(`macrodetails/universal-${g}-${a}-${mu}-${we}`), w);
          // a altura e as proporções: a partir do meio, para um lado ou para o outro
          if (m.height !== 0.5) applyTarget(pos, readTarget(`macrodetails/height/${g}-${a}-${mu}-${we}-${m.height < 0.5 ? 'minheight' : 'maxheight'}`), w * Math.abs(m.height - 0.5) * 2);
          if (m.proportions !== 0.5)
            applyTarget(pos, readTarget(`macrodetails/proportions/${g}-${a}-${mu}-${we}-${m.proportions < 0.5 ? 'uncommonproportions' : 'idealproportions'}`), w * Math.abs(m.proportions - 0.5) * 2);
        }
}

/** Um osso do esqueleto: a cabeça e a cauda (decímetros), o pai e o rolamento (convenção do Blender, não usado). */
export interface Bone {
  name: string;
  parent: string;
  head: [number, number, number];
  tail: [number, number, number];
}

interface RigEnd {
  strategy: string;
  cube_name?: string;
  vertex_indices?: number[];
  default_position: number[];
}

/** O esqueleto (rig.<nome>.json) com as articulações tiradas da malha já deformada. */
export function readRig(name: string, base: BaseMesh, pos: Float32Array): Bone[] {
  const rig = JSON.parse(readFileSync(`${MH}/rigs/standard/rig.${name}.json`, 'utf8')) as Record<string, { parent: string; head: RigEnd; tail: RigEnd }>;
  const mean = (idx: number[]): [number, number, number] => {
    let x = 0,
      y = 0,
      z = 0;
    for (const i of idx) (x += pos[i * 3]), (y += pos[i * 3 + 1]), (z += pos[i * 3 + 2]);
    return [x / idx.length, y / idx.length, z / idx.length];
  };
  const at = (e: RigEnd): [number, number, number] => {
    if (e.strategy === 'CUBE' && e.cube_name && base.groups.has(e.cube_name)) return mean(base.groups.get(e.cube_name)!);
    if (e.strategy === 'MEAN' && e.vertex_indices) return mean(e.vertex_indices);
    if (e.strategy === 'VERTEX' && e.vertex_indices) return mean(e.vertex_indices.slice(0, 1));
    throw new Error(`articulação sem estratégia conhecida: ${JSON.stringify(e)}`);
  };
  return Object.entries(rig).map(([n, b]) => ({ name: n, parent: b.parent, head: at(b.head), tail: at(b.tail) }));
}

/** Os pesos (weights.<nome>.json): por osso, os vértices e o peso. */
export function readWeights(name: string): Record<string, [number, number][]> {
  return (JSON.parse(readFileSync(`${MH}/rigs/standard/weights.${name}.json`, 'utf8')) as { weights: Record<string, [number, number][]> }).weights;
}
