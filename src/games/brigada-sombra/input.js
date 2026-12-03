/**
 * Os controles: teclado e mouse (mira no cursor), controle (dois analógicos) e toque (dois "analógicos"
 * na tela: o da esquerda anda, o da direita mira e atira; botões para pular, granada, habilidade,
 * recarregar e trocar de arma).
 *
 * sample(soldado) devolve a entrada de um passo da simulação; cada aperto vale uma vez só.
 */
const KEYS = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyW: 'jump',
  ArrowUp: 'jump',
  Space: 'jump',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyR: 'reload',
  KeyQ: 'ability',
  KeyG: 'throw',
  KeyF: 'throw',
  KeyE: 'interact',
  Digit1: 'slot0',
  Digit2: 'slot1',
  KeyX: 'swap',
  Tab: 'board',
  Escape: 'pause',
  KeyP: 'pause'
};
const DEAD = 0.3;

export function createInput({ canvas, renderer, touchRoot }) {
  const down = new Set(),
    pressed = new Set();
  const mouse = { x: innerWidth / 2, y: innerHeight / 2, left: false, right: false, seen: false };
  const pad = { aim: null, move: { x: 0, y: 0 }, buttons: new Set(), active: false };
  const touch = { move: null, aim: null, aimAngle: 0, aiming: false };
  let enabled = false,
    mode = 'mouse',
    lastAimAngle = 0;

  const press = action => {
    if (!down.has(action)) pressed.add(action);
    down.add(action);
  };
  addEventListener('keydown', e => {
    const action = KEYS[e.code];
    if (!action) return;
    if (enabled && (action !== 'pause' || true)) e.preventDefault();
    if (e.repeat) return;
    mode = 'mouse';
    press(action);
  });
  addEventListener('keyup', e => {
    const action = KEYS[e.code];
    if (action) down.delete(action);
  });
  addEventListener('blur', () => {
    down.clear();
    mouse.left = mouse.right = false;
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.seen = true;
    mode = 'mouse';
  });
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse') return;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mode = 'mouse';
    if (e.button === 0) {
      mouse.left = true;
      pressed.add('fire');
    } else if (e.button === 2) pressed.add('throw');
  });
  addEventListener('pointerup', e => {
    if (e.pointerType !== 'mouse') return;
    if (e.button === 0) mouse.left = false;
  });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener(
    'wheel',
    e => {
      if (!enabled) return;
      e.preventDefault();
      if (Math.abs(e.deltaY) > 4) pressed.add('swap');
    },
    { passive: false }
  );

  /* ---------- toque: dois analógicos e botões ---------- */
  if (touchRoot) {
    const stickOf = id => (touch.move?.id === id ? 'move' : touch.aim?.id === id ? 'aim' : null);
    touchRoot.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      const btn = e.target.closest('[data-touch]');
      mode = 'touch';
      if (btn) {
        e.preventDefault();
        press(btn.dataset.touch);
        btn.classList.add('on');
        try {
          btn.setPointerCapture(e.pointerId);
        } catch {}
        btn.onpointerup = btn.onpointercancel = () => {
          down.delete(btn.dataset.touch);
          btn.classList.remove('on');
        };
        return;
      }
      e.preventDefault();
      const left = e.clientX < innerWidth / 2,
        s = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
      if (left && !touch.move) touch.move = s;
      else if (!left && !touch.aim) touch.aim = s;
      try {
        touchRoot.setPointerCapture(e.pointerId);
      } catch {}
      drawSticks();
    });
    touchRoot.addEventListener('pointermove', e => {
      const which = stickOf(e.pointerId);
      if (!which) return;
      touch[which].x = e.clientX;
      touch[which].y = e.clientY;
      drawSticks();
    });
    const end = e => {
      const which = stickOf(e.pointerId);
      if (which) touch[which] = null;
      drawSticks();
    };
    touchRoot.addEventListener('pointerup', end);
    touchRoot.addEventListener('pointercancel', end);
  }
  const RADIUS = 56;
  const stickVec = s => {
    if (!s) return { x: 0, y: 0, len: 0 };
    let x = (s.x - s.x0) / RADIUS,
      y = (s.y - s.y0) / RADIUS;
    const len = Math.hypot(x, y);
    if (len > 1) (x /= len), (y /= len);
    return { x, y, len: Math.min(1, len) };
  };
  function drawSticks() {
    for (const [name, s] of [['move', touch.move], ['aim', touch.aim]]) {
      const el = touchRoot?.querySelector(`.stick.${name}`);
      if (!el) continue;
      el.hidden = !s;
      if (!s) continue;
      el.style.left = s.x0 + 'px';
      el.style.top = s.y0 + 'px';
      const v = stickVec(s);
      el.firstElementChild.style.transform = `translate(${v.x * RADIUS}px, ${v.y * RADIUS}px)`;
    }
  }

  /* ---------- controle ---------- */
  const PAD = { 0: 'jump', 1: 'ability', 2: 'reload', 3: 'swap', 4: 'throw', 5: 'ability', 6: 'throw', 7: 'fire', 9: 'pause', 8: 'board' };
  function pollPad() {
    const pads = navigator.getGamepads?.() || [];
    const p = [...pads].find(Boolean);
    if (!p) return;
    const now = new Set();
    p.buttons.forEach((b, i) => b.pressed && PAD[i] && now.add(PAD[i]));
    for (const a of now) if (!pad.buttons.has(a)) pressed.add(a);
    pad.buttons = now;
    const [mx = 0, my = 0, ax = 0, ay = 0] = p.axes;
    pad.move = { x: Math.abs(mx) > DEAD ? mx : 0, y: Math.abs(my) > DEAD ? my : 0 };
    pad.aim = Math.hypot(ax, ay) > 0.35 ? Math.atan2(ay, ax) : null;
    if (now.size || pad.aim !== null || pad.move.x || pad.move.y) {
      pad.active = true;
      mode = 'pad';
    }
  }

  return {
    get mode() {
      return mode;
    },
    setEnabled(on) {
      enabled = on;
      if (!on) {
        mouse.left = false;
        down.delete('board');
      }
    },
    /** Apertos de interface (pausa, placar), fora da simulação. */
    take(action) {
      const had = pressed.has(action);
      pressed.delete(action);
      return had;
    },
    held: action => down.has(action) || (action === 'board' && pad.buttons.has('board')),
    /** A posição do cursor na tela (para a mira desenhada). */
    cursor: () => (mode === 'mouse' ? { x: mouse.x, y: mouse.y } : null),
    /** A entrada de um passo para o soldado `a`. */
    sample(a) {
      pollPad();
      const tm = stickVec(touch.move),
        ta = stickVec(touch.aim);
      const has = k => down.has(k) || pad.buttons.has(k);
      const was = k => pressed.has(k);
      const inp = {
        left: has('left') || pad.move.x < -0.35 || tm.x < -0.35,
        right: has('right') || pad.move.x > 0.35 || tm.x > 0.35,
        down: has('down') || pad.move.y > 0.6 || tm.y > 0.65,
        jump: has('jump') || tm.y < -0.55,
        jumpPressed: was('jump'),
        fire: mouse.left || pad.buttons.has('fire') || ta.len > 0.45,
        // no toque e no controle, segurar dispara as armas de um tiro por vez no ritmo delas
        firePressed: was('fire') || (mode !== 'mouse' && (ta.len > 0.45 || pad.buttons.has('fire'))),
        throwPressed: was('throw'),
        abilityPressed: was('ability'),
        reloadPressed: was('reload'),
        swapPressed: was('swap'),
        slot: was('slot0') ? 0 : was('slot1') ? 1 : null,
        interact: has('interact'),
        aimX: 0,
        aimY: 0
      };
      if (tm.y < -0.55 && !touch.jumpHeld) inp.jumpPressed = true;
      touch.jumpHeld = tm.y < -0.55;
      touch.aiming = ta.len > 0.45;
      for (const k of ['jump', 'fire', 'throw', 'ability', 'reload', 'swap', 'slot0', 'slot1']) pressed.delete(k);
      if (!enabled || !a) return inp;
      const sy = a.y - a.h * 0.7;
      if (mode === 'mouse' && mouse.seen) {
        const w = renderer.screenToWorld(mouse.x, mouse.y);
        inp.aimX = w.x;
        inp.aimY = w.y;
        lastAimAngle = Math.atan2(w.y - sy, w.x - a.x);
        return inp;
      }
      let angle = lastAimAngle;
      if (mode === 'pad' && pad.aim !== null) angle = pad.aim;
      else if (mode === 'touch' && ta.len > 0.2) angle = Math.atan2(ta.y, ta.x);
      else if (inp.left || inp.right) angle = inp.left ? Math.PI : 0;
      lastAimAngle = angle;
      inp.aimX = a.x + Math.cos(angle) * 320;
      inp.aimY = sy + Math.sin(angle) * 320;
      return inp;
    }
  };
}
