/**
 * Os textos do motor das cidades (os mesmos em todos os jogos de cidade). Escrito em português de Portugal,
 * como A Invicta: cada entrada traz [en, es, fr, it] e BRASIL só o que muda no Brasil (um jogo escrito em
 * português do Brasil também vê estes, já adaptados). Cada jogo importa este dicionário antes do seu.
 */
import { addTranslations } from '../shared/i18n.js';

export { t, lang } from '../shared/i18n.js';

export const ENTRIES: Record<string, [string, string, string, string]> = {
  'um sítio no mapa': ['a spot on the map', 'un punto del mapa', 'un endroit sur la carte', 'un punto della mappa'],
  'A caminho: {lugar}': ['On the way: {lugar}', 'De camino: {lugar}', 'En route : {lugar}', 'In viaggio: {lugar}'],
  '{n} de {total} blocos de 500 m': ['{n} of {total} 500 m blocks', '{n} de {total} bloques de 500 m', '{n} sur {total} blocs de 500 m', '{n} di {total} blocchi da 500 m'],
  'Relógio: {h}': ['Clock: {h}', 'Reloj: {h}', 'Horloge : {h}', 'Orologio: {h}'],
  'Tempo: {w}': ['Weather: {w}', 'Tiempo: {w}', 'Météo : {w}', 'Meteo: {w}'],
  'sol': ['sunny', 'soleado', 'soleil', 'sole'],
  'céu nublado': ['overcast', 'nublado', 'ciel couvert', 'nuvoloso'],
  'chuva': ['rain', 'lluvia', 'pluie', 'pioggia'],
  'F — sair do carro': ['F — get out of the car', 'F — bajar del coche', 'F — descendre de la voiture', 'F — scendi dall’auto'],
  'F — conduzir': ['F — drive', 'F — conducir', 'F — conduire', 'F — guida'],

  /* ---------- a página (menu, ajuda, definições e mapa: iguais em todas as cidades) ---------- */
  'Clique para controlar a câmara com o rato': ['Click to control the camera with the mouse', 'Haz clic para controlar la cámara con el ratón', 'Cliquez pour contrôler la caméra à la souris', 'Fai clic per controllare la telecamera con il mouse'],
  'A chegar…': ['Arriving…', 'Llegando…', 'Arrivée…', 'In arrivo…'],
  'A preparar os gráficos… {n} de {total}': ['Preparing the graphics… {n} of {total}', 'Preparando los gráficos… {n} de {total}', 'Préparation des graphismes… {n} sur {total}', 'Preparazione della grafica… {n} di {total}'],
  'Sem 3D por aqui': ['No 3D here', 'Sin 3D por aquí', 'Pas de 3D ici', 'Niente 3D qui'],
  'Este navegador não conseguiu abrir o modo 3D (WebGL 2). Experimente outro navegador num computador.': [
    'This browser couldn’t open 3D mode (WebGL 2). Try another browser on a computer.',
    'Este navegador no pudo abrir el modo 3D (WebGL 2). Prueba otro navegador en un ordenador.',
    'Ce navigateur n’a pas pu ouvrir le mode 3D (WebGL 2). Essayez un autre navigateur sur un ordinateur.',
    'Questo browser non è riuscito ad aprire la modalità 3D (WebGL 2). Prova un altro browser su un computer.'
  ],
  'Começar em': ['Start at', 'Empezar en', 'Commencer à', 'Inizia da'],
  'Computador com teclado e rato': ['Computer with keyboard and mouse', 'Ordenador con teclado y ratón', 'Ordinateur avec clavier et souris', 'Computer con tastiera e mouse'],
  'Como jogar': ['How to play', 'Cómo jugar', 'Comment jouer', 'Come si gioca'],
  'Definições': ['Settings', 'Ajustes', 'Réglages', 'Impostazioni'],
  'Mapa:': ['Map:', 'Mapa:', 'Carte :', 'Mappa:'],
  '© contribuidores do OpenStreetMap': ['© OpenStreetMap contributors', '© colaboradores de OpenStreetMap', '© contributeurs d’OpenStreetMap', '© collaboratori di OpenStreetMap'],
  '(ODbL). Relevo: Copernicus DEM GLO-30 © DLR e Airbus, fornecido pela ESA. Texturas: Poly Haven (CC0). Pessoas: MakeHuman (CC0); movimento: a base de captura de movimento da CMU (mocap.cs.cmu.edu), criada com financiamento da NSF EIA-0196217.': [
    '(ODbL). Terrain: Copernicus DEM GLO-30 © DLR and Airbus, provided by ESA. Textures: Poly Haven (CC0). People: MakeHuman (CC0); motion: the data used in this project was obtained from mocap.cs.cmu.edu; the database was created with funding from NSF EIA-0196217.',
    '(ODbL). Relieve: Copernicus DEM GLO-30 © DLR y Airbus, proporcionado por la ESA. Texturas: Poly Haven (CC0). Personas: MakeHuman (CC0); movimiento: la base de captura de movimiento de la CMU (mocap.cs.cmu.edu), creada con financiación de la NSF EIA-0196217.',
    '(ODbL). Relief : Copernicus DEM GLO-30 © DLR et Airbus, fourni par l’ESA. Textures : Poly Haven (CC0). Personnages : MakeHuman (CC0) ; mouvement : la base de capture de mouvement de la CMU (mocap.cs.cmu.edu), créée avec le financement de la NSF EIA-0196217.',
    '(ODbL). Rilievo: Copernicus DEM GLO-30 © DLR e Airbus, fornito dall’ESA. Texture: Poly Haven (CC0). Persone: MakeHuman (CC0); movimento: la base di motion capture della CMU (mocap.cs.cmu.edu), creata con il finanziamento della NSF EIA-0196217.'
  ],
  'km/h': ['km/h', 'km/h', 'km/h', 'km/h'],
  'A pé': ['On foot', 'A pie', 'À pied', 'A piedi'],
  'De carro': ['By car', 'En coche', 'En voiture', 'In auto'],
  'Perto de um carro estacionado, <b>F</b> entra (e sai). <b>W</b> acelera, <b>S</b> trava e faz marcha-atrás, <b>A</b> e <b>D</b> viram, <b>Espaço</b> é o travão de mão. <b>B</b> buzina, <b>C</b> olha para trás e <b>V</b> troca a distância da câmara.': [
    'Next to a parked car, <b>F</b> gets in (and out). <b>W</b> accelerates, <b>S</b> brakes and reverses, <b>A</b> and <b>D</b> steer, <b>Space</b> is the handbrake. <b>B</b> honks, <b>C</b> looks back and <b>V</b> switches the camera distance.',
    'Junto a un coche aparcado, <b>F</b> sube (y baja). <b>W</b> acelera, <b>S</b> frena y da marcha atrás, <b>A</b> y <b>D</b> giran, <b>Espacio</b> es el freno de mano. <b>B</b> toca el claxon, <b>C</b> mira atrás y <b>V</b> cambia la distancia de la cámara.',
    'Près d’une voiture garée, <b>F</b> pour monter (et descendre). <b>W</b> accélère, <b>S</b> freine et recule, <b>A</b> et <b>D</b> tournent, <b>Espace</b> est le frein à main. <b>B</b> klaxonne, <b>C</b> regarde derrière et <b>V</b> change la distance de la caméra.',
    'Vicino a un’auto parcheggiata, <b>F</b> sali (e scendi). <b>W</b> accelera, <b>S</b> frena e va in retromarcia, <b>A</b> e <b>D</b> sterzano, <b>Spazio</b> è il freno a mano. <b>B</b> suona il clacson, <b>C</b> guarda indietro e <b>V</b> cambia la distanza della telecamera.'
  ],
  'O mapa': ['The map', 'El mapa', 'La carte', 'La mappa'],
  '<b>Y</b> muda o tempo: sol, céu nublado ou chuva. Com chuva o chão fica molhado e espelha as luzes; o tempo também muda sozinho de três em três horas.': [
    '<b>Y</b> changes the weather: sunny, overcast or rain. In the rain the ground gets wet and mirrors the lights; the weather also changes by itself every three hours.',
    '<b>Y</b> cambia el tiempo: sol, nublado o lluvia. Con lluvia el suelo se moja y refleja las luces; el tiempo también cambia solo cada tres horas.',
    '<b>Y</b> change la météo : soleil, ciel couvert ou pluie. Sous la pluie, le sol se mouille et reflète les lumières ; la météo change aussi toute seule toutes les trois heures.',
    '<b>Y</b> cambia il meteo: sole, nuvoloso o pioggia. Con la pioggia il suolo si bagna e riflette le luci; il meteo cambia anche da solo ogni tre ore.'
  ],
  '<b>M</b> abre o mapa: arraste para mover, a roda aproxima e um clique em qualquer sítio (ou num lugar da lista) faz a viagem rápida. <b>T</b> adianta o relógio uma hora: à noite acendem-se as janelas e os candeeiros.': [
    '<b>M</b> opens the map: drag to move, the wheel zooms and a click anywhere (or on a place in the list) fast-travels there. <b>T</b> moves the clock forward one hour: at night the windows and street lamps light up.',
    '<b>M</b> abre el mapa: arrastra para moverlo, la rueda acerca y un clic en cualquier sitio (o en un lugar de la lista) hace el viaje rápido. <b>T</b> adelanta el reloj una hora: de noche se encienden las ventanas y las farolas.',
    '<b>M</b> ouvre la carte : faites glisser pour la déplacer, la molette zoome et un clic n’importe où (ou sur un lieu de la liste) fait le voyage rapide. <b>T</b> avance l’horloge d’une heure : la nuit, les fenêtres et les réverbères s’allument.',
    '<b>M</b> apre la mappa: trascina per spostarla, la rotella ingrandisce e un clic in qualsiasi punto (o su un luogo della lista) fa il viaggio rapido. <b>T</b> manda avanti l’orologio di un’ora: di notte si accendono le finestre e i lampioni.'
  ],
  'Percebido': ['Got it', 'Entendido', 'Compris', 'Capito'],
  'Distância de visão': ['View distance', 'Distancia de visión', 'Distance de vue', 'Distanza visiva'],
  'Perto (1,5 km)': ['Near (1.5 km)', 'Cerca (1,5 km)', 'Proche (1,5 km)', 'Vicina (1,5 km)'],
  'Média (2,5 km)': ['Medium (2.5 km)', 'Media (2,5 km)', 'Moyenne (2,5 km)', 'Media (2,5 km)'],
  'Longe (3,5 km)': ['Far (3.5 km)', 'Lejos (3,5 km)', 'Loin (3,5 km)', 'Lontana (3,5 km)'],
  'Resolução': ['Resolution', 'Resolución', 'Résolution', 'Risoluzione'],
  'Média': ['Medium', 'Media', 'Moyenne', 'Media'],
  'Qualidade gráfica': ['Graphics quality', 'Calidad gráfica', 'Qualité graphique', 'Qualità grafica'],
  'Ultra (placa potente)': ['Ultra (powerful graphics card)', 'Ultra (tarjeta potente)', 'Ultra (carte puissante)', 'Ultra (scheda potente)'],
  'Total': ['Full', 'Completa', 'Complète', 'Piena'],
  'Sensibilidade do rato': ['Mouse sensitivity', 'Sensibilidad del ratón', 'Sensibilité de la souris', 'Sensibilità del mouse'],
  'Mostrar os quadros por segundo': ['Show frames per second', 'Mostrar los fotogramas por segundo', 'Afficher les images par seconde', 'Mostra i fotogrammi al secondo'],
  'Feito': ['Done', 'Hecho', 'Terminé', 'Fatto'],
  'Viagem rápida': ['Fast travel', 'Viaje rápido', 'Voyage rapide', 'Viaggio rapido'],
  'Comparar com o mundo real': ['Compare with the real world', 'Comparar con el mundo real', 'Comparer avec le monde réel', 'Confronta con il mondo reale'],
  'Abre este sítio noutro separador, virado para onde olha a câmara.': [
    'Opens this spot in another tab, facing where the camera looks.',
    'Abre este punto en otra pestaña, mirando hacia donde mira la cámara.',
    'Ouvre cet endroit dans un autre onglet, tourné vers où regarde la caméra.',
    'Apre questo punto in un’altra scheda, rivolto dove guarda la telecamera.'
  ],
  'Clique num sítio do mapa ou escolha um lugar.': ['Click anywhere on the map or pick a place.', 'Haz clic en un punto del mapa o elige un lugar.', 'Cliquez n’importe où sur la carte ou choisissez un lieu.', 'Fai clic in un punto della mappa o scegli un luogo.'],
  'Fechar (M)': ['Close (M)', 'Cerrar (M)', 'Fermer (M)', 'Chiudi (M)'],
  /* a legenda do mapa */
  'Transportes': ['Transport', 'Transporte', 'Transports', 'Trasporti'],
  'Compras': ['Shopping', 'Compras', 'Shopping', 'Shopping'],
  'Cultura e lazer': ['Culture and leisure', 'Cultura y ocio', 'Culture et loisirs', 'Cultura e svago'],
  'Desporto': ['Sport', 'Deporte', 'Sport', 'Sport'],
  'Saúde': ['Health', 'Salud', 'Santé', 'Salute'],
  'Ensino': ['Education', 'Educación', 'Enseignement', 'Istruzione'],
  'Parques e miradouros': ['Parks and viewpoints', 'Parques y miradores', 'Parcs et belvédères', 'Parchi e belvedere'],
  'Igrejas': ['Churches', 'Iglesias', 'Églises', 'Chiese'],
  'Serviços públicos': ['Public services', 'Servicios públicos', 'Services publics', 'Servizi pubblici'],
  'Monumentos': ['Monuments', 'Monumentos', 'Monuments', 'Monumenti']
};

/** O que muda no português do Brasil. */
export const BRASIL: Record<string, string> = {
  'um sítio no mapa': 'um ponto no mapa',
  'F — conduzir': 'F — dirigir',
  'Clique para controlar a câmara com o rato': 'Clique para controlar a câmera com o mouse',
  'A chegar…': 'Chegando…',
  'A preparar os gráficos… {n} de {total}': 'Preparando os gráficos… {n} de {total}',
  'Este navegador não conseguiu abrir o modo 3D (WebGL 2). Experimente outro navegador num computador.': 'Este navegador não conseguiu abrir o modo 3D (WebGL 2). Tente outro navegador em um computador.',
  'Computador com teclado e rato': 'Computador com teclado e mouse',
  'Definições': 'Configurações',
  'Perto de um carro estacionado, <b>F</b> entra (e sai). <b>W</b> acelera, <b>S</b> trava e faz marcha-atrás, <b>A</b> e <b>D</b> viram, <b>Espaço</b> é o travão de mão. <b>B</b> buzina, <b>C</b> olha para trás e <b>V</b> troca a distância da câmara.':
    'Perto de um carro estacionado, <b>F</b> entra (e sai). <b>W</b> acelera, <b>S</b> freia e dá ré, <b>A</b> e <b>D</b> viram, <b>Espaço</b> é o freio de mão. <b>B</b> buzina, <b>C</b> olha para trás e <b>V</b> troca a distância da câmera.',
  '<b>M</b> abre o mapa: arraste para mover, a roda aproxima e um clique em qualquer sítio (ou num lugar da lista) faz a viagem rápida. <b>T</b> adianta o relógio uma hora: à noite acendem-se as janelas e os candeeiros.':
    '<b>M</b> abre o mapa: arraste para mover, a rodinha aproxima e um clique em qualquer ponto (ou em um lugar da lista) faz a viagem rápida. <b>T</b> adianta o relógio uma hora: à noite as janelas e os postes se acendem.',
  '<b>Y</b> muda o tempo: sol, céu nublado ou chuva. Com chuva o chão fica molhado e espelha as luzes; o tempo também muda sozinho de três em três horas.':
    '<b>Y</b> muda o tempo: sol, céu nublado ou chuva. Com chuva o chão fica molhado e espelha as luzes; o tempo também muda sozinho a cada três horas.',
  'Percebido': 'Entendi',
  'Sensibilidade do rato': 'Sensibilidade do mouse',
  'Clique num sítio do mapa ou escolha um lugar.': 'Clique em um ponto do mapa ou escolha um lugar.',
  'Abre este sítio noutro separador, virado para onde olha a câmara.': 'Abre este lugar em outra aba, virado para onde a câmera olha.',
  'Desporto': 'Esporte',
  'Parques e miradouros': 'Parques e mirantes'
};

addTranslations(ENTRIES, {}, BRASIL);
