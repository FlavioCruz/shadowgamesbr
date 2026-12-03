/**
 * Os inimigos da história e a dificuldade dos bots.
 *
 * kind: soldier (anda e pula como um soldado, com a navegação dos bots), drone (voa), crawler (corre e
 * morde), turret (fixa), prop (alvo parado: extrator, conduto, a nave a proteger) e os chefes
 * (drill = o Escavador, core = a Matriarca; a Capitã Rasga é um soldier com boss: true).
 * faction: brigada (time do jogador), xarn ou pirata; Xarn e piratas também brigam entre si.
 * mech: máquina (a granada de pulso tira o triplo).
 */
import { localize } from '../i18n.js';

export const FACTION_TEAM = { brigada: 0, xarn: 2, pirata: 3 };

export const ENEMIES = {
  lamina: { n: 'Lâmina Xarn', kind: 'soldier', faction: 'xarn', hp: 60, speed: 205, jump: 655, move: 'single', weapon: 'x_rifle', look: 'lamina', xp: 25 },
  guarda: { n: 'Guarda Xarn', kind: 'soldier', faction: 'xarn', hp: 170, speed: 175, jump: 655, move: 'single', weapon: 'x_shotgun', look: 'guarda', w: 28, h: 52, xp: 45 },
  zangao: { n: 'Zangão', kind: 'drone', faction: 'xarn', hp: 32, speed: 175, weapon: 'x_drone', look: 'zangao', mech: true, w: 30, h: 26, xp: 20 },
  rastejador: { n: 'Rastejador', kind: 'crawler', faction: 'xarn', hp: 40, speed: 290, jump: 600, bite: 16, look: 'rastejador', w: 34, h: 24, xp: 20 },
  espinho: { n: 'Espinho', kind: 'turret', faction: 'xarn', hp: 110, weapon: 'x_turret', look: 'espinho', mech: true, w: 30, h: 26, xp: 30 },
  pirata: { n: 'Pirata', kind: 'soldier', faction: 'pirata', hp: 70, speed: 215, jump: 655, move: 'single', weapon: 'p_smg', look: 'pirata', xp: 25 },
  pirata_pesado: { n: 'Pirata pesado', kind: 'soldier', faction: 'pirata', hp: 130, speed: 180, jump: 655, move: 'single', weapon: 'p_rocket', look: 'pirata_pesado', w: 26, h: 50, xp: 40 },
  extrator: { n: 'Extrator Xarn', kind: 'prop', faction: 'xarn', hp: 450, look: 'extrator', mech: true, w: 70, h: 92, xp: 60 },
  conduto: { n: 'Conduto de energia', kind: 'prop', faction: 'xarn', hp: 550, look: 'conduto', mech: true, w: 54, h: 112, xp: 60 },
  nave_resgate: { n: 'Nave de resgate', kind: 'prop', faction: 'brigada', hp: 900, look: 'nave_resgate', w: 160, h: 72, xp: 0 },
  escavador: { n: 'O Escavador', kind: 'drill', faction: 'xarn', hp: 2200, speed: 150, look: 'escavador', mech: true, boss: true, w: 176, h: 112, xp: 400 },
  rasga: { n: 'Capitã Rasga', kind: 'soldier', faction: 'pirata', hp: 1100, speed: 255, jump: 650, move: 'jet', weapon: 'b_rasga', weapon2: 'b_rasga_rocket', look: 'rasga', boss: true, xp: 400 },
  matriarca: { n: 'A Matriarca', kind: 'core', faction: 'xarn', hp: 3400, look: 'matriarca', boss: true, mech: true, w: 150, h: 150, xp: 600 }
};

/** Dificuldade dos bots (e dos soldados inimigos da história, que usam o nível "soldado"). */
export const DIFFICULTY = {
  recruta: { n: 'Recruta', reaction: 0.6, aimErr: 0.14, turn: 5, grenade: 0.12, xp: 0.6 },
  soldado: { n: 'Soldado', reaction: 0.38, aimErr: 0.08, turn: 8, grenade: 0.25, xp: 1 },
  veterano: { n: 'Veterano', reaction: 0.24, aimErr: 0.045, turn: 12, grenade: 0.4, xp: 1.3 },
  elite: { n: 'Elite', reaction: 0.15, aimErr: 0.022, turn: 18, grenade: 0.55, xp: 1.6 }
};
export const DIFFICULTY_IDS = Object.keys(DIFFICULTY);

/** Nomes dos bots. */
export const BOT_NAMES = ['Cobra', 'Faro', 'Tornado', 'Pixel', 'Ruivo', 'Zica', 'Neblina', 'Sabiá', 'Trovão', 'Gaivota', 'Vulto', 'Lince', 'Tatu', 'Jaguar', 'Mosca', 'Coral'];

localize(ENEMIES);
localize(DIFFICULTY);
