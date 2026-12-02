/**
 * Nomes e marcos: as camadas da neve (pela profundidade cavada), as regiões do continente (modo Infinito)
 * e as áreas de cada mapa (modos de mapa). Chegar numa camada ou região pela primeira vez, ou limpar uma
 * área inteira, é um marco: aparece um letreiro e o caixa ganha um prêmio (segundos da renda atual).
 */
import { hash2 } from '../core/noise.js';
import { t, localize } from '../i18n.js';

/** Camadas da neve por profundidade (m abaixo da superfície original). col = cor das paredes do buraco. */
export const LAYERS = [
  { n: 'Neve fresca', d: 0, col: [0.97, 0.98, 1], secs: 0 },
  { n: 'Neve compactada', d: 1.5, col: [0.9, 0.93, 0.99], secs: 20 },
  { n: 'Neve antiga', d: 6, col: [0.87, 0.85, 0.98], secs: 40 },
  { n: 'Firn', d: 25, col: [0.8, 0.9, 0.97], secs: 70 },
  { n: 'Gelo azul', d: 80, col: [0.58, 0.8, 0.98], secs: 110 },
  { n: 'Gelo milenar', d: 300, col: [0.4, 0.64, 0.94], secs: 180 }
];
localize(LAYERS);
export const layerAt = depth => {
  let i = 0;
  while (i < LAYERS.length - 1 && depth >= LAYERS[i + 1].d) i++;
  return i;
};

/* ---------- regiões do continente (Infinito) ---------- */
export const PLACES = ['Vale', 'Planície', 'Colinas', 'Dunas', 'Campos', 'Bosque', 'Lagos', 'Serra', 'Desfiladeiro', 'Chapada', 'Baixada', 'Cordilheira', 'Pradaria', 'Enseada'];
export const OF = [
  'do Vento Norte',
  'das Raposas',
  'do Urso Branco',
  'de Cristal',
  'do Silêncio',
  'das Auroras',
  'dos Pinheiros',
  'da Lua',
  'do Eco',
  'dos Mamutes',
  'da Neblina',
  'do Trenó Perdido',
  'das Corujas',
  'do Lobo Cinzento',
  'dos Bonecos',
  'da Estrela Polar',
  'do Gelo Fino',
  'das Renas'
];
/** Tamanho das regiões (m). */
export const REGION = 2600;
/** Região do ponto (x, z) do continente: { key, n }. */
export function regionAt(x, z, half) {
  const d = Math.hypot(x, z);
  if (d < 160) return { key: 'base', n: t('Base') };
  if (d < 900) return { key: 'arredores', n: t('Arredores da base') };
  if (Math.max(Math.abs(x), Math.abs(z)) > half * 0.96) return { key: 'muralha', n: t('Muralha de Gelo') };
  // a semente mais perto (Voronoi em células de REGION metros)
  const ci = Math.floor(x / REGION),
    cj = Math.floor(z / REGION);
  let best = null,
    bd = Infinity;
  for (let j = cj - 1; j <= cj + 1; j++)
    for (let i = ci - 1; i <= ci + 1; i++) {
      const sx = (i + 0.15 + 0.7 * hash2(i * 3 + 1, j * 5 - 2)) * REGION,
        sz = (j + 0.15 + 0.7 * hash2(i * 7 - 3, j * 2 + 9)) * REGION,
        dd = (sx - x) ** 2 + (sz - z) ** 2;
      if (dd < bd) {
        bd = dd;
        best = [i, j];
      }
    }
  const [i, j] = best;
  const place = PLACES[Math.floor(hash2(i + 11, j - 7) * PLACES.length)],
    of = OF[Math.floor(hash2(i - 5, j + 13) * OF.length)];
  return { key: i + ',' + j, n: t('{place} {of}', { place: t(place), of: t(of) }) };
}

/* ---------- áreas de cada mapa (4 por mapa) ---------- */
/** Ordem: [perto à esquerda, perto à direita, fundo à esquerda, fundo à direita] — ou, em mapas compridos,
    quatro faixas da fábrica até o fundo. */
export const ZONES = {
  quintal: ['Canteiro', 'Balanço', 'Varal', 'Casinha do cachorro'],
  escola: ['Entrada', 'Parquinho', 'Quadra', 'Fundos da escola'],
  rua: ['Esquina', 'Feira', 'Meio da rua', 'Frente do mercado'],
  praca: ['Jardim oeste', 'Jardim leste', 'Coreto', 'Frente da igreja'],
  campo: ['Lateral esquerda', 'Lateral direita', 'Grande área', 'Meio-campo'],
  porto: ['Estacionamento A', 'Estacionamento B', 'Cais', 'Doca'],
  vale: ['Margem do rio', 'Pinheiral', 'Ponte velha', 'Encosta'],
  lago: ['Praia', 'Píer', 'Meio do lago', 'Margem norte'],
  planicie: ['Estrada de terra', 'Campo aberto', 'Celeiro', 'Turbinas'],
  geleira: ['Estação', 'Fendas', 'Seracs', 'Coração da geleira']
};
/* nomes das áreas no idioma da página */
for (const theme of Object.keys(ZONES)) ZONES[theme] = ZONES[theme].map(name => t(name));
