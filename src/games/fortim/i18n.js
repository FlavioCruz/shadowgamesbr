/**
 * Traduções do Fortim (as do site vêm junto). Primeiro import da página: registra os dicionários e
 * traduz o HTML antes de o jogo montar a interface. Os módulos do jogo pegam t() daqui.
 * Cada entrada: 'original em pt-BR': [en, es, fr, it]. PORTUGAL: só o que muda em pt-PT.
 */
import { addTranslations, translatePage } from '../../shared/i18n.js';
import '../../shared/i18n-site.js';

export { t, localize, lang } from '../../shared/i18n.js';

export const ENTRIES = {
  /* ---------- página e menus ---------- */
  Fortim: ['Fortim', 'Fortim', 'Fortim', 'Fortim'],
  'De dia, junte madeira, pedra e ferro e levante o forte em volta do Coração. À noite, os Ocos saem das fendas para apagá-lo. Tudo é feito de blocos: paredes racham, madeira pega fogo e o que fica sem apoio desaba.': [
    'By day, gather wood, stone and iron and raise the fort around the Heart. By night, the Hollows crawl out of the rifts to snuff it out. Everything is made of blocks: walls crack, wood catches fire and whatever loses its support comes down.',
    'De día, junta madera, piedra y hierro y levanta el fuerte alrededor del Corazón. De noche, los Huecos salen de las grietas para apagarlo. Todo está hecho de bloques: las paredes se agrietan, la madera arde y lo que queda sin apoyo se derrumba.',
    'Le jour, récoltez bois, pierre et fer et élevez le fort autour du Cœur. La nuit, les Creux sortent des failles pour l’éteindre. Tout est fait de blocs : les murs se fissurent, le bois prend feu et ce qui perd son appui s’effondre.',
    'Di giorno raccogli legno, pietra e ferro e innalza il forte attorno al Cuore. Di notte i Vuoti escono dalle fenditure per spegnerlo. Tutto è fatto di blocchi: i muri si crepano, il legno prende fuoco e ciò che resta senza appoggio crolla.'
  ],
  Campanha: ['Campaign', 'Campaña', 'Campagne', 'Campagna'],
  'Dez noites, salva a cada amanhecer': ['Ten nights, saved at every dawn', 'Diez noches, se guarda en cada amanecer', 'Dix nuits, sauvegarde à chaque aube', 'Dieci notti, salvataggio a ogni alba'],
  'Sem fim': ['Endless', 'Sin fin', 'Sans fin', 'Senza fine'],
  'Noites cada vez mais fortes: bata o recorde': ['Ever stronger nights: beat your record', 'Noches cada vez más fuertes: supera tu récord', 'Des nuits de plus en plus dures : battez votre record', 'Notti sempre più dure: batti il record'],
  'Modo livre': ['Free mode', 'Modo libre', 'Mode libre', 'Modalità libera'],
  'Material sem fim, os Ocos só quando você chamar': ['Endless materials, Hollows only when you call them', 'Material sin fin, los Huecos solo cuando los llames', 'Matériaux illimités, les Creux seulement quand vous les appelez', 'Materiali infiniti, i Vuoti solo quando li chiami'],
  Cooperativo: ['Co-op', 'Cooperativo', 'Coopératif', 'Cooperativa'],
  'Até 4 pessoas no mesmo forte': ['Up to 4 people in the same fort', 'Hasta 4 personas en el mismo fuerte', 'Jusqu’à 4 personnes dans le même fort', 'Fino a 4 persone nello stesso forte'],
  'Como jogar': ['How to play', 'Cómo jugar', 'Comment jouer', 'Come si gioca'],
  Configurações: ['Settings', 'Ajustes', 'Réglages', 'Impostazioni'],
  'Noite {n} de {total} · {map}': ['Night {n} of {total} · {map}', 'Noche {n} de {total} · {map}', 'Nuit {n} sur {total} · {map}', 'Notte {n} di {total} · {map}'],
  'Nenhuma campanha em andamento': ['No campaign in progress', 'Ninguna campaña en curso', 'Aucune campagne en cours', 'Nessuna campagna in corso'],
  '{nights} noites vencidas · {kills} Ocos derrotados · {built} blocos construídos': [
    '{nights} nights survived · {kills} Hollows defeated · {built} blocks built',
    '{nights} noches superadas · {kills} Huecos derrotados · {built} bloques construidos',
    '{nights} nuits tenues · {kills} Creux vaincus · {built} blocs construits',
    '{nights} notti superate · {kills} Vuoti sconfitti · {built} blocchi costruiti'
  ],
  Mapa: ['Map', 'Mapa', 'Carte', 'Mappa'],
  Dificuldade: ['Difficulty', 'Dificultad', 'Difficulté', 'Difficoltà'],
  Voltar: ['Back', 'Volver', 'Retour', 'Indietro'],
  Começar: ['Start', 'Empezar', 'Commencer', 'Inizia'],
  'Começar de novo': ['Start over', 'Empezar de nuevo', 'Recommencer', 'Ricomincia'],
  'Continuar: noite {n} · {map}': ['Continue: night {n} · {map}', 'Continuar: noche {n} · {map}', 'Continuer : nuit {n} · {map}', 'Continua: notte {n} · {map}'],
  'Começar de novo apaga a campanha salva. Continuar?': ['Starting over erases the saved campaign. Continue?', 'Empezar de nuevo borra la campaña guardada. ¿Continuar?', 'Recommencer efface la campagne sauvegardée. Continuer ?', 'Ricominciare cancella la campagna salvata. Continuare?'],
  'Dez noites. De dia você junta material e constrói; à noite, os Ocos atacam o Coração. O progresso fica salvo a cada amanhecer.': [
    'Ten nights. By day you gather materials and build; by night, the Hollows attack the Heart. Progress is saved at every dawn.',
    'Diez noches. De día juntas material y construyes; de noche, los Huecos atacan el Corazón. El progreso se guarda en cada amanecer.',
    'Dix nuits. Le jour, vous récoltez et construisez ; la nuit, les Creux attaquent le Cœur. La progression est sauvegardée à chaque aube.',
    'Dieci notti. Di giorno raccogli materiali e costruisci; di notte i Vuoti attaccano il Cuore. I progressi si salvano a ogni alba.'
  ],
  'Noites sem fim, cada uma mais forte. Quantas o seu forte aguenta?': ['Endless nights, each one stronger. How many can your fort take?', 'Noches sin fin, cada una más fuerte. ¿Cuántas aguanta tu fuerte?', 'Des nuits sans fin, chacune plus dure. Combien votre fort en tiendra-t-il ?', 'Notti senza fine, ognuna più dura. Quante ne regge il tuo forte?'],
  'Material sem fim e todas as peças. Os Ocos só vêm quando você chamar (tecla N).': [
    'Endless materials and every piece. The Hollows only come when you call them (N key).',
    'Material sin fin y todas las piezas. Los Huecos solo vienen cuando los llamas (tecla N).',
    'Matériaux illimités et toutes les pièces. Les Creux ne viennent que si vous les appelez (touche N).',
    'Materiali infiniti e tutti i pezzi. I Vuoti arrivano solo quando li chiami (tasto N).'
  ],
  'Recorde: {n} noites': ['Record: {n} nights', 'Récord: {n} noches', 'Record : {n} nuits', 'Record: {n} notti'],
  'Gerando o mundo…': ['Generating the world…', 'Generando el mundo…', 'Génération du monde…', 'Generazione del mondo…'],
  'Montando o terreno…': ['Building the terrain…', 'Montando el terreno…', 'Construction du terrain…', 'Costruzione del terreno…'],
  Construtor: ['Builder', 'Constructor', 'Bâtisseur', 'Costruttore'],
  'Sem 3D por aqui': ['No 3D here', 'Sin 3D por aquí', 'Pas de 3D ici', 'Niente 3D qui'],
  'Este navegador não conseguiu abrir o modo 3D (WebGL). Tente outro navegador ou atualize o seu.': [
    'This browser couldn’t start 3D mode (WebGL). Try another browser or update yours.',
    'Este navegador no pudo abrir el modo 3D (WebGL). Prueba otro navegador o actualiza el tuyo.',
    'Ce navigateur n’a pas pu lancer le mode 3D (WebGL). Essayez un autre navigateur ou mettez le vôtre à jour.',
    'Questo browser non è riuscito ad avviare la modalità 3D (WebGL). Prova un altro browser o aggiorna il tuo.'
  ],

  /* ---------- multijogador ---------- */
  'Até 4 pessoas defendendo o mesmo Coração. Os recursos e as melhorias são de todos.': [
    'Up to 4 people defending the same Heart. Resources and upgrades are shared.',
    'Hasta 4 personas defendiendo el mismo Corazón. Los recursos y las mejoras son de todos.',
    'Jusqu’à 4 personnes défendent le même Cœur. Ressources et améliorations sont partagées.',
    'Fino a 4 persone a difendere lo stesso Cuore. Risorse e miglioramenti sono di tutti.'
  ],
  'Seu nome': ['Your name', 'Tu nombre', 'Votre nom', 'Il tuo nome'],
  'Criar sala': ['Create room', 'Crear sala', 'Créer un salon', 'Crea stanza'],
  'Código da sala': ['Room code', 'Código de la sala', 'Code du salon', 'Codice della stanza'],
  Entrar: ['Join', 'Entrar', 'Rejoindre', 'Entra'],
  Sala: ['Room', 'Sala', 'Salon', 'Stanza'],
  Modo: ['Mode', 'Modo', 'Mode', 'Modalità'],
  'Campanha (10 noites)': ['Campaign (10 nights)', 'Campaña (10 noches)', 'Campagne (10 nuits)', 'Campagna (10 notti)'],
  'Esperando o anfitrião começar a partida.': ['Waiting for the host to start the match.', 'Esperando a que el anfitrión empiece la partida.', 'En attente du lancement de la partie par l’hôte.', 'In attesa che l’host avvii la partita.'],
  'Sair da sala': ['Leave room', 'Salir de la sala', 'Quitter le salon', 'Esci dalla stanza'],
  'Criando a sala…': ['Creating the room…', 'Creando la sala…', 'Création du salon…', 'Creazione della stanza…'],
  'Não deu para criar a sala: {why}': ['Couldn’t create the room: {why}', 'No se pudo crear la sala: {why}', 'Impossible de créer le salon : {why}', 'Impossibile creare la stanza: {why}'],
  'Entrando na sala {code}…': ['Joining room {code}…', 'Entrando en la sala {code}…', 'Connexion au salon {code}…', 'Ingresso nella stanza {code}…'],
  'Partida em andamento: entrando…': ['Match in progress: joining…', 'Partida en curso: entrando…', 'Partie en cours : connexion…', 'Partita in corso: entro…'],
  'Não deu para entrar: {why}': ['Couldn’t join: {why}', 'No se pudo entrar: {why}', 'Impossible de rejoindre : {why}', 'Impossibile entrare: {why}'],
  anfitrião: ['host', 'anfitrión', 'hôte', 'host'],
  '{n} de {max}': ['{n} of {max}', '{n} de {max}', '{n} sur {max}', '{n} di {max}'],
  '{name} entrou': ['{name} joined', '{name} entró', '{name} est arrivé', '{name} è entrato'],
  '{name} saiu': ['{name} left', '{name} salió', '{name} est parti', '{name} è uscito'],
  'O anfitrião saiu': ['The host left', 'El anfitrión salió', 'L’hôte est parti', 'L’host è uscito'],
  'A partida acabou.': ['The match is over.', 'La partida terminó.', 'La partie est terminée.', 'La partita è finita.'],
  'Defendam o Coração juntos': ['Defend the Heart together', 'Defended el Corazón juntos', 'Défendez le Cœur ensemble', 'Difendete il Cuore insieme'],
  'a sala já tem {n} jogadores': ['the room already has {n} players', 'la sala ya tiene {n} jugadores', 'le salon a déjà {n} joueurs', 'la stanza ha già {n} giocatori'],

  /* ---------- pausa, oficina, ajuda, configurações ---------- */
  Oficina: ['Workshop', 'Taller', 'Atelier', 'Officina'],
  'Sair para o menu': ['Quit to menu', 'Salir al menú', 'Quitter vers le menu', 'Esci al menu'],
  'Os cristais que os Ocos deixam compram melhorias para o resto da campanha.': [
    'The crystals the Hollows leave behind buy upgrades for the rest of the campaign.',
    'Los cristales que dejan los Huecos compran mejoras para el resto de la campaña.',
    'Les cristaux laissés par les Creux achètent des améliorations pour le reste de la campagne.',
    'I cristalli lasciati dai Vuoti comprano miglioramenti per il resto della campagna.'
  ],
  'Voltar ao jogo': ['Back to the game', 'Volver al juego', 'Retour au jeu', 'Torna al gioco'],
  'O dia e a noite': ['Day and night', 'El día y la noche', 'Le jour et la nuit', 'Il giorno e la notte'],
  'De dia, junte material e construa. Quando escurece, os Ocos saem das fendas (as setas vermelhas mostram onde) e vão atrás do Coração. Se ele se apagar, acabou. Ao amanhecer, ganha cristais.': [
    'By day, gather materials and build. When it gets dark, the Hollows crawl out of the rifts (the red arrows show where) and go for the Heart. If it goes out, it’s over. At dawn you earn crystals.',
    'De día, junta material y construye. Al oscurecer, los Huecos salen de las grietas (las flechas rojas muestran dónde) y van a por el Corazón. Si se apaga, se acabó. Al amanecer ganas cristales.',
    'Le jour, récoltez et construisez. À la tombée de la nuit, les Creux sortent des failles (les flèches rouges montrent où) et foncent sur le Cœur. S’il s’éteint, c’est fini. À l’aube, vous gagnez des cristaux.',
    'Di giorno raccogli materiali e costruisci. Al buio i Vuoti escono dalle fenditure (le frecce rosse indicano dove) e puntano al Cuore. Se si spegne, è finita. All’alba guadagni cristalli.'
  ],
  'Os Ocos contornam as paredes quando acham uma volta; se o forte estiver fechado, arrombam onde for mais fraco.': [
    'The Hollows walk around walls when they find a way; if the fort is sealed, they break in wherever it’s weakest.',
    'Los Huecos rodean las paredes cuando encuentran un camino; si el fuerte está cerrado, revientan donde sea más débil.',
    'Les Creux contournent les murs s’ils trouvent un passage ; si le fort est fermé, ils enfoncent l’endroit le plus faible.',
    'I Vuoti aggirano i muri quando trovano un passaggio; se il forte è chiuso, sfondano dove è più debole.'
  ],
  Construir: ['Build', 'Construir', 'Construire', 'Costruisci'],
  'Cada material aguenta uma distância para o lado sem nada por baixo: madeira vai longe, pedra pouco, terra batida quase nada, ferro muito. Passou disso, desaba. Use pilares.': [
    'Each material can reach only so far sideways with nothing underneath: wood goes far, stone not much, rammed earth barely at all, iron a lot. Past that, it collapses. Use pillars.',
    'Cada material aguanta una distancia hacia el lado sin nada debajo: la madera llega lejos, la piedra poco, la tierra apisonada casi nada, el hierro mucho. Pasado eso, se derrumba. Usa pilares.',
    'Chaque matériau ne tient qu’une certaine portée sans rien en dessous : le bois va loin, la pierre peu, la terre battue presque pas, le fer beaucoup. Au-delà, ça s’effondre. Utilisez des piliers.',
    'Ogni materiale regge solo una certa distanza di lato senza niente sotto: il legno va lontano, la pietra poco, la terra battuta quasi niente, il ferro molto. Oltre, crolla. Usa i pilastri.'
  ],
  'O martelo refaz o que você construiu e foi derrubado (pagando o material). Madeira pega fogo: o balde apaga.': [
    'The hammer rebuilds what you built and was knocked down (paying for the material). Wood catches fire: the bucket puts it out.',
    'El martillo rehace lo que construiste y fue derribado (pagando el material). La madera arde: el cubo la apaga.',
    'Le marteau reconstruit ce que vous avez bâti et qui a été abattu (en payant le matériau). Le bois prend feu : le seau l’éteint.',
    'Il martello ricostruisce ciò che hai costruito ed è stato abbattuto (pagando il materiale). Il legno prende fuoco: il secchio lo spegne.'
  ],
  Controles: ['Controls', 'Controles', 'Commandes', 'Comandi'],
  '<b>WASD</b> anda · <b>Espaço</b> pula · <b>Shift</b> corre · o <b>mouse</b> vira a câmera': [
    '<b>WASD</b> moves · <b>Space</b> jumps · <b>Shift</b> runs · the <b>mouse</b> turns the camera',
    '<b>WASD</b> camina · <b>Espacio</b> salta · <b>Shift</b> corre · el <b>ratón</b> gira la cámara',
    '<b>ZQSD/WASD</b> déplace · <b>Espace</b> saute · <b>Maj</b> court · la <b>souris</b> tourne la caméra',
    '<b>WASD</b> cammina · <b>Spazio</b> salta · <b>Shift</b> corre · il <b>mouse</b> gira la telecamera'
  ],
  '<b>1</b> a <b>6</b> ou a <b>roda do mouse</b> escolhem o item · <b>clique</b> usa': [
    '<b>1</b> to <b>6</b> or the <b>mouse wheel</b> pick the item · <b>click</b> uses it',
    '<b>1</b> a <b>6</b> o la <b>rueda del ratón</b> eligen el objeto · <b>clic</b> lo usa',
    '<b>1</b> à <b>6</b> ou la <b>molette</b> choisissent l’objet · <b>clic</b> pour l’utiliser',
    '<b>1</b>–<b>6</b> o la <b>rotellina</b> scelgono l’oggetto · <b>clic</b> per usarlo'
  ],
  'Construindo: <b>Q</b>/<b>F</b> ou a roda trocam a peça · <b>T</b> o material · <b>R</b> ou o <b>botão direito</b> giram': [
    'Building: <b>Q</b>/<b>F</b> or the wheel change the piece · <b>T</b> the material · <b>R</b> or the <b>right button</b> rotate',
    'Construyendo: <b>Q</b>/<b>F</b> o la rueda cambian la pieza · <b>T</b> el material · <b>R</b> o el <b>botón derecho</b> giran',
    'En construction : <b>Q</b>/<b>F</b> ou la molette changent la pièce · <b>T</b> le matériau · <b>R</b> ou le <b>clic droit</b> tournent',
    'Costruendo: <b>Q</b>/<b>F</b> o la rotellina cambiano il pezzo · <b>T</b> il materiale · <b>R</b> o il <b>tasto destro</b> ruotano'
  ],
  '<b>E</b> abre a Oficina (no Coração, de dia) · <b>N</b> chama a noite mais cedo (ganha cristais) · <b>V</b> troca a câmera · <b>Esc</b> pausa': [
    '<b>E</b> opens the Workshop (at the Heart, by day) · <b>N</b> calls the night early (earns crystals) · <b>V</b> switches camera · <b>Esc</b> pauses',
    '<b>E</b> abre el Taller (en el Corazón, de día) · <b>N</b> llama a la noche antes (ganas cristales) · <b>V</b> cambia la cámara · <b>Esc</b> pausa',
    '<b>E</b> ouvre l’Atelier (au Cœur, le jour) · <b>N</b> fait venir la nuit plus tôt (rapporte des cristaux) · <b>V</b> change de caméra · <b>Échap</b> met en pause',
    '<b>E</b> apre l’Officina (al Cuore, di giorno) · <b>N</b> chiama la notte prima (dà cristalli) · <b>V</b> cambia visuale · <b>Esc</b> pausa'
  ],
  'Também dá para jogar com controle ou no toque.': ['You can also play with a gamepad or by touch.', 'También se puede jugar con mando o táctil.', 'On peut aussi jouer à la manette ou au tactile.', 'Si può giocare anche con il controller o al tocco.'],
  Entendi: ['Got it', 'Entendido', 'Compris', 'Capito'],
  Cor: ['Color', 'Color', 'Couleur', 'Colore'],
  'Cor {n}': ['Color {n}', 'Color {n}', 'Couleur {n}', 'Colore {n}'],
  Volume: ['Volume', 'Volumen', 'Volume', 'Volume'],
  Qualidade: ['Quality', 'Calidad', 'Qualité', 'Qualità'],
  Leve: ['Light', 'Ligero', 'Léger', 'Leggera'],
  Média: ['Medium', 'Media', 'Moyenne', 'Media'],
  Alta: ['High', 'Alta', 'Élevée', 'Alta'],
  'Sensibilidade do mouse': ['Mouse sensitivity', 'Sensibilidad del ratón', 'Sensibilité de la souris', 'Sensibilità del mouse'],
  'Campo de visão': ['Field of view', 'Campo de visión', 'Champ de vision', 'Campo visivo'],
  'Inverter o eixo vertical': ['Invert vertical axis', 'Invertir el eje vertical', 'Inverser l’axe vertical', 'Inverti l’asse verticale'],
  'Começar em primeira pessoa': ['Start in first person', 'Empezar en primera persona', 'Commencer à la première personne', 'Inizia in prima persona'],
  'Tremor da tela': ['Screen shake', 'Temblor de pantalla', 'Tremblement de l’écran', 'Scossa dello schermo'],
  Pronto: ['Ready', 'Listo', 'Prêt', 'Pronto'],
  Máximo: ['Max', 'Máximo', 'Max', 'Massimo'],

  /* ---------- HUD ---------- */
  'O mundo': ['The world', 'El mundo', 'Le monde', 'Il mondo'],
  Recursos: ['Resources', 'Recursos', 'Ressources', 'Risorse'],
  Itens: ['Items', 'Objetos', 'Objets', 'Oggetti'],
  '<kbd>Q</kbd>/<kbd>F</kbd> peça · <kbd>T</kbd> material · <kbd>R</kbd> girar': [
    '<kbd>Q</kbd>/<kbd>F</kbd> piece · <kbd>T</kbd> material · <kbd>R</kbd> rotate',
    '<kbd>Q</kbd>/<kbd>F</kbd> pieza · <kbd>T</kbd> material · <kbd>R</kbd> girar',
    '<kbd>Q</kbd>/<kbd>F</kbd> pièce · <kbd>T</kbd> matériau · <kbd>R</kbd> tourner',
    '<kbd>Q</kbd>/<kbd>F</kbd> pezzo · <kbd>T</kbd> materiale · <kbd>R</kbd> ruota'
  ],
  USAR: ['USE', 'USAR', 'UTILISER', 'USA'],
  PULAR: ['JUMP', 'SALTAR', 'SAUTER', 'SALTA'],
  CORRER: ['RUN', 'CORRER', 'COURIR', 'CORRI'],
  PEÇA: ['PIECE', 'PIEZA', 'PIÈCE', 'PEZZO'],
  MATERIAL: ['MATERIAL', 'MATERIAL', 'MATÉRIAU', 'MATERIALE'],
  GIRAR: ['ROTATE', 'GIRAR', 'TOURNER', 'RUOTA'],
  OFICINA: ['WORKSHOP', 'TALLER', 'ATELIER', 'OFFICINA'],
  NOITE: ['NIGHT', 'NOCHE', 'NUIT', 'NOTTE'],
  Ferramenta: ['Tool', 'Herramienta', 'Outil', 'Attrezzo'],
  Besta: ['Crossbow', 'Ballesta', 'Arbalète', 'Balestra'],
  Martelo: ['Hammer', 'Martillo', 'Marteau', 'Martello'],
  Bomba: ['Bomb', 'Bomba', 'Bombe', 'Bomba'],
  Balde: ['Bucket', 'Cubo', 'Seau', 'Secchio'],
  'Dia 1': ['Day 1', 'Día 1', 'Jour 1', 'Giorno 1'],
  'Dia {n}': ['Day {n}', 'Día {n}', 'Jour {n}', 'Giorno {n}'],
  'Noite {n}': ['Night {n}', 'Noche {n}', 'Nuit {n}', 'Notte {n}'],
  'A noite chega em {t}': ['Night falls in {t}', 'La noche llega en {t}', 'La nuit tombe dans {t}', 'La notte arriva tra {t}'],
  '{t} até a noite': ['{t} until nightfall', '{t} hasta la noche', '{t} avant la nuit', '{t} alla notte'],
  'Onda {i} de 3 · {n} Ocos': ['Wave {i} of 3 · {n} Hollows', 'Oleada {i} de 3 · {n} Huecos', 'Vague {i} sur 3 · {n} Creux', 'Ondata {i} di 3 · {n} Vuoti'],
  Amanhecer: ['Dawn', 'Amanecer', 'Aube', 'Alba'],
  'Noite {n} vencida': ['Night {n} survived', 'Noche {n} superada', 'Nuit {n} tenue', 'Notte {n} superata'],
  '{n} Ocos': ['{n} Hollows', '{n} Huecos', '{n} Creux', '{n} Vuoti'],
  '<kbd>N</kbd> chama uma onda': ['<kbd>N</kbd> calls a wave', '<kbd>N</kbd> llama una oleada', '<kbd>N</kbd> appelle une vague', '<kbd>N</kbd> chiama un’ondata'],
  'Falta material': ['Not enough materials', 'Falta material', 'Pas assez de matériaux', 'Materiali insufficienti'],
  'Sem apoio: precisa de algo por baixo ou de um pilar mais perto': [
    'No support: it needs something underneath or a closer pillar',
    'Sin apoyo: necesita algo debajo o un pilar más cerca',
    'Pas d’appui : il faut quelque chose dessous ou un pilier plus proche',
    'Senza appoggio: serve qualcosa sotto o un pilastro più vicino'
  ],
  'Tem alguém no caminho': ['Someone is in the way', 'Hay alguien en el camino', 'Quelqu’un gêne', 'C’è qualcuno in mezzo'],
  'Lugar ocupado': ['Space taken', 'Lugar ocupado', 'Place occupée', 'Posto occupato'],
  'Longe demais': ['Too far', 'Demasiado lejos', 'Trop loin', 'Troppo lontano'],
  'Muito perto do Coração': ['Too close to the Heart', 'Demasiado cerca del Corazón', 'Trop près du Cœur', 'Troppo vicino al Cuore'],
  'Ainda não liberada': ['Not unlocked yet', 'Aún no desbloqueada', 'Pas encore débloquée', 'Non ancora sbloccata'],
  Coração: ['Heart', 'Corazón', 'Cœur', 'Cuore'],

  /* ---------- avisos da partida ---------- */
  '<b>Tab</b> mostra os controles a qualquer hora': ['<b>Tab</b> shows the controls at any time', '<b>Tab</b> muestra los controles en cualquier momento', '<b>Tab</b> affiche les commandes à tout moment', '<b>Tab</b> mostra i comandi in qualsiasi momento'],
  'Junte madeira e pedra e levante as paredes antes da noite': ['Gather wood and stone and raise the walls before nightfall', 'Junta madera y piedra y levanta las paredes antes de la noche', 'Récoltez bois et pierre et élevez les murs avant la nuit', 'Raccogli legno e pietra e alza i muri prima della notte'],
  'O forte está como você deixou': ['The fort is just as you left it', 'El fuerte está como lo dejaste', 'Le fort est tel que vous l’avez laissé', 'Il forte è come l’hai lasciato'],
  'Construa à vontade. N chama uma onda de Ocos.': ['Build as you like. N calls a wave of Hollows.', 'Construye a gusto. N llama una oleada de Huecos.', 'Construisez librement. N appelle une vague de Creux.', 'Costruisci a piacere. N chiama un’ondata di Vuoti.'],
  'Quantas noites o seu forte aguenta?': ['How many nights can your fort take?', '¿Cuántas noches aguanta tu fuerte?', 'Combien de nuits votre fort tiendra-t-il ?', 'Quante notti regge il tuo forte?'],
  'O Coração está sendo atacado!': ['The Heart is under attack!', '¡El Corazón está siendo atacado!', 'Le Cœur est attaqué !', 'Il Cuore è sotto attacco!'],
  'A ferramenta não quebra isso: melhore na Oficina (E, perto do Coração)': [
    'Your tool can’t break that: upgrade it at the Workshop (E, near the Heart)',
    'La herramienta no rompe eso: mejórala en el Taller (E, cerca del Corazón)',
    'L’outil ne casse pas ça : améliorez-le à l’Atelier (E, près du Cœur)',
    'L’attrezzo non rompe questo: miglioralo all’Officina (E, vicino al Cuore)'
  ],
  'Um Cavador saiu da terra perto do Coração!': ['A Digger burst out of the ground near the Heart!', '¡Un Excavador salió de la tierra cerca del Corazón!', 'Un Fouisseur a jailli du sol près du Cœur !', 'Uno Scavatore è uscito dal terreno vicino al Cuore!'],
  'Um Colosso!': ['A Colossus!', '¡Un Coloso!', 'Un Colosse !', 'Un Colosso!'],
  'Ele arromba qualquer parede e joga pedras': ['It smashes any wall and hurls boulders', 'Revienta cualquier pared y lanza piedras', 'Il enfonce n’importe quel mur et lance des rochers', 'Sfonda qualsiasi muro e lancia massi'],
  'Uma balista caiu': ['A ballista fell', 'Cayó una balista', 'Une baliste est tombée', 'Una balista è caduta'],
  'Algo grande vem com eles…': ['Something big is coming with them…', 'Algo grande viene con ellos…', 'Quelque chose de gros arrive avec eux…', 'Qualcosa di grosso arriva con loro…'],
  'Os Ocos saem das fendas': ['The Hollows crawl out of the rifts', 'Los Huecos salen de las grietas', 'Les Creux sortent des failles', 'I Vuoti escono dalle fenditure'],
  'Onda {i} de 3': ['Wave {i} of 3', 'Oleada {i} de 3', 'Vague {i} sur 3', 'Ondata {i} di 3'],
  Amanheceu: ['Dawn has come', 'Amaneció', 'L’aube est là', 'È l’alba'],
  'Noite {n} vencida: +{bonus} 💎': ['Night {n} survived: +{bonus} 💎', 'Noche {n} superada: +{bonus} 💎', 'Nuit {n} tenue : +{bonus} 💎', 'Notte {n} superata: +{bonus} 💎'],
  'Dia {n}: junte material, conserte e prepare-se': ['Day {n}: gather, repair and get ready', 'Día {n}: junta material, repara y prepárate', 'Jour {n} : récoltez, réparez et préparez-vous', 'Giorno {n}: raccogli, ripara e preparati'],
  'A noite vem mais cedo: +{n} 💎': ['Night comes early: +{n} 💎', 'La noche llega antes: +{n} 💎', 'La nuit vient plus tôt : +{n} 💎', 'La notte arriva prima: +{n} 💎'],
  'A noite vem mais cedo': ['Night comes early', 'La noche llega antes', 'La nuit vient plus tôt', 'La notte arriva prima'],
  'Você caiu! Volta no Coração em instantes.': ['You fell! You’ll be back at the Heart in a moment.', '¡Caíste! Vuelves al Corazón en un momento.', 'Vous êtes tombé ! Retour au Cœur dans un instant.', 'Sei caduto! Torni al Cuore tra un attimo.'],
  '{name} caiu': ['{name} fell', '{name} cayó', '{name} est tombé', '{name} è caduto'],
  'Recorde neste mapa: {n} noites!': ['Record on this map: {n} nights!', '¡Récord en este mapa: {n} noches!', 'Record sur cette carte : {n} nuits !', 'Record su questa mappa: {n} notti!'],
  'Progresso salvo': ['Progress saved', 'Progreso guardado', 'Progression sauvegardée', 'Progressi salvati'],
  'Não deu para salvar: o navegador está sem espaço': ['Couldn’t save: the browser is out of space', 'No se pudo guardar: el navegador no tiene espacio', 'Sauvegarde impossible : le navigateur manque d’espace', 'Impossibile salvare: il browser non ha spazio'],
  'Você caiu. Voltando no Coração…': ['You fell. Returning to the Heart…', 'Caíste. Volviendo al Corazón…', 'Vous êtes tombé. Retour au Cœur…', 'Sei caduto. Ritorno al Cuore…'],
  'A campanha fica salva a cada amanhecer.': ['The campaign is saved at every dawn.', 'La campaña se guarda en cada amanecer.', 'La campagne est sauvegardée à chaque aube.', 'La campagna si salva a ogni alba.'],
  'No cooperativo, o jogo não para.': ['In co-op, the game doesn’t stop.', 'En cooperativo, el juego no se detiene.', 'En coopératif, le jeu ne s’arrête pas.', 'In cooperativa il gioco non si ferma.'],
  'No modo livre, tudo já vem no máximo': ['In free mode, everything is already maxed out', 'En el modo libre, todo ya está al máximo', 'En mode libre, tout est déjà au maximum', 'In modalità libera è già tutto al massimo'],
  'A Oficina fica no Coração: chegue mais perto': ['The Workshop is at the Heart: get closer', 'El Taller está en el Corazón: acércate', 'L’Atelier est au Cœur : approchez-vous', 'L’Officina è al Cuore: avvicinati'],
  'A Oficina só abre de dia': ['The Workshop only opens by day', 'El Taller solo abre de día', 'L’Atelier n’ouvre que le jour', 'L’Officina apre solo di giorno'],

  /* ---------- fim de partida ---------- */
  'Noites vencidas: {n}': ['Nights survived: {n}', 'Noches superadas: {n}', 'Nuits tenues : {n}', 'Notti superate: {n}'],
  'Ocos derrotados: {n}': ['Hollows defeated: {n}', 'Huecos derrotados: {n}', 'Creux vaincus : {n}', 'Vuoti sconfitti: {n}'],
  'Blocos construídos: {n}': ['Blocks built: {n}', 'Bloques construidos: {n}', 'Blocs construits : {n}', 'Blocchi costruiti: {n}'],
  'O forte resistiu!': ['The fort held!', '¡El fuerte resistió!', 'Le fort a tenu !', 'Il forte ha resistito!'],
  'O Coração se apagou': ['The Heart went out', 'El Corazón se apagó', 'Le Cœur s’est éteint', 'Il Cuore si è spento'],
  'Dez noites, e o Coração ainda brilha. Os Ocos voltam para as fendas.': [
    'Ten nights, and the Heart still shines. The Hollows retreat into the rifts.',
    'Diez noches, y el Corazón aún brilla. Los Huecos vuelven a las grietas.',
    'Dix nuits, et le Cœur brille encore. Les Creux retournent dans les failles.',
    'Dieci notti, e il Cuore brilla ancora. I Vuoti tornano nelle fenditure.'
  ],
  'Dá para tentar de novo a partir do último amanhecer.': ['You can try again from the last dawn.', 'Puedes volver a intentarlo desde el último amanecer.', 'Vous pouvez réessayer depuis la dernière aube.', 'Puoi riprovare dall’ultima alba.'],
  'Os Ocos tomaram o forte.': ['The Hollows took the fort.', 'Los Huecos tomaron el fuerte.', 'Les Creux ont pris le fort.', 'I Vuoti hanno preso il forte.'],
  'Tentar de novo do amanhecer': ['Retry from dawn', 'Reintentar desde el amanecer', 'Réessayer depuis l’aube', 'Riprova dall’alba'],
  'Jogar de novo': ['Play again', 'Jugar de nuevo', 'Rejouer', 'Gioca ancora'],
  Menu: ['Menu', 'Menú', 'Menu', 'Menu'],

  /* ---------- recursos, materiais e peças ---------- */
  Madeira: ['Wood', 'Madera', 'Bois', 'Legno'],
  Pedra: ['Stone', 'Piedra', 'Pierre', 'Pietra'],
  Ferro: ['Iron', 'Hierro', 'Fer', 'Ferro'],
  Terra: ['Earth', 'Tierra', 'Terre', 'Terra'],
  Cristal: ['Crystal', 'Cristal', 'Cristal', 'Cristallo'],
  'Terra batida': ['Rammed earth', 'Tierra apisonada', 'Terre battue', 'Terra battuta'],
  Bloco: ['Block', 'Bloque', 'Bloc', 'Blocco'],
  'Um bloco de 1 metro.': ['A 1-meter block.', 'Un bloque de 1 metro.', 'Un bloc d’un mètre.', 'Un blocco di 1 metro.'],
  Parede: ['Wall', 'Pared', 'Mur', 'Muro'],
  '3 m de largura por 3 m de altura.': ['3 m wide by 3 m tall.', '3 m de ancho por 3 m de alto.', '3 m de large sur 3 m de haut.', '3 m di larghezza per 3 m di altezza.'],
  'Muro baixo': ['Low wall', 'Muro bajo', 'Muret', 'Muretto'],
  '3 m de largura por 1,5 m: dá para atirar por cima.': ['3 m wide by 1.5 m: you can shoot over it.', '3 m de ancho por 1,5 m: se puede disparar por encima.', '3 m de large sur 1,5 m : on peut tirer par-dessus.', '3 m di larghezza per 1,5 m: ci si può sparare sopra.'],
  Pilar: ['Pillar', 'Pilar', 'Pilier', 'Pilastro'],
  'Uma coluna de 4 m. Segura lajes e pontes.': ['A 4 m column. Holds up slabs and bridges.', 'Una columna de 4 m. Sostiene losas y puentes.', 'Une colonne de 4 m. Soutient dalles et ponts.', 'Una colonna di 4 m. Regge solette e ponti.'],
  Laje: ['Slab', 'Losa', 'Dalle', 'Soletta'],
  'Piso de 3 × 3 m e meio metro de espessura: passarelas, telhados e pontes.': [
    'A 3 × 3 m floor, half a meter thick: walkways, roofs and bridges.',
    'Piso de 3 × 3 m y medio metro de espesor: pasarelas, techos y puentes.',
    'Un plancher de 3 × 3 m et un demi-mètre d’épaisseur : passerelles, toits et ponts.',
    'Un pavimento di 3 × 3 m e mezzo metro di spessore: passerelle, tetti e ponti.'
  ],
  Escada: ['Stairs', 'Escalera', 'Escalier', 'Scala'],
  'Sobe 3 m em 3 m, com 1 m de largura.': ['Climbs 3 m over 3 m, 1 m wide.', 'Sube 3 m en 3 m, con 1 m de ancho.', 'Monte de 3 m sur 3 m, 1 m de large.', 'Sale di 3 m in 3 m, larga 1 m.'],
  Ameia: ['Battlement', 'Almena', 'Créneau', 'Merlatura'],
  'O topo dentado da muralha: protege quem está em cima.': ['The toothed top of the wall: protects whoever stands on it.', 'La parte dentada de la muralla: protege a quien está arriba.', 'Le sommet crénelé du rempart : protège ceux qui sont dessus.', 'La cima dentata delle mura: protegge chi sta sopra.'],
  Portão: ['Gate', 'Portón', 'Porte', 'Portone'],
  'Os seus passam, os Ocos têm que arrombar.': ['Your people pass, the Hollows have to break it down.', 'Los tuyos pasan, los Huecos tienen que reventarlo.', 'Les vôtres passent, les Creux doivent l’enfoncer.', 'I tuoi passano, i Vuoti devono sfondarlo.'],
  Estacas: ['Stakes', 'Estacas', 'Pieux', 'Pali'],
  'Machucam e seguram os Ocos que passam por cima. Gastam com o uso.': ['Hurt and slow the Hollows walking over them. They wear out with use.', 'Hieren y frenan a los Huecos que pasan por encima. Se gastan con el uso.', 'Blessent et ralentissent les Creux qui passent dessus. S’usent à l’usage.', 'Feriscono e rallentano i Vuoti che ci passano sopra. Si consumano con l’uso.'],
  Lanterna: ['Lantern', 'Farol', 'Lanterne', 'Lanterna'],
  'Um poste com luz: ilumina a noite.': ['A lamp post: lights up the night.', 'Un poste con luz: ilumina la noche.', 'Un poteau éclairé : illumine la nuit.', 'Un palo con luce: illumina la notte.'],
  'Barril de pólvora': ['Powder keg', 'Barril de pólvora', 'Baril de poudre', 'Barile di polvere'],
  'Explode com fogo, um tiro ou uma bomba. Cuidado com as próprias paredes.': ['Blows up with fire, a shot or a bomb. Mind your own walls.', 'Explota con fuego, un disparo o una bomba. Cuidado con tus propias paredes.', 'Explose au feu, à un tir ou à une bombe. Attention à vos propres murs.', 'Esplode con il fuoco, un colpo o una bomba. Attento ai tuoi muri.'],
  Balista: ['Ballista', 'Balista', 'Baliste', 'Balista'],
  'Atira sozinha nos Ocos que chegam a 30 m. Ponha num lugar alto.': ['Shoots on its own at Hollows within 30 m. Put it somewhere high.', 'Dispara sola a los Huecos que llegan a 30 m. Ponla en un lugar alto.', 'Tire seule sur les Creux à moins de 30 m. Placez-la en hauteur.', 'Spara da sola ai Vuoti entro 30 m. Mettila in alto.'],

  /* ---------- Ocos e dificuldade ---------- */
  Rastejo: ['Crawler', 'Reptante', 'Rampant', 'Strisciante'],
  'Pequeno e rápido. Arranha as paredes devagar.': ['Small and fast. Scratches at walls slowly.', 'Pequeño y rápido. Araña las paredes despacio.', 'Petit et rapide. Griffe les murs lentement.', 'Piccolo e veloce. Graffia i muri lentamente.'],
  Escalador: ['Climber', 'Trepador', 'Grimpeur', 'Scalatore'],
  'Sobe pelas paredes em vez de arrombar.': ['Climbs over walls instead of breaking them.', 'Trepa por las paredes en vez de reventarlas.', 'Escalade les murs au lieu de les enfoncer.', 'Si arrampica sui muri invece di sfondarli.'],
  Incendiário: ['Firebrand', 'Incendiario', 'Incendiaire', 'Incendiario'],
  'Joga bolas de fogo de longe: madeira pega fogo.': ['Throws fireballs from afar: wood catches fire.', 'Lanza bolas de fuego de lejos: la madera arde.', 'Lance des boules de feu de loin : le bois prend feu.', 'Lancia palle di fuoco da lontano: il legno prende fuoco.'],
  Estouro: ['Burster', 'Estallido', 'Éclateur', 'Scoppio'],
  'Corre até a parede e explode.': ['Runs at the wall and explodes.', 'Corre hasta la pared y explota.', 'Court jusqu’au mur et explose.', 'Corre fino al muro ed esplode.'],
  Bruto: ['Brute', 'Bruto', 'Brute', 'Bruto'],
  'Grande e lento. Derruba pedra com as mãos.': ['Big and slow. Tears down stone with its hands.', 'Grande y lento. Derriba piedra con las manos.', 'Grand et lent. Abat la pierre à mains nues.', 'Grande e lento. Abbatte la pietra a mani nude.'],
  Cavador: ['Digger', 'Excavador', 'Fouisseur', 'Scavatore'],
  'Vem por baixo da terra e sai perto do Coração.': ['Tunnels underground and bursts out near the Heart.', 'Viene por debajo de la tierra y sale cerca del Corazón.', 'Arrive sous terre et surgit près du Cœur.', 'Arriva sottoterra ed esce vicino al Cuore.'],
  Colosso: ['Colossus', 'Coloso', 'Colosse', 'Colosso'],
  'Uma montanha de cinza: arromba qualquer coisa e joga pedras.': ['A mountain of ash: smashes anything and hurls boulders.', 'Una montaña de ceniza: revienta cualquier cosa y lanza piedras.', 'Une montagne de cendre : enfonce tout et lance des rochers.', 'Una montagna di cenere: sfonda qualsiasi cosa e lancia massi.'],
  Tranquila: ['Easy', 'Tranquila', 'Tranquille', 'Tranquilla'],
  Normal: ['Normal', 'Normal', 'Normal', 'Normale'],
  Difícil: ['Hard', 'Difícil', 'Difficile', 'Difficile'],

  /* ---------- oficina ---------- */
  'Nível 2 quebra pedra e minério; nível 3, ferro. Cada nível também cava mais rápido.': [
    'Level 2 breaks stone and ore; level 3, iron. Each level also digs faster.',
    'El nivel 2 rompe piedra y mineral; el nivel 3, hierro. Cada nivel también cava más rápido.',
    'Le niveau 2 casse la pierre et le minerai ; le niveau 3, le fer. Chaque niveau creuse aussi plus vite.',
    'Il livello 2 rompe pietra e minerale; il livello 3, il ferro. Ogni livello scava anche più in fretta.'
  ],
  '+30% de dano por nível.': ['+30% damage per level.', '+30% de daño por nivel.', '+30 % de dégâts par niveau.', '+30% di danno per livello.'],
  Recarga: ['Reload', 'Recarga', 'Rechargement', 'Ricarica'],
  'A besta recarrega 20% mais rápido por nível.': ['The crossbow reloads 20% faster per level.', 'La ballesta recarga un 20% más rápido por nivel.', 'L’arbalète recharge 20 % plus vite par niveau.', 'La balestra ricarica il 20% più in fretta per livello.'],
  Vida: ['Health', 'Vida', 'Vie', 'Vita'],
  '+35 de vida por nível.': ['+35 health per level.', '+35 de vida por nivel.', '+35 de vie par niveau.', '+35 di vita per livello.'],
  '+40% de vida do Coração por nível, e ele se recupera mais rápido de dia.': [
    '+40% Heart health per level, and it recovers faster by day.',
    '+40% de vida del Corazón por nivel, y se recupera más rápido de día.',
    '+40 % de vie du Cœur par niveau, et il récupère plus vite le jour.',
    '+40% di vita del Cuore per livello, e di giorno si riprende più in fretta.'
  ],
  Balistas: ['Ballistas', 'Balistas', 'Balistes', 'Baliste'],
  '+35% de dano e de vida das balistas por nível.': ['+35% ballista damage and health per level.', '+35% de daño y vida de las balistas por nivel.', '+35 % de dégâts et de vie des balistes par niveau.', '+35% di danno e vita delle baliste per livello.'],
  'O conserto sai pela metade do preço e mais rápido.': ['Repairs cost half and go faster.', 'Las reparaciones cuestan la mitad y son más rápidas.', 'Les réparations coûtent moitié moins et vont plus vite.', 'Le riparazioni costano la metà e sono più veloci.'],

  /* ---------- mapas ---------- */
  'Clareira do Carvalho': ['Oak Clearing', 'Claro del Roble', 'Clairière du Chêne', 'Radura della Quercia'],
  'Floresta fechada, um rio de um lado e colinas suaves. Muita madeira, pouco ferro.': ['Thick forest, a river on one side and gentle hills. Lots of wood, little iron.', 'Bosque cerrado, un río a un lado y colinas suaves. Mucha madera, poco hierro.', 'Forêt dense, une rivière d’un côté et des collines douces. Beaucoup de bois, peu de fer.', 'Bosco fitto, un fiume da un lato e colline dolci. Molto legno, poco ferro.'],
  'Serra da Pedreira': ['Quarry Ridge', 'Sierra de la Cantera', 'Crête de la Carrière', 'Cresta della Cava'],
  'Morros de pedra com veios de ferro e de cristal. Pouca madeira.': ['Stony hills with veins of iron and crystal. Little wood.', 'Cerros de piedra con vetas de hierro y cristal. Poca madera.', 'Collines de pierre avec des filons de fer et de cristal. Peu de bois.', 'Colli di pietra con vene di ferro e cristallo. Poco legno.'],
  'Lagoa Funda': ['Deep Pond', 'Laguna Honda', 'Étang Profond', 'Stagno Profondo'],
  'Um lago perto do forte e um bosque de outono. A água segura os Ocos.': ['A lake near the fort and an autumn grove. Water slows the Hollows.', 'Un lago cerca del fuerte y un bosque otoñal. El agua frena a los Huecos.', 'Un lac près du fort et un bosquet d’automne. L’eau ralentit les Creux.', 'Un lago vicino al forte e un boschetto autunnale. L’acqua rallenta i Vuoti.'],
  'Vale Gelado': ['Frozen Vale', 'Valle Helado', 'Vallée Gelée', 'Valle Gelata'],
  'Neve, pinheiros e serras altas. Noites mais escuras.': ['Snow, pines and tall ridges. Darker nights.', 'Nieve, pinos y sierras altas. Noches más oscuras.', 'Neige, pins et hautes crêtes. Des nuits plus sombres.', 'Neve, pini e creste alte. Notti più buie.']
};

export const PORTUGAL = {
  'Gerando o mundo…': 'A gerar o mundo…',
  'Montando o terreno…': 'A montar o terreno…',
  'Criando a sala…': 'A criar a sala…',
  'Não deu para criar a sala: {why}': 'Não foi possível criar a sala: {why}',
  'Entrando na sala {code}…': 'A entrar na sala {code}…',
  'Partida em andamento: entrando…': 'Partida a decorrer: a entrar…',
  'Não deu para entrar: {why}': 'Não foi possível entrar: {why}',
  PULAR: 'SALTAR',
  Configurações: 'Definições',
  'Seu nome': 'O seu nome',
  'Esperando o anfitrião começar a partida.': 'À espera de que o anfitrião comece a partida.',
  '<b>WASD</b> anda · <b>Espaço</b> pula · <b>Shift</b> corre · o <b>mouse</b> vira a câmera': '<b>WASD</b> anda · <b>Espaço</b> salta · <b>Shift</b> corre · o <b>rato</b> roda a câmara',
  'Sensibilidade do mouse': 'Sensibilidade do rato',
  'Tremor da tela': 'Tremor do ecrã',
  Controles: 'Controlos',
  'Nenhuma campanha em andamento': 'Nenhuma campanha a decorrer',
  'Começar de novo apaga a campanha salva. Continuar?': 'Começar de novo apaga a campanha guardada. Continuar?',
  'Dez noites. De dia você junta material e constrói; à noite, os Ocos atacam o Coração. O progresso fica salvo a cada amanhecer.': 'Dez noites. De dia junta material e constrói; à noite, os Ocos atacam o Coração. O progresso fica guardado a cada amanhecer.',
  'Material sem fim e todas as peças. Os Ocos só vêm quando você chamar (tecla N).': 'Material sem fim e todas as peças. Os Ocos só vêm quando os chamar (tecla N).',
  'Dez noites, salva a cada amanhecer': 'Dez noites, guardada a cada amanhecer',
  'Material sem fim, os Ocos só quando você chamar': 'Material sem fim, os Ocos só quando os chamar',
  '<b>1</b> a <b>6</b> ou a <b>roda do mouse</b> escolhem o item · <b>clique</b> usa': '<b>1</b> a <b>6</b> ou a <b>roda do rato</b> escolhem o item · <b>clique</b> usa',
  '<b>E</b> abre a Oficina (no Coração, de dia) · <b>N</b> chama a noite mais cedo (ganha cristais) · <b>V</b> troca a câmera · <b>Esc</b> pausa': '<b>E</b> abre a Oficina (no Coração, de dia) · <b>N</b> chama a noite mais cedo (ganha cristais) · <b>V</b> troca a câmara · <b>Esc</b> pausa',
  'Também dá para jogar com controle ou no toque.': 'Também dá para jogar com comando ou no ecrã tátil.',
  'O Coração está sendo atacado!': 'O Coração está a ser atacado!',
  'Você caiu! Volta no Coração em instantes.': 'Caiu! Volta ao Coração dentro de instantes.',
  'Você caiu. Voltando no Coração…': 'Caiu. A voltar ao Coração…',
  'Progresso salvo': 'Progresso guardado',
  'Não deu para salvar: o navegador está sem espaço': 'Não foi possível guardar: o navegador está sem espaço',
  'A campanha fica salva a cada amanhecer.': 'A campanha fica guardada a cada amanhecer.',
  'Construa à vontade. N chama uma onda de Ocos.': 'Construa à vontade. N chama uma vaga de Ocos.',
  'Onda {i} de 3 · {n} Ocos': 'Vaga {i} de 3 · {n} Ocos',
  'Onda {i} de 3': 'Vaga {i} de 3',
  '<kbd>N</kbd> chama uma onda': '<kbd>N</kbd> chama uma vaga',
  'A noite chega em {t}': 'A noite chega dentro de {t}',
  'Tem alguém no caminho': 'Está alguém no caminho',
  'Começar em primeira pessoa': 'Começar na primeira pessoa'
};

addTranslations(ENTRIES, PORTUGAL);
if (typeof document !== 'undefined') translatePage();
