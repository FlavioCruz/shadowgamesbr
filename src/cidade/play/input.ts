/**
 * Teclado e rato: teclas carregadas (pelo código físico, para funcionar em AZERTY/QWERTZ), toques de tecla
 * (uma vez por carregar) e o movimento do rato com o ponteiro preso ao jogo.
 */
export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  mouseX = 0;
  mouseY = 0;
  wheel = 0;
  locked = false;
  enabled = false;

  constructor(el: HTMLElement) {

    window.addEventListener('keydown', e => {
      if (!this.enabled) return;
      if ((e.target as HTMLElement)?.closest?.('input, select, textarea')) return;
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', e => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
    el.addEventListener('mousedown', () => {
      if (this.enabled && !this.locked) el.requestPointerLock?.();
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === el;
    });
    window.addEventListener('mousemove', e => {
      if (!this.locked) return;
      this.mouseX += e.movementX;
      this.mouseY += e.movementY;
    });
    el.addEventListener(
      'wheel',
      e => {
        this.wheel += Math.sign(e.deltaY);
        e.preventDefault();
      },
      { passive: false }
    );
  }
  held(...codes: string[]): boolean {
    return codes.some(c => this.down.has(c));
  }
  hit(...codes: string[]): boolean {
    return codes.some(c => this.pressed.has(c));
  }
  /** Eixo -1..1 a partir de duas teclas (ou grupos). */
  axis(neg: readonly string[], pos: readonly string[]): number {
    return (this.held(...pos) ? 1 : 0) - (this.held(...neg) ? 1 : 0);
  }
  /** Fim do frame: esquece os toques e o movimento acumulado. */
  endFrame(): void {
    this.pressed.clear();
    this.mouseX = 0;
    this.mouseY = 0;
    this.wheel = 0;
  }
  release(): void {
    this.down.clear();
    if (this.locked) document.exitPointerLock?.();
  }
}

export const KEY = {
  fwd: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight'],
  jump: ['Space'],
  use: ['KeyF', 'Enter'],
  view: ['KeyV'],
  lookBack: ['KeyC'],
  horn: ['KeyB'],
  map: ['KeyM'],
  time: ['KeyT'],
  weather: ['KeyY'],
  menu: ['Escape', 'KeyP']
} as const;
