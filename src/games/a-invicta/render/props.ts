/**
 * Geometrias feitas no código, com cor por vértice (e `glow` nas partes que acendem à noite): o candeeiro,
 * o carro e o boneco. As árvores estão em trees.ts.
 */
import * as THREE from 'three';

type RGB = [number, number, number];

/** Junta várias geometrias (cada uma com uma cor e brilho) numa só, sem índice. */
export function merge(parts: { geo: THREE.BufferGeometry; color: RGB | ((y: number) => RGB); glow?: number; surf?: number; m?: THREE.Matrix4 }[]): THREE.BufferGeometry {
  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    glow: number[] = [],
    surfs: number[] = [];
  for (const { geo, color, glow: g = 0, surf = 0, m } of parts) {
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
      surfs.push(surf);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1));
  out.setAttribute('surf', new THREE.Float32BufferAttribute(surfs, 1));
  out.computeBoundingSphere();
  return out;
}

const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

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

/** Lanterna de parede (o braço sai da fachada em +x local, a 4,5 m), como nas ruas do centro do Porto. */
export function wallLantern(): THREE.BufferGeometry {
  const dark: RGB = [0.06, 0.07, 0.07];
  return merge([
    { geo: new THREE.BoxGeometry(0.12, 0.3, 0.2), color: dark, surf: 3, m: at(-0.3, 4.6, 0) },
    { geo: new THREE.BoxGeometry(0.75, 0.05, 0.05), color: dark, surf: 3, m: at(0.05, 4.72, 0) },
    { geo: new THREE.BoxGeometry(0.05, 0.4, 0.05), color: dark, surf: 3, m: at(0.0, 4.5, 0, 0, 0, 0.9) },
    { geo: new THREE.CylinderGeometry(0.17, 0.11, 0.42, 6), color: [1, 0.82, 0.55], glow: 1, surf: 2, m: at(0.42, 4.45, 0) },
    { geo: new THREE.ConeGeometry(0.24, 0.22, 6), color: dark, surf: 3, m: at(0.42, 4.77, 0) },
    { geo: new THREE.CylinderGeometry(0.06, 0.12, 0.1, 6), color: dark, surf: 3, m: at(0.42, 4.2, 0) }
  ]);
}

/** Pilarete de ferro fundido (~0,95 m), preto, com a cabeça em bola. */
export function bollard(): THREE.BufferGeometry {
  const iron: RGB = [0.035, 0.035, 0.04];
  return merge([
    { geo: new THREE.CylinderGeometry(0.06, 0.075, 0.8, 8), color: iron, surf: 3, m: at(0, 0.4, 0) },
    { geo: new THREE.CylinderGeometry(0.085, 0.085, 0.06, 8), color: iron, surf: 3, m: at(0, 0.62, 0) },
    { geo: new THREE.SphereGeometry(0.075, 8, 6), color: iron, surf: 3, m: at(0, 0.86, 0) }
  ]);
}

/** Papeleira cinzenta num poste curto. */
export function litterBin(): THREE.BufferGeometry {
  const grey: RGB = [0.2, 0.21, 0.22];
  return merge([
    { geo: new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), color: grey, surf: 3, m: at(0, 0.3, 0) },
    { geo: new THREE.CylinderGeometry(0.22, 0.19, 0.6, 10, 1, true), color: grey, surf: 3, m: at(0.24, 0.85, 0) },
    { geo: new THREE.CylinderGeometry(0.23, 0.23, 0.05, 10), color: grey, surf: 3, m: at(0.24, 1.16, 0) },
    { geo: new THREE.CylinderGeometry(0.19, 0.19, 0.02, 10), color: [0.05, 0.05, 0.05], m: at(0.24, 0.56, 0) }
  ]);
}

/** Banco de jardim: ripas de madeira e pés de ferro (1,8 m, virado para +z local). */
export function bench(): THREE.BufferGeometry {
  const wood: RGB = [0.36, 0.22, 0.12];
  const iron: RGB = [0.05, 0.06, 0.05];
  const parts: Parameters<typeof merge>[0] = [];
  for (let i = 0; i < 4; i++) parts.push({ geo: new THREE.BoxGeometry(1.8, 0.035, 0.09), color: wood, m: at(0, 0.45, -0.05 + i * 0.11) });
  for (let i = 0; i < 3; i++) parts.push({ geo: new THREE.BoxGeometry(1.8, 0.09, 0.035), color: wood, m: at(0, 0.62 + i * 0.12, -0.12, -0.2, 0, 0) });
  for (const x of [-0.75, 0.75]) {
    parts.push({ geo: new THREE.BoxGeometry(0.05, 0.45, 0.05), color: iron, surf: 3, m: at(x, 0.22, 0.25) });
    parts.push({ geo: new THREE.BoxGeometry(0.05, 0.85, 0.05), color: iron, surf: 3, m: at(x, 0.42, -0.12, -0.2, 0, 0) });
    parts.push({ geo: new THREE.BoxGeometry(0.05, 0.05, 0.45), color: iron, surf: 3, m: at(x, 0.43, 0.06) });
  }
  return merge(parts);
}

/** Semáforo: coluna cinzenta de 3,2 m e a caixa com as três luzes viradas para +x local (surf 5: acendem). */
export function trafficLight(): THREE.BufferGeometry {
  const grey: RGB = [0.18, 0.19, 0.2];
  const black: RGB = [0.03, 0.03, 0.03];
  return merge([
    { geo: new THREE.CylinderGeometry(0.06, 0.07, 3.3, 8), color: grey, surf: 3, m: at(0, 1.65, 0) },
    { geo: new THREE.BoxGeometry(0.24, 0.8, 0.3), color: black, m: at(0.05, 2.9, 0) },
    { geo: new THREE.BoxGeometry(0.02, 0.84, 0.36), color: [0.9, 0.9, 0.88], m: at(-0.08, 2.9, 0) },
    { geo: new THREE.CylinderGeometry(0.085, 0.085, 0.04, 10), color: [1, 0.08, 0.04], surf: 5, m: at(0.18, 3.14, 0, 0, 0, Math.PI / 2) },
    { geo: new THREE.CylinderGeometry(0.085, 0.085, 0.04, 10), color: [1, 0.6, 0.02], surf: 5, m: at(0.18, 2.9, 0, 0, 0, Math.PI / 2) },
    { geo: new THREE.CylinderGeometry(0.085, 0.085, 0.04, 10), color: [0.05, 1, 0.45], surf: 5, m: at(0.18, 2.66, 0, 0, 0, Math.PI / 2) },
    // caixa do semáforo de peões, mais baixa
    { geo: new THREE.BoxGeometry(0.2, 0.45, 0.24), color: black, m: at(0.05, 2.05, 0) },
    { geo: new THREE.BoxGeometry(0.02, 0.15, 0.15), color: [1, 0.08, 0.04], surf: 5, m: at(0.16, 2.15, 0) },
    { geo: new THREE.BoxGeometry(0.02, 0.15, 0.15), color: [0.05, 1, 0.45], surf: 5, m: at(0.16, 1.95, 0) }
  ]);
}

/** Abrigo de paragem de autocarro: vidro, cobertura, banco e um anúncio iluminado (virado para +z local). */
export function busShelter(): THREE.BufferGeometry {
  const frame: RGB = [0.12, 0.13, 0.14];
  const glass: RGB = [0.5, 0.55, 0.58];
  return merge([
    { geo: new THREE.BoxGeometry(3.2, 0.08, 1.5), color: frame, surf: 3, m: at(0, 2.45, 0) },
    { geo: new THREE.BoxGeometry(3.2, 2.3, 0.02), color: glass, surf: 2, m: at(0, 1.25, -0.7) },
    { geo: new THREE.BoxGeometry(0.02, 2.3, 1.4), color: glass, surf: 2, m: at(-1.6, 1.25, 0) },
    { geo: new THREE.BoxGeometry(0.06, 1.8, 1.1), color: [0.9, 0.9, 0.85], glow: 0.8, m: at(1.6, 1.15, -0.05) },
    { geo: new THREE.BoxGeometry(0.08, 2.45, 0.08), color: frame, surf: 3, m: at(-1.6, 1.22, -0.7) },
    { geo: new THREE.BoxGeometry(0.08, 2.45, 0.08), color: frame, surf: 3, m: at(1.6, 1.22, -0.7) },
    { geo: new THREE.BoxGeometry(0.08, 2.45, 0.08), color: frame, surf: 3, m: at(-1.6, 1.22, 0.7) },
    { geo: new THREE.BoxGeometry(0.08, 2.45, 0.08), color: frame, surf: 3, m: at(1.6, 1.22, 0.7) },
    { geo: new THREE.BoxGeometry(1.8, 0.05, 0.35), color: frame, surf: 3, m: at(0, 0.48, -0.5) }
  ]);
}

/** Extrusão de um perfil lateral (u = comprimento do carro, v = altura) com a largura `w`, centrada em x. */
function sideProfile(pts: [number, number][], w: number, bevel: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u, v)));
  const depth = Math.max(0.01, w - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 3, curveSegments: 10 });
  // (u, v, profundidade) → (x, y, z) = (largura, altura, comprimento), sem espelhar
  geo.applyMatrix4(new THREE.Matrix4().set(0, 0, -1, depth / 2, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
  return geo;
}

/** Contorno de baixo com as cavas das rodas (raio r em u0 e u1). */
function withArches(top: [number, number][], u0: number, u1: number, r: number, y: number, front: number, rear: number): [number, number][] {
  const out: [number, number][] = [...top];
  const arch = (c: number) => {
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (i / 10);
      out.push([c + Math.cos(a) * r, y + Math.sin(a) * r * 0.95]);
    }
  };
  out.push([rear, y]);
  arch(u1);
  arch(u0);
  out.push([front, y]);
  return out;
}

/** Carro compacto (4,2 × 1,78 m), sem rodas: a cor vem da instância (ou do material, no carro do jogador). */
export function carBody(): THREE.BufferGeometry {
  const paint: RGB = [1, 1, 1];
  const glass: RGB = [0.05, 0.06, 0.07];
  const black: RGB = [0.035, 0.035, 0.04];
  const trim: RGB = [0.09, 0.09, 0.1];
  // a caixa: capô, para-brisas e mala (u: frente em -2,1, traseira em +2,1)
  const body = withArches(
    [
      [2.1, 0.62],
      [2.06, 0.9],
      [1.95, 0.98],
      [1.3, 1.0],
      [-0.75, 0.99],
      [-1.55, 0.93],
      [-2.02, 0.8],
      [-2.12, 0.6]
    ],
    -1.3,
    1.3,
    0.42,
    0.34,
    -2.1,
    2.08
  );
  // a cabine (vidro) mais estreita que a caixa
  const cabin: [number, number][] = [
    [1.45, 0.98],
    [0.95, 1.4],
    [-0.15, 1.44],
    [-0.75, 0.99]
  ];
  const roof: [number, number][] = [
    [0.93, 1.4],
    [0.85, 1.47],
    [-0.12, 1.5],
    [-0.2, 1.44]
  ];
  return merge([
    { geo: sideProfile(body, 1.78, 0.07), color: paint, surf: 1 },
    { geo: sideProfile(cabin, 1.5, 0.05), color: glass, surf: 2 },
    { geo: sideProfile(roof, 1.46, 0.04), color: paint, surf: 1 },
    // para-choques, grelha, faróis e farolins
    { geo: new THREE.BoxGeometry(1.8, 0.2, 0.16), color: trim, m: at(0, 0.44, -2.12) },
    { geo: new THREE.BoxGeometry(1.8, 0.2, 0.16), color: trim, m: at(0, 0.44, 2.12) },
    { geo: new THREE.BoxGeometry(0.8, 0.14, 0.05), color: black, m: at(0, 0.68, -2.18) },
    { geo: new THREE.BoxGeometry(0.36, 0.12, 0.08), color: [1, 0.97, 0.9], glow: 1, surf: 2, m: at(-0.62, 0.76, -2.15) },
    { geo: new THREE.BoxGeometry(0.36, 0.12, 0.08), color: [1, 0.97, 0.9], glow: 1, surf: 2, m: at(0.62, 0.76, -2.15) },
    { geo: new THREE.BoxGeometry(0.4, 0.1, 0.06), color: [0.7, 0.03, 0.03], glow: 0.6, surf: 2, m: at(-0.6, 0.84, 2.14) },
    { geo: new THREE.BoxGeometry(0.4, 0.1, 0.06), color: [0.7, 0.03, 0.03], glow: 0.6, surf: 2, m: at(0.6, 0.84, 2.14) },
    // espelhos e saias
    { geo: new THREE.BoxGeometry(0.16, 0.1, 0.2), color: paint, surf: 1, m: at(-0.95, 1.05, -0.62) },
    { geo: new THREE.BoxGeometry(0.16, 0.1, 0.2), color: paint, surf: 1, m: at(0.95, 1.05, -0.62) },
    { geo: new THREE.BoxGeometry(1.74, 0.1, 1.5), color: black, m: at(0, 0.3, 0) }
  ]);
}

/** Uma roda (eixo em x): pneu e jante de liga com raios. */
export function wheel(): THREE.BufferGeometry {
  const parts: Parameters<typeof merge>[0] = [
    { geo: new THREE.CylinderGeometry(0.33, 0.33, 0.23, 20), color: [0.04, 0.04, 0.045], m: at(0, 0, 0, 0, 0, Math.PI / 2) },
    { geo: new THREE.CylinderGeometry(0.21, 0.21, 0.24, 16), color: [0.55, 0.56, 0.58], surf: 3, m: at(0, 0, 0, 0, 0, Math.PI / 2) },
    { geo: new THREE.CylinderGeometry(0.06, 0.06, 0.25, 8), color: [0.3, 0.3, 0.32], surf: 3, m: at(0, 0, 0, 0, 0, Math.PI / 2) }
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push({ geo: new THREE.BoxGeometry(0.02, 0.05, 0.16), color: [0.2, 0.2, 0.22], m: at(0.125, Math.sin(a) * 0.1, Math.cos(a) * 0.1, a, 0, 0) });
    parts.push({ geo: new THREE.BoxGeometry(0.02, 0.05, 0.16), color: [0.2, 0.2, 0.22], m: at(-0.125, Math.sin(a) * 0.1, Math.cos(a) * 0.1, a, 0, 0) });
  }
  return merge(parts);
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
  const names = ['position', 'normal', 'color', 'glow', 'surf'],
    sizes = [3, 3, 3, 1, 1];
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
