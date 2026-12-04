/**
 * O carro: um corpo rígido (posição, velocidade, orientação em quatérnion e giro) com quatro rodas de
 * suspensão por raio — cada roda é uma mola com amortecedor que empurra o carro para cima onde toca o chão
 * — e pneus com aderência limitada (círculo de atrito) que depende do piso: terra, lama, cascalho, grama,
 * água. Tração dianteira, traseira ou nas quatro; freio de mão trava a traseira (derrapagem). No ar, o
 * carro gira livre (dá para corrigir um pouco com o acelerador e a direção).
 *
 * Piso solto (terra, cascalho, lama) é diferente do asfalto: o pneu segura menos, deforma antes de segurar
 * e, escorregando, ainda segura quase tudo — por isso o carro derrapa de lado e dá para controlar a
 * derrapagem no acelerador. Acelerador demais patina a roda (a terra voa e a tração cai). Na lama o pneu
 * afunda (mais resistência) e cava um sulco que fica: os próximos carros caem nele. No cascalho e na terra
 * as pedrinhas e costelas fazem a suspensão trabalhar. Carros batem uns nos outros (collideCars).
 *
 * Unidades SI. Local do carro: x para a direita, y para cima, z para trás (a frente é -z).
 */
import { GRIP } from '../world/track.js';

export const CARS = [
  { id: 'hatch', mass: 1050, power: 135000, maxForce: 9500, grip: 1.05, k: 38000, d: 3600, steer: 0.62, drive: 'fwd', top: 52, color: 0xd8382a, wheelbase: 2.5, track: 1.5 },
  { id: 'seda', mass: 1250, power: 170000, maxForce: 11500, grip: 1.0, k: 42000, d: 4200, steer: 0.55, drive: 'awd', top: 56, color: 0x2f62c8, wheelbase: 2.65, track: 1.55 },
  { id: 'picape', mass: 1750, power: 210000, maxForce: 16000, grip: 0.95, k: 60000, d: 6500, steer: 0.5, drive: 'awd', top: 50, color: 0x3a6a3a, wheelbase: 3.0, track: 1.7, mud: 1.6 },
  { id: 'buggy', mass: 780, power: 120000, maxForce: 8200, grip: 1.08, k: 26000, d: 2600, steer: 0.68, drive: 'rwd', top: 50, color: 0xf0b030, wheelbase: 2.3, track: 1.6, travel: 1.5 }
];
export const carById = id => CARS.find(c => c.id === id) || CARS[0];

const G = 9.81;
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
/** Gira o vetor v pelo quatérnion q. */
export function rot(q, v) {
  const [x, y, z, w] = q;
  const tx = 2 * (y * v[2] - z * v[1]),
    ty = 2 * (z * v[0] - x * v[2]),
    tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
}
const rotInv = (q, v) => rot([-q[0], -q[1], -q[2], q[3]], v);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.hypot(a[0], a[1], a[2]);
const norm = a => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export function createCar(spec, o = {}) {
  const half = spec.wheelbase / 2,
    tr = spec.track / 2;
  const rest = 0.42 * (spec.travel ?? 1),
    radius = 0.36;
  const car = {
    spec,
    id: o.id ?? 0,
    name: o.name || '',
    color: o.color ?? spec.color,
    pos: [o.x ?? 0, (o.y ?? 0) + 1.2, o.z ?? 0],
    vel: [0, 0, 0],
    q: [0, Math.sin((o.yaw ?? 0) / 2), 0, Math.cos((o.yaw ?? 0) / 2)],
    w: [0, 0, 0],
    wheels: [
      { mount: [-tr, -0.15, -half], front: true, side: -1 },
      { mount: [tr, -0.15, -half], front: true, side: 1 },
      { mount: [-tr, -0.15, half], front: false, side: -1 },
      { mount: [tr, -0.15, half], front: false, side: 1 }
    ].map(w => ({ ...w, comp: 0, contact: false, spin: 0, surf: 0, slip: 0, wheelspin: 0, sink: 0, load: 0 })),
    rest,
    radius,
    input: { throttle: 0, brake: 0, steer: 0, handbrake: false },
    steer: 0,
    speed: 0,
    rpm: 0,
    gear: 1,
    grounded: 0,
    airT: 0,
    hint: -1,
    hits: 0,
    inv: { x: 1 / (spec.mass * 0.42), y: 1 / (spec.mass * 0.55), z: 1 / (spec.mass * 0.32) } // inércia aproximada (caixa)
  };
  return car;
}

/** Um passo de física. track: a etapa (altura e piso em qualquer ponto). */
export function stepCar(car, track, dt) {
  const s = car.spec;
  const inp = car.input;
  const vf = dot(car.vel, rot(car.q, [0, 0, -1]));
  if (inp.brake > 0 && vf < 0.5 && vf > -1) car.reversing = true;
  if (!inp.brake || inp.throttle) car.reversing = false;
  const m = s.mass;
  // direção com volante que gira devagar e menos em alta velocidade
  const speed = len(car.vel);
  const maxSteer = s.steer / (1 + speed / 28);
  car.steer += (inp.steer * maxSteer - car.steer) * Math.min(1, dt * 7);
  const F = [0, -G * m, 0],
    T = [0, 0, 0];
  const up = rot(car.q, [0, 1, 0]);
  const fwdBody = rot(car.q, [0, 0, -1]);
  let grounded = 0;
  // onde o carro está em relação à estrada (para o piso e a altura)
  const near = track.nearest(car.pos[0], car.pos[2], car.hint);
  car.hint = near.i;
  car.near = near;
  for (const wh of car.wheels) {
    const r = rot(car.q, wh.mount);
    const p = [car.pos[0] + r[0], car.pos[1] + r[1], car.pos[2] + r[2]];
    const surf = track.surface(p[0], p[2], car.hint);
    const g = GRIP[surf];
    // o pneu afunda no piso mole (mais com mais peso); pedrinhas e costelas fazem a roda trepidar
    // (afunda devagar: o barro cede aos poucos, e não acompanha cada quique da mola)
    wh.sink += (g.sink * Math.min(1.3, wh.load / ((s.mass * G) / 4) || 0) - wh.sink) * Math.min(1, dt * 3);
    // dentro de um sulco o barro já está socado: o pneu só afunda o que passa do fundo do sulco
    const wNear = g.sink ? track.nearest(p[0], p[2], car.hint) : null;
    const rut = wNear && track.rutAt ? track.rutAt(wNear) : 0;
    const sink = Math.max(0, wh.sink - Math.max(0, rut));
    // (o pneu de borracha filtra o que é curto demais: a suspensão só sente as ondas de 1 a 3 m)
    const bumpRaw = g.bump ? g.bump * (Math.sin(p[0] * 2.3 + p[2] * 1.1) + Math.sin(p[2] * 3.1 - p[0] * 0.7) + 0.6 * Math.sin((p[0] + p[2]) * 4.7)) : 0;
    wh.bump = (wh.bump || 0) + (bumpRaw - (wh.bump || 0)) * Math.min(1, dt * 25);
    const h = track.height(p[0], p[2], car.hint) - sink + wh.bump;
    // compressão medida na vertical (o carro quase sempre está "de pé")
    const gap = (p[1] - h) / Math.max(0.3, up[1]);
    const comp = car.rest + car.radius - gap;
    const prev = wh.comp;
    wh.contact = comp > 0;
    wh.comp = Math.max(0, comp);
    if (!wh.contact) {
      wh.spin += wh.wheelspin * dt;
      wh.wheelspin *= 0.98;
      wh.load = 0;
      continue;
    }
    grounded++;
    // normal do chão (pelas diferenças de altura)
    const e = 0.4;
    const nx = track.height(p[0] - e, p[2], car.hint) - track.height(p[0] + e, p[2], car.hint),
      nz = track.height(p[0], p[2] - e, car.hint) - track.height(p[0], p[2] + e, car.hint);
    const n = norm([nx, 2 * e, nz]);
    // mola e amortecedor
    const cv = (wh.comp - prev) / dt;
    let fs = s.k * Math.min(wh.comp, car.rest * 1.6) + s.d * cv;
    if (wh.comp > car.rest * 1.6) fs += (wh.comp - car.rest * 1.6) * s.k * 8; // fim de curso
    fs = Math.max(0, fs);
    const fsv = [up[0] * fs, up[1] * fs, up[2] * fs];
    // pneu: velocidade do ponto de contato no plano do chão
    const vc = [car.vel[0] + car.w[1] * r[2] - car.w[2] * r[1], car.vel[1] + car.w[2] * r[0] - car.w[0] * r[2], car.vel[2] + car.w[0] * r[1] - car.w[1] * r[0]];
    let fw = fwdBody;
    if (wh.front) {
      // gira a frente pelo volante (em volta do "cima" do carro)
      const c = Math.cos(car.steer),
        sn = Math.sin(car.steer); // volante para a direita (+) gira a frente para a direita
      const right = rot(car.q, [1, 0, 0]);
      fw = [fw[0] * c + right[0] * sn, fw[1] * c + right[1] * sn, fw[2] * c + right[2] * sn];
    }
    // projeta no chão
    const fdn = dot(fw, n);
    fw = norm([fw[0] - n[0] * fdn, fw[1] - n[1] * fdn, fw[2] - n[2] * fdn]);
    const lat = norm(cross(n, fw));
    const vLong = dot(vc, fw),
      vLat = dot(vc, lat);
    wh.surf = surf;
    const mu = s.grip * g.grip * (surf === 1 && s.mud ? Math.min(1, g.grip * s.mud) / g.grip : 1);
    const load = fs + m * G * 0.05;
    wh.load = load;
    // tração e freio
    const drives = s.drive === 'awd' || (s.drive === 'fwd' && wh.front) || (s.drive === 'rwd' && !wh.front);
    const nDrive = s.drive === 'awd' ? 4 : 2;
    let fLong = 0;
    if (inp.throttle > 0 && drives) fLong += (Math.min(s.maxForce, s.power / Math.max(4, Math.abs(vLong))) * inp.throttle) / nDrive;
    if (inp.brake > 0) {
      // andando (para a frente ou de ré, depois de um rodopio): freia contra o movimento; quase parado: ré
      if (Math.abs(vLong) > 1 && !(vLong < -1 && car.reversing)) fLong -= Math.sign(vLong) * m * 9 * inp.brake * 0.25;
      else if (drives) fLong -= (s.maxForce * 0.45 * inp.brake) / nDrive;
    }
    if (inp.handbrake && !wh.front) fLong -= Math.sign(vLong) * Math.min(Math.abs(vLong) * m * 0.6, load * mu * 0.8);
    // arrasto do piso (lama, água, grama seguram); afundado, o pneu empurra a lama da frente
    const drive = fLong;
    fLong -= vLong * g.drag * m * 0.12 + Math.sign(vLong) * Math.min(Math.abs(vLong), 1) * m * 0.15;
    fLong -= Math.sign(vLong) * Math.min(Math.abs(vLong) * 2, 1) * load * (sink / car.radius) * 0.35;
    // lateral: rigidez de curva (piso solto deforma antes de segurar), com o freio de mão soltando a traseira
    const latK = (inp.handbrake && !wh.front ? 0.3 : 1) * 9 * (0.55 + 0.45 * g.lat) * load / Math.max(1, Math.abs(vLong) * 0.12 + 1);
    let fLat = -vLat * latK;
    // círculo de atrito: passou do pico, o pneu escorrega e segura só a parte "slide" dele
    const peak = load * mu * (inp.handbrake && !wh.front ? 0.55 : 1);
    const tot = Math.hypot(fLong, fLat);
    const over = tot > peak ? Math.min(1, (tot / peak - 1) * 1.5) : 0;
    const max = peak * (1 - (1 - g.slide) * over);
    wh.slip = tot > max ? 1 - max / tot : 0;
    if (tot > max) {
      fLong *= max / tot;
      fLat *= max / tot;
    }
    // patinando: o motor pediu mais do que o piso dá; a roda gira em falso (a terra voa)
    const spinWant = drives && inp.throttle > 0 && Math.abs(drive) > peak * 0.8 ? ((Math.abs(drive) - peak * 0.8) / Math.max(1, peak)) * 25 : 0;
    wh.wheelspin += (spinWant - wh.wheelspin) * Math.min(1, dt * 6);
    // na lama, o pneu cava o sulco (mais fundo devagar e patinando)
    if (wNear && wh.sink > 0.03 && track.dig) track.dig(wNear, Math.min(0.3, wh.sink * 1.35 * (1 + Math.min(1, wh.wheelspin / 10))), dt);
    const ft = [fw[0] * fLong + lat[0] * fLat, fw[1] * fLong + lat[1] * fLat, fw[2] * fLong + lat[2] * fLat];
    const fTot = [fsv[0] + ft[0], fsv[1] + ft[1], fsv[2] + ft[2]];
    F[0] += fTot[0];
    F[1] += fTot[1];
    F[2] += fTot[2];
    const tq = cross(r, fTot);
    T[0] += tq[0];
    T[1] += tq[1];
    T[2] += tq[2];
    wh.spin += ((vLong / car.radius) * (inp.handbrake && !wh.front ? 0 : 1) + wh.wheelspin) * dt;
  }
  car.grounded = grounded;
  // arrasto do ar
  const kAir = (s.mass * G * 0.62) / (s.top * s.top);
  F[0] -= car.vel[0] * speed * kAir;
  F[1] -= car.vel[1] * speed * kAir * 0.3;
  F[2] -= car.vel[2] * speed * kAir;
  // no ar: um pouco de controle (acelerador levanta o bico, a direção gira)
  if (!grounded) {
    car.airT += dt;
    const right = rot(car.q, [1, 0, 0]);
    const pitch = (inp.throttle - inp.brake) * 900;
    T[0] += right[0] * pitch;
    T[1] += up[1] * inp.steer * -700;
    T[2] += right[2] * pitch;
  } else car.airT = 0;
  // integra
  car.vel[0] += (F[0] / m) * dt;
  car.vel[1] += (F[1] / m) * dt;
  car.vel[2] += (F[2] / m) * dt;
  car.pos[0] += car.vel[0] * dt;
  car.pos[1] += car.vel[1] * dt;
  car.pos[2] += car.vel[2] * dt;
  // giro: torque no espaço do carro, inércia de caixa
  const tl = rotInv(car.q, T);
  const wl = rotInv(car.q, car.w);
  wl[0] += tl[0] * car.inv.x * dt;
  wl[1] += tl[1] * car.inv.y * dt;
  wl[2] += tl[2] * car.inv.z * dt;
  const damp = grounded ? 0.985 : 0.995;
  car.w = rot(car.q, [wl[0] * damp, wl[1] * damp, wl[2] * damp]);
  const dq = qmul([car.w[0] * dt * 0.5, car.w[1] * dt * 0.5, car.w[2] * dt * 0.5, 0], car.q);
  car.q = norm4([car.q[0] + dq[0], car.q[1] + dq[1], car.q[2] + dq[2], car.q[3] + dq[3]]);
  // não afunda no chão (quando bate de lado ou capota)
  const hc = track.height(car.pos[0], car.pos[2], car.hint);
  if (car.pos[1] < hc + 0.35) {
    car.pos[1] = hc + 0.35;
    if (car.vel[1] < 0) car.vel[1] *= -0.2;
    car.vel[0] *= 0.98;
    car.vel[2] *= 0.98;
  }
  // árvores e pedras
  for (const pr of track.nearProps(car.pos[0], car.pos[2])) {
    const dx = car.pos[0] - pr.x,
      dz = car.pos[2] - pr.z;
    const d = Math.hypot(dx, dz),
      min = pr.r + 1.1;
    if (d >= min || d === 0) continue;
    const nx = dx / d,
      nz = dz / d;
    car.pos[0] = pr.x + nx * min;
    car.pos[2] = pr.z + nz * min;
    const vn = car.vel[0] * nx + car.vel[2] * nz;
    if (vn < 0) {
      car.vel[0] -= nx * vn * 1.4;
      car.vel[2] -= nz * vn * 1.4;
      car.vel[0] *= 0.6;
      car.vel[2] *= 0.6;
      car.w[1] += (Math.random() - 0.5) * 1.5;
      car.hits++;
      car.bump = Math.max(car.bump || 0, Math.min(1, -vn / 15));
    }
  }
  // bordas do mapa
  const lim = track.size / 2 - 4;
  for (const i of [0, 2])
    if (Math.abs(car.pos[i]) > lim) {
      car.pos[i] = Math.sign(car.pos[i]) * lim;
      car.vel[i] *= -0.3;
    }
  car.speed = speed;
  car.fwdSpeed = dot(car.vel, fwdBody);
  // marcha e giro do motor (só para o som e o painel)
  const ratios = [0, 3.4, 2.2, 1.6, 1.25, 1.0];
  const v = Math.abs(car.fwdSpeed);
  car.gear = v < 8 ? 1 : v < 15 ? 2 : v < 23 ? 3 : v < 32 ? 4 : 5;
  car.rpm = Math.min(1, 0.18 + (v * ratios[car.gear]) / 70 + inp.throttle * (grounded ? 0 : 0.3));
  car.upsideDown = up[1] < 0.2;
}
function norm4(q) {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}

/** A planta do carro vista de cima: centro, meio-comprimento, meia-largura e os eixos (frente, direita). */
function footprint(c) {
  const f = rot(c.q, [0, 0, -1]);
  const l = Math.hypot(f[0], f[2]) || 1;
  const fx = f[0] / l,
    fz = f[2] / l;
  return { x: c.pos[0], z: c.pos[2], hl: (c.spec.wheelbase + 1.3) / 2, hw: (c.spec.track + 0.25) / 2, f: [fx, fz], r: [-fz, fx] };
}
const inside = (b, x, z) => {
  const dx = x - b.x,
    dz = z - b.z;
  return Math.abs(dx * b.f[0] + dz * b.f[1]) <= b.hl && Math.abs(dx * b.r[0] + dz * b.r[1]) <= b.hw;
};
const corners = b => [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1]
].map(([u, v]) => [b.x + b.f[0] * b.hl * u + b.r[0] * b.hw * v, b.z + b.f[1] * b.hl * u + b.r[1] * b.hw * v]);

/**
 * Batida entre dois carros: as plantas (retângulos girados) se sobrepõem? Separa os dois e troca o
 * impulso no ponto de contato — quem bate de lado gira, quem bate de frente perde velocidade, o mais
 * pesado empurra o mais leve. Carros de outro navegador (remote) não se mexem aqui (massa infinita): quem
 * mexe neles é o navegador deles. Devolve a força da batida (0 a 1; 0 = não encostaram).
 */
export function collideCars(a, b) {
  if (Math.abs(a.pos[1] - b.pos[1]) > 1.6) return 0;
  const ima = a.remote ? 0 : 1 / a.spec.mass,
    imb = b.remote ? 0 : 1 / b.spec.mass;
  if (!ima && !imb) return 0;
  const A = footprint(a),
    B = footprint(b);
  const dx = B.x - A.x,
    dz = B.z - A.z;
  const reach = Math.hypot(A.hl, A.hw) + Math.hypot(B.hl, B.hw);
  if (dx * dx + dz * dz > reach * reach) return 0;
  // eixos separadores: o de menor sobreposição é a normal da batida (de a para b)
  let depth = Infinity,
    nx = 0,
    nz = 0;
  for (const ax of [A.f, A.r, B.f, B.r]) {
    const pa = A.hl * Math.abs(A.f[0] * ax[0] + A.f[1] * ax[1]) + A.hw * Math.abs(A.r[0] * ax[0] + A.r[1] * ax[1]);
    const pb = B.hl * Math.abs(B.f[0] * ax[0] + B.f[1] * ax[1]) + B.hw * Math.abs(B.r[0] * ax[0] + B.r[1] * ax[1]);
    const dist = dx * ax[0] + dz * ax[1];
    const o = pa + pb - Math.abs(dist);
    if (o <= 0) return 0;
    if (o < depth) {
      depth = o;
      const sg = dist < 0 ? -1 : 1;
      nx = ax[0] * sg;
      nz = ax[1] * sg;
    }
  }
  // ponto de contato: os cantos de um que entraram no outro (ou o meio do caminho)
  let px = 0,
    pz = 0,
    k = 0;
  for (const [x, z] of corners(B))
    if (inside(A, x, z)) {
      px += x;
      pz += z;
      k++;
    }
  for (const [x, z] of corners(A))
    if (inside(B, x, z)) {
      px += x;
      pz += z;
      k++;
    }
  if (k) {
    px /= k;
    pz /= k;
  } else {
    px = (A.x + B.x) / 2;
    pz = (A.z + B.z) / 2;
  }
  // separa (cada um anda na proporção da leveza)
  const share = ima + imb;
  const push = Math.max(0, depth - 0.01) * 0.9;
  a.pos[0] -= nx * push * (ima / share);
  a.pos[2] -= nz * push * (ima / share);
  b.pos[0] += nx * push * (imb / share);
  b.pos[2] += nz * push * (imb / share);
  // impulso no ponto (só no plano do chão e no giro em volta do "cima")
  const Ia = ima ? 12 / (a.spec.mass * ((A.hl * 2) ** 2 + (A.hw * 2) ** 2)) : 0,
    Ib = imb ? 12 / (b.spec.mass * ((B.hl * 2) ** 2 + (B.hw * 2) ** 2)) : 0;
  const rax = px - A.x,
    raz = pz - A.z,
    rbx = px - B.x,
    rbz = pz - B.z;
  const va = [a.vel[0] + a.w[1] * raz, a.vel[2] - a.w[1] * rax],
    vb = [b.vel[0] + b.w[1] * rbz, b.vel[2] - b.w[1] * rbx];
  const rvx = vb[0] - va[0],
    rvz = vb[1] - va[1];
  const vn = rvx * nx + rvz * nz;
  if (vn >= 0) return 0.05; // encostados, já se afastando
  const ca = raz * nx - rax * nz,
    cb = rbz * nx - rbx * nz;
  const e = 0.2;
  const j = (-(1 + e) * vn) / (ima + imb + ca * ca * Ia + cb * cb * Ib);
  // atrito entre as latarias (raspando de lado)
  let tx = rvx - vn * nx,
    tz = rvz - vn * nz;
  const tl = Math.hypot(tx, tz);
  let jt = 0;
  if (tl > 1e-4) {
    tx /= tl;
    tz /= tl;
    const ta = raz * tx - rax * tz,
      tb = rbz * tx - rbx * tz;
    jt = Math.max(-0.4 * j, Math.min(0.4 * j, -tl / (ima + imb + ta * ta * Ia + tb * tb * Ib)));
  }
  const Jx = nx * j + tx * jt,
    Jz = nz * j + tz * jt;
  a.vel[0] -= Jx * ima;
  a.vel[2] -= Jz * ima;
  a.w[1] -= (raz * Jx - rax * Jz) * Ia;
  b.vel[0] += Jx * imb;
  b.vel[2] += Jz * imb;
  b.w[1] += (rbz * Jx - rbx * Jz) * Ib;
  const hit = Math.min(1, -vn / 12);
  for (const c of [a, b]) {
    c.hits++;
    c.bump = Math.max(c.bump || 0, hit);
    c.carHit = Math.max(c.carHit || 0, hit);
  }
  return hit;
}

/** Põe o carro de volta na estrada (o ponto mais perto, virado para a frente). */
export function resetCar(car, track, i = null) {
  const near = i ?? track.nearest(car.pos[0], car.pos[2]).i;
  const [x, z] = track.path[near];
  const [dx, dz] = track.dir[near];
  const yaw = Math.atan2(-dx, -dz);
  car.pos = [x, track.height(x, z, near) + 1.2, z];
  car.vel = [0, 0, 0];
  car.w = [0, 0, 0];
  car.q = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
  car.hint = near;
}
export const yawOf = car => {
  const f = rot(car.q, [0, 0, -1]);
  return Math.atan2(-f[0], -f[2]);
};
