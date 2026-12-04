/**
 * Os carros desenhados: a carroceria é o perfil lateral de cada modelo (hatch, sedã, picape) extrudado com
 * as bordas arredondadas, as caixas de roda recortadas e a cabine afinando para cima; vidros, faróis, o
 * kit de faróis de rali, lanternas, retrovisores, aerofólio, para-barro, a pintura de rali (faixas e o
 * número nas portas, no capô e no teto) e rodas com pneu de perfil arredondado e aro de raios. O buggy é
 * uma banheira baixa com gaiola de tubos e o estepe atrás. A sujeira sobe da parte de baixo conforme o
 * carro anda na terra e na lama. O fantasma é o mesmo carro, transparente.
 */
import * as THREE from 'three';
import { rot } from '../core/car.js';
import { GRIP } from '../world/track.js';

/* ------------------------------------------------------------------ rodas (compartilhadas) */
const tireGeo = (() => {
  const pts = [
    [0.2, -0.13],
    [0.31, -0.135],
    [0.345, -0.12],
    [0.36, -0.07],
    [0.362, 0],
    [0.36, 0.07],
    [0.345, 0.12],
    [0.31, 0.135],
    [0.2, 0.13]
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 22).rotateZ(Math.PI / 2);
})();
const treadTex = (() => {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 16;
  cv.height = 128;
  const c = cv.getContext('2d');
  c.fillStyle = '#1e1e20';
  c.fillRect(0, 0, 16, 128);
  c.fillStyle = '#0c0c0d';
  for (let i = 0; i < 128; i += 8) c.fillRect(0, i, 16, 3);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 3);
  return t;
})();
const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.2, 18, 1, true).rotateZ(Math.PI / 2);
const rimFaceGeo = new THREE.CircleGeometry(0.22, 18).rotateY(Math.PI / 2);
const spokeGeo = new THREE.BoxGeometry(0.03, 0.38, 0.055);
const hubGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.24, 8).rotateZ(Math.PI / 2);
const tireMat = new THREE.MeshLambertMaterial({ color: 0x2a2a2c, map: treadTex });
const glassMat = new THREE.MeshPhongMaterial({ color: 0x18222c, shininess: 150, specular: 0x5a6a7a });
const glass2Mat = new THREE.MeshPhongMaterial({ color: 0x18222c, shininess: 150, specular: 0x5a6a7a, side: THREE.DoubleSide });
const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff6d8 });
const tailMat = new THREE.MeshBasicMaterial({ color: 0xc81818 });
const darkMat = new THREE.MeshLambertMaterial({ color: 0x1e1e22 });
const chromeMat = new THREE.MeshPhongMaterial({ color: 0x9a9aa2, shininess: 90, specular: 0xffffff });

/* ------------------------------------------------------------------ perfis */
// [z, y] no lado do carro (a frente é -z); bottom: altura do fundo; belt: linha da cintura (onde a
// cabine começa a afinar); windows: os vidros laterais; front/rear: para-brisa e vidro traseiro
const MODELS = {
  hatch: {
    profile: [
      [-1.92, -0.28],
      [-1.95, -0.02],
      [-1.9, 0.14],
      [-1.72, 0.24],
      [-0.82, 0.34],
      [-0.16, 0.84],
      [0.95, 0.86],
      [1.68, 0.6],
      [1.88, 0.3],
      [1.94, 0.02],
      [1.92, -0.28]
    ],
    bottom: -0.42,
    belt: 0.34,
    windows: [
      [
        [-0.7, 0.39],
        [-0.22, 0.78],
        [0.3, 0.79],
        [0.3, 0.39]
      ],
      [
        [0.42, 0.39],
        [0.42, 0.79],
        [0.92, 0.8],
        [1.5, 0.6],
        [1.52, 0.39]
      ]
    ],
    front: [
      [-0.8, 0.37],
      [-0.18, 0.82]
    ],
    rear: [
      [1.0, 0.84],
      [1.62, 0.63]
    ],
    hood: [-1.27, 0.29, Math.atan2(0.1, 0.9)],
    roof: [0.4, 0.86],
    wing: [1.12, 0.88],
    pod: true
  },
  seda: {
    profile: [
      [-1.97, -0.28],
      [-2.0, -0.02],
      [-1.95, 0.14],
      [-1.78, 0.22],
      [-0.9, 0.33],
      [-0.3, 0.8],
      [0.62, 0.82],
      [1.3, 0.46],
      [1.9, 0.43],
      [1.98, 0.2],
      [1.97, -0.28]
    ],
    bottom: -0.42,
    belt: 0.33,
    windows: [
      [
        [-0.82, 0.37],
        [-0.34, 0.75],
        [0.12, 0.76],
        [0.12, 0.37]
      ],
      [
        [0.24, 0.37],
        [0.24, 0.76],
        [0.6, 0.77],
        [1.1, 0.5],
        [1.1, 0.37]
      ]
    ],
    front: [
      [-0.88, 0.36],
      [-0.32, 0.79]
    ],
    rear: [
      [0.66, 0.8],
      [1.24, 0.48]
    ],
    hood: [-1.34, 0.28, Math.atan2(0.11, 0.88)],
    roof: [0.16, 0.82],
    wing: [1.75, 0.62],
    pod: true
  },
  picape: {
    profile: [
      [-2.15, -0.22],
      [-2.18, 0.08],
      [-2.12, 0.32],
      [-1.95, 0.42],
      [-1.0, 0.5],
      [-0.52, 1.02],
      [0.36, 1.04],
      [0.42, 0.52],
      [2.1, 0.52],
      [2.17, 0.3],
      [2.16, -0.22]
    ],
    bottom: -0.36,
    belt: 0.5,
    windows: [
      [
        [-0.92, 0.54],
        [-0.54, 0.97],
        [0.3, 0.98],
        [0.33, 0.54]
      ]
    ],
    front: [
      [-0.98, 0.53],
      [-0.54, 1.0]
    ],
    rear: null,
    hood: [-1.5, 0.46, Math.atan2(0.08, 0.95)],
    roof: [-0.08, 1.04],
    bed: [0.5, 2.06, 0.52],
    bar: true
  }
};

/** A pintura de rali: faixas, o número na porta e retângulos de "patrocínio" (sem marcas). */
function liveryTexture(n, color, accent) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 160;
  const c = cv.getContext('2d');
  const hex = v => '#' + new THREE.Color(v).getHexString();
  // faixas diagonais
  c.fillStyle = hex(accent);
  c.beginPath();
  c.moveTo(0, 160);
  c.lineTo(150, 0);
  c.lineTo(210, 0);
  c.lineTo(60, 160);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.85)';
  c.beginPath();
  c.moveTo(70, 160);
  c.lineTo(220, 0);
  c.lineTo(236, 0);
  c.lineTo(86, 160);
  c.fill();
  // faixa de baixo
  c.fillStyle = hex(accent);
  c.fillRect(0, 128, 512, 18);
  // número
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(330, 66, 50, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = 6;
  c.strokeStyle = '#111';
  c.stroke();
  c.fillStyle = '#111';
  c.font = 'bold 66px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(String(n), 330, 70);
  // "patrocínios": blocos de cor
  const blocks = [
    ['#f4f4f4', '#d8382a'],
    ['#111', '#f0b030'],
    ['#f4f4f4', '#2f62c8']
  ];
  blocks.forEach(([bg, fg], i) => {
    const x = 410 + (i % 2) * 48,
      y = 22 + i * 34;
    c.fillStyle = bg;
    c.fillRect(x, y, 86, 24);
    c.fillStyle = fg;
    c.fillRect(x + 8, y + 7, 30 + ((n * 7 + i * 13) % 40), 10);
  });
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 4;
  return t;
}
function roundel(n) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d');
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(64, 64, 58, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = 7;
  c.strokeStyle = '#111';
  c.stroke();
  c.fillStyle = '#111';
  c.font = 'bold 76px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(String(n), 64, 70);
  return new THREE.CanvasTexture(cv);
}

/** Pintura com sujeira: de baixo para cima, em manchas (uDirt de 0 a 1). */
function paintMaterial(color, ghost, dirt) {
  const mat = new THREE.MeshPhongMaterial({ color, shininess: 60, specular: 0x4a4a4a, transparent: ghost, opacity: ghost ? 0.35 : 1, depthWrite: !ghost });
  if (ghost) return mat;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uDirt = dirt.amount;
    sh.uniforms.uDirtCol = dirt.color;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObjP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uDirt;\nuniform vec3 uDirtCol;\nvarying vec3 vObjP;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float dn = fract(sin(dot(floor(vObjP * 13.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        float dn2 = fract(sin(dot(floor(vObjP * 4.0), vec3(39.3468, 11.135, 83.155))) * 43758.5453);
        float dirtK = smoothstep(0.42, 0.62, uDirt * 1.3 * smoothstep(0.75, -0.45, vObjP.y) + (dn - 0.5) * 0.28 + (dn2 - 0.5) * 0.3);
        diffuseColor.rgb = mix(diffuseColor.rgb, uDirtCol * (0.85 + dn * 0.3), dirtK * 0.94);`
      )
      .replace('#include <specularmap_fragment>', '#include <specularmap_fragment>\nspecularStrength *= 1.0 - dirtK * 0.9;');
  };
  mat.customProgramCacheKey = () => 'rali-paint';
  return mat;
}

/** Extruda o perfil (com as caixas de roda) na largura, com bordas arredondadas e a cabine afinando. */
function bodyGeometry(md, s, Wd) {
  const shape = new THREE.Shape();
  const half = s.wheelbase / 2,
    ar = 0.47;
  const P = md.profile;
  shape.moveTo(P[0][0] + 0.06, md.bottom);
  // fundo da frente para trás, com as duas caixas de roda
  shape.lineTo(-half - ar, md.bottom);
  shape.absarc(-half, md.bottom, ar, Math.PI, 0, true);
  shape.lineTo(half - ar, md.bottom);
  shape.absarc(half, md.bottom, ar, Math.PI, 0, true);
  shape.lineTo(P[P.length - 1][0] - 0.06, md.bottom);
  for (let i = P.length - 1; i >= 0; i--) shape.lineTo(P[i][0], P[i][1]);
  shape.closePath();
  const bt = 0.07;
  const geo = new THREE.ExtrudeGeometry(shape, { depth: Wd - bt * 2, bevelEnabled: true, bevelThickness: bt, bevelSize: 0.05, bevelSegments: 3, curveSegments: 10 });
  geo.rotateY(-Math.PI / 2);
  geo.translate((Wd - bt * 2) / 2, 0, 0);
  // cabine afinando para cima (os vidros laterais inclinados)
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y > md.belt) p.setX(i, p.getX(i) * (1 - 0.15 * Math.min(1, (y - md.belt) / 0.5)));
  }
  geo.computeVertexNormals();
  return geo;
}
/** x da lateral da carroceria na altura y (a cabine afina). */
const sideX = (md, Wd, y) => (Wd / 2) * (y > md.belt ? 1 - 0.15 * Math.min(1, (y - md.belt) / 0.5) : 1);

/** Vidro lateral: o polígono colado na lateral (acompanha a inclinação da cabine). */
function sideGlass(md, Wd, poly, side) {
  const shape = new THREE.Shape(poly.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ShapeGeometry(shape);
  const p = g.attributes.position;
  const pos = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const z = p.getX(i),
      y = p.getY(i);
    pos[i * 3] = side * (sideX(md, Wd, y) + 0.012);
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  // visto de +x o eixo z do perfil fica invertido: vira a ordem dos triângulos para a face apontar para fora
  const idx = [...g.index.array];
  out.setIndex(side > 0 ? idx.reverse() : idx);
  out.computeVertexNormals();
  return out;
}
/** Para-brisa / vidro traseiro: um quadrilátero na rampa entre dois pontos do perfil. */
function slopeGlass(md, Wd, [a, b], out) {
  const [z0, y0] = a,
    [z1, y1] = b;
  const l = Math.hypot(z1 - z0, y1 - y0);
  const nz = ((y1 - y0) / l) * out,
    ny = (-(z1 - z0) / l) * out;
  const x0 = sideX(md, Wd, y0) - 0.12,
    x1 = sideX(md, Wd, y1) - 0.14;
  const o = 0.066;
  const pos = new Float32Array([-x0, y0 + ny * o, z0 + nz * o, x0, y0 + ny * o, z0 + nz * o, x1, y1 + ny * o, z1 + nz * o, -x1, y1 + ny * o, z1 + nz * o]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(out < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return g;
}

export function buildCar(car, ghost = false) {
  const s = car.spec;
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const dirt = { amount: { value: 0 }, color: { value: new THREE.Color(0x7a5a3a) } };
  const paint = paintMaterial(car.color, ghost, dirt);
  const L = s.wheelbase + 1.3,
    Wd = s.track + 0.25;
  const n = car.id + 1;
  const ghostMat = m => (ghost ? new THREE.MeshBasicMaterial({ color: m.color, transparent: true, opacity: 0.3, depthWrite: false }) : m);
  const add = (geo, mat, x = 0, y = 0, z = 0, shadow = true) => {
    const mesh = new THREE.Mesh(geo, ghost && mat !== paint ? ghostMat(mat) : mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow && !ghost;
    body.add(mesh);
    return mesh;
  };
  const box = (w, h, d, mat, x, y, z, shadow) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, shadow);
  const accent = [0xffffff, 0x111111, 0xf0b030, 0xffffff][s.id === 'hatch' ? 0 : s.id === 'seda' ? 2 : s.id === 'picape' ? 1 : 3];
  const md = MODELS[s.id];
  if (md) {
    add(bodyGeometry(md, s, Wd), paint);
    for (const side of [-1, 1]) for (const w of md.windows) add(sideGlass(md, Wd, w, side), glassMat, 0, 0, 0, false);
    add(slopeGlass(md, Wd, md.front, -1), glass2Mat, 0, 0, 0, false);
    if (md.rear) add(slopeGlass(md, Wd, md.rear, -1), glass2Mat, 0, 0, 0, false);
    // pintura de rali nas portas (entre as caixas de roda)
    if (!ghost) {
      const liv = new THREE.MeshLambertMaterial({ map: liveryTexture(n, car.color, accent), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
      // o fundo da textura é transparente onde não há desenho
      liv.map.needsUpdate = true;
      const dl = s.wheelbase - 1.06,
        dh = md.belt - md.bottom - 0.02;
      for (const side of [-1, 1]) {
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(dl, dh), liv);
        plane.position.set(side * (Wd / 2 + 0.003), md.bottom + dh / 2 + 0.01, 0);
        plane.rotation.y = (side * Math.PI) / 2;
        body.add(plane);
      }
      const rd = new THREE.MeshLambertMaterial({ map: roundel(n), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
      const hood = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), rd);
      hood.rotation.set(-Math.PI / 2 - md.hood[2], 0, 0);
      hood.position.set(0, md.hood[1] + 0.065, md.hood[0]);
      body.add(hood);
      const roof = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), rd);
      roof.rotation.set(-Math.PI / 2, 0, Math.PI);
      roof.position.set(0, md.roof[1] + 0.06, md.roof[0]);
      body.add(roof);
    }
    // faróis e lanternas
    const front = md.profile[1][0],
      back = md.profile[md.profile.length - 2][0];
    for (const x of [-1, 1]) {
      add(new THREE.CircleGeometry(0.12, 12), lampMat, x * Wd * 0.33, 0.1, front - 0.025, false).rotation.y = Math.PI;
      box(0.3, 0.1, 0.04, tailMat, x * Wd * 0.36, 0.18, back + 0.035, false);
      // retrovisor
      box(0.08, 0.1, 0.16, paint, x * (sideX(md, Wd, md.belt) + 0.08), md.belt + 0.08, md.front[0][0] + 0.25, false);
    }
    // para-choques escuros
    box(Wd + 0.04, 0.16, 0.14, darkMat, 0, -0.2, front - 0.02, false);
    box(Wd + 0.04, 0.16, 0.14, darkMat, 0, -0.2, back + 0.02, false);
    // kit de faróis de rali (quatro redondos no capô / para-choque)
    if (md.pod) {
      box(Wd * 0.8, 0.05, 0.06, darkMat, 0, 0.02, front - 0.09, false);
      for (const x of [-0.55, -0.19, 0.19, 0.55]) {
        const lamp = add(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 14).rotateX(Math.PI / 2), darkMat, x * (Wd / 1.8), 0.13, front - 0.12, false);
        const face = new THREE.Mesh(new THREE.CircleGeometry(0.085, 14), ghost ? ghostMat(lampMat) : lampMat);
        face.rotation.y = Math.PI;
        face.position.z = -0.036;
        lamp.add(face);
      }
    }
    // aerofólio
    if (md.wing) {
      const [wz, wy] = md.wing;
      for (const x of [-0.4, 0.4]) box(0.05, 0.24, 0.1, darkMat, x * Wd, wy - 0.05, wz, false);
      box(Wd * 0.96, 0.04, 0.34, paint, 0, wy + 0.08, wz + 0.04);
    }
    if (md.bed) {
      // caçamba: o forro escuro e as bordas
      const [z0, z1, y] = md.bed;
      box(Wd - 0.18, 0.02, z1 - z0 - 0.1, darkMat, 0, y + 0.075, (z0 + z1) / 2, false);
      box(Wd - 0.3, 0.3, 0.06, darkMat, 0, y + 0.3, z0 + 0.4, false); // santo antônio
      for (const x of [-1, 1]) box(0.06, 0.45, 0.06, chromeMat, x * (Wd / 2 - 0.2), y + 0.25, z0 + 0.4, false);
      box(Wd - 0.34, 0.06, 0.06, chromeMat, 0, y + 0.47, z0 + 0.4, false);
    }
    if (md.bar) {
      // barra de faróis no teto
      box(Wd * 0.8, 0.08, 0.1, darkMat, 0, md.roof[1] + 0.12, md.front[1][0] + 0.12, false);
      for (const x of [-0.45, -0.15, 0.15, 0.45]) add(new THREE.CircleGeometry(0.05, 10), lampMat, x * Wd * 0.9, md.roof[1] + 0.12, md.front[1][0] + 0.065, false).rotation.y = Math.PI;
    }
    // para-barros atrás das rodas
    for (const x of [-1, 1])
      for (const z of [-s.wheelbase / 2, s.wheelbase / 2]) {
        const flap = box(0.26, 0.3, 0.02, darkMat, x * (s.track / 2), md.bottom - 0.1, z + 0.5, false);
        flap.rotation.x = 0.1;
      }
  } else {
    // buggy: banheira baixa, gaiola de tubos, motor e estepe atrás
    const tub = new THREE.Shape();
    const P = [
      [-1.8, -0.25],
      [-1.86, 0.02],
      [-1.62, 0.22],
      [-0.6, 0.3],
      [0.45, 0.3],
      [1.15, 0.38],
      [1.72, 0.34],
      [1.78, -0.25]
    ];
    tub.moveTo(P[0][0], P[0][1]);
    for (const [z, y] of P.slice(1)) tub.lineTo(z, y);
    tub.closePath();
    const tw = Wd * 0.72;
    const tg = new THREE.ExtrudeGeometry(tub, { depth: tw - 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 });
    tg.rotateY(-Math.PI / 2);
    tg.translate((tw - 0.1) / 2, 0, 0);
    add(tg, paint);
    box(tw * 0.8, 0.04, 1.2, darkMat, 0, 0.3, -0.05, false); // assoalho
    box(0.5, 0.5, 0.12, darkMat, -0.25, 0.55, 0.35, false); // bancos
    box(0.5, 0.5, 0.12, darkMat, 0.25, 0.55, 0.35, false);
    // gaiola
    const tube = (a, b) => {
      const va = new THREE.Vector3(...a),
        vb = new THREE.Vector3(...b);
      const l = va.distanceTo(vb);
      const m = add(new THREE.CylinderGeometry(0.035, 0.035, l, 6), chromeMat, 0, 0, 0, true);
      m.position.copy(va).add(vb).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
    };
    const cx = tw / 2 - 0.08;
    for (const x of [-cx, cx]) {
      tube([x, 0.3, -0.7], [x * 0.85, 1.12, -0.25]);
      tube([x * 0.85, 1.12, -0.25], [x * 0.85, 1.12, 0.55]);
      tube([x * 0.85, 1.12, 0.55], [x, 0.36, 0.75]);
      tube([x, 0.36, 0.75], [x, 0.36, 1.5]);
    }
    tube([-cx * 0.85, 1.12, -0.25], [cx * 0.85, 1.12, -0.25]);
    tube([-cx * 0.85, 1.12, 0.55], [cx * 0.85, 1.12, 0.55]);
    tube([-cx, 0.3, -0.7], [cx, 0.3, -0.7]);
    box(tw * 0.75, 0.04, 0.85, paint, 0, 1.15, 0.15); // teto
    box(0.6, 0.35, 0.5, darkMat, 0, 0.5, 1.15); // motor
    const spare = add(tireGeo, tireMat, 0, 0.62, 1.6);
    spare.rotation.y = Math.PI / 2;
    spare.rotation.z = 0.3;
    for (const x of [-0.3, 0.3]) {
      const lamp = add(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12).rotateX(Math.PI / 2), darkMat, x, 1.22, -0.3, false);
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.075, 12), ghost ? ghostMat(lampMat) : lampMat);
      face.rotation.y = Math.PI;
      face.position.z = -0.031;
      lamp.add(face);
    }
    if (!ghost) {
      const rd = new THREE.MeshLambertMaterial({ map: roundel(n), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
      for (const side of [-1, 1]) {
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), rd);
        plane.position.set(side * (tw / 2 + 0.003), 0.05, -0.6);
        plane.rotation.y = (side * Math.PI) / 2;
        body.add(plane);
      }
    }
    for (const x of [-1, 1]) box(0.26, 0.08, 0.04, lampMat, x * 0.35, 0.12, -1.86, false);
  }
  // rodas
  const rimColor = [0xf2f2f2, 0xd8b040, 0x2a2a2e, 0xe8e8e8][['hatch', 'seda', 'picape', 'buggy'].indexOf(s.id)] ?? 0xeeeeee;
  const rimMat = ghost ? ghostMat(new THREE.MeshLambertMaterial({ color: rimColor })) : paintMaterial(rimColor, false, dirt);
  const tMat = ghost ? ghostMat(tireMat) : tireMat;
  const wheels = car.wheels.map(w => {
    const p = new THREE.Group();
    const steerG = new THREE.Group();
    const tire = new THREE.Group();
    const t = new THREE.Mesh(tireGeo, tMat);
    t.castShadow = !ghost;
    tire.add(t);
    const out = w.side;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    tire.add(rim);
    const face = new THREE.Mesh(rimFaceGeo, ghost ? rimMat : darkMat);
    face.position.x = out * 0.02;
    face.rotation.y = out > 0 ? 0 : Math.PI;
    tire.add(face);
    for (let k = 0; k < 3; k++) {
      const sp = new THREE.Mesh(spokeGeo, rimMat);
      sp.position.x = out * 0.06;
      sp.rotation.x = (k * Math.PI) / 3;
      tire.add(sp);
    }
    const hub = new THREE.Mesh(hubGeo, chromeMat);
    tire.add(hub);
    steerG.add(tire);
    p.add(steerG);
    p.position.set(w.mount[0] + w.side * 0.04, w.mount[1], w.mount[2]);
    g.add(p);
    return { p, steerG, tire };
  });
  return { group: g, body, wheels, ghost, dirt, dirtLevel: 0 };
}

const DIRT_COLORS = GRIP.map(gp => new THREE.Color(gp.dust));
export function poseCar(m, car, dt = 0) {
  m.group.position.set(car.pos[0], car.pos[1], car.pos[2]);
  m.group.quaternion.set(car.q[0], car.q[1], car.q[2], car.q[3]);
  car.wheels.forEach((w, i) => {
    const v = m.wheels[i];
    // a roda desce até onde a suspensão deixa
    const drop = w.contact ? car.rest - w.comp : car.rest;
    v.p.position.y = w.mount[1] - drop;
    v.steerG.rotation.y = w.front ? -car.steer : 0;
    v.tire.rotation.x = -w.spin;
  });
  // a carroceria balança um pouco com a suspensão (inclinação nas curvas)
  const fl = car.wheels[0].comp,
    fr = car.wheels[1].comp,
    rl = car.wheels[2].comp,
    rr = car.wheels[3].comp;
  m.body.rotation.z = ((fl + rl - fr - rr) / 2) * 0.35;
  m.body.rotation.x = ((rl + rr - fl - fr) / 2) * 0.25;
  // sujeira: sobe andando rápido na terra, muito na lama e patinando; a água lava um pouco
  if (dt && !m.ghost) {
    const w = car.wheels[2];
    if (w.contact) {
      const surf = w.surf;
      const rate = surf === 1 ? 0.06 + w.wheelspin * 0.004 : surf === 4 ? -0.08 : surf === 3 ? 0.002 : 0.004 * Math.min(1, car.speed / 20);
      m.dirtLevel = Math.max(0, Math.min(1, m.dirtLevel + rate * dt * (surf === 4 ? 1 : Math.min(1.5, 0.3 + car.speed / 15))));
      if (surf !== 4 && surf !== 3) m.dirt.color.value.lerp(DIRT_COLORS[surf], Math.min(1, dt * 0.2));
    }
    m.dirt.amount.value = m.dirtLevel;
  }
}
/** O fantasma: só posição e rumo gravados. */
export function poseGhost(m, g, track) {
  m.group.position.set(g[0], g[1], g[2]);
  m.group.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), g[3]);
  void track;
}
/** Onde a roda i toca o chão (mundo). */
export const wheelWorld = (car, i) => {
  const w = car.wheels[i];
  const r = rot(car.q, w.mount);
  const drop = (w.contact ? car.rest - w.comp : car.rest) + car.radius;
  return [car.pos[0] + r[0], car.pos[1] + r[1] - drop, car.pos[2] + r[2]];
};
const SHARED = new Set([tireGeo, rimGeo, rimFaceGeo, spokeGeo, hubGeo]);
export function disposeCar(m) {
  m.group.parent?.remove(m.group);
  m.group.traverse(o => o.isMesh && !SHARED.has(o.geometry) && o.geometry.dispose());
}
