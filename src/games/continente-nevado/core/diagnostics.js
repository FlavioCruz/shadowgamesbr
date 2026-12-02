/**
 * Mostra erros na tela (para o jogador poder reportar) e detecta falhas de shader,
 * que fazem o terreno voltar para um material mais simples.
 */
import { t } from '../i18n.js';
import { gameVersion } from '../../../shared/version.js';

const APP_VERSION = gameVersion('continente-nevado');

export const diag = { shaderFail: false };
const box = document.createElement('div');
box.style.cssText =
  'position:fixed;left:10px;bottom:10px;z-index:9;max-width:min(560px,90vw);background:#5b1a1a;color:#fff;font:13px/1.4 monospace;padding:8px 10px;border-radius:10px;display:none;white-space:pre-wrap';
document.body.appendChild(box);
const seen = new Set();
export function showErr(m) {
  m = String(m).slice(0, 400);
  if (seen.has(m)) return;
  seen.add(m);
  box.style.display = 'block';
  box.textContent = t('Erro (me mande este texto) · v{version}:', { version: APP_VERSION }) + '\n' + [...seen].slice(-3).join('\n');
}
const originalError = console.error.bind(console);
console.error = (...a) => {
  originalError(...a);
  const t = a.map(String).join(' ');
  if (/Shader Error|WebGLProgram|shader/i.test(t)) diag.shaderFail = true;
  else showErr(t);
};
addEventListener('error', e =>
  showErr(e.message + ' @' + (e.filename || '').split('/').pop() + ':' + (e.lineno || ''))
);
