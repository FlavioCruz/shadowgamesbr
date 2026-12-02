/**
 * Qualidade dos gráficos (Configurações): resolução, sombra do sol e até onde a floresta é desenhada.
 * "Leve" para aparelhos fracos, "Equilibrado" e "Bonito" (o padrão no computador).
 */
import { renderer, sun, scene } from './scene.js';
import { setForestRange } from './forestView.js';

export const QUALITIES = {
  leve: { pixelRatio: 1, shadow: 0, range: 160, fog: 230 },
  media: { pixelRatio: 1.5, shadow: 1024, range: 200, fog: 290 },
  alta: { pixelRatio: 2, shadow: 2048, range: 240, fog: 330 }
};
/* sem escolha guardada: celular e tablet começam no equilibrado */
export const defaultQuality = () => (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches ? 'media' : 'alta');

export function applyQuality(name) {
  const q = QUALITIES[name] || QUALITIES.alta;
  renderer.setPixelRatio(Math.min(q.pixelRatio, devicePixelRatio || 1));
  sun.castShadow = q.shadow > 0;
  if (q.shadow && sun.shadow.mapSize.x !== q.shadow) {
    sun.shadow.mapSize.set(q.shadow, q.shadow);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  scene.fog.far = q.fog;
  setForestRange(q.range);
}
