/**
 * Traduções da Cidade Maravilhosa (as do site e as do motor das cidades vêm junto). Primeiro import da
 * página: regista os dicionários e traduz o HTML antes de o jogo montar a interface. Este jogo é escrito em
 * português do Brasil: cada entrada traz [en, es, fr, it] e PORTUGAL o que muda em Portugal. Os textos comuns
 * a todas as cidades (menu, ajuda, definições, mapa) estão em src/cidade/i18n.ts.
 */
import { addTranslations, translatePage } from '../../shared/i18n.js';
import '../../shared/i18n-site.js';
import '../../cidade/i18n.ts';

export { t, lang } from '../../shared/i18n.js';

export const ENTRIES: Record<string, [string, string, string, string]> = {
  /* ---------- a página ---------- */
  'Cidade Maravilhosa': ['Cidade Maravilhosa', 'Cidade Maravilhosa', 'Cidade Maravilhosa', 'Cidade Maravilhosa'],
  'O Rio de Janeiro': ['Rio de Janeiro', 'Río de Janeiro', 'Rio de Janeiro', 'Rio de Janeiro'],
  'O Rio de Janeiro em 3D, rua a rua, feito a partir dos mapas abertos: Vila Isabel e o Boulevard 28 de Setembro, o Grajaú ao pé da serra, o Andaraí, os morros e o Maracanã logo ali. Ande a pé, pegue um carro estacionado e dirija pelas ruas de verdade, de dia e de noite.': [
    'Rio de Janeiro in 3D, street by street, built from open maps: Vila Isabel and the Boulevard 28 de Setembro, Grajaú at the foot of the hills, Andaraí, the favelas on the slopes and the Maracanã just around the corner. Walk around, grab a parked car and drive the real streets, by day and by night.',
    'Río de Janeiro en 3D, calle a calle, hecho a partir de mapas abiertos: Vila Isabel y el Boulevard 28 de Setembro, Grajaú al pie de la sierra, Andaraí, los morros y el Maracaná a la vuelta de la esquina. Pasea a pie, coge un coche aparcado y conduce por las calles de verdad, de día y de noche.',
    'Rio de Janeiro en 3D, rue par rue, construit à partir de cartes libres : Vila Isabel et le Boulevard 28 de Setembro, Grajaú au pied de la montagne, Andaraí, les morros et le Maracanã tout près. Promenez-vous à pied, prenez une voiture garée et roulez dans les vraies rues, de jour comme de nuit.',
    'Rio de Janeiro in 3D, strada per strada, costruita dalle mappe libere: Vila Isabel e il Boulevard 28 de Setembro, Grajaú ai piedi della montagna, Andaraí, i morros e il Maracanã a due passi. Gira a piedi, prendi un’auto parcheggiata e guida per le strade vere, di giorno e di notte.'
  ],
  'Entrar no Rio': ['Enter Rio', 'Entrar en Río', 'Entrer dans Rio', 'Entra a Rio'],
  'Voltar ao Rio': ['Back to Rio', 'Volver a Río', 'Retour à Rio', 'Torna a Rio'],
  '<b>WASD</b> ou as setas andam, <b>Shift</b> corre, <b>Espaço</b> pula. O <b>mouse</b> gira a câmera (clique no jogo para prendê-lo; <b>Esc</b> solta) e a <b>rodinha</b> afasta ou aproxima. Dá para subir as ladeiras do Grajaú e as escadarias dos morros.': [
    '<b>WASD</b> or the arrow keys walk, <b>Shift</b> runs, <b>Space</b> jumps. The <b>mouse</b> turns the camera (click the game to capture it; <b>Esc</b> releases it) and the <b>wheel</b> zooms out or in. You can climb the steep streets of Grajaú and the stairways of the favelas.',
    '<b>WASD</b> o las flechas para caminar, <b>Shift</b> para correr, <b>Espacio</b> para saltar. El <b>ratón</b> gira la cámara (haz clic en el juego para capturarlo; <b>Esc</b> lo suelta) y la <b>rueda</b> aleja o acerca. Puedes subir las cuestas de Grajaú y las escaleras de los morros.',
    '<b>WASD</b> ou les flèches pour marcher, <b>Maj</b> pour courir, <b>Espace</b> pour sauter. La <b>souris</b> tourne la caméra (cliquez dans le jeu pour la capturer ; <b>Échap</b> la libère) et la <b>molette</b> éloigne ou rapproche. On peut grimper les rues en pente de Grajaú et les escaliers des morros.',
    '<b>WASD</b> o le frecce per camminare, <b>Shift</b> per correre, <b>Spazio</b> per saltare. Il <b>mouse</b> gira la telecamera (fai clic nel gioco per catturarlo; <b>Esc</b> lo libera) e la <b>rotella</b> allontana o avvicina. Puoi salire le strade ripide di Grajaú e le scalinate dei morros.'
  ],
  'O Rio de verdade': ['The real Rio', 'El Río de verdad', 'Le vrai Rio', 'La vera Rio'],
  'As ruas, as casas e as árvores vêm do OpenStreetMap; os prédios que faltam nele, do Overture Maps (contornos vistos em imagens de satélite); e o relevo, de um modelo de satélite: o Corcovado, o Pão de Açúcar e a serra da Tijuca, cobertos de Mata Atlântica, sobem atrás dos bairros como os de verdade. Por enquanto, a Zona Norte, o Centro, a Zona Sul e Niterói, do outro lado da baía; São Gonçalo e a Baixada vêm depois.': [
    'The streets, houses and trees come from OpenStreetMap; the buildings missing there, from Overture Maps (outlines seen in satellite images); and the terrain from a satellite model: Corcovado, Sugarloaf Mountain and the Tijuca hills, covered in Atlantic Forest, rise behind the neighbourhoods just like the real ones. For now, the North Zone, the Centre, the South Zone and Niterói, across the bay; São Gonçalo and the Baixada come next.',
    'Las calles, las casas y los árboles vienen de OpenStreetMap; los edificios que faltan allí, de Overture Maps (contornos vistos en imágenes de satélite); y el relieve, de un modelo de satélite: el Corcovado, el Pan de Azúcar y la sierra de Tijuca, cubiertos de Mata Atlántica, se alzan detrás de los barrios como los de verdad. Por ahora, la Zona Norte, el Centro, la Zona Sur y Niterói, al otro lado de la bahía; São Gonçalo y la Baixada vienen después.',
    'Les rues, les maisons et les arbres viennent d’OpenStreetMap ; les immeubles qui y manquent, d’Overture Maps (contours repérés sur des images satellite) ; et le relief, d’un modèle satellite : le Corcovado, le Pain de Sucre et le massif de Tijuca, couverts de forêt atlantique, s’élèvent derrière les quartiers comme les vrais. Pour l’instant, la Zone Nord, le Centre, la Zone Sud et Niterói, de l’autre côté de la baie ; São Gonçalo et la Baixada suivront.',
    'Le strade, le case e gli alberi vengono da OpenStreetMap; gli edifici che lì mancano, da Overture Maps (contorni visti nelle immagini satellitari); e il rilievo da un modello satellitare: il Corcovado, il Pan di Zucchero e il massiccio della Tijuca, coperti di Mata Atlântica, si alzano dietro i quartieri come quelli veri. Per ora, la Zona Nord, il Centro, la Zona Sud e Niterói, dall’altra parte della baia; São Gonçalo e la Baixada arriveranno dopo.'
  ],
  'Mapa do Rio': ['Map of Rio', 'Mapa de Río', 'Carte de Rio', 'Mappa di Rio'],

  /* ---------- a jogar ---------- */
  'O carro afundou.': ['The car sank.', 'El coche se hundió.', 'La voiture a coulé.', 'L’auto è affondata.'],
  Nadando: ['Swimming', 'Nadando', 'À la nage', 'A nuoto']
};

/** O que muda no português de Portugal. */
export const PORTUGAL: Record<string, string> = {
  'As ruas, as casas e as árvores vêm do OpenStreetMap; os prédios que faltam nele, do Overture Maps (contornos vistos em imagens de satélite); e o relevo, de um modelo de satélite: o Corcovado, o Pão de Açúcar e a serra da Tijuca, cobertos de Mata Atlântica, sobem atrás dos bairros como os de verdade. Por enquanto, a Zona Norte, o Centro, a Zona Sul e Niterói, do outro lado da baía; São Gonçalo e a Baixada vêm depois.':
    'As ruas, as casas e as árvores vêm do OpenStreetMap; os prédios que lá faltam, do Overture Maps (contornos vistos em imagens de satélite); e o relevo, de um modelo de satélite: o Corcovado, o Pão de Açúcar e a serra da Tijuca, cobertos de Mata Atlântica, sobem atrás dos bairros como os verdadeiros. Para já, a Zona Norte, o Centro, a Zona Sul e Niterói, do outro lado da baía; São Gonçalo e a Baixada vêm depois.',
  'O Rio de Janeiro em 3D, rua a rua, feito a partir dos mapas abertos: Vila Isabel e o Boulevard 28 de Setembro, o Grajaú ao pé da serra, o Andaraí, os morros e o Maracanã logo ali. Ande a pé, pegue um carro estacionado e dirija pelas ruas de verdade, de dia e de noite.':
    'O Rio de Janeiro em 3D, rua a rua, feito a partir dos mapas abertos: Vila Isabel e o Boulevard 28 de Setembro, o Grajaú ao pé da serra, o Andaraí, os morros e o Maracanã logo ali. Ande a pé, pegue num carro estacionado e conduza pelas ruas a sério, de dia e de noite.',
  '<b>WASD</b> ou as setas andam, <b>Shift</b> corre, <b>Espaço</b> pula. O <b>mouse</b> gira a câmera (clique no jogo para prendê-lo; <b>Esc</b> solta) e a <b>rodinha</b> afasta ou aproxima. Dá para subir as ladeiras do Grajaú e as escadarias dos morros.':
    '<b>WASD</b> ou as setas andam, <b>Shift</b> corre, <b>Espaço</b> salta. O <b>rato</b> gira a câmara (clique no jogo para o prender; <b>Esc</b> solta-o) e a <b>roda</b> afasta ou aproxima. Dá para subir as ladeiras do Grajaú e as escadarias dos morros.',
  'O Rio de verdade': 'O Rio a sério',
  Nadando: 'A nadar'
};

addTranslations(ENTRIES, PORTUGAL, {});
if (typeof document !== 'undefined') translatePage();
