/**
 * Geometria do modo Níveis: cada nível é um mapa retangular próprio. A área jogável vai de x0 a x1 e
 * de z0 (norte, o fundo) a zs (sul): uma faixa sem neve junto à borda sul, com a fábrica de frente para
 * a neve, e o campo de neve (z0…z1) no resto. Em volta, o relevo e o chão do tema e um barranco de neve
 * fixa (não se escava, não conta para a limpeza). Fora do modo Níveis, nada aqui tem efeito.
 *
 * A neve cresce para baixo: por cima ela passa no máximo 2 m da altura da partida (TOP_MAX); o resto do
 * volume do nível fica num fundo afundado (lvl.basin metros). O formato do fundo é do tema: rampa reta
 * saindo da fábrica até um piso plano (campo de futebol, estacionamento), o vale mais fundo no rio, a
 * bacia do lago, a planície ondulada e as calhas da geleira. Mapas com pouca neve ficam planos.
 */
import { clamp, smoothstep, lerp } from '../core/math.js';
import { n2, fbm, hash2 } from '../core/noise.js';
import { LEVELS, MULTI } from '../config/levels.js';

/** Nível em jogo (on = false no modo Infinito). */
export const lvl = {
  on: false,
  n: 0,
  def: null,
  theme: '',
  W: 0,
  L: 0,
  x0: 0,
  x1: 0,
  z0: 0,
  z1: 0,
  zs: 0,
  depth: 0, // neve média (m)
  top: 0, // altura máxima da neve acima da partida (m, até TOP_MAX)
  basin: 0, // quanto o fundo afunda (m)
  ramp: 10, // comprimento da rampa que sai da fábrica e desce até o fundo (m)
  bankH: 0,
  bankW: 0,
  total: 0,
  area: 0,
  fac: { x: 0, z: 0, s: 1, yaw: Math.PI, r: 24 },
  spawn: { x: 0, z: 0, yaw: 0 }
};

/** Monta o nível n (1…LEVELS.length): retângulo, fábrica, ponto de partida e profundidade da neve. */
export function setLevel(n) {
  n = clamp(Math.round(n) || 1, 1, LEVELS.length);
  return setMap(LEVELS[n - 1], n);
}
/** Monta o mapa do multijogador. */
export const setMultiMap = () => setMap(MULTI, 'multi');
function setMap(d, n) {
  const s = d.fac,
    fd = 16 * s, // profundidade da fábrica (a do Infinito tem 16 m)
    pad = fd + 6 + 2 * s;
  Object.assign(lvl, { on: true, n, def: d, theme: d.theme, W: d.W, L: d.L, x0: -d.W / 2, x1: d.W / 2, zs: 0, z1: -pad, z0: -pad - d.L, area: d.W * d.L });
  lvl.fac = { x: 0, z: -(fd / 2 + 1), s, yaw: Math.PI, r: 24 * s + 2 };
  lvl.spawn = { x: 0, z: -(fd + 3 + s), yaw: 0 };
  fitVolume(d.vol);
  // barranco baixo, da altura da neve do campo: muros, prédios e montanhas da borda ficam à mostra
  lvl.bankH = clamp(lvl.top * 0.8, 0.6, 2);
  lvl.bankW = Math.max(3, lvl.bankH * 3);
  return lvl;
}
/** A neve passa no máximo isto da altura da partida (m); o que sobra do volume vai para baixo. */
export const TOP_MAX = 2;
/* temas com piso construído (o fundo é plano, com rampa reta e muro de arrimo); os outros são naturais */
const PAVED = new Set(['quintal', 'escola', 'rua', 'praca', 'campo', 'porto']);
const rampFor = basin => (PAVED.has(lvl.theme) ? clamp(basin * 5, 8, lvl.L * 0.4) : clamp(basin * 4, 20, lvl.L * 0.35));
/**
 * Acerta a neve para dar o volume do nível: primeiro a camada de cima (até TOP_MAX); se ainda faltar,
 * o fundo afunda (a rampa depende da profundidade: algumas voltas até acertar).
 */
function fitVolume(vol) {
  Object.assign(lvl, { top: TOP_MAX, basin: 0, ramp: rampFor(0) });
  const topVolume = sampleTotal();
  if (vol <= topVolume) lvl.top = (TOP_MAX * vol) / Math.max(1e-6, topVolume);
  else
    for (let k = 0; k < 5; k++) {
      lvl.ramp = rampFor(lvl.basin);
      lvl.basin = 1;
      const perMeter = sampleTotal() - topVolume;
      lvl.basin = (vol - topVolume) / Math.max(1e-6, perMeter);
    }
  lvl.total = sampleTotal();
  lvl.depth = lvl.total / lvl.area;
}
function sampleTotal() {
  const N = 160,
    cx = lvl.W / N,
    cz = lvl.L / N;
  let s = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) s += levelSnowAt(lvl.x0 + (i + 0.5) * cx, lvl.z0 + (j + 0.5) * cz);
  return s * cx * cz;
}
export const inField = (x, z) => x >= lvl.x0 && x <= lvl.x1 && z >= lvl.z0 && z <= lvl.z1;
/** Área do mapa (0…3) do ponto: quadrantes, ou quatro faixas nos mapas compridos; -1 fora do campo. */
export function zoneAt(x, z) {
  if (!lvl.on || !inField(x, z)) return -1;
  if (lvl.L > lvl.W * 2) return Math.max(0, Math.min(3, Math.floor(((lvl.z1 - z) / lvl.L) * 4)));
  return (z > (lvl.z0 + lvl.z1) / 2 ? 0 : 2) + (x < 0 ? 0 : 1);
}
/**
 * Neve natural do campo (m): a camada de cima (montes suaves, mais neve junto às bordas, rampa curta
 * saindo da faixa da fábrica) mais o fundo afundado. A superfície fica sempre até TOP_MAX acima da partida.
 */
export function levelSnowAt(x, z) {
  if (!inField(x, z)) return 0;
  return Math.max(0, lvl.top * topShape(x, z) + lvl.basin * basinShape(x, z));
}
/** Forma da neve por cima (0…1). */
function topShape(x, z) {
  const S = Math.max(lvl.W, lvl.L),
    k = 2.6 / S,
    drift = 0.5 + 0.55 * fbm(x * k + 7.3, z * k - 3.1, 3),
    ripple = 0.5 + 0.5 * Math.sin(x * 0.27 + z * 0.11 + n2(x / 9, z / 9) * 3),
    // junto às bordas (menos a da fábrica) o vento empilha mais neve
    wd = Math.max(2, Math.min(lvl.W, lvl.L) * 0.07),
    wall = 1 - smoothstep(0, wd, Math.min(x - lvl.x0, lvl.x1 - x, z - lvl.z0)),
    edge = smoothstep(0, 6, lvl.z1 - z);
  return clamp((0.45 + 1.1 * drift + 0.6 * wall) / 2.2 + 0.015 * ripple) * edge;
}
/**
 * Quanto o fundo afunda (0…1, vezes lvl.basin), pelo tema. Sai da faixa da fábrica numa rampa (reta nos
 * pisos construídos, suave nos naturais) e volta a subir junto às outras bordas.
 */
function basinShape(x, z) {
  const t = lvl.theme,
    side = Math.min(x - lvl.x0, lvl.x1 - x, z - lvl.z0),
    fromPad = lvl.z1 - z;
  if (PAVED.has(t)) return clamp(fromPad / lvl.ramp) * smoothstep(0, 3, side); // piso plano, muro de arrimo de ~3 m
  const ramp = smoothstep(0, lvl.ramp, fromPad);
  if (t === 'vale') {
    // mais fundo ao longo do rio, subindo para as encostas
    const across = clamp(Math.abs(x - riverX(z)) / (lvl.W * 0.5));
    return ramp * smoothstep(0, lvl.W * 0.1, side) * (1 - 0.55 * across * across + 0.12 * fbm(x / 90, z / 90, 2));
  }
  if (t === 'lago') return ramp * smoothstep(18, 18 + Math.min(lvl.W, lvl.L) * 0.25, side) * (0.9 + 0.1 * fbm(x / 120 + 3, z / 120, 2)); // bacia; a praia fica rasa
  if (t === 'planicie') return ramp * smoothstep(0, 80, side) * (0.75 + 0.25 * fbm(x / 220 + 1, z / 220 - 4, 3));
  if (t === 'geleira') {
    const trough = Math.pow(1 - Math.abs(n2(x / 380 + 2, z / 140 - 1)), 6); // calhas compridas
    return ramp * smoothstep(0, 140, side) * (0.65 + 0.2 * fbm(x / 500, z / 500, 3) + 0.35 * trough);
  }
  return ramp * smoothstep(0, 3, side);
}
/** Onde passa o rio congelado do vale. */
const riverX = z => Math.sin(z / 140) * lvl.W * 0.12 + Math.sin(z / 47) * 8;
/** Distância (m) de fora até a área jogável; ≤ 0 dentro. */
function outside(x, z) {
  const dx = Math.max(lvl.x0 - x, 0, x - lvl.x1),
    dz = Math.max(lvl.z0 - z, 0, z - lvl.zs);
  return dx || dz ? Math.hypot(dx, dz) : -Math.min(x - lvl.x0, lvl.x1 - x, z - lvl.z0, lvl.zs - z);
}
export const outsideDist = outside;
/** Neve fixa em volta da área jogável (m): barranco junto à borda e cobertura do entorno. */
export function bankAt(x, z) {
  if (!lvl.on) return 0;
  const o = outside(x, z);
  if (o <= 0) return 0;
  if (lvl.theme === 'porto' && z < lvl.z0 - 25) return 0.15; // mar congelado: só uma camada fina
  return lvl.bankH * smoothstep(0, lvl.bankW, o) * (0.8 + 0.4 * (0.5 + 0.5 * n2(x / 14 + 3, z / 14 - 8)));
}
/**
 * Relevo do mapa em relação à altura da base (m). Dentro do campo, o fundo afundado (a neve o enche até
 * perto da altura da partida); a faixa da fábrica é plana. Fora: as cidades são planas; o vale tem
 * montanhas dos dois lados, o lago margens e morros, a planície serras no horizonte e a geleira paredões
 * de gelo (todos começando da altura da base na borda, sem degrau).
 */
export function levelRelief(x, z) {
  const o = outside(x, z),
    t = lvl.theme;
  if (o <= 0) return inField(x, z) ? -lvl.basin * basinShape(x, z) : 0;
  if (t === 'vale') {
    const sides = Math.pow(Math.min(1, Math.abs(x) / (lvl.W / 2)), 2) * 6 * smoothstep(0, 40, o),
      ridge = 0.5 + 0.5 * fbm(x / 420 + 3, z / 420 - 1, 4);
    return sides + Math.min(o * 0.9, 160 + 260 * ridge) + fbm(x / 60, z / 60, 3) * 14 * smoothstep(0, 40, o);
  }
  if (t === 'lago') return Math.min(o * 0.12, 70) + Math.max(0, fbm(x / 300 + 1, z / 300 + 2, 3)) * 60 * smoothstep(0, 200, o);
  if (t === 'planicie') {
    const base = fbm(x / 400, z / 400, 2) * 3 * smoothstep(0, 60, o);
    return base + Math.min(Math.max(0, o - 1800) * 0.35, 700) * (0.6 + 0.6 * (0.5 + 0.5 * fbm(x / 900, z / 900, 3)));
  }
  if (t === 'geleira') {
    const swell = fbm(x / 700 + 5, z / 700 - 2, 3) * 18 * smoothstep(0, 80, o);
    // paredões com o pé recortado e o topo arredondado (sem a quina reta de um "min")
    const cap = 140 + 120 * (0.5 + 0.5 * fbm(x / 500, z / 500, 3)),
      r = Math.max(0, o + fbm(x / 160 + 7, z / 160 - 3, 3) * 70 * smoothstep(0, 60, o));
    return swell + cap * (1 - Math.exp((-r * 1.8) / cap)) + fbm(x / 70, z / 70, 3) * 12 * smoothstep(0, 50, o);
  }
  // cidades: plano; no porto, o mar congelado fica um pouco abaixo do cais
  if (t === 'porto' && z < lvl.z0 - 25) return -1.6;
  return 0;
}
/** Dentro da área jogável, a pelo menos `m` metros da borda. */
export const inArea = (x, z, m = 0) => !lvl.on || outside(x, z) <= -m;
/** Empurra o ponto {x, z} de volta para dentro da área jogável (margem m). Devolve se mexeu. */
export function confine(p, m = 1) {
  if (!lvl.on || outside(p.x, p.z) <= -m) return false;
  const mx = Math.min(m, lvl.W / 2 - 0.5),
    mz = Math.min(m, (lvl.zs - lvl.z0) / 2 - 0.5);
  p.x = clamp(p.x, lvl.x0 + mx, lvl.x1 - mx);
  p.z = clamp(p.z, lvl.z0 + mz, lvl.zs - mz);
  return true;
}
/** Centro e raio de um quadro que mostra o nível inteiro (para o mapa). */
export const levelView = () => ({ cx: 0, cz: (lvl.z0 + lvl.zs) / 2, r: Math.max(lvl.W, lvl.zs - lvl.z0) / 2 + 6 });

/* ---------- chão de cada tema (cores do terreno onde não há neve) ---------- */
const set = (out, r, g, b) => {
  out[0] = r;
  out[1] = g;
  out[2] = b;
};
/** Gelo: azul-esverdeado com veios e riscos claros (o shader do terreno acrescenta o reflexo). */
export function iceCol(x, z, out, k = 1) {
  const streak = Math.pow(Math.abs(Math.sin(x * 0.21 + z * 0.08 + n2(x / 23, z / 23) * 2.5)), 18),
    crack = Math.pow(1 - Math.abs(n2(x / 7 + 2, z / 7 - 1)), 30),
    v = 0.04 * n2(x / 5, z / 5);
  set(out, (0.4 + v + streak * 0.2 - crack * 0.1) * k, (0.58 + v + streak * 0.2 - crack * 0.08) * k, (0.72 + v + streak * 0.16) * k);
}
/** Faixa da fábrica: piso de concreto com juntas. */
function padCol(x, z, out) {
  const j = Math.abs(((x + 100) % 2) - 1) > 0.94 || Math.abs(((z + 100) % 2) - 1) > 0.94 ? -0.07 : 0;
  set(out, 0.6 + j, 0.59 + j, 0.56 + j);
}
const line = (d, w) => Math.abs(d) < w;
const mod = (a, b) => ((a % b) + b) % b;
export function levelGroundCol(x, z, out) {
  const t = lvl.theme,
    o = outside(x, z),
    inside = o <= 0,
    grain = 0.025 * n2(x * 1.7, z * 1.7);
  if (inside && z > lvl.z1) return padCol(x, z, out);
  if (t === 'quintal') {
    if (!inside) return set(out, 0.55 + grain, 0.55 + grain, 0.56 + grain); // calçada do vizinho
    // caminho de pedras da porta até o fundo, canteiros junto à cerca, grama cortada em faixas
    const px = Math.sin(z * 0.35) * 2.2;
    if (Math.abs(x - px) < 0.7) {
      const st = hash2(Math.floor(x / 0.6), Math.floor(z / 0.6)) * 0.08;
      return set(out, 0.62 + st, 0.58 + st, 0.52 + st);
    }
    if (x - lvl.x0 < 1 || lvl.x1 - x < 1) return set(out, 0.38 + grain, 0.27 + grain, 0.2);
    const stripe = Math.floor((x + 50) / 1.6) % 2 ? 0.03 : 0;
    return set(out, 0.33 + grain + stripe, 0.5 + grain + stripe, 0.27 + grain);
  }
  if (t === 'escola') {
    if (!inside) return set(out, 0.5 + grain, 0.5 + grain, 0.52 + grain);
    const cz = lvl.z0 + lvl.L * 0.55;
    // quadra poliesportiva no meio do pátio
    if (Math.abs(x) < 11 && Math.abs(z - cz) < 8) {
      const ax = Math.abs(x),
        az = Math.abs(z - cz);
      const white =
        line(ax - 10.6, 0.08) || line(az - 7.6, 0.08) || line(x, 0.06) || line(Math.hypot(x, z - cz) - 1.8, 0.07) ||
        (ax > 7.4 && ax < 10.6 && line(az - 2.5, 0.07)) || (az < 2.5 && line(ax - 7.4, 0.07));
      return white ? set(out, 0.93, 0.93, 0.9) : set(out, 0.74 + grain, 0.38 + grain, 0.26);
    }
    const j = Math.abs(mod(x, 1.5) - 0.75) > 0.71 || Math.abs(mod(z, 1.5) - 0.75) > 0.71 ? -0.06 : 0;
    const tint = hash2(Math.floor(x / 1.5), Math.floor(z / 1.5)) * 0.04;
    return set(out, 0.66 + j + tint, 0.63 + j + tint, 0.58 + j + tint);
  }
  if (t === 'rua') {
    const ax = Math.abs(x),
      sw = lvl.W / 2 - 3.5;
    if (!inside || ax > sw) {
      if (line(ax - sw, 0.12)) return set(out, 0.72, 0.72, 0.72); // meio-fio
      const j = Math.abs(mod(z, 1.2) - 0.6) > 0.56 ? -0.07 : 0;
      return set(out, 0.6 + j + grain, 0.59 + j + grain, 0.6 + j + grain); // calçada de placas
    }
    // asfalto com faixa amarela tracejada no meio, faixas brancas nas bordas e faixa de pedestres
    if (line(x, 0.12) && mod(z, 6) < 3) return set(out, 0.88, 0.72, 0.2);
    if (line(ax - (sw - 0.4), 0.1)) return set(out, 0.85, 0.85, 0.85);
    if (z > lvl.z1 - 7 && z < lvl.z1 - 3 && mod(x, 1.2) < 0.6) return set(out, 0.88, 0.88, 0.86);
    return set(out, 0.25 + grain, 0.26 + grain, 0.29 + grain);
  }
  if (t === 'praca') {
    if (!inside) return set(out, 0.5 + grain, 0.48 + grain, 0.46 + grain);
    const cz = lvl.z0 + lvl.L / 2,
      r = Math.hypot(x, z - cz);
    // canteiros de grama nos quatro cantos, calçada de pedras portuguesas e anel em volta do chafariz
    if (Math.abs(x) > lvl.W * 0.18 && Math.abs(z - cz) > lvl.L * 0.18 && r > lvl.W * 0.3) return set(out, 0.34 + grain, 0.48 + grain, 0.29 + grain);
    if (r > 7.5 && r < 9) return set(out, 0.42, 0.4, 0.38);
    const wave = Math.sin(x * 0.9 + Math.sin(z * 0.45) * 2) > 0.55 ? 0.22 : 0; // ondas pretas e brancas
    const st = hash2(Math.floor(x / 0.4), Math.floor(z / 0.4)) * 0.06;
    return set(out, 0.72 - wave + st, 0.7 - wave + st, 0.66 - wave + st);
  }
  if (t === 'campo') {
    if (!inside) return set(out, 0.5 + grain, 0.32 + grain, 0.27 + grain); // pista de corrida
    const m = 5,
      fx0 = lvl.x0 + m,
      fx1 = lvl.x1 - m,
      fz0 = lvl.z0 + m,
      fz1 = lvl.z1 - m,
      cx = (fx0 + fx1) / 2,
      cz = (fz0 + fz1) / 2,
      w = 0.12;
    if (x > fx0 - w && x < fx1 + w && z > fz0 - w && z < fz1 + w) {
      const dx = Math.abs(x - cx),
        hl = (fx1 - fx0) / 2,
        dz = Math.abs(z - cz),
        hw = (fz1 - fz0) / 2,
        boxD = Math.min(16.5, hl * 0.3);
      const white =
        line(dx - hl, w) || line(dz - hw, w) || line(x - cx, w) || line(Math.hypot(x - cx, z - cz) - 9.15, w) ||
        (dz < 20.15 && line(dx - (hl - boxD), w)) || (dx > hl - boxD && line(dz - 20.15, w)) ||
        (dz < 9.16 && line(dx - (hl - 5.5), w)) || (dx > hl - 5.5 && line(dz - 9.16, w)) ||
        Math.hypot(dx - (hl - 11), dz) < 0.25 || Math.hypot(x - cx, z - cz) < 0.25;
      if (white) return set(out, 0.94, 0.95, 0.92);
    }
    const stripe = Math.floor((x - lvl.x0) / 6) % 2 ? 0.045 : 0;
    return set(out, 0.24 + grain + stripe, 0.47 + grain + stripe, 0.23 + grain);
  }
  if (t === 'porto') {
    if (z < lvl.z0 - 25) return iceCol(x, z, out, 0.95); // mar congelado
    if (!inside) return set(out, 0.55 + grain, 0.54 + grain, 0.52 + grain); // cais de concreto
    // vagas de estacionamento em blocos com corredores e faixa amarela
    const bx = mod(x, 40),
      bz = mod(z, 26);
    if (bz < 0.6 && bx < 34) return set(out, 0.86, 0.72, 0.18);
    if (bx < 34 && (bz < 5.5 || (bz > 13 && bz < 18.5)) && (line(mod(bx, 2.5), 0.07) || line(bz - 5.5, 0.07) || line(bz - 13, 0.07) || line(bz - 18.5, 0.07)))
      return set(out, 0.86, 0.86, 0.84);
    return set(out, 0.29 + grain, 0.3 + grain, 0.32 + grain);
  }
  if (t === 'vale') {
    // rio congelado serpenteando pelo vale; prado no fundo, cascalho e rocha nas encostas
    if (inside && Math.abs(x - riverX(z)) < 9) return iceCol(x, z, out);
    if (!inside) {
      const v = 0.05 * n2(x / 11, z / 11);
      return set(out, 0.45 + v, 0.45 + v, 0.47 + v);
    }
    const g = 0.5 + 0.5 * n2(x / 40, z / 40);
    return set(out, lerp(0.42, 0.5, g) + grain, lerp(0.47, 0.42, g) + grain, lerp(0.32, 0.36, g) + grain);
  }
  if (t === 'lago') {
    const sh = inside ? Math.min(x - lvl.x0, lvl.x1 - x, z - lvl.z0) : -o;
    if (sh > 30) return iceCol(x, z, out);
    if (sh > 18) return set(out, 0.62 + grain, 0.58 + grain, 0.5 + grain); // praia de cascalho
    return set(out, 0.33 + grain, 0.37 + grain, 0.3 + grain); // chão de floresta
  }
  if (t === 'planicie') {
    // tundra: capim seco com manchas de líquen e uma estrada de terra
    if (inside && Math.abs(x - Math.sin(z / 300) * 120) < 4) return set(out, 0.5 + grain, 0.42 + grain, 0.33 + grain);
    const p = 0.5 + 0.5 * n2(x / 35, z / 35);
    return set(out, lerp(0.55, 0.47, p) + grain, lerp(0.53, 0.5, p) + grain, lerp(0.38, 0.34, p) + grain);
  }
  if (t === 'geleira') {
    // gelo antigo, com fendas escuras
    const crev = Math.pow(1 - Math.abs(n2(x / 60 + 4, z / 18 - 2)), 40);
    iceCol(x, z, out, 1.08);
    out[0] -= crev * 0.3;
    out[1] -= crev * 0.25;
    out[2] -= crev * 0.15;
    return;
  }
  set(out, 0.5, 0.5, 0.5);
}
