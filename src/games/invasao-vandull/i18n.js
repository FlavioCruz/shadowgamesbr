/**
 * Traduções de Invasão Vandull (as comuns dos jogos de arcade e do site vêm junto). Primeiro import da
 * página: registra os dicionários e traduz o HTML antes de o jogo montar as telas.
 * Cada entrada: 'original em pt-BR': [en, es, fr, it]. PORTUGAL: só o que muda em pt-PT.
 */
import { addTranslations, translatePage } from '../../shared/i18n.js';
import '../../shared/arcade/i18n.js';

export { t } from '../../shared/i18n.js';

export const ENTRIES = {
  'Invasão <span>Vandull</span>': ['Vandull <span>Invasion</span>', 'Invasión <span>Vandull</span>', 'Invasion <span>Vandull</span>', 'Invasione <span>Vandull</span>'],
  'A frota de naves-lâmina Vandull desce em formação, cada vez mais rápida. Segure a linha atrás das rochas e não deixe ninguém chegar ao chão. De vez em quando, um saqueador pirata cruza o alto da tela: derrube para ganhar pontos-surpresa.': [
    'The Vandull blade-ship fleet descends in formation, faster and faster. Hold the line behind the rocks and don’t let anyone reach the ground. Every now and then a pirate raider crosses the top of the screen: shoot it down for surprise points.',
    'La flota de naves-cuchilla Vandull desciende en formación, cada vez más rápido. Mantén la línea detrás de las rocas y no dejes que nadie llegue al suelo. De vez en cuando, un saqueador pirata cruza la parte de arriba de la pantalla: derríbalo para ganar puntos sorpresa.',
    'La flotte de vaisseaux-lames Vandull descend en formation, de plus en plus vite. Tenez la ligne derrière les rochers et ne laissez personne atteindre le sol. De temps en temps, un pillard pirate traverse le haut de l’écran : abattez-le pour gagner des points surprise.',
    'La flotta di navi-lama Vandull scende in formazione, sempre più veloce. Tieni la linea dietro le rocce e non lasciare che nessuno tocchi terra. Ogni tanto un predone pirata attraversa la parte alta dello schermo: abbattilo per ottenere punti a sorpresa.'
  ],
  '← → mover': ['← → move', '← → mover', '← → se déplacer', '← → muoversi'],
  'As rochas protegem, mas se desfazem': ['The rocks protect you, but they crumble', 'Las rocas protegen, pero se deshacen', 'Les rochers protègent, mais ils s’effritent', 'Le rocce proteggono, ma si sgretolano'],
  'Acerte o saqueador pirata lá no alto: pontos-surpresa': [
    'Hit the pirate raider up top: surprise points',
    'Acierta al saqueador pirata allá arriba: puntos sorpresa',
    'Touchez le pillard pirate tout en haut : points surprise',
    'Colpisci il predone pirata lassù: punti a sorpresa'
  ],
  'Os Vandull chegaram!': ['The Vandull have arrived!', '¡Llegaron los Vandull!', 'Les Vandull sont arrivés !', 'Sono arrivati i Vandull!'],
  'Invasão!': ['Invasion!', '¡Invasión!', 'Invasion !', 'Invasione!']
};

export const PORTUGAL = {
  'A frota de naves-lâmina Vandull desce em formação, cada vez mais rápida. Segure a linha atrás das rochas e não deixe ninguém chegar ao chão. De vez em quando, um saqueador pirata cruza o alto da tela: derrube para ganhar pontos-surpresa.':
    'A frota de naves-lâmina Vandull desce em formação, cada vez mais rápida. Aguente a linha atrás das rochas e não deixe ninguém chegar ao chão. De vez em quando, um saqueador pirata atravessa o topo do ecrã: abata-o para ganhar pontos-surpresa.',
  'As rochas protegem, mas se desfazem': 'As rochas protegem, mas desfazem-se'
};

addTranslations(ENTRIES, PORTUGAL);
translatePage();
