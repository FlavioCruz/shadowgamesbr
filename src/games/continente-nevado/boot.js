/* Ponto de entrada da página: traduz a página, confere se há WebGL, prepara o THREE global e carrega o jogo.
   Sem WebGL, mostra um aviso amigável com link de volta para o início. */
import './i18n.js'; // primeiro: traduz a página antes de tudo (o 3D, pesado, vem depois)
import './style.css';
import { startTelemetry, log, reportError } from '../../shared/telemetry.js';

startTelemetry({ game: 'continente-nevado' });

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
  } catch (e) {
    return false;
  }
}

function noWebGL(err) {
  if (err) {
    console.warn('Continente Nevado: não foi possível iniciar o WebGL.', err);
    reportError(err, { stage: 'abrir o 3D' });
  } else log('warn', 'navegador sem WebGL', { game: 'continente-nevado' });
  document.getElementById('start')?.remove();
  document.getElementById('nowebgl').hidden = false;
}

if (!hasWebGL()) noWebGL();
else
  import('./three-global.js')
    .then(() => import('./main.js'))
    .catch(noWebGL);
