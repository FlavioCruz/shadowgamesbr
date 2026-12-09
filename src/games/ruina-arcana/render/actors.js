/**
 * Os bonecos: montados com caixas (o mesmo jeito de bloco do mundo), com pernas, braços, cabeça e o que
 * cada um leva — o chapéu pontudo e a varinha do bruxo, a armadura e o escudo do cavaleiro, o capuz do
 * ladrão, o arco do arqueiro. Animação por código: andar, conjurar, golpear, levar dano, cair.
 */
import * as THREE from 'three';

const mats = new Map();
const mat = (color, extra = {}) => {
  const key = color + JSON.stringify(extra);
  if (!mats.has(key)) mats.set(key, new THREE.MeshPhongMaterial({ color, shininess: 8, specular: 0x111111, ...extra }));
  return mats.get(key);
};
const box = (w, h, d, color, x = 0, y = 0, z = 0, extra) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, extra));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
};
const pivot = (x, y, z, ...kids) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  for (const k of kids) g.add(k);
  return g;
};

export const ROBES = [0x3b3f9a, 0x8a2d3a, 0x2d6a4a, 0x5a3a8a, 0x8a6a2a, 0x2a6a8a, 0x6a2a6a, 0x3a3a3a];
export const TEAM_ROBES = [0x2f62c8, 0xc8452f];
const SKIN = [0xe8b896, 0xc98e6a, 0x9a6a48, 0xf2cfae];

/* aparência de cada tipo: cores e acessórios */
const LOOKS = {
  ladrao: { tunic: 0x5a4a38, legs: 0x3a3028, hood: 0x3a342c, weapon: 'adaga' },
  arqueiro: { tunic: 0x4a6a3a, legs: 0x4a3a28, hood: 0x3a5230, weapon: 'arco' },
  guerreiro: { tunic: 0x7a5a3a, legs: 0x4a3a2a, helm: 0x7a7a80, weapon: 'machado', beard: 0x6a4a2a },
  cavaleiro: { tunic: 0xa8acb4, legs: 0x8a8e96, helm: 0xb8bcc4, plate: true, weapon: 'espada', shield: 0x2f4a8a, tabard: 0x2f4a8a },
  besteiro: { tunic: 0x8a8e96, legs: 0x5a5048, helm: 0x9a9ea6, weapon: 'besta', tabard: 0x7a2a2a },
  mago: { robe: 0x4a4a52, hat: 0x2a2a30, trim: 0xb070ff, weapon: 'varinha' },
  chefeLadrao: { tunic: 0x3a2a22, legs: 0x2a2018, hood: 0x1a1612, weapon: 'adaga', scale: 1.15, cape: 0x6a1a1a },
  barao: { tunic: 0x6a2a2a, legs: 0x3a2a2a, helm: 0xd0a040, plate: true, weapon: 'espada', shield: 0x8a2a2a, scale: 1.2, cape: 0x8a1a1a },
  graomestre: { tunic: 0xd8dce4, legs: 0xb8bcc4, helm: 0xe8ecf4, plate: true, weapon: 'martelo', shield: 0xe0c050, scale: 1.3, cape: 0xf0f0f0, tabard: 0xc8a030 },
  lia: { tunic: 0x7a4a2e, legs: 0x3a3028, tabard: 0x4a3426, hood: 0xb0502a, weapon: 'malho' },
  nadia: { tunic: 0x3a6a8a, legs: 0x4a3a2a, hood: 0x24485a, weapon: 'remo', cape: 0x2a4a5a },
  arqueiroEsp: { tunic: 0x9fd0ff, legs: 0x7aa8d8, hood: 0xbfe4ff, weapon: 'arco', ghost: true },
  cavaleiroEsp: { tunic: 0xc8c0ff, legs: 0xa8a0e0, helm: 0xe0d8ff, plate: true, weapon: 'espada', shield: 0x8a7ad8, ghost: true },
  urso: { quad: true, color: 0xb0f0a0, glow: true, scale: 1.5 },
  aldeao: { tunic: 0x8a6a3a, legs: 0x5a4a32, beard: 0x5a4028, straw: 0xd8c070, weapon: 'forcado' },
  aldea: { tunic: 0xa05a4a, legs: 0x6a4a3a, hood: 0xe8dcc0, weapon: 'cesto' },
  cinzento: { tunic: 0x4a4a50, legs: 0x2a2a30, hood: 0x6a6a70, weapon: 'espada', tabard: 0x2a2a2e, cape: 0x3a3a40 },
  corvina: { robe: 0x14262a, hat: 0x0a1416, trim: 0x40e0c0, weapon: 'cajado', scale: 1.1, cape: 0x0a1a1e },
  arauto: { golem: true, color: 0x4a4448, glow: true },
  arquimaga: { robe: 0x1a1a24, hat: 0x0e0e14, trim: 0xff3a6a, weapon: 'cajado', scale: 1.15, cape: 0x3a0a1a },
  lobo: { quad: true, color: 0x9fd0ff, glow: true },
  golem: { golem: true, color: 0x8a8a92 },
  elemental: { golem: true, color: 0xff6a20, glow: true },
  sosia: { wizard: true, ghost: true },
  // as trevas e a campanha do vilão
  servo: { tunic: 0x5a5658, legs: 0x34303a, hood: 0x7a7478, weapon: 'adaga', cape: 0x2a2628 },
  colosso: { golem: true, color: 0x5a3a32, glow: true },
  caoNegro: { quad: true, color: 0x1c1820, glow: 0x5a0a14, scale: 1.15 },
  sombra: { wizard: true, ghost: 0x12061c },
  espectro: { tunic: 0x1c1c26, legs: 0x101018, hood: 0x0c0c12, cape: 0x16161e, weapon: 'adaga', ghost: 0x2a3a5a, scale: 1.1 },
  academico: { robe: 0x24346a, hat: 0x16224a, trim: 0xffd870, weapon: 'varinha' },
  brites: { tunic: 0x2f4a8a, legs: 0x8a8e96, helm: 0xb8bcc4, plate: true, weapon: 'espada', shield: 0x2f4a8a, tabard: 0x2f4a8a, scale: 1.15, cape: 0x1a2a5a },
  rodrigo: { tunic: 0xd0a040, legs: 0xb8bcc4, helm: 0xe8d090, plate: true, weapon: 'martelo', shield: 0x2f4a8a, scale: 1.3, cape: 0x2f4a8a, tabard: 0xd0a040 },
  ambrosio: { robe: 0xe8e2d4, hat: 0xd0c8b4, trim: 0xffd060, weapon: 'cajado', scale: 1.15, cape: 0x8a7a50 },
  ines: { robe: 0x6a1a2a, hat: 0x3a0a14, trim: 0xffd060, weapon: 'cajado', scale: 1.1, cape: 0xd0a040 },
  alaricoJovem: { robe: 0x3a2a5a, hat: 0x2a1a40, trim: 0xc9a7ff, weapon: 'varinha', scale: 1.05, cape: 0x2a1a40 },
  catapulta: { siege: 'catapult' },
  ariete: { siege: 'ram' }
};

function humanoid(look, robeColor, skin) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const parts = {};
  const tunic = look.robe ?? look.tunic ?? robeColor;
  const legsColor = look.legs ?? 0x3a3a44;
  // pernas
  parts.legL = pivot(-0.13, 0.86, 0, box(0.2, 0.84, 0.22, legsColor, 0, -0.42, 0), box(0.22, 0.14, 0.3, 0x3a2a1e, 0, -0.8, -0.04));
  parts.legR = pivot(0.13, 0.86, 0, box(0.2, 0.84, 0.22, legsColor, 0, -0.42, 0), box(0.22, 0.14, 0.3, 0x3a2a1e, 0, -0.8, -0.04));
  body.add(parts.legL, parts.legR);
  // tronco (bruxo: manto que desce até o joelho)
  const torso = new THREE.Group();
  torso.position.y = 0.86;
  body.add(torso);
  parts.torso = torso;
  if (look.robe != null || look.wizard) {
    torso.add(box(0.52, 0.66, 0.32, tunic, 0, 0.33, 0));
    torso.add(box(0.6, 0.5, 0.38, tunic, 0, -0.18, 0));
    torso.add(box(0.54, 0.08, 0.34, look.trim ?? 0xd8b850, 0, 0.02, 0));
  } else {
    torso.add(box(0.5, 0.68, 0.3, tunic, 0, 0.34, 0));
    if (look.plate) torso.add(box(0.54, 0.4, 0.34, look.tunic, 0, 0.46, 0, { shininess: 60, specular: 0x666666 }));
    if (look.tabard) torso.add(box(0.36, 0.7, 0.32, look.tabard, 0, 0.2, -0.01));
    torso.add(box(0.52, 0.08, 0.32, 0x3a2a1a, 0, 0.04, 0));
  }
  if (look.cape) torso.add(box(0.5, 1.0, 0.06, look.cape, 0, 0.1, 0.19));
  // cabeça
  const head = pivot(0, 0.72, 0, box(0.3, 0.3, 0.3, skin, 0, 0.15, 0));
  torso.add(head);
  parts.head = head;
  head.add(box(0.06, 0.05, 0.02, 0x1a1a1a, -0.07, 0.18, -0.155), box(0.06, 0.05, 0.02, 0x1a1a1a, 0.07, 0.18, -0.155));
  if (look.beard) head.add(box(0.26, 0.14, 0.06, look.beard, 0, 0.04, -0.16));
  if (look.robe != null || look.wizard) {
    // chapéu pontudo, com a ponta caída
    const hat = look.hat ?? tunic;
    head.add(box(0.5, 0.05, 0.5, hat, 0, 0.32, 0));
    head.add(box(0.3, 0.2, 0.3, hat, 0, 0.44, 0));
    head.add(box(0.2, 0.2, 0.2, hat, 0, 0.62, 0.02));
    const tip = pivot(0, 0.72, 0.04, box(0.12, 0.2, 0.12, hat, 0, 0.08, 0.02));
    tip.rotation.x = 0.5;
    head.add(tip);
    head.add(box(0.31, 0.05, 0.31, look.trim ?? 0xd8b850, 0, 0.36, 0));
    if (!look.robe) head.add(box(0.24, 0.18, 0.06, 0xd8d8d8, 0, 0.02, -0.16));
  } else if (look.hood) {
    head.add(box(0.36, 0.2, 0.36, look.hood, 0, 0.26, 0.02));
    head.add(box(0.36, 0.3, 0.08, look.hood, 0, 0.12, 0.17));
    head.add(box(0.34, 0.1, 0.06, look.hood, 0, 0.05, -0.16));
  } else if (look.straw) {
    head.add(box(0.62, 0.04, 0.62, look.straw, 0, 0.31, 0));
    head.add(box(0.32, 0.14, 0.32, look.straw, 0, 0.38, 0));
    head.add(box(0.33, 0.04, 0.33, 0x8a3a2a, 0, 0.34, 0));
  } else if (look.helm) {
    head.add(box(0.36, 0.22, 0.36, look.helm, 0, 0.24, 0, { shininess: 70, specular: 0x777777 }));
    if (look.plate) head.add(box(0.34, 0.12, 0.04, look.helm, 0, 0.12, -0.17, { shininess: 70, specular: 0x777777 }), box(0.28, 0.03, 0.02, 0x111111, 0, 0.16, -0.19));
  }
  // braços (pivô no ombro)
  const arm = side => {
    const a = pivot(side * 0.33, 0.62, 0, box(0.16, 0.62, 0.18, look.plate ? look.tunic : tunic, 0, -0.28, 0), box(0.14, 0.12, 0.14, skin, 0, -0.62, 0));
    torso.add(a);
    return a;
  };
  parts.armL = arm(-1);
  parts.armR = arm(1);
  // na mão direita
  const hand = new THREE.Group();
  hand.position.set(0, -0.64, 0);
  parts.armR.add(hand);
  parts.hand = hand;
  const w = look.weapon || 'varinha';
  if (w === 'varinha') {
    hand.add(box(0.04, 0.04, 0.42, 0x4a2e1a, 0, 0, -0.18));
    const tip = box(0.06, 0.06, 0.06, 0xffffff, 0, 0, -0.4, { emissive: 0x8a7aff });
    hand.add(tip);
    parts.tip = tip;
  } else if (w === 'cajado') {
    hand.add(box(0.06, 1.6, 0.06, 0x2a1a12, 0, 0.2, 0));
    const tip = box(0.14, 0.14, 0.14, 0xff3a6a, 0, 1.02, 0, { emissive: 0xff1a4a });
    hand.add(tip);
    parts.tip = tip;
  } else if (w === 'espada') hand.add(box(0.06, 0.06, 0.18, 0x3a2a1a, 0, 0, 0), box(0.24, 0.04, 0.05, 0x8a8a90, 0, 0, -0.1), box(0.06, 0.03, 0.8, 0xd0d4dc, 0, 0, -0.5, { shininess: 90, specular: 0x999999 }));
  else if (w === 'machado') hand.add(box(0.05, 0.05, 0.9, 0x5a3a22, 0, 0, -0.3), box(0.04, 0.28, 0.22, 0x9a9ea6, 0, 0.08, -0.72));
  else if (w === 'martelo') hand.add(box(0.06, 0.06, 1.1, 0x4a3a2a, 0, 0, -0.4), box(0.3, 0.3, 0.42, 0xc8a030, 0, 0, -0.95));
  else if (w === 'malho') hand.add(box(0.05, 0.05, 0.55, 0x6a4a2a, 0, 0, -0.2), box(0.14, 0.14, 0.26, 0x5a5e66, 0, 0, -0.5, { shininess: 60, specular: 0x555555 }));
  else if (w === 'remo') hand.add(box(0.05, 0.05, 1.6, 0x8a6a3a, 0, 0, -0.5), box(0.04, 0.22, 0.42, 0x8a6a3a, 0, 0, -1.4));
  else if (w === 'forcado') hand.add(box(0.05, 0.05, 1.3, 0x7a5a32, 0, 0, -0.35), box(0.26, 0.04, 0.04, 0x8a8e96, 0, 0, -1.0), box(0.03, 0.03, 0.26, 0x8a8e96, -0.11, 0, -1.13), box(0.03, 0.03, 0.26, 0x8a8e96, 0, 0, -1.13), box(0.03, 0.03, 0.26, 0x8a8e96, 0.11, 0, -1.13));
  else if (w === 'cesto') hand.add(box(0.34, 0.22, 0.26, 0xb08a50, 0, -0.14, -0.08), box(0.3, 0.06, 0.22, 0xc8463a, 0, -0.01, -0.08));
  else if (w === 'adaga') hand.add(box(0.04, 0.03, 0.38, 0xc8ccd4, 0, 0, -0.22));
  else if (w === 'arco') {
    const bow = new THREE.Group();
    bow.add(box(0.04, 1.2, 0.05, 0x6a4a2a, 0, 0, 0), box(0.04, 0.3, 0.05, 0x6a4a2a, 0, 0.62, 0.1), box(0.04, 0.3, 0.05, 0x6a4a2a, 0, -0.62, 0.1), box(0.01, 1.4, 0.01, 0xdddddd, 0, 0, 0.2));
    bow.rotation.x = Math.PI / 2;
    hand.add(bow);
  } else if (w === 'besta') hand.add(box(0.1, 0.1, 0.7, 0x4a3a2a, 0, 0, -0.2), box(0.7, 0.05, 0.06, 0x6a6a70, 0, 0, -0.45));
  if (look.shield) {
    const sh = box(0.08, 0.7, 0.56, look.shield, -0.12, -0.42, -0.05);
    sh.add(box(0.02, 0.5, 0.1, 0xd8c060, -0.05, 0, 0));
    parts.armL.add(sh);
  }
  const s = look.scale ?? 1;
  g.scale.setScalar(s);
  return { group: g, body, parts };
}

function quadruped(look) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const extra = look.glow ? { emissive: typeof look.glow === 'number' ? look.glow : 0x2a6aaa, transparent: true, opacity: 0.85 } : {};
  const c = look.color;
  body.add(box(0.36, 0.34, 0.9, c, 0, 0.62, 0, extra));
  const head = pivot(0, 0.78, -0.5, box(0.3, 0.28, 0.32, c, 0, 0, -0.08, extra), box(0.16, 0.14, 0.2, c, 0, -0.04, -0.3, extra), box(0.07, 0.12, 0.06, c, -0.09, 0.18, -0.02, extra), box(0.07, 0.12, 0.06, c, 0.09, 0.18, -0.02, extra));
  body.add(head);
  const tail = pivot(0, 0.72, 0.45, box(0.1, 0.1, 0.4, c, 0, 0.05, 0.18, extra));
  tail.rotation.x = -0.5;
  body.add(tail);
  const leg = (x, z) => {
    const l = pivot(x, 0.5, z, box(0.12, 0.5, 0.12, c, 0, -0.25, 0, extra));
    body.add(l);
    return l;
  };
  const parts = { legFL: leg(-0.13, -0.32), legFR: leg(0.13, -0.32), legBL: leg(-0.13, 0.32), legBR: leg(0.13, 0.32), head };
  return { group: g, body, parts, quad: true };
}

function golem(look) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const extra = look.glow ? { emissive: 0xaa3a08 } : {};
  const c = look.color;
  const dark = look.glow ? 0x8a2a08 : 0x6a6a72;
  const parts = {};
  parts.legL = pivot(-0.32, 1.1, 0, box(0.42, 1.1, 0.46, dark, 0, -0.55, 0, extra));
  parts.legR = pivot(0.32, 1.1, 0, box(0.42, 1.1, 0.46, dark, 0, -0.55, 0, extra));
  body.add(parts.legL, parts.legR);
  const torso = pivot(0, 1.1, 0, box(1.2, 1.0, 0.8, c, 0, 0.55, 0, extra), box(0.9, 0.3, 0.7, dark, 0, 0.05, 0, extra));
  body.add(torso);
  parts.torso = torso;
  const head = pivot(0, 1.1, -0.1, box(0.5, 0.42, 0.46, c, 0, 0.2, 0, extra), box(0.32, 0.06, 0.04, look.glow ? 0xffee88 : 0x7ad8ff, 0, 0.24, -0.24, { emissive: look.glow ? 0xffcc44 : 0x3aa8ff }));
  torso.add(head);
  parts.head = head;
  parts.armL = pivot(-0.78, 0.95, 0, box(0.4, 1.2, 0.44, c, 0, -0.55, 0, extra), box(0.5, 0.42, 0.5, dark, 0, -1.25, 0, extra));
  parts.armR = pivot(0.78, 0.95, 0, box(0.4, 1.2, 0.44, c, 0, -0.55, 0, extra), box(0.5, 0.42, 0.5, dark, 0, -1.25, 0, extra));
  torso.add(parts.armL, parts.armR);
  return { group: g, body, parts };
}

/* ---------------- o bruxo e o guarda-roupa ---------------- */
let mailTex = null;
/** Textura de anéis da cota de malha (desenhada uma vez). */
function mailTexture() {
  if (mailTex || typeof document === 'undefined') return mailTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d');
  x.fillStyle = '#8c939c';
  x.fillRect(0, 0, 32, 32);
  x.strokeStyle = '#4a5058';
  x.lineWidth = 1.4;
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 5; i++) {
      x.beginPath();
      x.arc(i * 8 + (j % 2) * 4, j * 8 + 4, 3.2, 0, Math.PI * 2);
      x.stroke();
    }
  mailTex = new THREE.CanvasTexture(c);
  mailTex.wrapS = mailTex.wrapT = THREE.RepeatWrapping;
  mailTex.repeat.set(2, 3);
  mailTex.magFilter = THREE.NearestFilter;
  return mailTex;
}
const STEEL = { shininess: 80, specular: 0x8a8a8a };
const mailMat = () => {
  const key = 'mail';
  if (!mats.has(key)) mats.set(key, new THREE.MeshPhongMaterial({ color: 0xc8ccd2, map: mailTexture(), shininess: 50, specular: 0x666666 }));
  return mats.get(key);
};
const mailBox = (w, h, d, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mailMat());
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
};
const LEATHER = 0x7a4e2a,
  DARK_LEATHER = 0x4e3220,
  PLATE = 0xc2c8d2,
  CLOTH = 0x3a3a44,
  GAMBESON = 0xd6c49a;

/** O bruxo vestido com as peças do guarda-roupa (outfit) e a cor do manto (robe). */
function wizardModel(outfit, robe, skin, trim = 0xd8b850) {
  const o = outfit || {};
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const parts = {};
  // pernas
  const leg = side => {
    const p = pivot(side * 0.13, 0.86, 0);
    const legs = o.legs || 'saia';
    if (legs === 'calca_couro') p.add(box(0.21, 0.84, 0.23, LEATHER, 0, -0.42, 0), box(0.23, 0.08, 0.25, DARK_LEATHER, 0, -0.12, 0));
    else if (legs === 'calca_malha') p.add(mailBox(0.22, 0.84, 0.24, 0, -0.42, 0));
    else if (legs === 'grevas') p.add(box(0.2, 0.84, 0.22, CLOTH, 0, -0.42, 0), box(0.24, 0.36, 0.26, PLATE, 0, -0.22, 0, STEEL), box(0.24, 0.34, 0.26, PLATE, 0, -0.6, 0, STEEL), box(0.2, 0.12, 0.08, 0xe0e4ea, 0, -0.42, -0.13, STEEL));
    else p.add(box(0.2, 0.84, 0.22, legs === 'saia' ? CLOTH : CLOTH, 0, -0.42, 0));
    const feet = o.feet || 'sapatos';
    if (feet === 'botas') p.add(box(0.24, 0.3, 0.32, DARK_LEATHER, 0, -0.72, -0.04));
    else if (feet === 'botas_malha') p.add(box(0.24, 0.3, 0.32, DARK_LEATHER, 0, -0.72, -0.04), mailBox(0.25, 0.12, 0.26, 0, -0.62, 0));
    else if (feet === 'escarpes') p.add(box(0.25, 0.22, 0.36, PLATE, 0, -0.76, -0.06, STEEL), box(0.25, 0.1, 0.12, 0xe0e4ea, 0, -0.68, -0.18, STEEL));
    else p.add(box(0.22, 0.14, 0.34, 0x2a1e18, 0, -0.8, -0.06), box(0.12, 0.08, 0.1, 0x2a1e18, 0, -0.76, -0.24));
    return p;
  };
  parts.legL = leg(-1);
  parts.legR = leg(1);
  body.add(parts.legL, parts.legR);
  // tronco
  const torso = new THREE.Group();
  torso.position.y = 0.86;
  body.add(torso);
  parts.torso = torso;
  const t = o.torso || 'manto';
  if (t === 'manto') {
    torso.add(box(0.52, 0.66, 0.32, robe, 0, 0.33, 0), box(0.6, 0.5, 0.38, robe, 0, -0.18, 0), box(0.54, 0.08, 0.34, trim, 0, 0.02, 0));
    torso.add(box(0.1, 0.62, 0.02, trim, 0, 0.31, -0.165));
  } else {
    // por baixo, a túnica na cor do manto; nas costas, a capa
    torso.add(box(0.5, 0.66, 0.3, robe, 0, 0.33, 0));
    torso.add(box(0.5, 0.95, 0.05, robe, 0, 0.12, 0.2));
    if (t === 'gambeson') {
      torso.add(box(0.55, 0.7, 0.35, GAMBESON, 0, 0.33, 0), box(0.58, 0.28, 0.37, GAMBESON, 0, -0.08, 0));
      for (const y of [0.12, 0.3, 0.48]) torso.add(box(0.56, 0.02, 0.36, 0xa8946a, 0, y, 0));
      for (const x of [-0.14, 0.14]) torso.add(box(0.02, 0.7, 0.36, 0xa8946a, x, 0.33, 0));
    } else if (t === 'couro') {
      torso.add(box(0.55, 0.68, 0.35, LEATHER, 0, 0.34, 0), box(0.58, 0.24, 0.37, DARK_LEATHER, 0, -0.06, 0), box(0.56, 0.07, 0.36, 0x2a1a10, 0, 0.06, 0), box(0.06, 0.06, 0.02, 0xd8b850, 0, 0.06, -0.19));
    } else if (t === 'cota') {
      torso.add(mailBox(0.56, 0.72, 0.36, 0, 0.33, 0), mailBox(0.6, 0.32, 0.38, 0, -0.1, 0), box(0.57, 0.07, 0.37, DARK_LEATHER, 0, 0.04, 0));
    } else if (t === 'brigantina') {
      torso.add(mailBox(0.6, 0.32, 0.38, 0, -0.1, 0), box(0.57, 0.62, 0.37, 0x6a2424, 0, 0.36, 0));
      for (let y = 0.12; y < 0.64; y += 0.1) for (const x of [-0.2, -0.07, 0.07, 0.2]) torso.add(box(0.03, 0.03, 0.02, 0xd8b850, x, y, -0.19));
    } else if (t === 'peitoral') {
      torso.add(mailBox(0.6, 0.3, 0.38, 0, -0.12, 0), box(0.58, 0.56, 0.4, PLATE, 0, 0.4, 0, STEEL), box(0.05, 0.5, 0.02, 0xe8ecf2, 0, 0.4, -0.205, STEEL));
      for (const y of [0.05, -0.05, -0.15]) torso.add(box(0.6 - (0.05 - y) * 0.3, 0.09, 0.4, PLATE, 0, y, 0, STEEL));
    }
  }
  // cabeça
  const head = pivot(0, 0.72, 0, box(0.3, 0.3, 0.3, skin, 0, 0.15, 0));
  torso.add(head);
  parts.head = head;
  head.add(box(0.06, 0.05, 0.02, 0x1a1a1a, -0.07, 0.18, -0.155), box(0.06, 0.05, 0.02, 0x1a1a1a, 0.07, 0.18, -0.155));
  const h = o.head || 'chapeu';
  if (h === 'chapeu') {
    head.add(box(0.5, 0.05, 0.5, robe, 0, 0.32, 0), box(0.3, 0.2, 0.3, robe, 0, 0.44, 0), box(0.2, 0.2, 0.2, robe, 0, 0.62, 0.02), box(0.31, 0.05, 0.31, trim, 0, 0.36, 0));
    const tip = pivot(0, 0.72, 0.04, box(0.12, 0.2, 0.12, robe, 0, 0.08, 0.02));
    tip.rotation.x = 0.5;
    head.add(tip);
    head.add(box(0.24, 0.18, 0.06, 0xd8d8d8, 0, 0.02, -0.16));
  } else if (h === 'capuz') {
    head.add(box(0.37, 0.2, 0.37, robe, 0, 0.26, 0.02), box(0.37, 0.32, 0.08, robe, 0, 0.12, 0.17), box(0.06, 0.32, 0.34, robe, -0.18, 0.12, 0), box(0.06, 0.32, 0.34, robe, 0.18, 0.12, 0), box(0.3, 0.3, 0.1, robe, 0, 0.0, 0.22));
  } else if (h === 'elmo_couro') {
    head.add(box(0.34, 0.14, 0.34, LEATHER, 0, 0.3, 0), box(0.36, 0.05, 0.36, DARK_LEATHER, 0, 0.24, 0), box(0.06, 0.2, 0.06, DARK_LEATHER, -0.16, 0.12, 0), box(0.06, 0.2, 0.06, DARK_LEATHER, 0.16, 0.12, 0));
  } else if (h === 'coifa') {
    head.add(mailBox(0.36, 0.16, 0.36, 0, 0.3, 0), mailBox(0.06, 0.32, 0.36, -0.18, 0.12, 0), mailBox(0.06, 0.32, 0.36, 0.18, 0.12, 0), mailBox(0.36, 0.3, 0.06, 0, 0.12, 0.17), mailBox(0.34, 0.1, 0.06, 0, -0.02, -0.15));
  } else if (h === 'elmo') {
    head.add(box(0.36, 0.18, 0.36, PLATE, 0, 0.3, 0, STEEL), box(0.3, 0.08, 0.3, PLATE, 0, 0.42, 0, STEEL), box(0.04, 0.16, 0.04, 0xe0e4ea, 0, 0.18, -0.18, STEEL), mailBox(0.36, 0.22, 0.06, 0, 0.1, 0.17));
  } else if (h === 'elmo_fechado') {
    head.add(box(0.38, 0.4, 0.38, PLATE, 0, 0.18, 0, STEEL), box(0.3, 0.03, 0.02, 0x111111, 0, 0.2, -0.195), box(0.02, 0.1, 0.02, 0x111111, 0, 0.1, -0.195), box(0.4, 0.04, 0.4, 0xd8b850, 0, 0.38, 0));
    for (let k = -2; k <= 2; k++) head.add(box(0.02, 0.02, 0.02, 0x222222, k * 0.04, 0.06, -0.195));
  }
  // braços
  const a = o.arms || 'mangas';
  const arm = side => {
    const p = pivot(side * 0.33, 0.62, 0);
    if (a === 'mangas') p.add(box(0.18, 0.62, 0.2, t === 'manto' ? robe : robe, 0, -0.28, 0), box(0.22, 0.16, 0.24, robe, 0, -0.52, 0));
    else if (a === 'luvas') p.add(box(0.17, 0.62, 0.19, t === 'manto' ? robe : GAMBESON, 0, -0.28, 0), box(0.19, 0.22, 0.21, LEATHER, 0, -0.46, 0));
    else if (a === 'bracais') p.add(mailBox(0.19, 0.62, 0.21, 0, -0.28, 0));
    else if (a === 'manoplas') p.add(box(0.17, 0.62, 0.19, CLOTH, 0, -0.28, 0), box(0.24, 0.18, 0.26, PLATE, 0, -0.02, 0, STEEL), box(0.2, 0.26, 0.22, PLATE, 0, -0.42, 0, STEEL));
    p.add(box(0.14, 0.12, 0.14, a === 'manoplas' ? PLATE : a === 'luvas' ? DARK_LEATHER : skin, 0, -0.62, 0, a === 'manoplas' ? STEEL : undefined));
    torso.add(p);
    return p;
  };
  parts.armL = arm(-1);
  parts.armR = arm(1);
  const hand = new THREE.Group();
  hand.position.set(0, -0.64, 0);
  parts.armR.add(hand);
  parts.hand = hand;
  hand.add(box(0.04, 0.04, 0.42, 0x4a2e1a, 0, 0, -0.18));
  const tip = box(0.06, 0.06, 0.06, 0xffffff, 0, 0, -0.4, { emissive: 0x8a7aff });
  hand.add(tip);
  parts.tip = tip;
  return { group: g, body, parts };
}

/** Máquinas de cerco: catapulta (braço que arremessa) e aríete (casinha de tábua com um tronco). */
function siegeEngine(look, team) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const wood = 0x8a5a32,
    dark = 0x4a2e1a,
    trim = team === 0 ? 0x2f62c8 : 0x8a2a2a;
  const parts = {};
  const wheel = (x, z) => body.add(box(0.22, 0.9, 0.9, dark, x, 0.45, z));
  if (look.siege === 'catapult') {
    body.add(box(1.8, 0.35, 3.2, wood, 0, 0.75, 0));
    for (const [x, z] of [
      [-1, -1.1],
      [1, -1.1],
      [-1, 1.1],
      [1, 1.1]
    ])
      wheel(x, z);
    body.add(box(0.25, 1.6, 0.25, wood, -0.7, 1.6, 0.4), box(0.25, 1.6, 0.25, wood, 0.7, 1.6, 0.4), box(1.6, 0.2, 0.25, dark, 0, 2.3, 0.4));
    body.add(box(1.85, 0.12, 0.4, trim, 0, 0.98, 1.4));
    const arm = pivot(0, 1.05, 0.9, box(0.22, 0.22, 3.2, dark, 0, 0, -1.4), box(0.7, 0.35, 0.7, wood, 0, 0.12, -3));
    arm.rotation.x = -0.35;
    body.add(arm);
    parts.arm = arm;
  } else {
    body.add(box(1.9, 0.3, 3.6, wood, 0, 0.65, 0));
    for (const [x, z] of [
      [-1, -1.2],
      [1, -1.2],
      [-1, 1.2],
      [1, 1.2]
    ])
      wheel(x, z);
    for (const [x, z] of [
      [-0.85, -1.5],
      [0.85, -1.5],
      [-0.85, 1.5],
      [0.85, 1.5]
    ])
      body.add(box(0.18, 1.9, 0.18, wood, x, 1.6, z));
    const roofL = box(1.3, 0.12, 3.8, 0xa97b4a, -0.5, 2.75, 0);
    roofL.rotation.z = 0.55;
    const roofR = box(1.3, 0.12, 3.8, 0xa97b4a, 0.5, 2.75, 0);
    roofR.rotation.z = -0.55;
    body.add(roofL, roofR, box(1.95, 0.1, 0.3, trim, 0, 2.5, -1.85));
    const log = new THREE.Group();
    log.position.set(0, 1.35, 0);
    log.add(box(0.42, 0.42, 4.2, 0x5a3a22, 0, 0, -0.3), box(0.5, 0.5, 0.4, 0x5a5a62, 0, 0, -2.45));
    body.add(log);
    parts.log = log;
  }
  return { group: g, body, parts, siege: look.siege };
}

/** Monta o boneco de um personagem. */
export function buildModel(a) {
  const skin = SKIN[a.id % SKIN.length];
  let m;
  if (a.kind === 'wizard') m = wizardModel(a.outfit, a.team >= 0 && a.team < 2 && a.teamColors ? TEAM_ROBES[a.team] : ROBES[(a.robe ?? a.id) % ROBES.length], skin);
  else {
    const look = LOOKS[a.def.look] || LOOKS.ladrao;
    if (look.siege) m = siegeEngine(look, a.team);
    else if (look.quad) {
      m = quadruped(look);
      if (look.scale) m.group.scale.setScalar(look.scale);
    }
    else if (look.golem) m = golem(look);
    else if (look.wizard) m = wizardModel(a.outfit, ROBES[(a.robe ?? 0) % ROBES.length], skin);
    else m = humanoid(a.team === 0 && !a.def.villager ? { ...look, tabard: 0x2f62c8, shield: look.shield && 0x2f62c8, hood: look.hood && 0x2f4a7a, cape: look.cape && 0x2f62c8 } : look, look.tunic, skin);
    // fantasma (e a cópia de sombra do Espelho Traidor): meio transparente, com brilho
    const ghost = a.shade ? 0x1a0a2a : look.ghost;
    if (ghost) {
      m.group.traverse(o => {
        if (o.isMesh) {
          o.material = o.material.clone();
          o.material.transparent = true;
          o.material.opacity = a.shade ? 0.7 : 0.55;
          o.material.emissive = new THREE.Color(typeof ghost === 'number' ? ghost : 0x5a3a8a);
          o.castShadow = false;
        }
      });
    }
  }
  m.group.userData.actor = a.id;
  return m;
}

/** Anima o boneco a partir do estado do personagem. */
export function poseModel(m, a, dt, time) {
  const g = m.group;
  g.position.set(a.x, a.y, a.z);
  // gira suave
  const target = a.yaw;
  let dy = target - g.rotation.y;
  while (dy > Math.PI) dy -= Math.PI * 2;
  while (dy < -Math.PI) dy += Math.PI * 2;
  g.rotation.y += dy * Math.min(1, dt * 14);
  const p = m.parts;
  const speed = Math.hypot(a.vx, a.vz);
  const walk = Math.sin(a.anim.walk * (m.quad ? 5 : 3.2)) * Math.min(1, speed / 3);
  if (!a.alive) {
    // cai de lado
    m.dead = Math.min(1, (m.dead || 0) + dt * 2.5);
    m.body.rotation.x = -m.dead * 1.45;
    m.body.position.y = 0.15 * m.dead;
    return;
  }
  m.dead = 0;
  m.body.rotation.x = 0;
  m.body.position.y = 0;
  if (m.siege) {
    const k = a.anim.swing || 0;
    if (p.arm) {
      // o braço sobe rápido (dispara) e volta devagar
      const t = 1.2 - k;
      p.arm.rotation.x = k <= 0 ? -0.35 : t < 0.3 ? -0.35 + (t / 0.3) * 1.9 : -0.35 + (k / 0.9) * 1.9;
    }
    if (p.log) {
      // o tronco vai para a frente (-z) e volta
      const t = 0.5 - k;
      p.log.position.z = k <= 0 ? 0 : t < 0.15 ? -(t / 0.15) * 0.8 : -0.8 * (k / 0.35);
    }
    return;
  }
  if (m.quad) {
    p.legFL.rotation.x = walk * 0.8;
    p.legBR.rotation.x = walk * 0.8;
    p.legFR.rotation.x = -walk * 0.8;
    p.legBL.rotation.x = -walk * 0.8;
    p.head.rotation.x = (a.anim.swing || 0) > 0 ? 0.4 : Math.sin(time * 3) * 0.05;
    return;
  }
  p.legL.rotation.x = walk * 0.7;
  p.legR.rotation.x = -walk * 0.7;
  p.armL.rotation.x = -walk * 0.5;
  p.armR.rotation.x = walk * 0.5;
  p.armL.rotation.z = 0;
  p.armR.rotation.z = 0;
  if (!a.onGround && a.vy > 1) {
    p.legL.rotation.x = 0.5;
    p.legR.rotation.x = -0.3;
  }
  const pitch = a.pitch || 0;
  if (a.kind === 'wizard' || a.def?.mage || a.def?.decoy) {
    // varinha apontada para a mira; conjurando, o braço estica
    const castK = (a.anim.cast || 0) > 0 ? 1 : a.channel ? 1 : 0.55;
    p.armR.rotation.x = Math.PI / 2 * castK + pitch * castK - (1 - castK) * 0.1 + walk * 0.2 * (1 - castK);
    if (a.channel) p.armL.rotation.x = Math.PI / 2 * 0.8 + pitch;
    p.head.rotation.x = -pitch * 0.5;
  } else if ((a.anim.swing || 0) > 0) {
    // golpe: braço sobe e desce
    const k = a.anim.swing;
    p.armR.rotation.x = k > 0.25 ? 2.6 : -0.6 + k * 4;
    if (p.torso) p.torso.rotation.y = (k > 0.25 ? 0.3 : -0.3) * (m.parts.legL ? 1 : 0);
  } else if (p.torso) p.torso.rotation.y = 0;
  if ((a.anim.hurt || 0) > 0 && p.torso) p.torso.rotation.x = -a.anim.hurt * 0.8;
  else if (p.torso) p.torso.rotation.x = 0;
  if ((a.anim.block || 0) > 0) p.armL.rotation.x = 1.4;
}

/** Um bruxo vestido para a vitrine do guarda-roupa (sem o personagem). */
export function previewModel(outfit, robeIndex) {
  return wizardModel(outfit, ROBES[robeIndex % ROBES.length], SKIN[0]);
}

export function disposeModel(m) {
  m.group.traverse(o => {
    if (o.isMesh) o.geometry.dispose();
  });
}
