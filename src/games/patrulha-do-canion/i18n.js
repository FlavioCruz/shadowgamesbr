/**
 * Traduções de Patrulha do Cânion (as comuns dos jogos de arcade e do site vêm junto). Primeiro import
 * da página: registra os dicionários e traduz o HTML antes de o jogo montar as telas.
 * Cada entrada: 'original em pt-BR': [en, es, fr, it]. PORTUGAL: só o que muda em pt-PT.
 */
import { addTranslations, translatePage } from '../../shared/i18n.js';
import '../../shared/arcade/i18n.js';

export { t } from '../../shared/i18n.js';

export const ENTRIES = {
  'Patrulha <span>do Cânion</span>': ['Canyon <span>Patrol</span>', 'Patrulla <span>del Cañón</span>', 'Patrouille <span>du Canyon</span>', 'Pattuglia <span>del Canyon</span>'],
  'Voe baixo pela fenda de um asteroide gigante. Desvie das paredes, derrube piratas e Vandull, passe por cima dos tanques de combustível e destrua as barreiras piratas no fim de cada seção.': [
    'Fly low through the rift of a giant asteroid. Dodge the walls, shoot down pirates and Vandull, fly over the fuel tanks and destroy the pirate barriers at the end of each section.',
    'Vuela bajo por la grieta de un asteroide gigante. Esquiva las paredes, derriba piratas y Vandull, pasa por encima de los tanques de combustible y destruye las barreras piratas al final de cada sección.',
    'Volez en rase-mottes dans la faille d’un astéroïde géant. Évitez les parois, abattez pirates et Vandull, passez sur les réservoirs de carburant et détruisez les barrières pirates à la fin de chaque section.',
    'Vola basso nella spaccatura di un asteroide gigante. Schiva le pareti, abbatti pirati e Vandull, passa sopra i serbatoi di carburante e distruggi le barriere pirata alla fine di ogni sezione.'
  ],
  '← → desviar das paredes': ['← → dodge the walls', '← → esquivar las paredes', '← → éviter les parois', '← → schivare le pareti'],
  '↑ acelerar · ↓ frear': ['↑ speed up · ↓ brake', '↑ acelerar · ↓ frenar', '↑ accélérer · ↓ freiner', '↑ accelerare · ↓ frenare'],
  'Passe por cima dos tanques COMB para reabastecer (o tiro não os destrói)': [
    'Fly over the FUEL tanks to refuel (shots don’t destroy them)',
    'Pasa por encima de los tanques COMB para repostar (los disparos no los destruyen)',
    'Passez sur les réservoirs CARB pour faire le plein (les tirs ne les détruisent pas)',
    'Passa sopra i serbatoi CARB per fare rifornimento (i colpi non li distruggono)'
  ],
  COMB: ['FUEL', 'COMB', 'CARB', 'CARB'],
  Frear: ['Brake', 'Frenar', 'Freiner', 'Frena'],
  'Sem combustível!': ['Out of fuel!', '¡Sin combustible!', 'Plus de carburant !', 'Carburante esaurito!'],
  'Seção {n}': ['Section {n}', 'Sección {n}', 'Section {n}', 'Sezione {n}'],
  Seção: ['Section', 'Sección', 'Section', 'Sezione'],
  Combustível: ['Fuel', 'Combustible', 'Carburant', 'Carburante']
};

export const PORTUGAL = {
  'Voe baixo pela fenda de um asteroide gigante. Desvie das paredes, derrube piratas e Vandull, passe por cima dos tanques de combustível e destrua as barreiras piratas no fim de cada seção.':
    'Voe baixo pela fenda de um asteroide gigante. Desvie-se das paredes, abata piratas e Vandull, passe por cima dos tanques de combustível e destrua as barreiras piratas no fim de cada secção.',
  '↑ acelerar · ↓ frear': '↑ acelerar · ↓ travar',
  'Passe por cima dos tanques COMB para reabastecer (o tiro não os destrói)': 'Passe por cima dos tanques COMB para reabastecer (os tiros não os destroem)',
  Frear: 'Travar',
  'Seção {n}': 'Secção {n}',
  Seção: 'Secção'
};

addTranslations(ENTRIES, PORTUGAL);
translatePage();
