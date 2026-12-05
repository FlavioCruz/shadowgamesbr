/**
 * Monumentos com modelo próprio, feitos no código: o Cristo Redentor no Corcovado (30 m de estátua art déco
 * em pedra-sabão, de braços abertos com 28 m de envergadura, sobre o pedestal de 8 m com a capela). O
 * pedestal desce bem abaixo do chão (assenta no cume, seja qual for o relevo).
 */
import * as THREE from 'three';
import { merge } from './props.ts';

type RGB = [number, number, number];

const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

/** O pano que cai do braço até à cintura (a forma em cruz do Cristo), no plano x-y, com espessura em z. */
function drape(side: 1 | -1): THREE.BufferGeometry {
  const pts: [number, number][] = [
    [2.3, 12.8],
    [5.2, 17.6],
    [8.2, 20.4],
    [10.6, 21.25],
    [2.3, 21.7]
  ];
  const shape = new THREE.Shape((side > 0 ? pts : [...pts].reverse()).map(([x, y]) => new THREE.Vector2(x * side, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1.1, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -0.55);
  return g;
}

/** O manto: um torno com as pregas verticais à frente (mais fundas em baixo), achatado de frente para trás. */
function robe(): THREE.BufferGeometry {
  const profile = [
    [0.01, 0],
    [2.35, 0],
    [2.1, 2.2],
    [2.12, 7],
    [2.35, 12.5],
    [2.62, 17],
    [2.95, 20.2],
    [2.7, 21.9],
    [1.6, 22.9],
    [0.01, 23.1]
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(profile, 40);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.05) continue;
    const th = Math.atan2(x, z); // 0 à frente (+z)
    const front = Math.max(0, Math.cos(th));
    const fold = 1 + 0.07 * Math.sin(th * 15) * front * Math.max(0, 1 - y / 19);
    p.setXYZ(i, x * fold, y, z * fold * 0.74);
  }
  g.computeVertexNormals();
  return g;
}

export function cristoGeometry(): THREE.BufferGeometry {
  const stone: RGB = [0.5, 0.5, 0.46];
  const base: RGB = [0.3, 0.29, 0.27];
  // a estátua assenta no plinto, no topo do pedestal (8 m) e é 10% maior que o desenho (30 m)
  const S = at(0, 9.2, 0, 0, 0, 0, 1.1, 1.1, 1.1);
  const st = (m: THREE.Matrix4) => S.clone().multiply(m);
  // brilho fraco: à noite, os holofotes acendem a estátua
  const lit = 0.06;
  const arm = (side: 1 | -1) =>
    ({ geo: new THREE.CylinderGeometry(0.72, 1.05, 10.6, 14), color: stone, glow: lit, smooth: true, m: st(at(side * 8.0, 21.9, 0, 0, 0, -side * Math.PI / 2, 1, 1, 0.85)) });
  return merge([
    // o pedestal (com a parte enterrada), a cornija e o plinto
    { geo: new THREE.BoxGeometry(8.6, 38, 8.6), color: base, m: at(0, 8 - 19, 0) },
    { geo: new THREE.BoxGeometry(9.6, 0.6, 9.6), color: base, m: at(0, 7.7, 0) },
    { geo: new THREE.BoxGeometry(5.2, 1.2, 5.2), color: stone, glow: lit, m: at(0, 8.6, 0) },
    // o manto, os braços, as mangas, as mãos
    { geo: robe(), color: stone, glow: lit, smooth: true, m: S },
    arm(1),
    arm(-1),
    { geo: drape(1), color: stone, glow: lit, m: S },
    { geo: drape(-1), color: stone, glow: lit, m: S },
    { geo: new THREE.BoxGeometry(1.5, 1.9, 0.55), color: stone, glow: lit, m: st(at(13.9, 21.9, 0.1, 0, 0, -0.08)) },
    { geo: new THREE.BoxGeometry(1.5, 1.9, 0.55), color: stone, glow: lit, m: st(at(-13.9, 21.9, 0.1, 0, 0, 0.08)) },
    // o pescoço, o cabelo pelos ombros e a cabeça, um pouco inclinada para a frente
    { geo: new THREE.CylinderGeometry(0.72, 0.85, 1.8, 14), color: stone, glow: lit, smooth: true, m: st(at(0, 23.4, 0.1)) },
    { geo: new THREE.CylinderGeometry(1.2, 1.45, 2.3, 16), color: stone, glow: lit, smooth: true, m: st(at(0, 24.2, -0.3)) },
    { geo: new THREE.SphereGeometry(1.45, 18, 14), color: stone, glow: lit, smooth: true, m: st(at(0, 25.5, 0.3, 0.2, 0, 0, 0.88, 1.17, 0.95)) }
  ]);
}

/**
 * O MAC de Niterói (Niemeyer, 1996): a taça de betão branco de 50 m sobre o pé de 9 m, com a faixa de janelas
 * inclinadas a toda a volta e o espelho de água por baixo. A rampa vem do OSM (uma ponte pedonal).
 */
export function macGeometry(): THREE.BufferGeometry {
  const white: RGB = [0.78, 0.78, 0.76];
  const lathe = (pts: [number, number][], seg = 64) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const parts: Parameters<typeof merge>[0] = [
    // o pé, a taça, a faixa de vidro e o rebordo com a cobertura
    { geo: new THREE.CylinderGeometry(4.6, 4.6, 30, 32), color: white, m: at(0, 9 - 15, 0) },
    { geo: lathe([[4.6, 8.6], [8, 9.3], [14, 10.6], [19, 12], [22.2, 13.3], [23.4, 13.9]]), color: white, smooth: true },
    { geo: lathe([[23.4, 13.9], [24.6, 15.8]]), color: [0.05, 0.06, 0.07], surf: 2 },
    { geo: lathe([[24.6, 15.8], [25.2, 16.2], [25.2, 16.9], [24.6, 17.2], [12, 17.5], [0.01, 17.6]]), color: white, smooth: true },
    // o espelho de água
    { geo: new THREE.CylinderGeometry(19, 19, 0.5, 48), color: [0.03, 0.06, 0.08], surf: 2, m: at(0, 0.25, 0) }
  ];
  return merge(parts);
}

/** A malha de um monumento pelo tipo (no manifesto: landmarks.statues). */
export function monumentGeometry(kind: string): THREE.BufferGeometry | null {
  return kind === 'cristo' ? cristoGeometry() : kind === 'mac' ? macGeometry() : null;
}

/**
 * Um teleférico (o bondinho do Pão de Açúcar): dois cabos lado a lado, com a catenária, as estações nas pontas
 * e duas cabines de vidro que se cruzam no meio (uma sobe enquanto a outra desce), com paragem nas estações.
 */
export class CableCar {
  readonly group = new THREE.Group();
  private readonly cabins: THREE.Mesh[] = [];
  private readonly a: THREE.Vector3;
  private readonly b: THREE.Vector3;
  private readonly side: THREE.Vector3;
  private readonly sag: number;
  constructor(a: [number, number, number], b: [number, number, number], still: THREE.Material, moving: THREE.Material) {
    this.a = new THREE.Vector3(...a);
    this.b = new THREE.Vector3(...b);
    const span = Math.hypot(b[0] - a[0], b[2] - a[2]);
    this.sag = span * 0.035;
    const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
    this.side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const parts: Parameters<typeof merge>[0] = [];
    // os cabos (dois por via: o carril e o de tração) e as estações
    for (const k of [-1, 1])
      for (const dy of [0, -0.6]) {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 48; i++) pts.push(this.at(i / 48, k * 3.2).add(new THREE.Vector3(0, dy, 0)));
        parts.push({ geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, dy ? 0.03 : 0.05, 4), color: [0.05, 0.05, 0.05], surf: 3 });
      }
    for (const [p, dir] of [
      [this.a, 1],
      [this.b, -1]
    ] as const) {
      const m = at(p.x - Math.sin(yaw) * 5 * dir, p.y - 8, p.z - Math.cos(yaw) * 5 * dir, 0, yaw, 0);
      parts.push({ geo: new THREE.BoxGeometry(12, 30, 14), color: [0.55, 0.54, 0.5], m: m.clone().multiply(at(0, -6, 0)) });
      parts.push({ geo: new THREE.BoxGeometry(12.6, 0.6, 14.6), color: [0.3, 0.3, 0.3], m: m.clone().multiply(at(0, 9.3, 0)) });
    }
    const ropes = new THREE.Mesh(merge(parts), still);
    ropes.frustumCulled = false;
    this.group.add(ropes);
    // a cabine: vidro à volta, a cobertura e o chassis vermelhos, o braço até ao carrinho no cabo
    const red: RGB = [0.5, 0.05, 0.04];
    const cabin = merge([
      { geo: new THREE.BoxGeometry(3.4, 2.4, 4.4), color: [0.08, 0.1, 0.11], surf: 2, m: at(0, -4.6, 0) },
      { geo: new THREE.BoxGeometry(3.6, 0.45, 4.6), color: red, surf: 1, m: at(0, -3.2, 0) },
      { geo: new THREE.BoxGeometry(3.6, 0.5, 4.6), color: red, surf: 1, m: at(0, -6.0, 0) },
      { geo: new THREE.BoxGeometry(0.25, 2.6, 0.25), color: [0.15, 0.15, 0.15], surf: 3, m: at(0, -1.7, 0) },
      { geo: new THREE.BoxGeometry(0.5, 0.5, 2.6), color: [0.15, 0.15, 0.15], surf: 3, m: at(0, -0.2, 0) }
    ]);
    for (let k = 0; k < 2; k++) {
      const c = new THREE.Mesh(cabin, moving);
      c.rotation.y = yaw;
      c.frustumCulled = false;
      this.cabins.push(c);
      this.group.add(c);
    }
  }
  /** O ponto do cabo em u (0 = a, 1 = b), desviado para o lado. */
  private at(u: number, off: number): THREE.Vector3 {
    return new THREE.Vector3().lerpVectors(this.a, this.b, u).addScaledVector(this.side, off).add(new THREE.Vector3(0, -this.sag * 4 * u * (1 - u), 0));
  }
  /** As cabines no tempo t (s): uma viagem de 3 minutos, com 40 s parada em cada estação. */
  update(t: number): void {
    const T = 440;
    const ph = (t % T) / T;
    const s = ph < 0.5 ? ph * 2 : 2 - ph * 2;
    const u = THREE.MathUtils.smootherstep(s, 0.09, 0.91);
    this.cabins[0].position.copy(this.at(u, 3.2));
    this.cabins[1].position.copy(this.at(1 - u, -3.2));
  }
}
