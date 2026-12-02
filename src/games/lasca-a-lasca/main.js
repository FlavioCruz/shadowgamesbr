/* Ponto de entrada da página: traduz a página, confere se há WebGL, prepara o THREE global (base 3D comum)
   e carrega o jogo. Sem WebGL, mostra um aviso amigável com link de volta para o início. */
import './i18n.js'; // primeiro: traduz a página antes de tudo (o 3D, pesado, vem depois)
import './style.css';
import { startTelemetry, log, reportError } from '../../shared/telemetry.js';

startTelemetry({ game: 'lasca-a-lasca' });

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

function noWebGL(error) {
  if (error) {
    console.warn('Lasca a Lasca: não foi possível iniciar o 3D.', error);
    reportError(error, { stage: 'abrir o 3D' });
  } else log('warn', 'navegador sem WebGL', { game: 'lasca-a-lasca' });
  document.getElementById('start')?.remove();
  document.getElementById('nowebgl').hidden = false;
}

if (!hasWebGL()) noWebGL();
else
  import('../../shared/three/three-global.js')
    .then(() => import('./game.js'))
    .catch(noWebGL);
