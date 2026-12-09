/**
 * A história: sete capítulos no reino de Valmira, onde a magia foi proibida depois da
 * Ruína — a catástrofe que um grimório antigo causou há cem anos. O texto completo, os personagens e
 * as ideias para continuar estão em HISTORIA.md.
 *
 * Cada missão acontece no mapa do capítulo e é uma sequência de passos:
 *   reach      chegar a um lugar               kill     derrotar quem aparecer (spawn)
 *   destroy    derrubar/queimar uma construção  extinguish  apagar os incêndios de um lugar
 *   survive    aguentar as ondas por um tempo   boss     derrotar o chefe (barra no topo)
 *   defend     manter um castelo de pé           rebuild  reconstruir um lugar arruinado (os moradores voltam)
 * `ruin` na missão: lugares que já começam arruinados (buracos, telhado queimado, madeira em carvão).
 * Lugares: { place: 'villages' | 'towns' | 'castles' | 'camps' | 'ruins' | 'towers' | 'bridges', i }.
 * No `destroy`: `kinds` limita a algumas construções do lugar (['forge']) e `sample` (em metros) conta um
 * voxel a cada tanto — para lugares grandes, como a capital inteira.
 *
 * Duas campanhas (CAMPAIGNS): o aprendiz, hoje, e Tenébrio, o vilão, cem anos antes (missões V…).
 * `rank` nas missões do vilão: o nível mínimo dele em cada escola ao jogá-la. O melhor aluno que a
 * Academia já teve começa Especialista (60) e chega a Mestre (85) quando termina o Grimório de Cinzas.
 */
import { localize } from '../i18n.js';

export const SPEAKERS = {
  alarico: { n: 'Mestre Alarico', color: '#c9a7ff' },
  lia: { n: 'Lia, a ferreira', color: '#ffb46a' },
  dente: { n: 'Dente-de-Lobo', color: '#ff6a5a' },
  ulrico: { n: 'Barão Ulrico', color: '#ff8a8a' },
  bertrand: { n: 'Grão-Mestre Bertrand', color: '#e8e8f0' },
  vesper: { n: 'Arquimaga Vésper', color: '#ff5a8a' },
  nadia: { n: 'Nádia, a barqueira', color: '#7ad0ff' },
  corvina: { n: 'Corvina, a discípula', color: '#40e0c0' },
  arauto: { n: 'O Arauto de Cinzas', color: '#c8c0c0' },
  eu: { n: 'Você', color: '#9fd8ff' },
  // a campanha do vilão (cem anos antes)
  tenebrio: { n: 'Tenébrio', color: '#b07aff' },
  vesperJovem: { n: 'Vésper, a discípula', color: '#ff5a8a' },
  alaricoJovem: { n: 'Alarico, o aluno', color: '#c9a7ff' },
  brites: { n: 'Capitã Brites', color: '#7aa0ff' },
  godino: { n: 'Barão Godino', color: '#ff8a8a' },
  rodrigo: { n: 'Dom Rodrigo', color: '#ffd070' },
  ambrosio: { n: 'Arquimago Ambrósio', color: '#fff0c0' },
  ines: { n: 'Dona Inês', color: '#ff9a6a' },
  grimorio: { n: 'O Grimório de Cinzas', color: '#c8c0c0' }
};
localize(Object.values(SPEAKERS), ['n']);

/**
 * As duas campanhas: a do aprendiz (hoje) e a do vilão, Tenébrio, cem anos antes — o bruxo das trevas
 * que escreveu o Grimório de Cinzas e causou a Ruína. Cada uma tem o seu progresso e o seu grimório.
 */
export const CAMPAIGNS = [
  { id: 'heroi', n: 'O Aprendiz', d: 'Hoje. A magia é proibida, e o velho Alarico ensina o último aprendiz a defender o reino.' },
  { id: 'vilao', n: 'O Senhor das Cinzas', d: 'Cem anos antes. Você é Tenébrio, o maior bruxo das trevas da história, e quer ver tudo virar cinza.' }
];
localize(CAMPAIGNS);

export const CHAPTERS = [
  { n: 'Capítulo 1 — Os ladrões de Pedravale', map: 'pedravale', campaign: 'heroi' },
  { n: 'Capítulo 2 — O ouro do Barão', map: 'baronia', campaign: 'heroi' },
  { n: 'Capítulo 3 — A Ordem do Martelo', map: 'rocaferro', campaign: 'heroi' },
  { n: 'Capítulo 4 — O Conclave Cinzento', map: 'conclave', campaign: 'heroi' },
  { n: 'Capítulo 5 — As cinzas de Pedravale', map: 'pedravale', campaign: 'heroi' },
  { n: 'Capítulo 6 — O Lago de Prata', map: 'lago', campaign: 'heroi' },
  { n: 'Capítulo 7 — Valmira', map: 'valmira', campaign: 'heroi' },
  { n: 'Capítulo I — O expulso', map: 'pedravale', campaign: 'vilao' },
  { n: 'Capítulo II — O ouro e o medo', map: 'baronia', campaign: 'vilao' },
  { n: 'Capítulo III — A cidade de ferro', map: 'rocaferro', campaign: 'vilao' },
  { n: 'Capítulo IV — A Academia Real', map: 'conclave', campaign: 'vilao' },
  { n: 'Capítulo V — O Lago de Prata', map: 'lago', campaign: 'vilao' },
  { n: 'Capítulo VI — A Ruína', map: 'valmira', campaign: 'vilao' }
];
localize(CHAPTERS, ['n']);

const L = (who, text) => ({ who, text });

export const MISSIONS = [
  /* ---------------- capítulo 1 ---------------- */
  {
    id: '1-1',
    chapter: 0,
    n: 'A varinha do mestre',
    start: { place: 'towers', i: 0, back: 14 },
    brief: [
      L('alarico', 'Acorde, aprendiz. Tem fumaça subindo de Pedravale. Ladrões, pelo jeito.'),
      L('alarico', 'Leve a varinha. Scintillo acende palha e mato; Scindo corta madeira. Aquafluo apaga o que você acender sem querer.'),
      L('eu', 'E se eles estiverem dentro das casas?'),
      L('alarico', 'Paredes de reboco caem fácil. Só não derrube a vila inteira: a gente mora nela.')
    ],
    steps: [
      { type: 'reach', place: 'villages', i: 0, radius: 34, text: 'Vá até Pedravale', radio: [L('alarico', 'Siga a estrada e atravesse a ponte. Shift corre.')] },
      {
        type: 'kill',
        text: 'Expulse os ladrões da vila',
        spawn: [{ place: 'villages', i: 0, kinds: { ladrao: 5, arqueiro: 2 }, spread: 26 }],
        radio: [L('lia', 'Bruxo! Graças aos céus. Eles estão nas casas e no celeiro!')]
      }
    ],
    ending: [L('lia', 'Eles levaram pouco, mas falavam de um tal "grimório de cinzas". E pagaram as bebidas com estas moedas cinzentas.'), L('alarico', 'Moedas cinzentas… Isso não é coisa de ladrão de estrada.')],
    reward: { destruicao: 260, alteracao: 120 }
  },
  {
    id: '1-2',
    chapter: 0,
    n: 'Fumaça na floresta',
    start: { place: 'villages', i: 0, back: 10 },
    brief: [
      L('lia', 'O Bando do Corvo tem um acampamento na floresta, a oeste. Paliçada de tronco e tendas de lona.'),
      L('alarico', 'Tronco e lona queimam muito bem. Cuidado só para o fogo não pegar a floresta inteira — ou pegue, e corra.')
    ],
    steps: [
      { type: 'reach', place: 'camps', i: 0, radius: 40, text: 'Ache o acampamento do Corvo', spawn: [{ place: 'camps', i: 0, kinds: { ladrao: 4, arqueiro: 3 }, spread: 14 }] },
      { type: 'destroy', place: 'camps', i: 0, what: 'flammable', ratio: 0.45, text: 'Queime o acampamento (tendas e paliçada)', radio: [L('alarico', 'Scintillo nas tendas. Scindo na paliçada: tronco cortado cai.')] },
      { type: 'kill', text: 'Derrote quem sobrou', spawn: [{ place: 'camps', i: 0, kinds: { ladrao: 3, guerreiro: 1 }, spread: 30 }] }
    ],
    ending: [L('lia', 'Achamos um mapa nas cinzas: o chefe deles, Dente-de-Lobo, vai atacar a ponte do rio para isolar a vila.')],
    reward: { destruicao: 320, alteracao: 140 }
  },
  {
    id: '1-3',
    chapter: 0,
    n: 'Dente-de-Lobo',
    start: { place: 'villages', i: 0, back: 6 },
    brief: [
      L('alarico', 'O bando inteiro vem pela ponte. Se a ponte cair, o reforço deles fica do outro lado.'),
      L('eu', 'Derrubar a ponte que levou anos para fazer?'),
      L('alarico', 'Ponte se faz de novo. Gente, não.')
    ],
    steps: [
      { type: 'reach', place: 'bridges', i: 0, radius: 22, text: 'Vá até a ponte' },
      { type: 'destroy', place: 'bridges', i: 0, what: 'bridge', ratio: 0.45, text: 'Derrube a ponte antes do reforço', spawn: [{ place: 'bridges', i: 0, side: 1, dist: 30, kinds: { ladrao: 4, arqueiro: 2 } }], radio: [L('lia', 'Corte os pilares! Ou queime as tábuas!')] },
      { type: 'boss', boss: 'dente', place: 'bridges', i: 0, side: -1, dist: 22, escort: { ladrao: 3 }, text: 'Derrote Dente-de-Lobo', radio: [L('dente', 'Um aprendiz! O homem da moeda cinzenta paga o dobro pela sua varinha.')] }
    ],
    ending: [L('dente', 'Ele… usava um manto cinza. Disse que o Barão Ulrico pagaria pelo resto.'), L('alarico', 'Ulrico. O barão das terras do sul. Arrume a mochila, aprendiz.')],
    reward: { destruicao: 420, alteracao: 220, restauracao: 160 }
  },
  /* ---------------- capítulo 2 ---------------- */
  {
    id: '2-1',
    chapter: 1,
    n: 'Os campos em chamas',
    start: { place: 'villages', i: 0, back: 40 },
    brief: [L('alarico', 'Trigal está pegando fogo. Os mercenários do barão queimam a colheita para os camponeses venderem a terra barato.'), L('alarico', 'Aquafluo apaga; Unda Ruat apaga uma rua inteira de uma vez, se você já souber.')],
    steps: [
      { type: 'extinguish', place: 'villages', i: 0, radius: 60, ignite: 14, text: 'Apague os incêndios de Trigal', spawn: [{ place: 'villages', i: 0, kinds: { guerreiro: 3, ladrao: 2 }, spread: 40 }] },
      { type: 'kill', text: 'Derrote os mercenários', spawn: [{ place: 'villages', i: 0, kinds: { guerreiro: 3, besteiro: 2 }, spread: 50 }] }
    ],
    ending: [L('lia', 'Os camponeses viram você apagar o fogo com magia. Metade agradeceu. A outra metade fez o sinal contra bruxaria.')],
    reward: { alteracao: 420, destruicao: 200 }
  },
  {
    id: '2-2',
    chapter: 1,
    n: 'O moinho',
    start: { place: 'villages', i: 1, back: 8 },
    brief: [L('alarico', 'O barão mandou a tropa inteira para Moinhos. Segure a vila até a gente da cidade chegar.'), L('alarico', 'Murus Surgat ergue abrigo onde você mira. Lapis Vivat, se você tiver estudado Conjuração, dá vida a uma estátua que ajuda muito.')],
    steps: [
      {
        type: 'survive',
        seconds: 120,
        text: 'Defenda Moinhos',
        waves: [
          { t: 2, spawn: [{ place: 'villages', i: 1, dist: 55, kinds: { guerreiro: 3, ladrao: 2 } }] },
          { t: 35, spawn: [{ place: 'villages', i: 1, dist: 55, kinds: { guerreiro: 2, besteiro: 2 } }] },
          { t: 70, spawn: [{ place: 'villages', i: 1, dist: 55, kinds: { guerreiro: 3, arqueiro: 3 } }] },
          { t: 100, spawn: [{ place: 'villages', i: 1, dist: 55, kinds: { cavaleiro: 1, guerreiro: 2 } }] }
        ]
      },
      { type: 'kill', text: 'Acabe com os que sobraram' }
    ],
    ending: [L('lia', 'Um deles estava com a ordem assinada: "Queimem tudo. Paga a senhora de cinza." Ulrico também tem patroa.')],
    reward: { conjuracao: 380, alteracao: 260, restauracao: 200 }
  },
  {
    id: '2-3',
    chapter: 1,
    n: 'O cerco do forte',
    start: { place: 'castles', i: 0, back: 95 },
    army: { kinds: { guerreiro: 8, arqueiro: 5, cavaleiro: 2 }, engines: { catapulta: 2, ariete: 1 }, goal: { place: 'castles', i: 0 }, breachStep: 1 },
    brief: [
      L('lia', 'A milícia de Pedravale e Moinhos veio inteira: guerreiros, arqueiros, dois cavaleiros, duas catapultas e um aríete. Eles seguem você.'),
      L('alarico', 'Mire num lugar e mande avançar (Z). Segurar a posição é X; seguir você, C. Se quiser cuidar só das magias, G deixa o capitão decidir.'),
      L('alarico', 'O forte de Ulrico tem muralha de cantaria: catapulta arranha, aríete arromba o portão, Caelum Ruat abre buraco. Escolha.'),
      L('eu', 'E se eu cortar a base da torre?'),
      L('alarico', 'Aí ela cai. É assim que funciona.')
    ],
    steps: [
      { type: 'reach', place: 'castles', i: 0, radius: 62, text: 'Leve o exército até o forte', spawn: [{ place: 'castles', i: 0, walls: true, kinds: { besteiro: 4, arqueiro: 4 } }, { place: 'castles', i: 0, ring: [9, 13], kinds: { guerreiro: 4, cavaleiro: 1 } }], radio: [L('lia', 'Besteiros nas ameias! Fique longe das muralhas até o portão cair.')] },
      { type: 'destroy', place: 'castles', i: 0, what: 'gate', ratio: 0.78, text: 'Arrombe o portão do forte', radio: [L('alarico', 'Mande o aríete até o portão (mire nele e Z). As catapultas cobrem.')] },
      { type: 'kill', text: 'Tome o pátio', spawn: [{ place: 'castles', i: 0, ring: [8, 13], kinds: { guerreiro: 3, cavaleiro: 2 } }], radio: [L('lia', 'Entramos! Todos para o pátio!')] },
      { type: 'boss', boss: 'barao', place: 'castles', i: 0, ring: [6, 9], escort: { cavaleiro: 1, guerreiro: 2 }, text: 'Derrote o Barão Ulrico', radio: [L('ulrico', 'Você queimou o meu trigo, bruxo? Não… fui eu. Mas quem vai acreditar em você?')] }
    ],
    ending: [L('ulrico', 'A Ordem do Martelo já sabe de você. Eu… contei que foi a sua magia que queimou os campos.'), L('alarico', 'Então agora vêm os cavaleiros. E eles não negociam com bruxos.')],
    reward: { destruicao: 520, conjuracao: 260, restauracao: 200 }
  },
  /* ---------------- capítulo 3 ---------------- */
  {
    id: '3-1',
    chapter: 2,
    n: 'Cavaleiros na estrada',
    start: { place: 'villages', i: 0, back: 12 },
    brief: [L('alarico', 'Uma coluna da Ordem marcha para Pedravale. Escudo de aço segura magia de frente.'), L('alarico', 'Fulgura passa pelo metal; Elevo tira o cavaleiro do chão; Attonitus abaixa o escudo. Pense antes de gastar mana.')],
    steps: [
      { type: 'kill', text: 'Pare a coluna de cavaleiros', spawn: [{ place: 'villages', i: 0, dist: 45, kinds: { cavaleiro: 3, besteiro: 2 } }] },
      { type: 'kill', text: 'Derrote o reforço', spawn: [{ place: 'villages', i: 0, dist: 50, kinds: { cavaleiro: 2, guerreiro: 3, besteiro: 1 } }] }
    ],
    ending: [L('bertrand', '(numa carta) "Bruxo de Pedravale: entregue-se em Rocaferro, ou a sua vila arde em três dias. — Bertrand, Grão-Mestre."')],
    reward: { destruicao: 420, ilusao: 380, alteracao: 200 }
  },
  {
    id: '3-2',
    chapter: 2,
    n: 'As muralhas de Rocaferro',
    start: { place: 'towns', i: 0, back: 75 },
    brief: [L('alarico', 'Rocaferro é murada. Você não precisa do portão: precisa de um buraco.'), L('lia', 'Tem gente na cidade. Derrube muro, torre, quartel — casa de padeiro, não.')],
    steps: [
      { type: 'destroy', place: 'towns', i: 0, what: 'walls', ratio: 0.88, text: 'Abra um buraco na muralha', spawn: [{ place: 'towns', i: 0, dist: 56, kinds: { besteiro: 3, guerreiro: 2 } }] },
      { type: 'kill', text: 'Vença a guarnição', spawn: [{ place: 'towns', i: 0, kinds: { cavaleiro: 3, besteiro: 2, guerreiro: 2 }, spread: 30 }] }
    ],
    ending: [L('bertrand', 'Você entrou na minha cidade como um aríete. Venha, então: a Fortaleza do Martelo espera.')],
    reward: { destruicao: 560, alteracao: 300, conjuracao: 200 }
  },
  {
    id: '3-3',
    chapter: 2,
    n: 'O Grão-Mestre',
    start: { place: 'castles', i: 0, back: 60 },
    brief: [L('alarico', 'Bertrand não é vilão, aprendiz. É teimoso e foi enganado. Mas o martelo dele dói do mesmo jeito.')],
    steps: [
      { type: 'kill', text: 'Atravesse o pátio da fortaleza', spawn: [{ place: 'castles', i: 0, kinds: { cavaleiro: 3, besteiro: 3 }, spread: 22 }] },
      { type: 'boss', boss: 'graomestre', place: 'castles', i: 0, ring: [7, 11], escort: { cavaleiro: 2 }, text: 'Derrote o Grão-Mestre Bertrand', radio: [L('bertrand', 'A Ruína começou com um bruxo como você. Não vai começar de novo.')] }
    ],
    ending: [
      L('bertrand', 'Chega… Quem me mostrou as "provas" contra você foi uma conselheira de manto cinza. Vésper.'),
      L('alarico', 'Vésper. Minha antiga colega de estudo. Ela nunca parou de procurar o Grimório de Cinzas.')
    ],
    reward: { destruicao: 620, restauracao: 360, ilusao: 300 }
  },
  /* ---------------- capítulo 4 ---------------- */
  {
    id: '4-1',
    chapter: 3,
    map: 'rocaferro',
    n: 'O cerco de Rocaferro',
    start: { place: 'castles', i: 0, back: 7 },
    grant: ['reconstruir'],
    army: { kinds: { cavaleiro: 3, besteiro: 5, guerreiro: 4 } },
    brief: [
      L('bertrand', 'Bruxo. O exército do Conclave cerca a minha fortaleza: mercenários, magos, catapultas e um aríete. Não tenho direito de pedir, mas peço.'),
      L('alarico', 'A regra de um cerco é simples, aprendiz: o castelo tem que terminar de pé. Cada pedra das muralhas, das torres e do portão conta. Se cair mais de um oitavo, perdemos.'),
      L('alarico', 'Por isso vou te ensinar um feitiço que eu guardava: Restituo, o de Reconstruir. Segure e mire no estrago: a pedra volta para o lugar, de baixo para cima.'),
      L('eu', 'E as minhas bolas de fogo?'),
      L('alarico', 'Também contam. Lá fora, à vontade. Aqui dentro, com cuidado.')
    ],
    steps: [
      {
        type: 'defend',
        place: 'castles',
        i: 0,
        seconds: 160,
        minIntegrity: 0.88,
        text: 'Defenda a fortaleza',
        waves: [
          { t: 4, spawn: [{ place: 'castles', i: 0, dist: 62, order: 'advance', kinds: { guerreiro: 5, besteiro: 2, ariete: 1 } }] },
          { t: 35, spawn: [{ place: 'castles', i: 0, dist: 66, order: 'advance', kinds: { catapulta: 2, guerreiro: 3, mago: 1 } }] },
          { t: 75, spawn: [{ place: 'castles', i: 0, dist: 62, order: 'advance', kinds: { ariete: 1, guerreiro: 4, mago: 2 } }] },
          { t: 115, spawn: [{ place: 'castles', i: 0, dist: 66, order: 'advance', kinds: { catapulta: 1, guerreiro: 4, besteiro: 3, mago: 1 } }] }
        ],
        radio: [L('bertrand', 'Besteiros nas ameias! O aríete vem pelo portão sul!')]
      }
    ],
    ending: [
      L('bertrand', 'A fortaleza está de pé. E eu estou te devendo, bruxo. A Ordem não vai mais caçar quem defendeu Rocaferro.'),
      L('alarico', 'Agora os picos. Vésper deixou o caminho aberto quando trouxe o exército para cá.')
    ],
    reward: { restauracao: 700, alteracao: 300, destruicao: 300 }
  },
  {
    id: '4-2',
    chapter: 3,
    n: 'As torres de vigia',
    start: { place: 'ruins', i: 0, back: 10 },
    brief: [L('alarico', 'O Conclave tem duas torres de vigia nos picos. Enquanto elas estiverem de pé, Vésper vê tudo o que fazemos.'), L('eu', 'Então elas não ficam de pé.')],
    steps: [
      { type: 'destroy', place: 'towers', i: 0, what: 'all', ratio: 0.55, text: 'Derrube a Torre Leste', spawn: [{ place: 'towers', i: 0, kinds: { mago: 2, besteiro: 1 }, spread: 14 }] },
      { type: 'destroy', place: 'towers', i: 1, what: 'all', ratio: 0.55, text: 'Derrube a Torre Oeste', spawn: [{ place: 'towers', i: 1, kinds: { mago: 2, guerreiro: 2 }, spread: 14 }] }
    ],
    ending: [L('vesper', 'Duas torres. Você destrói com talento, aprendiz de Alarico. Venha ver o que dá para fazer com talento de verdade.')],
    reward: { destruicao: 640, conjuracao: 420, alteracao: 300 }
  },
  {
    id: '4-3',
    chapter: 3,
    n: 'Duelo na neve',
    start: { place: 'ruins', i: 0, back: 18 },
    brief: [L('alarico', 'Os discípulos de Vésper vão tentar te cansar antes da torre dela. Cure-se entre uma onda e outra.')],
    steps: [
      {
        type: 'survive',
        seconds: 100,
        text: 'Aguente os discípulos do Conclave',
        waves: [
          { t: 2, spawn: [{ place: 'ruins', i: 0, dist: 35, kinds: { mago: 2 } }] },
          { t: 35, spawn: [{ place: 'ruins', i: 0, dist: 35, kinds: { mago: 2, guerreiro: 2 } }] },
          { t: 70, spawn: [{ place: 'ruins', i: 0, dist: 35, kinds: { mago: 3 } }] }
        ]
      },
      { type: 'kill', text: 'Vença os últimos discípulos' }
    ],
    ending: [L('alarico', 'Agora é com ela. O topo da Torre do Conclave. Eu vou junto até a porta.')],
    reward: { restauracao: 520, ilusao: 420, destruicao: 300 }
  },
  {
    id: '4-4',
    chapter: 3,
    n: 'A Arquimaga',
    start: { place: 'towers', i: 2, back: 45 },
    brief: [L('vesper', 'O Grimório de Cinzas não destrói o mundo, Alarico. Ele o refaz. Do jeito certo, desta vez.'), L('alarico', 'Foi o que disseram da última vez, Vésper. Há cem anos.')],
    steps: [{ type: 'boss', boss: 'vesper', place: 'towers', i: 2, dist: 16, escort: { mago: 2 }, text: 'Derrote a Arquimaga Vésper', radio: [L('vesper', 'Mostre o que ele te ensinou. Eu mostro o que ele escondeu.')] }],
    ending: [
      L('vesper', 'Você… derrubou tudo isso só para me parar?'),
      L('eu', 'Derrubei o que precisava. O resto a gente constrói de novo.'),
      L('alarico', 'O grimório vai para o fundo do lago, onde devia estar há cem anos. E você, aprendiz… já não é aprendiz.')
    ],
    reward: { destruicao: 900, alteracao: 600, conjuracao: 600, restauracao: 600, ilusao: 600 }
  },
  /* ---------------- capítulo 5 ---------------- */
  {
    id: '5-1',
    chapter: 4,
    n: 'A volta para casa',
    start: { place: 'towers', i: 0, back: 14 },
    ruin: [{ place: 'villages', i: 0, amount: 0.6 }],
    brief: [
      L('alarico', 'Três meses longe, e a primeira coisa que vejo da torre é fumaça. De novo em Pedravale.'),
      L('lia', '(no espelho de recados) Vieram de noite, de manto cinza. Não roubaram nada: só queimaram. A gente fugiu para o bosque.'),
      L('eu', 'Manto cinza. Vésper caiu, mas os seguidores dela não.')
    ],
    steps: [
      { type: 'reach', place: 'villages', i: 0, radius: 34, text: 'Volte a Pedravale', radio: [L('alarico', 'Ande com cuidado. Quem queima uma vila assim costuma ficar para olhar.')] },
      { type: 'extinguish', place: 'villages', i: 0, radius: 50, ignite: 8, text: 'Apague o que ainda arde', spawn: [{ place: 'villages', i: 0, kinds: { ladrao: 3, cinzento: 2 }, spread: 30 }], radio: [L('lia', 'O celeiro ainda está queimando! E tem gente de cinza perto do poço!')] },
      { type: 'kill', text: 'Expulse os Cinzentos', spawn: [{ place: 'villages', i: 0, kinds: { cinzento: 3, arqueiro: 2 }, spread: 40 }] }
    ],
    ending: [L('lia', 'Sobrou o esqueleto da vila. A forja, a padaria, a taverna… tudo aberto como casca de ovo.'), L('alarico', 'Casca se remenda, Lia. E agora você tem um bruxo que sabe Reconstruir.')],
    reward: { alteracao: 400, destruicao: 300 }
  },
  {
    id: '5-2',
    chapter: 4,
    n: 'Pedra sobre pedra',
    start: { place: 'villages', i: 0, back: 10 },
    grant: ['reconstruir'],
    ruin: [{ place: 'villages', i: 0, amount: 0.6 }],
    brief: [
      L('lia', 'O povo está esperando no bosque. Ninguém volta para casa sem telhado.'),
      L('alarico', 'Reconstruir devolve cada pedra e cada telha para onde estavam. Comece pelas paredes: telhado sem parede não fica de pé.'),
      L('eu', 'E a seta?'),
      L('alarico', 'Aponta a casa mais estragada. Quando uma oficina fica inteira, quem trabalha nela volta.')
    ],
    steps: [
      {
        type: 'rebuild',
        place: 'villages',
        i: 0,
        ratio: 0.85,
        villagers: 8,
        text: 'Reconstrua Pedravale',
        radio: [L('alarico', 'Segure Reconstruir e mire no estrago. Os moradores voltam conforme as casas ficam de pé.')],
        milestones: [
          { at: 0.25, radio: [L('lia', 'Olha lá! A família do moleiro voltou. A primeira chaminé acesa em uma semana.')] },
          { at: 0.55, radio: [L('lia', 'A forja está de pé. Vou acender o fogo — o martelo também ajuda a reconstruir.')] },
          { at: 0.85, radio: [L('alarico', 'A taverna de novo com telhado. Quando a taverna volta, a vila volta.')] }
        ]
      }
    ],
    ending: [L('lia', 'Pedravale tem cheiro de pão outra vez.'), L('alarico', 'E de reboco fresco. Agora, aprendiz… quero saber quem mandou queimar.')],
    reward: { restauracao: 700, alteracao: 300 }
  },
  {
    id: '5-3',
    chapter: 4,
    n: 'A noite dos mantos cinza',
    start: { place: 'villages', i: 0, back: 8 },
    ruin: [{ place: 'villages', i: 0, amount: 0.3 }],
    brief: [L('lia', 'Eles voltaram! Tochas na estrada, dos dois lados do rio.'), L('alarico', 'Querem terminar o serviço. Segure a vila — e o que cair, você levanta de novo.')],
    steps: [
      {
        type: 'rebuild',
        place: 'villages',
        i: 0,
        ratio: 0.9,
        villagers: 10,
        text: 'Defenda e reconstrua Pedravale',
        waves: [
          { t: 3, spawn: [{ place: 'villages', i: 0, dist: 55, kinds: { cinzento: 3, ladrao: 2 } }] },
          { t: 40, spawn: [{ place: 'villages', i: 0, dist: 55, kinds: { cinzento: 3, arqueiro: 3 } }] },
          { t: 85, spawn: [{ place: 'villages', i: 0, dist: 55, kinds: { cinzento: 4, guerreiro: 2, mago: 1 } }] }
        ],
        milestones: [{ at: 0.5, radio: [L('lia', 'O muro do celeiro voltou! Os arqueiros não passam mais por ali.')] }]
      },
      { type: 'kill', text: 'Derrote os últimos Cinzentos' }
    ],
    ending: [
      L('eu', 'Quem é a sua chefe?'),
      L('lia', 'O prisioneiro só repete um nome: Corvina. E um lugar: o Lago de Prata, onde o Alarico jogou o grimório.'),
      L('alarico', '…Então ela foi buscá-lo.')
    ],
    reward: { destruicao: 500, restauracao: 400, conjuracao: 300 }
  },
  /* ---------------- capítulo 6 ---------------- */
  {
    id: '6-1',
    chapter: 5,
    n: 'Remanso em chamas',
    start: { place: 'villages', i: 0, back: 30 },
    brief: [
      L('alarico', 'Remanso é a vila de pescadores na margem do lago. Se a Corvina procura o grimório no fundo, é ali que ela se abastece.'),
      L('eu', 'E se a vila estiver do lado dela?'),
      L('alarico', 'Pescador não queima a própria rede. Veja a fumaça.')
    ],
    steps: [
      { type: 'extinguish', place: 'villages', i: 0, radius: 50, ignite: 12, text: 'Apague os incêndios de Remanso', spawn: [{ place: 'villages', i: 0, kinds: { cinzento: 3, arqueiro: 2 }, spread: 40 }], radio: [L('nadia', 'Bruxo! Eles botaram fogo nos barcos para ninguém atravessar o lago!')] },
      { type: 'kill', text: 'Expulse os Cinzentos de Remanso', spawn: [{ place: 'villages', i: 0, kinds: { cinzento: 3, guerreiro: 2 }, spread: 45 }] }
    ],
    ending: [
      L('nadia', 'Eu sou Nádia. O meu barco é o único que sobrou. Os Cinzentos acampam na outra margem, e toda noite descem até a torre afogada.'),
      L('alarico', 'A torre afogada… Foi lá que eu joguei o grimório.')
    ],
    reward: { alteracao: 500, destruicao: 300 }
  },
  {
    id: '6-2',
    chapter: 5,
    n: 'O acampamento da margem',
    start: { place: 'camps', i: 0, back: 60 },
    brief: [L('nadia', 'Lona, tronco e barril de óleo. Eles guardam o óleo para iluminar o fundo do lago.'), L('alarico', 'Óleo e fogo, aprendiz. Só não fique perto quando acender.')],
    steps: [
      { type: 'destroy', place: 'camps', i: 0, what: 'flammable', ratio: 0.45, text: 'Queime o acampamento Cinzento', spawn: [{ place: 'camps', i: 0, kinds: { cinzento: 4, arqueiro: 3, mago: 1 }, spread: 16 }], radio: [L('alarico', 'Fulgura pula de um em um quando eles estão molhados. E aqui todo mundo está molhado.')] },
      { type: 'kill', text: 'Derrote os guardas', spawn: [{ place: 'camps', i: 0, kinds: { cinzento: 3, guerreiro: 2 }, spread: 30 }] }
    ],
    ending: [L('nadia', 'Nos mapas deles, a torre afogada está marcada com um X. E uma data: hoje.')],
    reward: { destruicao: 600, ilusao: 300 }
  },
  {
    id: '6-3',
    chapter: 5,
    n: 'Corvina',
    start: { place: 'towers', i: 0, back: 34 },
    brief: [
      L('alarico', 'Corvina foi a melhor aluna de Vésper. Gelo e raio, e muito rápida.'),
      L('corvina', 'Alarico jogou o livro no lago e chamou isso de vitória. Eu chamo de esconderijo.'),
      L('eu', 'Então vem buscar.')
    ],
    steps: [
      { type: 'reach', place: 'towers', i: 0, radius: 30, text: 'Chegue à Torre Afogada', spawn: [{ place: 'towers', i: 0, kinds: { cinzento: 3, mago: 1 }, spread: 18 }] },
      { type: 'boss', boss: 'corvina', place: 'towers', i: 0, dist: 14, escort: { mago: 2 }, text: 'Derrote Corvina', radio: [L('corvina', 'Tarde demais. As páginas já estão secando.')] }
    ],
    ending: [
      L('corvina', 'Você chegou a tempo de me vencer… não de me impedir. O grimório já está a caminho de Valmira.'),
      L('alarico', 'Na capital? Ela quer ler o livro no meio de cem mil pessoas.'),
      L('nadia', 'Então rema. O meu barco leva vocês até o Vau.')
    ],
    reward: { conjuracao: 600, destruicao: 500, restauracao: 300 }
  },
  /* ---------------- capítulo 7 ---------------- */
  {
    id: '7-1',
    chapter: 6,
    n: 'A capital em chamas',
    start: { place: 'villages', i: 0, back: 10 },
    brief: [L('nadia', 'O Vau fica a uma hora da capital. Dá para ver a fumaça daqui.'), L('alarico', 'Na capital, magia ainda dá forca. Hoje vão ter que abrir uma exceção.')],
    steps: [
      { type: 'reach', place: 'towns', i: 0, radius: 70, text: 'Chegue a Valmira' },
      { type: 'extinguish', place: 'towns', i: 0, radius: 60, ignite: 16, text: 'Apague os incêndios da capital', spawn: [{ place: 'towns', i: 0, kinds: { cinzento: 4, arqueiro: 2 }, spread: 50 }], radio: [L('bertrand', 'Bruxo! A Ordem segura as ruas. Você segura o fogo.')] },
      { type: 'kill', text: 'Limpe as ruas', spawn: [{ place: 'towns', i: 0, kinds: { cinzento: 4, mago: 2 }, spread: 50 }] }
    ],
    ending: [L('bertrand', 'O rei mandou fechar o paço. A rainha mandou chamar o bruxo de Pedravale. Pela primeira vez em cem anos.')],
    reward: { alteracao: 700, destruicao: 300 }
  },
  {
    id: '7-2',
    chapter: 6,
    n: 'O Paço Real',
    start: { place: 'castles', i: 0, back: 7 },
    army: { kinds: { cavaleiro: 3, besteiro: 4, guerreiro: 3 } },
    brief: [
      L('bertrand', 'A Corvina quer o paço: é o coração do reino, e o grimório precisa de um lugar assim para ser lido.'),
      L('alarico', 'Defenda as muralhas. O que cair, Reconstruir levanta.')
    ],
    steps: [
      {
        type: 'defend',
        place: 'castles',
        i: 0,
        seconds: 150,
        minIntegrity: 0.86,
        text: 'Defenda o Paço Real',
        waves: [
          { t: 4, spawn: [{ place: 'castles', i: 0, dist: 62, order: 'advance', kinds: { cinzento: 5, besteiro: 2, ariete: 1 } }] },
          { t: 40, spawn: [{ place: 'castles', i: 0, dist: 66, order: 'advance', kinds: { catapulta: 2, cinzento: 3, mago: 1 } }] },
          { t: 85, spawn: [{ place: 'castles', i: 0, dist: 62, order: 'advance', kinds: { ariete: 1, cinzento: 4, mago: 2 } }] }
        ],
        radio: [L('bertrand', 'Aríete na estrada do rio! Besteiros, nas ameias!')]
      }
    ],
    ending: [L('corvina', 'Muros! Você defende muros enquanto eu leio. A última página, aprendiz.'), L('alarico', 'Ela está na catedral. Depressa!')],
    reward: { restauracao: 700, destruicao: 400 }
  },
  {
    id: '7-3',
    chapter: 6,
    n: 'O Arauto de Cinzas',
    start: { place: 'towns', i: 0, back: 40 },
    brief: [
      L('alarico', 'O grimório não destrói, ele refaz — foi o que Vésper disse. Ele refez a Corvina. Em cinza.'),
      L('eu', 'Como se luta contra cinza?'),
      L('alarico', 'Com água e gelo. Fogo, ela come.')
    ],
    steps: [
      { type: 'kill', text: 'Abra caminho até a catedral', spawn: [{ place: 'towns', i: 0, kinds: { cinzento: 5, mago: 2 }, spread: 30 }] },
      { type: 'boss', boss: 'arauto', place: 'towns', i: 0, dist: 18, escort: { cinzento: 3 }, text: 'Derrote o Arauto de Cinzas', radio: [L('arauto', 'EU SOU O QUE SOBROU DA RUÍNA. E A RUÍNA VOLTA.')] }
    ],
    ending: [L('eu', 'Acabou?'), L('alarico', 'O livro virou cinza de verdade desta vez. Junto com quem o leu.'), L('bertrand', 'E metade da capital junto.')],
    reward: { destruicao: 700, alteracao: 700, conjuracao: 700, restauracao: 700, ilusao: 700 }
  },
  {
    id: '7-4',
    chapter: 6,
    n: 'Valmira de pé',
    start: { place: 'towns', i: 0, back: 20 },
    ruin: [{ place: 'towns', i: 0, amount: 0.4, within: 34 }], // a capital é grande: o miolo, em volta da catedral
    brief: [
      L('bertrand', 'Os cavaleiros carregam pedra. Os padeiros carregam pedra. Até o rei carrega pedra, mal.'),
      L('alarico', 'Uma cidade inteira, aprendiz. Comece pela catedral: é dela que todo mundo vê o resto.'),
      L('eu', 'E depois?'),
      L('alarico', 'Depois, uma escola. Magia não precisa mais ser segredo.')
    ],
    steps: [
      {
        type: 'rebuild',
        place: 'towns',
        i: 0,
        within: 34,
        ratio: 0.8,
        villagers: 12,
        text: 'Reconstrua Valmira',
        milestones: [
          { at: 0.3, radio: [L('lia', 'O povo de Pedravale veio ajudar! Trouxemos a forja inteira numa carroça.')] },
          { at: 0.6, radio: [L('nadia', 'O mercado está de pé. Os barcos voltaram a descer o rio.')] },
          { at: 0.9, radio: [L('bertrand', 'O sino da catedral! Faz cem anos que ele não toca para um bruxo.')] }
        ]
      }
    ],
    ending: [
      L('alarico', 'Há cem anos, um bruxo destruiu este reino. Hoje, um bruxo o levantou.'),
      L('lia', 'E deixou a cidade mais bonita do que era. Não conte para o rei.'),
      L('eu', 'Para onde vamos agora?'),
      L('alarico', 'Para casa. Pedravale tem um telhado esperando por você.')
    ],
    reward: { restauracao: 1000, alteracao: 600, conjuracao: 400 }
  },
  /* ================ a campanha do vilão: Tenébrio, cem anos antes ================ */
  // Missões longas, de arrasar: os lugares caem quase inteiros (`ratio` = o que pode sobrar), e o reino
  // manda gente em ondas. `sample` nos alvos grandes deixa a conta leve no voxel fino.
  /* ---------------- capítulo I ---------------- */
  {
    id: 'V1-1',
    rank: 60,
    chapter: 7,
    n: 'O primeiro incêndio',
    start: { place: 'towers', i: 0, back: 14 },
    brief: [
      L('tenebrio', 'A Academia Real me expulsou por ler os livros que ela tranca. Disseram que nenhum bruxo das trevas pisaria de novo em Valmira.'),
      L('vesperJovem', 'E o senhor vai provar que eles estavam certos, mestre?'),
      L('tenebrio', 'Vou provar que eles chegaram tarde. Comece por aquela vila: Ignis Inferus na palha, Lacero em quem vier com forcado.')
    ],
    steps: [
      { type: 'reach', place: 'villages', i: 0, radius: 34, text: 'Vá até Pedravale' },
      { type: 'destroy', place: 'villages', i: 0, what: 'flammable', sample: 0.5, ratio: 0.2, text: 'Ponha fogo em Pedravale inteira', spawn: [{ place: 'villages', i: 0, kinds: { guerreiro: 4, arqueiro: 3 }, spread: 26 }], radio: [L('vesperJovem', 'A guarda da vila! Eles têm arcos nos telhados.')] },
      { type: 'kill', text: 'Derrote a guarda da vila', spawn: [{ place: 'villages', i: 0, kinds: { guerreiro: 4, arqueiro: 2, cavaleiro: 1 }, spread: 30 }] },
      { type: 'destroy', place: 'villages', i: 0, what: 'all', sample: 0.5, ratio: 0.3, text: 'Não deixe uma parede de pé', radio: [L('vesperJovem', 'O fogo não leva a pedra, mestre.'), L('tenebrio', 'Então a pedra vai junto. Cinis Fias, Caelum Ruat: o que for preciso.')] },
      {
        type: 'survive',
        seconds: 75,
        text: 'Aguente os reforços do vale',
        waves: [
          { t: 2, spawn: [{ place: 'villages', i: 0, dist: 50, kinds: { guerreiro: 4, arqueiro: 3 } }] },
          { t: 30, spawn: [{ place: 'villages', i: 0, dist: 50, kinds: { cavaleiro: 2, guerreiro: 3, besteiro: 2 } }] },
          { t: 55, spawn: [{ place: 'villages', i: 0, dist: 50, kinds: { guerreiro: 5, arqueiro: 3 } }] }
        ],
        radio: [L('vesperJovem', 'Vem gente de todo o vale. Mais do que eu consigo contar.'), L('tenebrio', 'Melhor. Assim ninguém fica de fora.')]
      },
      { type: 'destroy', place: 'towers', i: 0, what: 'all', sample: 0.5, ratio: 0.35, text: 'Derrube a torre de vigia do vale', spawn: [{ place: 'towers', i: 0, kinds: { arqueiro: 3, besteiro: 2 }, spread: 12 }], radio: [L('vesperJovem', 'Foi da torre que mandaram buscar ajuda. Ainda tem gente lá em cima.')] }
    ],
    ending: [
      L('vesperJovem', 'Pedravale arde inteira. Ninguém na Academia sabe fazer isso.'),
      L('tenebrio', 'Ninguém na Academia teve coragem de ler o que eu li. Guarde essa fumaça na memória, Vésper: é a primeira de muitas.')
    ],
    reward: { destruicao: 320, conjuracao: 160 }
  },
  {
    id: 'V1-2',
    rank: 62,
    chapter: 7,
    n: 'Os mortos do vale',
    start: { place: 'ruins', i: 0, back: 16 },
    brief: [
      L('tenebrio', 'Debaixo destas ruínas há um cemitério mais velho que o reino. Os mortos dele estão cansados de esperar.'),
      L('vesperJovem', 'A Capitã Brites vem de Pedravale com a guarda inteira. Eles querem a sua cabeça.'),
      L('tenebrio', 'Surgite Cineres. Deixe que os mortos os recebam: eu só termino o serviço.')
    ],
    steps: [
      { type: 'reach', place: 'ruins', i: 0, radius: 20, text: 'Chegue às ruínas' },
      {
        type: 'survive',
        seconds: 120,
        text: 'Segure as ruínas com os seus mortos',
        waves: [
          { t: 2, spawn: [{ place: 'ruins', i: 0, dist: 50, kinds: { guerreiro: 4, arqueiro: 3 } }] },
          { t: 35, spawn: [{ place: 'ruins', i: 0, dist: 50, kinds: { guerreiro: 3, cavaleiro: 2, arqueiro: 2 } }] },
          { t: 65, spawn: [{ place: 'ruins', i: 0, dist: 50, kinds: { guerreiro: 4, besteiro: 3 } }] },
          { t: 95, spawn: [{ place: 'ruins', i: 0, dist: 50, kinds: { cavaleiro: 3, guerreiro: 3, arqueiro: 2 } }] }
        ],
        radio: [L('vesperJovem', 'Lá vêm eles! Erga os mortos, mestre: Surgite Cineres!')]
      },
      { type: 'reach', place: 'camps', i: 0, radius: 30, text: 'Leve os mortos até o acampamento da guarda', radio: [L('vesperJovem', 'A Capitã Brites se entrincheirou no acampamento, do outro lado do vale.')] },
      { type: 'destroy', place: 'camps', i: 0, what: 'all', sample: 0.5, ratio: 0.15, text: 'Arrase o acampamento da guarda', spawn: [{ place: 'camps', i: 0, kinds: { guerreiro: 4, besteiro: 3, cavaleiro: 1 }, spread: 20 }] },
      { type: 'boss', boss: 'brites', place: 'camps', i: 0, dist: 18, escort: { guerreiro: 3, arqueiro: 2 }, text: 'Derrote a Capitã Brites', radio: [L('brites', 'Em nome do rei, bruxo: largue a varinha!')] },
      { type: 'kill', text: 'Derrote os reforços de Pedravale', spawn: [{ place: 'camps', i: 0, dist: 40, kinds: { cavaleiro: 2, guerreiro: 4 } }] }
    ],
    ending: [
      L('brites', 'O rei… vai mandar a Academia atrás de você.'),
      L('tenebrio', 'Que mande. Eu fui o melhor aluno que ela já teve.'),
      L('vesperJovem', 'Os mortos não voltaram para a terra, mestre. Estão esperando ordens.')
    ],
    reward: { conjuracao: 420, destruicao: 200, restauracao: 160 }
  },
  /* ---------------- capítulo II ---------------- */
  {
    id: 'V2-1',
    rank: 64,
    chapter: 8,
    n: 'Trigal em chamas',
    start: { place: 'villages', i: 0, back: 40 },
    brief: [
      L('vesperJovem', 'O Barão Godino é dono de metade do sul. Trigal guarda o trigo dele, e os homens dele guardam Trigal.'),
      L('tenebrio', 'Medo sai mais barato que ouro. Queime a colheita: amanhã, metade dos homens do barão vai trabalhar para mim.')
    ],
    steps: [
      { type: 'destroy', place: 'villages', i: 0, what: 'flammable', sample: 0.5, ratio: 0.2, text: 'Queime Trigal e a colheita', spawn: [{ place: 'villages', i: 0, kinds: { guerreiro: 4, besteiro: 3 }, spread: 40 }], radio: [L('vesperJovem', 'Besteiros atrás das paredes! Cinis Fias desfaz a parede e quem estiver encostado nela.')] },
      { type: 'kill', text: 'Derrote os homens do barão', spawn: [{ place: 'villages', i: 0, kinds: { guerreiro: 4, cavaleiro: 2, arqueiro: 3 }, spread: 50 }] },
      { type: 'destroy', place: 'villages', i: 0, what: 'all', sample: 0.5, ratio: 0.3, text: 'Derrube o que sobrou de Trigal' },
      { type: 'reach', place: 'villages', i: 1, radius: 34, text: 'Siga para Moinhos', radio: [L('vesperJovem', 'Moinhos mói o trigo do barão inteiro. Sem moinho, o forte passa fome.')] },
      { type: 'destroy', place: 'villages', i: 1, what: 'all', sample: 0.5, ratio: 0.25, text: 'Arrase Moinhos, moinho por moinho', spawn: [{ place: 'villages', i: 1, kinds: { guerreiro: 4, arqueiro: 3, cavaleiro: 1 }, spread: 36 }] },
      { type: 'kill', text: 'Derrote a cavalaria do barão', spawn: [{ place: 'villages', i: 1, dist: 45, kinds: { cavaleiro: 4, guerreiro: 3 } }], radio: [L('tenebrio', 'Cavalos. Ele mandou cavalos contra mim.')] }
    ],
    ending: [
      L('vesperJovem', 'Os camponeses fugiram para o forte. Contaram ao barão que um bruxo de manto negro queimou o sul.'),
      L('tenebrio', 'Ótimo. Deixe que ele passe a noite contando os homens que ainda tem.')
    ],
    reward: { destruicao: 440, alteracao: 240 }
  },
  {
    id: 'V2-2',
    rank: 66,
    chapter: 8,
    n: 'O forte do barão',
    start: { place: 'castles', i: 0, back: 95 },
    army: { kinds: { cinzento: 12 }, engines: { catapulta: 1, ariete: 1 }, goal: { place: 'castles', i: 0 }, breachStep: 1 },
    brief: [
      L('tenebrio', 'Estes são os primeiros Cinzentos: os mortos das ruínas, vestidos de cinza e de ferro. Não cansam, não fogem e não pedem soldo.'),
      L('vesperJovem', 'Eles seguem o senhor. Mire num lugar e mande avançar (Z); segurar a posição é X; seguir, C. G deixa o capitão decidir.'),
      L('tenebrio', 'O portão é de madeira. Madeira, nós sabemos queimar.')
    ],
    steps: [
      { type: 'reach', place: 'castles', i: 0, radius: 62, text: 'Leve os Cinzentos até o forte', spawn: [{ place: 'castles', i: 0, walls: true, kinds: { besteiro: 5, arqueiro: 3 } }, { place: 'castles', i: 0, ring: [9, 13], kinds: { guerreiro: 5, cavaleiro: 2 } }], radio: [L('vesperJovem', 'Besteiros nas ameias! Os Cinzentos aguentam flecha; o senhor, nem tanto.')] },
      { type: 'destroy', place: 'castles', i: 0, what: 'gate', ratio: 0.6, text: 'Arrombe o portão do forte' },
      { type: 'kill', text: 'Tome o pátio', spawn: [{ place: 'castles', i: 0, ring: [8, 13], kinds: { guerreiro: 4, cavaleiro: 3 } }] },
      { type: 'boss', boss: 'godino', place: 'castles', i: 0, ring: [6, 9], escort: { cavaleiro: 2, guerreiro: 2 }, text: 'Derrote o Barão Godino', radio: [L('godino', 'Leve o ouro! Leve o trigo! Leve o que quiser, mas me deixe o forte!')] },
      { type: 'destroy', place: 'castles', i: 0, what: 'all', kinds: ['keep'], sample: 0.5, ratio: 0.25, text: 'Ponha abaixo a torre de menagem', radio: [L('tenebrio', 'Ele pediu para ficar com o forte. Vai ficar com o que sobrar.')] },
      { type: 'destroy', place: 'castles', i: 0, what: 'castle', sample: 0.5, ratio: 0.45, text: 'Derrube as muralhas e as torres do forte', spawn: [{ place: 'castles', i: 0, dist: 60, kinds: { cavaleiro: 3, besteiro: 3 } }], radio: [L('vesperJovem', 'Os homens de Moinhos voltaram para salvar o barão. Chegaram tarde.')] }
    ],
    ending: [
      L('godino', 'O que… o que você quer, então?'),
      L('tenebrio', 'Quero que todo o sul saiba que o barão implorou. Vésper, as moedas.'),
      L('vesperJovem', 'Cunhadas com cinza, como o senhor mandou. Quem aceitar uma, trabalha para nós.'),
      L('tenebrio', 'Moedas cinzentas. Daqui a cem anos ainda vão passar de mão em mão.')
    ],
    reward: { destruicao: 560, conjuracao: 300, ilusao: 200 }
  },
  /* ---------------- capítulo III ---------------- */
  {
    id: 'V3-1',
    rank: 68,
    chapter: 9,
    n: 'As forjas de Rocaferro',
    start: { place: 'towns', i: 0, back: 75 },
    brief: [
      L('vesperJovem', 'Rocaferro forja as espadas do rei. Se as forjas caírem, o exército fica de mãos vazias.'),
      L('tenebrio', 'Muralha de cantaria. Cinis Fias a desfaz pedra por pedra; Omnia in Cinerem, de uma vez, no dia em que eu dominar a Ruína.')
    ],
    steps: [
      { type: 'destroy', place: 'towns', i: 0, what: 'walls', sample: 0.5, ratio: 0.65, text: 'Abra a muralha de Rocaferro', spawn: [{ place: 'towns', i: 0, dist: 56, kinds: { besteiro: 4, guerreiro: 3 } }, { place: 'towns', i: 0, walls: true, kinds: { besteiro: 4 } }] },
      { type: 'destroy', place: 'towns', i: 0, what: 'all', kinds: ['forge'], sample: 1, ratio: 0.2, text: 'Derrube as forjas', spawn: [{ place: 'towns', i: 0, kinds: { cavaleiro: 3, guerreiro: 4, besteiro: 3 }, spread: 30 }], radio: [L('vesperJovem', 'As forjas são as casas de pedra com chaminé larga. O resto pode esperar… ou não.')] },
      { type: 'kill', text: 'Derrote a guarnição' },
      { type: 'destroy', place: 'towns', i: 0, what: 'all', sample: 1, ratio: 0.45, text: 'Reduza Rocaferro a entulho', radio: [L('tenebrio', 'Uma cidade que forja espadas para o rei não merece ficar de pé.')] },
      {
        type: 'survive',
        seconds: 70,
        text: 'Aguente o contra-ataque da Ordem',
        waves: [
          { t: 2, spawn: [{ place: 'towns', i: 0, dist: 50, kinds: { cavaleiro: 3, guerreiro: 3 } }] },
          { t: 30, spawn: [{ place: 'towns', i: 0, dist: 50, kinds: { cavaleiro: 2, besteiro: 3, guerreiro: 3 } }] },
          { t: 55, spawn: [{ place: 'towns', i: 0, dist: 50, kinds: { cavaleiro: 4, guerreiro: 2 } }] }
        ],
        radio: [L('vesperJovem', 'Cavaleiros da Ordem do Martelo! Vieram da fortaleza.')]
      },
      { type: 'destroy', place: 'villages', i: 0, what: 'flammable', sample: 0.5, ratio: 0.2, text: 'Queime a vila dos mineiros', spawn: [{ place: 'villages', i: 0, kinds: { guerreiro: 3, arqueiro: 3 }, spread: 26 }] }
    ],
    ending: [
      L('vesperJovem', 'As forjas caíram. O rei vai ter que lutar com as espadas que já tem.'),
      L('tenebrio', 'E com o campeão dele. Dom Rodrigo está na fortaleza, esperando por nós como quem espera a chuva.')
    ],
    reward: { destruicao: 600, alteracao: 400 }
  },
  {
    id: 'V3-2',
    rank: 70,
    chapter: 9,
    n: 'O Campeão do Rei',
    start: { place: 'castles', i: 0, back: 60 },
    brief: [
      L('rodrigo', '(do alto da fortaleza) Bruxo! Venha sem os seus mortos. Duelo de homem para homem.'),
      L('tenebrio', 'De homem para homem. Ele ainda acha que está falando com um homem.'),
      L('vesperJovem', 'Escudo de aço segura feitiço de frente. Doleas derruba a guarda dele; depois, é só não errar.')
    ],
    steps: [
      { type: 'destroy', place: 'castles', i: 0, what: 'gate', ratio: 0.5, text: 'Arrombe o portão da fortaleza', spawn: [{ place: 'castles', i: 0, walls: true, kinds: { besteiro: 5 } }], radio: [L('tenebrio', 'Ele pediu um duelo. Vou entrar pela porta da frente.')] },
      { type: 'kill', text: 'Atravesse o pátio da fortaleza', spawn: [{ place: 'castles', i: 0, kinds: { cavaleiro: 4, besteiro: 3, guerreiro: 3 }, spread: 22 }] },
      { type: 'boss', boss: 'rodrigo', place: 'castles', i: 0, ring: [7, 11], escort: { cavaleiro: 3 }, text: 'Derrote Dom Rodrigo, o Campeão do Rei', radio: [L('rodrigo', 'Pelo rei e por Valmira!')] },
      { type: 'destroy', place: 'castles', i: 0, what: 'castle', sample: 0.5, ratio: 0.45, text: 'Derrube a Fortaleza do Martelo', spawn: [{ place: 'castles', i: 0, dist: 55, kinds: { cavaleiro: 3, guerreiro: 3 } }], radio: [L('vesperJovem', 'Sem o campeão, a fortaleza é só pedra empilhada.')] }
    ],
    ending: [L('rodrigo', 'A Academia… vai acabar com você.'), L('tenebrio', 'A Academia é a próxima da lista.')],
    reward: { destruicao: 500, ilusao: 400, restauracao: 300 }
  },
  /* ---------------- capítulo IV ---------------- */
  {
    id: 'V4-1',
    rank: 73,
    chapter: 10,
    n: 'As torres da Academia',
    start: { place: 'ruins', i: 0, back: 10 },
    brief: [
      L('vesperJovem', 'A Academia Real fica nos picos: duas torres de vigia e a torre do Arquimago. De lá eles veem o reino inteiro.'),
      L('tenebrio', 'De lá eles me viram crescer e não fizeram nada. Derrube os olhos deles primeiro.'),
      L('vesperJovem', 'Os magos da Academia lutam como em duelo: desarmam e atordoam. Não deixe que acertem a sua varinha.')
    ],
    steps: [
      { type: 'destroy', place: 'towers', i: 0, what: 'all', sample: 0.5, ratio: 0.25, text: 'Derrube a Torre Leste', spawn: [{ place: 'towers', i: 0, kinds: { academico: 4, besteiro: 2 }, spread: 14 }] },
      { type: 'kill', text: 'Derrote os alunos que vieram socorrer', spawn: [{ place: 'towers', i: 0, dist: 40, kinds: { academico: 4, guerreiro: 3 } }] },
      { type: 'destroy', place: 'towers', i: 1, what: 'all', sample: 0.5, ratio: 0.25, text: 'Derrube a Torre Oeste', spawn: [{ place: 'towers', i: 1, kinds: { academico: 4, guerreiro: 2 }, spread: 14 }], radio: [L('vesperJovem', 'Exarmo! Eles gritam isso antes de arrancar a varinha da mão. Quando ouvir, saia da frente.'), L('tenebrio', 'Spiritum Aufero: mago que não respira não conjura.')] },
      {
        type: 'survive',
        seconds: 75,
        text: 'Os mestres da Academia descem dos picos',
        waves: [
          { t: 2, spawn: [{ place: 'towers', i: 1, dist: 45, kinds: { academico: 4, cavaleiro: 2 } }] },
          { t: 35, spawn: [{ place: 'towers', i: 1, dist: 45, kinds: { academico: 5 } }] },
          { t: 60, spawn: [{ place: 'towers', i: 1, dist: 45, kinds: { academico: 3, cavaleiro: 3 } }] }
        ],
        radio: [L('vesperJovem', 'São os mestres, não os alunos. Eles sabem duelar.'), L('tenebrio', 'Eles sabem o que a Academia deixou que soubessem.')]
      }
    ],
    ending: [L('vesperJovem', 'Sem as torres, a Academia está cega.'), L('tenebrio', 'Cega e com medo. Amanhã, o Arquimago Ambrósio vai descobrir o que eu aprendi longe dele.')],
    reward: { destruicao: 520, alteracao: 300, ilusao: 300 }
  },
  {
    id: 'V4-2',
    rank: 76,
    chapter: 10,
    n: 'O Arquimago',
    start: { place: 'towers', i: 2, back: 45 },
    brief: [
      L('ambrosio', 'Tenébrio. Fui eu que assinei a sua expulsão, e assinaria de novo.'),
      L('tenebrio', 'O senhor me ensinou que todo feitiço tem um contrafeitiço. Qual é o contrafeitiço do fim do mundo, mestre?'),
      L('ambrosio', 'Os alunos. Eles vão parar você quando eu não puder mais.')
    ],
    steps: [
      { type: 'reach', place: 'towers', i: 2, radius: 30, text: 'Suba até a torre da Academia', spawn: [{ place: 'towers', i: 2, kinds: { academico: 5, cavaleiro: 2 }, spread: 20 }] },
      { type: 'kill', text: 'Derrote os mestres na escadaria', spawn: [{ place: 'towers', i: 2, kinds: { academico: 5, cavaleiro: 2 }, spread: 16 }] },
      { type: 'boss', boss: 'ambrosio', place: 'towers', i: 2, dist: 14, escort: { academico: 3 }, text: 'Derrote o Arquimago Ambrósio', radio: [L('ambrosio', 'Alunos, para trás! Este é meu.')] },
      { type: 'destroy', place: 'towers', i: 2, what: 'all', sample: 0.5, ratio: 0.2, text: 'Ponha abaixo a torre do Arquimago', radio: [L('tenebrio', 'Mil anos de livros trancados. Que caiam junto com ela.')] }
    ],
    ending: [
      L('alaricoJovem', 'Mestre Ambrósio! … Você vai pagar por isso, Tenébrio.'),
      L('vesperJovem', 'É o Alarico, o queridinho da Academia. Quer que eu acabe com ele?'),
      L('tenebrio', 'Deixe-o fugir. Quero alguém vivo para contar como foi.')
    ],
    reward: { conjuracao: 600, destruicao: 500, ilusao: 400 }
  },
  /* ---------------- capítulo V ---------------- */
  {
    id: 'V5-1',
    rank: 80,
    chapter: 11,
    n: 'A última página',
    start: { place: 'towers', i: 0, back: 30 },
    brief: [
      L('tenebrio', 'Falta a última página do grimório. Para escrevê-la, preciso de dois minutos de silêncio nesta torre.'),
      L('vesperJovem', 'O exército do rei acampou na outra margem. E os alunos da Academia vieram junto.'),
      L('tenebrio', 'Então não vai ser silêncio. Segure-os com os mortos; eu escrevo entre um feitiço e outro.')
    ],
    steps: [
      { type: 'reach', place: 'towers', i: 0, radius: 24, text: 'Chegue à torre do lago' },
      {
        type: 'survive',
        seconds: 180,
        text: 'Proteja a torre enquanto o grimório é escrito',
        waves: [
          { t: 2, spawn: [{ place: 'towers', i: 0, dist: 50, kinds: { guerreiro: 4, arqueiro: 3 } }] },
          { t: 30, spawn: [{ place: 'towers', i: 0, dist: 50, kinds: { cavaleiro: 3, academico: 2 } }] },
          { t: 60, spawn: [{ place: 'towers', i: 0, dist: 50, kinds: { guerreiro: 3, besteiro: 3, academico: 2 } }] },
          { t: 90, spawn: [{ place: 'towers', i: 0, dist: 50, kinds: { cavaleiro: 2, academico: 3, guerreiro: 3 } }] },
          { t: 125, spawn: [{ place: 'towers', i: 0, dist: 50, kinds: { cavaleiro: 4, besteiro: 3 } }] },
          { t: 155, spawn: [{ place: 'towers', i: 0, dist: 50, kinds: { academico: 4, guerreiro: 4 } }] }
        ],
        radio: [L('grimorio', 'ESCREVA. EU ESPERO.')]
      },
      { type: 'kill', text: 'Acabe com os que sobraram' },
      { type: 'reach', place: 'camps', i: 0, radius: 30, text: 'Atravesse até o acampamento do rei', radio: [L('tenebrio', 'O rei mandou um exército para me impedir de escrever. Vamos devolver o exército.')] },
      { type: 'destroy', place: 'camps', i: 0, what: 'all', sample: 0.5, ratio: 0.1, text: 'Não deixe nada do acampamento do rei', spawn: [{ place: 'camps', i: 0, kinds: { cavaleiro: 3, guerreiro: 4, besteiro: 3, academico: 1 }, spread: 24 }] },
      { type: 'kill', text: 'Derrote os que fugiram para a margem', spawn: [{ place: 'camps', i: 0, dist: 40, kinds: { guerreiro: 4, arqueiro: 3 } }] }
    ],
    ending: [
      L('grimorio', 'A ÚLTIMA PÁGINA ESTÁ PRONTA. FALTA QUEM A LEIA.'),
      L('vesperJovem', 'O livro… falou, mestre?'),
      L('tenebrio', 'Ele fala com quem o escreveu. Um dia vai falar com você também.'),
      L('tenebrio', 'E eu sei tudo o que está escrito nele. Nenhum mestre da Academia sabe o que eu sei agora.')
    ],
    reward: { restauracao: 500, conjuracao: 500, alteracao: 300 }
  },
  {
    id: 'V5-2',
    rank: 85,
    chapter: 11,
    n: 'Remanso',
    start: { place: 'villages', i: 0, back: 30 },
    brief: [
      L('vesperJovem', 'Remanso, a vila dos pescadores, deu os barcos ao exército do rei.'),
      L('tenebrio', 'Então que fique sem barco, sem rede e sem vila. Mare Surgat, Terra Devoret: hoje o lago e a terra trabalham para nós.')
    ],
    steps: [
      { type: 'destroy', place: 'villages', i: 0, what: 'all', sample: 0.5, ratio: 0.15, text: 'Arrase Remanso', spawn: [{ place: 'villages', i: 0, kinds: { guerreiro: 4, arqueiro: 3, academico: 2 }, spread: 36 }] },
      { type: 'kill', text: 'Derrote o que sobrou da guarda', spawn: [{ place: 'villages', i: 0, dist: 40, kinds: { cavaleiro: 3, besteiro: 3 } }] },
      { type: 'destroy', place: 'bridges', i: 0, what: 'bridge', ratio: 0.2, text: 'Derrube a ponte do lago', radio: [L('vesperJovem', 'A ponte é o único caminho do exército até a torre.')] },
      { type: 'destroy', place: 'towers', i: 0, what: 'all', sample: 0.5, ratio: 0.5, text: 'Afunde a torre do lago', radio: [L('tenebrio', 'Terra Devoret. Que o lago fique com ela.')] },
      {
        type: 'survive',
        seconds: 60,
        text: 'Aguente os barcos do rei',
        waves: [
          { t: 2, spawn: [{ place: 'towers', i: 0, dist: 45, kinds: { guerreiro: 4, besteiro: 3 } }] },
          { t: 30, spawn: [{ place: 'towers', i: 0, dist: 45, kinds: { cavaleiro: 3, academico: 2, arqueiro: 2 } }] }
        ]
      }
    ],
    ending: [
      L('vesperJovem', 'O lago engoliu a margem. A torre afundou junto: só a ponta fica fora da água.'),
      L('tenebrio', 'Que fique lá, como uma lápide. A Torre Afogada. Agora, Valmira.')
    ],
    reward: { alteracao: 600, destruicao: 500 }
  },
  /* ---------------- capítulo VI ---------------- */
  {
    id: 'V6-1',
    rank: 88,
    chapter: 12,
    n: 'O Vau',
    start: { place: 'villages', i: 0, back: 30 },
    brief: [L('vesperJovem', 'O Vau fica a uma hora da capital. De lá, eles vão ver a fumaça.'), L('tenebrio', 'É para ver. Quero que Valmira passe a noite olhando para o rio.')],
    steps: [
      { type: 'destroy', place: 'villages', i: 0, what: 'flammable', sample: 0.5, ratio: 0.2, text: 'Queime o Vau', spawn: [{ place: 'villages', i: 0, kinds: { guerreiro: 4, arqueiro: 3 }, spread: 30 }] },
      { type: 'destroy', place: 'villages', i: 0, what: 'all', sample: 0.5, ratio: 0.25, text: 'Não deixe pedra sobre pedra no Vau' },
      { type: 'destroy', place: 'bridges', i: 0, what: 'bridge', ratio: 0.2, text: 'Derrube a ponte para a capital', radio: [L('tenebrio', 'Sem ponte, ninguém sai de Valmira para salvar ninguém.')] },
      { type: 'kill', text: 'Derrote a vanguarda do rei', spawn: [{ place: 'villages', i: 0, dist: 45, kinds: { cavaleiro: 4, besteiro: 3, academico: 2 } }], radio: [L('ines', 'Aqui fala Inês, Arquimaga da Corte. Tenébrio, a capital tem muralhas, magos e um rei. Volte para o buraco de onde saiu.')] }
    ],
    ending: [L('tenebrio', 'Muralhas, magos e um rei. Três coisas que queimam.')],
    reward: { destruicao: 600, ilusao: 300 }
  },
  {
    id: 'V6-2',
    rank: 92,
    chapter: 12,
    n: 'O Paço Real',
    start: { place: 'castles', i: 0, back: 95 },
    army: { kinds: { cinzento: 14 }, engines: { catapulta: 2, ariete: 1 }, goal: { place: 'castles', i: 0 }, breachStep: 1 },
    brief: [
      L('vesperJovem', 'O Paço Real fica fora das muralhas, no morro. O rei está lá dentro, com a Arquimaga Inês.'),
      L('tenebrio', 'Os Cinzentos levam o aríete até o portão. Eu cuido de quem estiver nas ameias.')
    ],
    steps: [
      { type: 'reach', place: 'castles', i: 0, radius: 62, text: 'Leve o exército até o Paço', spawn: [{ place: 'castles', i: 0, walls: true, kinds: { besteiro: 5, academico: 2 } }, { place: 'castles', i: 0, ring: [9, 13], kinds: { cavaleiro: 3, guerreiro: 3 } }] },
      { type: 'destroy', place: 'castles', i: 0, what: 'gate', ratio: 0.6, text: 'Arrombe o portão do Paço' },
      { type: 'kill', text: 'Tome o pátio', spawn: [{ place: 'castles', i: 0, ring: [8, 13], kinds: { cavaleiro: 4, academico: 2 } }] },
      { type: 'boss', boss: 'ines', place: 'castles', i: 0, ring: [6, 9], escort: { academico: 3 }, text: 'Derrote Dona Inês, a Arquimaga da Corte', radio: [L('ines', 'O rei já saiu pelos túneis. Aqui você só vai encontrar a mim.')] },
      { type: 'destroy', place: 'castles', i: 0, what: 'all', kinds: ['keep'], sample: 0.5, ratio: 0.25, text: 'Ponha abaixo o Paço', radio: [L('tenebrio', 'Mil anos de reis dormiram aqui. Hoje, ninguém mais dorme.')] },
      { type: 'destroy', place: 'castles', i: 0, what: 'castle', sample: 0.5, ratio: 0.45, text: 'Derrube as muralhas do Paço', spawn: [{ place: 'castles', i: 0, dist: 60, kinds: { cavaleiro: 4, academico: 2 } }] }
    ],
    ending: [L('ines', 'O rei… está a salvo. Valmira não vai se ajoelhar.'), L('tenebrio', 'Eu não quero Valmira de joelhos. Quero Valmira no chão.')],
    reward: { destruicao: 600, conjuracao: 500, ilusao: 300 }
  },
  {
    id: 'V6-3',
    rank: 96,
    chapter: 12,
    n: 'A Ruína',
    start: { place: 'towns', i: 0, back: 75 },
    brief: [
      L('tenebrio', 'Cem mil pessoas, uma catedral, mil anos de reis. E um bruxo que eles expulsaram.'),
      L('vesperJovem', 'O Alarico está lá dentro. Juntou os alunos que sobraram na praça da catedral.'),
      L('tenebrio', 'Ótimo. Que ele veja.')
    ],
    steps: [
      { type: 'reach', place: 'towns', i: 0, radius: 60, text: 'Entre em Valmira', spawn: [{ place: 'towns', i: 0, walls: true, kinds: { besteiro: 5, arqueiro: 3 } }] },
      { type: 'destroy', place: 'towns', i: 0, what: 'walls', sample: 0.5, ratio: 0.6, text: 'Abra as muralhas da capital', spawn: [{ place: 'towns', i: 0, dist: 50, kinds: { cavaleiro: 3, guerreiro: 3 } }] },
      { type: 'destroy', place: 'towns', i: 0, what: 'all', kinds: ['church'], sample: 0.5, ratio: 0.2, text: 'Derrube a catedral', spawn: [{ place: 'towns', i: 0, kinds: { academico: 3, guerreiro: 3 }, spread: 30 }], radio: [L('vesperJovem', 'A catedral se vê de qualquer canto da cidade.'), L('tenebrio', 'Então que a cidade inteira a veja cair.')] },
      { type: 'destroy', place: 'towns', i: 0, what: 'all', sample: 1, ratio: 0.5, text: 'Reduza Valmira a cinzas', spawn: [{ place: 'towns', i: 0, kinds: { cavaleiro: 3, guerreiro: 4, academico: 2 }, spread: 40 }], radio: [L('grimorio', 'MAIS.')] },
      {
        type: 'survive',
        seconds: 90,
        text: 'A cidade inteira vem contra você',
        waves: [
          { t: 2, spawn: [{ place: 'towns', i: 0, dist: 45, kinds: { cavaleiro: 3, guerreiro: 4, besteiro: 2 } }] },
          { t: 30, spawn: [{ place: 'towns', i: 0, dist: 45, kinds: { academico: 4, cavaleiro: 2 } }] },
          { t: 60, spawn: [{ place: 'towns', i: 0, dist: 45, kinds: { guerreiro: 5, cavaleiro: 3, besteiro: 2 } }] }
        ]
      },
      { type: 'boss', boss: 'alaricoJovem', place: 'towns', i: 0, dist: 16, escort: { academico: 3 }, text: 'Derrote Alarico', radio: [L('alaricoJovem', 'Tenébrio! Aqui não. Não na minha cidade.')] },
      { type: 'destroy', place: 'towns', i: 0, what: 'all', sample: 1, ratio: 0.4, text: 'Que não sobre nada de Valmira', radio: [L('grimorio', 'MAIS.')] }
    ],
    ending: [
      L('alaricoJovem', 'Pode acabar comigo. Alguém vai fechar esse livro.'),
      L('tenebrio', 'Ninguém fecha o Grimório de Cinzas, garoto. Eu estou escrito nele.'),
      L('grimorio', 'A ÚLTIMA PÁGINA FOI LIDA.'),
      L('vesperJovem', 'Mestre? A sua mão… o senhor está virando cinza!'),
      L('tenebrio', 'Não estou morrendo, Vésper. Estou entrando no livro. Guarde-o: daqui a cem anos, alguém vai abri-lo de novo.'),
      L('alaricoJovem', '(sozinho, na praça) Assim começou a Ruína. E eu jurei que um dia ia acabar com ela.')
    ],
    reward: { destruicao: 1000, alteracao: 700, conjuracao: 700, restauracao: 700, ilusao: 700 }
  }
];
for (const m of MISSIONS) {
  m.n = localize([{ n: m.n }])[0].n;
  for (const l of [...m.brief, ...m.ending, ...m.steps.flatMap(s => [...(s.radio || []), ...(s.milestones || []).flatMap(x => x.radio || [])])]) localize([l], ['text']);
  for (const s of m.steps) localize([s], ['text']);
}
export const missionById = id => MISSIONS.find(m => m.id === id);
/** A campanha de uma missão ('heroi' ou 'vilao'). */
export const campaignOf = m => CHAPTERS[m.chapter].campaign || 'heroi';
export const campaignMissions = c => MISSIONS.filter(m => campaignOf(m) === c);
/** A próxima missão da mesma campanha. */
export const nextMission = id => {
  const m = missionById(id);
  const list = campaignMissions(campaignOf(m));
  return list[list.indexOf(m) + 1] || null;
};
/** O nível mínimo de Tenébrio em cada escola: o da primeira missão dele ainda não cumprida (todas: 100). */
export const villainRank = done => campaignMissions('vilao').find(m => !done.includes(m.id))?.rank ?? 100;
/** Aberta: a primeira de cada campanha, ou a anterior da mesma campanha já cumprida (`done`). */
export const missionOpen = (id, done) => {
  const m = missionById(id);
  if (!m) return false;
  const list = campaignMissions(campaignOf(m));
  const i = list.indexOf(m);
  return i === 0 || done.includes(list[i - 1].id);
};
