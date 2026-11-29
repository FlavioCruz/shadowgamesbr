/**
 * Modelos dos 7 veículos, montados com peças simples. A frente fica em -z.
 * Devolve { g: grupo, spin: [[peça que gira]] } — as brocas e hélices giram no eixo próprio.
 */
import { mesh, B, SP, CY, CO, RB, VM, bulbMat, beaconMat, tailMat, winMat } from './materials.js';

export function buildVeh(t) {
  const g = new THREE.Group(),
    spin = [],
    P2 = Math.PI / 2;
  const a = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const o = mesh(geo, m, x, y, z);
    o.rotation.set(rx, ry, rz);
    g.add(o);
    return o;
  };
  const spinner = (x, y, z, axis) => {
    const o = new THREE.Group();
    o.position.set(x, y, z);
    if (axis === 'x') o.rotation.z = P2;
    else if (axis === 'z') o.rotation.x = P2;
    const i = new THREE.Group();
    o.add(i);
    g.add(o);
    spin.push([i]);
    return i;
  };
  const auger = (x, y, z, r, len, m) => {
    const sp = spinner(x, y, z, 'x');
    sp.add(mesh(CY(r * 0.5, r * 0.5, len, 18), VM.steel));
    const n = Math.max(8, Math.round((len / r) * 2.4));
    for (let k = 0; k < n; k++) {
      const b = mesh(B(r * 0.95, (len / n) * 0.55, 0.1 * r + 0.04), m);
      const an = k * 0.85;
      b.position.set(Math.cos(an) * r * 0.5, -len / 2 + ((k + 0.5) * len) / n, Math.sin(an) * r * 0.5);
      b.rotation.set(0, -an, 0.45);
      sp.add(b);
    }
    sp.add(
      mesh(CY(r * 0.62, r * 0.62, 0.15 * r, 16), VM.dark, 0, -len / 2, 0),
      mesh(CY(r * 0.62, r * 0.62, 0.15 * r, 16), VM.dark, 0, len / 2, 0)
    );
    return sp;
  };
  const track = (len, h, w, x, y, n, z = 0) => {
    a(B(w, h, len), VM.tread, x, y, z);
    for (let k = 0; k < n; k++)
      a(
        CY(h * 0.34, h * 0.34, w * 1.06, 16),
        VM.steel,
        x,
        y - h * 0.08,
        z - len / 2 + h * 0.55 + (k * (len - h * 1.1)) / (n - 1),
        0,
        0,
        P2
      );
    a(CY(h * 0.46, h * 0.46, w * 1.04, 14), VM.dark, x, y, z - len / 2 + h * 0.5, 0, 0, P2);
    a(CY(h * 0.46, h * 0.46, w * 1.04, 14), VM.dark, x, y, z + len / 2 - h * 0.5, 0, 0, P2);
    a(B(w * 1.04, h * 0.16, len * 0.96), VM.dark, x, y + h * 0.44, z);
  };
  const lightF = (x, y, z, r = 0.1) => {
    a(CY(r * 1.25, r * 1.25, 0.1, 12), VM.chrome, x, y, z + 0.03, P2);
    a(CY(r, r, 0.12, 12), bulbMat, x, y, z, P2);
  };
  const beac = (x, y, z, s = 1) => {
    a(CY(0.13 * s, 0.16 * s, 0.1 * s, 10), VM.dark, x, y, z);
    a(SP(0.15 * s, 10, 8), beaconMat, x, y + 0.13 * s, z);
  };
  const pipe = (x, y, z, h, r = 0.09) => {
    a(CY(r, r, h, 12), VM.chrome, x, y + h / 2, z);
    a(CY(r * 1.25, r * 1.25, 0.08 * Math.max(1, r * 8), 12), VM.black, x, y + h, z);
  };
  const cab = (w, h, d, x, y, z, m) => {
    const tt = Math.min(0.12, w * 0.05);
    for (const [i, j] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1]
    ])
      a(B(tt, h, tt), VM.dark, x + i * (w / 2 - tt / 2), y, z + j * (d / 2 - tt / 2));
    a(RB(w + 0.12, Math.max(0.14, h * 0.09), d + 0.12, 0.05), m, x, y + h / 2 + 0.06, z);
    a(B(w - 0.03, h, d - 0.03), VM.glass, x, y, z);
  };
  const ladder = (x, y, z, h, ry = 0) => {
    const l = new THREE.Group();
    l.position.set(x, y, z);
    l.rotation.y = ry;
    l.add(mesh(B(0.05, h, 0.05), VM.dark, -0.2, h / 2, 0), mesh(B(0.05, h, 0.05), VM.dark, 0.2, h / 2, 0));
    for (let k = 0.3; k < h; k += 0.35) l.add(mesh(B(0.4, 0.04, 0.04), VM.dark, 0, k, 0));
    g.add(l);
  };
  const hz = (w, h, d, x, y, z, rx = 0) => a(B(w, h, d), VM.hazard, x, y, z, rx);
  if (t === 0) {
    a(RB(1.05, 0.5, 2.2, 0.18), VM.red, 0, 0.72, 0.15);
    a(RB(0.95, 0.42, 1, 0.16), VM.red, 0, 0.85, -1, -0.25);
    a(B(1.07, 0.06, 1.6), VM.white, 0, 0.98, 0.3);
    a(RB(0.55, 0.22, 1, 0.08), VM.black, 0, 1.08, 0.4);
    a(CY(0.03, 0.03, 0.45, 6), VM.dark, 0, 1.08, -0.55, -0.3);
    a(CY(0.025, 0.025, 1, 6), VM.chrome, 0, 1.3, -0.52, 0, 0, P2);
    for (const sd of [-1, 1]) {
      a(CY(0.045, 0.045, 0.16, 8), VM.black, sd * 0.5, 1.3, -0.52, 0, 0, P2);
      a(B(0.2, 0.05, 1.5), VM.steel, sd * 0.55, 0.06, -1.15);
      a(B(0.2, 0.05, 0.42), VM.steel, sd * 0.55, 0.18, -1.97, 0.55);
      a(CY(0.03, 0.03, 0.62, 6), VM.dark, sd * 0.42, 0.38, -1.2, 0, 0, sd * 0.45);
    }
    a(B(0.86, 0.4, 0.03), VM.glass, 0, 1.3, -0.8, -0.55);
    a(B(0.75, 0.3, 1.75), VM.tread, 0, 0.24, 0.62);
    a(RB(1.15, 0.6, 0.95, 0.08), VM.wood, 0, 1.5, 1.55);
    a(B(1.2, 0.06, 1), VM.dark, 0, 1.17, 1.55);
    lightF(0, 0.98, -1.53, 0.1);
    a(B(0.5, 0.07, 0.04), tailMat, 0, 1, 1.26);
  } else if (t === 1) {
    track(4.6, 1.1, 0.8, -1.3, 0.55, 5);
    track(4.6, 1.1, 0.8, 1.3, 0.55, 5);
    a(RB(2.4, 1.1, 3.9, 0.15), VM.yel, 0, 1.6, 0.1);
    a(RB(2, 0.95, 1.8, 0.15), VM.yel, 0, 2.5, -1);
    a(B(1.6, 0.7, 0.05), VM.dark, 0, 2.4, -1.92);
    for (let k = 0; k < 5; k++) a(B(1.5, 0.04, 0.06), VM.chrome, 0, 2.15 + k * 0.13, -1.94);
    cab(2.1, 1.6, 1.9, 0, 3, 0.65, VM.yel);
    a(
      new THREE.CylinderGeometry(1.1, 1.1, 3.9, 18, 1, true, -0.75, 1.5),
      VM.steelDS,
      0,
      0.95,
      -4.12,
      0,
      0,
      P2
    );
    hz(3.9, 0.18, 0.12, 0, 1.75, -3.3);
    a(B(3.9, 0.12, 0.25), VM.steel, 0, 0.2, -3.15);
    for (const sd of [-1, 1]) {
      a(B(0.18, 0.18, 1.7), VM.dark, sd, 1.05, -2.35);
      a(CY(0.08, 0.08, 1.3, 8), VM.chrome, sd * 0.55, 1.75, -2.3, 1);
      lightF(sd * 0.7, 3.55, -0.32, 0.09);
    }
    pipe(0.85, 2.95, -1.3, 1.4);
    beac(0, 3.95, 0.65);
    a(RB(2.4, 1.4, 1.5, 0.12), VM.steel, 0, 2.35, 2.35);
    hz(2.42, 0.18, 1.52, 0, 1.72, 2.35);
  } else if (t === 2) {
    track(5, 1.2, 1, -1.4, 0.6, 6);
    track(5, 1.2, 1, 1.4, 0.6, 6);
    a(CY(1.2, 1.3, 0.5, 18), VM.dark, 0, 1.45, 0);
    a(RB(3, 1.5, 3.2, 0.2), VM.orange, 0, 2.45, 0.5);
    a(RB(3, 1.1, 0.9, 0.3), VM.dark, 0, 2.35, 2.25);
    cab(1.3, 1.6, 1.5, -0.8, 3.95, -0.35, VM.orange);
    a(RB(0.55, 0.6, 3.8, 0.12), VM.orange, 0.55, 3.95, -2.2, 0.55);
    a(RB(0.45, 0.5, 2.8, 0.1), VM.orange, 0.55, 3.4, -4.05, -0.75);
    a(CY(0.1, 0.1, 2.2, 8), VM.chrome, 0.55, 3.4, -1.6, 0.95);
    a(RB(2.6, 1.2, 1.1, 0.15), VM.steel, 0.55, 1.55, -4.95, 0.3);
    for (let k = 0; k < 5; k++) a(CO(0.09, 0.32, 6), VM.steel, -0.45 + k * 0.5, 0.95, -5.45, -2.2);
    pipe(1, 3.2, 1.6, 1.2);
    beac(0.4, 3.25, 1.4);
    lightF(-0.8, 4.6, -1.12, 0.08);
    hz(3.02, 0.15, 3.22, 0, 1.78, 0.5);
  } else if (t === 3) {
    a(B(2.6, 0.6, 11), VM.dark, 0, 1.1, 0);
    for (const z of [-3.5, 0, 3.5])
      for (const sd of [-1, 1]) {
        a(CY(0.95, 0.95, 0.7, 20), VM.tire, sd * 1.55, 0.95, z, 0, 0, P2);
        a(CY(0.45, 0.45, 0.74, 10), VM.chrome, sd * 1.55, 0.95, z, 0, 0, P2);
      }
    a(RB(3.1, 2.7, 2.6, 0.3), VM.red, 0, 3.05, -2.8);
    a(B(2.7, 1.05, 0.05), VM.glass, 0, 3.65, -4.12, -0.12);
    a(B(0.05, 0.9, 1.6), VM.glass, 1.57, 3.6, -2.9);
    a(B(0.05, 0.9, 1.6), VM.glass, -1.57, 3.6, -2.9);
    a(RB(3.2, 3, 6.6, 0.3), VM.red, 0, 3.3, 2.05);
    for (let k = 0; k < 6; k++) a(B(3.26, 3.02, 0.12), VM.red2, 0, 3.3, -0.9 + k * 1.2);
    a(RB(4.9, 2.3, 1.7, 0.2), VM.yel, 0, 1.65, -5.4);
    hz(4.92, 0.25, 1.72, 0, 2.68, -5.4);
    auger(0, 1.3, -6.35, 1.05, 4.5, VM.steel);
    a(CY(0.45, 0.45, 5, 12), VM.steel, 1.3, 6, 0, 0.6);
    ladder(-1.62, 0.9, 2.6, 3.6, P2);
    pipe(-1.1, 4.4, -1.6, 1.6, 0.12);
    pipe(1.1, 4.4, -1.6, 1.6, 0.12);
    beac(-1, 4.45, -2.8);
    beac(1, 4.45, -2.8);
    lightF(-1, 2.2, -4.12, 0.14);
    lightF(1, 2.2, -4.12, 0.14);
  } else if (t === 4) {
    track(30, 5, 4, -8, 2.5, 9);
    track(30, 5, 4, 8, 2.5, 9);
    a(RB(14, 8, 26, 0.8), VM.steelB, 0, 8.5, 2);
    hz(14.1, 0.8, 26.1, 0, 4.8, 2);
    a(RB(6, 4.6, 5, 0.4), VM.blue, 0, 14.8, -8);
    a(B(5.6, 1.6, 0.1), VM.glass, 0, 15.6, -10.55);
    a(B(0.1, 1.6, 4), VM.glass, 3.03, 15.6, -8);
    a(B(0.1, 1.6, 4), VM.glass, -3.03, 15.6, -8);
    a(RB(24, 8, 4, 0.5), VM.gray, 0, 5, -15);
    hz(24.1, 0.8, 4.1, 0, 8.6, -15);
    for (const x of [-6, 6]) auger(x, 4, -18, 3.6, 10, VM.yel);
    for (const x of [-4, 4]) pipe(x, 12.5, 6, 7, 1.1);
    ladder(7.05, 4.5, -3, 8, P2);
    for (let k = 0; k < 8; k++) a(B(0.12, 1, 0.12), VM.dark, -6.8 + k * 1.95, 13.1, 14.9);
    a(B(14, 0.12, 0.12), VM.dark, 0, 13.6, 14.9);
    beac(-2.5, 17.15, -8, 2.5);
    beac(2.5, 17.15, -8, 2.5);
    for (const x of [-9, -3, 3, 9]) lightF(x, 8, -17.05, 0.5);
  } else if (t === 5) {
    const e = a(SP(1, 32, 20), VM.envelope, 0, 24, 0);
    e.scale.set(12, 11, 30);
    const bl = a(new THREE.TorusGeometry(11.6, 0.25, 6, 48), VM.red, 0, 24, 0);
    bl.scale.x = 1.035;
    for (const [x, y, rz] of [
      [0, 35, 0],
      [0, 13, 0],
      [11, 24, P2],
      [-11, 24, P2]
    ])
      a(B(0.6, 8, 9), VM.red, x, y, 27, 0, 0, rz);
    a(RB(5, 3.2, 12, 0.5), VM.red, 0, 1.6, 0);
    a(B(5.06, 0.8, 10), winMat, 0, 2.2, 0);
    for (const sd of [-1, 1]) {
      a(B(0.3, 9, 0.3), VM.dark, sd * 2, 6, 2);
      a(B(0.3, 9, 0.3), VM.dark, sd * 2, 6, -2);
      a(CY(0.9, 0.9, 3, 14), VM.white, sd * 4.5, 3, 3, P2);
      a(B(2.6, 0.25, 0.25), VM.dark, sd * 3.4, 3, 3);
      const pr = spinner(sd * 4.5, 3, 4.65, 'z');
      pr.add(mesh(B(0.25, 0.1, 4), VM.dark), mesh(B(4, 0.1, 0.25), VM.dark), mesh(SP(0.3, 8, 6), VM.chrome));
    }
    const hose = a(
      CY(0.15, 1, 1, 16),
      new THREE.MeshLambertMaterial({ color: 0xdde8f5, transparent: true, opacity: 0.5 }),
      0,
      -0.5,
      0
    );
    hose.castShadow = false;
    g.userData.hose = hose;
  } else {
    for (const [x, z] of [
      [-22, -22],
      [22, -22],
      [-22, 22],
      [22, 22]
    ])
      track(40, 12, 12, x, 6, 7, z);
    a(RB(50, 22, 80, 2), VM.steelB, 0, 22, 5);
    hz(50.4, 3, 80.4, 0, 12.5, 5);
    a(B(50.6, 2.5, 80.6), VM.red, 0, 27, 5);
    for (let k = 0; k < 6; k++) a(B(50.8, 1.2, 6), winMat, 0, 30, -26 + k * 12);
    a(RB(16, 7, 12, 0.8), VM.blue, 0, 35, -31);
    a(B(15, 2.2, 0.2), VM.glass, 0, 36.2, -37.1);
    a(RB(64, 18, 8, 1), VM.gray, 0, 10, -42);
    hz(64.2, 2, 8.2, 0, 19, -42);
    for (const x of [-21, 0, 21]) auger(x, 8, -49, 7.5, 20, VM.yel);
    for (const x of [-18, 18]) pipe(x, 33, 20, 16, 3);
    a(CY(0.4, 0.4, 20, 6), VM.dark, 10, 43, 30);
    a(SP(1, 8, 6), beaconMat, 10, 53.5, 30);
    for (const x of [-20, -10, 0, 10, 20]) lightF(x, 16, -46.1, 1.2);
    for (const x of [-14, 14]) beac(x, 38.6, -31, 6);
    ladder(25.3, 4, 10, 28, P2);
  }
  return { g, spin };
}
