/**
 * Geometrias de baixo polígono feitas no código, com cor por vértice (e `glow` nas partes que acendem à
 * noite): as árvores, o candeeiro, o carro e o boneco.
 */
import * as THREE from 'three';

type RGB = [number, number, number];

/** Junta várias geometrias (cada uma com uma cor e brilho) numa só, sem índice. */
export function merge(parts: { geo: THREE.BufferGeometry; color: RGB | ((y: number) => RGB); glow?: number; m?: THREE.Matrix4 }[]): THREE.BufferGeometry {
  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    glow: number[] = [];
  for (const { geo, color, glow: g = 0, m } of parts) {
    const ge = geo.index ? geo.toNonIndexed() : geo;
    if (m) ge.applyMatrix4(m);
    ge.computeVertexNormals();
    const p = ge.getAttribute('position'),
      n = ge.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      const c = typeof color === 'function' ? color(p.getY(i)) : color;
      col.push(c[0], c[1], c[2]);
      glow.push(g);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1));
  out.computeBoundingSphere();
  return out;
}

const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

/** Árvore de folha larga (plátano, tília): tronco e copa em três bolas (~9 m de altura na escala 1). */
export function broadleafTree(): THREE.BufferGeometry {
  const trunk = new THREE.CylinderGeometry(0.18, 0.28, 3.6, 6);
  const crown = new THREE.IcosahedronGeometry(2.6, 1);
  const green = (k: number): RGB => [0.22 * k, 0.36 * k, 0.16 * k];
  return merge([
    { geo: trunk, color: [0.32, 0.25, 0.19], m: at(0, 1.8, 0) },
    { geo: crown, color: green(1), m: at(0, 5.6, 0, 0, 0, 0, 1.1, 0.9, 1.1) },
    { geo: crown.clone(), color: green(0.9), m: at(1.3, 4.8, 0.6, 0, 1, 0, 0.7, 0.6, 0.7) },
    { geo: crown.clone(), color: green(1.08), m: at(-1.1, 5.1, -0.8, 0, 2, 0, 0.75, 0.65, 0.75) }
  ]);
}

/** Pinheiro manso / cipreste: tronco e copa em camadas. */
export function needleTree(): THREE.BufferGeometry {
  const trunk = new THREE.CylinderGeometry(0.16, 0.26, 4, 6);
  const cone = new THREE.ConeGeometry(2.2, 3.4, 7);
  return merge([
    { geo: trunk, color: [0.3, 0.22, 0.16], m: at(0, 2, 0) },
    { geo: cone, color: [0.14, 0.27, 0.15], m: at(0, 4.6, 0) },
    { geo: cone.clone(), color: [0.16, 0.3, 0.16], m: at(0, 6.2, 0, 0, 0.6, 0, 0.75, 0.85, 0.75) },
    { geo: cone.clone(), color: [0.17, 0.32, 0.17], m: at(0, 7.6, 0, 0, 1.2, 0, 0.45, 0.7, 0.45) }
  ]);
}

/** Candeeiro de ferro do Porto: coluna verde-escura, braço e lanterna (que acende). */
export function streetLamp(): THREE.BufferGeometry {
  const dark: RGB = [0.1, 0.14, 0.12];
  return merge([
    { geo: new THREE.CylinderGeometry(0.16, 0.22, 0.8, 8), color: dark, m: at(0, 0.4, 0) },
    { geo: new THREE.CylinderGeometry(0.07, 0.1, 4.6, 6), color: dark, m: at(0, 2.9, 0) },
    { geo: new THREE.BoxGeometry(1.1, 0.07, 0.07), color: dark, m: at(0.5, 5.1, 0) },
    { geo: new THREE.CylinderGeometry(0.22, 0.12, 0.5, 6), color: [1, 0.82, 0.5], glow: 1, m: at(1.0, 4.8, 0) },
    { geo: new THREE.ConeGeometry(0.3, 0.3, 6), color: dark, m: at(1.0, 5.2, 0) }
  ]);
}

/** Carro compacto (4,1 × 1,75 m), sem rodas: a cor vem da instância (ou do material, no carro do jogador). */
export function carBody(): THREE.BufferGeometry {
  const paint: RGB = [1, 1, 1];
  const glass: RGB = [0.08, 0.1, 0.12];
  const black: RGB = [0.05, 0.05, 0.05];
  return merge([
    { geo: new THREE.BoxGeometry(1.74, 0.62, 4.1), color: paint, m: at(0, 0.62, 0) },
    { geo: new THREE.BoxGeometry(1.56, 0.56, 2.1), color: glass, m: at(0, 1.2, 0.15) },
    { geo: new THREE.BoxGeometry(1.5, 0.08, 2.0), color: paint, m: at(0, 1.5, 0.15) },
    { geo: new THREE.BoxGeometry(1.76, 0.2, 0.12), color: black, m: at(0, 0.42, -2.06) },
    { geo: new THREE.BoxGeometry(1.76, 0.2, 0.12), color: black, m: at(0, 0.42, 2.06) },
    { geo: new THREE.BoxGeometry(0.34, 0.14, 0.05), color: [1, 0.96, 0.85], glow: 1, m: at(-0.6, 0.72, -2.06) },
    { geo: new THREE.BoxGeometry(0.34, 0.14, 0.05), color: [1, 0.96, 0.85], glow: 1, m: at(0.6, 0.72, -2.06) },
    { geo: new THREE.BoxGeometry(0.34, 0.12, 0.05), color: [0.8, 0.05, 0.05], glow: 0.6, m: at(-0.62, 0.74, 2.06) },
    { geo: new THREE.BoxGeometry(0.34, 0.12, 0.05), color: [0.8, 0.05, 0.05], glow: 0.6, m: at(0.62, 0.74, 2.06) }
  ]);
}

/** Uma roda (eixo em x). */
export function wheel(): THREE.BufferGeometry {
  return merge([
    { geo: new THREE.CylinderGeometry(0.33, 0.33, 0.24, 12), color: [0.06, 0.06, 0.06], m: at(0, 0, 0, 0, 0, Math.PI / 2) },
    { geo: new THREE.CylinderGeometry(0.2, 0.2, 0.26, 8), color: [0.6, 0.6, 0.62], m: at(0, 0, 0, 0, 0, Math.PI / 2) }
  ]);
}

/** Carro estacionado: carroçaria e rodas juntas (para as instâncias; a cor da instância pinta tudo, e o
 * pneu preto continua preto). */
export function parkedCar(): THREE.BufferGeometry {
  const geos = [carBody()];
  for (const [x, z] of [
    [-0.78, -1.3],
    [0.78, -1.3],
    [-0.78, 1.3],
    [0.78, 1.3]
  ]) {
    const g = wheel();
    g.applyMatrix4(at(x, 0.33, z));
    geos.push(g);
  }
  return concat(geos);
}

/** Junta geometrias que já têm posição, normal, cor e brilho. */
function concat(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const names = ['position', 'normal', 'color', 'glow'],
    sizes = [3, 3, 3, 1];
  const arrays: number[][] = names.map(() => []);
  for (const g of geos)
    names.forEach((n, k) => {
      const a = g.getAttribute(n) as THREE.BufferAttribute;
      for (let i = 0; i < a.array.length; i++) arrays[k].push(a.array[i]);
    });
  const out = new THREE.BufferGeometry();
  names.forEach((n, k) => out.setAttribute(n, new THREE.Float32BufferAttribute(arrays[k], sizes[k])));
  out.computeBoundingSphere();
  return out;
}

export interface Person {
  root: THREE.Group;
  armL: THREE.Object3D;
  armR: THREE.Object3D;
  legL: THREE.Object3D;
  legR: THREE.Object3D;
}

/** O boneco (1,8 m): tronco e cabeça numa malha, braços e pernas em pivôs (ombro, anca) para animar. */
export function person(material: THREE.Material, shirt: RGB, trousers: RGB, skin: RGB = [0.86, 0.68, 0.55]): Person {
  const root = new THREE.Group();
  const mesh = (geo: THREE.BufferGeometry) => new THREE.Mesh(geo, material);
  root.add(
    mesh(
      merge([
        { geo: new THREE.BoxGeometry(0.46, 0.62, 0.26), color: shirt, m: at(0, 1.22, 0) },
        { geo: new THREE.BoxGeometry(0.42, 0.14, 0.24), color: trousers, m: at(0, 0.86, 0) },
        { geo: new THREE.BoxGeometry(0.22, 0.26, 0.24), color: skin, m: at(0, 1.68, 0) },
        { geo: new THREE.BoxGeometry(0.24, 0.08, 0.26), color: [0.18, 0.12, 0.08], m: at(0, 1.82, 0.01) },
        { geo: new THREE.BoxGeometry(0.1, 0.08, 0.1), color: skin, m: at(0, 1.53, 0) }
      ])
    )
  );
  const limb = (color: RGB, len: number, w: number, end: RGB, x: number, y: number) => {
    const pivot = new THREE.Object3D();
    pivot.position.set(x, y, 0);
    pivot.add(
      mesh(
        merge([
          { geo: new THREE.BoxGeometry(w, len, w), color, m: at(0, -len / 2, 0) },
          { geo: new THREE.BoxGeometry(w * 0.95, 0.12, w * (end === skin ? 0.9 : 1.5)), color: end, m: at(0, -len - 0.06, end === skin ? 0 : -0.06) }
        ])
      )
    );
    root.add(pivot);
    return pivot;
  };
  const shoes: RGB = [0.12, 0.1, 0.09];
  return {
    root,
    armL: limb(shirt, 0.56, 0.13, skin, -0.3, 1.5),
    armR: limb(shirt, 0.56, 0.13, skin, 0.3, 1.5),
    legL: limb(trousers, 0.74, 0.17, shoes, -0.11, 0.86),
    legR: limb(trousers, 0.74, 0.17, shoes, 0.11, 0.86)
  };
}
