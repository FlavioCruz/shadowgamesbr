/**
 * Traduções de Cinturão Perdido (as comuns dos jogos de arcade e do site vêm junto). Primeiro import
 * da página: registra os dicionários e traduz o HTML antes de o jogo montar as telas.
 * Cada entrada: 'original em pt-BR': [en, es, fr, it]. PORTUGAL: só o que muda em pt-PT.
 */
import { addTranslations, translatePage } from '../../shared/i18n.js';
import '../../shared/arcade/i18n.js';

export { t } from '../../shared/i18n.js';

export const ENTRIES = {
  'Cinturão <span>Perdido</span>': ['Lost <span>Belt</span>', 'Cinturón <span>Perdido</span>', 'Ceinture <span>Perdue</span>', 'Cintura <span>Perduta</span>'],
  'Um cinturão de rochas perdido entre dois sistemas. Gire, acelere e atire: cada rocha atingida se parte em pedaços menores. Cuidado com os piratas que cruzam o campo atirando e com os caçadores Vandull que vêm atrás de você.': [
    'A belt of rocks lost between two systems. Turn, thrust and shoot: every rock you hit breaks into smaller pieces. Watch out for the pirates crossing the field guns blazing and for the Vandull hunters coming after you.',
    'Un cinturón de rocas perdido entre dos sistemas. Gira, acelera y dispara: cada roca alcanzada se parte en pedazos más pequeños. Cuidado con los piratas que cruzan el campo disparando y con los cazadores Vandull que vienen tras de ti.',
    'Une ceinture de rochers perdue entre deux systèmes. Tournez, accélérez et tirez : chaque rocher touché se brise en morceaux plus petits. Attention aux pirates qui traversent le champ en tirant et aux chasseurs Vandull qui vous prennent en chasse.',
    'Una cintura di rocce perduta tra due sistemi. Ruota, accelera e spara: ogni roccia colpita si spezza in pezzi più piccoli. Attento ai pirati che attraversano il campo sparando e ai cacciatori Vandull che ti inseguono.'
  ],
  '← → girar': ['← → turn', '← → girar', '← → tourner', '← → ruotare'],
  '↑ acelerar (a nave desliza)': ['↑ thrust (the ship drifts)', '↑ acelerar (la nave se desliza)', '↑ accélérer (le vaisseau glisse)', '↑ accelerare (la nave scivola)'],
  'Shift ou X: hiperespaço, um salto para um lugar qualquer': [
    'Shift or X: hyperspace, a jump to a random spot',
    'Shift o X: hiperespacio, un salto a un lugar cualquiera',
    'Maj ou X : hyperespace, un saut vers un endroit au hasard',
    'Shift o X: iperspazio, un salto in un punto a caso'
  ],
  'Girar para a esquerda': ['Turn left', 'Girar a la izquierda', 'Tourner à gauche', 'Ruota a sinistra'],
  'Girar para a direita': ['Turn right', 'Girar a la derecha', 'Tourner à droite', 'Ruota a destra'],
  HIPER: ['HYPER', 'HIPER', 'HYPER', 'IPER'],
  Hiperespaço: ['Hyperspace', 'Hiperespacio', 'Hyperespace', 'Iperspazio']
};

export const PORTUGAL = {
  'Um cinturão de rochas perdido entre dois sistemas. Gire, acelere e atire: cada rocha atingida se parte em pedaços menores. Cuidado com os piratas que cruzam o campo atirando e com os caçadores Vandull que vêm atrás de você.':
    'Um cinturão de rochas perdido entre dois sistemas. Rode, acelere e dispare: cada rocha atingida parte-se em pedaços mais pequenos. Cuidado com os piratas que atravessam o campo a disparar e com os caçadores Vandull que vêm atrás de si.',
  '← → girar': '← → rodar',
  'Girar para a esquerda': 'Rodar para a esquerda',
  'Girar para a direita': 'Rodar para a direita'
};

addTranslations(ENTRIES, PORTUGAL);
translatePage();
