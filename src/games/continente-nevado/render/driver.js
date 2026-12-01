/**
 * Motorista sentado no veículo do jogador: casaco, cachecol que balança, gorro com pompom, luvas.
 * As mãos seguem o volante ou o guidão (braços com cinemática inversa de dois ossos), o tronco
 * inclina nas curvas, a cabeça olha em volta e pisca. Origem = assento, frente em -z.
 */
import { mesh, SP, CY, RB, VM } from './materials.js';

const coatM = VM.red,
  pantsM = new THREE.MeshPhongMaterial({ color: 0x2a3f75, shininess: 10 }),
  bootM = new THREE.MeshPhongMaterial({ color: 0x3a2a1e, shininess: 20 }),
  skinM = new THREE.MeshLambertMaterial({ color: 0xf2c9a0 }),
  cheekM = new THREE.MeshLambertMaterial({ color: 0xf29a8a }),
  eyeM = new THREE.MeshBasicMaterial({ color: 0x111111 }),
  hatM = new THREE.MeshPhongMaterial({ color: 0x2f5fb3, shininess: 8 }),
  woolM = new THREE.MeshLambertMaterial({ color: 0xf4f6fa }),
  scarfM = new THREE.MeshPhongMaterial({ color: 0xffc93c, shininess: 8 }),
  mittM = new THREE.MeshPhongMaterial({ color: 0x2f5fb3, shininess: 15 });

const P2 = Math.PI / 2;
const put = (parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const o = mesh(geo, m, x, y, z);
  o.rotation.set(rx, ry, rz);
  parent.add(o);
  return o;
};
const grp = (parent, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};
/** Segmento (cilindro de altura 1) que liga dois pontos; atualizado a cada quadro. */
const UNIT = CY(1, 1, 1, 10);
function segment(parent, r, m) {
  const o = mesh(UNIT, m);
  o.scale.set(r, 1, r);
  parent.add(o);
  return o;
}
const Y = new THREE.Vector3(0, 1, 0),
  _d = new THREE.Vector3(),
  _p = new THREE.Vector3();
function stretch(o, a, b) {
  _d.subVectors(b, a);
  const len = _d.length();
  o.position.copy(a).addScaledVector(_d, 0.5);
  o.scale.y = len;
  o.quaternion.setFromUnitVectors(Y, _d.multiplyScalar(1 / (len || 1)));
}

/**
 * Cria o motorista. opts:
 *   wheel: true  cria um volante à frente (gira com a direção)
 *   targets: [esq, dir]  Object3D onde as mãos seguram (ex.: pontas do guidão)
 *   straddle: true  pernas abertas (moto, quadriciclo)
 *   lean: inclinação do tronco para a frente (rad)
 */
export function makeDriver(parent, x, y, z, s = 1, opts = {}) {
  const root = grp(parent, x, y, z);
  root.scale.setScalar(s);
  const sp = opts.straddle ? 0.19 : 0.11;
  // quadril, coxas, canelas e botas
  put(root, RB(0.38, 0.2, 0.32, 0.08), pantsM, 0, 0.1, 0.02);
  for (const sd of [-1, 1]) {
    const leg = grp(root, sd * sp, 0.1, 0);
    leg.rotation.y = opts.straddle ? -sd * 0.12 : 0;
    put(leg, RB(0.16, 0.16, 0.48, 0.07), pantsM, 0, 0, -0.22);
    const knee = grp(leg, 0, 0, -0.44);
    knee.rotation.x = opts.straddle ? 0.35 : 0.15;
    put(knee, RB(0.15, 0.44, 0.16, 0.07), pantsM, 0, -0.2, 0);
    put(knee, RB(0.18, 0.13, 0.3, 0.06), bootM, 0, -0.42, -0.06);
    put(knee, RB(0.19, 0.04, 0.31, 0.015), VM.dark, 0, -0.48, -0.06);
  }
  // tronco (pivô no quadril): casaco com zíper e bolsos, cachecol com ponta solta
  const torso = grp(root, 0, 0.16, 0.02);
  torso.rotation.x = -(opts.lean || 0.08);
  put(torso, CY(0.19, 0.23, 0.56, 16), coatM, 0, 0.3, 0);
  put(torso, new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, P2), coatM, 0, 0.56, 0).scale.set(1.05, 0.5, 0.9);
  put(torso, RB(0.025, 0.46, 0.02, 0.008), VM.dark, 0, 0.3, -0.2);
  for (const sd of [-1, 1]) put(torso, RB(0.11, 0.09, 0.03, 0.012), VM.red2, sd * 0.11, 0.18, -0.2);
  put(torso, new THREE.TorusGeometry(0.15, 0.06, 8, 18), scarfM, 0, 0.6, 0, P2);
  const tail = grp(torso, 0.08, 0.58, 0.12);
  put(tail, RB(0.1, 0.32, 0.035, 0.015), scarfM, 0, -0.15, 0);
  put(tail, RB(0.104, 0.03, 0.04, 0.01), VM.red, 0, -0.26, 0);
  // cabeça com gorro e pompom
  const head = grp(torso, 0, 0.78, 0);
  put(head, SP(0.17, 18, 14), skinM, 0, 0, 0);
  // olhos de desenho: brancos grandes com pupila (piscam juntos)
  const eyes = grp(head, 0, 0.03, -0.14);
  for (const sd of [-1, 1]) {
    put(eyes, SP(0.05, 12, 10), woolM, sd * 0.062, 0, 0).scale.set(1, 1.15, 0.6);
    put(eyes, SP(0.024, 8, 6), eyeM, sd * 0.058, -0.004, -0.028);
  }
  for (const sd of [-1, 1]) put(head, SP(0.035, 8, 6), cheekM, sd * 0.1, -0.05, -0.12).scale.set(1, 0.6, 0.5);
  put(head, SP(0.03, 8, 6), cheekM, 0, -0.02, -0.17);
  put(head, new THREE.SphereGeometry(0.18, 18, 10, 0, Math.PI * 2, 0, P2 * 0.95), hatM, 0, 0.03, 0).scale.set(1, 1.05, 1);
  put(head, new THREE.TorusGeometry(0.165, 0.035, 8, 22), woolM, 0, 0.06, 0, P2);
  const pom = grp(head, 0, 0.23, 0);
  put(pom, SP(0.055, 10, 8), woolM, 0, 0.03, 0);
  // braços: ombro → cotovelo → mão (cinemática inversa de dois ossos)
  const arms = [-1, 1].map(sd => {
    const sh = new THREE.Vector3(sd * 0.22, 0.5, 0);
    put(torso, SP(0.085, 10, 8), coatM, sh.x, sh.y, sh.z);
    return { sd, sh, up: segment(torso, 0.07, coatM), fo: segment(torso, 0.065, coatM), elbow: put(torso, SP(0.07, 10, 8), coatM), cuff: put(torso, new THREE.TorusGeometry(0.06, 0.025, 6, 14), woolM), hand: put(torso, SP(0.075, 12, 10), mittM) };
  });
  let wheel = null,
    targets = opts.targets;
  if (opts.wheel) {
    // volante com coluna e painel, à frente do motorista
    // o aro fica no plano xy, de frente para o motorista, inclinado como num carro
    const col = grp(root, 0, 0.5, -0.46);
    col.rotation.x = -0.6;
    put(col, CY(0.028, 0.034, 0.4, 8), VM.dark, 0, 0, -0.2, P2);
    wheel = grp(col);
    put(wheel, new THREE.TorusGeometry(0.17, 0.022, 8, 24), VM.black);
    put(wheel, CY(0.05, 0.05, 0.04, 12), VM.chrome, 0, 0, 0, P2);
    for (let k = 0; k < 3; k++) {
      const an = k * 2.09 - P2;
      put(wheel, RB(0.15, 0.025, 0.035, 0.01), VM.dark, Math.cos(an) * 0.08, Math.sin(an) * 0.08, 0, 0, 0, an);
    }
    put(root, RB(0.9, 0.22, 0.25, 0.08), VM.dark, 0, 0.32, -0.74);
    targets = [-1, 1].map(sd => grp(wheel, sd * 0.16, 0.02, 0.02));
  }
  return { root, torso, head, eyes, pom, tail, arms, wheel, targets, st: { steer: 0, look: 0, blink: 0, pomV: 0, pomY: 0, ph: Math.random() * 9 } };
}

const _h = new THREE.Vector3(),
  _e = new THREE.Vector3(),
  _pole = new THREE.Vector3();
/** Anima o motorista. steer = -1..1, speed = m/s, digging = coletando. */
export function animateDriver(d, dt, steer, speed, digging, t) {
  if (!d.root.visible) return;
  const s = d.st;
  s.steer += (steer - s.steer) * Math.min(1, dt * 6);
  const moving = Math.min(1, Math.abs(speed) / 6);
  if (d.wheel) d.wheel.rotation.z = -s.steer * 1.6;
  // tronco: inclina para dentro da curva e quica com o terreno
  d.torso.rotation.z = s.steer * 0.12;
  d.torso.position.y = 0.16 + Math.abs(Math.sin(t * 8.5 + s.ph)) * 0.015 * moving;
  // cabeça: olha a curva, às vezes para os lados e para trás (conferindo a coleta)
  const wander = Math.sin(t * 0.37 + s.ph) * 0.45 + Math.sin(t * 1.13) * 0.12;
  const lookTarget = s.steer * 0.5 + (digging ? Math.sin(t * 0.6) * 0.9 : wander * (1 - moving * 0.6));
  s.look += (lookTarget - s.look) * Math.min(1, dt * 3);
  d.head.rotation.set(digging ? 0.18 : -0.05 + Math.sin(t * 0.7) * 0.05, -s.look, s.steer * -0.08);
  // piscar
  s.blink -= dt;
  if (s.blink < -3 - (s.ph % 2)) s.blink = 0.12;
  d.eyes.scale.y = s.blink > 0 ? 0.15 : 1;
  // pompom: mola que responde ao quique e às curvas
  const acc = (Math.sin(t * 8.5 + s.ph) * 6 * moving - s.pomY * 120 - s.pomV * 9) * dt;
  s.pomV += acc;
  s.pomY += s.pomV * dt;
  d.pom.position.set(-s.steer * 0.03, 0.23 + s.pomY, 0);
  // ponta do cachecol balança ao vento
  d.tail.rotation.x = 0.25 + moving * 0.5 + Math.sin(t * 9 + s.ph) * (0.1 + 0.25 * moving);
  d.tail.rotation.z = Math.sin(t * 5.3) * 0.15;
  // braços: mãos presas aos alvos (volante/guidão)
  if (!d.targets) return;
  d.torso.updateWorldMatrix(true, false);
  for (const a of d.arms) {
    const tg = d.targets[a.sd < 0 ? 0 : 1];
    tg.updateWorldMatrix(true, false);
    tg.getWorldPosition(_h);
    d.torso.worldToLocal(_h);
    const A = 0.3,
      B = 0.3;
    _d.subVectors(_h, a.sh);
    let len = _d.length();
    if (len > A + B - 0.01) {
      _d.multiplyScalar((A + B - 0.01) / len);
      len = A + B - 0.01;
      _h.copy(a.sh).add(_d);
    }
    _d.normalize();
    const ca = (A * A + len * len - B * B) / (2 * A * len),
      sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    // cotovelo para baixo e para fora
    _pole.set(a.sd * 0.6, -1, 0.3);
    _pole.addScaledVector(_d, -_pole.dot(_d)).normalize();
    _e.copy(a.sh).addScaledVector(_d, A * ca).addScaledVector(_pole, A * sa);
    stretch(a.up, a.sh, _e);
    stretch(a.fo, _e, _h);
    a.elbow.position.copy(_e);
    a.hand.position.copy(_h);
    _p.lerpVectors(_e, _h, 0.82);
    a.cuff.position.copy(_p);
    a.cuff.quaternion.copy(a.fo.quaternion);
    a.cuff.rotateX(P2);
  }
}
