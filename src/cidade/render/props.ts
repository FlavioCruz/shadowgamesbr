/**
 * Geometrias feitas no código, com cor por vértice (e `glow` nas partes que acendem à noite): o candeeiro,
 * o carro e o boneco. As árvores estão em trees.ts.
 */
import * as THREE from 'three';

type RGB = [number, number, number];

/** Junta várias geometrias (cada uma com uma cor e brilho) numa só, sem índice. */
export function merge(parts: { geo: THREE.BufferGeometry; color: RGB | ((y: number) => RGB); glow?: number; surf?: number; m?: THREE.Matrix4; smooth?: boolean }[]): THREE.BufferGeometry {
  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    glow: number[] = [],
    surfs: number[] = [];
  for (const { geo, color, glow: g = 0, surf = 0, m, smooth } of parts) {
    const ge = geo.index ? geo.toNonIndexed() : geo;
    if (m) ge.applyMatrix4(m);
    // `smooth`: guarda as normais da geometria (cantos arredondados); senão, faces planas
    if (!smooth || !ge.getAttribute('normal')) ge.computeVertexNormals();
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

/** Candeeiro moderno (fora dos centros históricos e nas pontes): coluna cinzenta de 8 m, o braço inclinado e a
 * luminária plana; a luz fica na ponta do braço, a 1,6 m da coluna em +x local e a 7,7 m. */
export function modernLamp(): THREE.BufferGeometry {
  const grey: RGB = [0.42, 0.44, 0.45];
  return merge([
    { geo: new THREE.CylinderGeometry(0.15, 0.18, 0.5, 8), color: grey, surf: 3, m: at(0, 0.25, 0) },
    { geo: new THREE.CylinderGeometry(0.06, 0.1, 7.9, 8), color: grey, surf: 3, m: at(0, 4.2, 0) },
    { geo: new THREE.CylinderGeometry(0.035, 0.045, 1.7, 6), color: grey, surf: 3, m: at(0.8, 8.25, 0, 0, 0, -1.35) },
    { geo: new THREE.BoxGeometry(0.62, 0.1, 0.28), color: grey, surf: 3, m: at(1.55, 8.42, 0, 0, 0, 0.08) },
    { geo: new THREE.BoxGeometry(0.5, 0.03, 0.22), color: [1, 0.88, 0.7], glow: 1, surf: 2, m: at(1.55, 8.355, 0, 0, 0, 0.08) }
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

/** Placa de STOP: o octógono vermelho com a orla branca numa haste cinzenta (virada para +z; uma faixa branca no meio
 * fazia-a parecer o sentido proibido). */
export function stopSign(): THREE.BufferGeometry {
  const grey: RGB = [0.45, 0.46, 0.47];
  return merge([
    { geo: new THREE.CylinderGeometry(0.035, 0.035, 2.4, 8), color: grey, surf: 3, m: at(0, 1.2, 0) },
    { geo: new THREE.CylinderGeometry(0.4, 0.4, 0.02, 8), color: [0.92, 0.92, 0.9], m: at(0, 2.1, 0.04, Math.PI / 2, Math.PI / 8, 0) },
    { geo: new THREE.CylinderGeometry(0.36, 0.36, 0.02, 8), color: [0.72, 0.06, 0.06], m: at(0, 2.1, 0.055, Math.PI / 2, Math.PI / 8, 0) }
  ]);
}

/** Placa de cedência de passagem: o triângulo branco com a orla vermelha, de bico para baixo (virada para +z). */
export function yieldSign(): THREE.BufferGeometry {
  const grey: RGB = [0.45, 0.46, 0.47];
  return merge([
    { geo: new THREE.CylinderGeometry(0.035, 0.035, 2.4, 8), color: grey, surf: 3, m: at(0, 1.2, 0) },
    { geo: new THREE.CylinderGeometry(0.52, 0.52, 0.02, 3), color: [0.75, 0.07, 0.07], m: at(0, 2.15, 0.04, Math.PI / 2, 0, 0) },
    { geo: new THREE.CylinderGeometry(0.38, 0.38, 0.02, 3), color: [0.94, 0.94, 0.92], m: at(0, 2.15, 0.055, Math.PI / 2, 0, 0) }
  ]);
}

/** Placa de direção: o painel (verde ou azul) em duas hastes, com as linhas brancas do texto e a seta (virada para +z). */
function guideSign(panel: RGB): THREE.BufferGeometry {
  const grey: RGB = [0.45, 0.46, 0.47];
  const white: RGB = [0.92, 0.93, 0.92];
  const parts: Parameters<typeof merge>[0] = [
    { geo: new THREE.CylinderGeometry(0.05, 0.05, 3.6, 8), color: grey, surf: 3, m: at(-1.0, 1.8, -0.05) },
    { geo: new THREE.CylinderGeometry(0.05, 0.05, 3.6, 8), color: grey, surf: 3, m: at(1.0, 1.8, -0.05) },
    { geo: new THREE.BoxGeometry(2.6, 1.3, 0.05), color: white, m: at(0, 2.9, 0) },
    { geo: new THREE.BoxGeometry(2.5, 1.2, 0.02), color: panel, m: at(0, 2.9, 0.03) }
  ];
  for (let i = 0; i < 3; i++) parts.push({ geo: new THREE.BoxGeometry(1.3 - (i % 2) * 0.35, 0.1, 0.01), color: white, m: at(-0.35 + (i % 2) * 0.17, 3.25 - i * 0.32, 0.045) });
  parts.push({ geo: new THREE.BoxGeometry(0.45, 0.08, 0.01), color: white, m: at(0.75, 2.9, 0.045) });
  parts.push({ geo: new THREE.CylinderGeometry(0.17, 0.17, 0.01, 3), color: white, m: at(1.0, 2.9, 0.045, Math.PI / 2, 0, -Math.PI / 2) });
  return merge(parts);
}
export const guideGreen = (): THREE.BufferGeometry => guideSign([0.04, 0.36, 0.2]);
export const guideBlue = (): THREE.BufferGeometry => guideSign([0.06, 0.22, 0.55]);

/**
 * Banca de camelô: a mesa com a mercadoria (caixas de várias cores) e o guarda-sol de lona listrado em cima, numa
 * haste; a frente (onde fica o vendedor) para +z.
 */
export function vendorStall(): THREE.BufferGeometry {
  const wood: RGB = [0.45, 0.33, 0.22];
  const parts: Parameters<typeof merge>[0] = [
    { geo: new THREE.BoxGeometry(1.4, 0.05, 0.75), color: wood, m: at(0, 0.85, 0) },
    { geo: new THREE.BoxGeometry(0.05, 0.85, 0.05), color: wood, m: at(-0.65, 0.42, -0.32) },
    { geo: new THREE.BoxGeometry(0.05, 0.85, 0.05), color: wood, m: at(0.65, 0.42, -0.32) },
    { geo: new THREE.BoxGeometry(0.05, 0.85, 0.05), color: wood, m: at(-0.65, 0.42, 0.32) },
    { geo: new THREE.BoxGeometry(0.05, 0.85, 0.05), color: wood, m: at(0.65, 0.42, 0.32) },
    { geo: new THREE.CylinderGeometry(0.025, 0.025, 2.3, 6), color: [0.6, 0.6, 0.6], surf: 3, m: at(0, 1.15, -0.25) }
  ];
  // a mercadoria: caixas e pilhas de várias cores
  const goods: RGB[] = [
    [0.8, 0.15, 0.12],
    [0.15, 0.35, 0.7],
    [0.95, 0.8, 0.2],
    [0.2, 0.6, 0.3],
    [0.9, 0.9, 0.88],
    [0.85, 0.45, 0.15]
  ];
  for (let i = 0; i < 6; i++) parts.push({ geo: new THREE.BoxGeometry(0.36, 0.12 + (i % 3) * 0.06, 0.28), color: goods[i], m: at(-0.48 + (i % 3) * 0.48, 0.94 + (i % 3) * 0.03, i < 3 ? -0.15 : 0.18) });
  // o guarda-sol: um cone baixo de 8 gomos, listrado
  for (let g = 0; g < 8; g++) {
    const a0 = (g / 8) * Math.PI * 2;
    parts.push({ geo: new THREE.CylinderGeometry(0.01, 1.1, 0.35, 1, 1, true, a0, Math.PI / 4), color: g % 2 ? [0.95, 0.95, 0.92] : [0.85, 0.18, 0.16], m: at(0, 2.2, -0.25) });
  }
  return merge(parts);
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
