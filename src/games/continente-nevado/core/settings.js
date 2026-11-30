/**
 * Preferências do jogador (som e gráficos), salvas no navegador separadas do save do jogo
 * e iguais nos dois modos.
 */
const KEY = 'continenteNevado.settings';
const DEFAULTS = { muted: false, master: 0.8, fx: 0.8, music: 0.4, gfx: 'medio' };
/** Níveis de gráfico: resolução máxima, tamanho do mapa de sombras e pós-processamento (brilho e cor). */
export const GFX = {
  baixo: { n: 'Baixo', pixel: 1, shadow: 0, post: false },
  medio: { n: 'Médio', pixel: 1.25, shadow: 1024, post: true },
  alto: { n: 'Alto', pixel: 1.75, shadow: 2048, post: true }
};
export const settings = (() => {
  let s = {};
  try {
    s = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch (e) {}
  const out = { ...DEFAULTS, ...s };
  for (const k of ['master', 'fx', 'music']) out[k] = Math.min(1, Math.max(0, +out[k] || 0));
  if (!GFX[out.gfx]) out.gfx = DEFAULTS.gfx;
  return out;
})();
export function storeSettings() {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch (e) {}
}
export const gfx = () => GFX[settings.gfx];
