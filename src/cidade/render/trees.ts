/**
 * Árvores feitas no código: tronco e ramos (cones com a casca fotográfica do plátano) e a copa em cartões de
 * folhas com transparência (a textura das folhas é pintada num canvas). As normais das folhas apontam para
 * fora da copa (a copa ilumina-se como um volume) e a luz atravessa as folhas do lado da sombra.
 * Três espécies: o plátano (folha larga, nas avenidas e praças), o pinheiro-manso (copa em guarda-chuva) e a
 * palmeira (tronco anelado e coroa de folhas pendentes, para as cidades tropicais).
 * Cada uma tem uma versão de perto (muitos cartões) e uma de longe (poucos e maiores).
 */
import * as THREE from 'three';
import { shared, COMMON, PHOTO } from './shaders.ts';

/* ------------------------------------------------------------------ a textura das folhas */

/**
 * 2 × 2 células, cor em RGB e recorte no alfa: em cima um cacho de plátano e uma folha de palmeira (a nervura
 * de baixo para cima, com os folíolos pendentes), em baixo dois tufos de agulhas de pinheiro.
 */
export function leafTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S * 2;
  const c = cv.getContext('2d')!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const leafPath = (x: number, y: number, size: number, rot: number) => {
    // folha palmada (cinco lóbulos), como a do plátano
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.beginPath();
    for (let i = 0; i <= 50; i++) {
      const a = (i / 50) * Math.PI * 2;
      const lobes = 0.62 + 0.38 * Math.pow(Math.abs(Math.cos(a * 2.5)), 0.7);
      const r = size * lobes * (a > Math.PI * 1.3 && a < Math.PI * 1.7 ? 0.7 : 1);
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.restore();
  };
  for (let v = 0; v < 2; v++) {
    const ox = v * S;
    if (v === 1) {
      // a folha da palmeira: nervura ao meio (de baixo para cima) e folíolos para os dois lados, a descair
      const n = 46;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const y = S * 0.97 - t * S * 0.94;
        const len = S * 0.46 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)) * (0.85 + rnd() * 0.2);
        const g = Math.round(85 + rnd() * 45);
        for (const side of [-1, 1]) {
          c.strokeStyle = `rgb(${Math.round(45 + rnd() * 25)},${g},${Math.round(30 + rnd() * 15)})`;
          c.lineWidth = S * 0.014;
          c.beginPath();
          c.moveTo(ox + S / 2, y);
          c.quadraticCurveTo(ox + S / 2 + side * len * 0.55, y - S * 0.035, ox + S / 2 + side * len, y + S * (0.03 + rnd() * 0.05));
          c.stroke();
        }
      }
      c.strokeStyle = 'rgb(120,118,70)';
      c.lineWidth = S * 0.018;
      c.beginPath();
      c.moveTo(ox + S / 2, S);
      c.lineTo(ox + S / 2, S * 0.02);
      c.stroke();
    } else
    // plátano: cacho de ~45 folhas, mais escuras no meio
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2,
        r = Math.sqrt(rnd()) * S * 0.38;
      const x = ox + S / 2 + Math.cos(a) * r,
        y = S / 2 + Math.sin(a) * r * 0.9;
      const k = 0.55 + 0.45 * (r / (S * 0.38)) + (rnd() - 0.5) * 0.2;
      const g = Math.round(95 + rnd() * 50);
      c.fillStyle = `rgb(${Math.round((40 + rnd() * 30) * k)},${Math.round(g * k)},${Math.round((25 + rnd() * 20) * k)})`;
      leafPath(x, y, S * (0.07 + rnd() * 0.035), rnd() * 6.28);
      c.fill();
      // nervura
      c.strokeStyle = 'rgba(200,220,150,0.25)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (rnd() - 0.5) * 20, y + (rnd() - 0.5) * 20);
      c.stroke();
    }
    // pinheiro: tufos de agulhas
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2,
        r = Math.sqrt(rnd()) * S * 0.36;
      const x = ox + S / 2 + Math.cos(a) * r,
        y = S + S / 2 + Math.sin(a) * r * 0.85;
      const k = 0.6 + 0.4 * (r / (S * 0.36));
      for (let j = 0; j < 40; j++) {
        const b = rnd() * Math.PI * 2,
          l = S * (0.04 + rnd() * 0.05);
        c.strokeStyle = `rgb(${Math.round((30 + rnd() * 20) * k)},${Math.round((70 + rnd() * 40) * k)},${Math.round((35 + rnd() * 15) * k)})`;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l);
        c.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.premultiplyAlpha = false;
  return tex;
}

/* ------------------------------------------------------------------ a geometria */

class Builder {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  leaf: number[] = [];
  ao: number[] = [];
  idx: number[] = [];
  private v(p: THREE.Vector3, n: THREE.Vector3, u: number, w: number, leaf: number, ao: number): number {
    this.pos.push(p.x, p.y, p.z);
    this.nor.push(n.x, n.y, n.z);
    this.uv.push(u, w);
    this.leaf.push(leaf);
    this.ao.push(ao);
    return this.pos.length / 3 - 1;
  }
  /** Ramo: tronco de cone de a (raio ra) a b (raio rb), com `sides` lados. */
  limb(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, sides: number, v0: number): void {
    const axis = b.clone().sub(a);
    const len = axis.length();
    axis.normalize();
    const t = Math.abs(axis.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const u = t.clone().cross(axis).normalize(),
      w = axis.clone().cross(u).normalize();
    const base = this.pos.length / 3;
    for (let i = 0; i <= sides; i++) {
      const ang = (i / sides) * Math.PI * 2;
      const n = u.clone().multiplyScalar(Math.cos(ang)).addScaledVector(w, Math.sin(ang));
      this.v(a.clone().addScaledVector(n, ra), n, (i / sides) * Math.max(1, ra * 6), v0, 0, 0.7);
      this.v(b.clone().addScaledVector(n, rb), n, (i / sides) * Math.max(1, ra * 6), v0 + len / 1.5, 0, 0.85);
    }
    for (let i = 0; i < sides; i++) {
      const k = base + i * 2;
      this.idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  /** Cartão de folhas: centro c, tamanho s, virado para `facing`, a normal (de iluminação) `ln`. */
  card(c: THREE.Vector3, s: number, facing: THREE.Vector3, ln: THREE.Vector3, cell: [number, number], spin: number, ao: number, tone = 1): void {
    const t = Math.abs(facing.y) < 0.95 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const u = t.clone().cross(facing).normalize(),
      w = facing.clone().cross(u).normalize();
    const cs = Math.cos(spin),
      sn = Math.sin(spin);
    const ax = u.clone().multiplyScalar(cs).addScaledVector(w, sn).multiplyScalar(s / 2);
    const ay = w.clone().multiplyScalar(cs).addScaledVector(u, -sn).multiplyScalar(s / 2);
    const [cu, cv] = cell;
    const k = [
      this.v(c.clone().sub(ax).sub(ay), ln, cu, cv, tone, ao),
      this.v(c.clone().add(ax).sub(ay), ln, cu + 0.5, cv, tone, ao),
      this.v(c.clone().add(ax).add(ay), ln, cu + 0.5, cv + 0.5, tone, ao),
      this.v(c.clone().sub(ax).add(ay), ln, cu, cv + 0.5, tone, ao)
    ];
    this.idx.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  }
  /**
   * Folha de palmeira: tira de quadriláteros ao longo de `pts` (da base à ponta), largura `w` em cada ponto,
   * plana no plano que contém `side`; a textura é a célula (cu, cv) de baixo para cima.
   */
  strip(pts: THREE.Vector3[], w: number[], side: THREE.Vector3, ln: THREE.Vector3, cell: [number, number], ao: number): void {
    const [cu, cv] = cell;
    let prev: [number, number] | null = null;
    pts.forEach((p, i) => {
      const t = i / (pts.length - 1);
      const a = this.v(p.clone().addScaledVector(side, -w[i] / 2), ln, cu, cv + t * 0.5, 1, ao);
      const b = this.v(p.clone().addScaledVector(side, w[i] / 2), ln, cu + 0.5, cv + t * 0.5, 1, ao);
      if (prev) this.idx.push(prev[0], prev[1], b, prev[0], b, a);
      prev = [a, b];
    });
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('leaf', new THREE.Float32BufferAttribute(this.leaf, 1));
    g.setAttribute('ao', new THREE.Float32BufferAttribute(this.ao, 1));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

function rng(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** Plátano (~11 m): tronco, 5 pernadas, ramos, e a copa em cachos de cartões à volta das pontas. */
export function planeTree(detail: 'near' | 'far', seed = 3): THREE.BufferGeometry {
  const r = rng(seed);
  const b = new Builder();
  const near = detail === 'near';
  const top = new THREE.Vector3(0.1, 3.4, 0);
  b.limb(new THREE.Vector3(0, -0.3, 0), top, 0.3, 0.24, near ? 9 : 5, 0);
  const center = new THREE.Vector3(0, 7.2, 0);
  const tips: THREE.Vector3[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + r() * 0.6;
    const end = new THREE.Vector3(Math.cos(a) * (2.4 + r() * 1.2), 6.3 + r() * 2.2, Math.sin(a) * (2.4 + r() * 1.2));
    b.limb(top, end, 0.16, 0.07, near ? 6 : 4, 2);
    for (let j = 0; j < 3; j++) {
      const tip = end.clone().add(new THREE.Vector3((r() - 0.5) * 3, 0.8 + r() * 1.8, (r() - 0.5) * 3));
      if (near) b.limb(end, tip, 0.06, 0.025, 4, 4);
      tips.push(tip);
    }
  }
  // a copa: cachos de cartões à volta das pontas, e alguns a encher o volume
  const cards = near ? 14 : 4;
  for (const tip of tips) {
    for (let k = 0; k < cards; k++) {
      const off = new THREE.Vector3(r() - 0.5, r() - 0.4, r() - 0.5).multiplyScalar(near ? 2.6 : 3.2);
      const c = tip.clone().add(off);
      const out = c.clone().sub(center);
      out.y *= 1.4;
      const ln = out.clone().normalize();
      const facing = ln.clone().add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.6)).normalize();
      const dist = c.distanceTo(center) / 4.5;
      r();
      b.card(c, near ? 1.5 + r() * 0.8 : 3.4 + r(), facing, ln, [0, 0.5], r() * 6.28, THREE.MathUtils.clamp(0.45 + dist * 0.55, 0.4, 1));
    }
  }
  return b.build();
}

/** Pinheiro-manso (~12 m): tronco inclinado, pernadas e a copa achatada em guarda-chuva. */
export function stonePine(detail: 'near' | 'far', seed = 5): THREE.BufferGeometry {
  const r = rng(seed);
  const b = new Builder();
  const near = detail === 'near';
  const top = new THREE.Vector3(0.7, 7.5, 0.3);
  b.limb(new THREE.Vector3(0, -0.3, 0), top, 0.32, 0.2, near ? 8 : 5, 0);
  const center = new THREE.Vector3(0.7, 10.2, 0.3);
  const tips: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r() * 0.5;
    const end = new THREE.Vector3(0.7 + Math.cos(a) * (2.5 + r() * 1.5), 9.4 + r() * 1.0, 0.3 + Math.sin(a) * (2.5 + r() * 1.5));
    b.limb(top, end, 0.14, 0.06, near ? 5 : 4, 5);
    tips.push(end);
  }
  const cards = near ? 22 : 6;
  for (const tip of tips)
    for (let k = 0; k < cards; k++) {
      const off = new THREE.Vector3((r() - 0.5) * 4, (r() - 0.2) * 1.4, (r() - 0.5) * 4);
      const c = tip.clone().add(off);
      const out = c.clone().sub(center);
      out.y *= 3;
      const ln = out.normalize();
      const facing = new THREE.Vector3((r() - 0.5) * 0.6, 1, (r() - 0.5) * 0.6).normalize();
      b.card(c, near ? 1.6 + r() * 0.6 : 3.6, facing, ln, [r() < 0.5 ? 0 : 0.5, 0], r() * 6.28, 0.5 + r() * 0.5);
    }
  return b.build();
}

/** Palmeira (~10 m): tronco anelado um pouco curvo e a coroa de folhas compridas e pendentes. */
export function palmTree(detail: 'near' | 'far', seed = 9): THREE.BufferGeometry {
  const r = rng(seed);
  const b = new Builder();
  const near = detail === 'near';
  const H = 9.5;
  const lean = new THREE.Vector3(r() - 0.5, 0, r() - 0.5).normalize().multiplyScalar(0.9);
  const seg = near ? 6 : 3;
  let prev = new THREE.Vector3(0, -0.3, 0);
  for (let i = 1; i <= seg; i++) {
    const t = i / seg;
    const p = new THREE.Vector3(lean.x * t * t, -0.3 + (H + 0.3) * t, lean.z * t * t);
    b.limb(prev, p, 0.24 - 0.06 * (t - 1 / seg), 0.24 - 0.06 * t, near ? 8 : 5, (i - 1) * 2.2);
    prev = p;
  }
  const top = prev.clone();
  const fronds = near ? 16 : 10;
  const steps = near ? 6 : 3;
  for (let k = 0; k < fronds; k++) {
    const a = (k / fronds) * Math.PI * 2 + r() * 0.3;
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const rise = k % 3 === 0 ? 0.9 : k % 3 === 1 ? 0.35 : -0.1; // umas para cima, outras já a descair
    const len = 3.6 + r() * 1.0;
    const pts: THREE.Vector3[] = [];
    const ws: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      // arco: sai a subir e descai na ponta
      pts.push(top.clone().addScaledVector(dir, len * t).add(new THREE.Vector3(0, len * (rise * t - 0.75 * t * t), 0)));
      ws.push(0.25 + 1.5 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.9)));
    }
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const ln = dir.clone().add(new THREE.Vector3(0, 0.8, 0)).normalize();
    b.strip(pts, ws, side, ln, [0.5, 0.5], 0.75 + r() * 0.25);
  }
  return b.build();
}

/* ------------------------------------------------------------------ mais espécies */

/**
 * Árvore de copa (as folhosas de cada cidade), pelos parâmetros: o tronco até `trunk` m, `limbs` pernadas que
 * abrem até `spread` m, e a copa num elipsoide de raio `r` e altura `h` à volta de `cy`, com `cards` cartões por
 * pernada (mais densa = mais escura e fechada). `tiers` faz a copa em andares horizontais (a amendoeira). `tone` é o
 * tom das folhas (1 normal, 2 verde-escuro, 3 verde-claro, 4 com folhas vermelhas).
 */
function crownTree(detail: 'near' | 'far', seed: number, o: { trunk: number; trunkR: number; limbs: number; spread: number; cy: number; r: number; h: number; cards: number; size: number; tiers?: number; tone: number }): THREE.BufferGeometry {
  const r = rng(seed);
  const b = new Builder();
  const near = detail === 'near';
  const top = new THREE.Vector3((r() - 0.5) * 0.3, o.trunk, (r() - 0.5) * 0.3);
  b.limb(new THREE.Vector3(0, -0.3, 0), top, o.trunkR, o.trunkR * 0.75, near ? 8 : 5, 0);
  const center = new THREE.Vector3(top.x, o.cy, top.z);
  const ends: THREE.Vector3[] = [];
  for (let i = 0; i < o.limbs; i++) {
    const a = (i / o.limbs) * Math.PI * 2 + r() * 0.5;
    const tier = o.tiers ? i % o.tiers : 0;
    const y = o.tiers ? o.trunk + 0.6 + tier * ((o.cy + o.h * 0.4 - o.trunk) / o.tiers) : o.cy - o.h * 0.15 + r() * o.h * 0.4;
    const reach = o.spread * (o.tiers ? 1 - tier * 0.22 : 0.7 + r() * 0.35);
    const end = new THREE.Vector3(top.x + Math.cos(a) * reach, y, top.z + Math.sin(a) * reach);
    b.limb(top, end, o.trunkR * 0.5, o.trunkR * 0.2, near ? 5 : 4, 2);
    ends.push(end);
  }
  const n = near ? o.cards : Math.max(3, Math.round(o.cards / 3.5));
  for (const end of ends)
    for (let k = 0; k < n; k++) {
      let c: THREE.Vector3;
      if (o.tiers) {
        // os andares: placas de folhas quase horizontais à volta de cada pernada
        c = end.clone().add(new THREE.Vector3((r() - 0.5) * o.r * 0.9, (r() - 0.5) * 0.5, (r() - 0.5) * o.r * 0.9));
      } else {
        // o volume da copa: pontos num elipsoide, puxados para a pernada
        const u = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1);
        if (u.length() > 1) u.normalize();
        c = center.clone().add(new THREE.Vector3(u.x * o.r, u.y * o.h * 0.5, u.z * o.r)).lerp(end, 0.25);
      }
      const out = c.clone().sub(center);
      out.y *= 1.3;
      const ln = out.clone().normalize();
      const facing = o.tiers ? new THREE.Vector3((r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.5).normalize() : ln.clone().add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.5)).normalize();
      const dist = c.distanceTo(center) / Math.max(o.r, 1);
      const tone = o.tone === 4 && r() < 0.18 ? 4 : o.tone === 4 ? 3 : o.tone === 5 ? (r() < 0.55 ? 5 : 2) : o.tone;
      b.card(c, (near ? 1 : 2.2) * o.size * (0.8 + r() * 0.4), facing, ln, [0, 0.5], r() * 6.28, THREE.MathUtils.clamp(0.4 + dist * 0.6, 0.35, 1), tone);
    }
  // na de longe, duas placas deitadas por cima da copa, do tamanho dela: vista de cima a copa era só as poucas placas de
  // cima (as dos lados ficam de perfil), e o Rio de cima tinha metade do verde dos ortofotos. De longe, da rua, ficam de
  // perfil e não se veem
  if (!near && !o.tiers) {
    const up = new THREE.Vector3(0, 1, 0);
    for (const [dy, sc] of [
      [0.32, 1.9],
      [0.05, 2.1]
    ] as const)
      b.card(center.clone().add(new THREE.Vector3(0, o.h * dy, 0)), o.r * sc, up, up, [0, 0.5], r() * 6.28, 0.9, o.tone === 4 ? 3 : o.tone === 5 ? 2 : o.tone);
  }
  return b.build();
}

/** Pinheiro alto (o bravo, o eucalipto): tronco direito e comprido e a copa em cima, rala. */
function tallTree(detail: 'near' | 'far', seed: number, o: { H: number; crown: number; r: number; cards: number; needles: boolean; tone: number }): THREE.BufferGeometry {
  const r = rng(seed);
  const b = new Builder();
  const near = detail === 'near';
  const top = new THREE.Vector3((r() - 0.5) * 0.8, o.H, (r() - 0.5) * 0.8);
  b.limb(new THREE.Vector3(0, -0.3, 0), top, 0.3, 0.12, near ? 8 : 5, 0);
  const n = near ? o.cards : Math.max(6, Math.round(o.cards / 3));
  for (let k = 0; k < n; k++) {
    const y = o.H - o.crown + r() * o.crown * 1.1;
    const rad = o.r * (0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, (y - (o.H - o.crown)) / (o.crown * 1.1)))) * r();
    const a = r() * Math.PI * 2;
    const c = new THREE.Vector3(top.x + Math.cos(a) * rad, y, top.z + Math.sin(a) * rad);
    if (near && k % 6 === 0) b.limb(new THREE.Vector3(top.x * (y / o.H), y - 0.3, top.z * (y / o.H)), c, 0.07, 0.03, 4, 3);
    const ln = c.clone().sub(new THREE.Vector3(top.x, o.H - o.crown * 0.4, top.z)).normalize();
    const facing = ln.clone().add(new THREE.Vector3(r() - 0.5, r() - 0.2, r() - 0.5)).normalize();
    b.card(c, near ? 1.7 + r() * 0.6 : 3.2, facing, ln, o.needles ? [r() < 0.5 ? 0 : 0.5, 0] : [0, 0.5], r() * 6.28, 0.5 + r() * 0.5, o.tone);
  }
  return b.build();
}

/** Palmeira-imperial (~22 m): tronco liso, direito e cinzento, o palmito verde no alto e a coroa de folhas. */
function imperialPalm(detail: 'near' | 'far', seed = 13): THREE.BufferGeometry {
  const r = rng(seed);
  const b = new Builder();
  const near = detail === 'near';
  const H = 20;
  b.limb(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(0, H, 0), 0.36, 0.24, near ? 10 : 6, 0);
  // o palmito (verde, liso): uma pernada larga com a casca escura (a folha não tem tronco verde; fica na sombra)
  b.limb(new THREE.Vector3(0, H, 0), new THREE.Vector3(0, H + 2.2, 0), 0.24, 0.2, near ? 8 : 5, 0);
  const top = new THREE.Vector3(0, H + 2.2, 0);
  const fronds = near ? 14 : 8;
  const steps = near ? 6 : 3;
  for (let k = 0; k < fronds; k++) {
    const a = (k / fronds) * Math.PI * 2 + r() * 0.3;
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const rise = k % 3 === 0 ? 1.0 : k % 3 === 1 ? 0.5 : 0.05;
    const len = 4 + r() * 0.8;
    const pts: THREE.Vector3[] = [];
    const ws: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      pts.push(top.clone().addScaledVector(dir, len * t).add(new THREE.Vector3(0, len * (rise * t - 0.7 * t * t), 0)));
      ws.push(0.25 + 1.4 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.9)));
    }
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const ln = dir.clone().add(new THREE.Vector3(0, 0.8, 0)).normalize();
    b.strip(pts, ws, side, ln, [0.5, 0.5], 0.75 + r() * 0.25);
  }
  return b.build();
}

/**
 * As espécies, pela ordem dos índices que as cidades usam (City.trees): 0 plátano, 1 pinheiro-manso, 2 palmeira
 * (coqueiro), 3 tília, 4 magnólia, 5 pinheiro-bravo, 6 eucalipto, 7 carvalho, 8 amendoeira, 9 oiti, 10
 * palmeira-imperial, 11 mangueira, 12 pau-ferro, 13 arbusto, 14 arbusto florido.
 */
export const SPECIES: ((detail: 'near' | 'far') => THREE.BufferGeometry)[] = [
  d => planeTree(d),
  d => stonePine(d),
  d => palmTree(d),
  d => crownTree(d, 21, { trunk: 3, trunkR: 0.28, limbs: 6, spread: 2.2, cy: 7.5, r: 3.6, h: 6.5, cards: 18, size: 1.4, tone: 1 }),
  d => crownTree(d, 22, { trunk: 2, trunkR: 0.2, limbs: 5, spread: 1.6, cy: 5, r: 2.6, h: 4.5, cards: 16, size: 1.2, tone: 2 }),
  d => tallTree(d, 23, { H: 16, crown: 5, r: 3, cards: 60, needles: true, tone: 1 }),
  d => tallTree(d, 24, { H: 19, crown: 8, r: 3.6, cards: 55, needles: false, tone: 3 }),
  d => crownTree(d, 25, { trunk: 2.6, trunkR: 0.34, limbs: 7, spread: 3.2, cy: 7, r: 4.4, h: 5.5, cards: 16, size: 1.5, tone: 2 }),
  // (a amendoeira e o pau-ferro com mais folhas e os ramos menos compridos: com a escala grande das ruas do Rio as copas
  // saíam em guarda-chuva, os ramos retos à mostra por baixo de uma camada fina de folhas)
  d => crownTree(d, 26, { trunk: 2.4, trunkR: 0.26, limbs: 9, spread: 3.4, cy: 6, r: 2.8, h: 4, cards: 16, size: 1.8, tiers: 3, tone: 4 }),
  d => crownTree(d, 27, { trunk: 2, trunkR: 0.24, limbs: 6, spread: 2, cy: 5.2, r: 3, h: 4.6, cards: 22, size: 1.2, tone: 2 }),
  d => imperialPalm(d),
  d => crownTree(d, 28, { trunk: 2.2, trunkR: 0.4, limbs: 8, spread: 3.4, cy: 7, r: 5, h: 6, cards: 22, size: 1.5, tone: 2 }),
  d => crownTree(d, 29, { trunk: 3.2, trunkR: 0.3, limbs: 7, spread: 3.2, cy: 8.5, r: 4.6, h: 5, cards: 20, size: 1.6, tone: 3 }),
  // os arbustos dos quintais: o verde e o florido (buganvília, hortênsia)
  d => crownTree(d, 31, { trunk: 0.2, trunkR: 0.06, limbs: 4, spread: 0.5, cy: 0.9, r: 1.1, h: 1.5, cards: 9, size: 0.9, tone: 2 }),
  d => crownTree(d, 32, { trunk: 0.2, trunkR: 0.06, limbs: 4, spread: 0.6, cy: 1.1, r: 1.2, h: 1.7, cards: 9, size: 0.9, tone: 5 })
];

/* ------------------------------------------------------------------ o material */

export const leafUniform = { value: null as THREE.Texture | null };

export function treeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...(shared as unknown as Record<string, THREE.IUniform>), leafTex: leafUniform },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying float vDepth;
      attribute float leaf;
      attribute float ao;
      uniform float time;
      varying vec3 vNormal;
      varying vec2 vUv;
      varying float vLeaf;
      varying float vAo;
      varying float vTint;
      void main() {
        vec3 p = position;
        vec3 nn = normal;
        float tint = 0.0;
        #ifdef USE_INSTANCING
          p = (instanceMatrix * vec4(p, 1.0)).xyz;
          nn = mat3(instanceMatrix) * nn;
          tint = fract(instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.71);
        #endif
        vec4 wp = modelMatrix * vec4(p, 1.0);
        // vento: a copa balança, as folhas tremem
        float h = max(0.0, position.y - 2.5);
        wp.x += sin(time * 0.9 + wp.x * 0.07 + wp.z * 0.05) * 0.018 * h;
        wp.z += cos(time * 0.8 + wp.z * 0.06) * 0.014 * h;
        if (leaf > 0.5) wp.xyz += vec3(sin(time * 4.0 + wp.y * 3.0 + wp.x), cos(time * 3.3 + wp.z * 2.0), sin(time * 3.7 + wp.z)) * 0.03;
        vWorld = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * nn);
        vUv = uv;
        vLeaf = leaf;
        vAo = ao;
        vTint = tint;
        vec4 mv = viewMatrix * wp;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      ${PHOTO}
      uniform sampler2D leafTex;
      varying vec3 vNormal;
      varying vec2 vUv;
      varying float vLeaf;
      varying float vAo;
      varying float vTint;
      void main() {
        vec3 n = normalize(vNormal);
        if (vLeaf > 0.5) {
          vec4 t = texture(leafTex, vUv);
          if (t.a < 0.5) discard;
          vec3 albedo = pow(t.rgb, vec3(2.2)) * mix(vec3(0.85, 0.9, 0.8), vec3(1.05, 1.0, 0.65), vTint * 0.7);
          // o tom da espécie: verde-escuro (oiti, mangueira, magnólia, carvalho), verde-claro (eucalipto,
          // pau-ferro), as folhas vermelhas da amendoeira
          albedo *= vLeaf < 1.5 ? vec3(1.0) : vLeaf < 2.5 ? vec3(0.62, 0.78, 0.6) : vLeaf < 3.5 ? vec3(1.12, 1.12, 0.85) : vLeaf < 4.5 ? vec3(2.1, 0.75, 0.35) : vec3(2.6, 0.55, 1.6);
          float sh = sunShadow(vWorld, n);
          vec4 c = lit(albedo, n, 0.62, 0.0, vAo, vec3(0.0), sh * mix(0.5, 1.0, vAo));
          // a luz do sol atravessa as folhas (translucidez)
          vec3 V = normalize(cameraPosition - vWorld);
          float back = pow(max(dot(-V, sunDir), 0.0), 3.0) * 0.6 + max(dot(-n, sunDir), 0.0) * 0.25;
          c.rgb += albedo * vec3(1.0, 1.05, 0.6) * sunRadiance * sh * back * 0.35;
          gl_FragColor = fogged(c);
        } else {
          vec3 nts;
          vec4 bk = photo(TEX_BARK, vUv, nts);
          mat3 tbn = cotangentFrame(n, vWorld, vUv);
          vec3 nn = normalize(tbn * nts);
          gl_FragColor = fogged(lit(bk.rgb * 0.9, nn, bk.a, 0.0, vAo, vec3(0.0), sunShadow(vWorld, n)));
        }
      }`,
    extensions: { derivatives: true } as THREE.ShaderMaterial['extensions']
  });
}

/** Material de profundidade para as sombras das árvores (recorta as folhas). */
export function treeDepthMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { leafTex: leafUniform },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute float leaf;
      varying vec2 vUv;
      varying float vLeaf;
      void main() {
        vec4 p = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        vUv = uv;
        vLeaf = leaf;
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D leafTex;
      varying vec2 vUv;
      varying float vLeaf;
      void main() {
        if (vLeaf > 0.5 && texture(leafTex, vUv).a < 0.5) discard;
        gl_FragColor = vec4(1.0);
      }`
  });
}
