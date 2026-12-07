/**
 * As pessoas do jogo, feitas dos dados CC0 do MakeHuman (malha, deformações, esqueleto cmu_mb, pesos, roupa,
 * cabelo, peles) e animadas com as capturas de movimento da CMU (livres para qualquer uso; "The data used in this
 * project was obtained from mocap.cs.cmu.edu").
 *
 * Cada pessoa sai em dois ficheiros: <nome>.glb (a malha de perto e a de longe, cada uma numa peça só com o atlas,
 * o esqueleto e os clipes) e <nome>.webp (o atlas: pele, roupa, sapatos, cabelo, sobrancelhas, olhos).
 *
 * O esqueleto do glTF tem os eixos de cada osso alinhados com o mundo na pose de ligação (a pose em A do
 * MakeHuman). A animação passa do BVH assim: cada osso roda, no mundo, o que o osso da CMU roda desde a pose de
 * repouso dele; nos membros, depois de uma correção fixa em cadeia que leva a direção do osso do MakeHuman à do
 * osso da CMU em repouso (a CMU está em T, o MakeHuman em A).
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import * as THREE from 'three';
import { readBase, applyMacro, readRig, readWeights, type Macro, type Bone, type BaseMesh } from './mh.ts';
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
  /** Em ciclo, no sítio e virado para +z (a multidão): procura o fim do ciclo e tira o avanço e o rumo. */
  loop?: boolean;
  /** O ciclo mais curto aceite (s). */
  minCycle?: number;
  /** A altura das ancas de pé na captura (as unidades do BVH): a escala do corpo. Sem ela, a média do clipe, que
   * num clipe sentado poria as ancas à altura de pé. */
  standY?: number;
  /** Clipe sem andar (sentado, à espera): o rumo é sempre o do corpo, nunca o do deslocamento da raiz (quem se
   * ajeita na cadeira ou dá dois passos na paragem desloca-se uns palmos para um lado qualquer). */
  still?: boolean;
  /** Rodar o clipe (rad) depois de o virar para +z: no 114_05 o rumo das ancas sai 90° ao lado de para onde a
   * pessoa olha sentada (visto nas capturas). */
  turn?: number;
}

export interface PieceSpec {
  /** Caminho relativo a ASSETS, sem extensão (clothes/male_casualsuit01/male_casualsuit01…). */
  path: string;
  /** Outro material (os olhos: eyes/materials/brown). */
  mat?: string;
  /** Zonas da textura com outra cor (frações x0, y0, x1, y1; tom, saturação e valor relativos; tons de origem). */
  recolor?: { box: [number, number, number, number]; hsv: [number, number, number]; from?: [number, number] }[];
}

export interface Outfit {
  macro: Macro;
  /** A malha do corpo: uma das proxies (male_generic, female_generic…). */
  body: string;
  /** A pele (pasta em skins/ do pacote de sistema, ou skins01/skins/<pasta>) e um tom a multiplicar (RGB). */
  skin: string;
  skinTint?: [number, number, number];
  pieces: PieceSpec[];
  /** O lado do atlas (px). */
  atlas: number;
  /** A parte dos triângulos que fica de perto e de longe. */
  near: number;
  far: number;
}

/** O lugar de cada tipo de peça no atlas (frações x0, y0, x1, y1). */
const SLOT: Record<string, [number, number, number, number]> = {
  skin: [0, 0, 0.5, 0.5],
  clothes: [0.5, 0, 1, 0.5],
  clothes2: [0.5, 0.5, 0.75, 0.75],
  shoes: [0, 0.5, 0.25, 0.75],
  hair: [0.25, 0.5, 0.5, 0.75],
  eyebrows: [0, 0.75, 0.125, 0.875],
  eyes: [0.125, 0.75, 0.25, 0.875],
  eyelashes: [0.25, 0.75, 0.375, 0.875]
};
const slotOf = (path: string, used: Set<string>): string => {
  let s = path.startsWith('hair/') ? 'hair' : path.startsWith('eyebrows/') ? 'eyebrows' : path.startsWith('eyes/') ? 'eyes' : path.startsWith('eyelashes/') ? 'eyelashes' : /shoes/.test(path) ? 'shoes' : 'clothes';
  if (s === 'clothes' && used.has('clothes')) s = 'clothes2';
  used.add(s);
  return s;
};

let baseCache: BaseMesh | null = null;

/** Uma malha (as peças juntas numa só, com as coordenadas do atlas). */
interface Merged {
  pos: number[];
  nrm: number[];
  uv: number[];
  jnt: number[];
  wgt: number[];
  idx: number[];
}

export function buildPerson(o: Outfit, clips: Clip[], outBase: string): { verts: [number, number]; size: number } {
  const base = (baseCache ??= readBase());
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
  const pieces = o.pieces.map(p => readPiece(`${ASSETS}/${p.path}.mhclo`, p.mat ? `${ASSETS}/${p.mat}.mhmat` : undefined));
  const skinDir = o.skin.includes('/') ? `pipeline/cache/makehuman/${o.skin}` : `${ASSETS}/skins/${o.skin}`;
  const skinName = o.skin.split('/').pop()!;
  const skinMat = readFileSync(`${skinDir}/${skinName}.mhmat`, 'utf8');
  const skinTex = `${skinDir}/${/diffuseTexture\s+(\S+)/.exec(skinMat)![1].split('/').pop()}`;

  // o atlas
  const used = new Set<string>(['skin']);
  const slots = pieces.map((_, i) => slotOf(o.pieces[i].path, used));
  const rects = [SLOT.skin, ...slots.map(s => SLOT[s])];
  mkdirSync(outBase.replace(/\/[^/]*$/, ''), { recursive: true });
  const req = {
    side: o.atlas,
    out: `${outBase}.webp`,
    parts: [
      { file: skinTex, rect: SLOT.skin, tint: o.skinTint },
      ...pieces.map((pc, i) => ({ file: pc.texture, rect: rects[i + 1], recolor: o.pieces[i].recolor, color: [0.9, 0.9, 0.9], alphaBoost: slots[i] === 'hair' || slots[i] === 'eyebrows' ? 3 : undefined }))
    ]
  };
  mkdirSync('pipeline/cache/makehuman/tex', { recursive: true });
  const reqFile = `pipeline/cache/makehuman/tex/${outBase.replace(/[\/]/g, '_')}.atlas.json`;
  writeFileSync(reqFile, JSON.stringify(req));
  execFileSync('python', ['pipeline/pessoas/atlas.py', reqFile], { encoding: 'utf8' });

  // os pés no chão (a sola dos sapatos)
  const fitted = [body, ...pieces].map(pc => fitPiece(pc, pos));
  let minY = Infinity;
  for (const f of fitted) for (let i = 1; i < f.length; i += 3) minY = Math.min(minY, f[i]);
  const J = (p: [number, number, number]): THREE.Vector3 => new THREE.Vector3(p[0] * DM, (p[1] - minY) * DM, p[2] * DM);

  // o que as peças tapam no corpo: sai a face do corpo cujo vértice principal (o de maior peso) está tapado
  const hidden = new Set<number>();
  for (const pc of pieces) for (const v of pc.hide) hidden.add(v);
  const main = (pc: Piece, i: number) => {
    let k = 0;
    for (let j = 1; j < 3; j++) if (pc.w[i * 3 + j] > pc.w[i * 3 + k]) k = j;
    return pc.refs[i * 3 + k];
  };

  // de longe: cada tipo de peça com a sua parte de triângulos; sem olhos, sobrancelhas e pestanas (não se veem e,
  // sobre a cabeça simplificada, ficavam soltos)
  const FAR: Record<string, number> = { skin: 2.2, clothes: 1, clothes2: 1, shoes: 1, hair: 2.5 };
  const merge = (ratio: number): Merged => {
    const m: Merged = { pos: [], nrm: [], uv: [], jnt: [], wgt: [], idx: [] };
    const part = (pc: Piece, P: Float32Array, rect: [number, number, number, number], keepFace: (f: { v: number[] }) => boolean, ratio: number, slot: string) => {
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
        WW: number[] = [];
      let IDX: number[] = [];
      const [rx0, ry0, rx1, ry1] = rect;
      // a margem do atlas (atlas.py deixa 4 px de cada lado)
      const pad = 4 / o.atlas;
      const vert = (v: number, t: number): number => {
        const k = v * 1e6 + (t + 1);
        let i = key.get(k);
        if (i !== undefined) return i;
        i = POS.length / 3;
        key.set(k, i);
        POS.push(P[v * 3] * DM, (P[v * 3 + 1] - minY) * DM, P[v * 3 + 2] * DM);
        const nn = new THREE.Vector3(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]).normalize();
        NRM.push(nn.x, nn.y, nn.z);
        const u = t >= 0 ? Math.min(1, Math.max(0, pc.uv[t * 2])) : 0.5,
          w = t >= 0 ? Math.min(1, Math.max(0, 1 - pc.uv[t * 2 + 1])) : 0.5;
        UV.push(rx0 + pad + u * (rx1 - rx0 - 2 * pad), ry0 + pad + w * (ry1 - ry0 - 2 * pad));
        for (let q = 0; q < 4; q++) JJ.push(JNT[v * 4 + q]), WW.push(WGT[v * 4 + q]);
        return i;
      };
      for (const f of faces) for (let k = 1; k + 1 < f.v.length; k++) IDX.push(vert(f.v[0], f.t[0]), vert(f.v[k], f.t[k]), vert(f.v[k + 1], f.t[k + 1]));
      if (!IDX.length) return;
      const before = IDX.length / 3;
      // de longe, o cabelo e os sapatos (cada face com as suas coordenadas de textura: tudo costura, nada caía)
      // soldam-se pela posição; a textura destas peças é quase de uma cor e a distorção não se vê
      const weldAll = ratio < 0.4 && (slot === 'hair' || slot === 'shoes');
      if (weldAll) {
        const first = new Map<string, number>();
        IDX = IDX.map(v => {
          const k = `${POS[v * 3].toFixed(4)},${POS[v * 3 + 1].toFixed(4)},${POS[v * 3 + 2].toFixed(4)}`;
          let f = first.get(k);
          if (f === undefined) first.set(k, (f = v));
          return f;
        });
      }
      if (ratio < 1) IDX = Array.from(simplify(Float32Array.from(POS), Float32Array.from(UV), Uint32Array.from(IDX), Math.max(8, Math.round((IDX.length / 3) * ratio)), ratio < 0.4, !weldAll));
      if (process.env.PESSOAS_DEBUG) console.log(`  ${pc.name}: ${before} → ${IDX.length / 3} triângulos (alvo ${(ratio * 100).toFixed(0)}%)`);
      // só os vértices usados, a juntar à malha
      const remap = new Map<number, number>();
      for (const v of IDX) {
        let r = remap.get(v);
        if (r === undefined) {
          r = m.pos.length / 3;
          remap.set(v, r);
          m.pos.push(POS[v * 3], POS[v * 3 + 1], POS[v * 3 + 2]);
          m.nrm.push(NRM[v * 3], NRM[v * 3 + 1], NRM[v * 3 + 2]);
          m.uv.push(UV[v * 2], UV[v * 2 + 1]);
          for (let q = 0; q < 4; q++) m.jnt.push(JJ[v * 4 + q]), m.wgt.push(WW[v * 4 + q]);
        }
        m.idx.push(r);
      }
    };
    const far = ratio < 0.3;
    const r = (slot: string) => (far ? Math.min(1, ratio * (FAR[slot] ?? 0)) : ratio);
    part(body, fitted[0], rects[0], f => !f.v.some(v => hidden.has(main(body, v))), r('skin'), 'skin');
    pieces.forEach((pc, i) => {
      const ri = r(slots[i]);
      if (ri > 0) part(pc, fitted[i + 1], rects[i + 1], () => true, ri, slots[i]);
    });
    return m;
  };

  const g = new Glb();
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
  g.json.materials.push({ name: 'pessoa', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.8 }, alphaMode: 'MASK', alphaCutoff: 0.4 });
  const verts: number[] = [];
  for (const [name, ratio] of [
    ['perto', o.near],
    ['longe', o.far]
  ] as const) {
    const m = merge(ratio);
    verts.push(m.pos.length / 3);
    g.json.meshes.push({
      name,
      primitives: [
        {
          attributes: {
            POSITION: g.floats(Float32Array.from(m.pos), 'VEC3', 34962, true),
            NORMAL: g.floats(Float32Array.from(m.nrm), 'VEC3', 34962),
            TEXCOORD_0: g.floats(Float32Array.from(m.uv), 'VEC2', 34962),
            JOINTS_0: g.ints(Uint8Array.from(m.jnt), 'VEC4', 34962),
            WEIGHTS_0: g.floats(Float32Array.from(m.wgt), 'VEC4', 34962)
          },
          indices: g.ints(m.pos.length / 3 > 65535 ? Uint32Array.from(m.idx) : Uint16Array.from(m.idx), 'SCALAR', 34963),
          material: 0
        }
      ]
    });
    g.node({ name, mesh: g.json.meshes.length - 1, skin: 0 }, true);
  }
  for (const r of roots) (g.json.scenes[0].nodes as number[]).push(r);
  for (const clip of clips) addClip(g, clip, bones, heads, nodes, index);
  const size = g.write(`${outBase}.glb`);
  return { verts: [verts[0], verts[1]], size };
}

function addClip(g: Glb, clip: Clip, bones: Bone[], heads: THREE.Vector3[], nodes: number[], index: Map<string, number>): void {
  const bvh = readBvh(`${CMU}/${clip.file}`);
  const byName = new Map(bvh.joints.map((j, i) => [ALIAS[j.name] ?? j.name, i]));
  // a correção fixa de cada osso dos membros, em cadeia (braço, antebraço, mão; coxa, perna, pé): cada osso parte da
  // correção do pai e só junta a rotação mínima que falta para a direção do osso da CMU em repouso. No tronco, nas
  // clavículas, no pescoço e na cabeça não há correção: o osso roda o que o da CMU roda desde o repouso e fica com a
  // anatomia do MakeHuman (copiar a direção levantava os ombros 25°; corrigido sozinho, o antebraço torcia)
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
  const hipsI = index.get('Hips')!;
  const hipsJ = byName.get('Hips')!;
  // o rumo: para onde anda (o avanço da raiz) ou, parado, para onde olham as ancas
  // o rumo do corpo pelo eixo de lado das ancas (a esquerda, +x em repouso), que fica deitado mesmo sentado (o eixo
  // da frente das ancas inclina-se para cima quando a bacia roda para trás, e o rumo sentado saía ao acaso)
  const yawAt = (f: number) => {
    const left = new THREE.Vector3(1, 0, 0).applyQuaternion(bvh.world[f][hipsJ]);
    const fw = left.cross(new THREE.Vector3(0, 1, 0));
    return Math.atan2(fw.x, fw.z);
  };
  let from = Math.max(0, clip.from),
    to = Math.min(bvh.frames - 1, clip.to);
  // o fim do ciclo: o quadro mais parecido com o primeiro (rotações dos ossos sem o rumo, e a altura da raiz)
  if (clip.loop) {
    const min = Math.round((clip.minCycle ?? 0.8) / bvh.frameTime);
    const diff = (a: number, b: number) => {
      let d = 0;
      const ya = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yawAt(a)),
        yb = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yawAt(b));
      for (let j = 0; j < bvh.joints.length; j++) d += ya.clone().multiply(bvh.world[a][j]).angleTo(yb.clone().multiply(bvh.world[b][j]));
      return d + Math.abs(bvh.root[a].y - bvh.root[b].y) * 0.3;
    };
    let best = to,
      bestD = Infinity;
    for (let b = from + min; b <= to; b++) {
      const d = diff(from, b);
      if (d < bestD) (bestD = d), (best = b);
    }
    to = best - 1;
  }
  const frames: number[] = [];
  for (let f = from; f <= to; f += STEP) frames.push(f);
  const times = Float32Array.from(frames.map((_, i) => i * STEP * bvh.frameTime));
  const tAcc = g.floats(times, 'SCALAR', undefined, true);
  // a escala da raiz: a altura das ancas do corpo sobre a da captura
  const meanY = frames.reduce((s, f) => s + bvh.root[f].y, 0) / frames.length;
  const k = heads[hipsI].y / (clip.standY ?? meanY);
  const midX = frames.reduce((s, f) => s + bvh.root[f].x, 0) / frames.length,
    midZ = frames.reduce((s, f) => s + bvh.root[f].z, 0) / frames.length;
  const r0 = bvh.root[from],
    r1 = bvh.root[to + 1 <= bvh.frames - 1 ? to + 1 : to];
  const disp = new THREE.Vector3(r1.x - r0.x, 0, r1.z - r0.z);
  const dur = ((to + 1 - from) * bvh.frameTime);
  // virado para +z: tira o rumo (do avanço, se anda; das ancas, se está parado)
  const meanYaw = () => {
    // a média dos rumos pelo vetor (não pelos ângulos, que dão a volta em ±π)
    let sx = 0,
      sz = 0;
    for (const f of frames) (sx += Math.sin(yawAt(f))), (sz += Math.cos(yawAt(f)));
    return Math.atan2(sx, sz);
  };
  const heading = (clip.loop ? (!clip.still && disp.length() * k > 0.3 ? Math.atan2(disp.x, disp.z) : meanYaw()) : 0) - (clip.turn ?? 0);
  const unyaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -heading);
  const channels: unknown[] = [],
    samplers: unknown[] = [];
  // a rotação de cada osso no mundo, por quadro
  const W = bones.map((bo, i) => {
    const j = byName.get(bo.name);
    return frames.map(f => unyaw.clone().multiply(j === undefined ? new THREE.Quaternion() : bvh.world[f][j].clone().multiply(swing[i])));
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
  // a raiz: a altura e o balanço (e o avanço, se não for em ciclo)
  const tr = new Float32Array(frames.length * 3);
  frames.forEach((f, n) => {
    const r = bvh.root[f];
    const u = (f - from) / Math.max(1, to + 1 - from);
    const off = clip.loop ? new THREE.Vector3(r.x - (r0.x + disp.x * u), 0, r.z - (r0.z + disp.z * u)) : new THREE.Vector3(r.x - r0.x, 0, r.z - r0.z);
    // (parados: à volta do ponto médio, sem deriva)
    if (clip.still) off.set(r.x - midX, 0, r.z - midZ);
    off.applyQuaternion(unyaw).multiplyScalar(k);
    tr[n * 3] = heads[hipsI].x + off.x;
    tr[n * 3 + 1] = r.y * k;
    tr[n * 3 + 2] = heads[hipsI].z + off.z;
  });
  samplers.push({ input: tAcc, output: g.floats(tr, 'VEC3'), interpolation: 'LINEAR' });
  channels.push({ sampler: samplers.length - 1, target: { node: nodes[hipsI], path: 'translation' } });
  // a velocidade do passo (m/s), para a multidão andar sem os pés escorregarem
  g.json.animations.push({ name: clip.name, channels, samplers, extras: { speed: clip.loop ? (disp.length() * k) / dur : 0, duration: dur } });
}

/** Os clipes comuns a todas as pessoas. */
export const CLIPS: Clip[] = [
  { name: 'andar', file: '35_01.bvh', from: 40, to: 358, loop: true, minCycle: 0.9 },
  { name: 'parado', file: '111_28.bvh', from: 120, to: 1900, loop: true, minCycle: 4 },
  { name: 'correr', file: '09_01.bvh', from: 0, to: 148, loop: true, minCycle: 0.55 },
  // sentado num banco (114_05, "sitting in chair": sentado e quieto até ao quadro ~1250) e à espera do autocarro
  // (40_10, "wait for bus")
  { name: 'sentado', file: '114_05.bvh', from: 60, to: 1200, loop: true, minCycle: 4, standY: 17.2, still: true, turn: Math.PI / 2 },
  { name: 'esperar', file: '40_10.bvh', from: 600, to: 2400, loop: true, minCycle: 4, still: true }
];

if (process.argv[2] === 'teste') {
  const r = buildPerson(
    {
      macro: { gender: 1, age: 0.5, muscle: 0.5, weight: 0.55, height: 0.5, proportions: 0.5, african: 0.45, asian: 0.05, caucasian: 0.5 },
      body: 'male_generic',
      skin: 'young_african_male',
      pieces: [
        { path: 'clothes/male_casualsuit02/male_casualsuit02', recolor: [{ box: [0, 0, 1, 0.42], hsv: [0.98, 1.1, 0.9] }, { box: [0.85, 0, 1, 1], hsv: [0.98, 1.1, 0.9] }] },
        { path: 'clothes/shoes01/shoes01' },
        { path: 'hair/short02/short02' },
        { path: 'eyebrows/eyebrow001/eyebrow001' },
        { path: 'eyes/low-poly/low-poly', mat: 'eyes/materials/brown' }
      ],
      atlas: 1024,
      near: 0.5,
      far: 0.1
    },
    CLIPS,
    'public/pessoas/teste'
  );
  console.log(`public/pessoas/teste: ${r.verts[0]} + ${r.verts[1]} vértices, ${(r.size / 1024).toFixed(0)} KB`);
}
