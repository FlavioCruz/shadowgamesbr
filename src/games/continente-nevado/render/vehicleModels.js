/**
 * Modelos 3D dos 12 veículos, montados com peças reutilizáveis (rodas, esteiras, cabines, braços
 * hidráulicos…). A frente fica em -z; y para cima. buildVeh(id) devolve o grupo e as peças animadas:
 *   spin   [[peça]]  giram no próprio eixo enquanto o veículo coleta (brocas, hélices, cabeça de corte)
 *   wheels [pivô]    rodas que giram com a velocidade (r = raio)
 *   steer  [pivô]    rodas dianteiras que esterçam
 *   tracks [material] esteiras cuja textura corre com a velocidade
 *   rig    { … }     braço, lâmina, caçamba etc. (animateVehicle sabe mexer em cada um)
 *   beacons [peça]   giroflex que giram
 *   driver  motorista sentado (só no veículo do jogador: buildVeh(id, { driver: true }))
 * Caixas viram caixas de cantos arredondados automaticamente (menos "quadradão").
 */
import { mat, mesh, B, SP, CY, CO, RB, VM, bulbMat, beaconMat, tailMat, winMat } from './materials.js';
import { makeDriver, animateDriver } from './driver.js';

/** Troca BoxGeometry por caixa arredondada (menos as com textura repetida: esteira, faixa zebrada). */
function soften(geo, m) {
  if (geo.type !== 'BoxGeometry' || (m.map && (m.map.repeat.x !== 1 || m.map.repeat.y !== 1)) || m === VM.glass) return geo;
  const { width: w, height: h, depth: d } = geo.parameters,
    r = Math.min(w, h, d) * 0.3;
  if (r < 0.006) return geo;
  geo.dispose();
  return RB(w, h, d, r, 2);
}

const P2 = Math.PI / 2;

/** Cria um "construtor" ligado a um grupo-pai, com atalhos para as peças. */
function kit(g, anim, wantDriver) {
  const add = (parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const o = mesh(soften(geo, m), m, x, y, z);
    o.rotation.set(rx, ry, rz);
    parent.add(o);
    return o;
  };
  const a = (geo, m, x, y, z, rx, ry, rz) => add(g, geo, m, x, y, z, rx, ry, rz);
  const grp = (parent = g, x = 0, y = 0, z = 0) => {
    const o = new THREE.Group();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  /** Roda completa: pneu com bordas arredondadas, aro, cubo e porcas. Gira em torno do eixo x. */
  const wheel = (parent, x, y, z, r, w, { rim = VM.steel, front = false, nuts = 6 } = {}) => {
    const holder = grp(parent, x, y, z); // esterça (y)
    const piv = grp(holder); // rola (x)
    const side = x < 0 ? -1 : 1;
    add(piv, CY(r * 0.93, r * 0.93, w * 0.84, 28), VM.tire, 0, 0, 0, 0, 0, P2);
    for (const s of [-1, 1]) add(piv, new THREE.TorusGeometry(r * 0.8, r * 0.13 + w * 0.06, 10, 28), VM.tire, s * w * 0.4, 0, 0, 0, P2, 0);
    add(piv, CY(r * 0.58, r * 0.58, w * 0.9, 20), rim, 0, 0, 0, 0, 0, P2);
    add(piv, CY(r * 0.5, r * 0.5, w * 0.92, 20), VM.dark, 0, 0, 0, 0, 0, P2);
    add(piv, CY(r * 0.2, r * 0.24, w * 0.98, 14), VM.chrome, 0, 0, 0, 0, 0, P2);
    for (let k = 0; k < nuts; k++) {
      const an = (k / nuts) * Math.PI * 2;
      add(piv, CY(r * 0.045, r * 0.045, w * 1.02, 6), VM.chrome, 0, Math.cos(an) * r * 0.34, Math.sin(an) * r * 0.34, 0, 0, P2);
    }
    for (let k = 0; k < 4; k++) {
      const an = (k / 4) * Math.PI * 2 + 0.4;
      add(piv, B(w * 0.95, r * 0.07, r * 0.5), rim, side * 0.001, Math.cos(an) * r * 0.36, Math.sin(an) * r * 0.36, an - P2, 0, 0);
    }
    anim.wheels.push({ o: piv, r });
    if (front) anim.steer.push(holder);
    return holder;
  };
  /** Esteira: correia com textura que corre, roda dentada atrás, roda-guia na frente e roletes. */
  const track = (parent, L, h, w, x, y, z = 0, n = 5) => {
    const tg = grp(parent, x, y, z),
      m = VM.tread.clone();
    m.map = VM.tread.map.clone();
    m.map.needsUpdate = true;
    anim.tracks.push({ m, k: 1 / (2 * L) });
    const rr = h / 2,
      t = h * 0.12;
    add(tg, B(w, t, L - h), m, 0, rr - t / 2, 0);
    add(tg, B(w, t, L - h), m, 0, -rr + t / 2, 0);
    for (const s of [-1, 1])
      add(tg, new THREE.CylinderGeometry(rr, rr, w, 18, 1, true, s < 0 ? Math.PI : 0, Math.PI), m, 0, 0, s * (L / 2 - rr), 0, 0, P2);
    // garras da esteira (só na parte de cima, por desempenho)
    for (let k = 0; k < Math.round((L - h) / (h * 0.32)); k++) add(tg, B(w * 1.02, t * 0.5, h * 0.08), VM.dark, 0, rr + t * 0.1, -L / 2 + rr + (k + 0.5) * h * 0.32);
    // chassi da esteira
    add(tg, RB(w * 0.5, h * 0.55, L - h * 0.9, h * 0.08), VM.dark, 0, 0, 0);
    // roda dentada (atrás) e roda-guia (frente)
    for (const [zz, teeth] of [[L / 2 - rr, true], [-L / 2 + rr, false]]) {
      const p = grp(tg, 0, 0, zz);
      add(p, CY(rr * 0.82, rr * 0.82, w * 1.05, 20), VM.steel, 0, 0, 0, 0, 0, P2);
      add(p, CY(rr * 0.35, rr * 0.35, w * 1.12, 12), VM.chrome, 0, 0, 0, 0, 0, P2);
      if (teeth)
        for (let k = 0; k < 10; k++) {
          const an = (k / 10) * Math.PI * 2;
          add(p, B(w * 0.5, rr * 0.22, rr * 0.22), VM.steel, 0, Math.cos(an) * rr * 0.88, Math.sin(an) * rr * 0.88, an, 0, 0);
        }
      anim.wheels.push({ o: p, r: rr });
    }
    // roletes de baixo
    for (let k = 0; k < n; k++) {
      const p = grp(tg, 0, -rr + h * 0.3, -L / 2 + h * 0.9 + (k * (L - h * 1.8)) / Math.max(1, n - 1));
      add(p, CY(h * 0.22, h * 0.22, w * 0.9, 14), VM.steel, 0, 0, 0, 0, 0, P2);
      add(p, CY(h * 0.1, h * 0.1, w * 0.96, 8), VM.chrome, 0, 0, 0, 0, 0, P2);
      anim.wheels.push({ o: p, r: h * 0.22 });
    }
    return tg;
  };
  /** Cabine: colunas, teto arredondado, vidros, retrovisores e luzes de teto. */
  const cab = (parent, w, h, d, x, y, z, m, { mirrors = true, roofLights = true, scale = 1 } = {}) => {
    const c = grp(parent, x, y, z);
    c.scale.setScalar(scale);
    w /= scale;
    h /= scale;
    d /= scale;
    const p = Math.min(0.14, w * 0.06);
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(c, RB(p, h, p, p * 0.4), VM.dark, i * (w / 2 - p / 2), 0, j * (d / 2 - p / 2));
    add(c, RB(w + 0.16, Math.max(0.16, h * 0.1), d + 0.16, Math.min(0.12, h * 0.05)), m, 0, h / 2 + 0.05, 0);
    add(c, RB(w * 0.96, h * 0.25, d * 0.96, 0.04), m, 0, -h / 2 + h * 0.12, 0);
    add(c, B(w - 0.04, h * 0.72, d - 0.04), VM.glass, 0, h * 0.1, 0);
    add(c, B(w * 0.4, 0.03, 0.03), VM.chrome, 0, h * 0.1, -d / 2 - 0.01); // limpador
    if (mirrors)
      for (const s of [-1, 1]) {
        add(c, CY(0.02, 0.02, 0.4, 6), VM.dark, s * (w / 2 + 0.18), h * 0.2, -d / 2 + 0.1, 0, 0, P2);
        add(c, RB(0.1, 0.26, 0.18, 0.03), VM.black, s * (w / 2 + 0.38), h * 0.2, -d / 2 + 0.1);
      }
    if (roofLights) for (const s of [-1, 1]) light(c, s * w * 0.3, h / 2 + 0.12, -d / 2 + 0.05, 0.07);
    // quebra-sol curvo sobre o para-brisa, antena e degrau
    add(c, new THREE.CylinderGeometry(0.35, 0.35, w * 0.9, 16, 1, true, -0.6, 1.2), VM.steelDS, 0, h / 2 - 0.25, -d / 2 - 0.05, 0, 0, P2);
    add(c, CY(0.012, 0.02, 0.9, 6), VM.black, w / 2 - 0.15, h / 2 + 0.55, d / 2 - 0.15, 0.15);
    add(c, SP(0.03, 6, 4), VM.black, w / 2 - 0.15, h / 2 + 1, d / 2 - 0.08);
    add(c, RB(0.5, 0.05, 0.3, 0.02), VM.chrome, -w / 2 - 0.12, -h / 2 + 0.05, 0.1);
    // banco e motorista (na primeira cabine do veículo)
    add(c, RB(0.6, 0.12, 0.55, 0.05), VM.black, 0, -h / 2 + h * 0.25 + 0.02, d * 0.12);
    add(c, RB(0.6, 0.7, 0.12, 0.05), VM.black, 0, -h / 2 + h * 0.25 + 0.4, d * 0.12 + 0.3, -0.12);
    if (wantDriver && !anim.driver) anim.driver = makeDriver(c, 0, -h / 2 + h * 0.25 + 0.08, d * 0.1, 1, { wheel: true });
    return c;
  };
  /** Farol cromado redondo voltado para a frente (-z) ou para trás. */
  const light = (parent, x, y, z, r = 0.1, back = false) => {
    add(parent, CY(r * 1.3, r * 1.15, r * 0.9, 14), VM.chrome, x, y, z + (back ? -r * 0.2 : r * 0.2), P2);
    add(parent, CY(r, r, r * 0.3, 14), back ? tailMat : bulbMat, x, y, z + (back ? r * 0.3 : -r * 0.3), P2);
  };
  /** Grade frontal com barras e moldura. */
  const grille = (parent, w, h, x, y, z) => {
    const gr = grp(parent, x, y, z);
    add(gr, RB(w + 0.12, h + 0.12, 0.08, 0.04), VM.chrome);
    add(gr, B(w, h, 0.06), VM.black, 0, 0, -0.02);
    const n = Math.max(3, Math.round(h / 0.12));
    for (let k = 0; k < n; k++) add(gr, B(w * 0.96, h / n / 2.6, 0.05), VM.steel, 0, -h / 2 + (k + 0.5) * (h / n), -0.05);
    return gr;
  };
  /** Escapamento: cano vertical com curva no topo e capa. */
  const exhaust = (parent, x, y, z, h, r = 0.09) => {
    add(parent, CY(r, r * 1.1, h, 12), VM.chrome, x, y + h / 2, z);
    add(parent, new THREE.TorusGeometry(r * 2, r, 8, 12, P2), VM.chrome, x, y + h, z + r * 2, 0, P2, 0);
    add(parent, CY(r * 1.3, r * 1.3, r * 2.2, 12), VM.black, x, y + h + r * 2, z + r * 4.2, P2);
    add(parent, CY(r * 1.4, r * 1.4, h * 0.25, 12), VM.dark, x, y + h * 0.25, z);
    anim.exhaust.push({ parent, x, y: y + h + r * 2, z: z + r * 5 });
  };
  /** Giroflex laranja que gira. */
  const beacon = (parent, x, y, z, s = 1) => {
    add(parent, CY(0.14 * s, 0.17 * s, 0.1 * s, 12), VM.dark, x, y, z);
    add(parent, new THREE.SphereGeometry(0.15 * s, 12, 8, 0, Math.PI * 2, 0, P2), VM.glass, x, y + 0.05 * s, z);
    const b = grp(parent, x, y + 0.1 * s, z);
    add(b, B(0.22 * s, 0.07 * s, 0.07 * s), beaconMat);
    anim.beacons.push(b);
  };
  /** Corrimão com postes, curvado nas pontas. */
  const rail = (parent, x, y, z, len, h = 0.6, axis = 'z') => {
    const r = Math.max(0.025, h * 0.04),
      n = Math.max(2, Math.round(len / 1.2));
    const along = (u, yy) => (axis === 'z' ? [x, yy, z - len / 2 + u * len] : [x - len / 2 + u * len, yy, z]);
    for (let k = 0; k <= n; k++) {
      const [px, , pz] = along(k / n, 0);
      add(parent, CY(r, r, h, 6), VM.yel, px, y + h / 2, pz);
    }
    const [mx, , mz] = along(0.5, 0);
    add(parent, CY(r * 1.2, r * 1.2, len, 8), VM.yel, mx, y + h, mz, axis === 'z' ? P2 : 0, 0, axis === 'z' ? 0 : P2);
    add(parent, CY(r, r, len, 8), VM.yel, mx, y + h * 0.5, mz, axis === 'z' ? P2 : 0, 0, axis === 'z' ? 0 : P2);
  };
  /** Escada vertical. */
  const ladder = (parent, x, y, z, h, ry = 0) => {
    const l = grp(parent, x, y, z);
    l.rotation.y = ry;
    add(l, CY(0.03, 0.03, h, 6), VM.dark, -0.2, h / 2, 0);
    add(l, CY(0.03, 0.03, h, 6), VM.dark, 0.2, h / 2, 0);
    for (let k = 0.3; k < h; k += 0.32) add(l, CY(0.02, 0.02, 0.4, 6), VM.dark, 0, k, 0, 0, 0, P2);
  };
  /** Pistão hidráulico entre dois pontos (só visual). */
  const piston = (parent, x1, y1, z1, x2, y2, z2, r = 0.08) => {
    const v = new THREE.Vector3(x2 - x1, y2 - y1, z2 - z1),
      len = v.length(),
      o = grp(parent, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
    add(o, CY(r, r, len * 0.55, 10), VM.dark, 0, -len * 0.2, 0);
    add(o, CY(r * 0.55, r * 0.55, len * 0.55, 8), VM.chrome, 0, len * 0.2, 0);
    return o;
  };
  /** Caçamba de escavadeira/carregadeira com dentes. Abre para -z; pivô no topo de trás. */
  const bucket = (parent, w, h, d, m, teeth = 5) => {
    const b = grp(parent);
    add(b, RB(w, 0.08 * h + 0.04, d, 0.03), m, 0, -h + 0.04, -d / 2);
    add(b, new THREE.CylinderGeometry(h, h, w, 16, 1, true, 0, P2), m, 0, 0, -d + h, 0, 0, P2);
    add(b, RB(w, h, 0.08, 0.03), m, 0, -h / 2, 0);
    for (const s of [-1, 1]) add(b, B(0.06, h, d), m, s * (w / 2), -h / 2, -d / 2);
    for (let k = 0; k < teeth; k++) add(b, CO(w / teeth / 3.2, h * 0.35, 6), VM.steel, -w / 2 + ((k + 0.5) * w) / teeth, -h + 0.02, -d - h * 0.1, -P2);
    return b;
  };
  /** Cilindro com uma "rosca" de lâminas (broca/fresa) girando no eixo x. */
  const auger = (x, y, z, r, len, m) => {
    const o = grp(g, x, y, z);
    o.rotation.z = P2;
    const sp = grp(o);
    add(sp, CY(r * 0.45, r * 0.45, len, 20), VM.steel);
    const n = Math.max(10, Math.round((len / r) * 3));
    for (let k = 0; k < n; k++) {
      const an = k * 0.7;
      add(sp, B(r * 0.95, (len / n) * 0.5, 0.09 * r + 0.03), m, Math.cos(an) * r * 0.48, -len / 2 + ((k + 0.5) * len) / n, Math.sin(an) * r * 0.48, 0, -an, 0.45);
    }
    for (const s of [-1, 1]) add(sp, CY(r * 0.7, r * 0.7, 0.12 * r, 18), VM.dark, 0, (s * len) / 2, 0);
    anim.spin.push([sp]);
    return sp;
  };
  /** Escotilha redonda com aro cromado (janela lateral), voltada para +x ou -x. */
  const porthole = (parent, x, y, z, r, side) => {
    add(parent, new THREE.TorusGeometry(r, r * 0.18, 8, 20), VM.chrome, x, y, z, 0, P2, 0);
    add(parent, CY(r, r, r * 0.1, 20), winMat, x - side * r * 0.05, y, z, 0, 0, P2);
  };
  /** Para-barro de borracha atrás de uma roda. */
  const mudflap = (parent, x, y, z, w, h) => {
    add(parent, RB(w, h, 0.05, 0.02), VM.black, x, y, z);
    add(parent, RB(w * 0.7, 0.05, 0.06, 0.02), VM.chrome, x, y + h * 0.3, z + 0.01);
  };
  /** Faixa de alerta zebrada. */
  const hz = (parent, w, h, d, x, y, z, rx = 0) => add(parent, B(w, h, d), VM.hazard, x, y, z, rx);
  return { add, a, grp, wheel, track, cab, light, grille, exhaust, beacon, rail, ladder, piston, bucket, auger, hz, porthole, mudflap };
}

export function buildVeh(id, { driver = false } = {}) {
  const g = new THREE.Group(),
    anim = { spin: [], wheels: [], steer: [], tracks: [], beacons: [], exhaust: [], rig: {}, driver: null },
    K = kit(g, anim, driver),
    { add, a, grp, wheel, track, cab, light, grille, exhaust, beacon, rail, ladder, piston, bucket, auger, hz, porthole, mudflap } = K;
  // corpo com suspensão (balança sobre as rodas/esteiras)
  const body = grp(g);
  anim.rig.body = body;

  if (id === 'moto') {
    // esqui, esteira traseira, carenagem curva, banco, guidão e caixa de carga
    track(g, 1.8, 0.5, 0.55, 0, 0.3, 0.6, 3);
    for (const s of [-1, 1]) {
      const ski = grp(g, s * 0.55, 0.06, -1.05);
      add(ski, RB(0.18, 0.05, 1.4, 0.02), VM.steel, 0, 0, 0);
      add(ski, new THREE.TorusGeometry(0.22, 0.025, 6, 12, P2), VM.steel, 0, 0.2, -0.7, 0, P2, 0);
      add(ski, CY(0.035, 0.035, 0.55, 8), VM.dark, 0, 0.3, 0.05, 0, 0, s * 0.35);
      anim.steer.push(ski);
    }
    add(body, RB(1.05, 0.45, 2.3, 0.2), VM.red, 0, 0.72, 0.15);
    add(body, new THREE.SphereGeometry(0.62, 18, 12, 0, Math.PI * 2, 0, P2), VM.red, 0, 0.74, -0.95, -0.2, 0, 0).scale.set(0.85, 0.7, 1.15);
    add(body, B(1.08, 0.08, 2), VM.white, 0, 0.93, 0.2);
    add(body, RB(0.6, 0.22, 1.05, 0.1), VM.black, 0, 1.08, 0.42);
    add(body, new THREE.CylinderGeometry(0.48, 0.48, 0.04, 16, 1, false, 0, Math.PI), VM.glass, 0, 1.25, -0.72, -0.5, 0, 0);
    const bar = grp(body, 0, 1.28, -0.5);
    add(bar, CY(0.025, 0.025, 1, 8), VM.chrome, 0, 0, 0, 0, 0, P2);
    for (const s of [-1, 1]) add(bar, CY(0.045, 0.045, 0.18, 8), VM.black, s * 0.5, 0, 0, 0, 0, P2);
    anim.rig.bar = bar;
    if (driver) anim.driver = makeDriver(body, 0, 1.19, 0.2, 1, { straddle: true, lean: 0.4, targets: [-1, 1].map(s => grp(bar, s * 0.44, 0.02, 0)) });
    // estribos e faixa lateral
    for (const s of [-1, 1]) {
      add(body, RB(0.28, 0.05, 0.7, 0.02), VM.dark, s * 0.62, 0.55, 0.15);
      add(body, RB(0.02, 0.1, 1.6, 0.01), VM.yel, s * 0.53, 0.78, 0.2);
    }
    light(body, 0, 0.92, -1.58, 0.11);
    add(body, B(0.55, 0.06, 0.04), tailMat, 0, 1, 1.3);
    add(body, RB(1.1, 0.55, 0.85, 0.08), VM.wood, 0, 1.4, 1.5);
    add(body, B(1.16, 0.05, 0.9), VM.dark, 0, 1.12, 1.5);
    exhaust(body, 0.4, 0.6, 1.2, 0.3, 0.04);
  } else if (id === 'quad') {
    // quadriciclo: rodas balão, para-lamas curvos, lâmina dianteira com braços
    for (const [x, z, f] of [[-0.85, -1.05, 1], [0.85, -1.05, 1], [-0.85, 1.05, 0], [0.85, 1.05, 0]]) wheel(g, x, 0.48, z, 0.48, 0.45, { rim: VM.yel, front: !!f });
    add(body, RB(1.2, 0.35, 2.4, 0.15), VM.dark, 0, 0.62, 0);
    for (const z of [-1.05, 1.05])
      for (const s of [-1, 1]) add(body, new THREE.CylinderGeometry(0.6, 0.6, 0.55, 16, 1, true, -1.2, 2.4), VM.orange, s * 0.85, 0.5, z, 0, 0, P2);
    add(body, RB(1.15, 0.45, 1.3, 0.2), VM.orange, 0, 0.95, -0.35);
    add(body, RB(0.55, 0.22, 0.9, 0.1), VM.black, 0, 1.2, 0.45);
    const bar = grp(body, 0, 1.38, -0.55);
    add(bar, CY(0.025, 0.025, 1.1, 8), VM.chrome, 0, 0, 0, 0, 0, P2);
    for (const s of [-1, 1]) add(bar, CY(0.05, 0.05, 0.2, 8), VM.black, s * 0.55, 0, 0, 0, 0, P2);
    anim.rig.bar = bar;
    if (driver) anim.driver = makeDriver(body, 0, 1.31, 0.15, 1, { straddle: true, lean: 0.32, targets: [-1, 1].map(s => grp(bar, s * 0.5, 0.02, 0)) });
    // estribos, para-choque tubular e antena com bandeirinha
    for (const s of [-1, 1]) add(body, RB(0.3, 0.05, 0.9, 0.02), VM.dark, s * 0.68, 0.62, 0);
    add(body, new THREE.TorusGeometry(0.5, 0.04, 8, 18, Math.PI), VM.chrome, 0, 0.75, -1.25);
    add(body, CY(0.012, 0.012, 1.4, 6), VM.black, 0.45, 1.95, 1.4);
    add(body, B(0.02, 0.18, 0.28), VM.red, 0.45, 2.55, 1.54);
    for (const s of [-1, 1]) light(body, s * 0.35, 1.05, -1.02, 0.09);
    add(body, B(1.3, 0.08, 0.9), VM.dark, 0, 1.05, 1.15);
    for (const s of [-1, 1]) add(body, CY(0.03, 0.03, 0.9, 6), VM.dark, s * 0.6, 1.2, 1.15, P2);
    add(body, RB(0.9, 0.45, 0.6, 0.08), VM.red, 0, 1.35, 1.15);
    const plow = grp(g, 0, 0.45, -1.75);
    add(plow, new THREE.CylinderGeometry(0.45, 0.45, 2.3, 18, 1, true, -1, 1.6), VM.yel, 0, 0.1, 0.25, 0, 0, P2).material = VM.steelDS;
    add(plow, B(2.32, 0.12, 0.08), VM.hazard, 0, 0.5, 0.05);
    add(plow, B(2.3, 0.06, 0.12), VM.steel, 0, -0.32, 0.15);
    for (const s of [-1, 1]) piston(g, s * 0.4, 0.75, -1.05, s * 0.45, 0.6, -1.65, 0.05);
    anim.rig.plow = plow;
  } else if (id === 'trator') {
    for (const s of [-1, 1]) track(g, 4.8, 1.15, 0.85, s * 1.3, 0.58, 0, 5);
    add(body, RB(2.3, 1.1, 3.9, 0.4), VM.yel, 0, 1.6, 0.1);
    add(body, RB(1.95, 0.95, 1.8, 0.42), VM.yel, 0, 2.48, -1);
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) add(body, B(0.04, 0.08, 1.3), VM.dark, s * 0.99, 2.25 + k * 0.13, -1);
    grille(body, 1.5, 0.75, 0, 2.35, -1.93);
    for (const s of [-1, 1]) light(body, s * 0.72, 2.05, -1.94, 0.11);
    cab(body, 2, 1.6, 1.85, 0, 3, 0.7, VM.yel);
    exhaust(body, 0.7, 2.9, -1.4, 1.3, 0.09);
    beacon(body, 0, 3.92, 0.7);
    add(body, RB(2.3, 1.4, 1.5, 0.35), VM.steel, 0, 2.35, 2.35);
    hz(body, 2.32, 0.16, 1.52, 0, 1.7, 2.35);
    rail(body, 1.25, 3.05, 2.35, 1.4, 0.45);
    rail(body, -1.25, 3.05, 2.35, 1.4, 0.45);
    // lâmina curva com braços e pistões
    const blade = grp(g, 0, 0.9, -3.35);
    add(blade, new THREE.CylinderGeometry(1.15, 1.15, 3.9, 24, 1, true, -0.8, 1.6), VM.steelDS, 0, 0.1, -0.75, 0, 0, P2);
    hz(blade, 3.92, 0.18, 0.12, 0, 0.95, 0.05);
    add(blade, B(3.92, 0.12, 0.28), VM.steel, 0, -0.82, 0.1);
    for (const s of [-1, 1]) add(blade, RB(0.2, 0.2, 1.8, 0.05), VM.dark, s * 1.05, 0.1, 1);
    for (const s of [-1, 1]) piston(g, s * 0.6, 2.2, -1.9, s * 0.7, 1.4, -3.1, 0.08);
    anim.rig.plow = blade;
  } else if (id === 'basculante') {
    // caminhão 6×4: cabine avançada, para-choque, tanque, caçamba basculante e lâmina dianteira
    wheel(g, -1.25, 0.75, -2.6, 0.75, 0.55, { front: true, nuts: 8 });
    wheel(g, 1.25, 0.75, -2.6, 0.75, 0.55, { front: true, nuts: 8 });
    for (const z of [1.5, 3]) for (const s of [-1, 1]) wheel(g, s * 1.2, 0.75, z, 0.75, 0.7, { nuts: 8 });
    for (const s of [-1, 1]) mudflap(g, s * 1.2, 0.75, 3.95, 0.75, 0.75);
    add(body, RB(1.4, 0.45, 8, 0.1), VM.dark, 0, 1.05, 0.2);
    add(body, RB(2.7, 1, 2.1, 0.35), VM.blue, 0, 1.95, -2.75);
    cab(body, 2.6, 1.5, 2, 0, 3.15, -2.75, VM.blue, { mirrors: false });
    for (const s of [-1, 1]) add(body, RB(0.04, 0.08, 1.9, 0.02), VM.white, s * 1.36, 2.2, -2.75);
    for (const s of [-1, 1]) add(body, RB(0.5, 0.06, 0.4, 0.02), VM.chrome, s * 1.4, 1.25, -1.5);
    grille(body, 1.6, 0.6, 0, 1.75, -3.84);
    for (const s of [-1, 1]) light(body, s * 1.05, 1.65, -3.86, 0.13);
    add(body, RB(2.9, 0.35, 0.35, 0.1), VM.chrome, 0, 1.1, -3.95);
    for (const s of [-1, 1]) {
      add(body, CY(0.03, 0.03, 0.5, 6), VM.dark, s * 1.55, 2.9, -3.5, 0, 0, P2);
      add(body, RB(0.12, 0.45, 0.25, 0.04), VM.black, s * 1.85, 2.85, -3.5);
      add(body, new THREE.CylinderGeometry(0.85, 0.85, 0.65, 18, 1, true, -1.3, 2.6), VM.dark, s * 1.25, 0.8, -2.6, 0, 0, P2);
    }
    add(body, CY(0.35, 0.35, 1.2, 16), VM.chrome, -1.15, 1.25, -0.6, P2);
    exhaust(body, 1.1, 2.3, -1.5, 1.9, 0.1);
    beacon(body, 0, 4.05, -2.75);
    const bed = grp(body, 0, 1.4, 3.9); // dobradiça atrás
    {
      const sh = new THREE.Shape();
      sh.moveTo(-1.35, 0);
      sh.lineTo(1.35, 0);
      sh.lineTo(1.5, 1.6);
      sh.lineTo(-1.5, 1.6);
      sh.closePath();
      const ge = new THREE.ExtrudeGeometry(sh, { depth: 5.4, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 });
      add(bed, ge, VM.red, 0, 0.05, -5.6);
      for (let k = 0; k < 5; k++) for (const sd of [-1, 1]) add(bed, B(0.12, 1.5, 0.14), VM.red2, sd * 1.48, 0.85, -5.2 + k * 1.2, 0, 0, -sd * 0.09);
      add(bed, RB(3.1, 0.25, 0.9, 0.08), VM.red2, 0, 1.75, -5.8);
      add(bed, new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, P2), mat.snow, 0, 1.55, -2.9).scale.set(1.3, 0.01, 2.3);
    }
    anim.rig.bed = bed;
    anim.rig.load = bed.children[bed.children.length - 1];
    piston(body, 0, 1.2, 0.8, 0, 1.6, 0.2, 0.12);
    const plow = grp(g, 0, 0.65, -4.4);
    add(plow, new THREE.CylinderGeometry(0.65, 0.65, 3.2, 20, 1, true, -1, 1.6), VM.steelDS, 0, 0.1, 0.4, 0, 0, P2);
    hz(plow, 3.22, 0.14, 0.1, 0, 0.62, 0.08);
    anim.rig.plow = plow;
  } else if (id === 'escavadeira') {
    for (const s of [-1, 1]) track(g, 5, 1.2, 1, s * 1.4, 0.6, 0, 6);
    add(g, RB(2, 0.5, 4, 0.2), VM.dark, 0, 1.15, 0);
    const up = grp(body, 0, 1.45, 0); // superestrutura que gira
    anim.rig.turret = up;
    add(up, CY(1.25, 1.35, 0.35, 24), VM.dark, 0, 0, 0);
    add(up, RB(3, 1.4, 3.3, 0.6), VM.orange, 0.15, 1, 0.55);
    add(up, RB(3, 1.2, 1.1, 0.5), VM.dark, 0.15, 0.9, 2.3);
    for (let k = 0; k < 6; k++) add(up, B(1.2, 0.05, 0.08), VM.black, 0.8, 1.72, 0.8 + k * 0.22);
    cab(up, 1.3, 1.6, 1.5, -0.8, 2.45, -0.35, VM.orange);
    exhaust(up, 1.1, 1.7, 1.5, 0.9, 0.08);
    beacon(up, 0.6, 1.72, 1.3);
    rail(up, 1.58, 1.7, 0.6, 2.4, 0.4);
    // braço: lança (boom) → braço (stick) → caçamba
    const boom = grp(up, 0.6, 1.4, -0.9);
    add(boom, RB(0.55, 0.6, 3.6, 0.15), VM.orange, 0, 0.8, -1.6, 0.5);
    add(boom, RB(0.5, 0.55, 2, 0.15), VM.orange, 0, 1.55, -3.3, -0.25);
    piston(up, 0.6, 0.6, -0.6, 0.6, 1.9, -1.9, 0.11);
    const stick = grp(boom, 0, 1.75, -4.2);
    add(stick, RB(0.42, 0.45, 2.8, 0.12), VM.orange, 0, -1, -0.35, -1.1);
    piston(stick, 0, 0.4, 0.3, 0, -0.9, -0.6, 0.08);
    const bk = grp(stick, 0, -2.15, -0.8);
    bucket(bk, 1.2, 0.7, 0.9, VM.steel, 5);
    anim.rig.boom = boom;
    anim.rig.stick = stick;
    anim.rig.bucket = bk;
  } else if (id === 'carregadeira') {
    // pá carregadeira articulada: rodas enormes, motor atrás, cabine no meio, braços e pá na frente
    const front = grp(g, 0, 0, -2.4); // metade da frente (articula)
    const rear = grp(g, 0, 0, 2.2);
    anim.rig.front = front;
    for (const s of [-1, 1]) {
      wheel(front, s * 2.05, 1.6, -0.2, 1.6, 1.2, { rim: VM.yel, nuts: 10 });
      wheel(rear, s * 2.05, 1.6, 0.6, 1.6, 1.2, { rim: VM.yel, nuts: 10 });
      add(front, new THREE.CylinderGeometry(1.85, 1.85, 1.3, 20, 1, true, -1.5, 2.3), VM.yel, s * 2.05, 1.6, -0.2, 0, 0, P2);
      add(rear, new THREE.CylinderGeometry(1.85, 1.85, 1.3, 20, 1, true, -1.4, 2.5), VM.yel, s * 2.05, 1.6, 0.6, 0, 0, P2);
    }
    add(front, RB(2.4, 1.2, 3.2, 0.3), VM.yel, 0, 2.2, -0.4);
    add(rear, RB(3, 2, 3.6, 0.85), VM.yel, 0, 2.7, 1);
    grille(rear, 2, 1.1, 0, 2.7, 2.83).rotation.y = Math.PI; // grade do radiador, atrás
    for (let k = 0; k < 7; k++) add(rear, B(0.06, 0.05, 2.6), VM.black, -0.9 + k * 0.3, 3.72, 1.1);
    for (const s of [-1, 1]) light(rear, s * 1.1, 3.3, 2.85, 0.12, true);
    exhaust(rear, 0.9, 3.6, 1.6, 1.2, 0.12);
    add(g, CY(0.45, 0.45, 1, 14), VM.dark, 0, 1.6, -0.1);
    cab(rear, 2.3, 2, 2, 0, 4.7, -0.8, VM.yel);
    beacon(rear, 0, 5.95, -0.8, 1.3);
    rail(rear, 1.55, 3.7, 0.5, 2.4, 0.5);
    ladder(rear, -1.6, 0.4, -0.6, 3.2, P2);
    const arms = grp(front, 0, 2.4, 0.6);
    for (const s of [-1, 1]) add(arms, RB(0.3, 0.45, 4.2, 0.12), VM.yel, s * 1.15, 0, -2, -0.35);
    add(arms, CY(0.12, 0.12, 2.5, 10), VM.dark, 0, 0.6, -2.6, 0, 0, P2);
    for (const s of [-1, 1]) piston(front, s * 0.7, 1.3, -0.5, s * 0.8, 2.6, -2.4, 0.13);
    const bk = grp(arms, 0, -1.45, -4);
    bucket(bk, 4.6, 1.5, 1.8, VM.yel, 8);
    anim.rig.arms = arms;
    anim.rig.bucket = bk;
  } else if (id === 'fresadora') {
    add(body, RB(2.6, 0.6, 11, 0.2), VM.dark, 0, 1.1, 0);
    for (const [z, f] of [[-3.5, 1], [0.2, 0], [3.4, 0]]) for (const s of [-1, 1]) wheel(g, s * 1.6, 0.95, z, 0.95, 0.7, { front: !!f, nuts: 8 });
    for (const s of [-1, 1]) mudflap(g, s * 1.6, 0.85, 4.55, 0.8, 0.85);
    add(body, RB(3.1, 1.4, 2.7, 0.45), VM.red, 0, 2.4, -2.8);
    cab(body, 3, 1.7, 2.6, 0, 3.95, -2.8, VM.red);
    for (const s of [-1, 1]) add(body, RB(0.04, 0.12, 2.5, 0.02), VM.white, s * 1.56, 2.6, -2.8);
    grille(body, 2, 0.7, 0, 2.05, -4.16);
    for (const s of [-1, 1]) light(body, s * 1.15, 2, -4.17, 0.14);
    add(body, RB(3.2, 3, 6.6, 1), VM.red, 0, 3.3, 2.05);
    for (let k = 0; k < 6; k++) add(body, RB(3.26, 3.02, 0.14, 0.05), VM.red2, 0, 3.3, -0.9 + k * 1.2);
    add(body, RB(4.9, 2.3, 1.7, 0.4), VM.yel, 0, 1.65, -5.4);
    hz(body, 4.92, 0.25, 1.72, 0, 2.68, -5.4);
    auger(0, 1.3, -6.35, 1.05, 4.5, VM.steel);
    // calha de descarga curva, que gira
    const chute = grp(body, 1.2, 4.8, 0);
    add(chute, CY(0.45, 0.5, 2.5, 16), VM.steel, 0, 0.8, 0);
    add(chute, new THREE.TorusGeometry(1.1, 0.45, 12, 18, Math.PI * 0.6), VM.steel, -1.1, 2.05, 0);
    add(chute, CY(0.52, 0.52, 0.2, 16), VM.dark, 0, 2.1, 0);
    anim.rig.chute = chute;
    ladder(body, -1.62, 0.9, 2.6, 3.6, P2);
    exhaust(body, -1.1, 4.4, -0.9, 1.6, 0.12);
    exhaust(body, 1.1, 4.4, -0.9, 1.6, 0.12);
    beacon(body, -1, 5.05, -2.8);
    beacon(body, 1, 5.05, -2.8);
    rail(body, 0, 4.8, 3.2, 3, 0.5, 'x');
  } else if (id === 'tuneladora') {
    // tuneladora: cabeça de corte giratória na frente, escudo cilíndrico e reboque sobre esteiras
    for (const s of [-1, 1]) track(g, 20, 2.4, 2, s * 3.6, 1.2, 1, 7);
    add(body, RB(7, 1.2, 18, 0.4), VM.dark, 0, 2.8, 1);
    add(body, CY(4.2, 4.2, 9, 32), VM.yel, 0, 7, -4.5, P2);
    for (const z of [-8.5, -6, -3.5, -1]) add(body, new THREE.TorusGeometry(4.25, 0.18, 8, 36), VM.dark, 0, 7, z);
    const head = grp(body, 0, 7, -9.3);
    head.rotation.x = P2;
    const hs = grp(head);
    add(hs, CY(4.4, 4.4, 0.6, 32), VM.steel);
    for (let k = 0; k < 6; k++) {
      const an = (k / 6) * Math.PI * 2;
      add(hs, RB(0.7, 0.45, 4.2, 0.1), VM.dark, Math.cos(an) * 2.1, -0.35, Math.sin(an) * 2.1, 0, -an + P2, 0);
      for (let j = 1; j <= 4; j++) add(hs, CO(0.16, 0.45, 6), VM.chrome, Math.cos(an) * j, -0.75, Math.sin(an) * j, Math.PI);
    }
    add(hs, CO(0.9, 1.4, 16), VM.chrome, 0, -1, 0, Math.PI);
    anim.spin.push([hs]);
    add(body, RB(6.5, 4.5, 9, 1.6), VM.white, 0, 5.6, 6);
    for (let k = 0; k < 5; k++) add(body, B(6.56, 0.8, 1.2), winMat, 0, 6.4, 2.6 + k * 1.8);
    cab(body, 2.6, 1.8, 2.2, 0, 8.9, 6, VM.yel);
    rail(body, 3.3, 7.85, 6, 8.6, 0.7);
    rail(body, -3.3, 7.85, 6, 8.6, 0.7);
    ladder(body, 3.3, 2.2, 9.5, 5.6, P2);
    exhaust(body, -2.2, 7.85, 8.5, 2.2, 0.2);
    beacon(body, 2, 7.9, 9.5, 1.6);
    beacon(body, -2, 7.9, 3, 1.6);
    for (const x of [-3, 3]) light(body, x, 3.6, -8.4, 0.3);
  } else if (id === 'draga') {
    for (const s of [-1, 1]) track(g, 30, 5, 4, s * 8, 2.5, 0, 9);
    add(body, RB(14, 8, 26, 3), VM.steelB, 0, 8.5, 2);
    for (let k = 0; k < 5; k++) for (const sd of [-1, 1]) porthole(body, sd * 7.02, 9.5, -6 + k * 4, 0.7, sd);
    hz(body, 14.1, 0.8, 26.1, 0, 4.8, 2);
    for (let k = 0; k < 6; k++) add(body, RB(14.2, 0.4, 0.5, 0.15), VM.dark, 0, 10.5, -8 + k * 4);
    add(body, RB(6.4, 1.2, 5.4, 0.5), VM.blue, 0, 13.1, -8);
    cab(body, 5.6, 4, 4.6, 0, 15.7, -8, VM.blue, { scale: 2.3 });
    add(body, RB(24, 8, 4, 1.2), VM.gray, 0, 5, -15);
    hz(body, 24.1, 0.8, 4.1, 0, 8.6, -15);
    for (const x of [-6, 6]) auger(x, 4, -18, 3.6, 10, VM.yel);
    for (const x of [-4, 4]) exhaust(body, x, 12.5, 6, 7, 1);
    ladder(body, 7.05, 4.5, -3, 8, P2);
    rail(body, 0, 12.5, 14.9, 13.6, 1, 'x');
    rail(body, 6.9, 12.5, 2, 26, 1);
    rail(body, -6.9, 12.5, 2, 26, 1);
    beacon(body, -2.5, 18.1, -8, 2.5);
    beacon(body, 2.5, 18.1, -8, 2.5);
    for (const x of [-9, -3, 3, 9]) light(body, x, 8, -17.05, 0.5);
    for (const s of [-1, 1]) add(body, CY(1.6, 1.6, 5, 20), VM.white, s * 5, 14, 9);
  } else if (id === 'rodacacambas') {
    // escavadeira de roda de caçambas: esteiras, superestrutura giratória, lança treliçada e roda
    for (const [x, z] of [[-8, -9], [8, -9], [-8, 9], [8, 9]]) track(g, 16, 4, 4.5, x, 2, z, 6);
    add(g, RB(20, 3, 28, 1), VM.dark, 0, 5.5, 0);
    const up = grp(body, 0, 7, 0);
    anim.rig.turret = up;
    add(up, CY(9, 9.5, 1.5, 40), VM.steel, 0, 0, 0);
    add(up, RB(14, 10, 16, 3.2), VM.yel, 0, 6, 4);
    for (let k = 0; k < 5; k++) add(up, B(14.06, 1, 1.6), winMat, 0, 8.5, -1.5 + k * 3);
    cab(up, 4, 3, 4, 0, 12.6, -2, VM.yel, { scale: 1.75 });
    exhaust(up, 5, 11, 9, 4, 0.5);
    beacon(up, -5, 11.1, 10, 3);
    // lança treliçada até a roda (frente)
    const boom = grp(up, 0, 9, -4);
    boom.rotation.x = -0.18;
    const L = 30;
    for (const s of [-1, 1])
      for (const yy of [0, 3]) add(boom, CY(0.35, 0.35, L, 8), VM.yel, s * 2, yy, -L / 2, P2);
    for (let k = 0; k <= 10; k++) {
      const z = -(k * L) / 10;
      add(boom, CY(0.2, 0.2, 4, 6), VM.yel, 0, 0, z, 0, 0, P2);
      add(boom, CY(0.2, 0.2, 3, 6), VM.yel, 2, 1.5, z);
      add(boom, CY(0.2, 0.2, 3, 6), VM.yel, -2, 1.5, z);
      if (k < 10) add(boom, CY(0.15, 0.15, 4.2, 6), VM.yel, 2, 1.5, z - L / 20, 0.78);
    }
    add(boom, B(2, 0.3, L), VM.tread, 0, 1, -L / 2);
    const wheelG = grp(boom, 3.6, 1.5, -L - 1);
    wheelG.rotation.z = P2;
    const ws = grp(wheelG);
    add(ws, new THREE.TorusGeometry(8, 0.5, 8, 40), VM.steel, 0, 0, 0, P2);
    add(ws, CY(1.2, 1.2, 1.4, 16), VM.dark);
    for (let k = 0; k < 8; k++) {
      const sp = grp(ws);
      sp.rotation.y = (k / 8) * Math.PI;
      add(sp, CY(0.22, 0.22, 16, 6), VM.steel, 0, 0, 0, P2);
    }
    for (let k = 0; k < 14; k++) {
      const an = (k / 14) * Math.PI * 2,
        bk = grp(ws, Math.cos(an) * 8.4, 0, Math.sin(an) * 8.4);
      bk.rotation.y = -an;
      bucket(bk, 1.6, 1.4, 1.6, VM.orange, 4).rotation.z = P2;
    }
    anim.spin.push([ws]);
    // contrapeso para trás
    const cw = grp(up, 0, 10, 12);
    add(cw, RB(6, 5, 6, 1), VM.dark, 0, 0, 6);
    for (const s of [-1, 1]) add(cw, CY(0.3, 0.3, 8, 8), VM.yel, s * 1.5, -1, 2, 1.2);
  } else if (id === 'dirigivel') {
    // dirigível, o maior veículo: envelope torneado com nariz e cauda, aletas, gôndola com janelas, motores
    // e mangueira. O balão é desenhado em 60 m e ampliado AIRSHIP_SCALE vezes; a gôndola, GONDOLA_SCALE
    // vezes (o assento em config/catalog.js acompanha).
    const AIRSHIP_SCALE = 2.4,
      GONDOLA_SCALE = 1.4,
      big = grp(g);
    big.scale.setScalar(AIRSHIP_SCALE);
    body.scale.setScalar(GONDOLA_SCALE);
    // raio do envelope ao longo do comprimento (z de -30 na frente a +30 na cauda, mais fina)
    const envR = z => {
      const u = (z + 30) / 60;
      return Math.max(0.05, Math.sin(Math.PI * Math.pow(u, 0.85)) * (u < 0.5 ? 1 : 1 - Math.pow((u - 0.5) * 2, 3) * 0.55) * 12);
    };
    const pts = [];
    for (let k = 0; k <= 32; k++) pts.push(new THREE.Vector2(envR(-30 + (k * 60) / 32), -30 + (k * 60) / 32));
    add(big, new THREE.LatheGeometry(pts, 36), VM.envelope, 0, 24, 0, P2);
    for (const z of [-14, -2, 10]) add(big, new THREE.TorusGeometry(envR(z) + 0.05, 0.22, 6, 48), VM.red, 0, 24, z);
    // quatro aletas na cauda (perfil curvo, finas)
    const fin = new THREE.Shape();
    fin.moveTo(0, 0);
    fin.lineTo(9, 0);
    fin.lineTo(9, 1);
    fin.quadraticCurveTo(5, 6.5, 0, 6.5);
    fin.closePath();
    const finG = new THREE.ExtrudeGeometry(fin, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.15, bevelSegments: 2 });
    for (let k = 0; k < 4; k++) {
      const fg = grp(big, 0, 24, 0);
      fg.rotation.z = (k * Math.PI) / 2;
      add(fg, finG, VM.red, 0.25, envR(22) - 0.6, 18, 0, -P2, 0);
    }
    // dois motores grandes nos flancos do balão, com hélices (giram com os da gôndola)
    for (const s of [-1, 1]) {
      const pod = grp(big, s * (envR(4) + 0.6), 19, 4);
      add(pod, CY(0.18, 0.18, 2.2, 8), VM.dark, -s * 0.9, 0.9, 0, 0, 0, P2);
      add(pod, CY(1.1, 1.3, 4.2, 16), VM.white, 0, 0, 0, P2);
      add(pod, CO(1.1, 1.4, 16), VM.red, 0, 0, -2.8, -P2);
      const hub = grp(pod, 0, 0, 2.3);
      hub.rotation.x = P2; // o eixo de giro (y) fica apontando para trás, como nas hélices da gôndola
      const blades = grp(hub);
      for (let k = 0; k < 3; k++) add(blades, RB(0.4, 0.12, 2.6, 0.05), VM.dark, Math.cos((k / 3) * Math.PI * 2) * 1.3, 0, Math.sin((k / 3) * Math.PI * 2) * 1.3, 0, -(k / 3) * Math.PI * 2, 0);
      add(blades, SP(0.4, 10, 8), VM.chrome);
      anim.spin.push([blades]);
    }
    add(body, RB(5, 3.2, 12, 1.2), VM.red, 0, 1.6, 0);
    for (let k = 0; k < 6; k++) for (const s of [-1, 1]) add(body, RB(0.1, 1, 1.2, 0.05), winMat, s * 2.52, 2.1, -4.2 + k * 1.7);
    add(body, new THREE.SphereGeometry(2.5, 18, 10, 0, Math.PI * 2, 0, P2), VM.glass, 0, 1.8, -6, -P2);
    add(body, RB(3, 0.3, 2.4, 0.1), VM.dark, 0, 0.6, -6.6);
    if (driver) anim.driver = makeDriver(body, 0, 0.8, -6.3, 1.5, { wheel: true, lean: 0.05 });
    for (const s of [-1, 1]) {
      // cabos da gôndola (topo a ~4,5 m) até a barriga do balão (~29 m)
      for (const z of [-4, 4]) add(g, CY(0.22, 0.22, 25, 6), VM.dark, s * 3, 16.7, z, 0, 0, -s * 0.18);
      add(body, CY(1, 1.2, 3.4, 16), VM.white, s * 5, 3, 3, P2);
      add(body, CO(1, 1.2, 16), VM.white, s * 5, 3, 1, -P2);
      add(body, CY(0.15, 0.15, 3, 8), VM.dark, s * 3.6, 3, 3, 0, 0, P2);
      const pr = grp(body, s * 5, 3, 4.8);
      pr.rotation.x = P2;
      const ps = grp(pr);
      for (let k = 0; k < 3; k++) add(ps, RB(0.35, 0.1, 2.2, 0.05), VM.dark, Math.cos((k / 3) * Math.PI * 2) * 1.1, 0, Math.sin((k / 3) * Math.PI * 2) * 1.1, 0, -(k / 3) * Math.PI * 2, 0);
      add(ps, SP(0.35, 10, 8), VM.chrome);
      anim.spin.push([ps]);
    }
    const hose = add(g, CY(0.15, 1, 1, 16), new THREE.MeshLambertMaterial({ color: 0xdde8f5, transparent: true, opacity: 0.5 }), 0, -0.5, 0);
    hose.castShadow = false;
    g.userData.hose = hose;
  } else {
    // fortaleza-mineradora: casco arredondado, torres com janelas, chaminés, brocas e esteiras
    for (const [x, z] of [[-22, -22], [22, -22], [-22, 22], [22, 22]]) track(g, 40, 12, 12, x, 6, z, 7);
    add(body, RB(50, 22, 80, 9), VM.steelB, 0, 22, 5);
    for (let k = 0; k < 8; k++) for (const sd of [-1, 1]) porthole(body, sd * 25.05, 19, -26 + k * 8, 1.6, sd);
    hz(body, 50.4, 3, 80.4, 0, 12.5, 5);
    add(body, RB(50.6, 2.5, 80.6, 1), VM.red, 0, 27, 5);
    for (let k = 0; k < 6; k++) add(body, B(50.8, 1.2, 6), winMat, 0, 30, -26 + k * 12);
    add(body, RB(17, 2.4, 13, 1), VM.blue, 0, 33.6, -31);
    cab(body, 15, 6.4, 11, 0, 38, -31, VM.blue, { scale: 3.6 });
    for (const [x, z, h] of [[-14, 20, 14], [14, 20, 10], [-14, -6, 8]]) {
      add(body, RB(9, h, 9, 2), VM.white, x, 33 + h / 2, z);
      for (let y = 35; y < 33 + h - 1; y += 3) add(body, B(9.1, 1, 6), winMat, x, y, z);
    }
    add(body, RB(64, 18, 8, 3), VM.gray, 0, 10, -42);
    hz(body, 64.2, 2, 8.2, 0, 19, -42);
    for (const x of [-21, 0, 21]) auger(x, 8, -49, 7.5, 20, VM.yel);
    for (const x of [-18, 18]) exhaust(body, x, 33, 30, 16, 3);
    add(body, CY(0.4, 0.4, 20, 6), VM.dark, 10, 43, 30);
    add(body, SP(1, 8, 6), beaconMat, 10, 53.5, 30);
    for (const x of [-20, -10, 0, 10, 20]) light(body, x, 16, -46.1, 1.2);
    for (const x of [-14, 14]) beacon(body, x, 42, -31, 6);
    ladder(body, 25.3, 4, 10, 28, P2);
    rail(body, 25, 33, 5, 78, 1.6);
    rail(body, -25, 33, 5, 78, 1.6);
  }
  return { g, ...anim };
}

/**
 * Anima um veículo a cada quadro. speed = m/s (negativo = ré), digging = coletando,
 * steer = -1..1 (direção pedida), t = tempo em segundos. Tudo suavizado para não dar trancos.
 */
export function animateVehicle(o, dt, speed, digging, steer, t, fill = 0) {
  const s = o.anim || (o.anim = { dig: 0, steer: 0, bob: 0, dump: 0, fill: 0, ph: Math.random() * 6 });
  s.dig += ((digging ? 1 : 0) - s.dig) * Math.min(1, dt * 4);
  s.steer += (steer - s.steer) * Math.min(1, dt * 6);
  const moving = Math.min(1, Math.abs(speed) / 4);
  for (const w of o.wheels) w.o.rotation.x -= (speed * dt) / w.r;
  for (const tr of o.tracks) tr.m.map.offset.y -= speed * dt * tr.k * 6;
  for (const h of o.steer) h.rotation.y = -s.steer * 0.45;
  for (const b of o.beacons) b.rotation.y += dt * 7;
  // suspensão: balanço leve do corpo com a velocidade e o motor ligado
  if (o.rig.body) {
    const vib = Math.sin(t * 23 + s.ph) * 0.012 + Math.sin(t * 7.3) * 0.02 * moving;
    o.rig.body.position.y = vib + s.dig * Math.sin(t * 11) * 0.015;
    o.rig.body.rotation.z = s.steer * 0.03 * moving;
  }
  if (o.rig.bar) o.rig.bar.rotation.y = -s.steer * 0.35;
  if (o.driver) animateDriver(o.driver, dt, steer, speed, digging, t);
  // lâmina: desce para raspar a neve
  if (o.rig.plow) o.rig.plow.position.y = (o.rig.plow.userData.y0 ??= o.rig.plow.position.y) - s.dig * 0.25 + Math.sin(t * 6) * 0.03 * s.dig;
  // escavadeira: ciclo de cavar (desce, puxa, enche, sobe, gira um pouco)
  if (o.rig.boom) {
    const c = (t * 0.55) % 1,
      e = x => 0.5 - 0.5 * Math.cos(Math.PI * x);
    const down = c < 0.35 ? e(c / 0.35) : c < 0.6 ? 1 : 1 - e((c - 0.6) / 0.4);
    const curl = c < 0.35 ? 0 : c < 0.65 ? e((c - 0.35) / 0.3) : 1 - e((c - 0.65) / 0.35);
    o.rig.boom.rotation.x = (0.15 - 0.45 * down) * s.dig + 0.12 * (1 - s.dig);
    o.rig.stick.rotation.x = (-0.2 + 0.7 * down) * s.dig;
    o.rig.bucket.rotation.x = (-0.4 + 1.3 * curl) * s.dig + 0.3 * (1 - s.dig);
    if (o.rig.turret) o.rig.turret.rotation.y = Math.sin(t * 0.55 * Math.PI * 2) * 0.12 * s.dig;
  } else if (o.rig.turret) o.rig.turret.rotation.y = Math.sin(t * 0.08) * 0.25 * s.dig;
  // carregadeira: braços descem e a pá recolhe
  if (o.rig.arms) {
    const c = 0.5 + 0.5 * Math.sin(t * 2.2);
    o.rig.arms.rotation.x = (-0.05 + 0.25 * c) * s.dig - 0.25 * (1 - s.dig);
    o.rig.bucket.rotation.x = (0.6 * (1 - c)) * s.dig + 0.2;
  }
  if (o.rig.front) o.rig.front.rotation.y = -s.steer * 0.35;
  if (o.rig.chute) o.rig.chute.rotation.y = Math.sin(t * 0.6) * 0.5 * s.dig;
  // caminhão: neve na caçamba cresce com a carga; ao descarregar, a caçamba sobe e desce
  s.fill += (fill - s.fill) * Math.min(1, dt * 3);
  if (o.rig.load) o.rig.load.scale.y = 0.01 + s.fill * 0.9;
  if (o.rig.bed) {
    s.dump = Math.max(0, s.dump - dt / 2.4);
    const k = s.dump > 0 ? Math.sin(Math.PI * (1 - s.dump)) : 0;
    o.rig.bed.rotation.x = k * 0.75;
  }
  return s;
}
