/**
 * Os feitiços. Cinco escolas, cada uma com cinco graus — Novato, Aprendiz, Adepto, Especialista e
 * Mestre — liberados pelo nível da escola (0 a 100). O nível sobe usando os feitiços daquela escola;
 * quanto mais alto, mais forte fica cada um deles (até +60% no 100).
 *
 * Todo feitiço sai da varinha com um encantamento falado (`inc`, em latim de bruxo: não se traduz), que
 * aparece no grimório, na barra e em cima de quem conjura. Os de `dark` são as Artes das Trevas (sete
 * por escola, em todos os graus): só o vilão (a campanha de Tenébrio) e o campo livre usam.
 *
 *   kind   bolt (projétil) · blade (lâmina que corta) · beam (raio instantâneo) · channel (segurando o
 *          botão) · wave (onda que corre pelo chão) · meteor (cai do céu no alvo) · self (em si) ·
 *          area (em volta) · summon (invoca) · wall (ergue pedra) · blink (teletransporte) · grab
 *          (levitação: segura e arremessa) · rune (armadilha no chão) · storm (tempestade que dura num
 *          lugar) · zone (círculo que dura num lugar)
 *   mana   custo (por segundo, nas canalizadas) · cd = recarga (s)
 *   dmg    dano · power = força contra a dureza dos voxels · radius (m) · speed (m/s)
 *   trevas doom (quem não é chefe cai na hora) · drain (cura quem conjura com o dano) · bleed (sangra, s)
 *          · ash (o chão em volta vira cinza) · count (quantos invoca) · dread (inimigo leva mais dano, s)
 *          · falloff (o raio que pula não enfraquece) · pull (a corrente arrasta até quem conjura) · root
 *          e silence também nos projéteis · wither (o chão murcha) · smoke (voo de fumaça) · cage
 *          (gaiola de osso) · serpent (a serpente de fogo que caça) · vortex (a fenda que puxa) ·
 *          unholy (círculo que cura os seus e machuca os outros) · sleep (dorme até levar dano) ·
 *          frenzy num alvo só · drainMana · copy (cópia do inimigo do seu lado, s) · cost/gain (vida
 *          por mana)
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
  { id: 'faisca', school: 'destruicao', tier: 0, kind: 'bolt', inc: 'Scintillo', n: 'Feitiço da Faísca', d: 'Uma fagulha rápida. Pouco dano, mas acende o que é de palha, madeira ou mato.', mana: 7, cd: 0.32, dmg: 11, speed: 70, radius: 0.6, power: 1.2, fire: 0.9, color: 0xff8a3a },
  { id: 'lamina', school: 'destruicao', tier: 0, kind: 'blade', inc: 'Scindo', n: 'Feitiço Cortante', d: 'Um corte de vento na horizontal: atravessa troncos, tábuas e palha. Árvore cortada cai.', mana: 10, cd: 0.55, dmg: 16, speed: 42, width: 1.6, power: 1.6, budget: 9, range: 40, color: 0xd8f4ff },
  { id: 'bola', school: 'destruicao', tier: 1, kind: 'bolt', inc: 'Ignifrago', n: 'Feitiço Explosivo', d: 'Explode no impacto: abre buracos em madeira e terra e põe fogo em volta.', mana: 24, cd: 1.1, dmg: 34, speed: 38, radius: 2.4, power: 4.2, fire: 0.85, blast: true, color: 0xff5a1a },
  { id: 'centelha', school: 'destruicao', tier: 1, kind: 'beam', inc: 'Fulgura', n: 'Feitiço do Relâmpago', d: 'Um raio na hora, que pula para até dois inimigos perto. Atordoa um instante e queima o que é seco.', mana: 18, cd: 0.9, dmg: 24, range: 60, chain: 2, stun: 0.35, fire: 0.4, color: 0x9fd8ff },
  { id: 'cruzado', school: 'destruicao', tier: 2, kind: 'blade', inc: 'Scindo Duplex', n: 'Corte Cruzado', d: 'Duas lâminas em X, largas: cortam tijolo e reboco. Uma parede vira quatro pedaços.', mana: 30, cd: 1.3, dmg: 30, speed: 40, width: 3.6, power: 5.2, budget: 60, range: 55, cross: true, color: 0xbfe9ff },
  { id: 'inferno', school: 'destruicao', tier: 2, kind: 'channel', inc: 'Flammivomus', n: 'Bafo de Dragão', d: 'Segure: um jato de fogo que incendeia tudo à frente e derrete o gelo.', mana: 22, cd: 0.2, dmg: 30, range: 9, fire: 1, color: 0xff6a1a },
  { id: 'meteoro', school: 'destruicao', tier: 3, kind: 'meteor', inc: 'Caelum Ruat', n: 'Meteoro', d: 'Chama uma pedra em chamas do céu: cratera enorme, até pedra de muralha sai voando, e fogo em volta.', mana: 60, cd: 6, dmg: 90, radius: 5.2, power: 8, fire: 0.9, delay: 1.3, range: 90, color: 0xff4a10 },
  { id: 'runa', school: 'destruicao', tier: 1, kind: 'rune', inc: 'Signum Ardens', n: 'Runa Explosiva', d: 'Desenha uma runa no chão onde você mira. Explode quando um inimigo pisa perto (ou sozinha, depois de 30 segundos). Até três de cada vez.', mana: 22, cd: 1.5, dmg: 48, radius: 2.6, power: 3.6, fire: 0.6, range: 26, life: 30, color: 0xff7a2a },
  { id: 'trovao', school: 'destruicao', tier: 2, kind: 'meteor', inc: 'Tonitrus', n: 'Trovão', d: 'Um raio cai do céu no ponto mirado quase na hora: atordoa quem estiver perto, abre um buraco e põe fogo no que é seco.', mana: 34, cd: 2.2, dmg: 46, radius: 2.4, power: 3.4, fire: 0.5, delay: 0.35, range: 70, lightning: true, stun: 1, color: 0xbfe4ff },
  { id: 'chuva_fogo', school: 'destruicao', tier: 3, kind: 'meteor', inc: 'Imber Ignis', n: 'Chuva de Fogo', d: 'Sete pedras em chamas caem espalhadas em volta do alvo, uma atrás da outra. Ótima contra grupos e telhados.', mana: 70, cd: 9, dmg: 32, radius: 2.1, power: 4, fire: 0.9, delay: 1, range: 80, count: 7, spread: 7, color: 0xff6a20 },
  { id: 'anel_fogo', school: 'destruicao', tier: 2, kind: 'area', inc: 'Orbis Flammae', n: 'Anel de Fogo', d: 'Uma roda de chamas explode em volta de você: empurra, queima quem estiver perto e acende o chão num círculo de 6 metros.', mana: 36, cd: 6, dmg: 28, radius: 6, push: 12, fire: 1, color: 0xff7a2a },
  { id: 'guilhotina', school: 'destruicao', tier: 4, kind: 'blade', inc: 'Dimidio', n: 'Guilhotina Celeste', d: 'Um plano de luz vertical de 12 metros que corta tudo, menos a rocha-mãe. Divide uma torre ao meio.', mana: 85, cd: 7, dmg: 70, speed: 30, width: 12, power: 9, budget: 900, range: 70, vertical: true, color: 0xfff2b0 },

  { id: 'cometa', school: 'destruicao', tier: 4, kind: 'meteor', inc: 'Stella Cadat', n: 'Cometa', d: 'Puxa um cometa do céu: demora para chegar, mas abre uma cratera de 16 metros e derruba muralha, torre e castelo.', mana: 100, cd: 16, dmg: 140, radius: 8, power: 11, fire: 1, delay: 2.6, range: 110, big: 2.2, color: 0xffa040 },
  /* ---------------- Alteração ---------------- */
  { id: 'jato', school: 'alteracao', tier: 0, kind: 'channel', inc: 'Aquafluo', n: "Jato d'Água", d: 'Segure: apaga incêndios, empurra e deixa poças. Molhado não pega fogo.', mana: 12, cd: 0.1, dmg: 5, range: 14, push: 9, color: 0x5ab8ff },
  { id: 'empurrao', school: 'alteracao', tier: 0, kind: 'area', inc: 'Impulsio', n: 'Feitiço Repulsor', d: 'Uma onda de força à frente: arremessa inimigos e pedaços soltos e derruba o que é fraco.', mana: 14, cd: 1, dmg: 8, range: 8, push: 16, power: 1.2, cone: 0.7, color: 0xcfe6ff },
  { id: 'levitar', school: 'alteracao', tier: 1, kind: 'grab', inc: 'Elevo', n: 'Feitiço de Levitação', d: 'Segure em alguém ou em algo: levanta. Mire na terra e arranca um pedaço. Solte para arremessar: o pedaço quebra o que acertar, e pedra quebra mais que madeira.', mana: 14, cd: 0.6, range: 28, power: 3, throwSpeed: 26, color: 0xb7a8ff },
  { id: 'gelo', school: 'alteracao', tier: 1, kind: 'bolt', inc: 'Frigesco', n: 'Estaca de Gelo', d: 'Congela a água onde cai (vira ponte de gelo), apaga o fogo e deixa o alvo lento.', mana: 16, cd: 0.7, dmg: 18, speed: 55, radius: 2.2, freeze: true, slow: 2.5, color: 0xaee8ff },
  { id: 'muralha', school: 'alteracao', tier: 2, kind: 'wall', inc: 'Murus Surgat', n: 'Muralha de Pedra', d: 'Ergue um muro de pedra conjurada onde você mira: abrigo na hora (e ele também quebra).', mana: 28, cd: 3, range: 30, width: 7, height: 3.5, color: 0x8fa3d8 },
  { id: 'torrente', school: 'alteracao', tier: 2, kind: 'wave', inc: 'Unda Ruat', n: 'Torrente', d: 'Uma onda que corre pelo chão: derruba, apaga incêndios e leva terra, folha, palha e areia.', mana: 38, cd: 2.5, dmg: 20, speed: 16, range: 30, width: 4, power: 2.2, push: 14, color: 0x3a9ad8 },
  { id: 'terremoto', school: 'alteracao', tier: 3, kind: 'area', inc: 'Terra Tremat', n: 'Terremoto', d: 'O chão em volta do alvo treme e racha: quem está perto cai, e as construções perdem a base.', mana: 60, cd: 7, dmg: 30, range: 50, radius: 9, power: 4.5, quake: true, color: 0xb08a5a },
  { id: 'pedregulho', school: 'alteracao', tier: 1, kind: 'boulder', inc: 'Saxum Iacio', n: 'Pedregulho', d: 'Arranca uma pedra do chão e arremessa em arco, como uma catapulta: quebra parede e derruba quem estiver no caminho.', mana: 24, cd: 1.6, dmg: 38, speed: 30, radius: 1.7, power: 4.2, color: 0x9a8a70 },
  { id: 'pele_pedra', school: 'alteracao', tier: 1, kind: 'self', inc: 'Cutis Lapidea', n: 'Pele de Pedra', d: 'Por 20 segundos, a pele vira pedra: corte e golpe tiram metade, magia tira um quarto a menos.', mana: 30, cd: 24, duration: 20, color: 0xa8a090 },
  { id: 'abismo', school: 'alteracao', tier: 2, kind: 'area', inc: 'Hiatus', n: 'Abismo', d: 'Abre uma cratera funda debaixo do ponto mirado: quem estiver em cima cai, e a casa perde o chão.', mana: 40, cd: 6, dmg: 14, range: 40, radius: 3.4, power: 5.5, pit: true, color: 0x8a6a4a },
  { id: 'raizes', school: 'alteracao', tier: 2, kind: 'area', inc: 'Radix Teneat', n: 'Raízes', d: 'Raízes saem do chão no ponto mirado e prendem os pés de quem estiver perto por 3,5 segundos.', mana: 30, cd: 7, dmg: 10, range: 45, radius: 4.5, root: 3.5, color: 0x6aa84a },
  { id: 'nevasca', school: 'alteracao', tier: 3, kind: 'storm', inc: 'Nix Perpetua', n: 'Nevasca', d: 'Uma tempestade de neve no ponto mirado por 8 segundos: congela a água, apaga o fogo, cobre o chão de neve e deixa lento e machuca quem estiver dentro.', mana: 62, cd: 14, dmg: 7, range: 60, radius: 8, duration: 8, slow: 1.5, color: 0xdff4ff },
  { id: 'tornado', school: 'alteracao', tier: 4, kind: 'storm', inc: 'Turbo Rapiat', n: 'Tornado', d: 'Um redemoinho que anda para onde você mirou por 7 segundos: levanta gente e entulho, arranca telhado de palha, folhas e mato.', mana: 85, cd: 18, dmg: 10, range: 40, radius: 3.6, duration: 7, speed: 4.5, tornado: true, color: 0xc8d8e0 },
  { id: 'maremoto', school: 'alteracao', tier: 4, kind: 'wave', inc: 'Mare Surgat', n: 'Maremoto', d: 'Uma parede de água de 12 metros: arrasta quase tudo que não é pedra no caminho.', mana: 90, cd: 9, dmg: 55, speed: 14, range: 55, width: 12, height: 6, power: 5.5, push: 26, color: 0x2a7ac0 },

  /* ---------------- Conjuração ---------------- */
  { id: 'lobo', school: 'conjuracao', tier: 0, kind: 'summon', inc: 'Custos Argenteus', n: 'Lobo de Prata', d: 'Da ponta da varinha sai um lobo de luz prateada, o seu guardião, que luta do seu lado por 30 segundos.', mana: 26, cd: 8, summon: 'lobo', life: 30, color: 0x9fd0ff },
  { id: 'passo', school: 'conjuracao', tier: 1, kind: 'blink', inc: 'Transvolo', n: 'Passo Sombrio', d: 'Some e aparece até 16 metros à frente, onde você mira.', mana: 18, cd: 2.5, range: 16, color: 0x8a6aff },
  { id: 'golem', school: 'conjuracao', tier: 2, kind: 'summon', inc: 'Lapis Vivat', n: 'Estátua Animada', d: 'Dá vida a uma estátua de pedra que esmurra inimigos e paredes por 40 segundos.', mana: 50, cd: 16, summon: 'golem', life: 40, color: 0xa0a0b0 },
  { id: 'espadas', school: 'conjuracao', tier: 3, kind: 'summon', inc: 'Gladii Volent', n: 'Espadas Encantadas', d: 'Três espadas enfeitiçadas voam em volta de você e atacam quem chegar perto, por 20 segundos.', mana: 45, cd: 14, summon: 'espadas', life: 20, color: 0xc8b0ff },
  { id: 'arqueiro_esp', school: 'conjuracao', tier: 1, kind: 'summon', inc: 'Sagitta Umbrae', n: 'Arqueiro Espectral', d: 'Um arqueiro de luz que atira de longe do seu lado por 30 segundos.', mana: 30, cd: 10, summon: 'arqueiroEsp', life: 30, color: 0x9fe0ff },
  { id: 'banir', school: 'conjuracao', tier: 1, kind: 'bolt', inc: 'Exsulo', n: 'Feitiço de Banimento', d: 'Manda de volta para o plano de onde veio: invocação ou ilusão some na hora. Nos outros, um choque que atordoa.', mana: 18, cd: 2, dmg: 20, speed: 60, radius: 0.5, banish: true, stun: 0.6, color: 0xa07aff },
  { id: 'troca', school: 'conjuracao', tier: 2, kind: 'blink', inc: 'Permuto', n: 'Troca', d: 'Troca de lugar com quem estiver na mira, amigo ou inimigo, até 40 metros. Ótimo para tirar o chefe de cima da muralha.', mana: 26, cd: 5, range: 40, swap: true, color: 0xc08aff },
  { id: 'urso', school: 'conjuracao', tier: 2, kind: 'summon', inc: 'Custos Maior', n: 'Urso de Prata', d: 'Um urso de luz prateada, forte e lento, que luta do seu lado por 35 segundos.', mana: 40, cd: 14, summon: 'urso', life: 35, color: 0xb0f0a0 },
  { id: 'portal', school: 'conjuracao', tier: 3, kind: 'portal', inc: 'Ianua Gemina', n: 'Portal', d: 'Primeiro clique: abre a entrada onde você mira. Segundo: a saída. Por 40 segundos, você e os aliados que pisarem num círculo saem no outro.', mana: 40, cd: 1, range: 60, life: 40, color: 0xb070ff },
  { id: 'cavaleiro_esp', school: 'conjuracao', tier: 3, kind: 'summon', inc: 'Armatura Vivat', n: 'Armadura Animada', d: 'Uma armadura vazia, de espada e escudo, ganha vida e segura a linha por 35 segundos.', mana: 55, cd: 20, summon: 'cavaleiroEsp', life: 35, color: 0xd0c0ff },
  { id: 'elemental', school: 'conjuracao', tier: 4, kind: 'summon', inc: 'Igniforma', n: 'Fera de Fogo', d: 'As chamas da varinha tomam a forma de uma fera gigante que incendeia tudo por onde passa, por 25 segundos.', mana: 90, cd: 30, summon: 'elemental', life: 25, color: 0xff6a20 },

  /* ---------------- Restauração ---------------- */
  { id: 'curar', school: 'restauracao', tier: 0, kind: 'channel', inc: 'Sanesco', n: 'Feitiço de Cura', d: 'Segure: recupera a sua vida. Também apaga você se estiver pegando fogo.', mana: 16, cd: 0.2, heal: 22, color: 0xfff0a0 },
  { id: 'escudo', school: 'restauracao', tier: 0, kind: 'channel', inc: 'Clipeus', n: 'Feitiço Escudo', d: 'Segure: um escudo à frente segura projéteis e golpes. Cada golpe custa mana.', mana: 6, cd: 0.2, block: 0.85, color: 0xffe07a },
  { id: 'purificar', school: 'restauracao', tier: 0, kind: 'area', inc: 'Purgo', n: 'Contrafeitiço', d: 'Tira de você e dos aliados perto o fogo, a lentidão, o atordoamento, o medo, as raízes e a cegueira, e cura um pouco.', mana: 20, cd: 5, heal: 12, radius: 6, cleanse: true, color: 0xfff8e0 },
  { id: 'reconstruir', school: 'restauracao', tier: 1, kind: 'channel', inc: 'Restituo', n: 'Reconstruir', d: 'Segure e mire: o que foi destruído volta ao lugar, bloco por bloco e de baixo para cima — paredes, telhados, árvores e o chão. Também apaga o fogo ali.', mana: 15, cd: 0.2, radius: 4, rate: 70, range: 32, rebuild: true, color: 0x8affc8 },
  { id: 'cura_aliada', school: 'restauracao', tier: 1, kind: 'area', inc: 'Salus Omnibus', n: 'Círculo de Cura', d: 'Cura você e os aliados em volta de uma vez.', mana: 30, cd: 6, heal: 45, radius: 7, color: 0xfff6b8 },
  { id: 'barreira', school: 'restauracao', tier: 2, kind: 'self', inc: 'Sphaera Tutela', n: 'Barreira', d: 'Uma bolha que segura tudo, de qualquer lado, por 5 segundos.', mana: 38, cd: 12, duration: 5, color: 0xffd860 },
  { id: 'egide', school: 'restauracao', tier: 3, kind: 'self', inc: 'Aegis', n: 'Égide Elemental', d: 'Por 20 segundos: fogo, gelo e raio tiram 60% menos, e você não pega fogo.', mana: 40, cd: 25, duration: 20, color: 0xffc040 },
  { id: 'reflexo', school: 'restauracao', tier: 2, kind: 'self', inc: 'Speculum', n: 'Reflexo', d: 'Por 4 segundos, flecha, virote, pedra e magia que acertam você voltam para quem mandou.', mana: 32, cd: 14, duration: 4, color: 0xfff0c0 },
  { id: 'luz', school: 'restauracao', tier: 2, kind: 'bolt', inc: 'Lux Sacra', n: 'Luz Sagrada', d: 'Um raio de luz: em aliado, cura; em inimigo, machuca, e queima três vezes mais quem é de cinza, de outro plano ou ilusão.', mana: 22, cd: 1, dmg: 26, heal: 30, speed: 65, radius: 0.6, holy: true, color: 0xfff4b0 },
  { id: 'santuario', school: 'restauracao', tier: 3, kind: 'zone', inc: 'Sanctum Fiat', n: 'Santuário', d: 'Um círculo sagrado de 7 metros por 12 segundos: dentro, os aliados se curam e não pegam fogo, e os inimigos ficam lentos.', mana: 55, cd: 22, range: 30, radius: 7, duration: 12, heal: 9, color: 0xffe890 },
  { id: 'grande_reconstrucao', school: 'restauracao', tier: 3, kind: 'channel', inc: 'Restituo Omnia', n: 'Grande Reconstrução', d: 'Como a Reconstruir, mas num raio de 9 metros e muito mais rápida: uma casa inteira volta em segundos.', mana: 34, cd: 0.2, radius: 9, rate: 300, range: 45, rebuild: true, color: 0x6affb0 },
  { id: 'renascer', school: 'restauracao', tier: 4, kind: 'self', inc: 'Resurgam', n: 'Renascer', d: 'Se cair nos próximos 60 segundos, levanta na hora com metade da vida.', mana: 80, cd: 90, duration: 60, color: 0xfff8d0 },

  /* ---------------- Ilusão ---------------- */
  { id: 'atordoar', school: 'ilusao', tier: 0, kind: 'bolt', inc: 'Attonitus', n: 'Feitiço Atordoante', d: 'Um lampejo que deixa o alvo tonto por 1,5 segundo.', mana: 14, cd: 1.2, dmg: 6, speed: 60, radius: 0.5, stun: 1.5, color: 0xff7ad9 },
  { id: 'desarmar', school: 'ilusao', tier: 1, kind: 'bolt', inc: 'Exarmo', n: 'Feitiço Desarmador', d: 'Arranca a arma da mão: o soldado larga a espada; o bruxo fica 4 segundos sem conjurar.', mana: 20, cd: 3, dmg: 4, speed: 60, radius: 0.5, disarm: 4, color: 0xff9a5a },
  { id: 'silencio', school: 'ilusao', tier: 1, kind: 'area', inc: 'Taceant', n: 'Feitiço Silenciador', d: 'No ponto mirado, ninguém conjura por 5 segundos e os soldados se atrapalham com as armas.', mana: 24, cd: 8, range: 40, radius: 5, silence: 5, color: 0xd0a0ff },
  { id: 'pesadelo', school: 'ilusao', tier: 1, kind: 'bolt', inc: 'Somnium Malum', n: 'Azaração do Pesadelo', d: 'Um sonho ruim acordado: o alvo foge de você por 3 segundos e sangra um pouco.', mana: 18, cd: 2.5, dmg: 14, speed: 55, radius: 0.5, fear: 3, color: 0x7a4aff },
  { id: 'cegueira', school: 'ilusao', tier: 2, kind: 'bolt', inc: 'Caecitas', n: 'Azaração da Cegueira', d: 'O alvo não enxerga nada além de 4 metros por 6 segundos: perde você de vista e erra o caminho.', mana: 24, cd: 4, dmg: 6, speed: 60, radius: 0.5, blind: 6, color: 0x5a3a8a },
  { id: 'medo', school: 'ilusao', tier: 2, kind: 'area', inc: 'Formido', n: 'Pavor', d: 'Quem estiver em volta foge de você por 6 segundos.', mana: 32, cd: 10, radius: 12, fear: 6, color: 0x9a5aff },
  { id: 'invisivel', school: 'ilusao', tier: 2, kind: 'self', inc: 'Nemo Videat', n: 'Invisibilidade', d: 'Some de vista por 8 segundos (conjurar mostra você de novo).', mana: 40, cd: 18, duration: 8, color: 0xd0c0ff },
  { id: 'sosia', school: 'ilusao', tier: 3, kind: 'summon', inc: 'Imago Mea', n: 'Sósia', d: 'Duas cópias suas correm e fingem conjurar, atraindo os inimigos por 12 segundos.', mana: 40, cd: 15, summon: 'sosia', life: 12, color: 0xe0b0ff },
  { id: 'encanto', school: 'ilusao', tier: 3, kind: 'bolt', inc: 'Amicus Fias', n: 'Encantar', d: 'O alvo passa para o seu lado por 15 segundos e luta pelos seus. Não funciona em chefe nem em bruxo.', mana: 45, cd: 12, dmg: 0, speed: 50, radius: 0.5, charm: 15, color: 0xff9ae0 },
  { id: 'furia', school: 'ilusao', tier: 4, kind: 'area', inc: 'Discordia', n: 'Fúria', d: 'Os inimigos em volta do alvo atacam uns aos outros por 10 segundos.', mana: 70, cd: 25, range: 60, radius: 10, frenzy: 10, color: 0xff3a6a },
  /* ---------------- Artes das Trevas (só o vilão e o campo livre): sete por escola ---------------- */
  // destruição
  { id: 'lacero', school: 'destruicao', tier: 0, kind: 'blade', inc: 'Lacero', dark: true, n: 'Maldição Dilacerante', d: 'Cortes invisíveis saem da varinha: rasgam carne mais do que madeira, e quem é cortado sangra por alguns segundos.', mana: 12, cd: 0.6, dmg: 26, speed: 46, width: 1.4, power: 1.2, budget: 6, range: 34, bleed: 4, color: 0xa01a40 },
  { id: 'ossos', school: 'destruicao', tier: 1, kind: 'bolt', inc: 'Ossifrago', dark: true, n: 'Maldição Quebra-Ossos', d: 'Um estalo seco: os ossos do alvo racham. Ele fica 1,5 segundo preso no lugar e depois anda devagar por 5 segundos.', mana: 20, cd: 1.4, dmg: 30, speed: 62, radius: 0.5, root: 1.5, slow: 5, color: 0xe0d6c0 },
  { id: 'relampago_negro', school: 'destruicao', tier: 2, kind: 'beam', inc: 'Fulgur Atrum', dark: true, n: 'Relâmpago Negro', d: 'Um raio roxo, quase preto, que pula para até cinco inimigos perto sem perder força a cada pulo. Atordoa um instante.', mana: 32, cd: 1.6, dmg: 30, range: 65, chain: 5, falloff: 1, stun: 0.5, fire: 0.3, color: 0x7a3aff },
  { id: 'fogo_maldito', school: 'destruicao', tier: 2, kind: 'channel', inc: 'Ignis Inferus', dark: true, n: 'Fogo Maldito', d: 'Segure: chamas que não obedecem a ninguém. Queimam mais e vão mais longe que o Bafo de Dragão.', mana: 26, cd: 0.2, dmg: 46, range: 13, fire: 1, color: 0x9a3aff },
  { id: 'nex', school: 'destruicao', tier: 3, kind: 'beam', inc: 'Nex Aeterna', dark: true, n: 'Maldição do Fim', d: 'Um raio negro e silencioso. Quem não é chefe cai na hora; chefe perde um bom pedaço da vida.', mana: 70, cd: 9, dmg: 160, range: 70, chain: 0, stun: 0, fire: 0, doom: true, color: 0x6a2aff },
  { id: 'serpente', school: 'destruicao', tier: 3, kind: 'storm', inc: 'Anguis Inferus', dark: true, n: 'Serpente de Fogo Maldito', d: 'O fogo maldito toma a forma de uma serpente que rasteja por 8 segundos atrás do inimigo mais perto: queima quem toca e põe fogo em tudo por onde passa.', mana: 70, cd: 18, dmg: 34, range: 50, radius: 2.2, duration: 8, speed: 7, power: 2.4, fire: 1, serpent: true, color: 0xb03aff },
  { id: 'ruina', school: 'destruicao', tier: 4, kind: 'bolt', inc: 'Omnia in Cinerem', dark: true, n: 'Ruína', d: 'O feitiço que deu nome à Ruína: uma esfera negra e lenta que implode onde bate, abre uma cratera de 12 metros sem fogo e deixa o chão em cinza.', mana: 100, cd: 18, dmg: 120, speed: 22, radius: 6, power: 12, blast: true, ash: true, color: 0x3a0a5a },
  // alteração
  { id: 'murchar', school: 'alteracao', tier: 0, kind: 'bolt', inc: 'Marcesco', dark: true, n: 'Maldição Murchadora', d: 'O que a maldição toca apodrece: folha, mato e grama secam em volta, e o alvo apodrece por dentro — sangra por 4 segundos e fica lento.', mana: 10, cd: 0.7, dmg: 12, speed: 58, radius: 2.2, bleed: 4, slow: 2, wither: true, color: 0x8a9a3a },
  { id: 'cinza', school: 'alteracao', tier: 1, kind: 'bolt', inc: 'Cinis Fias', dark: true, n: 'Toque de Cinza', d: 'O que a esfera cinzenta toca vira pó: abre um buraco redondo até em pedra de muralha, sem fogo, e deixa lento quem estiver perto.', mana: 24, cd: 1.3, dmg: 22, speed: 48, radius: 1.8, power: 7, blast: true, slow: 2, color: 0xa8a0a0 },
  { id: 'correntes', school: 'alteracao', tier: 1, kind: 'beam', inc: 'Catena Trahat', dark: true, n: 'Corrente Negra', d: 'Uma corrente negra sai da varinha, prende o alvo e o arrasta até os seus pés, tonto. Chefe e gigante só tropeçam.', mana: 20, cd: 3, dmg: 12, range: 32, chain: 0, stun: 1, fire: 0, pull: true, color: 0x5a4a6a },
  { id: 'trevas', school: 'alteracao', tier: 2, kind: 'storm', inc: 'Tenebrae Veniant', dark: true, n: 'Nuvem de Trevas', d: 'Uma nuvem negra cobre o ponto mirado por 8 segundos: quem está dentro não enxerga nada, perde você de vista e sufoca aos poucos.', mana: 44, cd: 13, dmg: 12, range: 55, radius: 7, duration: 8, blind: 2, color: 0x2a1a3a },
  { id: 'sufocar', school: 'alteracao', tier: 2, kind: 'bolt', inc: 'Spiritum Aufero', dark: true, n: 'Maldição Sufocante', d: 'O ar some em volta da cabeça do alvo: por 5 segundos ele não consegue falar — bruxo não conjura, soldado se atrapalha com a arma — e perde vida aos poucos.', mana: 26, cd: 5, dmg: 14, speed: 60, radius: 0.5, silence: 5, bleed: 5, color: 0x6a8aa0 },
  { id: 'fumaca', school: 'alteracao', tier: 3, kind: 'blink', inc: 'Fumus Fiam', dark: true, n: 'Voo de Fumaça Negra', d: 'Você vira fumaça negra e voa até 30 metros na direção da mira, atravessando quem estiver no caminho: cada um leva dano e fica cego por 3 segundos.', mana: 30, cd: 4, dmg: 26, range: 30, smoke: true, blind: 3, color: 0x2a2030 },
  { id: 'sepultura', school: 'alteracao', tier: 4, kind: 'area', inc: 'Terra Devoret', dark: true, n: 'Cova Aberta', d: 'A terra se abre numa cova de 10 metros no ponto mirado e se fecha sobre quem caiu: muito dano, presos por 4 segundos, e as casas em cima afundam.', mana: 85, cd: 20, dmg: 55, range: 60, radius: 5, power: 7, pit: true, root: 4, color: 0x5a4030 },
  // conjuração
  { id: 'mortos', school: 'conjuracao', tier: 0, kind: 'summon', inc: 'Surgite Cineres', dark: true, n: 'Erguer os Mortos', d: 'Três servos de cinza saem do chão e lutam por você por 40 segundos. Não sentem dor nem medo, e o fogo quase não os machuca.', mana: 34, cd: 12, summon: 'servo', count: 3, life: 40, color: 0x9a9aa8 },
  { id: 'caes', school: 'conjuracao', tier: 1, kind: 'summon', inc: 'Canes Umbrae', dark: true, n: 'Cães das Sombras', d: 'Dois cães negros de olhos em brasa saem da sua sombra e caçam por 30 segundos. A mordida faz sangrar.', mana: 30, cd: 10, summon: 'caoNegro', count: 2, life: 30, color: 0x8a1a2a },
  { id: 'gaiola', school: 'conjuracao', tier: 2, kind: 'wall', inc: 'Carcer Ossium', dark: true, n: 'Gaiola de Ossos', d: 'Costelas de osso brotam do chão em volta do alvo e fecham uma gaiola: quem está dentro fica preso até ela se desfazer, em 12 segundos — ou até alguém quebrá-la.', mana: 30, cd: 8, range: 35, radius: 1.5, height: 3.2, life: 12, cage: true, color: 0xe8e0d0 },
  { id: 'sombra', school: 'conjuracao', tier: 2, kind: 'summon', inc: 'Umbra Surgat', dark: true, n: 'Sombra Viva', d: 'A sua sombra se solta do chão e luta do seu lado por 25 segundos, lançando as suas maldições.', mana: 44, cd: 16, summon: 'sombra', life: 25, color: 0x3a2a4a },
  { id: 'espectros', school: 'conjuracao', tier: 3, kind: 'summon', inc: 'Umbrae Esurientes', dark: true, n: 'Espectros Famintos', d: 'Dois espectros encapuzados que sugam a vida de quem tocam: o alvo fica lento de frio, e o que eles tiram cura você. Lutam por 30 segundos.', mana: 58, cd: 20, summon: 'espectro', count: 2, life: 30, color: 0x5a6a8a },
  { id: 'fenda', school: 'conjuracao', tier: 3, kind: 'zone', inc: 'Vorago', dark: true, n: 'Fenda do Vazio', d: 'Abre um rasgo no espaço no ponto mirado: por 5 segundos puxa para o centro gente e entulho num raio de 9 metros, e no fim se fecha com um estrondo.', mana: 62, cd: 18, dmg: 10, range: 50, radius: 9, duration: 5, power: 5, vortex: true, color: 0x5a1a9a },
  { id: 'colosso', school: 'conjuracao', tier: 4, kind: 'summon', inc: 'Colossus Cineris', dark: true, n: 'Colosso de Cinzas', d: 'Um gigante de cinza e brasa, do tamanho de uma casa, que esmaga muralhas e põe fogo no que pisa, por 30 segundos.', mana: 95, cd: 34, summon: 'colosso', life: 30, color: 0xff5a20 },
  // restauração
  { id: 'dreno', school: 'restauracao', tier: 0, kind: 'beam', inc: 'Vitam Haurio', dark: true, n: 'Dreno de Vida', d: 'Um fio vermelho liga a varinha ao alvo e puxa a vida dele para você: o dano que faz, você cura.', mana: 16, cd: 1, dmg: 18, range: 30, chain: 0, stun: 0, fire: 0, drain: 1, color: 0xd01a3a },
  { id: 'sangue', school: 'restauracao', tier: 1, kind: 'self', inc: 'Sanguis in Vim', dark: true, n: 'Sangue por Magia', d: 'Paga em sangue: perde 30 de vida e ganha na hora 120 de mana. Com 35 de vida ou menos, não funciona.', mana: 0, cd: 6, cost: 30, gain: 120, color: 0xc01a2a },
  { id: 'sacrificio', school: 'restauracao', tier: 1, kind: 'self', inc: 'Pro Me Morere', dark: true, n: 'Sacrifício', d: 'A invocação sua mais perto se desfaz em cinza, e a vida dela passa para você, com um pouco de mana. Sem invocação a 25 metros, nada acontece.', mana: 10, cd: 4, range: 25, color: 0xa03a4a },
  { id: 'colheita', school: 'restauracao', tier: 2, kind: 'area', inc: 'Animas Meto', dark: true, n: 'Colheita de Almas', d: 'Arranca um pedaço da vida de cada inimigo num raio de 10 metros, e o que tirou cura você.', mana: 42, cd: 12, dmg: 24, radius: 10, drain: 0.6, color: 0xd02a5a },
  { id: 'profano', school: 'restauracao', tier: 3, kind: 'zone', inc: 'Profanum Sit', dark: true, n: 'Círculo Profano', d: 'Um círculo de 7 metros que apodrece o chão por 12 segundos: lá dentro, você e os seus se curam, e os inimigos perdem vida e ficam lentos.', mana: 52, cd: 22, range: 30, radius: 7, duration: 12, heal: 9, dmg: 12, unholy: true, color: 0x8a3aa0 },
  { id: 'pacto', school: 'restauracao', tier: 3, kind: 'self', inc: 'Non Moriar', dark: true, n: 'Pacto das Cinzas', d: 'Por 10 segundos, nada mata você: a vida não desce de 1. Quando acabar, é bom ter fugido ou vencido.', mana: 50, cd: 40, duration: 10, color: 0x7a4a5a },
  { id: 'filacterio', school: 'restauracao', tier: 4, kind: 'self', inc: 'Anima Divisa', dark: true, n: 'Filactério', d: 'Guarda um pedaço da alma numa pedra negra aos seus pés. Se você cair nos próximos 2 minutos, levanta junto da pedra com a vida e a mana cheias.', mana: 80, cd: 120, duration: 120, color: 0x6a3a8a },
  // ilusão
  { id: 'loucura', school: 'ilusao', tier: 0, kind: 'bolt', inc: 'Insanias', dark: true, n: 'Maldição da Loucura', d: 'O alvo enlouquece e ataca quem estiver mais perto, amigo ou inimigo, por 4 segundos. Não funciona em chefe.', mana: 14, cd: 2.5, dmg: 8, speed: 58, radius: 0.5, frenzy: 4, color: 0xff4a8a },
  { id: 'tormento', school: 'ilusao', tier: 1, kind: 'bolt', inc: 'Doleas', dark: true, n: 'Maldição do Tormento', d: 'O alvo se contorce de dor por 2,5 segundos: não anda, não ataca e não conjura.', mana: 26, cd: 4, dmg: 18, speed: 58, radius: 0.5, stun: 2.5, color: 0xe01a7a },
  { id: 'desespero', school: 'ilusao', tier: 2, kind: 'bolt', inc: 'Spes Nulla', dark: true, n: 'Maldição do Desespero', d: 'O alvo perde toda a esperança: por 8 segundos leva 30% mais dano e anda arrastado; bruxo perde metade da mana. Funciona até em chefe.', mana: 28, cd: 5, dmg: 12, speed: 55, radius: 0.5, dread: 8, slow: 4, drainMana: 0.5, color: 0x4a4a7a },
  { id: 'sono', school: 'ilusao', tier: 2, kind: 'area', inc: 'Dormiant', dark: true, n: 'Sono da Morte', d: 'Todo inimigo num raio de 6 metros do ponto mirado cai no sono por 6 segundos. Quem levar dano acorda. Chefe só cochila.', mana: 38, cd: 14, range: 45, radius: 6, sleep: 6, color: 0x8a7aff },
  { id: 'submissao', school: 'ilusao', tier: 3, kind: 'bolt', inc: 'Servias', dark: true, n: 'Maldição da Submissão', d: 'O alvo passa a servir você até cair. Não funciona em chefe nem em bruxo.', mana: 55, cd: 14, dmg: 0, speed: 50, radius: 0.5, charm: 600, color: 0xa01aff },
  { id: 'traidor', school: 'ilusao', tier: 3, kind: 'bolt', inc: 'Imago Hostis', dark: true, n: 'Espelho Traidor', d: 'Tira do inimigo mirado uma cópia de sombra que luta do seu lado por 20 segundos, com as mesmas armas. Não copia chefe, bruxo nem máquina.', mana: 46, cd: 12, dmg: 0, speed: 52, radius: 0.5, copy: 20, color: 0x9a6aff },
  { id: 'sol_negro', school: 'ilusao', tier: 4, kind: 'area', inc: 'Sol Niger', dark: true, n: 'Sol Negro', d: 'Um sol negro nasce acima de você: todo inimigo a 30 metros foge apavorado por 8 segundos e, nesse tempo, leva mais dano. Chefe não foge, mas também enfraquece.', mana: 90, cd: 40, radius: 30, fear: 8, dread: 8, color: 0x3a0a3a }
];localize(SPELLS);
export const spellById = id => SPELLS.find(s => s.id === id);
export const SPELL_IDS = SPELLS.map(s => s.id);
export const SLOTS = 6;
export const DEFAULT_LOADOUT = ['faisca', 'lamina', 'jato', 'empurrao', 'curar', 'escudo'];
/** A varinha do vilão no começo: só Artes das Trevas (o fogo maldito para a primeira vila e a Maldição do Fim). */
export const DARK_LOADOUT = ['lacero', 'fogo_maldito', 'nex', 'mortos', 'dreno', 'tormento'];

/** Nível mínimo da escola para usar a magia. */
export const spellLevel = s => TIERS[s.tier].level;
/** Multiplicador de força pelo nível da escola (1 no 0, 1,6 no 100). */
export const schoolPower = level => 1 + Math.min(100, Math.max(0, level)) * 0.006;
