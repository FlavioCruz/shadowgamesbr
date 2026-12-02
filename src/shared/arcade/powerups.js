/**
 * Cápsulas de bônus que os inimigos deixam cair: armas por um tempo (tiro duplo, tiro triplo, canhão e
 * torpedos), tiro rápido, escudo e vida extra. O caça pega passando por cima.
 */
import { localize } from './i18n.js';
import { pickWeighted } from './math.js';

/**
 * Armas especiais. guns: canhões em raios da nave [x, y, desvio do ângulo]; rate: multiplica a cadência
 * do caça (ou fixedRate: tiros/s fixos); damage, pierce e radius do tiro; speed e life multiplicam os do
 * jogo; homing: giro do torpedo atrás do alvo (rad/s); splash: raio da explosão do torpedo.
 */
export const WEAPONS = {
  duplo: { name: 'Tiro duplo', guns: [[-0.55, -0.85, 0], [0.55, -0.85, 0]], rate: 1.15, damage: 1 },
  triplo: { name: 'Tiro triplo', guns: [[0, -0.95, -0.22], [0, -1, 0], [0, -0.95, 0.22]], rate: 0.95, damage: 1 },
  canhao: { name: 'Canhão', guns: [[0, -1, 0]], fixedRate: 2.4, damage: 5, pierce: 2, radius: 6.5, speed: 0.85, sound: 'heavyShoot' },
  torpedo: { name: 'Torpedos', guns: [[-0.65, -0.3, -0.35], [0.65, -0.3, 0.35]], fixedRate: 1.7, damage: 3, splash: 48, homing: 5, radius: 5, speed: 0.6, life: 1.8, sound: 'torpedo' }
};

/** Os bônus: letra e cor da cápsula, peso no sorteio e o que fazem (kind). */
export const POWERUPS = {
  duplo: { kind: 'weapon', label: '2', color: '#5ff2ff', weight: 22 },
  triplo: { kind: 'weapon', label: '3', color: '#7dff9a', weight: 18 },
  canhao: { kind: 'weapon', label: 'C', color: '#ff9a3d', weight: 14 },
  torpedo: { kind: 'weapon', label: 'T', color: '#ff3d8b', weight: 12 },
  rapido: { kind: 'rapid', label: 'R', color: '#ffd84a', weight: 14, name: 'Tiro rápido' },
  escudo: { kind: 'shield', label: '◈', color: '#9fe8ff', weight: 14, name: 'Escudo' },
  vida: { kind: 'life', label: '+1', color: '#ff5a6e', weight: 6, name: 'Vida extra' }
};
localize(WEAPONS, ['name']);
localize(POWERUPS, ['name']);

export const POWER_SECONDS = 18; // duração de uma arma especial ou do tiro rápido
export const RAPID_FIRE = 1.8; // cadência com o tiro rápido
const CAPSULE_RADIUS = 12;
const BLINK_BEFORE_END = 3; // s piscando antes de sumir

export const powerupName = type => POWERUPS[type].name || WEAPONS[type].name;
export const rollPowerup = rng => pickWeighted(rng, Object.fromEntries(Object.entries(POWERUPS).map(([type, p]) => [type, p.weight])));

/** Cápsula na posição (x, y), andando com (vx, vy) e sumindo depois de `life` segundos. */
export const createCapsule = (type, x, y, { vx = 0, vy = 0, life = Infinity } = {}) => ({ type, x, y, vx, vy, r: CAPSULE_RADIUS, age: 0, life });

export function updateCapsules(capsules, dt) {
  for (const capsule of capsules) {
    capsule.x += capsule.vx * dt;
    capsule.y += capsule.vy * dt;
    if ((capsule.age += dt) >= capsule.life) capsule.dead = true;
  }
}

/** Cápsula hexagonal com a letra do bônus, pulsando; pisca quando está para sumir. */
export function drawCapsule(ctx, capsule, time) {
  const left = capsule.life - capsule.age;
  if (left < BLINK_BEFORE_END && Math.floor(time * 8) % 2) return;
  const { color, label } = POWERUPS[capsule.type],
    pulse = 1 + 0.08 * Math.sin(time * 6 + capsule.x);
  ctx.save();
  ctx.translate(capsule.x, capsule.y);
  ctx.scale(pulse, pulse);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    ctx.lineTo(Math.cos(a) * capsule.r, Math.sin(a) * capsule.r);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(8, 10, 26, 0.85)';
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = color;
  ctx.font = `${label.length > 1 ? 8 : 10}px "Press Start 2P", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 1);
  ctx.restore();
}
