/** Estado das teclas, botões de toque e trava do mouse, lido pela simulação a cada quadro. */
export const keys = {};
export const input = {
  digKey: false,
  digMouse: false,
  digTouch: false,
  jumpQ: false,
  joyX: 0,
  joyY: 0,
  locked: false,
  lockFail: false
};
export const isTouch = matchMedia('(pointer:coarse)').matches;
export const digging = () => input.digKey || input.digMouse || input.digTouch;
/** Direção pedida: ix = direita/esquerda, iz = frente/trás (joystick + teclado). */
export function moveAxes() {
  let ix = input.joyX,
    iz = -input.joyY;
  if (keys.KeyW || keys.ArrowUp) iz += 1;
  if (keys.KeyS || keys.ArrowDown) iz -= 1;
  if (keys.KeyD || keys.ArrowRight) ix += 1;
  if (keys.KeyA || keys.ArrowLeft) ix -= 1;
  return [ix, iz];
}
