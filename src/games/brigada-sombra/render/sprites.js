/**
 * O desenho de quem está no mapa, feito com formas (sem imagens): os soldados das cinco classes (com a
 * pintura e a arma na mão girando com a mira), os inimigos Xarn e piratas, torretas, alvos, os chefes,
 * as caixas e os projéteis. Tudo em coordenadas do mundo, com os pés em (x, y).
 */
import { paintOf } from '../config/classes.js';

const TAU = Math.PI * 2;
const OUTLINE = 'rgba(0,0,0,0.55)';

/** Pinturas dos inimigos que andam como soldados. */
const LOOKS = {
  lamina: { body: '#3d2758', trim: '#160c22', visor: '#ff5adc', head: 'blade' },
  guarda: { body: '#4d2f6e', trim: '#1b0f29', visor: '#ff5adc', head: 'crest', heavy: true },
  pirata: { body: '#8a5a3a', trim: '#33200f', visor: '#ffcf6a', head: 'bandana' },
  pirata_pesado: { body: '#6e4a36', trim: '#2a1a0f', visor: '#ffcf6a', head: 'bandana', heavy: true },
  rasga: { body: '#b8402a', trim: '#2a0d08', visor: '#ffd27a', head: 'hat', pack: 'jet' }
};
const PACK = { batedor: 'jet', blindado: 'armor', atirador: 'hood', engenheiro: 'antenna', assalto: 'pouch' };

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function limb(ctx, points, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}
const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16),
    f = c => Math.max(0, Math.min(255, Math.round(c * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

/** Bota no pé (ponto [x, y] do fim da perna). */
function boot(ctx, [x, y], color, heavy) {
  ctx.fillStyle = color;
  rr(ctx, x - 3.5, y - (heavy ? 5 : 4), heavy ? 9 : 8, heavy ? 5 : 4, 1.5);
  ctx.fill();
}

/** Um soldado (da Brigada, bot ou inimigo que anda). opts: { teamColor, time } */
export function drawSoldier(ctx, a, opts = {}) {
  const look = LOOKS[a.look] || null,
    pal = look || paintOf(a.cls, a.paint),
    heavy = look ? look.heavy : a.cls === 'blindado',
    pack = look ? look.pack : PACK[a.cls],
    k = a.h / (a.crouch ? 32 : 46),
    hip = a.crouch ? 12 : 20 * (a.h / 46),
    torso = a.crouch ? 14 : 16 * (a.h / 46),
    sy = a.gunY ?? a.h * 0.7,
    width = heavy ? 20 : 15;
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.scale(a.face, 1);
  // contorno: cada peça ganha uma sombra escura deslocada (dá volume e separa do fundo)
  ctx.shadowColor = OUTLINE;
  ctx.shadowOffsetX = 1.2;
  ctx.shadowOffsetY = 1.2;
  ctx.shadowBlur = 0;
  const aim = a.face > 0 ? a.aim : Math.PI - a.aim;
  const dark = shade(pal.body, 0.62),
    run = a.anim?.run || 0,
    moving = a.onGround && Math.abs(a.vx) > 20;
  /* pernas */
  const leg = (side, phase) => {
    if (a.crouch) return [[side * 2, -hip], [8 + side * 2, -hip + 6], [side * 5, 0]];
    if (!a.onGround) return side < 0 ? [[-2, -hip], [3, -hip + 9], [-4, -3]] : [[2, -hip], [9, -hip + 7], [5, -6]];
    const s = moving ? Math.sin(run + phase) : 0,
      lift = moving ? Math.max(0, Math.cos(run + phase)) * 5 : 0;
    return [[side * 1.5, -hip], [s * 5 + 2, -hip / 2 - lift * 0.4], [s * 10, -lift]];
  };
  const back = leg(-1, Math.PI),
    front = leg(1, 0);
  limb(ctx, back, heavy ? 7 : 6, dark);
  boot(ctx, back[2], shade(pal.trim, 0.8), heavy);
  /* mochila / detalhes atrás */
  ctx.fillStyle = pal.trim;
  if (pack === 'jet') {
    rr(ctx, -width / 2 - 7, -hip - torso + 1, 8, torso - 2, 2);
    ctx.fill();
    ctx.fillStyle = '#9aa3b5';
    ctx.fillRect(-width / 2 - 6, -hip - 2, 6, 4);
    if (a.jetting) {
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(-width / 2 - 6, -hip + 2);
      ctx.lineTo(-width / 2 - 3, -hip + 14 + Math.random() * 8);
      ctx.lineTo(-width / 2, -hip + 2);
      ctx.fill();
    }
  } else if (pack === 'antenna') {
    rr(ctx, -width / 2 - 6, -hip - torso + 2, 8, torso - 3, 2);
    ctx.fill();
    limb(ctx, [[-width / 2 - 3, -hip - torso + 2], [-width / 2 - 5, -hip - torso - 12]], 1.5, pal.trim);
    ctx.fillStyle = pal.visor;
    ctx.fillRect(-width / 2 - 7, -hip - torso - 14, 4, 3);
  } else if (pack === 'hood') {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-width / 2 + 2, -hip - torso);
    ctx.quadraticCurveTo(-width / 2 - 8, -hip - torso / 2, -width / 2 - 4 - Math.sin((opts.time || 0) * 6) * 2, -hip + 4);
    ctx.lineTo(-width / 2 + 3, -hip);
    ctx.fill();
  }
  /* tronco: degradê (luz de cima e da frente), placa do peito, cinto com bolsas */
  const tg = ctx.createLinearGradient(-width / 2, -hip - torso, width / 2, -hip + 2);
  tg.addColorStop(0, shade(pal.body, 0.7));
  tg.addColorStop(0.45, pal.body);
  tg.addColorStop(1, shade(pal.body, 1.22));
  ctx.fillStyle = tg;
  rr(ctx, -width / 2, -hip - torso, width, torso + 2, 4);
  ctx.fill();
  ctx.save();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  rr(ctx, -width / 2 + 3, -hip - torso + 2, width - 6, torso * 0.45, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(-width / 2 + 2, -hip - torso * 0.42, width - 4, 1);
  ctx.restore();
  ctx.fillStyle = pal.trim;
  ctx.fillRect(-width / 2, -hip - 1, width, 3);
  ctx.fillStyle = shade(pal.trim, 1.5);
  ctx.fillRect(1, -hip - 1, 3, 3);
  ctx.fillStyle = shade(pal.trim, 0.7);
  ctx.fillRect(-width / 2 + 1, -hip + 1, 4, 4);
  if (pack === 'pouch') ctx.fillRect(-2, -hip - torso + 5, 6, 5);
  if (opts.teamColor) {
    ctx.fillStyle = opts.teamColor;
    ctx.fillRect(-width / 2, -hip - torso + 3, width, 3);
  }
  limb(ctx, front, heavy ? 7 : 6, pal.body);
  // joelheira e bota
  ctx.fillStyle = shade(pal.body, 1.25);
  ctx.beginPath();
  ctx.arc(front[1][0], front[1][1], heavy ? 3.6 : 3, 0, TAU);
  ctx.fill();
  boot(ctx, front[2], pal.trim, heavy);
  if (heavy) {
    ctx.fillStyle = shade(pal.body, 1.15);
    ctx.beginPath();
    ctx.arc(-2, -hip - torso + 3, 7, 0, TAU);
    ctx.fill();
  }
  /* cabeça */
  const hy = -hip - torso - 5.5 * Math.min(1.1, k);
  ctx.save();
  ctx.translate(0, hy);
  ctx.rotate(Math.max(-0.5, Math.min(0.5, aim * 0.3)));
  const hr = heavy ? 7.5 : 6.8;
  const hg = ctx.createRadialGradient(-2, -3, 1, 0, 0, hr + 1);
  hg.addColorStop(0, shade(pal.trim, 1.9));
  hg.addColorStop(0.5, pal.trim);
  hg.addColorStop(1, shade(pal.trim, 0.6));
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(0, 0, hr, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, hr - 1.5, Math.PI * 1.1, Math.PI * 1.55);
  ctx.stroke();
  ctx.restore();
  const head = look?.head;
  if (head === 'blade') {
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(4, -13);
    ctx.lineTo(7, -2);
    ctx.fill();
  } else if (head === 'crest') {
    ctx.fillStyle = pal.body;
    ctx.fillRect(-7, -10, 12, 4);
  } else if (head === 'bandana') {
    ctx.fillStyle = '#c23a2a';
    ctx.fillRect(-7, -6, 13, 4);
    ctx.fillRect(-10, -5, 4, 7);
  } else if (head === 'hat') {
    ctx.fillStyle = '#2a1a12';
    ctx.fillRect(-10, -7, 20, 3);
    ctx.fillRect(-6, -12, 12, 6);
  }
  ctx.fillStyle = pal.visor;
  ctx.shadowColor = pal.visor;
  ctx.shadowBlur = head === 'blade' || head === 'crest' ? 8 : 4;
  if (head === 'blade' || head === 'crest') {
    ctx.beginPath();
    ctx.arc(3.5, -0.5, 2.2, 0, TAU);
    ctx.fill();
  } else rr(ctx, 0.5, -3, 6.5, 4.5, 2), ctx.fill();
  ctx.shadowBlur = 0;
  // reflexo no visor
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillRect(4.5, -2.4, 1.5, 1.2);
  ctx.shadowColor = OUTLINE;
  ctx.restore();
  /* arma e braços */
  const ws = a.weapons?.[a.slot],
    def = ws?.def,
    len = def ? def.len : 20,
    thick = def && (def.kind === 'rocket' || len > 33) ? 6 : 4.5;
  ctx.save();
  ctx.translate(0, -sy);
  ctx.rotate(aim);
  const kick = a.anim?.fire > 0 ? -3 : 0;
  ctx.translate(kick, 0);
  limb(ctx, [[-4, 2], [len * 0.62, 2]], 4, dark);
  const wg = ctx.createLinearGradient(0, -thick / 2, 0, thick / 2);
  wg.addColorStop(0, '#5a6070');
  wg.addColorStop(0.4, '#30343f');
  wg.addColorStop(1, '#1a1c22');
  ctx.fillStyle = wg;
  rr(ctx, -6, -thick / 2, len + 6, thick, 2);
  ctx.fill();
  ctx.save();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(-4, -thick / 2 + 0.6, len + 2, 0.8);
  ctx.fillStyle = '#14161b';
  ctx.fillRect(len - 2, -thick / 2 + 1, 3, thick - 2);
  ctx.restore();
  ctx.fillStyle = def?.slot === 'secondary' ? '#4a4f5c' : '#3d4352';
  ctx.fillRect(2, thick / 2 - 1, 4, 5);
  if (def && (def.kind !== 'bullet' || def.color !== '#ffe08a')) {
    ctx.fillStyle = def.color;
    ctx.fillRect(len * 0.35, -thick / 2 + 1, len * 0.4, 2);
  }
  if (def?.spin) {
    ctx.fillStyle = '#5a6070';
    for (let i = 0; i < 3; i++) ctx.fillRect(len - 8, -thick / 2 + ((i + (ws.spin * (opts.time || 0) * 30) % 1) * thick) / 3, 10, 1.4);
  }
  limb(ctx, [[-3, 0], [len * 0.3, 3]], 4.5, pal.body);
  ctx.restore();
  ctx.restore();
}

/* ---------- inimigos que não andam como gente ---------- */
export function drawDrone(ctx, a, time) {
  const y = a.y - a.h / 2;
  ctx.save();
  ctx.translate(a.x, y);
  ctx.strokeStyle = '#ff5adc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 5, Math.sin(time * 3) * 0.3, 0, TAU);
  ctx.stroke();
  const dg = ctx.createRadialGradient(-4, -5, 1, 0, 0, 12);
  dg.addColorStop(0, '#8a5ab8');
  dg.addColorStop(0.6, '#3d2758');
  dg.addColorStop(1, '#1a0f28');
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 9, Math.PI * 1.1, Math.PI * 1.6);
  ctx.stroke();
  // antenas
  ctx.strokeStyle = '#2a1838';
  ctx.beginPath();
  ctx.moveTo(-5, -9);
  ctx.lineTo(-8, -16);
  ctx.moveTo(5, -9);
  ctx.lineTo(8, -16);
  ctx.stroke();
  ctx.fillStyle = '#ff5adc';
  ctx.shadowColor = '#ff5adc';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(Math.cos(a.aim) * 5, Math.sin(a.aim) * 5, 3.5, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
}
export function drawCrawler(ctx, a, time) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.scale(a.face || 1, 1);
  const run = time * 18;
  ctx.strokeStyle = '#2a1838';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    const x = -10 + i * 10,
      s = Math.sin(run + i * 2) * 4;
    ctx.beginPath();
    ctx.moveTo(x, -10);
    ctx.lineTo(x + 6 + s, -4);
    ctx.lineTo(x + 2 + s, 0);
    ctx.stroke();
  }
  const cg = ctx.createLinearGradient(0, -20, 0, -4);
  cg.addColorStop(0, '#7a4aa6');
  cg.addColorStop(1, '#2a1838');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.ellipse(0, -12, 17, 8, 0, 0, TAU);
  ctx.fill();
  // placas do casco
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  for (const px of [-8, 0, 8]) {
    ctx.beginPath();
    ctx.arc(px, -12, 7, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(-2, -15, 11, 3, 0, Math.PI, TAU);
  ctx.stroke();
  ctx.fillStyle = '#ff5adc';
  ctx.beginPath();
  ctx.arc(13, -13, 2.5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#d9c3ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(15, -9);
  ctx.lineTo(21, -6);
  ctx.stroke();
  ctx.restore();
}
export function drawTurret(ctx, a, time, color) {
  ctx.save();
  ctx.translate(a.x, a.y);
  const ceiling = a.ceiling;
  if (ceiling) ctx.scale(1, -1), ctx.translate(0, a.h);
  const base = a.kind === 'deploy_turret' ? '#3d4352' : '#2d1d44';
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(14, 0);
  ctx.lineTo(8, -12);
  ctx.lineTo(-8, -12);
  ctx.fill();
  ctx.translate(0, -(a.gunY && !ceiling ? a.gunY : 16));
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, TAU);
  ctx.fill();
  ctx.rotate(ceiling ? -a.aim : a.aim);
  ctx.fillStyle = '#20232b';
  ctx.fillRect(0, -2.5, 22, 5);
  if (a.anim?.fire > 0) {
    ctx.fillStyle = '#ffe08a';
    ctx.fillRect(22, -3, 5, 6);
  }
  ctx.restore();
  if (a.kind === 'deploy_turret' && a.life < 3 && Math.floor(time * 6) % 2) {
    ctx.fillStyle = '#ff5a5a';
    ctx.fillRect(a.x - 2, a.y - 34, 4, 4);
  }
}
export function drawProp(ctx, a, time) {
  ctx.save();
  ctx.translate(a.x, a.y);
  const w = a.w,
    h = a.h;
  if (a.look === 'extrator') {
    ctx.fillStyle = '#2d1d44';
    rr(ctx, -w / 2, -h, w, h, 6);
    ctx.fill();
    ctx.fillStyle = '#0d2a33';
    rr(ctx, -w / 2 + 10, -h + 12, w - 20, h - 40, 6);
    ctx.fill();
    const level = 0.35 + 0.3 * (0.5 + 0.5 * Math.sin(time * 1.3));
    ctx.fillStyle = '#5ff2ff';
    ctx.shadowColor = '#5ff2ff';
    ctx.shadowBlur = 14;
    ctx.fillRect(-w / 2 + 13, -40 - (h - 52) * level, w - 26, (h - 52) * level);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#4d2f6e';
    ctx.fillRect(-8, -h - 26, 16, 26);
    ctx.fillStyle = '#ff5adc';
    ctx.fillRect(-w / 2 + 6, -18, 8, 6);
  } else if (a.look === 'conduto') {
    ctx.fillStyle = '#26153a';
    ctx.fillRect(-w / 2 + 8, -h, w - 16, h);
    for (let i = 0; i < 4; i++) {
      const y = -20 - ((i * 26 + time * 40) % (h - 24));
      ctx.strokeStyle = '#c35cff';
      ctx.shadowColor = '#c35cff';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, y, w / 2, 6, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ff5adc';
    ctx.beginPath();
    ctx.arc(0, -h + 10, 9, 0, TAU);
    ctx.fill();
  } else if (a.look === 'nave_resgate') {
    ctx.fillStyle = '#c9ced8';
    ctx.beginPath();
    ctx.ellipse(0, -h / 2, w / 2, h / 2.4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#6b7385';
    ctx.fillRect(-w / 2 + 10, -14, w - 20, 10);
    ctx.fillStyle = '#7fd4ff';
    rr(ctx, w / 2 - 46, -h + 16, 30, 14, 6);
    ctx.fill();
    ctx.fillStyle = '#ffb03a';
    ctx.fillRect(-w / 2 + 20, -h / 2 - 3, w - 60, 6);
    ctx.fillStyle = '#3a3f55';
    ctx.fillRect(-w / 2 + 16, -6, 10, 6);
    ctx.fillRect(w / 2 - 26, -6, 10, 6);
  }
  ctx.restore();
}
export function drawDrill(ctx, a, time) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.scale(a.face || 1, 1);
  const w = a.w,
    h = a.h;
  ctx.fillStyle = '#1b1129';
  rr(ctx, -w / 2, -26, w * 0.8, 26, 10);
  ctx.fill();
  ctx.fillStyle = '#3a2a4e';
  for (let i = 0; i < 7; i++) ctx.fillRect(-w / 2 + 6 + ((i * 20 + time * (a.stunned ? 0 : 60)) % (w * 0.8 - 12)), -20, 8, 14);
  ctx.fillStyle = '#4d2f6e';
  rr(ctx, -w / 2 + 6, -h, w * 0.7, h - 22, 12);
  ctx.fill();
  ctx.fillStyle = a.stunned ? '#ffd27a' : '#ff5adc';
  ctx.shadowColor = ctx.fillStyle;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(w * 0.05, -h + 30, 10, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  // broca
  ctx.save();
  ctx.translate(w * 0.28, -h / 2 + 4);
  ctx.fillStyle = '#9aa3b5';
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.lineTo(w * 0.25, 0);
  ctx.lineTo(0, 30);
  ctx.fill();
  ctx.strokeStyle = '#5a6070';
  ctx.lineWidth = 3;
  const spin = (time * (a.stunned ? 2 : 14)) % 1;
  for (let i = 0; i < 4; i++) {
    const x = ((i + spin) / 4) * w * 0.22;
    ctx.beginPath();
    ctx.moveTo(x, -30 + (x / (w * 0.25)) * 30);
    ctx.lineTo(x + 8, 30 - ((x + 8) / (w * 0.25)) * 30);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}
export function drawCore(ctx, a, time) {
  const cx = a.x,
    cy = a.y - a.h / 2,
    r = a.w / 2,
    pulse = 1 + Math.sin(time * 3) * 0.04;
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 6; i++) {
    const ang = time * 0.5 + (i / 6) * TAU;
    ctx.strokeStyle = 'rgba(195,92,255,0.6)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * r * 0.8, Math.sin(ang) * r * 0.8);
    ctx.quadraticCurveTo(Math.cos(ang + 0.4) * r * 1.4, Math.sin(ang + 0.4) * r * 1.4, Math.cos(ang + 0.2) * r * 1.6, Math.sin(ang + 0.2) * r * 1.6 + Math.sin(time * 2 + i) * 10);
    ctx.stroke();
  }
  const g = ctx.createRadialGradient(0, 0, 4, 0, 0, r * pulse);
  g.addColorStop(0, '#ffb3f0');
  g.addColorStop(0.4, '#b23fd6');
  g.addColorStop(1, '#2d1d44');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r * pulse, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#160c22';
  ctx.beginPath();
  ctx.ellipse(Math.cos(a.aim || 0) * 16, Math.sin(a.aim || 0) * 16, 22, 30, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ff5adc';
  ctx.shadowColor = '#ff5adc';
  ctx.shadowBlur = 20;
  ctx.beginPath();
  ctx.arc(Math.cos(a.aim || 0) * 20, Math.sin(a.aim || 0) * 20, 9, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
  const bm = a.beam;
  if (bm) {
    ctx.save();
    ctx.lineCap = 'round';
    if (bm.stage === 'tele') {
      ctx.strokeStyle = 'rgba(255,90,90,0.6)';
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 2;
    } else {
      ctx.strokeStyle = '#ff9bf0';
      ctx.shadowColor = '#ff5adc';
      ctx.shadowBlur = 24;
      ctx.lineWidth = 16 + Math.sin(time * 40) * 3;
    }
    ctx.beginPath();
    ctx.moveTo(bm.x0, bm.y0);
    ctx.lineTo(bm.x1, bm.y1);
    ctx.stroke();
    ctx.restore();
  }
}

/* ---------- caixas e projéteis ---------- */
export function drawPickup(ctx, p, time) {
  const y = p.y - 14 + Math.sin(time * 3 + p.id) * 3;
  ctx.save();
  ctx.translate(p.x, y);
  if (p.kind === 'hs' || p.kind === 'as') {
    ctx.fillStyle = p.kind === 'hs' ? '#5aff9a' : '#ffd24a';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, 4, 5, 0, TAU);
    ctx.fill();
  } else if (p.kind === 'h') {
    ctx.fillStyle = '#e9f2f5';
    rr(ctx, -11, -9, 22, 18, 4);
    ctx.fill();
    ctx.fillStyle = '#2fbf6a';
    ctx.fillRect(-3, -6, 6, 12);
    ctx.fillRect(-7, -2, 14, 4);
  } else {
    ctx.fillStyle = '#4a5a3a';
    rr(ctx, -12, -8, 24, 16, 3);
    ctx.fill();
    ctx.fillStyle = '#ffd24a';
    for (let i = 0; i < 4; i++) ctx.fillRect(-9 + i * 5, -12, 3, 7);
  }
  ctx.restore();
}

export function drawProjectile(ctx, p, time) {
  const def = p.def,
    sp = Math.hypot(p.vx, p.vy) || 1,
    dx = p.vx / sp,
    dy = p.vy / sp;
  switch (def.kind) {
    case 'bullet':
    case 'nail': {
      // traçante: rastro que some para trás, com o núcleo branco
      const tail = def.kind === 'nail' ? 10 : Math.min(48, 14 + sp * 0.016);
      const gr = ctx.createLinearGradient(p.x - dx * tail, p.y - dy * tail, p.x, p.y);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(1, def.color);
      ctx.strokeStyle = gr;
      ctx.lineCap = 'round';
      ctx.lineWidth = def.size + 1.5 + (def.dmg > 40 ? 1 : 0);
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(p.x - dx * tail, p.y - dy * tail);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, def.size * 0.5);
      ctx.beginPath();
      ctx.moveTo(p.x - dx * tail * 0.35, p.y - dy * tail * 0.35);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      break;
    }
    case 'rail': {
      ctx.strokeStyle = def.color;
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.ox, p.oy);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.globalAlpha = 1;
      break;
    }
    case 'plasma':
    case 'flare': {
      // rastro de energia
      const tl = 22;
      const tg = ctx.createLinearGradient(p.x - dx * tl, p.y - dy * tl, p.x, p.y);
      tg.addColorStop(0, 'rgba(255,255,255,0)');
      tg.addColorStop(1, def.color);
      ctx.strokeStyle = tg;
      ctx.lineWidth = def.size * 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - dx * tl, p.y - dy * tl);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.fillStyle = def.color;
      ctx.shadowColor = def.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(p.x, p.y, def.size, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, def.size * 0.45, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      break;
    }
    case 'rocket': {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(dy, dx));
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(-8, -3);
      ctx.lineTo(-18 - Math.random() * 8, 0);
      ctx.lineTo(-8, 3);
      ctx.fill();
      ctx.fillStyle = '#c9ced8';
      ctx.fillRect(-9, -3, 14, 6);
      ctx.fillStyle = '#d9482b';
      ctx.fillRect(4, -3, 4, 6);
      ctx.restore();
      break;
    }
    case 'grenade':
    case 'mine': {
      ctx.fillStyle = def.kind === 'mine' ? '#3d4352' : '#4a5a3a';
      ctx.beginPath();
      ctx.arc(p.x, p.y - (def.kind === 'mine' && p.rest ? 2 : 0), def.size, 0, TAU);
      ctx.fill();
      const blink = def.kind === 'mine' ? p.age > def.arm && Math.floor(time * 4) % 2 : Math.floor(p.age * (p.life < 0.6 ? 14 : 5)) % 2;
      if (blink) {
        ctx.fillStyle = def.color;
        ctx.fillRect(p.x - 1.5, p.y - def.size - 1, 3, 3);
      }
      break;
    }
    case 'bolt': {
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 3;
      const ang = p.stuck ? p.angle ?? Math.atan2(dy, dx) : Math.atan2(dy, dx);
      if (!p.stuck) p.angle = ang;
      ctx.beginPath();
      ctx.moveTo(p.x - Math.cos(ang) * 14, p.y - Math.sin(ang) * 14);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      if (p.stuck && Math.floor(time * 12) % 2) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      }
      break;
    }
    case 'flame': {
      const k = Math.max(0, p.life / (def.range / def.speed));
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = k > 0.6 ? 'rgba(255,230,150,0.55)' : k > 0.3 ? 'rgba(255,140,40,0.45)' : 'rgba(150,60,30,0.3)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      break;
    }
  }
}
