/**
 * Partículas e efeitos: clarão do cano, cápsulas, faíscas de impacto, explosões (com onda e fumaça),
 * raios do arco elétrico, chamas, jato da mochila, poeira, ácido e os pedaços de quem morre.
 * Mesma interface que world.fx espera; desenha no espaço do mundo (o renderer aplica a câmera).
 */
const MAX = 900;

export function createFx() {
  const parts = [],
    rings = [],
    arcs = [],
    flashes = [];
  const add = p => {
    if (parts.length < MAX) parts.push(p);
  };
  const rand = (a, b) => a + Math.random() * (b - a);

  const fx = {
    muzzle(x, y, angle, def) {
      flashes.push({ x, y, angle, life: 0.05, max: 0.05, size: Math.min(26, 8 + def.dmg * def.pellets * 0.25), color: def.color });
      if (def.kind === 'flame') return;
      for (let i = 0; i < 3; i++) add({ x, y, vx: Math.cos(angle) * rand(80, 220) + rand(-40, 40), vy: Math.sin(angle) * rand(80, 220) + rand(-40, 40), life: 0.12, max: 0.12, size: 2, color: '#fff2c8', grav: 0, glow: true });
    },
    shell(x, y, face) {
      add({ x, y, vx: -face * rand(60, 140), vy: rand(-260, -160), life: 0.9, max: 0.9, size: 2, color: '#d8b245', grav: 1400, bounce: true, rot: 0 });
    },
    impact(x, y, nx, ny, color, kind) {
      const n = kind === 'shield' ? 6 : 5;
      for (let i = 0; i < n; i++) add({ x, y, vx: nx * rand(60, 220) + rand(-120, 120), vy: ny * rand(60, 220) + rand(-140, 60), life: rand(0.15, 0.35), max: 0.35, size: rand(1.5, 2.5), color: kind === 'shield' ? '#9fe6ff' : color, grav: 600, glow: true });
      add({ x, y, vx: 0, vy: -20, life: 0.4, max: 0.4, size: 5, color: 'rgba(160,160,170,0.5)', grav: 0, smoke: true });
    },
    hit(x, y, angle, a) {
      const color = a.kind === 'soldier' ? (a.team === 2 ? '#ff5adc' : '#ff9b6a') : a.mech ? '#ffd27a' : '#ff5adc';
      for (let i = 0; i < 6; i++) add({ x, y, vx: Math.cos(angle) * rand(40, 200) + rand(-90, 90), vy: Math.sin(angle) * rand(40, 200) + rand(-160, 40), life: rand(0.2, 0.45), max: 0.45, size: rand(1.5, 3), color, grav: 900, glow: a.mech });
    },
    explosion(x, y, radius, color, emp) {
      rings.push({ x, y, r: 6, max: radius, life: 0.35, maxLife: 0.35, color: emp ? '#9fe6ff' : '#ffd27a' });
      // bola de fogo (camadas que crescem e escurecem) e destroços que giram
      for (let i = 0; i < 5; i++) add({ x: x + rand(-radius, radius) * 0.25, y: y + rand(-radius, radius) * 0.25, vx: rand(-40, 40), vy: rand(-90, -20), life: rand(0.35, 0.6), max: 0.6, size: radius * rand(0.35, 0.6), color: emp ? '#9fe6ff' : '#ff9a3a', grav: -60, fire: true });
      if (!emp) for (let i = 0; i < Math.min(14, 4 + radius / 10); i++) add({ x, y, vx: rand(-1, 1) * radius * 3, vy: rand(-radius * 4, -radius), life: rand(0.6, 1.2), max: 1.2, size: rand(2, 5), color: '#2a2420', grav: 1100, chunk: true, rot: rand(0, 6), spin: rand(-12, 12) });
      flashes.push({ x, y, angle: 0, life: 0.12, max: 0.12, size: radius * 0.9, color: emp ? '#9fe6ff' : '#fff0c0', round: true });
      const n = Math.min(40, 10 + radius / 4);
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2),
          s = rand(80, radius * 4);
        add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: rand(0.25, 0.6), max: 0.6, size: rand(2, 4), color: emp ? '#bff0ff' : i % 3 ? '#ffb347' : '#ffe9a8', grav: 500, glow: true });
      }
      for (let i = 0; i < n / 2; i++) {
        const a = rand(0, Math.PI * 2),
          s = rand(20, radius * 1.2);
        add({ x: x + Math.cos(a) * radius * 0.2, y: y + Math.sin(a) * radius * 0.2, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: rand(0.6, 1.3), max: 1.3, size: rand(8, 16), color: 'rgba(70,64,72,0.55)', grav: -40, smoke: true });
      }
    },
    arc(points, color) {
      arcs.push({ points, life: 0.07, color });
    },
    /** O rastro do trilho, que some devagar. */
    beam(x0, y0, x1, y1, color) {
      arcs.push({ points: [[x0, y0], [x1, y1]], life: 0.25, max: 0.25, color, straight: true });
    },
    death(a) {
      const color = a.kind === 'soldier' ? '#ffb38a' : a.mech ? '#ffd27a' : '#ff5adc',
        n = a.boss ? 60 : 18;
      if (a.mech || a.boss || a.kind === 'deploy_turret' || a.kind === 'prop') fx.explosion(a.x, a.y - a.h / 2, Math.max(60, Math.min(220, a.w * 1.2)), '#ffb347');
      for (let i = 0; i < n; i++) add({ x: a.x + rand(-a.w / 2, a.w / 2), y: a.y - rand(0, a.h), vx: rand(-260, 260), vy: rand(-420, -80), life: rand(0.5, 1.1), max: 1.1, size: rand(2, 4.5), color, grav: 1200, glow: a.team === 2 });
    },
    jet(x, y) {
      add({ x, y, vx: rand(-30, 30), vy: rand(160, 300), life: 0.22, max: 0.22, size: rand(3, 5), color: '#ffb347', grav: 0, glow: true, shrink: true });
    },
    dust(x, y, power) {
      for (let i = 0; i < Math.min(10, power / 90); i++) add({ x: x + rand(-10, 10), y, vx: rand(-140, 140), vy: rand(-60, -10), life: 0.45, max: 0.45, size: rand(3, 6), color: 'rgba(200,190,170,0.45)', grav: 0, smoke: true });
    },
    flame(x, y) {
      add({ x, y, vx: rand(-20, 20), vy: rand(-90, -40), life: 0.35, max: 0.35, size: rand(3, 6), color: '#ff8a2a', grav: 0, glow: true, shrink: true });
    },
    acid(x, y) {
      add({ x: x + rand(-8, 8), y: y - 4, vx: rand(-40, 40), vy: rand(-160, -60), life: 0.4, max: 0.4, size: 2.5, color: '#9cff5a', grav: 700, glow: true });
    },
    update(dt) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life -= dt;
        if (p.life <= 0) {
          parts.splice(i, 1);
          continue;
        }
        p.vy += (p.grav || 0) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.smoke) (p.vx *= 1 - dt * 1.5), (p.size += dt * 10);
        if (p.fire) p.size *= 1 + dt * 0.8;
        if (p.chunk) p.rot += p.spin * dt;
      }
      for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].life -= dt) <= 0) rings.splice(i, 1);
      for (let i = arcs.length - 1; i >= 0; i--) if ((arcs[i].life -= dt) <= 0) arcs.splice(i, 1);
      for (let i = flashes.length - 1; i >= 0; i--) if ((flashes[i].life -= dt) <= 0) flashes.splice(i, 1);
    },
    /** Desenha (ctx já com a câmera aplicada). */
    draw(ctx) {
      // fumaça: bolas macias (degradê) que crescem e somem
      for (const p of parts) {
        if (!p.smoke) continue;
        const k = Math.max(0, p.life / p.max);
        const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
        gr.addColorStop(0, p.color);
        gr.addColorStop(1, 'rgba(60,56,60,0)');
        ctx.globalAlpha = k;
        ctx.fillStyle = gr;
        ctx.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
      }
      // destroços (sólidos, girando) e cápsulas
      ctx.globalAlpha = 1;
      for (const p of parts) {
        if (!p.chunk && !p.bounce) continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || Math.atan2(p.vy, p.vx));
        ctx.globalAlpha = Math.min(1, (p.life / p.max) * 3);
        ctx.fillStyle = p.color;
        if (p.bounce) {
          ctx.fillRect(-2, -1, 4, 2);
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.fillRect(-2, -1, 4, 0.7);
        } else ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'lighter';
      // bola de fogo
      for (const p of parts) {
        if (!p.fire) continue;
        const k = Math.max(0, p.life / p.max);
        const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
        gr.addColorStop(0, `rgba(255,240,200,${0.9 * k})`);
        gr.addColorStop(0.35, `rgba(255,150,50,${0.7 * k})`);
        gr.addColorStop(1, 'rgba(120,30,10,0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = gr;
        ctx.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
      }
      // faíscas: risco na direção do movimento
      for (const p of parts) {
        if (p.smoke || p.fire || p.chunk || p.bounce) continue;
        const k = Math.max(0, p.life / p.max);
        ctx.globalAlpha = p.glow ? k : Math.min(1, k * 2);
        const s = p.shrink ? p.size * k : p.size;
        const sp = Math.hypot(p.vx, p.vy);
        if (p.glow && sp > 120) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = s * 0.8;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025);
          ctx.stroke();
        } else {
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
        }
      }
      for (const r of rings) {
        const k = 1 - r.life / r.maxLife;
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 4 * (1 - k) + 1;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.max * (0.3 + 0.7 * k), 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const f of flashes) {
        const k = f.life / f.max;
        ctx.globalAlpha = k;
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.size);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.35, f.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        if (f.round) ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
        else ctx.ellipse(f.x + Math.cos(f.angle) * f.size * 0.4, f.y + Math.sin(f.angle) * f.size * 0.4, f.size * 0.7, f.size * 0.35, f.angle, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const a of arcs) {
        if (a.straight) {
          ctx.globalAlpha = a.life / a.max;
          ctx.strokeStyle = a.color;
          ctx.lineWidth = 4 * (a.life / a.max) + 1;
          ctx.beginPath();
          ctx.moveTo(a.points[0][0], a.points[0][1]);
          ctx.lineTo(a.points[1][0], a.points[1][1]);
          ctx.stroke();
          continue;
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = a.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        a.points.forEach(([x, y], i) => {
          if (!i) return ctx.moveTo(x, y);
          const [px, py] = a.points[i - 1];
          for (let s = 1; s <= 4; s++) {
            const t = s / 5;
            ctx.lineTo(px + (x - px) * t + (Math.random() - 0.5) * 14, py + (y - py) * t + (Math.random() - 0.5) * 14);
          }
          ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    },
    /** As luzes dos efeitos (clarões, explosões, fogo e algumas faíscas) para a iluminação. */
    lights(add) {
      for (const f of flashes) add(f.x, f.y, f.size * 4 + 40, f.color, 1.2 * (f.life / f.max));
      for (const r of rings) add(r.x, r.y, r.max * 2.6, r.color, 1.1 * (r.life / r.maxLife));
      let n = 0;
      for (const p of parts) {
        if (p.fire) add(p.x, p.y, p.size * 3, '#ff9a3a', 0.6 * (p.life / p.max));
        else if (p.glow && n++ % 5 === 0) add(p.x, p.y, 26, p.color, 0.35 * (p.life / p.max));
      }
    },
    /** Poeira de passo (personagem correndo) e de pouso. */
    step(x, y, color = 'rgba(190,180,160,0.4)') {
      add({ x: x + rand(-4, 4), y: y - 2, vx: rand(-40, 40), vy: rand(-30, -8), life: 0.4, max: 0.4, size: rand(2, 4), color, grav: 0, smoke: true });
    },
    get count() {
      return parts.length;
    }
  };
  return fx;
}
