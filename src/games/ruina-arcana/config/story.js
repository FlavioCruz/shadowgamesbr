/**
 * A história: quatro capítulos de três missões no reino de Valmira, onde a magia foi proibida depois da
 * Ruína — a catástrofe que um grimório antigo causou há cem anos. O texto completo, os personagens e
 * as ideias para continuar estão em HISTORIA.md.
 *
 * Cada missão acontece no mapa do capítulo e é uma sequência de passos:
 *   reach      chegar a um lugar               kill     derrotar quem aparecer (spawn)
 *   destroy    derrubar/queimar uma construção  extinguish  apagar os incêndios de um lugar
 *   survive    aguentar as ondas por um tempo   boss     derrotar o chefe (barra no topo)
 * Lugares: { place: 'villages' | 'towns' | 'castles' | 'camps' | 'ruins' | 'towers' | 'bridges', i }.
 */
import { localize } from '../i18n.js';

export const SPEAKERS = {
  alarico: { n: 'Mestre Alarico', color: '#c9a7ff' },
  lia: { n: 'Lia, a ferreira', color: '#ffb46a' },
  dente: { n: 'Dente-de-Lobo', color: '#ff6a5a' },
  ulrico: { n: 'Barão Ulrico', color: '#ff8a8a' },
  bertrand: { n: 'Grão-Mestre Bertrand', color: '#e8e8f0' },
  vesper: { n: 'Arquimaga Vésper', color: '#ff5a8a' },
  eu: { n: 'Você', color: '#9fd8ff' }
};
localize(Object.values(SPEAKERS), ['n']);

export const CHAPTERS = [
  { n: 'Capítulo 1 — Os ladrões de Pedravale', map: 'pedravale' },
  { n: 'Capítulo 2 — O ouro do Barão', map: 'baronia' },
  { n: 'Capítulo 3 — A Ordem do Martelo', map: 'rocaferro' },
  { n: 'Capítulo 4 — O Conclave Cinzento', map: 'conclave' }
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
      L('alarico', 'Leve a varinha. A Faísca acende palha e mato; a Lâmina corta madeira. O Jato apaga o que você acender sem querer.'),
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
      { type: 'destroy', place: 'camps', i: 0, what: 'flammable', ratio: 0.45, text: 'Queime o acampamento (tendas e paliçada)', radio: [L('alarico', 'Faísca nas tendas. Lâmina na paliçada: tronco cortado cai.')] },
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
    brief: [L('alarico', 'Trigal está pegando fogo. Os mercenários do barão queimam a colheita para os camponeses venderem a terra barato.'), L('alarico', 'O Jato apaga; a Torrente apaga uma rua inteira de uma vez, se você já souber.')],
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
    brief: [L('alarico', 'O barão mandou a tropa inteira para Moinhos. Segure a vila até a gente da cidade chegar.'), L('alarico', 'A Muralha de Pedra ergue abrigo onde você mira. O Golem, se você tiver estudado Conjuração, ajuda muito.')],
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
    n: 'O forte do Barão',
    start: { place: 'castles', i: 0, back: 70 },
    brief: [L('alarico', 'O forte de Ulrico tem muralha de cantaria. Fagulha não resolve: Bola de Fogo, Corte Cruzado, Meteoro, o que você tiver.'), L('eu', 'E se eu cortar a base da torre?'), L('alarico', 'Aí ela cai. É assim que funciona.')],
    steps: [
      { type: 'kill', text: 'Abra caminho até o forte', spawn: [{ place: 'castles', i: 0, kinds: { guerreiro: 3, besteiro: 3, cavaleiro: 1 }, spread: 26 }] },
      { type: 'boss', boss: 'barao', place: 'castles', i: 0, dist: 0, escort: { cavaleiro: 1, guerreiro: 2 }, text: 'Derrote o Barão Ulrico', radio: [L('ulrico', 'Você queimou o meu trigo, bruxo? Não… fui eu. Mas quem vai acreditar em você?')] }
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
    brief: [L('alarico', 'Uma coluna da Ordem marcha para Pedravale. Escudo de aço segura magia de frente.'), L('alarico', 'Raio passa pelo metal; Levitação tira o cavaleiro do chão; Atordoar abaixa o escudo. Pense antes de gastar mana.')],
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
      { type: 'boss', boss: 'graomestre', place: 'castles', i: 0, dist: 0, escort: { cavaleiro: 2 }, text: 'Derrote o Grão-Mestre Bertrand', radio: [L('bertrand', 'A Ruína começou com um bruxo como você. Não vai começar de novo.')] }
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
    id: '4-2',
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
    id: '4-3',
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
  }
];
for (const m of MISSIONS) {
  m.n = localize([{ n: m.n }])[0].n;
  for (const l of [...m.brief, ...m.ending, ...m.steps.flatMap(s => s.radio || [])]) localize([l], ['text']);
  for (const s of m.steps) localize([s], ['text']);
}
export const missionById = id => MISSIONS.find(m => m.id === id);
export const nextMission = id => MISSIONS[MISSIONS.findIndex(m => m.id === id) + 1] || null;
export const missionOpen = (id, done) => {
  const i = MISSIONS.findIndex(m => m.id === id);
  return i === 0 || done.includes(MISSIONS[i - 1].id);
};
