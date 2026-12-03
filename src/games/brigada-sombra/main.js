/* Ponto de entrada da página: traduz a página, liga a telemetria e abre o jogo. */
import './i18n.js'; // primeiro: traduz a página antes de montar a interface
import './style.css';
import { startTelemetry, reportError } from '../../shared/telemetry.js';

startTelemetry({ game: 'brigada-sombra' });

import('./game.js')
  .then(m => m.boot())
  .catch(error => {
    console.error('Brigada Sombra: não foi possível abrir o jogo.', error);
    reportError(error, { stage: 'abrir o jogo' });
  });
