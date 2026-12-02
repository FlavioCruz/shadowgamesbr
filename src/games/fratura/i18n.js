/**
 * Traduções de Fratura (as do site vêm junto). Primeiro import da página: registra os dicionários e
 * traduz o HTML antes de o jogo montar o placar e a bancada. Os módulos do jogo pegam t() daqui.
 * Cada entrada: 'original em pt-BR': [en, es, fr, it]. PORTUGAL: só o que muda em pt-PT.
 */
import { addTranslations, translatePage } from '../../shared/i18n.js';
import '../../shared/i18n-site.js';

export { t, localize } from '../../shared/i18n.js';

export const ENTRIES = {
  /* ---------- minérios e rochas ---------- */
  Ferro: ['Iron', 'Hierro', 'Fer', 'Ferro'],
  Cobre: ['Copper', 'Cobre', 'Cuivre', 'Rame'],
  Quartzo: ['Quartz', 'Cuarzo', 'Quartz', 'Quarzo'],
  Titânio: ['Titanium', 'Titanio', 'Titane', 'Titanio'],
  Prata: ['Silver', 'Plata', 'Argent', 'Argento'],
  Ouro: ['Gold', 'Oro', 'Or', 'Oro'],
  Lumenita: ['Lumenite', 'Lumenita', 'Luménite', 'Lumenite'],
  Arenito: ['Sandstone', 'Arenisca', 'Grès', 'Arenaria'],
  Basalto: ['Basalt', 'Basalto', 'Basalte', 'Basalto'],
  Granito: ['Granite', 'Granito', 'Granit', 'Granito'],
  Obsidiana: ['Obsidian', 'Obsidiana', 'Obsidienne', 'Ossidiana'],
  '{rock} · {size} m': ['{rock} · {size} m', '{rock} · {size} m', '{rock} · {size} m', '{rock} · {size} m'],
  '{kg} · pureza {purity}': ['{kg} · purity {purity}', '{kg} · pureza {purity}', '{kg} · pureté {purity}', '{kg} · purezza {purity}'],

  /* ---------- receitas ---------- */
  'Mochila reforçada': ['Reinforced backpack', 'Mochila reforzada', 'Sac à dos renforcé', 'Zaino rinforzato'],
  'Leva 35 kg de minério em vez de 20.': ['Carries 35 kg of ore instead of 20.', 'Lleva 35 kg de mineral en vez de 20.', 'Porte 35 kg de minerai au lieu de 20.', 'Porta 35 kg di minerale invece di 20.'],
  'Scanner de mão': ['Handheld scanner', 'Escáner de mano', 'Scanner portatif', 'Scanner portatile'],
  'Mostra os minérios, a pureza e a faixa certa de uma rocha só de mirar nela.': [
    'Shows a rock’s ores, purity and sweet spot just by aiming at it.',
    'Muestra los minerales, la pureza y la franja justa de una roca con solo apuntarle.',
    'Affiche les minerais, la pureté et la bonne zone d’une roche rien qu’en la visant.',
    'Mostra i minerali, la purezza e la fascia giusta di una roccia solo puntandola.'
  ],
  'Cabeça de laser Faísca II': ['Spark II laser head', 'Cabezal láser Chispa II', 'Tête laser Étincelle II', 'Testa laser Scintilla II'],
  '+40% de potência: já dá para quebrar granito.': ['+40% power: enough to crack granite.', '+40% de potencia: ya puedes romper granito.', '+40 % de puissance : de quoi casser du granit.', '+40% di potenza: basta per rompere il granito.'],
  'Feixe trator longo': ['Long tractor beam', 'Rayo tractor largo', 'Rayon tracteur long', 'Raggio traente lungo'],
  'Puxa fragmentos de até 12 m, e mais rápido.': ['Pulls fragments from up to 12 m away, and faster.', 'Atrae fragmentos desde hasta 12 m, y más rápido.', 'Attire les fragments jusqu’à 12 m, et plus vite.', 'Attira i frammenti fino a 12 m, e più in fretta.'],
  'Estabilizador de feixe': ['Beam stabilizer', 'Estabilizador de haz', 'Stabilisateur de faisceau', 'Stabilizzatore del raggio'],
  'A carga da rocha balança só metade.': ['The rock’s charge wobbles only half as much.', 'La carga de la roca oscila solo la mitad.', 'La charge de la roche oscille deux fois moins.', 'La carica della roccia oscilla solo la metà.'],
  'Botas de salto': ['Jump boots', 'Botas de salto', 'Bottes de saut', 'Stivali da salto'],
  'Pulos mais altos e corrida mais rápida.': ['Higher jumps and faster running.', 'Saltos más altos y carrera más rápida.', 'Des sauts plus hauts et une course plus rapide.', 'Salti più alti e corsa più veloce.'],
  'Mochila de carga': ['Cargo backpack', 'Mochila de carga', 'Sac à dos cargo', 'Zaino da carico'],
  'Leva 60 kg de minério.': ['Carries 60 kg of ore.', 'Lleva 60 kg de mineral.', 'Porte 60 kg de minerai.', 'Porta 60 kg di minerale.'],
  'Cabeça de laser Faísca III': ['Spark III laser head', 'Cabezal láser Chispa III', 'Tête laser Étincelle III', 'Testa laser Scintilla III'],
  '+90% de potência e uma faixa certa mais larga: a obsidiana fica ao alcance.': [
    '+90% power and a wider sweet spot: obsidian is within reach.',
    '+90% de potencia y una franja justa más ancha: la obsidiana queda a tu alcance.',
    '+90 % de puissance et une bonne zone plus large : l’obsidienne est à portée.',
    '+90% di potenza e una fascia giusta più larga: l’ossidiana è alla tua portata.'
  ],
  'Amortecedor de sobrecarga': ['Overcharge damper', 'Amortiguador de sobrecarga', 'Amortisseur de surcharge', 'Smorzatore di sovraccarico'],
  'Aguenta o dobro do tempo acima da faixa antes de a rocha estourar.': [
    'Lasts twice as long above the sweet spot before the rock bursts.',
    'Aguanta el doble de tiempo por encima de la franja antes de que la roca estalle.',
    'Tient deux fois plus longtemps au-dessus de la zone avant que la roche n’éclate.',
    'Regge il doppio del tempo sopra la fascia prima che la roccia scoppi.'
  ],
  'Bússola de veios': ['Vein compass', 'Brújula de vetas', 'Boussole à filons', 'Bussola dei filoni'],
  'Uma seta no alto da tela aponta para a rocha com ouro ou lumenita mais perto.': [
    'An arrow at the top of the screen points to the nearest rock with gold or lumenite.',
    'Una flecha arriba de la pantalla apunta a la roca más cercana con oro o lumenita.',
    'Une flèche en haut de l’écran indique la roche la plus proche avec de l’or ou de la luménite.',
    'Una freccia in cima allo schermo indica la roccia più vicina con oro o lumenite.'
  ],
  'Cabeça de laser Lança Solar': ['Solar Lance laser head', 'Cabezal láser Lanza Solar', 'Tête laser Lance Solaire', 'Testa laser Lancia Solare'],
  'Potência 2,6 vezes a do começo e uma faixa certa bem mais larga.': [
    '2.6 times the starting power and a much wider sweet spot.',
    'Potencia 2,6 veces la inicial y una franja justa mucho más ancha.',
    'Puissance 2,6 fois celle du début et une bonne zone bien plus large.',
    'Potenza 2,6 volte quella iniziale e una fascia giusta molto più larga.'
  ],
  'Núcleo de fusão': ['Fusion core', 'Núcleo de fusión', 'Noyau de fusion', 'Nucleo a fusione'],
  'A peça final: um reator de bolso que acende o posto inteiro.': [
    'The final piece: a pocket reactor that lights up the whole outpost.',
    'La pieza final: un reactor de bolsillo que enciende todo el puesto.',
    'La pièce finale : un réacteur de poche qui illumine tout l’avant-poste.',
    'Il pezzo finale: un reattore tascabile che accende l’intero avamposto.'
  ],

  /* ---------- placar e avisos ---------- */
  Mochila: ['Backpack', 'Mochila', 'Sac à dos', 'Zaino'],
  Laser: ['Laser', 'Láser', 'Laser', 'Laser'],
  Potência: ['Power', 'Potencia', 'Puissance', 'Potenza'],
  'Roda do mouse ou Q e E': ['Mouse wheel or Q and E', 'Rueda del ratón o Q y E', 'Molette ou A et E', 'Rotella del mouse o Q ed E'],
  Carga: ['Charge', 'Carga', 'Charge', 'Carica'],
  'Carga baixa: mais potência': ['Charge low: more power', 'Carga baja: más potencia', 'Charge basse : plus de puissance', 'Carica bassa: più potenza'],
  'Na faixa! Segure o laser': ['In the zone! Hold the laser', '¡En la franja! Mantén el láser', 'Dans la zone ! Maintenez le laser', 'Nella fascia! Tieni il laser'],
  'Sobrecarga! Menos potência': ['Overcharge! Less power', '¡Sobrecarga! Menos potencia', 'Surcharge ! Moins de puissance', 'Sovraccarico! Meno potenza'],
  'Faixa certa {low} a {high} · potência sugerida {power}': ['Sweet spot {low} to {high} · suggested power {power}', 'Franja justa {low} a {high} · potencia sugerida {power}', 'Bonne zone {low} à {high} · puissance conseillée {power}', 'Fascia giusta da {low} a {high} · potenza consigliata {power}'],
  'Faça o Scanner de mão na bancada para ver o minério dentro.': [
    'Make the Handheld scanner at the workbench to see the ore inside.',
    'Fabrica el Escáner de mano en el banco para ver el mineral de dentro.',
    'Fabriquez le Scanner portatif à l’établi pour voir le minerai à l’intérieur.',
    'Costruisci lo Scanner portatile al banco per vedere il minerale dentro.'
  ],
  'Laser fraco demais para esta rocha: faça uma cabeça de laser melhor na bancada.': [
    'Laser too weak for this rock: make a better laser head at the workbench.',
    'Láser demasiado débil para esta roca: fabrica un cabezal mejor en el banco.',
    'Laser trop faible pour cette roche : fabriquez une meilleure tête laser à l’établi.',
    'Laser troppo debole per questa roccia: costruisci una testa laser migliore al banco.'
  ],
  'Fratura! {n} fragmentos': ['Fracture! {n} fragments', '¡Fractura! {n} fragmentos', 'Fracture ! {n} fragments', 'Frattura! {n} frammenti'],
  'A rocha estourou!': ['The rock burst!', '¡La roca estalló!', 'La roche a éclaté !', 'La roccia è scoppiata!'],
  'Sobrecarga demais: a maior parte do minério se perdeu.': ['Too much overcharge: most of the ore was lost.', 'Demasiada sobrecarga: se perdió la mayor parte del mineral.', 'Trop de surcharge : la plupart du minerai est perdu.', 'Troppo sovraccarico: gran parte del minerale è andata persa.'],
  'Mochila cheia': ['Backpack full', 'Mochila llena', 'Sac à dos plein', 'Zaino pieno'],
  'Mochila cheia! Volte ao posto para refinar o minério': ['Backpack full! Head back to the outpost to refine your ore', '¡Mochila llena! Vuelve al puesto para refinar el mineral', 'Sac à dos plein ! Retournez à l’avant-poste pour raffiner le minerai', 'Zaino pieno! Torna all’avamposto per raffinare il minerale'],
  'Minério refinado': ['Ore refined', 'Mineral refinado', 'Minerai raffiné', 'Minerale raffinato'],
  'Fabricado: {name}': ['Made: {name}', 'Fabricado: {name}', 'Fabriqué : {name}', 'Costruito: {name}'],
  'O posto inteiro acendeu. Você completou o equipamento!': ['The whole outpost lit up. Your gear is complete!', 'Todo el puesto se encendió. ¡Completaste el equipo!', 'Tout l’avant-poste s’est allumé. Votre équipement est complet !', 'L’intero avamposto si è acceso. Hai completato l’equipaggiamento!'],
  'Aperte B para abrir a bancada': ['Press B to open the workbench', 'Pulsa B para abrir el banco', 'Appuyez sur B pour ouvrir l’établi', 'Premi B per aprire il banco'],
  'Segure o botão direito (ou C) para puxar o fragmento': ['Hold the right button (or C) to pull the fragment', 'Mantén el botón derecho (o C) para atraer el fragmento', 'Maintenez le bouton droit (ou C) pour attirer le fragment', 'Tieni premuto il tasto destro (o C) per attirare il frammento'],
  'Segure o clique (ou F) para carregar a rocha com o laser': ['Hold click (or F) to charge the rock with the laser', 'Mantén el clic (o F) para cargar la roca con el láser', 'Maintenez le clic (ou F) pour charger la roche au laser', 'Tieni premuto il clic (o F) per caricare la roccia con il laser'],
  'Roda do mouse (ou Q e E): deixe a carga na faixa verde até a rocha quebrar': [
    'Mouse wheel (or Q and E): keep the charge in the green zone until the rock cracks',
    'Rueda del ratón (o Q y E): deja la carga en la franja verde hasta que la roca se rompa',
    'Molette (ou A et E) : gardez la charge dans la zone verte jusqu’à ce que la roche casse',
    'Rotella del mouse (o Q ed E): tieni la carica nella fascia verde finché la roccia non si rompe'
  ],
  'Mire numa rocha: as de arenito, perto do posto, são as mais fáceis': [
    'Aim at a rock: the sandstone ones near the outpost are the easiest',
    'Apunta a una roca: las de arenisca, cerca del puesto, son las más fáciles',
    'Visez une roche : celles en grès, près de l’avant-poste, sont les plus faciles',
    'Punta una roccia: quelle di arenaria, vicino all’avamposto, sono le più facili'
  ],
  'Puxe os fragmentos com o feixe trator (botão direito ou C)': ['Pull the fragments in with the tractor beam (right button or C)', 'Atrae los fragmentos con el rayo tractor (botón derecho o C)', 'Attirez les fragments avec le rayon tracteur (bouton droit ou C)', 'Attira i frammenti con il raggio traente (tasto destro o C)'],
  'Leve o minério até o posto: a refinaria fica ao lado do domo': ['Take the ore to the outpost: the refinery is next to the dome', 'Lleva el mineral al puesto: la refinería está junto a la cúpula', 'Apportez le minerai à l’avant-poste : la raffinerie est à côté du dôme', 'Porta il minerale all’avamposto: la raffineria è accanto alla cupola'],
  'Clique na tela para olhar com o mouse': ['Click the screen to look around with the mouse', 'Haz clic en la pantalla para mirar con el ratón', 'Cliquez sur l’écran pour regarder avec la souris', 'Clicca sullo schermo per guardarti intorno con il mouse'],

  /* ---------- bancada ---------- */
  Bancada: ['Workbench', 'Banco de trabajo', 'Établi', 'Banco da lavoro'],
  Fechar: ['Close', 'Cerrar', 'Fermer', 'Chiudi'],
  'Depósito (minério refinado)': ['Storage (refined ore)', 'Depósito (mineral refinado)', 'Stock (minerai raffiné)', 'Deposito (minerale raffinato)'],
  Receitas: ['Recipes', 'Recetas', 'Recettes', 'Ricette'],
  Fabricar: ['Make', 'Fabricar', 'Fabriquer', 'Costruisci'],
  'Feito ✓': ['Done ✓', 'Hecho ✓', 'Fait ✓', 'Fatto ✓'],
  'Vazio: traga minério na mochila e passe perto da refinaria.': [
    'Empty: bring ore in your backpack and walk past the refinery.',
    'Vacío: trae mineral en la mochila y pasa cerca de la refinería.',
    'Vide : rapportez du minerai dans votre sac et passez près de la raffinerie.',
    'Vuoto: porta minerale nello zaino e passa vicino alla raffineria.'
  ],

  /* ---------- toque ---------- */
  PULAR: ['JUMP', 'SALTAR', 'SAUTER', 'SALTA'],
  BANCADA: ['BENCH', 'BANCO', 'ÉTABLI', 'BANCO'],
  COLETAR: ['COLLECT', 'RECOGER', 'RAMASSER', 'RACCOGLI'],
  LASER: ['LASER', 'LÁSER', 'LASER', 'LASER'],

  /* ---------- tela de início, configurações e estatísticas ---------- */
  'Uma lua de poeira, um posto de mineração e uma ferramenta laser na mão. Carregue a rocha com o laser até a faixa certa e segure ali até ela rachar, sem passar do ponto. Puxe os fragmentos de minério, leve para a refinaria do posto e fabrique na bancada um equipamento melhor para as rochas mais duras (e mais ricas).': [
    'A dusty moon, a mining outpost and a laser tool in your hand. Charge the rock with the laser up to the sweet spot and hold it there until it cracks, without overdoing it. Pull in the ore fragments, take them to the outpost’s refinery and make better gear at the workbench for harder (and richer) rocks.',
    'Una luna de polvo, un puesto minero y una herramienta láser en la mano. Carga la roca con el láser hasta la franja justa y mantenla ahí hasta que se raje, sin pasarte. Atrae los fragmentos de mineral, llévalos a la refinería del puesto y fabrica en el banco un equipo mejor para las rocas más duras (y más ricas).',
    'Une lune de poussière, un avant-poste minier et un outil laser en main. Chargez la roche au laser jusqu’à la bonne zone et tenez-la là jusqu’à ce qu’elle se fende, sans dépasser. Attirez les fragments de minerai, portez-les à la raffinerie de l’avant-poste et fabriquez à l’établi un meilleur équipement pour les roches plus dures (et plus riches).',
    'Una luna polverosa, un avamposto minerario e un attrezzo laser in mano. Carica la roccia con il laser fino alla fascia giusta e tienila lì finché non si spacca, senza esagerare. Attira i frammenti di minerale, portali alla raffineria dell’avamposto e costruisci al banco un equipaggiamento migliore per le rocce più dure (e più ricche).'
  ],
  '<b>WASD</b> andar · <b>mouse</b> olhar · <b>Shift</b> correr · <b>Espaço</b> pular (a gravidade é baixa)': [
    '<b>WASD</b> walk · <b>mouse</b> look · <b>Shift</b> run · <b>Space</b> jump (gravity is low)',
    '<b>WASD</b> andar · <b>ratón</b> mirar · <b>Shift</b> correr · <b>Espacio</b> saltar (la gravedad es baja)',
    '<b>ZQSD</b> marcher · <b>souris</b> regarder · <b>Maj</b> courir · <b>Espace</b> sauter (la gravité est faible)',
    '<b>WASD</b> cammina · <b>mouse</b> guarda · <b>Shift</b> corri · <b>Spazio</b> salta (la gravità è bassa)'
  ],
  'Mire numa rocha e <b>segure o clique</b> (ou <b>F</b>): a carga sobe. A <b>roda do mouse</b> (ou <b>Q</b> e <b>E</b>) muda a potência': [
    'Aim at a rock and <b>hold click</b> (or <b>F</b>): the charge rises. The <b>mouse wheel</b> (or <b>Q</b> and <b>E</b>) changes the power',
    'Apunta a una roca y <b>mantén el clic</b> (o <b>F</b>): la carga sube. La <b>rueda del ratón</b> (o <b>Q</b> y <b>E</b>) cambia la potencia',
    'Visez une roche et <b>maintenez le clic</b> (ou <b>F</b>) : la charge monte. La <b>molette</b> (ou <b>A</b> et <b>E</b>) change la puissance',
    'Punta una roccia e <b>tieni premuto il clic</b> (o <b>F</b>): la carica sale. La <b>rotella del mouse</b> (o <b>Q</b> ed <b>E</b>) cambia la potenza'
  ],
  'Deixe a carga na <b>faixa verde</b> até a fratura encher. Acima dela a rocha <b>estoura</b> e perde minério': [
    'Keep the charge in the <b>green zone</b> until the fracture bar fills. Above it the rock <b>bursts</b> and loses ore',
    'Deja la carga en la <b>franja verde</b> hasta que la fractura se llene. Por encima, la roca <b>estalla</b> y pierde mineral',
    'Gardez la charge dans la <b>zone verte</b> jusqu’à ce que la fracture soit pleine. Au-dessus, la roche <b>éclate</b> et perd du minerai',
    'Tieni la carica nella <b>fascia verde</b> finché la frattura non si riempie. Sopra, la roccia <b>scoppia</b> e perde minerale'
  ],
  '<b>Botão direito</b> (ou <b>C</b>) puxa os fragmentos. Volte ao posto: a refinaria descarrega a mochila sozinha': [
    '<b>Right button</b> (or <b>C</b>) pulls in fragments. Head back to the outpost: the refinery empties your backpack by itself',
    'El <b>botón derecho</b> (o <b>C</b>) atrae los fragmentos. Vuelve al puesto: la refinería vacía la mochila sola',
    'Le <b>bouton droit</b> (ou <b>C</b>) attire les fragments. Retournez à l’avant-poste : la raffinerie vide le sac toute seule',
    'Il <b>tasto destro</b> (o <b>C</b>) attira i frammenti. Torna all’avamposto: la raffineria svuota lo zaino da sola'
  ],
  'Na <b>bancada</b> (<b>B</b>, ao lado do posto), fabrique mochilas, scanner e cabeças de laser mais fortes': [
    'At the <b>workbench</b> (<b>B</b>, next to the outpost), make backpacks, a scanner and stronger laser heads',
    'En el <b>banco</b> (<b>B</b>, junto al puesto), fabrica mochilas, escáner y cabezales láser más fuertes',
    'À l’<b>établi</b> (<b>B</b>, à côté de l’avant-poste), fabriquez des sacs, un scanner et des têtes laser plus fortes',
    'Al <b>banco</b> (<b>B</b>, accanto all’avamposto), costruisci zaini, scanner e teste laser più potenti'
  ],
  'Recomeçar do zero': ['Start over from scratch', 'Empezar de cero', 'Recommencer à zéro', 'Ricomincia da zero'],
  'Tem certeza? Clique de novo': ['Are you sure? Click again', '¿Seguro? Haz clic de nuevo', 'Vous êtes sûr ? Cliquez encore', 'Sei sicuro? Clicca di nuovo'],
  Configurações: ['Settings', 'Ajustes', 'Réglages', 'Impostazioni'],
  Volume: ['Volume', 'Volumen', 'Volume', 'Volume'],
  'Sensibilidade do olhar': ['Look sensitivity', 'Sensibilidad de la vista', 'Sensibilité de la vue', 'Sensibilità della visuale'],
  Gráficos: ['Graphics', 'Gráficos', 'Graphismes', 'Grafica'],
  Leve: ['Light', 'Ligero', 'Léger', 'Leggera'],
  Equilibrado: ['Balanced', 'Equilibrado', 'Équilibré', 'Bilanciata'],
  Bonito: ['Pretty', 'Bonito', 'Beau', 'Bella'],
  Estatísticas: ['Statistics', 'Estadísticas', 'Statistiques', 'Statistiche'],
  'Tempo jogado': ['Time played', 'Tiempo jugado', 'Temps de jeu', 'Tempo di gioco'],
  'Rochas quebradas': ['Rocks cracked', 'Rocas rotas', 'Roches cassées', 'Rocce rotte'],
  'Rochas que estouraram': ['Rocks that burst', 'Rocas que estallaron', 'Roches qui ont éclaté', 'Rocce scoppiate'],
  'Fragmentos coletados': ['Fragments collected', 'Fragmentos recogidos', 'Fragments ramassés', 'Frammenti raccolti'],
  'Minério coletado': ['Ore collected', 'Mineral recogido', 'Minerai ramassé', 'Minerale raccolto'],
  'Receitas feitas': ['Recipes made', 'Recetas hechas', 'Recettes fabriquées', 'Ricette costruite'],
  'Sem 3D por aqui': ['No 3D here', 'Sin 3D por aquí', 'Pas de 3D ici', 'Niente 3D qui'],
  'Este navegador não conseguiu abrir o modo 3D (WebGL). Tente outro navegador ou atualize o seu.': [
    'This browser couldn’t start 3D mode (WebGL). Try another browser or update yours.',
    'Este navegador no pudo abrir el modo 3D (WebGL). Prueba otro navegador o actualiza el tuyo.',
    'Ce navigateur n’a pas pu lancer le mode 3D (WebGL). Essayez un autre navigateur ou mettez le vôtre à jour.',
    'Questo browser non è riuscito ad avviare la modalità 3D (WebGL). Prova un altro browser o aggiorna il tuo.'
  ]
};

export const PORTUGAL = {
  'Roda do mouse ou Q e E': 'Roda do rato ou Q e E',
  'Roda do mouse (ou Q e E): deixe a carga na faixa verde até a rocha quebrar': 'Roda do rato (ou Q e E): deixe a carga na faixa verde até a rocha partir',
  'Clique na tela para olhar com o mouse': 'Clique no ecrã para olhar com o rato',
  'Aperte B para abrir a bancada': 'Carregue em B para abrir a bancada',
  'Mire numa rocha: as de arenito, perto do posto, são as mais fáceis': 'Aponte a uma rocha: as de arenito, perto do posto, são as mais fáceis',
  'Segure o clique (ou F) para carregar a rocha com o laser': 'Mantenha o clique (ou F) para carregar a rocha com o laser',
  'Segure o botão direito (ou C) para puxar o fragmento': 'Mantenha o botão direito (ou C) para puxar o fragmento',
  'Leve o minério até o posto: a refinaria fica ao lado do domo': 'Leve o minério até ao posto: a refinaria fica ao lado da cúpula',
  'Faça o Scanner de mão na bancada para ver o minério dentro.': 'Faça o Scanner de mão na bancada para ver o minério lá dentro.',
  PULAR: 'SALTAR',
  'Tem certeza? Clique de novo': 'Tem a certeza? Clique de novo',
  Configurações: 'Definições',
  '<b>WASD</b> andar · <b>mouse</b> olhar · <b>Shift</b> correr · <b>Espaço</b> pular (a gravidade é baixa)': '<b>WASD</b> andar · <b>rato</b> olhar · <b>Shift</b> correr · <b>Espaço</b> saltar (a gravidade é baixa)',
  'Mire numa rocha e <b>segure o clique</b> (ou <b>F</b>): a carga sobe. A <b>roda do mouse</b> (ou <b>Q</b> e <b>E</b>) muda a potência':
    'Aponte a uma rocha e <b>mantenha o clique</b> (ou <b>F</b>): a carga sobe. A <b>roda do rato</b> (ou <b>Q</b> e <b>E</b>) muda a potência',
  'Uma lua de poeira, um posto de mineração e uma ferramenta laser na mão. Carregue a rocha com o laser até a faixa certa e segure ali até ela rachar, sem passar do ponto. Puxe os fragmentos de minério, leve para a refinaria do posto e fabrique na bancada um equipamento melhor para as rochas mais duras (e mais ricas).':
    'Uma lua de poeira, um posto de mineração e uma ferramenta laser na mão. Carregue a rocha com o laser até à faixa certa e mantenha-a ali até rachar, sem passar do ponto. Puxe os fragmentos de minério, leve-os para a refinaria do posto e fabrique na bancada um equipamento melhor para as rochas mais duras (e mais ricas).'
};

addTranslations(ENTRIES, PORTUGAL);
translatePage();
