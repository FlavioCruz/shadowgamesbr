/**
 * As magias. Cinco escolas (como as de Skyrim), cada uma com cinco graus — Novato, Aprendiz, Adepto,
 * Especialista e Mestre — liberados pelo nível da escola (0 a 100). O nível sobe usando as magias
 * daquela escola; quanto mais alto, mais forte fica cada magia dela (até +60% no 100).
 *
 *   kind   bolt (projétil) · blade (lâmina que corta) · beam (raio instantâneo) · channel (segurando o
 *          botão) · wave (onda que corre pelo chão) · meteor (cai do céu no alvo) · self (em si) ·
 *          area (em volta) · summon (invoca) · wall (ergue pedra) · blink (teletransporte) · grab
 *          (levitação: segura e arremessa)
 *   mana   custo (por segundo, nas canalizadas) · cd = recarga (s)
 *   dmg    dano · power = força contra a dureza dos voxels · radius (m) · speed (m/s)
 */
import { localize } from '../i18n.js';

export const SCHOOLS = [
  { id: 'destruicao', n: 'Destruição', d: 'Fogo, raio e lâminas: o que derruba casas e muralhas.', color: 0xff7a3a },
  { id: 'alteracao', n: 'Alteração', d: 'Mexe na matéria: água, gelo, terra e a força que empurra e levanta.', color: 0x5ab8ff },
  { id: 'conjuracao', n: 'Conjuração', d: 'Chama aliados de outro plano e dobra o espaço.', color: 0xb98aff },
  { id: 'restauracao', n: 'Restauração', d: 'Cura, escudos e proteção.', color: 0xffe07a },
  { id: 'ilusao', n: 'Ilusão', d: 'Engana a mente: atordoa, desarma, assusta e some de vista.', color: 0xff7ad9 }
];
localize(SCHOOLS);
export const SCHOOL_IDS = SCHOOLS.map(s => s.id);
export const schoolById = id => SCHOOLS.find(s => s.id === id);

export const TIERS = [
  { n: 'Novato', level: 0 },
  { n: 'Aprendiz', level: 15 },
  { n: 'Adepto', level: 35 },
  { n: 'Especialista', level: 60 },
  { n: 'Mestre', level: 85 }
];
localize(TIERS, ['n']);

export const SPELLS = [
  /* ---------------- Destruição ---------------- */
  { id: 'faisca', school: 'destruicao', tier: 0, kind: 'bolt', n: 'Faísca', d: 'Uma fagulha rápida. Pouco dano, mas acende o que é de palha, madeira ou mato.', mana: 7, cd: 0.32, dmg: 11, speed: 70, radius: 0.6, power: 1.2, fire: 0.9, color: 0xff8a3a },
  { id: 'lamina', school: 'destruicao', tier: 0, kind: 'blade', n: 'Lâmina', d: 'Um corte de vento na horizontal: atravessa troncos, tábuas e palha. Árvore cortada cai.', mana: 10, cd: 0.55, dmg: 16, speed: 42, width: 1.6, power: 1.6, budget: 9, range: 40, color: 0xd8f4ff },
  { id: 'bola', school: 'destruicao', tier: 1, kind: 'bolt', n: 'Bola de Fogo', d: 'Explode no impacto: abre buracos em madeira e terra e põe fogo em volta.', mana: 24, cd: 1.1, dmg: 34, speed: 38, radius: 2.4, power: 4.2, fire: 0.85, blast: true, color: 0xff5a1a },
  { id: 'centelha', school: 'destruicao', tier: 1, kind: 'beam', n: 'Centelha', d: 'Um raio na hora, que pula para até dois inimigos perto. Atordoa um instante e queima o que é seco.', mana: 18, cd: 0.9, dmg: 24, range: 60, chain: 2, stun: 0.35, fire: 0.4, color: 0x9fd8ff },
  { id: 'cruzado', school: 'destruicao', tier: 2, kind: 'blade', n: 'Corte Cruzado', d: 'Duas lâminas em X, largas: cortam tijolo e reboco. Uma parede vira quatro pedaços.', mana: 30, cd: 1.3, dmg: 30, speed: 40, width: 3.6, power: 5.2, budget: 60, range: 55, cross: true, color: 0xbfe9ff },
  { id: 'inferno', school: 'destruicao', tier: 2, kind: 'channel', n: 'Bafo de Dragão', d: 'Segure: um jato de fogo que incendeia tudo à frente e derrete o gelo.', mana: 22, cd: 0.2, dmg: 30, range: 9, fire: 1, color: 0xff6a1a },
  { id: 'meteoro', school: 'destruicao', tier: 3, kind: 'meteor', n: 'Meteoro', d: 'Chama uma pedra em chamas do céu: cratera enorme, até pedra de muralha sai voando, e fogo em volta.', mana: 60, cd: 6, dmg: 90, radius: 5.2, power: 8, fire: 0.9, delay: 1.3, range: 90, color: 0xff4a10 },
  { id: 'guilhotina', school: 'destruicao', tier: 4, kind: 'blade', n: 'Guilhotina Celeste', d: 'Um plano de luz vertical de 12 metros que corta tudo, menos a rocha-mãe. Divide uma torre ao meio.', mana: 85, cd: 7, dmg: 70, speed: 30, width: 12, power: 9, budget: 900, range: 70, vertical: true, color: 0xfff2b0 },

  /* ---------------- Alteração ---------------- */
  { id: 'jato', school: 'alteracao', tier: 0, kind: 'channel', n: "Jato d'Água", d: 'Segure: apaga incêndios, empurra e deixa poças. Molhado não pega fogo.', mana: 12, cd: 0.1, dmg: 5, range: 14, push: 9, color: 0x5ab8ff },
  { id: 'empurrao', school: 'alteracao', tier: 0, kind: 'area', n: 'Empurrão', d: 'Uma onda de força à frente: arremessa inimigos e pedaços soltos e derruba o que é fraco.', mana: 14, cd: 1, dmg: 8, range: 8, push: 16, power: 1.2, cone: 0.7, color: 0xcfe6ff },
  { id: 'levitar', school: 'alteracao', tier: 1, kind: 'grab', n: 'Levitação', d: 'Segure em alguém ou em algo: levanta. Mire na terra e arranca um pedaço. Solte para arremessar.', mana: 14, cd: 0.6, range: 28, power: 3, throwSpeed: 26, color: 0xb7a8ff },
  { id: 'gelo', school: 'alteracao', tier: 1, kind: 'bolt', n: 'Estaca de Gelo', d: 'Congela a água onde cai (vira ponte de gelo), apaga o fogo e deixa o alvo lento.', mana: 16, cd: 0.7, dmg: 18, speed: 55, radius: 2.2, freeze: true, slow: 2.5, color: 0xaee8ff },
  { id: 'muralha', school: 'alteracao', tier: 2, kind: 'wall', n: 'Muralha de Pedra', d: 'Ergue um muro de pedra conjurada onde você mira: abrigo na hora (e ele também quebra).', mana: 28, cd: 3, range: 30, width: 7, height: 3.5, color: 0x8fa3d8 },
  { id: 'torrente', school: 'alteracao', tier: 2, kind: 'wave', n: 'Torrente', d: 'Uma onda que corre pelo chão: derruba, apaga incêndios e leva terra, folha, palha e areia.', mana: 38, cd: 2.5, dmg: 20, speed: 16, range: 30, width: 4, power: 2.2, push: 14, color: 0x3a9ad8 },
  { id: 'terremoto', school: 'alteracao', tier: 3, kind: 'area', n: 'Terremoto', d: 'O chão em volta do alvo treme e racha: quem está perto cai, e as construções perdem a base.', mana: 60, cd: 7, dmg: 30, range: 50, radius: 9, power: 4.5, quake: true, color: 0xb08a5a },
  { id: 'maremoto', school: 'alteracao', tier: 4, kind: 'wave', n: 'Maremoto', d: 'Uma parede de água de 12 metros: arrasta quase tudo que não é pedra no caminho.', mana: 90, cd: 9, dmg: 55, speed: 14, range: 55, width: 12, height: 6, power: 5.5, push: 26, color: 0x2a7ac0 },

  /* ---------------- Conjuração ---------------- */
  { id: 'lobo', school: 'conjuracao', tier: 0, kind: 'summon', n: 'Lobo Espiritual', d: 'Chama um lobo de luz que luta do seu lado por 30 segundos.', mana: 26, cd: 8, summon: 'lobo', life: 30, color: 0x9fd0ff },
  { id: 'passo', school: 'conjuracao', tier: 1, kind: 'blink', n: 'Passo Sombrio', d: 'Some e aparece até 16 metros à frente, onde você mira.', mana: 18, cd: 2.5, range: 16, color: 0x8a6aff },
  { id: 'golem', school: 'conjuracao', tier: 2, kind: 'summon', n: 'Golem de Pedra', d: 'Um golem que esmurra inimigos e paredes por 40 segundos.', mana: 50, cd: 16, summon: 'golem', life: 40, color: 0xa0a0b0 },
  { id: 'espadas', school: 'conjuracao', tier: 3, kind: 'summon', n: 'Espadas Espectrais', d: 'Três espadas voam em volta de você e atacam quem chegar perto, por 20 segundos.', mana: 45, cd: 14, summon: 'espadas', life: 20, color: 0xc8b0ff },
  { id: 'elemental', school: 'conjuracao', tier: 4, kind: 'summon', n: 'Elemental de Fogo', d: 'Um gigante de chamas que incendeia tudo por onde passa, por 25 segundos.', mana: 90, cd: 30, summon: 'elemental', life: 25, color: 0xff6a20 },

  /* ---------------- Restauração ---------------- */
  { id: 'curar', school: 'restauracao', tier: 0, kind: 'channel', n: 'Curar', d: 'Segure: recupera a sua vida. Também apaga você se estiver pegando fogo.', mana: 16, cd: 0.2, heal: 22, color: 0xfff0a0 },
  { id: 'escudo', school: 'restauracao', tier: 0, kind: 'channel', n: 'Escudo', d: 'Segure: um escudo à frente segura projéteis e golpes. Cada golpe custa mana.', mana: 6, cd: 0.2, block: 0.85, color: 0xffe07a },
  { id: 'reconstruir', school: 'restauracao', tier: 1, kind: 'channel', n: 'Reconstruir', d: 'Segure e mire: o que foi destruído volta ao lugar, bloco por bloco e de baixo para cima — paredes, telhados, árvores e o chão. Também apaga o fogo ali.', mana: 15, cd: 0.2, radius: 4, rate: 70, range: 32, color: 0x8affc8 },
  { id: 'cura_aliada', school: 'restauracao', tier: 1, kind: 'area', n: 'Círculo de Cura', d: 'Cura você e os aliados em volta de uma vez.', mana: 30, cd: 6, heal: 45, radius: 7, color: 0xfff6b8 },
  { id: 'barreira', school: 'restauracao', tier: 2, kind: 'self', n: 'Barreira', d: 'Uma bolha que segura tudo, de qualquer lado, por 5 segundos.', mana: 38, cd: 12, duration: 5, color: 0xffd860 },
  { id: 'egide', school: 'restauracao', tier: 3, kind: 'self', n: 'Égide Elemental', d: 'Por 20 segundos: fogo, gelo e raio tiram 60% menos, e você não pega fogo.', mana: 40, cd: 25, duration: 20, color: 0xffc040 },
  { id: 'renascer', school: 'restauracao', tier: 4, kind: 'self', n: 'Renascer', d: 'Se cair nos próximos 60 segundos, levanta na hora com metade da vida.', mana: 80, cd: 90, duration: 60, color: 0xfff8d0 },

  /* ---------------- Ilusão ---------------- */
  { id: 'atordoar', school: 'ilusao', tier: 0, kind: 'bolt', n: 'Atordoar', d: 'Um lampejo que deixa o alvo tonto por 1,5 segundo.', mana: 14, cd: 1.2, dmg: 6, speed: 60, radius: 0.5, stun: 1.5, color: 0xff7ad9 },
  { id: 'desarmar', school: 'ilusao', tier: 1, kind: 'bolt', n: 'Desarmar', d: 'Arranca a arma da mão: o soldado larga a espada; o bruxo fica 4 segundos sem conjurar.', mana: 20, cd: 3, dmg: 4, speed: 60, radius: 0.5, disarm: 4, color: 0xff9a5a },
  { id: 'medo', school: 'ilusao', tier: 2, kind: 'area', n: 'Pavor', d: 'Quem estiver em volta foge de você por 6 segundos.', mana: 32, cd: 10, radius: 12, fear: 6, color: 0x9a5aff },
  { id: 'invisivel', school: 'ilusao', tier: 2, kind: 'self', n: 'Invisibilidade', d: 'Some de vista por 8 segundos (conjurar mostra você de novo).', mana: 40, cd: 18, duration: 8, color: 0xd0c0ff },
  { id: 'sosia', school: 'ilusao', tier: 3, kind: 'summon', n: 'Sósia', d: 'Duas cópias suas correm e fingem conjurar, atraindo os inimigos por 12 segundos.', mana: 40, cd: 15, summon: 'sosia', life: 12, color: 0xe0b0ff },
  { id: 'furia', school: 'ilusao', tier: 4, kind: 'area', n: 'Fúria', d: 'Os inimigos em volta do alvo atacam uns aos outros por 10 segundos.', mana: 70, cd: 25, range: 60, radius: 10, frenzy: 10, color: 0xff3a6a }
];
localize(SPELLS);
export const spellById = id => SPELLS.find(s => s.id === id);
export const SPELL_IDS = SPELLS.map(s => s.id);
export const SLOTS = 6;
export const DEFAULT_LOADOUT = ['faisca', 'lamina', 'jato', 'empurrao', 'curar', 'escudo'];

/** Nível mínimo da escola para usar a magia. */
export const spellLevel = s => TIERS[s.tier].level;
/** Multiplicador de força pelo nível da escola (1 no 0, 1,6 no 100). */
export const schoolPower = level => 1 + Math.min(100, Math.max(0, level)) * 0.006;
