/**
 * Tiros: um gatilho com cadência e a rajada que sai dos canhões da nave (as posições dos canhões
 * vêm do desenho, girando com ela). Tiro com `pierce` atravessa essa quantidade de naves destruídas.
 */
import { heading, rotatePoint } from './math.js';
import { removeDead } from './entities.js';

/** Gatilho com cadência: pull() só dispara se já passou o intervalo desde o último tiro. */
export function createTrigger(shotsPerSecond) {
  let cooldown = 0;
  return {
    update(dt) {
      cooldown = Math.max(0, cooldown - dt);
    },
    pull() {
      if (cooldown > 0) return false;
      cooldown = 1 / shotsPerSecond;
      return true;
    },
    reset: () => (cooldown = 0)
  };
}

/**
 * Uma bala por canhão de `shooter` ({ x, y, angle, r, design }). `inherit` soma a velocidade da nave
 * (no Asteroids o tiro sai com o embalo da nave).
 */
export function fireVolley(shooter, { speed, damage = 1, pierce = 0, life = 2, radius = 3, color, owner, inherit = 0 }) {
  return shooter.design.guns.map(([gunX, gunY, spread = 0]) => {
    const muzzle = rotatePoint(gunX * shooter.r, gunY * shooter.r, shooter.angle),
      direction = heading(shooter.angle + spread);
    return {
      x: shooter.x + muzzle.x,
      y: shooter.y + muzzle.y,
      vx: direction.x * speed + (shooter.vx || 0) * inherit,
      vy: direction.y * speed + (shooter.vy || 0) * inherit,
      r: radius,
      damage,
      pierce,
      life,
      owner,
      color
    };
  });
}

/** Uma bala só, de (x, y) na direção `angle` (tiros inimigos). */
export function shootAt({ x, y }, angle, { speed, radius = 3.5, life = 4, color, owner = 'enemy' }) {
  const direction = heading(angle);
  return { x, y, vx: direction.x * speed, vy: direction.y * speed, r: radius, damage: 1, pierce: 0, life, owner, color };
}

export function updateBullets(bullets, dt) {
  for (const bullet of bullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    if ((bullet.life -= dt) <= 0) bullet.dead = true;
  }
  removeDead(bullets);
}

/**
 * O tiro acerta um alvo com `hp`: tira vida e decide se o tiro continua (atravessa) ou acaba.
 * Devolve true se o alvo foi destruído.
 */
export function hitTarget(bullet, target) {
  target.hp -= bullet.damage;
  const destroyed = target.hp <= 0;
  if (destroyed && bullet.pierce > 0) bullet.pierce--;
  else bullet.dead = true;
  return destroyed;
}

/** Tiros como riscos de luz no sentido do movimento. */
export function drawBullets(ctx, bullets) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const bullet of bullets) {
    const speed = Math.hypot(bullet.vx, bullet.vy) || 1,
      tail = Math.min(18, bullet.r * 4);
    ctx.strokeStyle = bullet.color;
    ctx.lineWidth = bullet.r * 1.4;
    ctx.beginPath();
    ctx.moveTo(bullet.x - (bullet.vx / speed) * tail, bullet.y - (bullet.vy / speed) * tail);
    ctx.lineTo(bullet.x, bullet.y);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bullet.x - 1, bullet.y - 1, 2, 2);
  }
  ctx.restore();
}
