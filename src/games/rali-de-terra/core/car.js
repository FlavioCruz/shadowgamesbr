/**
 * O carro: um corpo rígido (posição, velocidade, orientação em quatérnion e giro) com quatro rodas de
 * suspensão por raio — cada roda é uma mola com amortecedor que empurra o carro para cima onde toca o chão
 * — e pneus com aderência limitada (círculo de atrito) que depende do piso: terra, lama, cascalho, grama,
 * água. Tração dianteira, traseira ou nas quatro; freio de mão trava a traseira (derrapagem). No ar, o
 * carro gira livre (dá para corrigir um pouco com o acelerador e a direção).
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
    ].map(w => ({ ...w, comp: 0, contact: false, spin: 0, surf: 0, slip: 0 })),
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
    const h = track.height(p[0], p[2], car.hint);
    // compressão medida na vertical (o carro quase sempre está "de pé")
    const gap = (p[1] - h) / Math.max(0.3, up[1]);
    const comp = car.rest + car.radius - gap;
    const prev = wh.comp;
    wh.contact = comp > 0;
    wh.comp = Math.max(0, comp);
    if (!wh.contact) {
      wh.spin *= 0.99;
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
    const surf = track.surface(p[0], p[2], car.hint);
    wh.surf = surf;
    const g = GRIP[surf];
    const mu = s.grip * g.grip * (surf === 1 && s.mud ? Math.min(1, g.grip * s.mud) / g.grip : 1);
    const load = fs + m * G * 0.05;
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
    // arrasto do piso (lama, água, grama seguram)
    fLong -= vLong * g.drag * m * 0.12 + Math.sign(vLong) * Math.min(Math.abs(vLong), 1) * m * 0.15;
    // lateral: rigidez de curva, com o freio de mão soltando a traseira
    const latK = (inp.handbrake && !wh.front ? 0.3 : 1) * 9 * load / Math.max(1, Math.abs(vLong) * 0.12 + 1);
    let fLat = -vLat * latK;
    // círculo de atrito
    const max = load * mu * (inp.handbrake && !wh.front ? 0.55 : 1);
    const tot = Math.hypot(fLong, fLat);
    wh.slip = tot > max ? 1 - max / tot : 0;
    if (tot > max) {
      fLong *= max / tot;
      fLat *= max / tot;
    }
    const ft = [fw[0] * fLong + lat[0] * fLat, fw[1] * fLong + lat[1] * fLat, fw[2] * fLong + lat[2] * fLat];
    const fTot = [fsv[0] + ft[0], fsv[1] + ft[1], fsv[2] + ft[2]];
    F[0] += fTot[0];
    F[1] += fTot[1];
    F[2] += fTot[2];
    const tq = cross(r, fTot);
    T[0] += tq[0];
    T[1] += tq[1];
    T[2] += tq[2];
    wh.spin += (vLong / car.radius) * dt * (inp.handbrake && !wh.front ? 0 : 1);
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
