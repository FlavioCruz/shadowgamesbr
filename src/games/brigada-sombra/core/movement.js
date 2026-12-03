/**
 * Como um soldado anda: aceleração no chão e no ar, pulo com "tempo de coiote" (dá para pular logo
 * depois de sair da beirada) e com memória do aperto, pulo mais baixo soltando o botão, pulo duplo,
 * mochila a jato, agachar (S) e descer pelas plataformas (S + pulo).
 *
 * O mesmo código move o jogador, os bots e o "fantasma" que mede os pulos para a navegação dos bots
 * (core/nav.js): assim, o que o fantasma consegue, os bots conseguem.
 */
import { GRAVITY, moveBody, standingOn } from './physics.js';
import { PLATFORM, SOLID, TILE, cellAt } from './tiles.js';

export const MOVE = {
  accelGround: 2600,
  accelAir: 1500,
  friction: 3200,
  airDrag: 500,
  coyote: 0.09,
  jumpBuffer: 0.1,
  doubleJump: 0.92,
  cutJump: 0.5,
  jetAccel: 3700,
  jetMaxUp: 430,
  jetFuel: 1.25,
  jetRegen: 0.9,
  crouchSpeed: 0.45,
  standH: 46,
  crouchH: 32,
  width: 22
};

const approach = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));

/** Estado de movimento de um corpo novo (pés em x, y). */
export function bodyState(x, y, { w = MOVE.width, h = MOVE.standH } = {}) {
  return { x, y, w, h, standH: h, vx: 0, vy: 0, onGround: false, coyote: 0, jumpBuf: 0, jumpsLeft: 0, jumpHeld: false, fuel: MOVE.jetFuel, jetting: false, crouch: false, dropT: 0, drop: false };
}

function headroom(map, b, h) {
  const r0 = Math.floor((b.y - h + 0.5) / TILE),
    r1 = Math.floor((b.y - 0.5) / TILE),
    c0 = Math.floor((b.x - b.w / 2 + 0.5) / TILE),
    c1 = Math.floor((b.x + b.w / 2 - 0.5) / TILE);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (cellAt(map, c, r) === SOLID) return false;
  return true;
}

/**
 * Um passo de movimento. inp: { left, right, jump (segurando), jumpPressed, down }.
 * opts: { speed, jump, move ('single'|'double'|'jet'), speedMult, jetOk, crouchOk }.
 * Devolve o resultado do moveBody e { jumped, jetting, landed }.
 */
export function stepMovement(map, b, inp, dt, opts) {
  const { speed, jump, move, speedMult = 1, jetOk = true, crouchOk = true } = opts;
  const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  let jumped = false;

  /* agachar (só no chão) e levantar (se couber) */
  const wantCrouch = crouchOk && inp.down && b.onGround && !inp.jumpPressed;
  if (wantCrouch && !b.crouch) {
    b.crouch = true;
    b.h = MOVE.crouchH;
  } else if (!wantCrouch && b.crouch && headroom(map, b, b.standH)) {
    b.crouch = false;
    b.h = b.standH;
  }

  /* andar */
  const max = speed * speedMult * (b.crouch ? MOVE.crouchSpeed : 1),
    rate = dir ? (b.onGround ? MOVE.accelGround : MOVE.accelAir) : b.onGround ? MOVE.friction : MOVE.airDrag;
  // acima da velocidade máxima (empurrão de explosão), perde velocidade devagar no ar
  const over = Math.abs(b.vx) > max && Math.sign(b.vx) === dir;
  b.vx = approach(b.vx, dir * max, over && !b.onGround ? MOVE.airDrag * dt : rate * dt);

  /* pulo */
  if (b.onGround) {
    b.coyote = MOVE.coyote;
    b.jumpsLeft = move === 'double' ? 1 : 0;
    b.fuel = Math.min(MOVE.jetFuel, b.fuel + MOVE.jetRegen * dt);
  } else b.coyote -= dt;
  b.jumpBuf = inp.jumpPressed ? MOVE.jumpBuffer : b.jumpBuf - dt;
  b.dropT -= dt;
  if (inp.down && inp.jumpPressed && b.onGround && standingOn(map, b) === PLATFORM) {
    b.dropT = 0.25;
    b.jumpBuf = 0;
    b.coyote = 0;
  } else if (b.jumpBuf > 0 && b.coyote > 0) {
    b.vy = -jump;
    b.coyote = 0;
    b.jumpBuf = 0;
    b.jumpHeld = true;
    jumped = true;
  } else if (inp.jumpPressed && !b.onGround && b.coyote <= 0 && b.jumpsLeft > 0) {
    b.vy = -jump * MOVE.doubleJump;
    b.jumpsLeft--;
    b.jumpHeld = true;
    jumped = true;
  }
  if (b.jumpHeld && !inp.jump && b.vy < 0) {
    b.vy *= MOVE.cutJump;
    b.jumpHeld = false;
  }
  if (b.vy >= 0) b.jumpHeld = false;
  b.drop = b.dropT > 0;

  /* gravidade e mochila a jato */
  b.vy += GRAVITY * dt;
  b.jetting = false;
  if (move === 'jet' && jetOk && !b.onGround && !jumped && inp.jump && b.fuel > 0 && b.vy > -260) {
    b.vy = Math.max(-MOVE.jetMaxUp, b.vy - MOVE.jetAccel * dt);
    b.fuel -= dt;
    b.jetting = true;
  }

  const res = moveBody(map, b, dt);
  b.onGround = res.ground;
  res.jumped = jumped;
  return res;
}
