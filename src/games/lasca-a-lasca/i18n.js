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
  'As árvores derrubadas voltam a crescer. A fábrica continua trabalhando com o jogo fechado.': 'As árvores derrubadas voltam a crescer. A fábrica continua a trabalhar com o jogo fechado.'
};

addTranslations(ENTRIES, PORTUGAL);
translatePage();
