/**
 * Os bonecos e objetos do Fortim, montados com caixas (no jeito de bloco do mundo): o construtor (com o
 * item da mão), os Ocos — corpo de cinza com rachaduras em brasa e olhos acesos, cada tipo com o seu
 * formato —, o Coração (um cristal que flutua e gira, com anéis) e a balista. Animação por código.
 */
import * as THREE from 'three';

const mats = new Map();
const mat = (color, extra = {}) => {
  const key = color + JSON.stringify(extra);
  if (!mats.has(key)) mats.set(key, new THREE.MeshPhongMaterial({ color, shininess: 10, specular: 0x151515, ...extra }));
  return mats.get(key);
};
const glow = color => mat(color, { emissive: color, emissiveIntensity: 1.2, shininess: 0 });
const box = (w, h, d, color, x = 0, y = 0, z = 0, m = null) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m || mat(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
};
const pivot = (x, y, z, ...kids) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  for (const k of kids) g.add(k);
  return g;
};

export const PLAYER_COLORS = [0x2f6fb8, 0xb8452f, 0x3a8a4a, 0xc89a2a];
const SKIN = 0xe0b08a;

/* ---------------- itens da mão ---------------- */
function item(kind) {
  const g = new THREE.Group();
  const wood = 0x7a5a36,
    iron = 0x6a6e76;
  if (kind === 'ferramenta') {
    g.add(box(0.05, 0.62, 0.05, wood, 0, -0.18, 0));
    g.add(box(0.46, 0.07, 0.08, iron, 0, 0.12, 0));
    g.add(box(0.08, 0.1, 0.1, iron, -0.24, 0.09, 0));
  } else if (kind === 'construir') {
    g.add(box(0.05, 0.4, 0.05, wood, 0, -0.1, 0));
    g.add(box(0.18, 0.12, 0.12, iron, 0, 0.12, 0));
  } else if (kind === 'besta') {
    g.add(box(0.07, 0.07, 0.6, wood, 0, 0, -0.15));
    g.add(box(0.56, 0.04, 0.05, 0x5a4026, 0, 0.02, -0.38));
    g.add(box(0.02, 0.02, 0.4, 0xd8d0c0, 0, 0.05, -0.25));
  } else if (kind === 'martelo') {
    g.add(box(0.05, 0.5, 0.05, wood, 0, -0.15, 0));
    g.add(box(0.26, 0.14, 0.14, iron, 0, 0.12, 0));
  } else if (kind === 'bomba') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mat(0x222222));
    b.castShadow = true;
    g.add(b);
    g.add(box(0.03, 0.08, 0.03, 0xc8a060, 0, 0.14, 0));
  } else if (kind === 'balde') {
    g.add(box(0.24, 0.24, 0.24, 0x7a5a3a, 0, -0.05, 0));
    g.add(box(0.2, 0.02, 0.2, 0x3a8ab8, 0, 0.07, 0));
  }
  return g;
}

/* ---------------- construtor ---------------- */
export function buildPlayer(color) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const p = {};
  const pants = 0x4a3a2c,
    boot = 0x2e2218,
    leather = 0x6a4a2e;
  p.legL = pivot(-0.12, 0.84, 0, box(0.2, 0.84, 0.22, pants, 0, -0.42, 0), box(0.23, 0.16, 0.3, boot, 0, -0.78, -0.04));
  p.legR = pivot(0.12, 0.84, 0, box(0.2, 0.84, 0.22, pants, 0, -0.42, 0), box(0.23, 0.16, 0.3, boot, 0, -0.78, -0.04));
  body.add(p.legL, p.legR);
  const torso = pivot(0, 0.84, 0);
  body.add(torso);
  p.torso = torso;
  torso.add(box(0.5, 0.66, 0.3, color, 0, 0.33, 0)); // túnica
  torso.add(box(0.52, 0.42, 0.32, leather, 0, 0.42, 0)); // colete de couro
  torso.add(box(0.53, 0.08, 0.33, 0x2a1c12, 0, 0.06, 0)); // cinto
  torso.add(box(0.1, 0.08, 0.05, 0xc8a050, 0, 0.06, -0.17)); // fivela
  torso.add(box(0.36, 0.42, 0.16, 0x7a5a3a, 0, 0.36, 0.22)); // mochila
  torso.add(box(0.34, 0.1, 0.18, 0x5a4026, 0, 0.6, 0.22));
  const head = pivot(0, 0.68, 0, box(0.3, 0.3, 0.3, SKIN, 0, 0.15, 0));
  head.add(box(0.3, 0.08, 0.04, 0x3a2a1e, 0, 0.12, -0.155)); // barba curta/sombra
  head.add(box(0.06, 0.04, 0.02, 0x222222, -0.07, 0.19, -0.16));
  head.add(box(0.06, 0.04, 0.02, 0x222222, 0.07, 0.19, -0.16));
  // chapéu de ferro (aba larga)
  head.add(box(0.5, 0.05, 0.5, 0x70747c, 0, 0.3, 0, mat(0x70747c, { shininess: 50, specular: 0x555555 })));
  head.add(box(0.32, 0.16, 0.32, 0x70747c, 0, 0.38, 0, mat(0x70747c, { shininess: 50, specular: 0x555555 })));
  torso.add(head);
  p.head = head;
  p.armL = pivot(-0.33, 0.6, 0, box(0.16, 0.6, 0.18, color, 0, -0.24, 0), box(0.17, 0.12, 0.19, SKIN, 0, -0.56, 0));
  p.armR = pivot(0.33, 0.6, 0, box(0.16, 0.6, 0.18, color, 0, -0.24, 0), box(0.17, 0.12, 0.19, SKIN, 0, -0.56, 0));
  torso.add(p.armL, p.armR);
  p.hand = pivot(0, -0.6, -0.05);
  p.armR.add(p.hand);
  p.items = {};
  for (const k of ['ferramenta', 'construir', 'besta', 'martelo', 'bomba', 'balde']) {
    const it = item(k);
    it.visible = false;
    p.hand.add(it);
    p.items[k] = it;
  }
  // lanterna na cintura (o jogo põe a luz)
  torso.add(box(0.1, 0.14, 0.1, 0xffd27a, -0.27, 0.0, -0.08, glow(0xffc35a)));
  return { group: g, body, parts: p, kind: 'player', walk: 0 };
}

/* ---------------- Ocos ---------------- */
const EMBER = 0xff6a24,
  EYE = 0xffd04a;
function cracks(target, w, h, d, n, seed) {
  // rachaduras em brasa espalhadas pelo corpo
  let s = seed;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < n; i++) {
    const side = r() < 0.5 ? -1 : 1;
    const c = box(0.03, 0.12 + r() * h * 0.3, 0.03, EMBER, (r() - 0.5) * w * 0.8, (r() - 0.5) * h * 0.7, (side * d) / 2, glow(EMBER));
    c.rotation.z = (r() - 0.5) * 1.2;
    target.add(c);
  }
}
function eyes(head, w, y, z, color = EYE) {
  head.add(box(0.07, 0.05, 0.02, color, -w, y, z, glow(color)));
  head.add(box(0.07, 0.05, 0.02, color, w, y, z, glow(color)));
}

export function buildEnemy(def) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const p = {};
  const c = def.color;
  const dark = new THREE.Color(c).multiplyScalar(0.7).getHex();
  const id = def.id;
  if (id === 'rastejo') {
    // baixo, de quatro, braços compridos
    const torso = pivot(0, 0.55, 0, box(0.5, 0.36, 0.8, c, 0, 0, 0));
    cracks(torso, 0.5, 0.36, 0.8, 4, 3);
    const head = pivot(0, 0.05, -0.5, box(0.34, 0.28, 0.32, dark, 0, 0, 0));
    eyes(head, 0.08, 0.04, -0.17);
    head.add(box(0.3, 0.06, 0.1, 0xe8e0d0, 0, -0.12, -0.14)); // dentes
    torso.add(head);
    p.head = head;
    body.add(torso);
    p.torso = torso;
    p.legL = pivot(-0.25, 0.5, -0.25, box(0.12, 0.55, 0.12, dark, 0, -0.27, 0));
    p.legR = pivot(0.25, 0.5, -0.25, box(0.12, 0.55, 0.12, dark, 0, -0.27, 0));
    p.armL = pivot(-0.25, 0.5, 0.3, box(0.12, 0.5, 0.12, dark, 0, -0.25, 0));
    p.armR = pivot(0.25, 0.5, 0.3, box(0.12, 0.5, 0.12, dark, 0, -0.25, 0));
    body.add(p.legL, p.legR, p.armL, p.armR);
    p.quad = true;
  } else if (id === 'estouro') {
    // barriga redonda acesa (a bomba)
    p.legL = pivot(-0.14, 0.45, 0, box(0.16, 0.45, 0.18, dark, 0, -0.22, 0));
    p.legR = pivot(0.14, 0.45, 0, box(0.16, 0.45, 0.18, dark, 0, -0.22, 0));
    body.add(p.legL, p.legR);
    const torso = pivot(0, 0.45, 0);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), mat(c));
    belly.position.y = 0.38;
    belly.castShadow = true;
    torso.add(belly);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), glow(0xffa030));
    core.position.set(0, 0.38, -0.3);
    torso.add(core);
    p.core = core;
    cracks(torso, 0.6, 0.6, 0.8, 6, 7);
    const head = pivot(0, 0.82, 0, box(0.26, 0.22, 0.26, dark, 0, 0.1, 0));
    eyes(head, 0.06, 0.12, -0.14);
    torso.add(head);
    p.head = head;
    p.armL = pivot(-0.42, 0.55, 0, box(0.12, 0.42, 0.12, dark, 0, -0.2, 0));
    p.armR = pivot(0.42, 0.55, 0, box(0.12, 0.42, 0.12, dark, 0, -0.2, 0));
    torso.add(p.armL, p.armR);
    body.add(torso);
    p.torso = torso;
  } else {
    // humanoides: escalador (magro), incendiário, bruto, cavador, colosso
    const big = id === 'bruto' || id === 'colosso';
    const s = def.h / (big ? 2.5 : 1.7);
    const legH = (big ? 0.85 : 0.8) * s,
      torsoH = (big ? 0.9 : 0.6) * s,
      w = (big ? 0.9 : id === 'escalador' ? 0.38 : 0.46) * s;
    p.legL = pivot(-w * 0.28, legH, 0, box(0.2 * s, legH, 0.22 * s, dark, 0, -legH / 2, 0));
    p.legR = pivot(w * 0.28, legH, 0, box(0.2 * s, legH, 0.22 * s, dark, 0, -legH / 2, 0));
    body.add(p.legL, p.legR);
    const torso = pivot(0, legH, 0, box(w, torsoH, w * 0.6, c, 0, torsoH / 2, 0));
    if (big) torso.add(box(w * 1.15, torsoH * 0.35, w * 0.7, dark, 0, torsoH * 0.8, 0)); // ombros
    if (id === 'colosso') {
      torso.add(box(w * 0.5, w * 0.35, w * 0.5, 0x6e6a66, -w * 0.55, torsoH * 1.02, 0, mat(0x6e6a66))); // pedras nos ombros
      torso.add(box(w * 0.45, w * 0.4, w * 0.45, 0x6e6a66, w * 0.55, torsoH * 1.02, 0, mat(0x6e6a66)));
    }
    cracks(torso, w, torsoH, w * 0.6, big ? 9 : 5, id.length * 7);
    body.add(torso);
    p.torso = torso;
    const hs = (big ? 0.34 : 0.3) * s;
    const head = pivot(0, torsoH + (big ? -0.05 : 0.02) * s, big ? -w * 0.15 : 0, box(hs, hs, hs, dark, 0, hs / 2, 0));
    eyes(head, hs * 0.22, hs * 0.6, -hs / 2 - 0.01, id === 'incendiario' ? 0xff8a3a : EYE);
    if (id === 'cavador') head.add(box(hs * 0.5, hs * 0.3, hs * 0.5, 0x8a6a48, 0, hs * 0.2, -hs * 0.6));
    torso.add(head);
    p.head = head;
    const armL = (big ? 1.0 : id === 'escalador' ? 0.85 : 0.62) * s;
    const aw = (big ? 0.28 : 0.13) * s;
    p.armL = pivot(-w / 2 - aw / 2, torsoH * 0.92, 0, box(aw, armL, aw, dark, 0, -armL / 2, 0));
    p.armR = pivot(w / 2 + aw / 2, torsoH * 0.92, 0, box(aw, armL, aw, dark, 0, -armL / 2, 0));
    if (id === 'escalador' || id === 'cavador') {
      for (const a of [p.armL, p.armR]) for (let i = -1; i <= 1; i++) a.add(box(0.03, 0.16, 0.03, 0xd8d0c0, i * 0.04, -armL - 0.06, -0.03));
    }
    if (id === 'incendiario') {
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.13 * s, 8, 6), glow(0xff7a20));
      flame.position.y = -armL - 0.1;
      p.armR.add(flame);
      p.flame = flame;
    }
    if (big) for (const a of [p.armL, p.armR]) a.add(box(aw * 1.4, aw * 1.2, aw * 1.4, c, 0, -armL, 0));
    torso.add(p.armL, p.armR);
  }
  return { group: g, body, parts: p, kind: 'enemy', walk: 0 };
}

/* ---------------- Coração ---------------- */
export function buildHeart() {
  const g = new THREE.Group();
  const crystalMat = new THREE.MeshPhongMaterial({ color: 0x7fe6ff, emissive: 0x2fa8d8, emissiveIntensity: 0.9, shininess: 120, specular: 0xffffff, transparent: true, opacity: 0.92, flatShading: true });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), crystalMat);
  crystal.scale.set(0.8, 1.35, 0.8);
  crystal.castShadow = true;
  const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), new THREE.MeshBasicMaterial({ color: 0xe8ffff }));
  const spin = new THREE.Group();
  spin.add(crystal, inner);
  spin.position.y = 1.6;
  g.add(spin);
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.25 + i * 0.22, 0.035, 6, 40), new THREE.MeshBasicMaterial({ color: 0x9ff0ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    r.position.y = 1.6;
    g.add(r);
    rings.push(r);
  }
  // base de pedra lavrada
  const stone = mat(0x6a6e78);
  for (const [x, z] of [
    [-0.9, -0.9],
    [0.9, -0.9],
    [-0.9, 0.9],
    [0.9, 0.9]
  ]) {
    const pil = box(0.28, 0.9, 0.28, 0x6a6e78, x, 0.45, z, stone);
    pil.add(box(0.12, 0.12, 0.12, 0x9ff0ff, 0, 0.5, 0, glow(0x5fd8ff)));
    g.add(pil);
  }
  const light = new THREE.PointLight(0x7fe6ff, 1.4, 26, 2);
  light.position.y = 2;
  g.add(light);
  return { group: g, spin, crystal, crystalMat, rings, light };
}
export function poseHeart(h, heart, time) {
  h.spin.rotation.y = time * 0.7;
  h.spin.position.y = 1.6 + Math.sin(time * 1.6) * 0.12;
  h.rings.forEach((r, i) => {
    r.rotation.x = Math.PI / 2 + Math.sin(time * 0.6 + i) * 0.5;
    r.rotation.y = time * (0.4 + i * 0.25);
  });
  const k = heart.max ? heart.hp / heart.max : 1;
  const hit = heart.hitT > 0 ? 1 : 0;
  h.crystalMat.emissive.setRGB(0.18 + (1 - k) * 0.6 + hit * 0.5, 0.66 * k + 0.1, 0.85 * k + 0.1);
  h.light.color.setRGB(0.5 + (1 - k) * 0.5 + hit * 0.4, 0.9 * k + 0.1, k);
  h.light.intensity = 1.1 + Math.sin(time * 3) * 0.15 + hit;
}

/* ---------------- balista ---------------- */
export function buildTurret() {
  const g = new THREE.Group();
  const wood = 0x7a5530,
    dark = 0x4a3420;
  g.add(box(0.9, 0.2, 0.9, dark, 0, 0.1, 0));
  g.add(box(0.2, 0.8, 0.2, wood, 0, 0.5, 0));
  const head = pivot(0, 1.0, 0);
  const tilt = new THREE.Group();
  head.add(tilt);
  tilt.add(box(0.24, 0.18, 1.3, wood, 0, 0, -0.1));
  const armL = box(0.9, 0.08, 0.1, dark, -0.45, 0.05, -0.5);
  armL.rotation.y = -0.35;
  const armR = box(0.9, 0.08, 0.1, dark, 0.45, 0.05, -0.5);
  armR.rotation.y = 0.35;
  tilt.add(armL, armR);
  tilt.add(box(0.03, 0.03, 1.1, 0xd8d0c0, 0, 0.1, -0.3)); // virote
  tilt.add(box(0.08, 0.08, 0.16, 0x6a6e76, 0, 0.1, -0.88));
  g.add(head);
  return { group: g, head, tilt };
}

/* ---------------- animação ---------------- */
export function poseModel(m, a, dt, time) {
  const p = m.parts;
  const speed = Math.hypot(a.vx || 0, a.vz || 0);
  m.walk += speed * dt * (p.quad ? 3.2 : 2.6);
  const sw = Math.sin(m.walk) * Math.min(1, speed / 3) * 0.75;
  m.group.position.set(a.x, a.y, a.z);
  m.group.rotation.y = a.yaw;
  if (p.legL) p.legL.rotation.x = sw;
  if (p.legR) p.legR.rotation.x = -sw;
  const swing = a.swing || 0;
  if (p.armL) p.armL.rotation.x = -sw * 0.8;
  if (p.armR) p.armR.rotation.x = sw * 0.8;
  if (m.kind === 'player') {
    const held = a.slotName;
    for (const [k, it] of Object.entries(p.items)) it.visible = k === held;
    if (held === 'besta') {
      p.armR.rotation.x = -1.45 - (a.pitch || 0) * 0.8;
      p.armL.rotation.x = -1.3 - (a.pitch || 0) * 0.8;
      p.armL.rotation.y = -0.5;
    } else {
      p.armL.rotation.y = 0;
      if (swing > 0) p.armR.rotation.x = -2.4 * Math.sin(swing * Math.PI) - 0.3;
      else p.armR.rotation.x = sw * 0.8 - 0.25;
    }
    p.head.rotation.x = -(a.pitch || 0) * 0.5;
  } else {
    if (a.climbing) {
      p.armL.rotation.x = -2.6 + Math.sin(time * 9) * 0.4;
      p.armR.rotation.x = -2.6 - Math.sin(time * 9) * 0.4;
    } else if (swing > 0 && p.armR) {
      p.armR.rotation.x = -2.2 * Math.sin(swing * Math.PI);
      p.armL.rotation.x = -1.6 * Math.sin(swing * Math.PI);
    }
    if (p.core) p.core.scale.setScalar(1 + Math.sin(time * 12) * 0.18);
    if (p.flame) p.flame.scale.setScalar(1 + Math.sin(time * 17) * 0.25);
    if (p.quad) {
      p.armL.rotation.x = -sw;
      p.armR.rotation.x = sw;
    }
  }
  // morrendo: tomba e afunda em cinza
  if (!a.alive) {
    m.dead = (m.dead || 0) + dt;
    m.body.rotation.x = Math.min(1.5, m.dead * 3);
    m.body.position.y = -Math.max(0, m.dead - 0.4) * 0.8;
  } else if (m.dead) {
    m.dead = 0;
    m.body.rotation.x = 0;
    m.body.position.y = 0;
  }
}

export function disposeModel(m) {
  m.group.traverse(o => {
    if (o.isMesh) o.geometry.dispose();
  });
  m.group.parent?.remove(m.group);
}

/* ---------------- prévia da construção ---------------- */
export function createGhost(scene) {
  const MAX = 400;
  const geo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
  const okMat = new THREE.MeshBasicMaterial({ color: 0x6aff8a, transparent: true, opacity: 0.32, depthWrite: false });
  const badMat = new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: 0.32, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, okMat, MAX);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  scene.add(mesh);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }));
  edges.visible = false;
  scene.add(edges);
  const turret = buildTurret();
  turret.group.traverse(o => {
    if (o.isMesh) {
      o.material = okMat;
      o.castShadow = false;
    }
  });
  turret.group.visible = false;
  scene.add(turret.group);
  const tmp = new THREE.Matrix4();
  return {
    show(voxels, ok, box3, turretAt = null) {
      mesh.material = ok ? okMat : badMat;
      let n = 0;
      for (const [x, y, z] of voxels) {
        if (n >= MAX) break;
        tmp.makeTranslation((x + 0.5) * 0.5, (y + 0.5) * 0.5, (z + 0.5) * 0.5);
        mesh.setMatrixAt(n++, tmp);
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (box3) {
        edges.visible = true;
        edges.position.set((box3.min[0] + box3.max[0] + 1) * 0.25, (box3.min[1] + box3.max[1] + 1) * 0.25, (box3.min[2] + box3.max[2] + 1) * 0.25);
        edges.scale.set((box3.max[0] - box3.min[0] + 1) * 0.5 + 0.02, (box3.max[1] - box3.min[1] + 1) * 0.5 + 0.02, (box3.max[2] - box3.min[2] + 1) * 0.5 + 0.02);
        edges.material.color.set(ok ? 0xc8ffd0 : 0xffb0a8);
      } else edges.visible = false;
      turret.group.visible = !!turretAt;
      if (turretAt) {
        turret.group.position.set(turretAt[0], turretAt[1], turretAt[2]);
        turret.group.traverse(o => o.isMesh && (o.material = ok ? okMat : badMat));
      }
    },
    hide() {
      mesh.count = 0;
      edges.visible = false;
      turret.group.visible = false;
    }
  };
}
