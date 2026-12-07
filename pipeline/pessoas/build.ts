/**
 * As pessoas do jogo, feitas dos dados CC0 do MakeHuman (malha, deformações, esqueleto cmu_mb, pesos, roupa,
 * cabelo, peles) e animadas com as capturas de movimento da CMU (livres para qualquer uso; "The data used in this
 * project was obtained from mocap.cs.cmu.edu").
 *
 * Uso: node pipeline/pessoas/build.ts teste   → public/pessoas/teste.glb (uma pessoa vestida a andar, para ver)
 *
 * O esqueleto do glTF tem os eixos de cada osso alinhados com o mundo na pose de ligação (a pose em A do
 * MakeHuman). A animação passa do BVH assim: cada osso roda, no mundo, o que o osso da CMU roda desde a pose de
 * repouso dele, depois de uma correção fixa que leva a direção do osso do MakeHuman à do osso da CMU em
 * repouso. Assim as capturas servem a qualquer corpo sem uma pose intermédia.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import * as THREE from 'three';
import { readBase, applyMacro, readRig, readWeights, type Macro, type Bone } from './mh.ts';
import { readBvh } from './bvh.ts';
import { readPiece, fitPiece, ASSETS, type Piece } from './roupa.ts';
import { Glb } from './glb.ts';
import { simplify } from './simplify.ts';

const DM = 0.1; // decímetros → metros
const CMU = 'pipeline/cache/makehuman/cmu';
/** Os nomes da CMU que o esqueleto do MakeHuman escreve de outra maneira. */
const ALIAS: Record<string, string> = { LeftHandIndex1: 'LeftHandFinger1', RightHandIndex1: 'RightHandFinger1' };
/** Os ossos dos membros (onde a pose de repouso da CMU, em T, difere da do MakeHuman, em A). */
const LIMB = /^(Left|Right)(Arm|ForeArm|Hand|FingerBase|HandFinger1|UpLeg|Leg|Foot|ToeBase)$|^[LR]Thumb$/;

export interface Clip {
  name: string;
  file: string;
  /** Primeiro e último quadro (a 120 por segundo) do trecho usado. */
  from: number;
  to: number;
  /** Tirar o avanço da raiz (o andar no sítio, para a multidão). */
  inPlace?: boolean;
}

export interface Outfit {
  macro: Macro;
  /** A malha do corpo: uma das proxies (male_generic, female_generic, proxy741…). */
  body: string;
  /** A pele (pasta em skins/). */
  skin: string;
  /** As peças (caminhos relativos a ASSETS, sem extensão: clothes/male_casualsuit01/male_casualsuit01…). */
  pieces: string[];
  /** O lado das texturas (px). */
  tex: number;
  /** A parte dos triângulos que fica (o nível de detalhe; 1 = todos). */
  ratio?: number;
}

/** As texturas reduzidas (texturas.py), por ficheiro original. */
function shrink(files: string[], side: number): Map<string, string> {
  const uniq = [...new Set(files)];
  if (!uniq.length) return new Map();
  const out = execFileSync('python', ['pipeline/pessoas/texturas.py', String(side), ...uniq], { encoding: 'utf8' }).trim().split(/\r?\n/);
  return new Map(uniq.map((f, i) => [f, out[i]]));
}

export function buildPerson(o: Outfit, clips: Clip[], out: string): void {
  const base = readBase();
  const pos = Float32Array.from(base.pos);
  applyMacro(pos, o.macro);
  const bones = readRig('cmu_mb', base, pos);
  const weights = readWeights('cmu_mb');
  const index = new Map(bones.map((b, i) => [b.name, i]));

  // as influências de cada vértice da base
  const nv = pos.length / 3;
  const infl: [number, number][][] = Array.from({ length: nv }, () => []);
  for (const [bn, list] of Object.entries(weights)) {
    const bi = index.get(bn);
    if (bi === undefined) continue;
    for (const [v, w] of list) if (v < nv && w > 0) infl[v].push([bi, w]);
  }

  const body = readPiece(`${ASSETS}/proxymeshes/${o.body}/${o.body}.proxy`);
  // cada peça: o caminho sem extensão e, depois de |, um material à parte (os olhos)
  const pieces = o.pieces.map(p => {
    const [path, mat] = p.split('|');
    return readPiece(`${ASSETS}/${path}.mhclo`, mat ? `${ASSETS}/${mat}.mhmat` : undefined);
  });
  // a pele
  const skinMat = readFileSync(`${ASSETS}/skins/${o.skin}/${o.skin}.mhmat`, 'utf8');
  const skinTex = `${ASSETS}/skins/${o.skin}/${/diffuseTexture\s+(\S+)/.exec(skinMat)![1].split('/').pop()}`;
  const tex = shrink([skinTex, ...pieces.map(p => p.texture).filter((t): t is string => !!t)], o.tex);

  // os pés no chão (o corpo vestido: a sola dos sapatos)
  const fitted = [body, ...pieces].map(pc => fitPiece(pc, pos));
  let minY = Infinity;
  for (const f of fitted) for (let i = 1; i < f.length; i += 3) minY = Math.min(minY, f[i]);
  const J = (p: [number, number, number]): THREE.Vector3 => new THREE.Vector3(p[0] * DM, (p[1] - minY) * DM, p[2] * DM);

  const g = new Glb();
  // os ossos: nós com a translação de repouso (eixos alinhados com o mundo)
  const heads = bones.map(bo => J(bo.head));
  const nodes = bones.map((bo, i) => {
    const p = index.get(bo.parent);
    const t = p === undefined ? heads[i] : heads[i].clone().sub(heads[p]);
    return g.node({ name: bo.name, translation: [t.x, t.y, t.z] });
  });
  bones.forEach((bo, i) => {
    const kids = bones.map((c2, j) => (c2.parent === bo.name ? nodes[j] : -1)).filter(x => x >= 0);
    if (kids.length) (g.json.nodes[nodes[i]] as { children?: number[] }).children = kids;
  });
  const roots = bones.map((bo, i) => (index.has(bo.parent) ? -1 : nodes[i])).filter(x => x >= 0);
  const ibm = new Float32Array(bones.length * 16);
  heads.forEach((h, i) => ibm.set(new THREE.Matrix4().makeTranslation(-h.x, -h.y, -h.z).elements, i * 16));
  g.json.skins.push({ joints: nodes, inverseBindMatrices: g.floats(ibm, 'MAT4'), skeleton: roots[0] });

  // o que as peças tapam no corpo: sai a face do corpo cujo vértice principal (o de maior peso) está tapado
  const hidden = new Set<number>();
  for (const pc of pieces) for (const v of pc.hide) hidden.add(v);
  const main = (pc: Piece, i: number) => {
    let k = 0;
    for (let j = 1; j < 3; j++) if (pc.w[i * 3 + j] > pc.w[i * 3 + k]) k = j;
    return pc.refs[i * 3 + k];
  };

  const prims: unknown[] = [];
  let verts = 0,
    tris = 0;
  const part = (pc: Piece, P: Float32Array, texFile: string | null, keepFace: (f: { v: number[] }) => boolean, name: string) => {
    // as influências de cada vértice da peça: as dos 3 vértices da base, pelos pesos
    const n = P.length / 3;
    const JNT = new Uint8Array(n * 4),
      WGT = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const acc = new Map<number, number>();
      for (let k = 0; k < 3; k++) {
        const w = Math.max(0, pc.w[i * 3 + k]);
        if (!w) continue;
        for (const [bi, bw] of infl[pc.refs[i * 3 + k]]) acc.set(bi, (acc.get(bi) ?? 0) + bw * w);
      }
      const top = [...acc].sort((p, q) => q[1] - p[1]).slice(0, 4);
      const s = top.reduce((a2, [, w]) => a2 + w, 0) || 1;
      for (let k = 0; k < 4; k++) {
        JNT[i * 4 + k] = top[k] ? top[k][0] : 0;
        WGT[i * 4 + k] = top[k] ? top[k][1] / s : k === 0 && !top.length ? 1 : 0;
      }
    }
    // normais suaves
    const nrm = new Float32Array(n * 3);
    const a = new THREE.Vector3(),
      b = new THREE.Vector3(),
      c = new THREE.Vector3();
    const faces = pc.faces.filter(keepFace);
    for (const f of faces)
      for (let k = 1; k + 1 < f.v.length; k++) {
        a.fromArray(P, f.v[0] * 3);
        b.fromArray(P, f.v[k] * 3);
        c.fromArray(P, f.v[k + 1] * 3);
        const nn = b.sub(a).cross(c.sub(a));
        for (const v of [f.v[0], f.v[k], f.v[k + 1]]) (nrm[v * 3] += nn.x), (nrm[v * 3 + 1] += nn.y), (nrm[v * 3 + 2] += nn.z);
      }
    const key = new Map<number, number>();
    const POS: number[] = [],
      NRM: number[] = [],
      UV: number[] = [],
      JJ: number[] = [],
      WW: number[] = [],
      IDX: number[] = [];
    const vert = (v: number, t: number): number => {
      const k = v * 1e6 + (t + 1);
      let i = key.get(k);
      if (i !== undefined) return i;
      i = POS.length / 3;
      key.set(k, i);
      POS.push(P[v * 3] * DM, (P[v * 3 + 1] - minY) * DM, P[v * 3 + 2] * DM);
      const nn = new THREE.Vector3(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]).normalize();
      NRM.push(nn.x, nn.y, nn.z);
      UV.push(t >= 0 ? pc.uv[t * 2] : 0, t >= 0 ? 1 - pc.uv[t * 2 + 1] : 0);
      for (let q = 0; q < 4; q++) JJ.push(JNT[v * 4 + q]), WW.push(WGT[v * 4 + q]);
      return i;
    };
    for (const f of faces) for (let k = 1; k + 1 < f.v.length; k++) IDX.push(vert(f.v[0], f.t[0]), vert(f.v[k], f.t[k]), vert(f.v[k + 1], f.t[k + 1]));
    if (!IDX.length) return;
    // o nível de detalhe: menos triângulos, e só os vértices que ficam
    if ((o.ratio ?? 1) < 1) {
      const kept = simplify(Float32Array.from(POS), Float32Array.from(UV), Uint32Array.from(IDX), Math.max(8, Math.round((IDX.length / 3) * o.ratio!)));
      const remap = new Map<number, number>();
      const P2: number[] = [],
        N2: number[] = [],
        U2: number[] = [],
        J2: number[] = [],
        W2: number[] = [];
      IDX.length = 0;
      for (const v of kept) {
        let r = remap.get(v);
        if (r === undefined) {
          r = P2.length / 3;
          remap.set(v, r);
          P2.push(POS[v * 3], POS[v * 3 + 1], POS[v * 3 + 2]);
          N2.push(NRM[v * 3], NRM[v * 3 + 1], NRM[v * 3 + 2]);
          U2.push(UV[v * 2], UV[v * 2 + 1]);
          for (let q = 0; q < 4; q++) J2.push(JJ[v * 4 + q]), W2.push(WW[v * 4 + q]);
        }
        IDX.push(r);
      }
      POS.splice(0, POS.length, ...P2);
      NRM.splice(0, NRM.length, ...N2);
      UV.splice(0, UV.length, ...U2);
      JJ.splice(0, JJ.length, ...J2);
      WW.splice(0, WW.length, ...W2);
    }
    const mat: Record<string, unknown> = { name, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.75 }, doubleSided: pc.transparent };
    if (texFile) {
      const png = texFile.endsWith('.png');
      (mat.pbrMetallicRoughness as Record<string, unknown>).baseColorTexture = { index: g.image(readFileSync(texFile), png ? 'image/png' : 'image/jpeg') };
      if (png) (mat.alphaMode = 'MASK'), (mat.alphaCutoff = 0.4);
    }
    g.json.materials.push(mat);
    prims.push({
      attributes: {
        POSITION: g.floats(Float32Array.from(POS), 'VEC3', 34962, true),
        NORMAL: g.floats(Float32Array.from(NRM), 'VEC3', 34962),
        TEXCOORD_0: g.floats(Float32Array.from(UV), 'VEC2', 34962),
        JOINTS_0: g.ints(Uint8Array.from(JJ), 'VEC4', 34962),
        WEIGHTS_0: g.floats(Float32Array.from(WW), 'VEC4', 34962)
      },
      indices: g.ints(POS.length / 3 > 65535 ? Uint32Array.from(IDX) : Uint16Array.from(IDX), 'SCALAR', 34963),
      material: g.json.materials.length - 1
    });
    verts += POS.length / 3;
    tris += IDX.length / 3;
  };
  part(body, fitted[0], tex.get(skinTex) ?? null, f => !f.v.some(v => hidden.has(main(body, v))), 'pele');
  pieces.forEach((pc, i) => part(pc, fitted[i + 1], pc.texture ? (tex.get(pc.texture) ?? null) : null, () => true, pc.name));

  g.json.meshes.push({ name: 'pessoa', primitives: prims });
  g.node({ name: 'pessoa', mesh: 0, skin: 0 }, true);
  for (const r of roots) (g.json.scenes[0].nodes as number[]).push(r);

  for (const clip of clips) addClip(g, clip, bones, heads, nodes, index);

  mkdirSync(out.replace(/\/[^/]*$/, ''), { recursive: true });
  const size = g.write(out);
  console.log(`${out}: ${verts} vértices, ${tris} triângulos, ${prims.length} peças, ${bones.length} ossos, ${(size / 1024).toFixed(0)} KB`);
}

function addClip(g: Glb, clip: Clip, bones: Bone[], heads: THREE.Vector3[], nodes: number[], index: Map<string, number>): void {
  const bvh = readBvh(`${CMU}/${clip.file}`);
  const byName = new Map(bvh.joints.map((j, i) => [ALIAS[j.name] ?? j.name, i]));
  // a correção fixa de cada osso: a direção do MakeHuman para a da CMU em repouso, só nos membros (a CMU está em T,
  // o MakeHuman em A). No tronco, nas clavículas, no pescoço e na cabeça o osso roda o que o da CMU roda desde o
  // repouso e fica com a anatomia do MakeHuman (copiar a direção levantava os ombros 25°: a clavícula da CMU sobe)
  // em cadeia (braço, antebraço, mão; coxa, perna, pé): cada osso parte da correção do pai e só junta a rotação
  // mínima que falta (no MakeHuman o cotovelo está dobrado para a frente: corrigido sozinho, o antebraço torcia e as
  // palmas ficavam viradas para a frente)
  const mhDir = (b2: Bone): THREE.Vector3 => new THREE.Vector3(...b2.tail).sub(new THREE.Vector3(...b2.head)).normalize();
  const swing: THREE.Quaternion[] = bones.map(() => new THREE.Quaternion());
  const done = new Set<string>();
  const visit = (i: number): void => {
    const bo = bones[i];
    if (done.has(bo.name)) return;
    const pi = index.get(bo.parent);
    if (pi !== undefined) visit(pi);
    done.add(bo.name);
    if (!LIMB.test(bo.name)) return;
    const parentS = pi !== undefined && LIMB.test(bones[pi].name) ? swing[pi] : new THREE.Quaternion();
    const j = byName.get(bo.name);
    const dc = j === undefined || bvh.joints[j].dir.lengthSq() < 1e-10 ? null : bvh.joints[j].dir.clone().normalize();
    if (!dc) {
      swing[i] = parentS.clone();
      return;
    }
    const d1 = mhDir(bo).applyQuaternion(parentS);
    swing[i] = new THREE.Quaternion().setFromUnitVectors(d1, dc).multiply(parentS);
  };
  bones.forEach((_, i) => visit(i));
  const STEP = Math.max(1, Math.round(1 / 30 / bvh.frameTime));
  const frames: number[] = [];
  for (let f = Math.max(0, clip.from); f <= Math.min(bvh.frames - 1, clip.to); f += STEP) frames.push(f);
  const times = Float32Array.from(frames.map((_, i) => i * STEP * bvh.frameTime));
  const tAcc = g.floats(times, 'SCALAR', undefined, true);
  // a escala da raiz: a altura das ancas do corpo sobre a da captura
  const hipsI = index.get('Hips')!;
  const meanY = frames.reduce((s, f) => s + bvh.root[f].y, 0) / frames.length;
  const k = heads[hipsI].y / meanY;
  const r0 = bvh.root[frames[0]],
    r1 = bvh.root[frames[frames.length - 1]];
  const channels: unknown[] = [],
    samplers: unknown[] = [];
  // a rotação de cada osso no mundo, por quadro
  const W = bones.map((bo, i) => {
    const j = byName.get(bo.name);
    return frames.map(f => (j === undefined ? new THREE.Quaternion() : bvh.world[f][j].clone().multiply(swing[i])));
  });
  // a cabeça direita: a inclinação média da cabeça para a frente (no referencial do corpo) volta à do repouso do
  // MakeHuman (há sujeitos da CMU que andam a olhar para o chão)
  const headI = index.get('Head');
  if (headI !== undefined) {
    const hb = bones[headI];
    const dHead = new THREE.Vector3(...hb.tail).sub(new THREE.Vector3(...hb.head)).normalize();
    const restPitch = Math.atan2(dHead.z, dHead.y);
    const lat = frames.map((_, n) => {
      const l = new THREE.Vector3(1, 0, 0).applyQuaternion(W[hipsI][n]);
      l.y = 0;
      return l.lengthSq() > 1e-8 ? l.normalize() : new THREE.Vector3(1, 0, 0);
    });
    let sum = 0;
    frames.forEach((_, n) => {
      const d = dHead.clone().applyQuaternion(W[headI][n]);
      const fwd = new THREE.Vector3(0, 1, 0).cross(lat[n]).negate();
      sum += Math.atan2(d.dot(fwd), d.y);
    });
    const corr = restPitch - sum / frames.length;
    if (Math.abs(corr) > 0.02) frames.forEach((_, n) => W[headI][n].premultiply(new THREE.Quaternion().setFromAxisAngle(lat[n], corr)));
  }
  bones.forEach((bo, i) => {
    const pi = index.get(bo.parent);
    const q = new Float32Array(frames.length * 4);
    frames.forEach((_, n) => {
      const L = pi === undefined ? W[i][n].clone() : W[pi][n].clone().invert().multiply(W[i][n]);
      L.normalize().toArray(q, n * 4);
    });
    samplers.push({ input: tAcc, output: g.floats(q, 'VEC4'), interpolation: 'LINEAR' });
    channels.push({ sampler: samplers.length - 1, target: { node: nodes[i], path: 'rotation' } });
  });
  // a raiz: a altura e o balanço (e o avanço, se não for no sítio)
  const tr = new Float32Array(frames.length * 3);
  frames.forEach((f, n) => {
    const r = bvh.root[f];
    const u = frames.length > 1 ? n / (frames.length - 1) : 0;
    const dx = clip.inPlace ? r.x - (r0.x + (r1.x - r0.x) * u) : r.x - r0.x,
      dz = clip.inPlace ? r.z - (r0.z + (r1.z - r0.z) * u) : r.z - r0.z;
    tr[n * 3] = heads[hipsI].x + dx * k;
    tr[n * 3 + 1] = r.y * k;
    tr[n * 3 + 2] = heads[hipsI].z + dz * k;
  });
  samplers.push({ input: tAcc, output: g.floats(tr, 'VEC3'), interpolation: 'LINEAR' });
  channels.push({ sampler: samplers.length - 1, target: { node: nodes[hipsI], path: 'translation' } });
  g.json.animations.push({ name: clip.name, channels, samplers });
}

if (process.argv[2] === 'teste') {
  buildPerson(
    {
      macro: { gender: 1, age: 0.5, muscle: 0.5, weight: 0.55, height: 0.5, proportions: 0.5, african: 0.45, asian: 0.05, caucasian: 0.5 },
      body: 'male_generic',
      skin: 'young_african_male',
      pieces: ['clothes/male_casualsuit03/male_casualsuit03', 'clothes/shoes01/shoes01', 'hair/short02/short02', 'eyebrows/eyebrow001/eyebrow001', 'eyes/low-poly/low-poly|eyes/materials/brown'],
      tex: 1024
    },
    [
      { name: 'andar', file: '07_01.bvh', from: 60, to: 316 },
      { name: 'a08', file: '08_01.bvh', from: 20, to: 277 },
      { name: 'a16', file: '16_15.bvh', from: 20, to: 471 },
      { name: 'a35', file: '35_01.bvh', from: 20, to: 358 }
    ],
    'public/pessoas/teste.glb'
  );
}
