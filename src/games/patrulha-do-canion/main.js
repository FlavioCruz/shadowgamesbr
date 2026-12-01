/** Patrulha do Cânion: estilo River Raid, com os caças da UEE contra piratas e Vandull. */
import { startArcade } from '../../shared/arcade/runner.js';
import { touchPad, fireButton } from '../../shared/arcade/touch.js';
import { createRun } from './run.js';
import { VIEW } from './config.js';

startArcade({
  slug: 'patrulha-do-canion',
  view: VIEW,
  background: '#05040d',
  help: ['← → desviar das paredes', '↑ acelerar · ↓ frear', 'Espaço atira', 'Passe por cima dos tanques COMB para reabastecer (o tiro não os destrói)', 'Esc pausa'],
  foes: ['saqueador', 'caveira', 'lamina', 'ceifador'],
  touch: {
    left: touchPad({ up: 'Acelerar', left: 'Esquerda', right: 'Direita', down: 'Frear' }),
    right: [fireButton()]
  },
  createRun
});
