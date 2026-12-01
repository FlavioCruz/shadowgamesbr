/** Cinturão Perdido: estilo Asteroids, com os caças da UEE contra rochas, piratas e Vandull. */
import { startArcade } from '../../shared/arcade/runner.js';
import { touchPad, fireButton, specialButton } from '../../shared/arcade/touch.js';
import { createRun } from './run.js';
import { VIEW } from './config.js';

startArcade({
  slug: 'cinturao-perdido',
  view: VIEW,
  background: '#04030b',
  help: ['← → girar', '↑ acelerar (a nave desliza)', 'Espaço atira', 'Shift ou X: hiperespaço, um salto para um lugar qualquer', 'Esc pausa'],
  foes: ['caveira', 'corsario', 'lamina'],
  touch: {
    left: touchPad({ up: 'Acelerar', left: 'Girar para a esquerda', right: 'Girar para a direita' }),
    right: [specialButton('HIPER', 'Hiperespaço'), fireButton()]
  },
  createRun
});
