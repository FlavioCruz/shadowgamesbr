/* Ponto de entrada da página: traduz a página, liga a telemetria, confere se há WebGL 2 e abre o jogo. Sem
   WebGL 2, mostra um aviso com link de volta para o início. */
import './i18n.ts'; // primeiro: traduz a página antes de montar a interface
import '../../cidade/ui/style.css';
import { startTelemetry, log, reportError } from '../../shared/telemetry.js';

startTelemetry({ game: 'cidade-maravilhosa' });

function hasWebGL2(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

function noWebGL(error?: unknown): void {
  if (error) {
    console.warn('Cidade Maravilhosa: não foi possível abrir o jogo.', error);
    reportError(error, { stage: 'abrir o jogo' });
  } else log('warn', 'navegador sem WebGL 2', { game: 'cidade-maravilhosa' });
  document.getElementById('menu')?.remove();
  document.getElementById('nowebgl')!.hidden = false;
}

if (!hasWebGL2()) noWebGL();
else
  import('./game.ts')
    .then(m => m.boot())
    .catch(noWebGL);
