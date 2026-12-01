/**
 * Tiros: um gatilho com cadência e a rajada que sai dos canhões da nave (as posições dos canhões
 * vêm do desenho ou da arma especial, girando com a nave). Tiro com `pierce` atravessa essa quantidade
 * de naves destruídas; torpedo (`homing`) persegue o alvo mais perto e explode numa área (`splash`).
 */
import { heading, rotatePoint, angleDelta, clamp } from './math.js';
import { removeDead } from './entities.js';

/** Gatilho com cadência: pull(tiros/s) só dispara se já passou o intervalo desde o último tiro. */
export function createTrigger(shotsPerSecond) {
  let cooldown = 0;
  return {
    update(dt) {
      cooldown = Math.max(0, cooldown - dt);
    },
    pull(rate = shotsPerSecond) {
      if (cooldown > 0) return false;
      cooldown = 1 / rate;
      return true;
    },
    reset: () => (cooldown = 0)
  };
}

/**
 * Uma bala por canhão de `shooter` ({ x, y, angle, r, design }); `guns` troca os canhões do desenho
 * (arma especial). `inherit` soma a velocidade da nave (no Asteroids o tiro sai com o embalo dela).
 */
export function fireVolley(shooter, { speed, guns = shooter.design.guns, damage = 1, pierce = 0, life = 2, radius = 3, color, owner, inherit = 0, homing = 0, splash = 0 }) {
  return guns.map(([gunX, gunY, spread = 0]) => {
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
      color,
      homing,
      splash
    };
  });
}

/** Uma bala só, de (x, y) na direção `angle` (tiros inimigos). */
export function shootAt({ x, y }, angle, { speed, radius = 3.5, life = 4, color, owner = 'enemy' }) {
  const direction = heading(angle);
  return { x, y, vx: direction.x * speed, vy: direction.y * speed, r: radius, damage: 1, pierce: 0, life, owner, color, homing: 0, splash: 0 };
}

/** Move os tiros; os torpedos viram na direção do alvo vivo mais perto de `targets`. */
export function updateBullets(bullets, dt, targets = []) {
  for (const bullet of bullets) {
    if (bullet.homing) steer(bullet, dt, targets);
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    if ((bullet.life -= dt) <= 0) bullet.dead = true;
  }
  removeDead(bullets);
}

function steer(bullet, dt, targets) {
  let nearest = null,
    best = Infinity;
  for (const target of targets) {
    if (target.dead) continue;
    const d = (target.x - bullet.x) ** 2 + (target.y - bullet.y) ** 2;
    if (d < best) [best, nearest] = [d, target];
  }
  if (!nearest) return;
  const speed = Math.hypot(bullet.vx, bullet.vy),
    current = Math.atan2(bullet.vx, -bullet.vy),
    wanted = Math.atan2(nearest.x - bullet.x, -(nearest.y - bullet.y)),
    angle = current + clamp(angleDelta(current, wanted), -bullet.homing * dt, bullet.homing * dt),
    direction = heading(angle);
  bullet.vx = direction.x * speed;
  bullet.vy = direction.y * speed;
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

/** Explosão de torpedo: dano em todos os alvos dentro do raio. Devolve os destruídos. */
export function blastArea(x, y, radius, damage, targets) {
  const destroyed = [];
  for (const target of targets) {
    if (target.dead || (target.x - x) ** 2 + (target.y - y) ** 2 > (radius + target.r) ** 2) continue;
    target.hp -= damage;
    if (target.hp <= 0) destroyed.push(target);
  }
  return destroyed;
}

/** Tiros como riscos de luz no sentido do movimento (torpedos: uma cabeça brilhante com rastro). */
export function drawBullets(ctx, bullets) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const bullet of bullets) {
    const speed = Math.hypot(bullet.vx, bullet.vy) || 1,
      tail = bullet.homing ? 22 : Math.min(18, bullet.r * 4);
    ctx.strokeStyle = bullet.color;
    ctx.lineWidth = bullet.r * (bullet.homing ? 0.9 : 1.4);
    ctx.beginPath();
    ctx.moveTo(bullet.x - (bullet.vx / speed) * tail, bullet.y - (bullet.vy / speed) * tail);
    ctx.lineTo(bullet.x, bullet.y);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    const head = bullet.homing ? 4 : 2;
    ctx.fillRect(bullet.x - head / 2, bullet.y - head / 2, head, head);
  }
  ctx.restore();
}
