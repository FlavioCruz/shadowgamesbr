/**
 * Traduções do site: página inicial, página 404, o que se repete nas páginas dos jogos (voltar, jogos
 * parecidos, seletor de idioma) e os nomes, categorias e descrições de games.config.js.
 * Cada entrada: 'original em pt-BR': [en, es, fr, it]. PORTUGAL: só o que muda em pt-PT.
 */
import { addTranslations } from './i18n.js';

export const ENTRIES = {
  /* ---------- página inicial ---------- */
  'jogos para jogar no navegador': ['games to play in your browser', 'juegos para jugar en el navegador', 'jeux à jouer dans le navigateur', 'giochi da giocare nel browser'],
  'Jogos para jogar direto no navegador, de graça e sem instalar nada. Escolha um e comece agora: o progresso fica salvo no seu aparelho.': [
    'Games to play right in your browser, free and with nothing to install. Pick one and start now: your progress is saved on your device.',
    'Juegos para jugar directamente en el navegador, gratis y sin instalar nada. Elige uno y empieza ahora: el progreso se guarda en tu dispositivo.',
    'Des jeux à jouer directement dans le navigateur, gratuits et sans rien installer. Choisissez-en un et commencez tout de suite : la progression est enregistrée sur votre appareil.',
    'Giochi da giocare direttamente nel browser, gratis e senza installare nulla. Scegline uno e inizia subito: i progressi restano salvati sul tuo dispositivo.'
  ],
  'Os jogos salvam o progresso automaticamente neste navegador. Para corrigir problemas, enviamos relatórios anônimos de erros e desempenho, sem cookies.': [
    'The games save your progress automatically in this browser. To fix problems, we send anonymous error and performance reports, with no cookies.',
    'Los juegos guardan el progreso automáticamente en este navegador. Para corregir problemas, enviamos informes anónimos de errores y rendimiento, sin cookies.',
    'Les jeux enregistrent la progression automatiquement dans ce navigateur. Pour corriger les problèmes, nous envoyons des rapports anonymes d’erreurs et de performances, sans cookies.',
    'I giochi salvano i progressi automaticamente in questo browser. Per correggere i problemi inviamo rapporti anonimi su errori e prestazioni, senza cookie.'
  ],
  'Categorias de jogos': ['Game categories', 'Categorías de juegos', 'Catégories de jeux', 'Categorie di giochi'],
  Todos: ['All', 'Todos', 'Tous', 'Tutti'],
  Jogar: ['Play', 'Jugar', 'Jouer', 'Gioca'],
  Idioma: ['Language', 'Idioma', 'Langue', 'Lingua'],
  Arcade: ['Arcade', 'Arcade', 'Arcade', 'Arcade'],
  'Teclado e mouse ou toque': ['Keyboard and mouse or touch', 'Teclado y ratón o táctil', 'Clavier et souris ou tactile', 'Tastiera e mouse o touch'],
  'Teclado, controle ou toque': ['Keyboard, gamepad or touch', 'Teclado, mando o táctil', 'Clavier, manette ou tactile', 'Tastiera, controller o touch'],

  /* ---------- categorias ---------- */
  Incrementais: ['Incremental', 'Incrementales', 'Incrémentaux', 'Incrementali'],
  'Comece com quase nada e vá crescendo: cada compra deixa você mais rápido, até virar uma indústria. O progresso fica salvo.': [
    'Start with almost nothing and keep growing: every purchase makes you faster, until you become an industry. Your progress is saved.',
    'Empieza casi sin nada y ve creciendo: cada compra te hace más rápido, hasta convertirte en una industria. El progreso se guarda.',
    'Commencez avec presque rien et grandissez : chaque achat vous rend plus rapide, jusqu’à devenir une industrie. La progression est sauvegardée.',
    'Inizia con quasi niente e cresci: ogni acquisto ti rende più veloce, fino a diventare un’industria. I progressi vengono salvati.'
  ],
  Exploração: ['Exploration', 'Exploración', 'Exploration', 'Esplorazione'],
  'Saia pelo mapa em 3D atrás de recursos, junte o que encontrar e fabrique um equipamento melhor a cada viagem.': [
    'Head out across a 3D map for resources, gather what you find and make better gear on every trip.',
    'Sal por el mapa en 3D en busca de recursos, junta lo que encuentres y fabrica un equipo mejor en cada viaje.',
    'Parcourez une carte en 3D à la recherche de ressources, ramassez ce que vous trouvez et fabriquez un meilleur équipement à chaque voyage.',
    'Esplora una mappa in 3D in cerca di risorse, raccogli ciò che trovi e costruisci un equipaggiamento migliore a ogni viaggio.'
  ],
  Ação: ['Action', 'Acción', 'Action', 'Azione'],
  'Combate em tempo real: escolha o seu estilo, suba de nível e jogue a história, contra bots ou com os amigos.': [
    'Real-time combat: pick your style, level up and play the story, against bots or with friends.',
    'Combate en tiempo real: elige tu estilo, sube de nivel y juega la historia, contra bots o con amigos.',
    'Du combat en temps réel : choisissez votre style, montez de niveau et jouez l’histoire, contre des bots ou entre amis.',
    'Combattimento in tempo reale: scegli il tuo stile, sali di livello e gioca la storia, contro i bot o con gli amici.'
  ],
  'Naves de fliperama': ['Arcade spaceships', 'Naves arcade', 'Vaisseaux d’arcade', 'Astronavi arcade'],
  'Partidas rápidas no estilo dos fliperamas clássicos, com os mesmos caças, power-ups e recordes.': [
    'Quick matches in the style of classic arcade games, with the same fighters, power-ups and high scores.',
    'Partidas rápidas al estilo de las máquinas recreativas clásicas, con los mismos cazas, power-ups y récords.',
    'Des parties rapides dans le style des bornes d’arcade classiques, avec les mêmes chasseurs, bonus et records.',
    'Partite veloci nello stile dei classici cabinati arcade, con gli stessi caccia, potenziamenti e record.'
  ],

  /* ---------- os jogos ---------- */
  'Continente Nevado': ['Snowy Continent', 'Continente Nevado', 'Continent Enneigé', 'Continente Innevato'],
  'Um continente de 1.000 × 1.000 km enterrado na neve, em primeira pessoa. Comece com as mãos, dirija veículos cada vez maiores, monte uma frota e transforme tudo em bonecos de neve. Jogue sem fim ou nível por nível.': [
    'A 1,000 × 1,000 km continent buried in snow, in first person. Start with your bare hands, drive bigger and bigger vehicles, build a fleet and turn it all into snowmen. Play endlessly or level by level.',
    'Un continente de 1.000 × 1.000 km enterrado en la nieve, en primera persona. Empieza con las manos, conduce vehículos cada vez más grandes, arma una flota y conviértelo todo en muñecos de nieve. Juega sin fin o nivel por nivel.',
    'Un continent de 1 000 × 1 000 km enseveli sous la neige, à la première personne. Commencez à mains nues, conduisez des véhicules de plus en plus grands, montez une flotte et transformez tout en bonshommes de neige. Jouez sans fin ou niveau par niveau.',
    'Un continente di 1.000 × 1.000 km sepolto nella neve, in prima persona. Inizia a mani nude, guida veicoli sempre più grandi, metti insieme una flotta e trasforma tutto in pupazzi di neve. Gioca all’infinito o livello per livello.'
  ],
  'Lasca a Lasca': ['Chip by Chip', 'Astilla a Astilla', 'Copeau par Copeau', 'Scheggia dopo Scheggia'],
  'Uma floresta inteira e uma fábrica de palitos de dente, em primeira pessoa. Comece arrancando lascas com a mão, compre ferramentas e motosserras e termine com veículos que arrancam várias árvores de uma vez.': [
    'A whole forest and a toothpick factory, in first person. Start by ripping off splinters by hand, buy tools and chainsaws, and end up with vehicles that pull up several trees at once.',
    'Un bosque entero y una fábrica de palillos de dientes, en primera persona. Empieza arrancando astillas con la mano, compra herramientas y motosierras y termina con vehículos que arrancan varios árboles a la vez.',
    'Une forêt entière et une usine de cure-dents, à la première personne. Commencez par arracher des copeaux à la main, achetez des outils et des tronçonneuses et finissez avec des véhicules qui arrachent plusieurs arbres d’un coup.',
    'Un’intera foresta e una fabbrica di stuzzicadenti, in prima persona. Inizia strappando schegge a mano, compra attrezzi e motoseghe e finisci con veicoli che sradicano diversi alberi in una volta.'
  ],
  Fratura: ['Fracture', 'Fractura', 'Fracture', 'Frattura'],
  'Mineração manual numa lua de poeira, em primeira pessoa: segure a carga do laser na faixa certa até a rocha rachar, colete os fragmentos, refine pela pureza e fabrique o seu equipamento.': [
    'Hand mining on a dusty moon, in first person: hold the laser’s charge in the sweet spot until the rock cracks, collect the fragments, refine by purity and make your own gear.',
    'Minería manual en una luna de polvo, en primera persona: mantén la carga del láser en la franja justa hasta que la roca se raje, recoge los fragmentos, refina según la pureza y fabrica tu equipo.',
    'Minage à la main sur une lune de poussière, à la première personne : tenez la charge du laser dans la bonne zone jusqu’à ce que la roche se fende, ramassez les fragments, raffinez selon la pureté et fabriquez votre équipement.',
    'Estrazione manuale su una luna polverosa, in prima persona: tieni la carica del laser nella fascia giusta finché la roccia non si spacca, raccogli i frammenti, raffina in base alla purezza e costruisci il tuo equipaggiamento.'
  ],
  'Brigada Sombra': ['Shadow Brigade', 'Brigada Sombra', 'Brigade de l’Ombre', 'Brigata Ombra'],
  'Tiroteio de plataforma em 2D com a mira no mouse. Cinco classes, três kits por classe e 50 níveis de especialização que liberam armas melhores. Jogue a campanha contra os Xarn, contra bots ou com os amigos numa sala.': [
    'A 2D platform shooter, aiming with the mouse. Five classes, three kits per class and 50 specialization levels that unlock better weapons. Play the campaign against the Xarn, against bots or with friends in a room.',
    'Disparos de plataformas en 2D apuntando con el ratón. Cinco clases, tres equipos por clase y 50 niveles de especialización que desbloquean mejores armas. Juega la campaña contra los Xarn, contra bots o con amigos en una sala.',
    'Un jeu de tir de plateforme en 2D, en visant à la souris. Cinq classes, trois équipements par classe et 50 niveaux de spécialisation qui débloquent de meilleures armes. Jouez la campagne contre les Xarn, contre des bots ou entre amis dans un salon.',
    'Uno sparatutto a piattaforme in 2D, mirando con il mouse. Cinque classi, tre equipaggiamenti per classe e 50 livelli di specializzazione che sbloccano armi migliori. Gioca la campagna contro gli Xarn, contro i bot o con gli amici in una stanza.'
  ],
  'Bota-Abaixo': ['Bota-Abaixo', 'Bota-Abaixo', 'Bota-Abaixo', 'Bota-Abaixo'],
  'Ponha abaixo todas as construções do planeta Terra. Comece com uma marreta na sua rua, compre britadeira, bola de demolição, dinamite e implosão, contrate equipes que demolem sozinhas e veja o mapa-múndi ficar cinza: o bairro, a cidade, o Brasil, os continentes e, por fim, a Antártida.': [
    'Bring down every building on planet Earth. Start with a sledgehammer on your street, buy a jackhammer, a wrecking ball, dynamite and implosion charges, hire crews that demolish on their own and watch the world map turn gray: the neighborhood, the city, Brazil, the continents and, at last, Antarctica.',
    'Derriba todas las construcciones del planeta Tierra. Empieza con una maza en tu calle, compra martillo neumático, bola de demolición, dinamita e implosión, contrata cuadrillas que demuelen solas y mira cómo el mapamundi se vuelve gris: el barrio, la ciudad, Brasil, los continentes y, al final, la Antártida.',
    'Abattez toutes les constructions de la planète Terre. Commencez avec une masse dans votre rue, achetez un marteau-piqueur, une boule de démolition, de la dynamite et l’implosion, engagez des équipes qui démolissent toutes seules et regardez la carte du monde devenir grise : le quartier, la ville, le Brésil, les continents et, enfin, l’Antarctique.',
    'Abbatti tutte le costruzioni del pianeta Terra. Inizia con una mazza nella tua via, compra martello pneumatico, palla da demolizione, dinamite e implosione, assumi squadre che demoliscono da sole e guarda il planisfero diventare grigio: il quartiere, la città, il Brasile, i continenti e, alla fine, l’Antartide.'
  ],
  'Rali de Terra': ['Rali de Terra', 'Rali de Terra', 'Rali de Terra', 'Rali de Terra'],
  'Rali em estradas de terra: a lama afunda e guarda os sulcos, o cascalho e a terra solta põem o carro de lado, riachos e lombadas viram salto. Quatro carros com suspensão de verdade que batem uns nos outros, trilha sonora própria, campeonato de seis etapas, contra o relógio com o fantasma do recorde, corrida rápida e multijogador.': [
    'Rally on dirt roads: mud that sinks and keeps the ruts, gravel and loose dirt that send the car sideways, streams and crests that turn into jumps. Four cars with real suspension that bump into each other, an original soundtrack, a six-stage championship, time trials against your record ghost, quick races and multiplayer.',
    'Rally en caminos de tierra: barro que se hunde y guarda las roderas, grava y tierra suelta que ponen el coche de lado, arroyos y rasantes que se vuelven saltos. Cuatro coches con suspensión de verdad que chocan entre sí, banda sonora propia, campeonato de seis etapas, contrarreloj con el fantasma del récord, carrera rápida y multijugador.',
    'Rallye sur routes de terre : la boue qui s’enfonce et garde les ornières, le gravier et la terre meuble qui mettent la voiture en travers, des ruisseaux et des bosses qui deviennent des sauts. Quatre voitures à vraie suspension qui se percutent, une bande-son originale, un championnat de six étapes, du contre-la-montre contre le fantôme du record, course rapide et multijoueur.',
    'Rally su strade sterrate: fango che affonda e conserva i solchi, ghiaia e terra smossa che mettono l’auto di traverso, ruscelli e dossi che diventano salti. Quattro auto con sospensioni vere che si urtano tra loro, colonna sonora originale, campionato di sei tappe, cronometro contro il fantasma del record, gara veloce e multigiocatore.'
  ],
  'Mundo aberto': ['Open world', 'Mundo abierto', 'Monde ouvert', 'Mondo aperto'],
  'Uma cidade de verdade para explorar como quiser: a pé, de carro, de dia ou de noite.': [
    'A real city to explore however you like: on foot, by car, by day or by night.',
    'Una ciudad de verdad para explorar como quieras: a pie, en coche, de día o de noche.',
    'Une vraie ville à explorer comme vous voulez : à pied, en voiture, de jour comme de nuit.',
    'Una città vera da esplorare come vuoi: a piedi, in auto, di giorno o di notte.'
  ],
  'A Invicta': ['A Invicta', 'A Invicta', 'A Invicta', 'A Invicta'],
  'Cidade Maravilhosa': ['Cidade Maravilhosa', 'Cidade Maravilhosa', 'Cidade Maravilhosa', 'Cidade Maravilhosa'],
  'O Rio de Janeiro em 3D, rua a rua, feito a partir dos mapas abertos: a cidade inteira, da Zona Norte e do Centro à Zona Sul, à Barra e à Zona Oeste, mais Niterói e São Gonçalo, do Maracanã e da Penha a Copacabana, Ipanema, o Leblon, o Recreio e Icaraí, com o Cristo Redentor no Corcovado, a ponte Rio–Niterói, os Arcos da Lapa, o MAC, as favelas, os estádios e o casario antigo. Ande a pé, pegue um carro e dirija pelas ruas de verdade, de dia e de noite.': [
    'Rio de Janeiro in 3D, street by street, built from open maps: the whole city, from the North Zone and the Centre to the South Zone, Barra and the West Zone, plus Niterói and São Gonçalo, from the Maracanã and Penha to Copacabana, Ipanema, Leblon, Recreio and Icaraí, with Christ the Redeemer on Corcovado, the Rio–Niterói bridge, the Lapa Arches, the MAC, the favelas, the stadiums and the old town. Walk, grab a car and drive the real streets, day and night.',
    'Río de Janeiro en 3D, calle a calle, hecho a partir de mapas abiertos: la ciudad entera, de la Zona Norte y el Centro a la Zona Sur, la Barra y la Zona Oeste, más Niterói y São Gonçalo, del Maracaná y Penha a Copacabana, Ipanema, Leblon, Recreio e Icaraí, con el Cristo Redentor en el Corcovado, el puente Río–Niterói, los Arcos de Lapa, el MAC, las favelas, los estadios y el casco antiguo. Pasea, toma un coche y conduce por las calles de verdad, de día y de noche.',
    'Rio de Janeiro en 3D, rue par rue, construit à partir de cartes libres : toute la ville, de la Zone Nord et du Centre à la Zone Sud, à Barra et à la Zone Ouest, plus Niterói et São Gonçalo, du Maracanã et de Penha à Copacabana, Ipanema, Leblon, Recreio et Icaraí, avec le Christ Rédempteur sur le Corcovado, le pont Rio–Niterói, les Arcs de Lapa, le MAC, les favelas, les stades et la vieille ville. Marchez, prenez une voiture et roulez dans les vraies rues, de jour comme de nuit.',
    'Rio de Janeiro in 3D, strada per strada, costruita dalle mappe libere: la città intera, dalla Zona Nord e dal Centro alla Zona Sud, a Barra e alla Zona Ovest, più Niterói e São Gonçalo, dal Maracanã e da Penha a Copacabana, Ipanema, Leblon, Recreio e Icaraí, con il Cristo Redentore sul Corcovado, il ponte Rio–Niterói, gli Archi di Lapa, il MAC, le favelas, gli stadi e il centro antico. Cammina, prendi un’auto e guida per le strade vere, di giorno e di notte.'
  ],
  'O Porto em 3D, rua a rua, feito a partir do OpenStreetMap: a Ribeira, os Clérigos, a Sé e os dois tabuleiros da Ponte Luiz I. Ande a pé, pegue um carro estacionado e dirija pelas ladeiras de paralelepípedo, de dia e de noite.': [
    'Porto in 3D, street by street, built from OpenStreetMap: the Ribeira, the Clérigos tower, the Cathedral and both decks of the Luiz I Bridge. Walk around, grab a parked car and drive up the steep cobbled streets, by day and by night.',
    'Oporto en 3D, calle a calle, hecho a partir de OpenStreetMap: la Ribeira, los Clérigos, la Catedral y los dos tableros del Puente Luiz I. Pasea a pie, coge un coche aparcado y conduce por las cuestas adoquinadas, de día y de noche.',
    'Porto en 3D, rue par rue, construit à partir d’OpenStreetMap : la Ribeira, les Clérigos, la Cathédrale et les deux tabliers du pont Luiz I. Promenez-vous à pied, prenez une voiture garée et grimpez les rues pavées, de jour comme de nuit.',
    'Porto in 3D, strada per strada, costruita da OpenStreetMap: la Ribeira, i Clérigos, la Cattedrale e i due impalcati del ponte Luiz I. Gira a piedi, prendi un’auto parcheggiata e guida su per le salite lastricate, di giorno e di notte.'
  ],
  'Teclado e mouse': ['Keyboard and mouse', 'Teclado y ratón', 'Clavier et souris', 'Tastiera e mouse'],
  Corrida: ['Racing', 'Carreras', 'Course', 'Corse'],
  'Acelere, freie na hora certa e bata o tempo: contra rivais, contra o relógio ou contra os amigos.': [
    'Throttle, brake at the right moment and beat the clock: against rivals, against the timer or against friends.',
    'Acelera, frena en el momento justo y bate el tiempo: contra rivales, contra el reloj o contra amigos.',
    'Accélérez, freinez au bon moment et battez le chrono : contre des rivaux, contre la montre ou entre amis.',
    'Accelera, frena al momento giusto e batti il tempo: contro i rivali, contro il cronometro o contro gli amici.'
  ],
  Implosão: ['Implosão', 'Implosão', 'Implosão', 'Implosão'],
  'Quebra-cabeça de demolição: com poucas cargas e o atraso certo de cada uma, derrube o prédio de blocos dentro da área marcada sem arranhar os vizinhos. O que perde o apoio cai, tomba e vira entulho. Chaminés, caixas-d’água, prédios e um arranha-céu.': [
    'Demolition puzzle: with a few charges and the right delay on each, bring the block building down inside the marked area without scratching the neighbors. Whatever loses its support falls, topples and turns to rubble. Chimneys, water towers, apartment blocks and a skyscraper.',
    'Rompecabezas de demolición: con pocas cargas y el retardo justo en cada una, derriba el edificio de bloques dentro del área marcada sin rozar a los vecinos. Lo que pierde el apoyo cae, se vuelca y se vuelve escombro. Chimeneas, depósitos de agua, edificios y un rascacielos.',
    'Casse-tête de démolition : avec peu de charges et le bon délai pour chacune, abattez le bâtiment en blocs dans la zone marquée sans égratigner les voisins. Ce qui perd son appui tombe, bascule et part en gravats. Cheminées, châteaux d’eau, immeubles et un gratte-ciel.',
    'Rompicapo di demolizione: con poche cariche e il ritardo giusto per ciascuna, abbatti l’edificio a blocchi dentro l’area segnata senza graffiare i vicini. Ciò che perde l’appoggio cade, si ribalta e diventa macerie. Ciminiere, torri dell’acqua, palazzi e un grattacielo.'
  ],
  'Mouse ou toque': ['Mouse or touch', 'Ratón o táctil', 'Souris ou tactile', 'Mouse o tocco'],
  'Quebra-cabeça': ['Puzzle', 'Rompecabezas', 'Casse-tête', 'Rompicapo'],
  'Pense antes de agir: poucas jogadas, um jeito certo e a física decide se deu.': [
    'Think before you act: few moves, one right way, and physics decides if it worked.',
    'Piensa antes de actuar: pocas jugadas, una forma correcta y la física decide si salió.',
    'Réfléchissez avant d’agir : peu de coups, une bonne façon de faire, et la physique décide.',
    'Pensa prima di agire: poche mosse, un modo giusto e la fisica decide se è andata.'
  ],
  Bordada: ['Bordada', 'Bordada', 'Bordada', 'Bordada'],
  'Batalhas navais com navios de blocos: as balas abrem rombos de verdade, o porão alaga, mastros caem e o paiol explode. Vento, quatro munições, abordagem, uma campanha de corsário com estaleiro, batalha rápida e multijogador em dois times.': [
    'Naval battles with block-built ships: shots punch real holes, the hold floods, masts fall and the powder magazine blows. Wind, four kinds of ammo, boarding, a privateer campaign with a shipyard, quick battles and two-team multiplayer.',
    'Batallas navales con barcos de bloques: las balas abren boquetes de verdad, la bodega se inunda, caen mástiles y el pañol explota. Viento, cuatro municiones, abordaje, una campaña de corsario con astillero, batalla rápida y multijugador en dos equipos.',
    'Batailles navales avec des navires en blocs : les boulets percent de vraies brèches, la cale s’inonde, les mâts tombent et la soute à poudre explose. Vent, quatre munitions, abordage, une campagne de corsaire avec chantier naval, bataille rapide et multijoueur en deux équipes.',
    'Battaglie navali con navi a blocchi: le palle aprono falle vere, la stiva si allaga, gli alberi cadono e la santabarbara esplode. Vento, quattro munizioni, arrembaggio, una campagna da corsaro con cantiere, battaglia rapida e multigiocatore a due squadre.'
  ],
  Fortim: ['Fortim', 'Fortim', 'Fortim', 'Fortim'],
  'Construa de dia, defenda à noite. Junte madeira, pedra e ferro, levante muralhas, portões e balistas em volta do Coração e aguente os Ocos que saem das fendas. Tudo é feito de blocos: paredes racham, madeira pega fogo e o que fica sem apoio desaba. Sozinho ou com até 4 amigos.': [
    'Build by day, defend by night. Gather wood, stone and iron, raise walls, gates and ballistas around the Heart and hold off the Hollows crawling out of the rifts. Everything is made of blocks: walls crack, wood catches fire and whatever loses its support comes down. Alone or with up to 4 friends.',
    'Construye de día, defiende de noche. Junta madera, piedra y hierro, levanta murallas, portones y balistas alrededor del Corazón y aguanta a los Huecos que salen de las grietas. Todo está hecho de bloques: las paredes se agrietan, la madera arde y lo que queda sin apoyo se derrumba. Solo o con hasta 4 amigos.',
    'Construisez le jour, défendez la nuit. Récoltez bois, pierre et fer, élevez remparts, portes et balistes autour du Cœur et tenez face aux Creux qui sortent des failles. Tout est fait de blocs : les murs se fissurent, le bois prend feu et ce qui perd son appui s’effondre. Seul ou avec jusqu’à 4 amis.',
    'Costruisci di giorno, difendi di notte. Raccogli legno, pietra e ferro, alza mura, portoni e baliste attorno al Cuore e resisti ai Vuoti che escono dalle fenditure. Tutto è fatto di blocchi: i muri si crepano, il legno prende fuoco e ciò che resta senza appoggio crolla. Da solo o con fino a 4 amici.'
  ],
  'Construção e defesa': ['Build and defend', 'Construcción y defensa', 'Construction et défense', 'Costruzione e difesa'],
  'Planeje, construa e aguente: o que você levanta de dia é o que segura a noite.': [
    'Plan, build and hold out: what you raise by day is what holds the night.',
    'Planea, construye y aguanta: lo que levantas de día es lo que sostiene la noche.',
    'Planifiez, construisez et tenez bon : ce que vous élevez le jour est ce qui tient la nuit.',
    'Pianifica, costruisci e resisti: ciò che alzi di giorno è ciò che regge la notte.'
  ],
  'Ruína Arcana': ['Arcane Ruin', 'Ruina Arcana', 'Ruine arcanique', 'Rovina Arcana'],
  'Bruxaria medieval em 3D com destruição quase total: queime, corte, inunde e derrube um mundo feito de blocos. Cinco escolas de magia de Novato a Mestre, uma história contra ladrões, cavaleiros e bruxos, arenas contra bots e multijogador.': [
    'Medieval witchcraft in 3D with near-total destruction: burn, cut, flood and topple a world made of blocks. Five schools of magic from Novice to Master, a story against thieves, knights and wizards, arenas against bots and multiplayer.',
    'Brujería medieval en 3D con destrucción casi total: quema, corta, inunda y derriba un mundo hecho de bloques. Cinco escuelas de magia de Novato a Maestro, una historia contra ladrones, caballeros y brujos, arenas contra bots y multijugador.',
    'De la sorcellerie médiévale en 3D avec une destruction presque totale : brûlez, tranchez, inondez et abattez un monde fait de blocs. Cinq écoles de magie de Novice à Maître, une histoire contre voleurs, chevaliers et sorciers, des arènes contre des bots et du multijoueur.',
    'Stregoneria medievale in 3D con distruzione quasi totale: brucia, taglia, allaga e abbatti un mondo fatto di blocchi. Cinque scuole di magia da Novizio a Maestro, una storia contro ladri, cavalieri e stregoni, arene contro i bot e multigiocatore.'
  ],
  'Teclado e mouse, controle ou toque': ['Keyboard and mouse, gamepad or touch', 'Teclado y ratón, mando o táctil', 'Clavier et souris, manette ou tactile', 'Tastiera e mouse, controller o touch'],
  'Patrulha do Cânion': ['Canyon Patrol', 'Patrulla del Cañón', 'Patrouille du Canyon', 'Pattuglia del Canyon'],
  'No estilo River Raid: voe pela fenda de um asteroide, desvie das paredes, abata piratas e Xarn, reabasteça nos tanques e fure as barreiras piratas.': [
    'River Raid style: fly through an asteroid’s rift, dodge the walls, shoot down pirates and Xarn, refuel at the tanks and break through the pirate barriers.',
    'Al estilo River Raid: vuela por la grieta de un asteroide, esquiva las paredes, derriba piratas y Xarn, reposta en los tanques y atraviesa las barreras piratas.',
    'Dans le style de River Raid : volez dans la faille d’un astéroïde, évitez les parois, abattez pirates et Xarn, faites le plein aux réservoirs et percez les barrières pirates.',
    'Nello stile di River Raid: vola nella spaccatura di un asteroide, schiva le pareti, abbatti pirati e Xarn, fai rifornimento ai serbatoi e sfonda le barriere pirata.'
  ],
  'Cinturão Perdido': ['Lost Belt', 'Cinturón Perdido', 'Ceinture Perdue', 'Cintura Perduta'],
  'No estilo Asteroids: gire, acelere e atire num cinturão de rochas que se partem em pedaços, enquanto piratas e caçadores Xarn vêm atrás de você.': [
    'Asteroids style: turn, thrust and shoot in a belt of rocks that break into pieces, while pirates and Xarn hunters come after you.',
    'Al estilo Asteroids: gira, acelera y dispara en un cinturón de rocas que se parten en pedazos, mientras piratas y cazadores Xarn van tras de ti.',
    'Dans le style d’Asteroids : tournez, accélérez et tirez dans une ceinture de rochers qui se brisent en morceaux, pendant que pirates et chasseurs Xarn vous traquent.',
    'Nello stile di Asteroids: ruota, accelera e spara in una cintura di rocce che si spezzano, mentre pirati e cacciatori Xarn ti danno la caccia.'
  ],
  'Invasão Xarn': ['Xarn Invasion', 'Invasión Xarn', 'Invasion Xarn', 'Invasione Xarn'],
  'No estilo dos invasores do espaço: a frota Xarn desce em formação. Segure a linha atrás das rochas e não deixe o saqueador pirata escapar.': [
    'Space-invaders style: the Xarn fleet descends in formation. Hold the line behind the rocks and don’t let the pirate raider get away.',
    'Al estilo de los invasores del espacio: la flota Xarn desciende en formación. Mantén la línea detrás de las rocas y no dejes escapar al saqueador pirata.',
    'Dans le style des envahisseurs de l’espace : la flotte Xarn descend en formation. Tenez la ligne derrière les rochers et ne laissez pas le pillard pirate s’échapper.',
    'Nello stile degli invasori spaziali: la flotta Xarn scende in formazione. Tieni la linea dietro le rocce e non lasciar scappare il predone pirata.'
  ],

  /* ---------- nas páginas dos jogos ---------- */
  '← Outros jogos': ['← Other games', '← Otros juegos', '← Autres jeux', '← Altri giochi'],
  '← Todos os jogos': ['← All games', '← Todos los juegos', '← Tous les jeux', '← Tutti i giochi'],
  'Jogos parecidos': ['Similar games', 'Juegos parecidos', 'Jeux similaires', 'Giochi simili'],
  'Jogos parecidos:': ['Similar games:', 'Juegos parecidos:', 'Jeux similaires :', 'Giochi simili:'],
  'Ligar o som': ['Turn sound on', 'Activar el sonido', 'Activer le son', 'Attiva l’audio'],
  'Desligar o som': ['Turn sound off', 'Silenciar', 'Couper le son', 'Disattiva l’audio'],
  Pausa: ['Pause', 'Pausa', 'Pause', 'Pausa'],
  Continuar: ['Resume', 'Continuar', 'Reprendre', 'Riprendi'],

  /* ---------- salas do multijogador (src/shared/net/rooms.js) ---------- */
  'sem conexão com o servidor de salas': ['no connection to the room server', 'sin conexión con el servidor de salas', 'pas de connexion au serveur de salons', 'nessuna connessione al server delle stanze'],
  'a sala não respondeu': ['the room didn’t answer', 'la sala no respondió', 'le salon n’a pas répondu', 'la stanza non ha risposto'],
  'sala não encontrada': ['room not found', 'sala no encontrada', 'salon introuvable', 'stanza non trovata'],
  'a rede não deixou os aparelhos se conectarem': [
    'the network didn’t let the devices connect',
    'la red no dejó que los dispositivos se conectaran',
    'le réseau n’a pas laissé les appareils se connecter',
    'la rete non ha permesso ai dispositivi di collegarsi'
  ],

  /* ---------- página 404 ---------- */
  'Página não encontrada': ['Page not found', 'Página no encontrada', 'Page introuvable', 'Pagina non trovata'],
  'Essa trilha está <span>coberta de neve</span>': [
    'This trail is <span>covered in snow</span>',
    'Este sendero está <span>cubierto de nieve</span>',
    'Ce sentier est <span>couvert de neige</span>',
    'Questo sentiero è <span>coperto di neve</span>'
  ],
  'A página que você procurou não existe (ou foi soterrada na última nevasca).': [
    'The page you were looking for doesn’t exist (or got buried in the last blizzard).',
    'La página que buscabas no existe (o quedó sepultada en la última ventisca).',
    'La page que vous cherchiez n’existe pas (ou a été ensevelie par la dernière tempête de neige).',
    'La pagina che cercavi non esiste (o è rimasta sepolta nell’ultima bufera).'
  ],
  'Voltar para a página inicial': ['Back to the home page', 'Volver a la página de inicio', 'Retour à l’accueil', 'Torna alla pagina iniziale']
};

export const PORTUGAL = {
  'O Porto em 3D, rua a rua, feito a partir do OpenStreetMap: a Ribeira, os Clérigos, a Sé e os dois tabuleiros da Ponte Luiz I. Ande a pé, pegue um carro estacionado e dirija pelas ladeiras de paralelepípedo, de dia e de noite.':
    'O Porto em 3D, rua a rua, feito a partir do OpenStreetMap: a Ribeira, os Clérigos, a Sé e os dois tabuleiros da Ponte Luiz I. Ande a pé, pegue num carro estacionado e conduza pelas calçadas íngremes, de dia e de noite.',
  'O Rio de Janeiro em 3D, rua a rua, feito a partir dos mapas abertos: a cidade inteira, da Zona Norte e do Centro à Zona Sul, à Barra e à Zona Oeste, mais Niterói e São Gonçalo, do Maracanã e da Penha a Copacabana, Ipanema, o Leblon, o Recreio e Icaraí, com o Cristo Redentor no Corcovado, a ponte Rio–Niterói, os Arcos da Lapa, o MAC, as favelas, os estádios e o casario antigo. Ande a pé, pegue um carro e dirija pelas ruas de verdade, de dia e de noite.':
    'O Rio de Janeiro em 3D, rua a rua, feito a partir dos mapas abertos: a cidade inteira, da Zona Norte e do Centro à Zona Sul, à Barra e à Zona Oeste, mais Niterói e São Gonçalo, do Maracanã e da Penha a Copacabana, Ipanema, o Leblon, o Recreio e Icaraí, com o Cristo Redentor no Corcovado, a ponte Rio–Niterói, os Arcos da Lapa, o MAC, as favelas, os estádios e o casario antigo. Ande a pé, pegue num carro e conduza pelas ruas a sério, de dia e de noite.',
  'Teclado e mouse': 'Teclado e rato',
  'Rali em estradas de terra: a lama afunda e guarda os sulcos, o cascalho e a terra solta põem o carro de lado, riachos e lombadas viram salto. Quatro carros com suspensão de verdade que batem uns nos outros, trilha sonora própria, campeonato de seis etapas, contra o relógio com o fantasma do recorde, corrida rápida e multijogador.': 'Rali em estradas de terra: a lama afunda e guarda os sulcos, o cascalho e a terra solta põem o carro de lado, riachos e lombadas viram salto. Quatro carros com suspensão de verdade que batem uns nos outros, banda sonora própria, campeonato de seis etapas, contra o relógio com o fantasma do recorde, corrida rápida e multijogador.',
  'Mouse ou toque': 'Rato ou toque',
  'Planeje, construa e aguente: o que você levanta de dia é o que segura a noite.': 'Planeie, construa e aguente: o que levanta de dia é o que segura a noite.',
  'Jogos para jogar direto no navegador, de graça e sem instalar nada. Escolha um e comece agora: o progresso fica salvo no seu aparelho.':
    'Jogos para jogar diretamente no navegador, de graça e sem instalar nada. Escolha um e comece já: o progresso fica guardado no seu aparelho.',
  'Os jogos salvam o progresso automaticamente neste navegador. Para corrigir problemas, enviamos relatórios anônimos de erros e desempenho, sem cookies.':
    'Os jogos guardam o progresso automaticamente neste navegador. Para corrigir problemas, enviamos relatórios anónimos de erros e desempenho, sem cookies.',
  'Teclado e mouse ou toque': 'Teclado e rato ou toque',
  'Teclado, controle ou toque': 'Teclado, comando ou toque',
  'Comece com quase nada e vá crescendo: cada compra deixa você mais rápido, até virar uma indústria. O progresso fica salvo.':
    'Comece com quase nada e vá crescendo: cada compra torna-o mais rápido, até se tornar uma indústria. O progresso fica guardado.',
  'Naves de fliperama': 'Naves de arcada',
    'Tiroteio de plataforma em 2D com a mira no mouse. Cinco classes, três kits por classe e 50 níveis de especialização que liberam armas melhores. Jogue a campanha contra os Xarn, contra bots ou com os amigos numa sala.':
    'Tiroteio de plataformas em 2D com a mira no rato. Cinco classes, três kits por classe e 50 níveis de especialização que desbloqueiam armas melhores. Jogue a campanha contra os Xarn, contra bots ou com os amigos numa sala.',
  'Teclado e mouse, controle ou toque': 'Teclado e rato, comando ou toque',
  'Partidas rápidas no estilo dos fliperamas clássicos, com os mesmos caças, power-ups e recordes.':
    'Partidas rápidas ao estilo das máquinas de arcada clássicas, com os mesmos caças, power-ups e recordes.',
  'Um continente de 1.000 × 1.000 km enterrado na neve, em primeira pessoa. Comece com as mãos, dirija veículos cada vez maiores, monte uma frota e transforme tudo em bonecos de neve. Jogue sem fim ou nível por nível.':
    'Um continente de 1.000 × 1.000 km enterrado na neve, na primeira pessoa. Comece com as mãos, conduza veículos cada vez maiores, monte uma frota e transforme tudo em bonecos de neve. Jogue sem fim ou nível a nível.',
  'Uma floresta inteira e uma fábrica de palitos de dente, em primeira pessoa. Comece arrancando lascas com a mão, compre ferramentas e motosserras e termine com veículos que arrancam várias árvores de uma vez.':
    'Uma floresta inteira e uma fábrica de palitos, na primeira pessoa. Comece a arrancar lascas à mão, compre ferramentas e motosserras e termine com veículos que arrancam várias árvores de uma vez.',
  'No estilo River Raid: voe pela fenda de um asteroide, desvie das paredes, abata piratas e Xarn, reabasteça nos tanques e fure as barreiras piratas.':
    'Ao estilo River Raid: voe pela fenda de um asteroide, desvie-se das paredes, abata piratas e Xarn, reabasteça nos tanques e fure as barreiras piratas.',
  'No estilo Asteroids: gire, acelere e atire num cinturão de rochas que se partem em pedaços, enquanto piratas e caçadores Xarn vêm atrás de você.':
    'Ao estilo Asteroids: rode, acelere e dispare num cinturão de rochas que se partem em pedaços, enquanto piratas e caçadores Xarn vêm atrás de si.',
  'No estilo dos invasores do espaço: a frota Xarn desce em formação. Segure a linha atrás das rochas e não deixe o saqueador pirata escapar.':
    'Ao estilo dos invasores do espaço: a frota Xarn desce em formação. Aguente a linha atrás das rochas e não deixe o saqueador pirata escapar.',
  'Essa trilha está <span>coberta de neve</span>': 'Este trilho está <span>coberto de neve</span>',
  'A página que você procurou não existe (ou foi soterrada na última nevasca).': 'A página que procurou não existe (ou ficou soterrada no último nevão).',
  'Voltar para a página inicial': 'Voltar à página inicial'
};

addTranslations(ENTRIES, PORTUGAL);
