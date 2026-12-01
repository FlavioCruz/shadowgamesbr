/**
 * Materiais, texturas desenhadas em canvas e um pequeno vocabulário para montar modelos:
 * mesh(geometria, material, x, y, z), B = caixa, SP = esfera, CY = cilindro, CO = cone,
 * RB = caixa arredondada, merge = junta peças coloridas numa geometria só (para instanciar).
 */
const Mt = c => new THREE.MeshLambertMaterial({ color: c });
export const mat = {
  snow: Mt(0xffffff),
  wood: Mt(0x8a5a32),
  dark: Mt(0x3a2a1e),
  red: Mt(0xe5483d),
  red2: Mt(0xb8352c),
  gold: Mt(0xffd166),
  black: Mt(0x1e1f24),
  orange: Mt(0xf08a24),
  gray: Mt(0x8d97a8),
  steel: Mt(0x5f6b80),
  blue: Mt(0x2f5fb3),
  blue2: Mt(0x244a8f),
  yellow: Mt(0xffc93c),
  white: Mt(0xe9eef5),
  green: Mt(0x3f9b56),
  glass: new THREE.MeshLambertMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.35 }),
  ice: new THREE.MeshPhongMaterial({ color: 0xcdeeff, shininess: 90, transparent: true, opacity: 0.88 }),
  crys: new THREE.MeshPhongMaterial({ color: 0xaee6ff, emissive: 0x2a7fb0, shininess: 120 })
};
/* materiais que acendem de noite */
export const glowMats = [];
/** Material que muda de cor entre dia e noite (janelas, lâmpadas, faróis). */
export const glow = (day, night) => {
  const m = new THREE.MeshBasicMaterial({ color: day });
  m.userData = { a: new THREE.Color(day), b: new THREE.Color(night) };
  glowMats.push(m);
  return m;
};
export const winMat = glow(0x2c3e5a, 0xffcf73);
export const bulbMat = glow(0xdfe6ee, 0xfff2c4);
export const ornR = glow(0xd8323a, 0xff5a5a);
export const ornG = glow(0xe7b43a, 0xffe08a);
export const ornB = glow(0x3a6fd8, 0x7fb0ff);
export const beaconY = glow(0xffd166, 0xffe08a);
export const beaconB = glow(0x7fd0ff, 0xa8e4ff);
beaconY.fog = false;
beaconB.fog = false;
export function mesh(geo, m, x = 0, y = 0, z = 0, cast = true) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = cast;
  o.receiveShadow = true;
  return o;
}
export const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const SP = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
export const CY = (a, b, h, s = 12) => new THREE.CylinderGeometry(a, b, h, s);
export const CO = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
/* junta várias peças coloridas numa geometria só (para instanciar) */
const _m4 = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _v = new THREE.Vector3(),
  _s = new THREE.Vector3();
/** Tira os triângulos de área zero (o cone do three gera metade da fileira da ponta assim): não
 *  aparecem na tela, mas custam vértices — e há cenários com milhares de cópias. */
function dropDegenerate(g) {
  const P = g.attributes.position.array,
    tri = P.length / 9,
    keep = [];
  for (let t = 0; t < tri; t++) {
    const o = t * 9,
      ax = P[o + 3] - P[o],
      ay = P[o + 4] - P[o + 1],
      az = P[o + 5] - P[o + 2],
      bx = P[o + 6] - P[o],
      by = P[o + 7] - P[o + 1],
      bz = P[o + 8] - P[o + 2],
      cx = ay * bz - az * by,
      cy = az * bx - ax * bz,
      cz = ax * by - ay * bx;
    if (cx * cx + cy * cy + cz * cz > 1e-14) keep.push(t);
  }
  if (keep.length === tri) return g;
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const a = g.attributes[name];
    if (!a) continue;
    const k = a.itemSize * 3,
      arr = new Float32Array(keep.length * k);
    keep.forEach((t, i) => arr.set(a.array.subarray(t * k, t * k + k), i * k));
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
  }
  g.dispose();
  return out;
}
export function merge(parts) {
  let n = 0;
  const gs = parts.map(p => {
    const g = p[0].index ? p[0].toNonIndexed() : p[0].clone();
    _m4.compose(
      _v.set(p[2] || 0, p[3] || 0, p[4] || 0),
      _q.setFromEuler(_e.set(p[5] || 0, p[6] || 0, p[7] || 0)),
      _s.set(p[8] || 1, p[9] || p[8] || 1, p[10] || p[8] || 1)
    );
    g.applyMatrix4(_m4);
    const t = dropDegenerate(g);
    n += t.attributes.position.count;
    return [t, new THREE.Color(p[1])];
  });
  const pos = new Float32Array(n * 3),
    nor = new Float32Array(n * 3),
    col = new Float32Array(n * 3),
    uv = new Float32Array(n * 2);
  let o = 0;
  for (const [g, c] of gs) {
    const cnt = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    for (let i = 0; i < cnt; i++) {
      col[(o + i) * 3] = c.r;
      col[(o + i) * 3 + 1] = c.g;
      col[(o + i) * 3 + 2] = c.b;
    }
    o += cnt;
    g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  return g;
}
/* texturas desenhadas no próprio jogo */
export function cTex(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  draw(x, 256);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
export const T = (t, rx, ry) => {
  const c = t.clone();
  c.needsUpdate = true;
  c.repeat.set(rx, ry);
  return c;
};
export const TX = {
  metal: cTex((x, s) => {
    x.fillStyle = '#f3f3f3';
    x.fillRect(0, 0, s, s);
    for (let i = 0; i < 1400; i++) {
      x.fillStyle = `rgba(0,0,0,${Math.random() * 0.04})`;
      x.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }
    x.strokeStyle = '#bdbdbd';
    x.lineWidth = 3;
    x.strokeRect(1.5, 1.5, s - 3, s - 3);
    x.beginPath();
    x.moveTo(s / 2, 0);
    x.lineTo(s / 2, s);
    x.stroke();
    x.fillStyle = '#c4c4c4';
    for (let k = 8; k < s; k += 24)
      for (const o of [7, s - 7, s / 2 - 7, s / 2 + 7]) {
        x.beginPath();
        x.arc(o, k, 2.2, 0, 7);
        x.fill();
      }
  }),
  tread: cTex((x, s) => {
    x.fillStyle = '#4a4a4a';
    x.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      x.fillStyle = '#1e1e1e';
      x.fillRect(0, y, s, 15);
      x.fillStyle = '#6a6a6a';
      x.fillRect(0, y + 15, s, 3);
    }
  }),
  hazard: cTex((x, s) => {
    x.fillStyle = '#ffc93c';
    x.fillRect(0, 0, s, s);
    x.fillStyle = '#1e1e1e';
    for (let i = -s; i < s * 2; i += 64) {
      x.beginPath();
      x.moveTo(i, 0);
      x.lineTo(i + 32, 0);
      x.lineTo(i + 32 - s, s);
      x.lineTo(i - s, s);
      x.fill();
    }
  }),
  plank: cTex((x, s) => {
    x.fillStyle = '#efefef';
    x.fillRect(0, 0, s, s);
    for (let r = 0; r < 8; r++) {
      const y = r * 32;
      x.fillStyle = `rgba(0,0,0,${0.03 + Math.random() * 0.05})`;
      x.fillRect(0, y, s, 32);
      for (let i = 0; i < 9; i++) {
        x.strokeStyle = 'rgba(60,40,20,.10)';
        x.lineWidth = 1;
        x.beginPath();
        const yy = y + 4 + Math.random() * 24;
        x.moveTo(0, yy);
        x.bezierCurveTo(80, yy + 3, 170, yy - 3, s, yy + 1);
        x.stroke();
      }
      x.fillStyle = 'rgba(40,25,10,.35)';
      x.fillRect(0, y, s, 2);
      x.fillRect((r * 97) % s, y, 2, 32);
    }
  }),
  brick: cTex((x, s) => {
    x.fillStyle = '#d8d0c4';
    x.fillRect(0, 0, s, s);
    for (let r = 0; r < 16; r++)
      for (let c = -1; c < 9; c++) {
        const off = (r % 2) * 16,
          v = Math.random() * 30 - 15;
        x.fillStyle = `rgb(${(178 + v) | 0},${(70 + v * 0.5) | 0},${(55 + v * 0.4) | 0})`;
        x.fillRect(c * 32 + off + 1, r * 16 + 1, 30, 13);
      }
  }),
  corr: cTex((x, s) => {
    for (let i = 0; i < s; i += 16) {
      const g = x.createLinearGradient(i, 0, i + 16, 0);
      g.addColorStop(0, '#cfcfcf');
      g.addColorStop(0.5, '#ffffff');
      g.addColorStop(1, '#bdbdbd');
      x.fillStyle = g;
      x.fillRect(i, 0, 16, s);
    }
    x.fillStyle = 'rgba(0,0,0,.08)';
    for (let y = 0; y < s; y += 64) x.fillRect(0, y, s, 2);
  })
};
/* caixa com cantos arredondados */
export function RB(w, h, d, r = 0.1, sg = 2) {
  r = Math.max(0.005, Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002));
  const sh = new THREE.Shape(),
    x = w / 2 - r,
    y = h / 2 - r;
  sh.moveTo(-x, -y);
  sh.lineTo(x, -y);
  sh.lineTo(x, y);
  sh.lineTo(-x, y);
  sh.lineTo(-x, -y);
  const g = new THREE.ExtrudeGeometry(sh, {
    depth: Math.max(0.002, d - 2 * r),
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: sg,
    curveSegments: 1
  });
  g.center();
  const uv = g.attributes.uv,
    k = 2 / Math.max(w, h, d);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, uv.getY(i) * k);
  return g;
}
export const PH = (c, map, o = {}) =>
  new THREE.MeshPhongMaterial(
    Object.assign({ color: c, map: map || null, shininess: 55, specular: 0x3a3a3a }, o)
  );
export const VM = {
  red: PH(0xe5483d, TX.metal),
  red2: PH(0xb8352c, TX.metal),
  yel: PH(0xffc12e, TX.metal),
  orange: PH(0xf08a24, TX.metal),
  steel: PH(0x8d97a8, TX.metal, { shininess: 80 }),
  steelB: PH(0x5d7290, TX.metal),
  blue: PH(0x2f5fb3, TX.metal),
  white: PH(0xeef2f7, TX.metal),
  gray: PH(0x9aa3b0, TX.metal),
  dark: PH(0x2a2d33, null, { shininess: 30 }),
  black: PH(0x151618, null, { shininess: 20 }),
  chrome: PH(0xd9dee6, null, { shininess: 140, specular: 0xffffff }),
  tire: PH(0x2a2a2a, T(TX.tread, 4, 1), { shininess: 10 }),
  tread: PH(0x5a5a5a, T(TX.tread, 1, 6), { shininess: 12 }),
  hazard: PH(0xffffff, T(TX.hazard, 4, 1), { shininess: 30 }),
  glass: new THREE.MeshPhongMaterial({
    color: 0x2a4a6a,
    shininess: 140,
    specular: 0xbbddff,
    transparent: true,
    opacity: 0.5
  }),
  wood: PH(0xb07a4a, TX.plank, { shininess: 10 }),
  envelope: PH(0xf4f6fa, T(TX.metal, 3, 6), { shininess: 40 })
};
VM.steelDS = VM.steel.clone();
VM.steelDS.side = THREE.DoubleSide;
export const tailMat = glow(0x8a1a1a, 0xff3b3b);
export const beaconMat = glow(0xd8701c, 0xffa040);
export const vcMat = new THREE.MeshLambertMaterial({ vertexColors: true });
