/* Ponto de entrada da página: traduz a página, liga a telemetria, confere se há WebGL e abre o jogo. Sem
   WebGL, mostra um aviso amigável com link de volta para o início. */
import './i18n.js'; // primeiro: traduz a página antes de montar a interface
import './style.css';
import { startTelemetry, log, reportError } from '../../shared/telemetry.js';

startTelemetry({ game: 'rali-de-terra' });

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

function noWebGL(error) {
  if (error) {
    console.warn('Rali de Terra: não foi possível abrir o jogo.', error);
    reportError(error, { stage: 'abrir o jogo' });
  } else log('warn', 'navegador sem WebGL', { game: 'rali-de-terra' });
  document.getElementById('menu')?.remove();
  document.getElementById('nowebgl').hidden = false;
}

if (!hasWebGL()) noWebGL();
else
  import('./game.js')
    .then(m => m.boot())
    .catch(noWebGL);
