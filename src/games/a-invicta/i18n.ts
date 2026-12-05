/**
 * Traduções d'A Invicta (as do site vêm junto). Primeiro import da página: regista os dicionários e traduz
 * o HTML antes de o jogo montar a interface. Este jogo é escrito em português de Portugal: o original é o
 * de Portugal, cada entrada traz [en, es, fr, it] e BRASIL só o que muda no Brasil.
 */
import { addTranslations, translatePage } from '../../shared/i18n.js';
import '../../shared/i18n-site.js';

export { t, lang } from '../../shared/i18n.js';

export const ENTRIES: Record<string, [string, string, string, string]> = {
  /* ---------- a página ---------- */
  'A Invicta': ['A Invicta', 'A Invicta', 'A Invicta', 'A Invicta'],
  'O Porto': ['Porto', 'Oporto', 'Porto', 'Porto'],
  'Clique para controlar a câmara com o rato': ['Click to control the camera with the mouse', 'Haz clic para controlar la cámara con el ratón', 'Cliquez pour contrôler la caméra à la souris', 'Fai clic per controllare la telecamera con il mouse'],
  'A chegar…': ['Arriving…', 'Llegando…', 'Arrivée…', 'In arrivo…'],
  'Sem 3D por aqui': ['No 3D here', 'Sin 3D por aquí', 'Pas de 3D ici', 'Niente 3D qui'],
  'Este navegador não conseguiu abrir o modo 3D (WebGL 2). Experimente outro navegador num computador.': [
    'This browser couldn’t open 3D mode (WebGL 2). Try another browser on a computer.',
    'Este navegador no pudo abrir el modo 3D (WebGL 2). Prueba otro navegador en un ordenador.',
    'Ce navigateur n’a pas pu ouvrir le mode 3D (WebGL 2). Essayez un autre navigateur sur un ordinateur.',
    'Questo browser non è riuscito ad aprire la modalità 3D (WebGL 2). Prova un altro browser su un computer.'
  ],
  'O Porto em 3D, rua a rua, feito a partir dos mapas abertos: a Ribeira, os Clérigos, a Sé, São Bento, os dois tabuleiros da Ponte Luiz I e as caves de Gaia do outro lado do Douro. Ande a pé, pegue num carro estacionado e conduza pelas ruas a sério — íngremes, estreitas e de paralelepípedo.': [
    'Porto in 3D, street by street, built from open maps: the Ribeira, the Clérigos tower, the Cathedral, São Bento, both decks of the Luiz I Bridge and the port wine cellars of Gaia across the Douro. Walk around, grab a parked car and drive the real streets — steep, narrow and cobbled.',
    'Oporto en 3D, calle a calle, hecho a partir de mapas abiertos: la Ribeira, los Clérigos, la Catedral, São Bento, los dos tableros del Puente Luiz I y las bodegas de Gaia al otro lado del Duero. Pasea a pie, coge un coche aparcado y conduce por las calles de verdad: empinadas, estrechas y adoquinadas.',
    'Porto en 3D, rue par rue, construit à partir de cartes libres : la Ribeira, les Clérigos, la Cathédrale, São Bento, les deux tabliers du pont Luiz I et les caves de Gaia de l’autre côté du Douro. Promenez-vous à pied, prenez une voiture garée et roulez dans les vraies rues — raides, étroites et pavées.',
    'Porto in 3D, strada per strada, costruita dalle mappe libere: la Ribeira, i Clérigos, la Cattedrale, São Bento, i due impalcati del ponte Luiz I e le cantine di Gaia dall’altra parte del Douro. Gira a piedi, prendi un’auto parcheggiata e guida per le strade vere: ripide, strette e lastricate.'
  ],
  'Começar em': ['Start at', 'Empezar en', 'Commencer à', 'Inizia da'],
  'Entrar no Porto': ['Enter Porto', 'Entrar en Oporto', 'Entrer dans Porto', 'Entra a Porto'],
  'Voltar ao Porto': ['Back to Porto', 'Volver a Oporto', 'Retour à Porto', 'Torna a Porto'],
  'Computador com teclado e rato': ['Computer with keyboard and mouse', 'Ordenador con teclado y ratón', 'Ordinateur avec clavier et souris', 'Computer con tastiera e mouse'],
  'Como jogar': ['How to play', 'Cómo jugar', 'Comment jouer', 'Come si gioca'],
  'Definições': ['Settings', 'Ajustes', 'Réglages', 'Impostazioni'],
  'Mapa:': ['Map:', 'Mapa:', 'Carte :', 'Mappa:'],
  '© contribuidores do OpenStreetMap': ['© OpenStreetMap contributors', '© colaboradores de OpenStreetMap', '© contributeurs d’OpenStreetMap', '© collaboratori di OpenStreetMap'],
  '(ODbL). Relevo: Copernicus DEM GLO-30 © DLR e Airbus, fornecido pela ESA. Texturas: Poly Haven (CC0).': [
    '(ODbL). Terrain: Copernicus DEM GLO-30 © DLR and Airbus, provided by ESA. Textures: Poly Haven (CC0).',
    '(ODbL). Relieve: Copernicus DEM GLO-30 © DLR y Airbus, proporcionado por la ESA. Texturas: Poly Haven (CC0).',
    '(ODbL). Relief : Copernicus DEM GLO-30 © DLR et Airbus, fourni par l’ESA. Textures : Poly Haven (CC0).',
    '(ODbL). Rilievo: Copernicus DEM GLO-30 © DLR e Airbus, fornito dall’ESA. Texture: Poly Haven (CC0).'
  ],
  'km/h': ['km/h', 'km/h', 'km/h', 'km/h'],

  /* ---------- como jogar ---------- */
  'A pé': ['On foot', 'A pie', 'À pied', 'A piedi'],
  '<b>WASD</b> ou as setas andam, <b>Shift</b> corre, <b>Espaço</b> salta. O <b>rato</b> gira a câmara (clique no jogo para o prender; <b>Esc</b> solta-o) e a <b>roda</b> afasta ou aproxima. Dá para subir as escadas, atravessar as pontes e nadar no Douro.': [
    '<b>WASD</b> or the arrow keys walk, <b>Shift</b> runs, <b>Space</b> jumps. The <b>mouse</b> turns the camera (click the game to capture it; <b>Esc</b> releases it) and the <b>wheel</b> zooms out or in. You can climb the stairs, cross the bridges and swim in the Douro.',
    '<b>WASD</b> o las flechas para andar, <b>Shift</b> para correr, <b>Espacio</b> para saltar. El <b>ratón</b> gira la cámara (haz clic en el juego para capturarlo; <b>Esc</b> lo suelta) y la <b>rueda</b> aleja o acerca. Puedes subir las escaleras, cruzar los puentes y nadar en el Duero.',
    '<b>WASD</b> ou les flèches pour marcher, <b>Maj</b> pour courir, <b>Espace</b> pour sauter. La <b>souris</b> tourne la caméra (cliquez dans le jeu pour la capturer ; <b>Échap</b> la libère) et la <b>molette</b> éloigne ou rapproche. On peut monter les escaliers, traverser les ponts et nager dans le Douro.',
    '<b>WASD</b> o le frecce per camminare, <b>Shift</b> per correre, <b>Spazio</b> per saltare. Il <b>mouse</b> gira la telecamera (fai clic nel gioco per catturarlo; <b>Esc</b> lo libera) e la <b>rotella</b> allontana o avvicina. Puoi salire le scale, attraversare i ponti e nuotare nel Douro.'
  ],
  'De carro': ['By car', 'En coche', 'En voiture', 'In auto'],
  'Perto de um carro estacionado, <b>F</b> entra (e sai). <b>W</b> acelera, <b>S</b> trava e faz marcha-atrás, <b>A</b> e <b>D</b> viram, <b>Espaço</b> é o travão de mão. <b>B</b> buzina, <b>C</b> olha para trás e <b>V</b> troca a distância da câmara.': [
    'Next to a parked car, <b>F</b> gets in (and out). <b>W</b> accelerates, <b>S</b> brakes and reverses, <b>A</b> and <b>D</b> steer, <b>Space</b> is the handbrake. <b>B</b> honks, <b>C</b> looks back and <b>V</b> switches the camera distance.',
    'Junto a un coche aparcado, <b>F</b> sube (y baja). <b>W</b> acelera, <b>S</b> frena y da marcha atrás, <b>A</b> y <b>D</b> giran, <b>Espacio</b> es el freno de mano. <b>B</b> toca el claxon, <b>C</b> mira atrás y <b>V</b> cambia la distancia de la cámara.',
    'Près d’une voiture garée, <b>F</b> pour monter (et descendre). <b>W</b> accélère, <b>S</b> freine et recule, <b>A</b> et <b>D</b> tournent, <b>Espace</b> est le frein à main. <b>B</b> klaxonne, <b>C</b> regarde derrière et <b>V</b> change la distance de la caméra.',
    'Vicino a un’auto parcheggiata, <b>F</b> sali (e scendi). <b>W</b> accelera, <b>S</b> frena e va in retromarcia, <b>A</b> e <b>D</b> sterzano, <b>Spazio</b> è il freno a mano. <b>B</b> suona il clacson, <b>C</b> guarda indietro e <b>V</b> cambia la distanza della telecamera.'
  ],
  'O mapa': ['The map', 'El mapa', 'La carte', 'La mappa'],
  '<b>M</b> abre o mapa: arraste para mover, a roda aproxima e um clique em qualquer sítio (ou num lugar da lista) faz a viagem rápida. <b>T</b> adianta o relógio uma hora: à noite acendem-se as janelas e os candeeiros.': [
    '<b>M</b> opens the map: drag to move, the wheel zooms and a click anywhere (or on a place in the list) fast-travels there. <b>T</b> moves the clock forward one hour: at night the windows and street lamps light up.',
    '<b>M</b> abre el mapa: arrastra para moverlo, la rueda acerca y un clic en cualquier sitio (o en un lugar de la lista) hace el viaje rápido. <b>T</b> adelanta el reloj una hora: de noche se encienden las ventanas y las farolas.',
    '<b>M</b> ouvre la carte : faites glisser pour la déplacer, la molette zoome et un clic n’importe où (ou sur un lieu de la liste) fait le voyage rapide. <b>T</b> avance l’horloge d’une heure : la nuit, les fenêtres et les réverbères s’allument.',
    '<b>M</b> apre la mappa: trascina per spostarla, la rotella ingrandisce e un clic in qualsiasi punto (o su un luogo della lista) fa il viaggio rapido. <b>T</b> manda avanti l’orologio di un’ora: di notte si accendono le finestre e i lampioni.'
  ],
  'O Porto a sério': ['The real Porto', 'El Oporto de verdad', 'Le vrai Porto', 'La vera Porto'],
  'As ruas, os prédios, as pontes e as árvores vêm do OpenStreetMap, e o relevo de um modelo de satélite: a Luiz I tem o tabuleiro de baixo junto ao rio e o de cima a uns 60 metros, como a verdadeira. Esta é a zona piloto (o Centro Histórico e Gaia); o resto do Grande Porto vem a seguir.': [
    'The streets, buildings, bridges and trees come from OpenStreetMap, and the terrain from a satellite model: the Luiz I has its lower deck by the river and the upper one about 60 metres up, like the real one. This is the pilot area (the Historic Centre and Gaia); the rest of Greater Porto comes next.',
    'Las calles, los edificios, los puentes y los árboles vienen de OpenStreetMap, y el relieve de un modelo por satélite: el Luiz I tiene el tablero inferior junto al río y el superior a unos 60 metros, como el de verdad. Esta es la zona piloto (el Centro Histórico y Gaia); el resto del Gran Oporto llegará después.',
    'Les rues, les bâtiments, les ponts et les arbres viennent d’OpenStreetMap, et le relief d’un modèle satellite : le Luiz I a son tablier inférieur au ras du fleuve et le supérieur à environ 60 mètres, comme le vrai. Voici la zone pilote (le Centre historique et Gaia) ; le reste du Grand Porto arrive ensuite.',
    'Le strade, gli edifici, i ponti e gli alberi vengono da OpenStreetMap, e il rilievo da un modello satellitare: il Luiz I ha l’impalcato inferiore vicino al fiume e quello superiore a circa 60 metri, come quello vero. Questa è la zona pilota (il Centro storico e Gaia); il resto della Grande Porto arriverà dopo.'
  ],
  'Percebido': ['Got it', 'Entendido', 'Compris', 'Capito'],

  /* ---------- definições ---------- */
  Volume: ['Volume', 'Volumen', 'Volume', 'Volume'],
  'Distância de visão': ['View distance', 'Distancia de visión', 'Distance de vue', 'Distanza visiva'],
  'Perto (1,5 km)': ['Near (1.5 km)', 'Cerca (1,5 km)', 'Proche (1,5 km)', 'Vicina (1,5 km)'],
  'Média (2,5 km)': ['Medium (2.5 km)', 'Media (2,5 km)', 'Moyenne (2,5 km)', 'Media (2,5 km)'],
  'Longe (3,5 km)': ['Far (3.5 km)', 'Lejos (3,5 km)', 'Loin (3,5 km)', 'Lontana (3,5 km)'],
  'Resolução': ['Resolution', 'Resolución', 'Résolution', 'Risoluzione'],
  Leve: ['Light', 'Ligero', 'Léger', 'Leggera'],
  'Média': ['Medium', 'Media', 'Moyenne', 'Media'],
  'Qualidade gráfica': ['Graphics quality', 'Calidad gráfica', 'Qualité graphique', 'Qualità grafica'],
  Baixa: ['Low', 'Baja', 'Basse', 'Bassa'],
  Alta: ['High', 'Alta', 'Élevée', 'Alta'],
  'Ultra (placa potente)': ['Ultra (powerful graphics card)', 'Ultra (tarjeta potente)', 'Ultra (carte puissante)', 'Ultra (scheda potente)'],
  'Total': ['Full', 'Completa', 'Complète', 'Piena'],
  'Sensibilidade do rato': ['Mouse sensitivity', 'Sensibilidad del ratón', 'Sensibilité de la souris', 'Sensibilità del mouse'],
  'Mostrar os quadros por segundo': ['Show frames per second', 'Mostrar los fotogramas por segundo', 'Afficher les images par seconde', 'Mostra i fotogrammi al secondo'],
  'Feito': ['Done', 'Hecho', 'Terminé', 'Fatto'],

  /* ---------- o mapa ---------- */
  'Mapa do Porto': ['Map of Porto', 'Mapa de Oporto', 'Carte de Porto', 'Mappa di Porto'],
  'Viagem rápida': ['Fast travel', 'Viaje rápido', 'Voyage rapide', 'Viaggio rapido'],
  'Clique num sítio do mapa ou escolha um lugar.': ['Click anywhere on the map or pick a place.', 'Haz clic en un punto del mapa o elige un lugar.', 'Cliquez n’importe où sur la carte ou choisissez un lieu.', 'Fai clic in un punto della mappa o scegli un luogo.'],
  'Fechar (M)': ['Close (M)', 'Cerrar (M)', 'Fermer (M)', 'Chiudi (M)'],
  'um sítio no mapa': ['a spot on the map', 'un punto del mapa', 'un endroit sur la carte', 'un punto della mappa'],

  /* ---------- a jogar ---------- */
  'A caminho: {lugar}': ['On the way: {lugar}', 'De camino: {lugar}', 'En route : {lugar}', 'In viaggio: {lugar}'],
  '{n} de {total} blocos de 500 m': ['{n} of {total} 500 m blocks', '{n} de {total} bloques de 500 m', '{n} sur {total} blocs de 500 m', '{n} di {total} blocchi da 500 m'],
  'Relógio: {h}': ['Clock: {h}', 'Reloj: {h}', 'Horloge : {h}', 'Orologio: {h}'],
  'O carro foi ao fundo do Douro.': ['The car sank to the bottom of the Douro.', 'El coche se hundió en el Duero.', 'La voiture a coulé au fond du Douro.', 'L’auto è finita in fondo al Douro.'],
  'F — sair do carro': ['F — get out of the car', 'F — bajar del coche', 'F — descendre de la voiture', 'F — scendi dall’auto'],
  'F — conduzir': ['F — drive', 'F — conducir', 'F — conduire', 'F — guida'],
  'A nadar no Douro': ['Swimming in the Douro', 'Nadando en el Duero', 'À la nage dans le Douro', 'A nuoto nel Douro']
};

/** O que muda no português do Brasil. */
export const BRASIL: Record<string, string> = {
  'Clique para controlar a câmara com o rato': 'Clique para controlar a câmera com o mouse',
  'A chegar…': 'Chegando…',
  'Este navegador não conseguiu abrir o modo 3D (WebGL 2). Experimente outro navegador num computador.': 'Este navegador não conseguiu abrir o modo 3D (WebGL 2). Tente outro navegador em um computador.',
  'O Porto em 3D, rua a rua, feito a partir dos mapas abertos: a Ribeira, os Clérigos, a Sé, São Bento, os dois tabuleiros da Ponte Luiz I e as caves de Gaia do outro lado do Douro. Ande a pé, pegue num carro estacionado e conduza pelas ruas a sério — íngremes, estreitas e de paralelepípedo.':
    'O Porto em 3D, rua a rua, feito a partir dos mapas abertos: a Ribeira, os Clérigos, a Sé, São Bento, os dois tabuleiros da Ponte Luiz I e as caves de Gaia do outro lado do Douro. Ande a pé, pegue um carro estacionado e dirija pelas ruas de verdade — íngremes, estreitas e de paralelepípedo.',
  'Computador com teclado e rato': 'Computador com teclado e mouse',
  'Definições': 'Configurações',
  '<b>WASD</b> ou as setas andam, <b>Shift</b> corre, <b>Espaço</b> salta. O <b>rato</b> gira a câmara (clique no jogo para o prender; <b>Esc</b> solta-o) e a <b>roda</b> afasta ou aproxima. Dá para subir as escadas, atravessar as pontes e nadar no Douro.':
    '<b>WASD</b> ou as setas andam, <b>Shift</b> corre, <b>Espaço</b> pula. O <b>mouse</b> gira a câmera (clique no jogo para prendê-lo; <b>Esc</b> solta) e a <b>rodinha</b> afasta ou aproxima. Dá para subir as escadas, atravessar as pontes e nadar no Douro.',
  'Perto de um carro estacionado, <b>F</b> entra (e sai). <b>W</b> acelera, <b>S</b> trava e faz marcha-atrás, <b>A</b> e <b>D</b> viram, <b>Espaço</b> é o travão de mão. <b>B</b> buzina, <b>C</b> olha para trás e <b>V</b> troca a distância da câmara.':
    'Perto de um carro estacionado, <b>F</b> entra (e sai). <b>W</b> acelera, <b>S</b> freia e dá ré, <b>A</b> e <b>D</b> viram, <b>Espaço</b> é o freio de mão. <b>B</b> buzina, <b>C</b> olha para trás e <b>V</b> troca a distância da câmera.',
  '<b>M</b> abre o mapa: arraste para mover, a roda aproxima e um clique em qualquer sítio (ou num lugar da lista) faz a viagem rápida. <b>T</b> adianta o relógio uma hora: à noite acendem-se as janelas e os candeeiros.':
    '<b>M</b> abre o mapa: arraste para mover, a rodinha aproxima e um clique em qualquer ponto (ou em um lugar da lista) faz a viagem rápida. <b>T</b> adianta o relógio uma hora: à noite as janelas e os postes se acendem.',
  'O Porto a sério': 'O Porto de verdade',
  'As ruas, os prédios, as pontes e as árvores vêm do OpenStreetMap, e o relevo de um modelo de satélite: a Luiz I tem o tabuleiro de baixo junto ao rio e o de cima a uns 60 metros, como a verdadeira. Esta é a zona piloto (o Centro Histórico e Gaia); o resto do Grande Porto vem a seguir.':
    'As ruas, os prédios, as pontes e as árvores vêm do OpenStreetMap, e o relevo de um modelo de satélite: a Luiz I tem o tabuleiro de baixo junto ao rio e o de cima a uns 60 metros, como a de verdade. Esta é a zona piloto (o Centro Histórico e Gaia); o resto do Grande Porto vem depois.',
  'Percebido': 'Entendi',
  'Sensibilidade do rato': 'Sensibilidade do mouse',
  'Clique num sítio do mapa ou escolha um lugar.': 'Clique em um ponto do mapa ou escolha um lugar.',
  'um sítio no mapa': 'um ponto no mapa',
  'F — conduzir': 'F — dirigir',
  'A nadar no Douro': 'Nadando no Douro'
};

addTranslations(ENTRIES, {}, BRASIL);
if (typeof document !== 'undefined') translatePage();
