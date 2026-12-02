/**
 * Traduções de Lasca a Lasca (as do site vêm junto). Primeiro import da página: registra os dicionários
 * e traduz o HTML antes de o jogo montar o placar e a loja. Os módulos do jogo pegam t() daqui.
 * Cada entrada: 'original em pt-BR': [en, es, fr, it]. PORTUGAL: só o que muda em pt-PT.
 */
import { addTranslations, translatePage } from '../../shared/i18n.js';
import '../../shared/i18n-site.js';

export { t, localize } from '../../shared/i18n.js';

export const ENTRIES = {
  /* ---------- ferramentas ---------- */
  Mãos: ['Hands', 'Manos', 'Mains', 'Mani'],
  'Arranca lascas da casca com os dedos.': ['Rips splinters off the bark with your fingers.', 'Arranca astillas de la corteza con los dedos.', 'Arrache des copeaux de l’écorce avec les doigts.', 'Strappa schegge dalla corteccia con le dita.'],
  Canivete: ['Pocketknife', 'Navaja', 'Canif', 'Coltellino'],
  'Uma lâmina pequena tira lascas finas.': ['A small blade takes off thin splinters.', 'Una hoja pequeña saca astillas finas.', 'Une petite lame enlève de fins copeaux.', 'Una piccola lama toglie schegge sottili.'],
  'Formão e martelo': ['Chisel and hammer', 'Formón y martillo', 'Ciseau et marteau', 'Scalpello e martello'],
  'Bate e tira lascas grossas.': ['Hammer away and take off thick splinters.', 'Golpea y saca astillas gruesas.', 'Frappez et enlevez de gros copeaux.', 'Batti e togli schegge spesse.'],
  Machadinha: ['Hatchet', 'Hacha de mano', 'Hachette', 'Accetta'],
  'Golpes curtos e rápidos.': ['Short, quick blows.', 'Golpes cortos y rápidos.', 'Des coups courts et rapides.', 'Colpi brevi e rapidi.'],
  'Machado de lenhador': ['Woodcutter’s axe', 'Hacha de leñador', 'Hache de bûcheron', 'Ascia da boscaiolo'],
  'O clássico: cada golpe arranca um naco.': ['The classic: every blow takes out a chunk.', 'El clásico: cada golpe arranca un trozo.', 'Le classique : chaque coup arrache un morceau.', 'Il classico: ogni colpo stacca un pezzo.'],
  Serrote: ['Handsaw', 'Serrucho', 'Égoïne', 'Sega a mano'],
  'Corta fundo, sem parar.': ['Cuts deep, nonstop.', 'Corta hondo, sin parar.', 'Coupe profond, sans s’arrêter.', 'Taglia a fondo, senza sosta.'],
  Motosserra: ['Chainsaw', 'Motosierra', 'Tronçonneuse', 'Motosega'],
  'Derruba uma árvore em um minuto.': ['Fells a tree in a minute.', 'Tala un árbol en un minuto.', 'Abat un arbre en une minute.', 'Abbatte un albero in un minuto.'],
  'Motosserra profissional': ['Professional chainsaw', 'Motosierra profesional', 'Tronçonneuse professionnelle', 'Motosega professionale'],
  'Sabre longo e corrente reforçada.': ['Long bar and reinforced chain.', 'Espada larga y cadena reforzada.', 'Guide longue et chaîne renforcée.', 'Barra lunga e catena rinforzata.'],
  'Serra de corrente dupla': ['Twin-chain saw', 'Sierra de doble cadena', 'Scie à double chaîne', 'Sega a doppia catena'],
  'Duas correntes girando ao mesmo tempo.': ['Two chains spinning at once.', 'Dos cadenas girando a la vez.', 'Deux chaînes qui tournent en même temps.', 'Due catene che girano insieme.'],

  /* ---------- carga ---------- */
  Bolso: ['Pocket', 'Bolsillo', 'Poche', 'Tasca'],
  'Sacola de pano': ['Cloth bag', 'Bolsa de tela', 'Sac en tissu', 'Sacca di stoffa'],
  'Cesto nas costas': ['Back basket', 'Cesto a la espalda', 'Hotte', 'Gerla'],
  'Carrinho de mão': ['Wheelbarrow', 'Carretilla', 'Brouette', 'Carriola'],
  'Carroça de puxar': ['Pull cart', 'Carreta de tiro', 'Charrette à bras', 'Carretto a mano'],
  'Reboque de mão': ['Hand trailer', 'Remolque de mano', 'Remorque à bras', 'Rimorchio a mano'],

  /* ---------- veículos ---------- */
  'Trator com guincho': ['Winch tractor', 'Tractor con cabrestante', 'Tracteur à treuil', 'Trattore con verricello'],
  'Engata o cabo e puxa a árvore pela raiz.': ['Hooks the cable and pulls the tree out by the roots.', 'Engancha el cable y arranca el árbol de raíz.', 'Accroche le câble et arrache l’arbre par les racines.', 'Aggancia il cavo e sradica l’albero dalle radici.'],
  'Arrancadora florestal': ['Forest grubber', 'Arrancadora forestal', 'Arracheuse forestière', 'Sradicatrice forestale'],
  'Uma garra que arranca e empilha em segundos.': ['A claw that pulls up and stacks in seconds.', 'Una garra que arranca y apila en segundos.', 'Une pince qui arrache et empile en quelques secondes.', 'Una pinza che sradica e impila in pochi secondi.'],
  'Cortadeira múltipla': ['Multi-feller', 'Taladora múltiple', 'Abatteuse multiple', 'Abbattitrice multipla'],
  'Pega várias árvores de uma vez com o disco gigante.': ['Grabs several trees at once with its giant disc.', 'Agarra varios árboles a la vez con el disco gigante.', 'Attrape plusieurs arbres d’un coup avec son disque géant.', 'Afferra diversi alberi alla volta con il disco gigante.'],

  /* ---------- palitos e árvores ---------- */
  'Palito simples': ['Plain toothpick', 'Palillo simple', 'Cure-dent simple', 'Stuzzicadenti semplice'],
  'Palito de ponta dupla': ['Double-pointed toothpick', 'Palillo de doble punta', 'Cure-dent à double pointe', 'Stuzzicadenti a doppia punta'],
  'Palito envernizado': ['Varnished toothpick', 'Palillo barnizado', 'Cure-dent verni', 'Stuzzicadenti verniciato'],
  'Palito de festa': ['Party toothpick', 'Palillo de fiesta', 'Cure-dent de fête', 'Stuzzicadenti da festa'],
  'Palito de bambu': ['Bamboo toothpick', 'Palillo de bambú', 'Cure-dent en bambou', 'Stuzzicadenti di bambù'],
  'Palito sabor menta': ['Mint-flavored toothpick', 'Palillo sabor menta', 'Cure-dent à la menthe', 'Stuzzicadenti alla menta'],
  'Palito de luxo com estojo': ['Luxury toothpick with case', 'Palillo de lujo con estuche', 'Cure-dent de luxe avec étui', 'Stuzzicadenti di lusso con astuccio'],
  Pinheiro: ['Pine', 'Pino', 'Pin', 'Pino'],
  Eucalipto: ['Eucalyptus', 'Eucalipto', 'Eucalyptus', 'Eucalipto'],
  Carvalho: ['Oak', 'Roble', 'Chêne', 'Quercia'],
  PALITOS: ['TOOTHPICKS', 'PALILLOS', 'CURE-DENTS', 'STUZZICADENTI'],

  /* ---------- loja ---------- */
  'A pé': ['On foot', 'A pie', 'À pied', 'A piedi'],
  Veículos: ['Vehicles', 'Vehículos', 'Véhicules', 'Veicoli'],
  Fábrica: ['Factory', 'Fábrica', 'Usine', 'Fabbrica'],
  'nível {n}': ['level {n}', 'nivel {n}', 'niveau {n}', 'livello {n}'],
  '{text} Arranca {rate}/s.': ['{text} Rips {rate}/s.', '{text} Arranca {rate}/s.', '{text} Arrache {rate}/s.', '{text} Strappa {rate}/s.'],
  'em uso': ['in use', 'en uso', 'équipé', 'in uso'],
  'Leva {kg} de madeira.': ['Carries {kg} of wood.', 'Lleva {kg} de madera.', 'Transporte {kg} de bois.', 'Porta {kg} di legna.'],
  Força: ['Strength', 'Fuerza', 'Force', 'Forza'],
  '+{pct}% de velocidade para arrancar, a pé e com a garra dos veículos. Hoje: {rate}/s.': [
    '+{pct}% ripping speed, on foot and with the vehicles’ claw. Now: {rate}/s.',
    '+{pct}% de velocidad para arrancar, a pie y con la garra de los vehículos. Ahora: {rate}/s.',
    '+{pct} % de vitesse d’arrachage, à pied et avec la pince des véhicules. Actuellement : {rate}/s.',
    '+{pct}% di velocità nello strappare, a piedi e con la pinza dei veicoli. Ora: {rate}/s.'
  ],
  'Reforço da carga': ['Load reinforcement', 'Refuerzo de carga', 'Renfort de charge', 'Rinforzo del carico'],
  '+{pct}% de carga, a pé e na caçamba dos veículos. Hoje: {kg}.': [
    '+{pct}% load, on foot and in the vehicles’ bed. Now: {kg}.',
    '+{pct}% de carga, a pie y en la caja de los vehículos. Ahora: {kg}.',
    '+{pct} % de charge, à pied et dans la benne des véhicules. Actuellement : {kg}.',
    '+{pct}% di carico, a piedi e nel cassone dei veicoli. Ora: {kg}.'
  ],
  'até {n} árvores': ['up to {n} trees', 'hasta {n} árboles', 'jusqu’à {n} arbres', 'fino a {n} alberi'],
  '1 árvore': ['1 tree', '1 árbol', '1 arbre', '1 albero'],
  '{text} Carga {kg} · {trees} a cada {s} s.': ['{text} Load {kg} · {trees} every {s} s.', '{text} Carga {kg} · {trees} cada {s} s.', '{text} Charge {kg} · {trees} toutes les {s} s.', '{text} Carico {kg} · {trees} ogni {s} s.'],
  dirigindo: ['driving', 'conduciendo', 'au volant', 'alla guida'],
  'na garagem': ['in the garage', 'en el garaje', 'au garage', 'in garage'],
  'Cada palito passa a valer {price} (hoje: {now}).': [
    'Each toothpick becomes worth {price} (now: {now}).',
    'Cada palillo pasa a valer {price} (ahora: {now}).',
    'Chaque cure-dent vaut désormais {price} (actuellement : {now}).',
    'Ogni stuzzicadenti varrà {price} (ora: {now}).'
  ],
  'Máquina mais rápida': ['Faster machine', 'Máquina más rápida', 'Machine plus rapide', 'Macchina più veloce'],
  '+{pct}% de velocidade. Hoje: {n} palitos/s.': ['+{pct}% speed. Now: {n} toothpicks/s.', '+{pct}% de velocidad. Ahora: {n} palillos/s.', '+{pct} % de vitesse. Actuellement : {n} cure-dents/s.', '+{pct}% di velocità. Ora: {n} stuzzicadenti/s.'],
  'Nova linha de produção': ['New production line', 'Nueva línea de producción', 'Nouvelle chaîne de production', 'Nuova linea di produzione'],
  'Dobra o que a fábrica faz por segundo.': ['Doubles what the factory makes per second.', 'Duplica lo que la fábrica produce por segundo.', 'Double ce que l’usine produit par seconde.', 'Raddoppia quello che la fabbrica produce al secondo.'],
  '1 linha': ['1 line', '1 línea', '1 chaîne', '1 linea'],
  '{n} linhas': ['{n} lines', '{n} líneas', '{n} chaînes', '{n} linee'],
  'Vendedor automático': ['Automatic seller', 'Vendedor automático', 'Vendeur automatique', 'Venditore automatico'],
  'Vende os palitos assim que ficam prontos (também com o jogo fechado).': [
    'Sells the toothpicks as soon as they are ready (even with the game closed).',
    'Vende los palillos en cuanto están listos (también con el juego cerrado).',
    'Vend les cure-dents dès qu’ils sont prêts (même jeu fermé).',
    'Vende gli stuzzicadenti appena sono pronti (anche a gioco chiuso).'
  ],
  Comprado: ['Bought', 'Comprado', 'Acheté', 'Acquistato'],
  Usar: ['Use', 'Usar', 'Utiliser', 'Usa'],
  Máximo: ['Max', 'Máximo', 'Max', 'Massimo'],

  /* ---------- placar e avisos ---------- */
  '{n} palitos/s': ['{n} toothpicks/s', '{n} palillos/s', '{n} cure-dents/s', '{n} stuzzicadenti/s'],
  'Vender madeira crua ({value})': ['Sell raw wood ({value})', 'Vender madera en bruto ({value})', 'Vendre le bois brut ({value})', 'Vendi legna grezza ({value})'],
  'Vender madeira crua': ['Sell raw wood', 'Vender madera en bruto', 'Vendre le bois brut', 'Vendi legna grezza'],
  '{wood} de {max}': ['{wood} of {max}', '{wood} de {max}', '{wood} sur {max}', '{wood} su {max}'],
  '{tree} derrubado!': ['{tree} down!', '¡{tree} derribado!', '{tree} abattu !', 'Albero abbattuto: {tree}!'],
  'Seu veículo está na garagem, ao lado da fábrica': ['Your vehicle is in the garage, next to the factory', 'Tu vehículo está en el garaje, junto a la fábrica', 'Votre véhicule est au garage, à côté de l’usine', 'Il tuo veicolo è in garage, accanto alla fabbrica'],
  '+{kg} no funil': ['+{kg} in the hopper', '+{kg} en la tolva', '+{kg} dans la trémie', '+{kg} nella tramoggia'],
  'Veículo novo na garagem, ao lado da fábrica!': ['New vehicle in the garage, next to the factory!', '¡Vehículo nuevo en el garaje, junto a la fábrica!', 'Nouveau véhicule au garage, à côté de l’usine !', 'Nuovo veicolo in garage, accanto alla fabbrica!'],
  'Carga cheia: leve até o funil da fábrica': ['Load full: take it to the factory hopper', 'Carga llena: llévala a la tolva de la fábrica', 'Chargement plein : apportez-le à la trémie de l’usine', 'Carico pieno: portalo alla tramoggia della fabbrica'],
  'Segure o clique (ou F) perto de uma árvore para arrancá-la · E desce': [
    'Hold click (or F) near a tree to pull it up · E gets out',
    'Mantén el clic (o F) cerca de un árbol para arrancarlo · E para bajar',
    'Maintenez le clic (ou F) près d’un arbre pour l’arracher · E pour descendre',
    'Tieni premuto il clic (o F) vicino a un albero per sradicarlo · E per scendere'
  ],
  'Carga cheia! Leve a madeira até o funil vermelho da fábrica': [
    'Load full! Take the wood to the factory’s red hopper',
    '¡Carga llena! Lleva la madera a la tolva roja de la fábrica',
    'Chargement plein ! Apportez le bois à la trémie rouge de l’usine',
    'Carico pieno! Porta la legna alla tramoggia rossa della fabbrica'
  ],
  'Aperte E para subir: {vehicle}': ['Press E to get in: {vehicle}', 'Pulsa E para subir: {vehicle}', 'Appuyez sur E pour monter : {vehicle}', 'Premi E per salire: {vehicle}'],
  'Segure o clique (ou F) para arrancar lascas': ['Hold click (or F) to rip off splinters', 'Mantén el clic (o F) para arrancar astillas', 'Maintenez le clic (ou F) pour arracher des copeaux', 'Tieni premuto il clic (o F) per strappare schegge'],
  'Mire num tronco de árvore': ['Aim at a tree trunk', 'Apunta a un tronco de árbol', 'Visez un tronc d’arbre', 'Mira a un tronco d’albero'],
  'Clique na tela para olhar com o mouse': ['Click the screen to look around with the mouse', 'Haz clic en la pantalla para mirar con el ratón', 'Cliquez sur l’écran pour regarder avec la souris', 'Clicca sullo schermo per guardarti intorno con il mouse'],
  'Tem certeza? Clique de novo': ['Are you sure? Click again', '¿Seguro? Haz clic de nuevo', 'Vous êtes sûr ? Cliquez encore', 'Sei sicuro? Clicca di nuovo'],
  'Recomeçar do zero': ['Start over from scratch', 'Empezar de cero', 'Recommencer à zéro', 'Ricomincia da zero'],
  'Enquanto você estava fora': ['While you were away', 'Mientras estabas fuera', 'Pendant votre absence', 'Mentre eri via'],
  'Em {time}, a fábrica transformou <b>{kg}</b> de madeira em palitos: <b>+{value}</b>.': [
    'In {time}, the factory turned <b>{kg}</b> of wood into toothpicks: <b>+{value}</b>.',
    'En {time}, la fábrica convirtió <b>{kg}</b> de madera en palillos: <b>+{value}</b>.',
    'En {time}, l’usine a transformé <b>{kg}</b> de bois en cure-dents : <b>+{value}</b>.',
    'In {time}, la fabbrica ha trasformato <b>{kg}</b> di legna in stuzzicadenti: <b>+{value}</b>.'
  ],

  /* ---------- a página ---------- */
  Dinheiro: ['Money', 'Dinero', 'Argent', 'Soldi'],
  Renda: ['Income', 'Ingresos', 'Revenu', 'Entrate'],
  'Fábrica de palitos': ['Toothpick factory', 'Fábrica de palillos', 'Usine de cure-dents', 'Fabbrica di stuzzicadenti'],
  'Madeira no funil': ['Wood in the hopper', 'Madera en la tolva', 'Bois dans la trémie', 'Legna nella tramoggia'],
  Faz: ['Makes', 'Produce', 'Produit', 'Produce'],
  Prontos: ['Ready', 'Listos', 'Prêts', 'Pronti'],
  Vender: ['Sell', 'Vender', 'Vendre', 'Vendi'],
  'Vende a madeira do funil crua, pela metade do preço do palito simples': [
    'Sells the wood in the hopper raw, at half the price of a plain toothpick',
    'Vende la madera de la tolva en bruto, a la mitad del precio del palillo simple',
    'Vend le bois de la trémie brut, à moitié prix du cure-dent simple',
    'Vende la legna della tramoggia grezza, a metà prezzo dello stuzzicadenti semplice'
  ],
  'Loja <kbd>B</kbd>': ['Shop <kbd>B</kbd>', 'Tienda <kbd>B</kbd>', 'Boutique <kbd>B</kbd>', 'Negozio <kbd>B</kbd>'],
  Loja: ['Shop', 'Tienda', 'Boutique', 'Negozio'],
  Fechar: ['Close', 'Cerrar', 'Fermer', 'Chiudi'],
  PULAR: ['JUMP', 'SALTAR', 'SAUTER', 'SALTA'],
  VEÍCULO: ['VEHICLE', 'VEHÍCULO', 'VÉHICULE', 'VEICOLO'],
  ARRANCAR: ['RIP', 'ARRANCAR', 'ARRACHER', 'STRAPPA'],
  'Lasca <span>a</span> Lasca': ['Chip <span>by</span> Chip', 'Astilla <span>a</span> Astilla', 'Copeau <span>par</span> Copeau', 'Scheggia <span>dopo</span> Scheggia'],
  'Uma floresta inteira e uma fábrica de palitos de dente. Comece arrancando lascas das árvores com as mãos, leve a madeira até o funil da fábrica e venda os palitos. Depois vêm as ferramentas, as motosserras e os veículos que arrancam árvores inteiras pela raiz.': [
    'A whole forest and a toothpick factory. Start by ripping splinters off the trees with your hands, take the wood to the factory hopper and sell the toothpicks. Then come the tools, the chainsaws and the vehicles that pull whole trees out by the roots.',
    'Un bosque entero y una fábrica de palillos de dientes. Empieza arrancando astillas de los árboles con las manos, lleva la madera a la tolva de la fábrica y vende los palillos. Después vienen las herramientas, las motosierras y los vehículos que arrancan árboles enteros de raíz.',
    'Une forêt entière et une usine de cure-dents. Commencez par arracher des copeaux aux arbres à mains nues, apportez le bois à la trémie de l’usine et vendez les cure-dents. Viennent ensuite les outils, les tronçonneuses et les véhicules qui arrachent des arbres entiers par les racines.',
    'Un’intera foresta e una fabbrica di stuzzicadenti. Inizia strappando schegge dagli alberi a mani nude, porta la legna alla tramoggia della fabbrica e vendi gli stuzzicadenti. Poi arrivano gli attrezzi, le motoseghe e i veicoli che sradicano alberi interi.'
  ],
  '<b>WASD</b> andar · <b>mouse</b> olhar · <b>Shift</b> correr · <b>Espaço</b> pular': [
    '<b>WASD</b> walk · <b>mouse</b> look · <b>Shift</b> run · <b>Space</b> jump',
    '<b>WASD</b> andar · <b>ratón</b> mirar · <b>Shift</b> correr · <b>Espacio</b> saltar',
    '<b>ZQSD</b> marcher · <b>souris</b> regarder · <b>Maj</b> courir · <b>Espace</b> sauter',
    '<b>WASD</b> cammina · <b>mouse</b> guarda · <b>Shift</b> corri · <b>Spazio</b> salta'
  ],
  'Mire num tronco e <b>segure o clique</b> (ou <b>F</b>) para arrancar lascas': [
    'Aim at a trunk and <b>hold click</b> (or <b>F</b>) to rip off splinters',
    'Apunta a un tronco y <b>mantén el clic</b> (o <b>F</b>) para arrancar astillas',
    'Visez un tronc et <b>maintenez le clic</b> (ou <b>F</b>) pour arracher des copeaux',
    'Mira a un tronco e <b>tieni premuto il clic</b> (o <b>F</b>) per strappare schegge'
  ],
  'Leve a madeira até o <b>funil vermelho</b> da fábrica; <b>B</b> abre a loja': [
    'Take the wood to the factory’s <b>red hopper</b>; <b>B</b> opens the shop',
    'Lleva la madera a la <b>tolva roja</b> de la fábrica; <b>B</b> abre la tienda',
    'Apportez le bois à la <b>trémie rouge</b> de l’usine ; <b>B</b> ouvre la boutique',
    'Porta la legna alla <b>tramoggia rossa</b> della fabbrica; <b>B</b> apre il negozio'
  ],
  'Com um veículo: <b>E</b> sobe e desce, <b>segure o clique</b> para arrancar a árvore inteira': [
    'With a vehicle: <b>E</b> gets in and out, <b>hold click</b> to pull up the whole tree',
    'Con un vehículo: <b>E</b> para subir y bajar, <b>mantén el clic</b> para arrancar el árbol entero',
    'Avec un véhicule : <b>E</b> pour monter et descendre, <b>maintenez le clic</b> pour arracher l’arbre entier',
    'Con un veicolo: <b>E</b> per salire e scendere, <b>tieni premuto il clic</b> per sradicare l’albero intero'
  ],
  'As árvores derrubadas voltam a crescer. A fábrica continua trabalhando com o jogo fechado.': [
    'Felled trees grow back. The factory keeps working while the game is closed.',
    'Los árboles talados vuelven a crecer. La fábrica sigue trabajando con el juego cerrado.',
    'Les arbres abattus repoussent. L’usine continue de travailler quand le jeu est fermé.',
    'Gli alberi abbattuti ricrescono. La fabbrica continua a lavorare anche a gioco chiuso.'
  ],
  'Sem 3D por aqui': ['No 3D here', 'Sin 3D por aquí', 'Pas de 3D ici', 'Niente 3D qui'],
  'Este navegador não conseguiu abrir o modo 3D (WebGL). Tente outro navegador ou atualize o seu.': [
    'This browser couldn’t start 3D mode (WebGL). Try another browser or update yours.',
    'Este navegador no pudo abrir el modo 3D (WebGL). Prueba otro navegador o actualiza el tuyo.',
    'Ce navigateur n’a pas pu lancer le mode 3D (WebGL). Essayez un autre navigateur ou mettez le vôtre à jour.',
    'Questo browser non è riuscito ad avviare la modalità 3D (WebGL). Prova un altro browser o aggiorna il tuo.'
  ],
  /* ---------- ajudantes ---------- */
  Ajudantes: ['Helpers', 'Ayudantes', 'Aides', 'Aiutanti'],
  'Aprendiz com canivete': ['Apprentice with a pocketknife', 'Aprendiz con navaja', 'Apprenti au canif', 'Apprendista col coltellino'],
  'Tira lascas pequenas e leva no bolso.': ['Takes small splinters and carries them in a pocket.', 'Saca astillas pequeñas y las lleva en el bolsillo.', 'Enlève de petits copeaux et les porte dans sa poche.', 'Toglie piccole schegge e le porta in tasca.'],
  'Lenhador com machado': ['Woodcutter with an axe', 'Leñador con hacha', 'Bûcheron à la hache', 'Boscaiolo con l’ascia'],
  'Camisa xadrez, machado e um cesto nas costas.': ['Plaid shirt, an axe and a basket on the back.', 'Camisa a cuadros, hacha y un cesto a la espalda.', 'Chemise à carreaux, une hache et une hotte sur le dos.', 'Camicia a quadri, ascia e una gerla sulle spalle.'],
  Serrador: ['Sawyer', 'Aserrador', 'Scieur', 'Segantino'],
  'Serra o tronco e leva um fardo de toras.': ['Saws the trunk and carries a bundle of logs.', 'Sierra el tronco y lleva un fardo de troncos.', 'Scie le tronc et porte un fagot de bûches.', 'Sega il tronco e porta una fascina di tronchi.'],
  Motosserrista: ['Chainsaw operator', 'Motosierrista', 'Tronçonneur', 'Motoseghista'],
  'Capacete, protetor de ouvido e uma motosserra.': ['Helmet, ear muffs and a chainsaw.', 'Casco, protector auditivo y una motosierra.', 'Casque, protège-oreilles et une tronçonneuse.', 'Casco, cuffie antirumore e una motosega.'],
  'Mestre lenhador': ['Master woodcutter', 'Maestro leñador', 'Maître bûcheron', 'Maestro boscaiolo'],
  'Derruba e carrega como uma equipe inteira.': ['Fells and hauls like a whole crew.', 'Tala y carga como un equipo entero.', 'Abat et transporte comme une équipe entière.', 'Abbatte e trasporta come una squadra intera.'],
  '{text} Corta {rate}/s e leva {kg} por viagem: uns {supply}/s no funil.': [
    '{text} Cuts {rate}/s and carries {kg} per trip: about {supply}/s into the hopper.',
    '{text} Corta {rate}/s y lleva {kg} por viaje: unos {supply}/s en la tolva.',
    '{text} Coupe {rate}/s et porte {kg} par voyage : environ {supply}/s dans la trémie.',
    '{text} Taglia {rate}/s e porta {kg} a viaggio: circa {supply}/s nella tramoggia.'
  ],
  'Treino da equipe': ['Crew training', 'Entrenamiento del equipo', 'Entraînement de l’équipe', 'Allenamento della squadra'],
  '+{pct}% de velocidade para os ajudantes cortarem e andarem (a Força e o Reforço da carga valem para eles também). A equipe toda leva {supply}/s ao funil.': [
    '+{pct}% speed for helpers to cut and walk (Strength and Load reinforcement work for them too). The whole crew brings {supply}/s to the hopper.',
    '+{pct}% de velocidad para que los ayudantes corten y caminen (la Fuerza y el Refuerzo de carga también valen para ellos). Todo el equipo lleva {supply}/s a la tolva.',
    '+{pct} % de vitesse pour que les aides coupent et marchent (la Force et le Renfort de charge valent aussi pour eux). Toute l’équipe apporte {supply}/s à la trémie.',
    '+{pct}% di velocità per tagliare e camminare (anche la Forza e il Rinforzo del carico valgono per loro). Tutta la squadra porta {supply}/s alla tramoggia.'
  ],
  '{n} trabalhando · {kg}/s': ['{n} working · {kg}/s', '{n} trabajando · {kg}/s', '{n} au travail · {kg}/s', '{n} al lavoro · {kg}/s'],
  'O ajudante sai do funil da fábrica': ['The helper starts out from the factory hopper', 'El ayudante sale de la tolva de la fábrica', 'L’aide part de la trémie de l’usine', 'L’aiutante parte dalla tramoggia della fabbrica'],
  'Os ajudantes trouxeram <b>{kg}</b> de madeira para o funil.': [
    'Your helpers brought <b>{kg}</b> of wood to the hopper.',
    'Los ayudantes trajeron <b>{kg}</b> de madera a la tolva.',
    'Les aides ont apporté <b>{kg}</b> de bois à la trémie.',
    'Gli aiutanti hanno portato <b>{kg}</b> di legno alla tramoggia.'
  ],
  Você: ['You', 'Tú', 'Vous', 'Tu'],

  /* ---------- reflorestamento ---------- */
  Reflorestar: ['Reforest', 'Reforestar', 'Reboiser', 'Riforestare'],
  'Sementes douradas: {n}': ['Golden seeds: {n}', 'Semillas doradas: {n}', 'Graines dorées : {n}', 'Semi dorati: {n}'],
  'Cada semente dá +{pct}% de renda para sempre. Com as conquistas, a renda está multiplicada por {mult}.': [
    'Each seed gives +{pct}% income forever. With achievements, your income is multiplied by {mult}.',
    'Cada semilla da +{pct}% de ingresos para siempre. Con los logros, los ingresos se multiplican por {mult}.',
    'Chaque graine donne +{pct} % de revenu pour toujours. Avec les succès, le revenu est multiplié par {mult}.',
    'Ogni seme dà +{pct}% di guadagno per sempre. Con i traguardi, il guadagno è moltiplicato per {mult}.'
  ],
  'Replanta a floresta e recomeça do zero: dinheiro, ferramentas, veículos, ajudantes e fábrica. Ficam as sementes, as conquistas e as estatísticas.': [
    'Replants the forest and starts over: money, tools, vehicles, helpers and factory. You keep your seeds, achievements and stats.',
    'Replanta el bosque y empieza de cero: dinero, herramientas, vehículos, ayudantes y fábrica. Se conservan las semillas, los logros y las estadísticas.',
    'Replante la forêt et repart de zéro : argent, outils, véhicules, aides et usine. Vous gardez les graines, les succès et les statistiques.',
    'Ripianta la foresta e ricomincia da zero: soldi, attrezzi, veicoli, aiutanti e fabbrica. Restano i semi, i traguardi e le statistiche.'
  ],
  'A próxima semente vem quando o que você ganhou nesta rodada passar de {next}.': [
    'The next seed comes when this run’s earnings pass {next}.',
    'La próxima semilla llega cuando lo ganado en esta partida supere {next}.',
    'La prochaine graine arrive quand les gains de cette partie dépassent {next}.',
    'Il prossimo seme arriva quando i guadagni di questa partita superano {next}.'
  ],
  'Reflorestar e ganhar {n} sementes': ['Reforest and earn {n} seeds', 'Reforestar y ganar {n} semillas', 'Reboiser et gagner {n} graines', 'Riforestare e ottenere {n} semi'],
  'A floresta foi replantada!': ['The forest has been replanted!', '¡El bosque fue replantado!', 'La forêt a été replantée !', 'La foresta è stata ripiantata!'],
  '+{n} sementes douradas: a renda agora vale {mult}×': ['+{n} golden seeds: income is now worth {mult}×', '+{n} semillas doradas: los ingresos ahora valen {mult}×', '+{n} graines dorées : le revenu vaut maintenant {mult}×', '+{n} semi dorati: ora il guadagno vale {mult}×'],

  /* ---------- árvores douradas, conquistas e metas ---------- */
  'Árvore dourada!': ['Golden tree!', '¡Árbol dorado!', 'Arbre doré !', 'Albero dorato!'],
  '{who} derrubou uma árvore dourada: +{value}': ['{who} felled a golden tree: +{value}', '{who} taló un árbol dorado: +{value}', '{who} a abattu un arbre doré : +{value}', '{who} ha abbattuto un albero dorato: +{value}'],
  Conquistas: ['Achievements', 'Logros', 'Succès', 'Traguardi'],
  'Conquista: {name}': ['Achievement: {name}', 'Logro: {name}', 'Succès : {name}', 'Traguardo: {name}'],
  '+2% de renda para sempre': ['+2% income forever', '+2% de ingresos para siempre', '+2 % de revenu pour toujours', '+2% di guadagno per sempre'],
  '{n} de {total} conquistas': ['{n} of {total} achievements', '{n} de {total} logros', '{n} succès sur {total}', '{n} di {total} traguardi'],
  'Cada conquista dá +{pct}% de renda para sempre (hoje: +{now}%).': [
    'Each achievement gives +{pct}% income forever (now: +{now}%).',
    'Cada logro da +{pct}% de ingresos para siempre (ahora: +{now}%).',
    'Chaque succès donne +{pct} % de revenu pour toujours (actuellement : +{now} %).',
    'Ogni traguardo dà +{pct}% di guadagno per sempre (ora: +{now}%).'
  ],
  'Primeira lasca': ['First splinter', 'Primera astilla', 'Premier copeau', 'Prima scheggia'],
  'Arranque a primeira lasca de madeira.': ['Rip off your first splinter of wood.', 'Arranca tu primera astilla de madera.', 'Arrachez votre premier copeau de bois.', 'Strappa la tua prima scheggia di legno.'],
  'Madeira!': ['Timber!', '¡Madera!', 'Attention, ça tombe !', 'Legname!'],
  'Derrube a primeira árvore.': ['Fell your first tree.', 'Tala tu primer árbol.', 'Abattez votre premier arbre.', 'Abbatti il tuo primo albero.'],
  'Clareira aberta': ['Open clearing', 'Claro abierto', 'Clairière ouverte', 'Radura aperta'],
  'Derrube {n} árvores.': ['Fell {n} trees.', 'Tala {n} árboles.', 'Abattez {n} arbres.', 'Abbatti {n} alberi.'],
  'Mão pesada': ['Heavy hand', 'Mano dura', 'Main lourde', 'Mano pesante'],
  'A floresta sempre volta': ['The forest always grows back', 'El bosque siempre vuelve', 'La forêt revient toujours', 'La foresta ricresce sempre'],
  'Ronco de motor': ['Engine roar', 'Rugido de motor', 'Vrombissement', 'Rombo di motore'],
  'Compre a motosserra.': ['Buy the chainsaw.', 'Compra la motosierra.', 'Achetez la tronçonneuse.', 'Compra la motosega.'],
  'Pela raiz': ['Roots and all', 'De raíz', 'Jusqu’à la racine', 'Alla radice'],
  'Compre o primeiro veículo.': ['Buy your first vehicle.', 'Compra tu primer vehículo.', 'Achetez votre premier véhicule.', 'Compra il tuo primo veicolo.'],
  'Negócio próprio': ['Your own business', 'Negocio propio', 'Votre propre affaire', 'Un’attività tutta tua'],
  'Contrate o vendedor automático.': ['Hire the automatic seller.', 'Contrata al vendedor automático.', 'Engagez le vendeur automatique.', 'Assumi il venditore automatico.'],
  Requinte: ['Refinement', 'Refinamiento', 'Raffinement', 'Raffinatezza'],
  'Fabrique o palito de luxo com estojo.': ['Make the deluxe toothpick in a case.', 'Fabrica el palillo de lujo con estuche.', 'Fabriquez le cure-dent de luxe en étui.', 'Produci lo stuzzicadenti di lusso con astuccio.'],
  'Um milhão de palitos': ['A million toothpicks', 'Un millón de palillos', 'Un million de cure-dents', 'Un milione di stuzzicadenti'],
  'Fabrique {n} palitos.': ['Make {n} toothpicks.', 'Fabrica {n} palillos.', 'Fabriquez {n} cure-dents.', 'Produci {n} stuzzicadenti.'],
  'Palito para o mundo inteiro': ['Toothpicks for the whole world', 'Palillos para el mundo entero', 'Des cure-dents pour le monde entier', 'Stuzzicadenti per il mondo intero'],
  'Primeiro milhar': ['First thousand', 'Primer millar', 'Premier millier', 'Primo migliaio'],
  'Ganhe {money} no total.': ['Earn {money} in total.', 'Gana {money} en total.', 'Gagnez {money} au total.', 'Guadagna {money} in totale.'],
  'Milionário da madeira': ['Timber millionaire', 'Millonario de la madera', 'Millionnaire du bois', 'Milionario del legno'],
  'Barão do palito': ['Toothpick tycoon', 'Barón del palillo', 'Baron du cure-dent', 'Barone dello stuzzicadenti'],
  'Brilho na mata': ['A glint in the woods', 'Brillo en el bosque', 'Un éclat dans les bois', 'Un luccichio nel bosco'],
  'Derrube uma árvore dourada.': ['Fell a golden tree.', 'Tala un árbol dorado.', 'Abattez un arbre doré.', 'Abbatti un albero dorato.'],
  'Caçador de ouro': ['Gold hunter', 'Cazador de oro', 'Chasseur d’or', 'Cacciatore d’oro'],
  'Derrube {n} árvores douradas.': ['Fell {n} golden trees.', 'Tala {n} árboles dorados.', 'Abattez {n} arbres dorés.', 'Abbatti {n} alberi dorati.'],
  Contratando: ['Now hiring', 'Contratando', 'On embauche', 'Si assume'],
  'Contrate o primeiro ajudante.': ['Hire your first helper.', 'Contrata a tu primer ayudante.', 'Engagez votre premier aide.', 'Assumi il tuo primo aiutante.'],
  'Equipe completa': ['Full crew', 'Equipo completo', 'Équipe au complet', 'Squadra al completo'],
  'Tenha {n} ajudantes trabalhando.': ['Have {n} helpers working.', 'Ten {n} ayudantes trabajando.', 'Ayez {n} aides au travail.', 'Fai lavorare {n} aiutanti.'],
  'Ciclo da floresta': ['Forest cycle', 'Ciclo del bosque', 'Cycle de la forêt', 'Ciclo della foresta'],
  'Reflorestar pela primeira vez.': ['Reforest for the first time.', 'Reforesta por primera vez.', 'Reboisez pour la première fois.', 'Riforesta per la prima volta.'],
  'Guardião da floresta': ['Forest keeper', 'Guardián del bosque', 'Gardien de la forêt', 'Custode della foresta'],
  'Reflorestar {n} vezes.': ['Reforest {n} times.', 'Reforesta {n} veces.', 'Reboisez {n} fois.', 'Riforesta {n} volte.'],
  Meta: ['Goal', 'Meta', 'Objectif', 'Obiettivo'],
  Prêmio: ['Prize', 'Premio', 'Prix', 'Premio'],
  'Meta cumprida!': ['Goal complete!', '¡Meta cumplida!', 'Objectif atteint !', 'Obiettivo raggiunto!'],
  'Prêmio: +{value}': ['Prize: +{value}', 'Premio: +{value}', 'Prix : +{value}', 'Premio: +{value}'],
  'Arranque {kg} de madeira': ['Rip off {kg} of wood', 'Arranca {kg} de madera', 'Arrachez {kg} de bois', 'Strappa {kg} di legno'],
  'Leve {kg} de madeira ao funil': ['Bring {kg} of wood to the hopper', 'Lleva {kg} de madera a la tolva', 'Apportez {kg} de bois à la trémie', 'Porta {kg} di legno alla tramoggia'],
  'Compre o canivete': ['Buy the pocketknife', 'Compra la navaja', 'Achetez le canif', 'Compra il coltellino'],
  'Compre a sacola de pano': ['Buy the cloth bag', 'Compra la bolsa de tela', 'Achetez le sac en tissu', 'Compra la sacca di stoffa'],
  'Contrate um ajudante': ['Hire a helper', 'Contrata a un ayudante', 'Engagez un aide', 'Assumi un aiutante'],
  'Compre o formão e martelo': ['Buy the chisel and hammer', 'Compra el formón y el martillo', 'Achetez le ciseau et le marteau', 'Compra scalpello e martello'],
  'Contrate o vendedor automático': ['Hire the automatic seller', 'Contrata al vendedor automático', 'Engagez le vendeur automatique', 'Assumi il venditore automatico'],
  'Tenha {n} ajudantes': ['Have {n} helpers', 'Ten {n} ayudantes', 'Ayez {n} aides', 'Abbi {n} aiutanti'],
  'Compre o machado de lenhador': ['Buy the woodcutter’s axe', 'Compra el hacha de leñador', 'Achetez la hache de bûcheron', 'Compra l’ascia da boscaiolo'],
  'Derrube uma árvore': ['Fell a tree', 'Tala un árbol', 'Abattez un arbre', 'Abbatti un albero'],
  'Tenha {n} linhas de produção': ['Have {n} production lines', 'Ten {n} líneas de producción', 'Ayez {n} lignes de production', 'Abbi {n} linee di produzione'],
  'Contrate um lenhador com machado': ['Hire a woodcutter with an axe', 'Contrata a un leñador con hacha', 'Engagez un bûcheron à la hache', 'Assumi un boscaiolo con l’ascia'],
  'Compre a motosserra': ['Buy the chainsaw', 'Compra la motosierra', 'Achetez la tronçonneuse', 'Compra la motosega'],
  'Derrube {n} árvores': ['Fell {n} trees', 'Tala {n} árboles', 'Abattez {n} arbres', 'Abbatti {n} alberi'],
  'Derrube uma árvore dourada': ['Fell a golden tree', 'Tala un árbol dorado', 'Abattez un arbre doré', 'Abbatti un albero dorato'],
  'Compre um veículo': ['Buy a vehicle', 'Compra un vehículo', 'Achetez un véhicule', 'Compra un veicolo'],
  'Reflorestar (na aba Reflorestar da loja)': ['Reforest (in the shop’s Reforest tab)', 'Reforestar (en la pestaña Reforestar de la tienda)', 'Reboiser (onglet Reboiser de la boutique)', 'Riforestare (nella scheda Riforestare del negozio)'],
  'Fabrique {n} palitos': ['Make {n} toothpicks', 'Fabrica {n} palillos', 'Fabriquez {n} cure-dents', 'Produci {n} stuzzicadenti'],

  /* ---------- configurações e estatísticas ---------- */
  Configurações: ['Settings', 'Ajustes', 'Réglages', 'Impostazioni'],
  Volume: ['Volume', 'Volumen', 'Volume', 'Volume'],
  'Sensibilidade do olhar': ['Look sensitivity', 'Sensibilidad de la vista', 'Sensibilité de la vue', 'Sensibilità della visuale'],
  Gráficos: ['Graphics', 'Gráficos', 'Graphismes', 'Grafica'],
  Leve: ['Light', 'Ligero', 'Léger', 'Leggera'],
  Equilibrado: ['Balanced', 'Equilibrado', 'Équilibré', 'Bilanciata'],
  Bonito: ['Pretty', 'Bonito', 'Beau', 'Bella'],
  Estatísticas: ['Statistics', 'Estadísticas', 'Statistiques', 'Statistiche'],
  'Tempo jogado': ['Time played', 'Tiempo jugado', 'Temps de jeu', 'Tempo di gioco'],
  'Árvores derrubadas': ['Trees felled', 'Árboles talados', 'Arbres abattus', 'Alberi abbattuti'],
  'Árvores douradas': ['Golden trees', 'Árboles dorados', 'Arbres dorés', 'Alberi dorati'],
  'Madeira que você arrancou': ['Wood you ripped off', 'Madera que arrancaste', 'Bois que vous avez arraché', 'Legno che hai strappato'],
  'Madeira que você levou ao funil': ['Wood you brought to the hopper', 'Madera que llevaste a la tolva', 'Bois que vous avez apporté à la trémie', 'Legno che hai portato alla tramoggia'],
  'Madeira trazida pelos ajudantes': ['Wood brought by helpers', 'Madera traída por los ayudantes', 'Bois apporté par les aides', 'Legno portato dagli aiutanti'],
  'Palitos fabricados': ['Toothpicks made', 'Palillos fabricados', 'Cure-dents fabriqués', 'Stuzzicadenti prodotti'],
  'Dinheiro ganho (todas as rodadas)': ['Money earned (all runs)', 'Dinero ganado (todas las partidas)', 'Argent gagné (toutes les parties)', 'Soldi guadagnati (tutte le partite)'],
  'Dinheiro ganho nesta rodada': ['Money earned this run', 'Dinero ganado en esta partida', 'Argent gagné dans cette partie', 'Soldi guadagnati in questa partita'],
  Reflorestamentos: ['Reforestations', 'Reforestaciones', 'Reboisements', 'Riforestazioni'],
  'Sementes douradas': ['Golden seeds', 'Semillas doradas', 'Graines dorées', 'Semi dorati'],
  'Contrate <b>ajudantes</b> para cortar sozinhos, cumpra as <b>metas</b> e procure as <b>árvores douradas</b>; o <b>reflorestamento</b> rende Sementes douradas.': [
    'Hire <b>helpers</b> to cut on their own, complete <b>goals</b> and look for <b>golden trees</b>; <b>reforesting</b> earns Golden seeds.',
    'Contrata <b>ayudantes</b> que talan solos, cumple las <b>metas</b> y busca los <b>árboles dorados</b>; <b>reforestar</b> da Semillas doradas.',
    'Engagez des <b>aides</b> qui coupent tout seuls, remplissez les <b>objectifs</b> et cherchez les <b>arbres dorés</b> ; le <b>reboisement</b> rapporte des Graines dorées.',
    'Assumi <b>aiutanti</b> che tagliano da soli, completa gli <b>obiettivi</b> e cerca gli <b>alberi dorati</b>; <b>riforestare</b> fa guadagnare Semi dorati.'
  ]
};

export const PORTUGAL = {
  'Derruba uma árvore em um minuto.': 'Derruba uma árvore num minuto.',
  'Duas correntes girando ao mesmo tempo.': 'Duas correntes a girar ao mesmo tempo.',
  'Sacola de pano': 'Saco de pano',
  'Pega várias árvores de uma vez com o disco gigante.': 'Apanha várias árvores de uma vez com o disco gigante.',
  dirigindo: 'a conduzir',
  'Tem certeza? Clique de novo': 'Tem a certeza? Clique de novo',
  'Enquanto você estava fora': 'Enquanto esteve fora',
  'Seu veículo está na garagem, ao lado da fábrica': 'O seu veículo está na garagem, ao lado da fábrica',
  'Segure o clique (ou F) perto de uma árvore para arrancá-la · E desce': 'Mantenha o clique (ou F) perto de uma árvore para a arrancar · E sai',
  'Aperte E para subir: {vehicle}': 'Carregue em E para entrar: {vehicle}',
  'Segure o clique (ou F) para arrancar lascas': 'Mantenha o clique (ou F) para arrancar lascas',
  'Mire num tronco de árvore': 'Aponte a um tronco de árvore',
  'Clique na tela para olhar com o mouse': 'Clique no ecrã para olhar com o rato',
  Renda: 'Rendimento',
  PULAR: 'SALTAR',
  'Uma floresta inteira e uma fábrica de palitos de dente. Comece arrancando lascas das árvores com as mãos, leve a madeira até o funil da fábrica e venda os palitos. Depois vêm as ferramentas, as motosserras e os veículos que arrancam árvores inteiras pela raiz.':
    'Uma floresta inteira e uma fábrica de palitos. Comece a arrancar lascas das árvores com as mãos, leve a madeira até ao funil da fábrica e venda os palitos. Depois vêm as ferramentas, as motosserras e os veículos que arrancam árvores inteiras pela raiz.',
  '<b>WASD</b> andar · <b>mouse</b> olhar · <b>Shift</b> correr · <b>Espaço</b> pular': '<b>WASD</b> andar · <b>rato</b> olhar · <b>Shift</b> correr · <b>Espaço</b> saltar',
  'Mire num tronco e <b>segure o clique</b> (ou <b>F</b>) para arrancar lascas': 'Aponte a um tronco e <b>mantenha o clique</b> (ou <b>F</b>) para arrancar lascas',
  'Leve a madeira até o <b>funil vermelho</b> da fábrica; <b>B</b> abre a loja': 'Leve a madeira até ao <b>funil vermelho</b> da fábrica; <b>B</b> abre a loja',
  'Com um veículo: <b>E</b> sobe e desce, <b>segure o clique</b> para arrancar a árvore inteira': 'Com um veículo: <b>E</b> entra e sai, <b>mantenha o clique</b> para arrancar a árvore inteira',
  'As árvores derrubadas voltam a crescer. A fábrica continua trabalhando com o jogo fechado.': 'As árvores derrubadas voltam a crescer. A fábrica continua a trabalhar com o jogo fechado.',
  'Tira lascas pequenas e leva no bolso.': 'Tira lascas pequenas e leva-as no bolso.',
  'Camisa xadrez, machado e um cesto nas costas.': 'Camisa aos quadrados, machado e um cesto às costas.',
  'O ajudante sai do funil da fábrica': 'O ajudante parte do funil da fábrica',
  'A próxima semente vem quando o que você ganhou nesta rodada passar de {next}.': 'A próxima semente vem quando o que ganhou nesta ronda passar de {next}.',
  'Dinheiro ganho (todas as rodadas)': 'Dinheiro ganho (todas as rondas)',
  'Dinheiro ganho nesta rodada': 'Dinheiro ganho nesta ronda',
  'Madeira que você arrancou': 'Madeira que arrancou',
  'Madeira que você levou ao funil': 'Madeira que levou ao funil',
  'Leve {kg} de madeira ao funil': 'Leve {kg} de madeira até ao funil',
  'Compre a sacola de pano': 'Compre o saco de pano',
  Configurações: 'Definições',
  'Tenha {n} ajudantes trabalhando.': 'Tenha {n} ajudantes a trabalhar.',
  '{n} trabalhando · {kg}/s': '{n} a trabalhar · {kg}/s',
  Prêmio: 'Prémio',
  'Prêmio: +{value}': 'Prémio: +{value}'
};

addTranslations(ENTRIES, PORTUGAL);
translatePage();
