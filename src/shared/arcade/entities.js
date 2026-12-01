/**
 * Ajudantes para as coisas do jogo (naves, tiros, rochas). Toda coisa tem x, y e r (raio de colisão);
 * as que se movem têm vx e vy; a que acabou fica com `dead = true` e sai da lista no fim do passo.
 */
import { wrap } from './math.js';

export const overlaps = (a, b) => {
  const reach = a.r + b.r;
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < reach * reach;
};

/** Chama onHit(a, b) para cada par vivo que se toca entre duas listas. */
export function forEachHit(listA, listB, onHit) {
  for (const a of listA) {
    if (a.dead) continue;
    for (const b of listB) {
      if (b.dead || !overlaps(a, b)) continue;
      onHit(a, b);
      if (a.dead) break;
    }
  }
}

/** Tira da lista, sem criar outra, o que está com `dead`. */
export function removeDead(list) {
  let kept = 0;
  for (const item of list) if (!item.dead) list[kept++] = item;
  list.length = kept;
  return list;
}

export function move(entity, dt) {
  entity.x += entity.vx * dt;
  entity.y += entity.vy * dt;
}

/** Mundo que dá a volta: quem sai por uma borda entra pela outra. */
export function wrapInside(entity, width, height) {
  entity.x = wrap(entity.x, width);
  entity.y = wrap(entity.y, height);
}

export const isOutside = (entity, { left, top, right, bottom }, margin = 0) =>
  entity.x < left - margin || entity.x > right + margin || entity.y < top - margin || entity.y > bottom + margin;

/**
 * Num mundo que dá a volta, desenha também a cópia do outro lado quando a coisa está cruzando a borda
 * (senão ela "pisca" ao atravessar).
 */
export function forEachWrappedCopy(entity, width, height, draw) {
  const reach = entity.r * 1.5;
  const xs = [entity.x],
    ys = [entity.y];
  if (entity.x < reach) xs.push(entity.x + width);
  if (entity.x > width - reach) xs.push(entity.x - width);
  if (entity.y < reach) ys.push(entity.y + height);
  if (entity.y > height - reach) ys.push(entity.y - height);
  for (const x of xs) for (const y of ys) draw(x, y);
}
