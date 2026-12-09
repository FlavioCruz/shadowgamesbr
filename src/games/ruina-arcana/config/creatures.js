/**
 * Quem anda pelo mundo além dos bruxos: ladrões, arqueiros, guerreiros, cavaleiros, besteiros, magos
 * inimigos e os chefes; e as invocações (lobo e urso de prata, estátua e armadura animadas, fera de fogo,
 * sósia; e as das trevas: servos, cães das sombras, a sombra viva, espectros e o colosso de cinzas). Os
 * chefes da campanha do vilão (cem anos antes) vêm depois dos da história do aprendiz.
 *
 *   hp, speed (m/s), armor (0..1: corta o dano de corte e de golpe), shield (chance de bloquear de
 *   frente o que vem voando), weapon: melee (alcance, dano, intervalo; bleed = faz sangrar, chill =
 *   deixa lento, drain = o que tira cura o dono) ou bow (dano, velocidade da flecha, intervalo),
 *   mage: lista de magias que usa, resist: { fire, frost, shock } (0..1),
 *   look: aparência (render/actors.js), xp: experiência para quem derruba.
 */
import { localize } from '../i18n.js';

export const CREATURES = {
  ladrao: { n: 'Ladrão', hp: 55, speed: 5.6, armor: 0, look: 'ladrao', weapon: { kind: 'melee', reach: 1.6, dmg: 9, every: 0.75 }, xp: 20 },
  arqueiro: { n: 'Arqueiro', hp: 50, speed: 4.6, armor: 0, look: 'arqueiro', weapon: { kind: 'bow', dmg: 12, speed: 38, every: 1.9, range: 45 }, keep: 18, xp: 24 },
  guerreiro: { n: 'Guerreiro', hp: 95, speed: 4.8, armor: 0.2, look: 'guerreiro', weapon: { kind: 'melee', reach: 2, dmg: 15, every: 1.1 }, xp: 32 },
  cavaleiro: { n: 'Cavaleiro', hp: 170, speed: 4.1, armor: 0.45, shield: 0.6, look: 'cavaleiro', weapon: { kind: 'melee', reach: 2.1, dmg: 20, every: 1.3 }, resist: { shock: -0.3 }, xp: 55 },
  besteiro: { n: 'Besteiro', hp: 80, speed: 4.2, armor: 0.3, look: 'besteiro', weapon: { kind: 'bow', dmg: 22, speed: 55, every: 2.8, range: 55, bolt: true }, keep: 22, xp: 40 },
  mago: { n: 'Mago do Conclave', hp: 110, speed: 4.6, armor: 0, look: 'mago', mage: ['faisca', 'bola', 'gelo', 'escudo', 'centelha'], mana: 160, keep: 16, xp: 70 },
  cinzento: { n: 'Cinzento', hp: 120, speed: 4.9, armor: 0.2, look: 'cinzento', weapon: { kind: 'melee', reach: 2, dmg: 17, every: 0.95, burn: true }, resist: { fire: 0.7, frost: -0.2 }, xp: 45 },
  // moradores (do lado do jogador; não lutam: fogem de quem ataca e voltam para casa)
  aldeao: { n: 'Aldeão', hp: 60, speed: 4.4, armor: 0, look: 'aldeao', villager: true, xp: 0 },
  aldea: { n: 'Aldeã', hp: 55, speed: 4.5, armor: 0, look: 'aldea', villager: true, xp: 0 },
  // chefes
  dente: { n: 'Dente-de-Lobo', hp: 520, speed: 5.2, armor: 0.15, look: 'chefeLadrao', weapon: { kind: 'melee', reach: 2.2, dmg: 22, every: 0.8 }, boss: true, xp: 300 },
  barao: { n: 'Barão Ulrico', hp: 750, speed: 4.2, armor: 0.4, shield: 0.4, look: 'barao', weapon: { kind: 'melee', reach: 2.4, dmg: 26, every: 1.1 }, boss: true, xp: 400 },
  graomestre: { n: 'Grão-Mestre Bertrand', hp: 1100, speed: 4.4, armor: 0.55, shield: 0.7, look: 'graomestre', weapon: { kind: 'melee', reach: 2.6, dmg: 32, every: 1.2 }, resist: { shock: -0.2, fire: 0.2 }, boss: true, xp: 600 },
  vesper: { n: 'Arquimaga Vésper', hp: 1300, speed: 5, armor: 0, look: 'arquimaga', mage: ['bola', 'centelha', 'cruzado', 'gelo', 'meteoro', 'barreira', 'passo', 'torrente', 'trovao', 'chuva_fogo'], mana: 999, keep: 22, boss: true, resist: { fire: 0.3 }, xp: 900 },
  corvina: { n: 'Corvina, a discípula', hp: 1050, speed: 5.2, armor: 0, look: 'corvina', mage: ['gelo', 'centelha', 'cruzado', 'barreira', 'passo', 'bola', 'trovao', 'nevasca', 'pesadelo'], mana: 999, keep: 20, boss: true, resist: { frost: 0.4 }, xp: 800 },
  arauto: { n: 'O Arauto de Cinzas', hp: 2300, speed: 3.9, armor: 0.35, look: 'arauto', weapon: { kind: 'melee', reach: 3, dmg: 38, every: 1.4, smash: true, burn: true }, boss: true, big: true, resist: { fire: 1, frost: -0.35, shock: 0.2 }, aura: 'fire', xp: 1500 },
  // máquinas de cerco (sem tripulação: se movem e disparam sozinhas; madeira queima)
  catapulta: { n: 'Catapulta', hp: 320, speed: 1.3, armor: 0.3, look: 'catapulta', siege: 'catapult', every: 6.5, range: 80, dmg: 40, power: 6.2, radius: 2, resist: { fire: -0.5, cut: 0.3 }, big: true, xp: 60 },
  ariete: { n: 'Aríete', hp: 460, speed: 2.1, armor: 0.5, look: 'ariete', siege: 'ram', every: 2.3, power: 6.5, radius: 1.7, resist: { fire: -0.4, cut: 0.4 }, big: true, xp: 60 },
  // invocações
  lobo: { n: 'Lobo de Prata', hp: 70, speed: 7.5, armor: 0, look: 'lobo', weapon: { kind: 'melee', reach: 1.5, dmg: 12, every: 0.6 }, summon: true, small: true },
  golem: { n: 'Estátua Animada', hp: 320, speed: 3.8, armor: 0.5, look: 'golem', weapon: { kind: 'melee', reach: 2.6, dmg: 34, every: 1.5, smash: true }, summon: true, big: true, resist: { fire: 0.6 } },
  elemental: { n: 'Fera de Fogo', hp: 380, speed: 4.4, armor: 0.2, look: 'elemental', weapon: { kind: 'melee', reach: 2.4, dmg: 26, every: 1, burn: true }, summon: true, big: true, resist: { fire: 1 }, aura: 'fire' },
  arqueiroEsp: { n: 'Arqueiro Espectral', hp: 90, speed: 4.8, armor: 0, look: 'arqueiroEsp', weapon: { kind: 'bow', dmg: 15, speed: 45, every: 1.4, range: 50 }, keep: 16, summon: true },
  cavaleiroEsp: { n: 'Armadura Animada', hp: 260, speed: 4.4, armor: 0.45, shield: 0.6, look: 'cavaleiroEsp', weapon: { kind: 'melee', reach: 2.2, dmg: 24, every: 1.1 }, summon: true },
  urso: { n: 'Urso de Prata', hp: 300, speed: 5.2, armor: 0.25, look: 'urso', weapon: { kind: 'melee', reach: 2, dmg: 30, every: 1.2 }, summon: true },
  sosia: { n: 'Sósia', hp: 1, speed: 5.5, armor: 0, look: 'sosia', summon: true, decoy: true },
  // invocações das trevas
  servo: { n: 'Servo de Cinzas', hp: 85, speed: 5, armor: 0.15, look: 'servo', weapon: { kind: 'melee', reach: 1.8, dmg: 14, every: 0.9 }, summon: true, resist: { fire: 0.7, frost: -0.2 } },
  colosso: { n: 'Colosso de Cinzas', hp: 700, speed: 3.6, armor: 0.35, look: 'colosso', weapon: { kind: 'melee', reach: 3, dmg: 40, every: 1.4, smash: true, burn: true }, summon: true, big: true, resist: { fire: 1, frost: -0.3 }, aura: 'fire' },
  caoNegro: { n: 'Cão das Sombras', hp: 80, speed: 8, armor: 0, look: 'caoNegro', weapon: { kind: 'melee', reach: 1.5, dmg: 13, every: 0.55, bleed: 2.5 }, summon: true, small: true, resist: { fire: 0.3 } },
  sombra: { n: 'Sombra Viva', hp: 150, speed: 5.2, armor: 0, look: 'sombra', mage: ['lacero', 'tormento', 'murchar', 'dreno', 'ossos'], mana: 999, keep: 14, summon: true, resist: { cut: 0.5, blunt: 0.5 } },
  espectro: { n: 'Espectro Faminto', hp: 160, speed: 5.4, armor: 0, look: 'espectro', weapon: { kind: 'melee', reach: 2, dmg: 16, every: 0.9, drain: 1, chill: 2 }, summon: true, resist: { cut: 0.6, blunt: 0.6, frost: 0.8 } },
  /* ---- a campanha do vilão (cem anos antes): quem defende o reino ---- */
  academico: { n: 'Mago da Academia', hp: 105, speed: 4.7, armor: 0, look: 'academico', mage: ['atordoar', 'desarmar', 'faisca', 'escudo', 'luz', 'gelo'], mana: 160, keep: 15, resist: { magic: 0.1 }, xp: 70 },
  brites: { n: 'Capitã Brites', hp: 640, speed: 4.8, armor: 0.4, shield: 0.5, look: 'brites', weapon: { kind: 'melee', reach: 2.2, dmg: 24, every: 0.95 }, boss: true, xp: 320 },
  godino: { n: 'Barão Godino', hp: 780, speed: 4.1, armor: 0.45, shield: 0.4, look: 'barao', weapon: { kind: 'melee', reach: 2.4, dmg: 27, every: 1.1 }, boss: true, xp: 420 },
  rodrigo: { n: 'Dom Rodrigo, o Campeão do Rei', hp: 1150, speed: 4.5, armor: 0.55, shield: 0.7, look: 'rodrigo', weapon: { kind: 'melee', reach: 2.6, dmg: 33, every: 1.15 }, resist: { shock: -0.2 }, boss: true, xp: 620 },
  ambrosio: { n: 'Arquimago Ambrósio', hp: 1350, speed: 4.8, armor: 0, look: 'ambrosio', mage: ['desarmar', 'atordoar', 'luz', 'centelha', 'gelo', 'barreira', 'reflexo', 'passo', 'banir', 'torrente', 'raizes'], mana: 999, keep: 20, boss: true, resist: { magic: 0.2 }, xp: 900 },
  ines: { n: 'Dona Inês, a Arquimaga da Corte', hp: 1250, speed: 5, armor: 0, look: 'ines', mage: ['bola', 'centelha', 'trovao', 'desarmar', 'gelo', 'barreira', 'passo', 'nevasca', 'luz'], mana: 999, keep: 22, boss: true, resist: { fire: 0.3 }, xp: 900 },
  alaricoJovem: { n: 'Alarico, o aluno', hp: 1500, speed: 5.3, armor: 0, look: 'alaricoJovem', mage: ['desarmar', 'atordoar', 'luz', 'cruzado', 'gelo', 'torrente', 'barreira', 'reflexo', 'passo', 'maremoto', 'banir'], mana: 999, keep: 18, boss: true, resist: { frost: 0.3 }, xp: 1200 }
};
localize(Object.values(CREATURES), ['n']);
for (const [id, c] of Object.entries(CREATURES)) c.id = id;

/** Bruxos (o jogador e os bots das arenas). */
export const WIZARD = { hp: 100, mana: 100, manaRegen: 11, speed: 4.8, sprint: 7.4, jump: 7.4 };

/**
 * O corpo de Tenébrio (a campanha do vilão): anos de feitiços no próprio corpo. Multiplica a vida (hp), a
 * mana, a volta da mana (regen), a cura natural (heal), a força das magias (power), a velocidade e o pulo;
 * corta o dano que leva (taken), as recargas (cd); os efeitos ruins passam `shake` vezes mais rápido; e
 * quem cai perto dele faz os outros fugirem (chance `dread`).
 */
export const DARK_BODY = { hp: 3, mana: 2, regen: 2, heal: 4, power: 1.3, taken: 0.55, cd: 0.7, speed: 1.15, jump: 1.25, shake: 2, dread: 0.4 };

export const BOT_NAMES = ['Merlinda', 'Aldebrando', 'Isolda', 'Gaspar', 'Briolanja', 'Teobaldo', 'Morgélia', 'Fradique', 'Urraca', 'Bartolomeu', 'Leonor', 'Tristão'];

/** Dificuldade dos bots e dos inimigos: mira, reação e o quanto de dano levam/causam. */
export const DIFFICULTY = {
  facil: { n: 'Fácil', aim: 0.16, react: 0.9, dmgTaken: 1.25, dmgDone: 0.6, spells: 0.55 },
  normal: { n: 'Normal', aim: 0.09, react: 0.55, dmgTaken: 1, dmgDone: 0.85, spells: 0.8 },
  dificil: { n: 'Difícil', aim: 0.05, react: 0.32, dmgTaken: 0.85, dmgDone: 1, spells: 1 },
  lendario: { n: 'Lendário', aim: 0.025, react: 0.2, dmgTaken: 0.7, dmgDone: 1.2, spells: 1.15 }
};
localize(Object.values(DIFFICULTY), ['n']);
export const DIFFICULTY_IDS = Object.keys(DIFFICULTY);
