import { hash2 } from '../noise.js';
import { merge, CY, SP } from './materials.js';

/**
 * Árvores de ilustração da base 3D comum (Continente Nevado, Lasca a Lasca).
 *
 * Cada camada é uma "saia" de cone com a borda ondulada e as pontas caídas; por cima, um manto de neve
 * que acompanha a saia e termina em pingentes irregulares (o verde aparece entre eles). As camadas se
 * sobrepõem e ficam mais estreitas para cima; no topo, uma bola de neve.
 * Sem neve (snow: false), sobram só as saias verdes e uma ponta.
 */
export const PINE_BARK = 0x6b4428;
const jit = (i, k) => hash2(i * 17 + k * 131, k * 7 - i * 3);
export function skirt(r, h, seg, droop, seed, hs = 2) {
  const g = new THREE.ConeGeometry(r, h, seg, hs),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      rr = Math.hypot(x, z),
      a = Math.atan2(z, x),
      u = (h / 2 - y) / h; // 0 no topo, 1 na borda
    if (rr < 1e-4) {
      if (y < 0) p.setY(i, -h / 2 + h * 0.25); // fundo puxado para dentro
      continue;
    }
    // pontas caídas na borda, ondulação leve no meio, um pouco de irregularidade
    const tip = Math.pow(0.5 + 0.5 * Math.cos(a * seg * 0.5), 2),
      k = 1 + (jit(seed, Math.round(a * 50)) - 0.5) * 0.1 * u;
    p.setXYZ(i, x * k, y - h * droop * tip * u * u, z * k);
  }
  g.computeVertexNormals();
  return g;
}
export function snowCap(r, h, seg, cover, seed, rad = seg * 2) {
  // manto de neve: cobre a parte de cima da saia (cover = fração da altura) e escorre em pingentes
  const hh = h * cover,
    g = new THREE.ConeGeometry(r * cover * 1.06, hh, rad, 1),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      rr = Math.hypot(x, z),
      a = Math.atan2(z, x);
    if (rr < 1e-4) {
      if (y < 0) p.setY(i, -hh / 2 + hh * 0.3);
      continue;
    }
    if (y < -hh / 2 + 1e-3) {
      const d = Math.pow(jit(seed + 5, Math.round(((a + Math.PI) / (Math.PI * 2)) * rad)), 2.2);
      p.setXYZ(i, x * (1.02 + d * 0.06), y - h * (0.04 + d * 0.32), z * (1.02 + d * 0.06));
    }
  }
  g.computeVertexNormals();
  g.translate(0, h / 2 - hh / 2 + h * 0.02, 0);
  return g;
}
/**
 * Pinheiro em camadas: tiers = [[altura da base, raio, altura], …], trunk = [raio, altura], green = cores
 * das saias (alternadas). low: modelo simples para longe (mesma silhueta, bem menos triângulos);
 * snow: false tira o manto de neve (floresta de verão); withTrunk: false desenha só a copa (para quem
 * monta um tronco próprio, como as árvores sendo cortadas em Lasca a Lasca).
 */
export function stylePine(tiers, trunk, green, seed, low = false, { snow = true, withTrunk = true } = {}) {
  const parts = withTrunk ? [[CY(trunk[0] * 0.7, trunk[0], trunk[1], low ? 5 : 7), PINE_BARK, 0, trunk[1] / 2, 0]] : [];
  tiers.forEach(([y, r, h], k) => {
    const seg = low ? 7 : 9 + (k % 2) * 2,
      c = green[k % green.length];
    parts.push([skirt(r, h, seg, 0.22, seed + k, low ? 1 : 2), c, 0, y + h / 2, 0, 0, jit(seed, k) * 6, 0]);
    if (snow) parts.push([snowCap(r, h, seg, k === tiers.length - 1 ? 0.42 : 0.48, seed + k * 3, low ? seg : seg * 2), 0xf3f6ff, 0, y + h / 2, 0, 0, jit(seed, k) * 6, 0]);
  });
  const top = tiers[tiers.length - 1];
  if (snow) parts.push([low ? SP(top[1] * 0.2, 5, 3) : SP(top[1] * 0.2, 7, 5), 0xffffff, 0, top[0] + top[2] * 1.0, 0]);
  return merge(parts);
}

/**
 * Árvore de copa em tufos (eucalipto, carvalho…): tronco, galhos e bolas de folhas de tons diferentes.
 * trunk = [raio, altura]; branches = [[ângulo, altura, comprimento, inclinação]]; tufts = [[x, y, z, raio]].
 * low: modelo simples para longe; withTrunk: false desenha só galhos e copa.
 */
export function tuftTree({ trunk: [radius, height], bark, branches = [], tufts, greens, low = false, withTrunk = true }) {
  const parts = withTrunk ? [[CY(radius * 0.7, radius, height, low ? 6 : 9), bark, 0, height / 2, 0]] : [];
  for (const [angle, y, length, tilt] of branches)
    parts.push([CY(radius * 0.22, radius * 0.38, length, low ? 4 : 6), bark, Math.cos(angle) * length * 0.35, y, -Math.sin(angle) * length * 0.35, 0, angle, -tilt]);
  tufts.forEach(([x, y, z, r], i) => parts.push([SP(r, low ? 7 : 12, low ? 5 : 9), greens[i % greens.length], x, y, z]));
  return merge(parts);
}
