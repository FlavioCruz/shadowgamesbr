/**
 * Efeitos que não mexem nas regras: faíscas e estilhaços das explosões, pontos que sobem do lugar do
 * acerto, tremor da tela e o céu estrelado ao fundo.
 */
import { TAU, createRng } from './math.js';

const REDUCED_MOTION = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* ---------- partículas ---------- */
export function createParticles(limit = 900) {
  const list = [];

  /** Explosão: `count` partículas saindo de (x, y). kind 'spark' (ponto) ou 'shard' (risco girando). */
  function burst(x, y, { count = 18, speed = 160, colors = ['#ffffff'], life = 0.7, size = 2, kind = 'spark', vx = 0, vy = 0 } = {}) {
    for (let i = 0; i < count && list.length < limit; i++) {
      const angle = Math.random() * TAU,
        velocity = speed * (0.25 + 0.75 * Math.random());
      list.push({
        x,
        y,
        vx: vx + Math.sin(angle) * velocity,
        vy: vy - Math.cos(angle) * velocity,
        age: 0,
        life: life * (0.5 + 0.5 * Math.random()),
        size: size * (0.6 + 0.8 * Math.random()),
        color: colors[i % colors.length],
        kind,
        spin: (Math.random() - 0.5) * 14,
        angle
      });
    }
  }

  /** Explosão de nave: estilhaços nas cores do casco e faíscas no brilho dela. */
  function explode(x, y, design, radius, { vx = 0, vy = 0 } = {}) {
    const hull = design.parts.map(part => part.fill);
    burst(x, y, { count: Math.round(6 + radius * 0.6), speed: radius * 7, colors: hull, life: 1, size: radius * 0.35, kind: 'shard', vx, vy });
    burst(x, y, { count: Math.round(14 + radius), speed: radius * 11, colors: [design.glow, '#ffffff', design.flame[1]], life: 0.7, size: 2.4, vx, vy });
  }

  function update(dt) {
    let kept = 0;
    for (const p of list) {
      p.age += dt;
      if (p.age >= p.life) continue;
      const drag = 1 - Math.min(1, dt * 1.6);
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      list[kept++] = p;
    }
    list.length = kept;
  }

  function draw(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of list) {
      ctx.globalAlpha = 1 - p.age / p.life;
      if (p.kind === 'shard') drawShard(ctx, p);
      else {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    ctx.restore();
  }

  function drawShard(ctx, p) {
    const dx = Math.sin(p.angle) * p.size,
      dy = Math.cos(p.angle) * p.size;
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x - dx, p.y - dy);
    ctx.lineTo(p.x + dx, p.y + dy);
    ctx.stroke();
  }

  return { burst, explode, update, draw, clear: () => (list.length = 0), get count() {
    return list.length;
  } };
}

/* ---------- pontos que sobem ("+150") ---------- */
export function createPopups() {
  const list = [];
  return {
    add(x, y, text, color = '#ffe08a') {
      list.push({ x, y, text, color, age: 0 });
    },
    update(dt) {
      for (const p of list) {
        p.age += dt;
        p.y -= 34 * dt;
      }
      for (let i = list.length - 1; i >= 0; i--) if (list[i].age > 0.9) list.splice(i, 1);
    },
    draw(ctx) {
      ctx.save();
      ctx.font = '10px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      for (const p of list) {
        ctx.globalAlpha = 1 - p.age / 0.9;
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      }
      ctx.restore();
    },
    clear: () => (list.length = 0)
  };
}

/* ---------- tremor da tela ---------- */
export function createShake() {
  let strength = 0;
  return {
    add(amount) {
      if (!REDUCED_MOTION) strength = Math.min(14, strength + amount);
    },
    update(dt) {
      strength = Math.max(0, strength - dt * 30);
    },
    /** Desloca o desenho (chamar entre ctx.save/restore). */
    apply(ctx) {
      if (strength > 0) ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
    }
  };
}

/* ---------- céu estrelado ---------- */
const STAR_LAYERS = [
  { share: 0.55, speed: 0.25, size: 1, alpha: 0.45 },
  { share: 0.3, speed: 0.55, size: 1.5, alpha: 0.7 },
  { share: 0.15, speed: 1, size: 2, alpha: 1 }
];
/**
 * Estrelas em três camadas (as de perto passam mais rápido). update recebe o quanto o "céu" andou
 * (dx, dy em unidades da tela), para rolar junto com o jogo.
 */
export function createStarfield({ count = 140, seed = 7 } = {}) {
  const rng = createRng(seed);
  const stars = [];
  for (const layer of STAR_LAYERS)
    for (let i = 0; i < Math.round(count * layer.share); i++) stars.push({ u: rng(), v: rng(), twinkle: rng() * TAU, layer });

  return {
    scroll(dx, dy, view) {
      for (const s of stars) {
        s.u = (((s.u + (dx * s.layer.speed) / view.width) % 1) + 1) % 1;
        s.v = (((s.v + (dy * s.layer.speed) / view.height) % 1) + 1) % 1;
      }
    },
    draw(ctx, view, time) {
      ctx.save();
      for (const s of stars) {
        ctx.globalAlpha = s.layer.alpha * (0.75 + 0.25 * Math.sin(time * 2 + s.twinkle));
        ctx.fillStyle = s.layer.size > 1.6 ? '#dff3ff' : '#9fb4d8';
        ctx.fillRect(s.u * view.width, s.v * view.height, s.layer.size, s.layer.size);
      }
      ctx.restore();
    }
  };
}
