/**
 * Ficheiros BVH (as capturas de movimento da CMU, na conversão para BVH): a hierarquia (desvios e canais) e os
 * quadros. Dá, por quadro, a rotação de cada articulação no mundo (relativa à pose de repouso do BVH, em que
 * todos os eixos estão alinhados com o mundo) e a posição da raiz.
 */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

export interface BvhJoint {
  name: string;
  parent: number;
  offset: THREE.Vector3;
  channels: string[];
  /** O desvio do primeiro filho (ou da ponta): a direção do osso em repouso. */
  dir: THREE.Vector3;
}

export interface Bvh {
  joints: BvhJoint[];
  frames: number;
  frameTime: number;
  /** Rotação no mundo de cada articulação em cada quadro (quadro × articulação). */
  world: THREE.Quaternion[][];
  /** Posição da raiz em cada quadro. */
  root: THREE.Vector3[];
}

export function readBvh(file: string): Bvh {
  const tok = readFileSync(file, 'utf8').split(/\s+/).filter(Boolean);
  let k = 0;
  const joints: BvhJoint[] = [];
  const stack: number[] = [];
  let lastEnd = false;
  while (tok[k] !== 'MOTION') {
    const t = tok[k++];
    if (t === 'ROOT' || t === 'JOINT') {
      joints.push({ name: tok[k++], parent: stack.length ? stack[stack.length - 1] : -1, offset: new THREE.Vector3(), channels: [], dir: new THREE.Vector3() });
      lastEnd = false;
    } else if (t === 'End') {
      k++; // Site
      lastEnd = true;
    } else if (t === '{') stack.push(lastEnd ? -2 : joints.length - 1);
    else if (t === '}') stack.pop();
    else if (t === 'OFFSET') {
      const v = new THREE.Vector3(+tok[k], +tok[k + 1], +tok[k + 2]);
      k += 3;
      const cur = stack[stack.length - 1];
      if (cur === -2) {
        // a ponta: a direção do último osso
        const owner = stack[stack.length - 2];
        if (joints[owner].dir.lengthSq() === 0) joints[owner].dir.copy(v);
      } else {
        joints[cur].offset.copy(v);
        const p = joints[cur].parent;
        if (p >= 0 && joints[p].dir.lengthSq() === 0 && v.lengthSq() > 1e-8) joints[p].dir.copy(v);
      }
    } else if (t === 'CHANNELS') {
      const n = +tok[k++];
      joints[joints.length - 1].channels = tok.slice(k, k + n);
      k += n;
    }
  }
  k++;
  const frames = +tok[k + 1];
  const frameTime = +tok[k + 4];
  k += 5;
  const world: THREE.Quaternion[][] = [];
  const root: THREE.Vector3[] = [];
  const q = new THREE.Quaternion(),
    axisQ = new THREE.Quaternion();
  const AX = { X: new THREE.Vector3(1, 0, 0), Y: new THREE.Vector3(0, 1, 0), Z: new THREE.Vector3(0, 0, 1) } as const;
  for (let f = 0; f < frames; f++) {
    const W: THREE.Quaternion[] = [];
    const rp = new THREE.Vector3();
    for (let j = 0; j < joints.length; j++) {
      q.identity();
      for (const ch of joints[j].channels) {
        const v = +tok[k++];
        if (ch === 'Xposition') rp.x = v;
        else if (ch === 'Yposition') rp.y = v;
        else if (ch === 'Zposition') rp.z = v;
        else {
          // as rotações na ordem dos canais, cada uma no eixo local já rodado (R = R1 · R2 · R3)
          axisQ.setFromAxisAngle(AX[ch[0] as 'X' | 'Y' | 'Z'], (v * Math.PI) / 180);
          q.multiply(axisQ);
        }
      }
      const p = joints[j].parent;
      W.push(p >= 0 ? W[p].clone().multiply(q) : q.clone());
    }
    world.push(W);
    root.push(rp);
  }
  return { joints, frames, frameTime, world, root };
}
