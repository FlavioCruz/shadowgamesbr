/**
 * Traduções d'A Invicta (as do site vêm junto). Primeiro import da página: regista os dicionários e traduz
 * o HTML antes de o jogo montar a interface. Este jogo é escrito em português de Portugal: o original é o
 * de Portugal, cada entrada traz [en, es, fr, it] e BRASIL só o que muda no Brasil.
 */
import { addTranslations, translatePage } from '../../shared/i18n.js';
import '../../shared/i18n-site.js';
import '../../cidade/i18n.ts';

export { t, lang } from '../../shared/i18n.js';

export const ENTRIES: Record<string, [string, string, string, string]> = {
  /* ---------- a página ---------- */
  'A Invicta': ['A Invicta', 'A Invicta', 'A Invicta', 'A Invicta'],
  'O Porto': ['Porto', 'Oporto', 'Porto', 'Porto'],
  'O Porto em 3D, rua a rua, feito a partir dos mapas abertos: a Ribeira, os Clérigos, a Sé, São Bento, os dois tabuleiros da Ponte Luiz I e as caves de Gaia do outro lado do Douro. Ande a pé, pegue num carro estacionado e conduza pelas ruas a sério — íngremes, estreitas e de paralelepípedo.': [
    'Porto in 3D, street by street, built from open maps: the Ribeira, the Clérigos tower, the Cathedral, São Bento, both decks of the Luiz I Bridge and the port wine cellars of Gaia across the Douro. Walk around, grab a parked car and drive the real streets — steep, narrow and cobbled.',
    'Oporto en 3D, calle a calle, hecho a partir de mapas abiertos: la Ribeira, los Clérigos, la Catedral, São Bento, los dos tableros del Puente Luiz I y las bodegas de Gaia al otro lado del Duero. Pasea a pie, coge un coche aparcado y conduce por las calles de verdad: empinadas, estrechas y adoquinadas.',
    'Porto en 3D, rue par rue, construit à partir de cartes libres : la Ribeira, les Clérigos, la Cathédrale, São Bento, les deux tabliers du pont Luiz I et les caves de Gaia de l’autre côté du Douro. Promenez-vous à pied, prenez une voiture garée et roulez dans les vraies rues — raides, étroites et pavées.',
    'Porto in 3D, strada per strada, costruita dalle mappe libere: la Ribeira, i Clérigos, la Cattedrale, São Bento, i due impalcati del ponte Luiz I e le cantine di Gaia dall’altra parte del Douro. Gira a piedi, prendi un’auto parcheggiata e guida per le strade vere: ripide, strette e lastricate.'
  ],
  'Entrar no Porto': ['Enter Porto', 'Entrar en Oporto', 'Entrer dans Porto', 'Entra a Porto'],
  'Voltar ao Porto': ['Back to Porto', 'Volver a Oporto', 'Retour à Porto', 'Torna a Porto'],

  /* ---------- como jogar ---------- */
  '<b>WASD</b> ou as setas andam, <b>Shift</b> corre, <b>Espaço</b> salta. O <b>rato</b> gira a câmara (clique no jogo para o prender; <b>Esc</b> solta-o) e a <b>roda</b> afasta ou aproxima. Dá para subir as escadas, atravessar as pontes e nadar no Douro.': [
    '<b>WASD</b> or the arrow keys walk, <b>Shift</b> runs, <b>Space</b> jumps. The <b>mouse</b> turns the camera (click the game to capture it; <b>Esc</b> releases it) and the <b>wheel</b> zooms out or in. You can climb the stairs, cross the bridges and swim in the Douro.',
    '<b>WASD</b> o las flechas para andar, <b>Shift</b> para correr, <b>Espacio</b> para saltar. El <b>ratón</b> gira la cámara (haz clic en el juego para capturarlo; <b>Esc</b> lo suelta) y la <b>rueda</b> aleja o acerca. Puedes subir las escaleras, cruzar los puentes y nadar en el Duero.',
    '<b>WASD</b> ou les flèches pour marcher, <b>Maj</b> pour courir, <b>Espace</b> pour sauter. La <b>souris</b> tourne la caméra (cliquez dans le jeu pour la capturer ; <b>Échap</b> la libère) et la <b>molette</b> éloigne ou rapproche. On peut monter les escaliers, traverser les ponts et nager dans le Douro.',
    '<b>WASD</b> o le frecce per camminare, <b>Shift</b> per correre, <b>Spazio</b> per saltare. Il <b>mouse</b> gira la telecamera (fai clic nel gioco per catturarlo; <b>Esc</b> lo libera) e la <b>rotella</b> allontana o avvicina. Puoi salire le scale, attraversare i ponti e nuotare nel Douro.'
  ],
  'O Porto a sério': ['The real Porto', 'El Oporto de verdad', 'Le vrai Porto', 'La vera Porto'],
  'As ruas, os prédios, as pontes e as árvores vêm do OpenStreetMap, e o relevo de um modelo de satélite: a Luiz I tem o tabuleiro de baixo junto ao rio e o de cima a uns 60 metros, como a verdadeira. Já é o Grande Porto: o Porto, Gaia, Matosinhos, a Maia e Gondomar, com as pontes todas; o resto da área metropolitana vem a seguir.': [
    'The streets, buildings, bridges and trees come from OpenStreetMap, and the terrain from a satellite model: the Luiz I has its lower deck by the river and the upper one about 60 metres up, like the real one. It is now Greater Porto: Porto, Gaia, Matosinhos, Maia and Gondomar, with all the bridges; the rest of the metropolitan area comes next.',
    'Las calles, los edificios, los puentes y los árboles vienen de OpenStreetMap, y el relieve de un modelo por satélite: el Luiz I tiene el tablero inferior junto al río y el superior a unos 60 metros, como el de verdad. Ya es el Gran Oporto: Oporto, Gaia, Matosinhos, Maia y Gondomar, con todos los puentes; el resto del área metropolitana llegará después.',
    'Les rues, les bâtiments, les ponts et les arbres viennent d’OpenStreetMap, et le relief d’un modèle satellite : le Luiz I a son tablier inférieur au ras du fleuve et le supérieur à environ 60 mètres, comme le vrai. C’est désormais le Grand Porto : Porto, Gaia, Matosinhos, Maia et Gondomar, avec tous les ponts ; le reste de l’aire métropolitaine arrive ensuite.',
    'Le strade, gli edifici, i ponti e gli alberi vengono da OpenStreetMap, e il rilievo da un modello satellitare: il Luiz I ha l’impalcato inferiore vicino al fiume e quello superiore a circa 60 metri, come quello vero. Ora è la Grande Porto: Porto, Gaia, Matosinhos, Maia e Gondomar, con tutti i ponti; il resto dell’area metropolitana arriverà dopo.'
  ],

  /* ---------- definições ---------- */
  Volume: ['Volume', 'Volumen', 'Volume', 'Volume'],
  Leve: ['Light', 'Ligero', 'Léger', 'Leggera'],
  Baixa: ['Low', 'Baja', 'Basse', 'Bassa'],
  Alta: ['High', 'Alta', 'Élevée', 'Alta'],

  /* ---------- o mapa ---------- */
  'Mapa do Porto': ['Map of Porto', 'Mapa de Oporto', 'Carte de Porto', 'Mappa di Porto'],

  /* ---------- a jogar ---------- */
  'O carro foi ao fundo do Douro.': ['The car sank to the bottom of the Douro.', 'El coche se hundió en el Duero.', 'La voiture a coulé au fond du Douro.', 'L’auto è finita in fondo al Douro.'],
  'A nadar no Douro': ['Swimming in the Douro', 'Nadando en el Duero', 'À la nage dans le Douro', 'A nuoto nel Douro']
};

/** O que muda no português do Brasil. */
export const BRASIL: Record<string, string> = {
  'O Porto em 3D, rua a rua, feito a partir dos mapas abertos: a Ribeira, os Clérigos, a Sé, São Bento, os dois tabuleiros da Ponte Luiz I e as caves de Gaia do outro lado do Douro. Ande a pé, pegue num carro estacionado e conduza pelas ruas a sério — íngremes, estreitas e de paralelepípedo.':
    'O Porto em 3D, rua a rua, feito a partir dos mapas abertos: a Ribeira, os Clérigos, a Sé, São Bento, os dois tabuleiros da Ponte Luiz I e as caves de Gaia do outro lado do Douro. Ande a pé, pegue um carro estacionado e dirija pelas ruas de verdade — íngremes, estreitas e de paralelepípedo.',
  '<b>WASD</b> ou as setas andam, <b>Shift</b> corre, <b>Espaço</b> salta. O <b>rato</b> gira a câmara (clique no jogo para o prender; <b>Esc</b> solta-o) e a <b>roda</b> afasta ou aproxima. Dá para subir as escadas, atravessar as pontes e nadar no Douro.':
    '<b>WASD</b> ou as setas andam, <b>Shift</b> corre, <b>Espaço</b> pula. O <b>mouse</b> gira a câmera (clique no jogo para prendê-lo; <b>Esc</b> solta) e a <b>rodinha</b> afasta ou aproxima. Dá para subir as escadas, atravessar as pontes e nadar no Douro.',
  'O Porto a sério': 'O Porto de verdade',
  'As ruas, os prédios, as pontes e as árvores vêm do OpenStreetMap, e o relevo de um modelo de satélite: a Luiz I tem o tabuleiro de baixo junto ao rio e o de cima a uns 60 metros, como a verdadeira. Já é o Grande Porto: o Porto, Gaia, Matosinhos, a Maia e Gondomar, com as pontes todas; o resto da área metropolitana vem a seguir.':
    'As ruas, os prédios, as pontes e as árvores vêm do OpenStreetMap, e o relevo de um modelo de satélite: a Luiz I tem o tabuleiro de baixo junto ao rio e o de cima a uns 60 metros, como a de verdade. Já é o Grande Porto: o Porto, Gaia, Matosinhos, a Maia e Gondomar, com todas as pontes; o resto da região metropolitana vem depois.',
  'A nadar no Douro': 'Nadando no Douro'
};

addTranslations(ENTRIES, {}, BRASIL);
if (typeof document !== 'undefined') translatePage();
