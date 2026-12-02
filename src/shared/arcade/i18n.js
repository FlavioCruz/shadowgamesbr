/**
 * Traduções comuns dos jogos de arcade: telas (ui.js), placar e bônus (kit.js, powerups.js), caças,
 * facções e botões de toque. Os módulos de arcade pegam t() daqui, o que garante o dicionário registrado.
 * Cada entrada: 'original em pt-BR': [en, es, fr, it]. PORTUGAL: só o que muda em pt-PT.
 */
import { addTranslations } from '../i18n.js';
import '../i18n-site.js';

export { t, localize, lang } from '../i18n.js';

export const ENTRIES = {
  /* ---------- telas ---------- */
  'Tela do jogo': ['Game screen', 'Pantalla del juego', 'Écran de jeu', 'Schermo di gioco'],
  Caças: ['Fighters', 'Cazas', 'Chasseurs', 'Caccia'],
  'Escolha seu caça': ['Choose your fighter', 'Elige tu caza', 'Choisissez votre chasseur', 'Scegli il tuo caccia'],
  Recordes: ['High scores', 'Récords', 'Records', 'Record'],
  Controles: ['Controls', 'Controles', 'Commandes', 'Comandi'],
  Inimigos: ['Enemies', 'Enemigos', 'Ennemis', 'Nemici'],
  Bônus: ['Bonuses', 'Bonus', 'Bonus', 'Bonus'],
  'Inimigos abatidos às vezes soltam cápsulas. Passe por cima para pegar:': [
    'Downed enemies sometimes drop capsules. Fly over them to pick them up:',
    'Los enemigos derribados a veces sueltan cápsulas. Pasa por encima para recogerlas:',
    'Les ennemis abattus lâchent parfois des capsules. Passez dessus pour les ramasser :',
    'I nemici abbattuti a volte lasciano capsule. Passaci sopra per raccoglierle:'
  ],
  'Nenhum ainda. Seja o primeiro!': ['None yet. Be the first!', 'Ninguno todavía. ¡Sé el primero!', 'Aucun pour l’instant. Soyez le premier !', 'Ancora nessuno. Sii il primo!'],
  Menu: ['Menu', 'Menú', 'Menu', 'Menu'],
  'Jogar de novo': ['Play again', 'Jugar de nuevo', 'Rejouer', 'Gioca ancora'],
  'Fim de jogo': ['Game over', 'Fin del juego', 'Partie terminée', 'Fine partita'],
  Pontos: ['Points', 'Puntos', 'Points', 'Punti'],
  'Trocar de caça': ['Change fighter', 'Cambiar de caza', 'Changer de chasseur', 'Cambia caccia'],
  'Novo recorde!': ['New high score!', '¡Nuevo récord!', 'Nouveau record !', 'Nuovo record!'],
  '{n}º melhor resultado': ['#{n} best result', '{n}.º mejor resultado', '{n}e meilleur résultat', '{n}º miglior risultato'],
  'Recorde: {score}': ['High score: {score}', 'Récord: {score}', 'Record : {score}', 'Record: {score}'],
  Recorde: ['Best', 'Récord', 'Record', 'Record'],
  Vidas: ['Lives', 'Vidas', 'Vies', 'Vite'],
  '{n} vidas': ['{n} lives', '{n} vidas', '{n} vies', '{n} vite'],
  Escudo: ['Shield', 'Escudo', 'Bouclier', 'Scudo'],

  /* ---------- placar e bônus ---------- */
  'Vida extra!': ['Extra life!', '¡Vida extra!', 'Vie supplémentaire !', 'Vita extra!'],
  'Escudo!': ['Shield!', '¡Escudo!', 'Bouclier !', 'Scudo!'],
  '{name}!': ['{name}!', '¡{name}!', '{name} !', '{name}!'],
  Canhões: ['Cannons', 'Cañones', 'Canons', 'Cannoni'],
  '{weapon} + rápido': ['{weapon} + rapid', '{weapon} + rápido', '{weapon} + rapide', '{weapon} + rapido'],
  Arma: ['Weapon', 'Arma', 'Arme', 'Arma'],
  'Tiro duplo': ['Double shot', 'Disparo doble', 'Tir double', 'Colpo doppio'],
  'Tiro triplo': ['Triple shot', 'Disparo triple', 'Tir triple', 'Colpo triplo'],
  Canhão: ['Cannon', 'Cañón', 'Canon', 'Cannone'],
  Torpedos: ['Torpedoes', 'Torpedos', 'Torpilles', 'Siluri'],
  'Tiro rápido': ['Rapid fire', 'Disparo rápido', 'Tir rapide', 'Fuoco rapido'],
  'Vida extra': ['Extra life', 'Vida extra', 'Vie supplémentaire', 'Vita extra'],

  /* ---------- caças ---------- */
  Gládio: ['Gladius', 'Gladio', 'Glaive', 'Gladio'],
  Vespa: ['Wasp', 'Avispa', 'Guêpe', 'Vespa'],
  Flecha: ['Arrow', 'Flecha', 'Flèche', 'Freccia'],
  Sabre: ['Sabre', 'Sable', 'Sabre', 'Sciabola'],
  'Caça leve': ['Light fighter', 'Caza ligero', 'Chasseur léger', 'Caccia leggero'],
  'Caça médio': ['Medium fighter', 'Caza medio', 'Chasseur moyen', 'Caccia medio'],
  Interceptador: ['Interceptor', 'Interceptor', 'Intercepteur', 'Intercettore'],
  'Caça furtivo': ['Stealth fighter', 'Caza furtivo', 'Chasseur furtif', 'Caccia stealth'],
  'Ágil e equilibrado, com dois canhões nas pontas das asas.': [
    'Agile and balanced, with two cannons on the wingtips.',
    'Ágil y equilibrado, con dos cañones en las puntas de las alas.',
    'Agile et équilibré, avec deux canons au bout des ailes.',
    'Agile ed equilibrato, con due cannoni sulle punte delle ali.'
  ],
  'Pesado e blindado: escudo extra e três canhões em leque.': [
    'Heavy and armored: extra shield and three cannons in a spread.',
    'Pesado y blindado: escudo extra y tres cañones en abanico.',
    'Lourd et blindé : bouclier supplémentaire et trois canons en éventail.',
    'Pesante e corazzato: scudo extra e tre cannoni a ventaglio.'
  ],
  'O mais rápido de todos, com um canhão de tiro rápido no nariz.': [
    'The fastest of all, with a rapid-fire cannon in the nose.',
    'El más rápido de todos, con un cañón de disparo rápido en el morro.',
    'Le plus rapide de tous, avec un canon à tir rapide dans le nez.',
    'Il più veloce di tutti, con un cannone a fuoco rapido sul muso.'
  ],
  'Tiro pesado e lento que atravessa a primeira nave que destrói.': [
    'Heavy, slow shots that pierce through the first ship they destroy.',
    'Disparo pesado y lento que atraviesa la primera nave que destruye.',
    'Tir lourd et lent qui traverse le premier vaisseau qu’il détruit.',
    'Colpo pesante e lento che trapassa la prima nave che distrugge.'
  ],
  Velocidade: ['Speed', 'Velocidad', 'Vitesse', 'Velocità'],
  Manobra: ['Handling', 'Maniobra', 'Maniabilité', 'Manovrabilità'],
  'Poder de fogo': ['Firepower', 'Potencia de fuego', 'Puissance de feu', 'Potenza di fuoco'],

  /* ---------- inimigos ---------- */
  Vandull: ['Vandull', 'Vandull', 'Vandull', 'Vandull'],
  Piratas: ['Pirates', 'Piratas', 'Pirates', 'Pirati'],
  'Clãs alienígenas de naves-lâmina. Atacam em bando e não recuam.': [
    'Alien clans of blade-ships. They attack in packs and never retreat.',
    'Clanes alienígenas de naves-cuchilla. Atacan en grupo y no retroceden.',
    'Des clans extraterrestres de vaisseaux-lames. Ils attaquent en meute et ne reculent jamais.',
    'Clan alieni di navi-lama. Attaccano in branco e non si ritirano mai.'
  ],
  'Bandos de naves remendadas, armadas com o que conseguiram roubar.': [
    'Gangs of patched-up ships, armed with whatever they could steal.',
    'Bandas de naves remendadas, armadas con lo que pudieron robar.',
    'Des bandes de vaisseaux rafistolés, armés de ce qu’ils ont pu voler.',
    'Bande di navi rattoppate, armate con quello che sono riuscite a rubare.'
  ],
  Lâmina: ['Blade', 'Cuchilla', 'Lame', 'Lama'],
  Ceifador: ['Reaper', 'Segador', 'Faucheur', 'Mietitore'],
  Enxame: ['Swarm', 'Enjambre', 'Essaim', 'Sciame'],
  Saqueador: ['Raider', 'Saqueador', 'Pillard', 'Predone'],
  Caveira: ['Skull', 'Calavera', 'Crâne', 'Teschio'],
  Corsário: ['Corsair', 'Corsario', 'Corsaire', 'Corsaro'],

  /* ---------- toque e ajuda comum ---------- */
  Atirar: ['Fire', 'Disparar', 'Tirer', 'Spara'],
  FOGO: ['FIRE', 'FUEGO', 'FEU', 'FUOCO'],
  Acelerar: ['Speed up', 'Acelerar', 'Accélérer', 'Accelera'],
  Esquerda: ['Left', 'Izquierda', 'Gauche', 'Sinistra'],
  Direita: ['Right', 'Derecha', 'Droite', 'Destra'],
  'Espaço atira': ['Space fires', 'Espacio dispara', 'Espace : tirer', 'Spazio spara'],
  'Esc pausa': ['Esc pauses', 'Esc pausa', 'Échap : pause', 'Esc mette in pausa'],
  'Onda {n}': ['Wave {n}', 'Oleada {n}', 'Vague {n}', 'Ondata {n}'],
  Onda: ['Wave', 'Oleada', 'Vague', 'Ondata']
};

export const PORTUGAL = {
  'Tela do jogo': 'Ecrã do jogo',
  'Escolha seu caça': 'Escolha o seu caça',
  Controles: 'Controlos',
  Bônus: 'Bónus',
  'Inimigos abatidos às vezes soltam cápsulas. Passe por cima para pegar:': 'Inimigos abatidos às vezes largam cápsulas. Passe por cima para as apanhar:',
  Interceptador: 'Intercetor',
  Atirar: 'Disparar',
  'Espaço atira': 'Espaço dispara'
};

addTranslations(ENTRIES, PORTUGAL);
