/**
 * O clima de cada lugar, desenhado por cima de tudo (no espaço da tela, com um pouco de parallax): poeira
 * soprando no cânion, brasas subindo na refinaria e na base, chuva fina na colônia, pingos nas minas,
 * esporos na nave e partículas de holograma no simulador.
 */
export function createWeather(theme) {
  const kind = theme.weather;
  const N = { dust: 70, embers: 60, rain: 160, drip: 26, motes: 60, holo: 50 }[kind] || 0;
  const parts = [];
  const reset = (p, view, first) => {
    p.x = Math.random() * (view?.w || 1280);
    p.y = first ? Math.random() * (view?.h || 600) : kind === 'embers' || kind === 'holo' ? (view?.h || 600) + 10 : -10;
    p.z = 0.4 + Math.random() * 0.8; // profundidade (parallax e tamanho)
    p.t = Math.random() * 10;
  };
  for (let i = 0; i < N; i++) {
    const p = {};
    reset(p, null, true);
    parts.push(p);
  }
  let lastCam = null;
  return {
    draw(ctx, view, cam, time, dt) {
      if (!N) return;
      const dx = lastCam ? (cam.x - lastCam.x) : 0,
        dy = lastCam ? (cam.y - lastCam.y) : 0;
      lastCam = { x: cam.x, y: cam.y };
      for (const p of parts) {
        p.t += dt;
        // a câmera anda: a partícula anda um pouco junto (parallax)
        p.x -= dx * p.z * 0.6;
        p.y -= dy * p.z * 0.6;
        if (kind === 'dust') {
          p.x += (120 + 80 * p.z) * dt;
          p.y += Math.sin(p.t * 2) * 10 * dt;
          ctx.fillStyle = `rgba(240,200,150,${0.25 * p.z})`;
          ctx.fillRect(p.x, p.y, 6 * p.z, 1.2);
        } else if (kind === 'embers') {
          p.y -= (30 + 40 * p.z) * dt;
          p.x += Math.sin(p.t * 3 + p.z * 9) * 20 * dt;
          ctx.fillStyle = `rgba(255,${140 + 60 * Math.sin(p.t * 9) | 0},60,${0.6 * p.z})`;
          ctx.fillRect(p.x, p.y, 2 * p.z, 2 * p.z);
        } else if (kind === 'rain') {
          p.y += (700 + 300 * p.z) * dt;
          p.x -= 120 * dt;
          ctx.strokeStyle = `rgba(160,190,255,${0.22 * p.z})`;
          ctx.lineWidth = p.z;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + 3, p.y - 14 * p.z);
          ctx.stroke();
        } else if (kind === 'drip') {
          p.y += (200 + 300 * p.z) * dt;
          ctx.fillStyle = `rgba(120,220,255,${0.4 * p.z})`;
          ctx.fillRect(p.x, p.y, 1.5, 5 * p.z);
        } else if (kind === 'motes') {
          p.x += Math.sin(p.t * 0.7 + p.z * 5) * 14 * dt;
          p.y += Math.cos(p.t * 0.5 + p.z * 3) * 10 * dt - 6 * dt;
          ctx.fillStyle = `rgba(210,130,255,${(0.25 + 0.25 * Math.sin(p.t * 2)) * p.z})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.6 * p.z, 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === 'holo') {
          p.y -= (16 + 20 * p.z) * dt;
          ctx.fillStyle = `rgba(90,210,255,${(0.2 + 0.2 * Math.sin(p.t * 4)) * p.z})`;
          ctx.fillRect(p.x, p.y, 3 * p.z, 3 * p.z);
        }
        if (p.x < -20 || p.x > view.w + 20 || p.y < -30 || p.y > view.h + 30) reset(p, view, false);
        if (kind === 'dust' && p.x > view.w + 10) {
          p.x = -10;
          p.y = Math.random() * view.h;
        }
      }
    }
  };
}
