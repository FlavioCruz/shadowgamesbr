/**
 * A população de cada cidade: um conjunto de pessoas sorteadas (corpo, origem, idade, pele, cabelo, roupa e a cor
 * dela) e gravadas em public/<jogo>/pessoas/ (NN.glb, NN.webp e pessoas.json, com a velocidade de cada clipe).
 *
 * Uso: node pipeline/pessoas/populacao.ts rio|porto [quantas]
 *
 * As origens seguem a cidade: o Rio pelo censo de 2022 (cerca de 45% brancos, 40% pardos, 14% pretos); o Porto
 * quase todo europeu, com alguns africanos, brasileiros e asiáticos. Os pardos têm a mistura das malhas e a pele
 * clara tingida a meio caminho.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { buildPerson, CLIPS, type Outfit, type PieceSpec } from './build.ts';

type Origin = 'europeia' | 'parda' | 'africana' | 'asiatica';
interface City {
  dir: string;
  origins: [Origin, number][];
}
const CITIES: Record<string, City> = {
  rio: {
    dir: 'public/cidade-maravilhosa/pessoas',
    origins: [
      ['europeia', 0.45],
      ['parda', 0.4],
      ['africana', 0.14],
      ['asiatica', 0.01]
    ]
  },
  porto: {
    dir: 'public/a-invicta/pessoas',
    origins: [
      ['europeia', 0.86],
      ['parda', 0.06],
      ['africana', 0.06],
      ['asiatica', 0.02]
    ]
  }
};

let seed = 12345;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const pick = <T>(l: T[]): T => l[Math.floor(rnd() * l.length)];

/** As cores das camisolas (tom, saturação e valor relativos ao tecido azul de origem). */
const COLORS: [number, number, number][] = [
  [0.0, 1.0, 0.85], // vermelho
  [0.6, 0.06, 1.7], // branco
  [0.6, 0.25, 0.3], // preto
  [0.6, 0.06, 1.05], // cinzento
  [0.14, 1.0, 1.35], // amarelo
  [0.33, 0.75, 0.75], // verde
  [0.63, 1.0, 0.55], // azul-escuro
  [0.92, 0.55, 1.35], // cor-de-rosa
  [0.07, 1.0, 1.2], // laranja
  [0.5, 0.9, 0.85], // azul-petróleo
  [0.07, 0.55, 0.55], // castanho
  [0.62, 1.0, 1.0] // o azul de origem
];

/** A roupa de cada sexo e as zonas da camisola na textura (para mudar a cor). */
const TOP_M = (box: [number, number, number, number][]) => box.map(b => ({ box: b }));
const MEN: { path: string; zones: { box: [number, number, number, number] }[] }[] = [
  { path: 'clothes/male_casualsuit01/male_casualsuit01', zones: [] },
  { path: 'clothes/male_casualsuit02/male_casualsuit02', zones: TOP_M([[0, 0, 1, 0.42], [0.85, 0.42, 1, 1]]) },
  { path: 'clothes/male_casualsuit03/male_casualsuit03', zones: [] },
  { path: 'clothes/male_casualsuit04/male_casualsuit04', zones: TOP_M([[0, 0, 1, 0.42]]) },
  { path: 'clothes/male_casualsuit05/male_casualsuit05', zones: [] },
  { path: 'clothes/male_casualsuit06/male_casualsuit06', zones: [] },
  { path: 'clothes/male_worksuit01/male_worksuit01', zones: [] },
  { path: 'clothes/male_elegantsuit01/male_elegantsuit01', zones: [] }
];
const WOMEN: typeof MEN = [
  { path: 'clothes/female_casualsuit01/female_casualsuit01', zones: TOP_M([[0, 0, 1, 0.42], [0.72, 0.55, 1, 0.9]]) },
  { path: 'clothes/female_casualsuit02/female_casualsuit02', zones: TOP_M([[0, 0, 1, 0.42], [0.72, 0.55, 1, 0.9]]) },
  { path: 'clothes/female_sportsuit01/female_sportsuit01', zones: TOP_M([[0, 0, 1, 0.45], [0.84, 0.75, 1, 1]]) },
  { path: 'clothes/female_elegantsuit01/female_elegantsuit01', zones: [] }
];
const HAIR_M = ['short01', 'short02', 'short03', 'short04'];
const HAIR_W = ['bob01', 'bob02', 'braid01', 'long01', 'ponytail01', 'short02'];
const SHOES = ['shoes01', 'shoes02', 'shoes03', 'shoes04', 'shoes05', 'shoes06'];

function person(o: Origin, male: boolean, child = false): Outfit & { label: string } {
  // a maior parte adulta (25 a 50 anos), alguns mais velhos; as crianças entre 9 e 12 anos (no MakeHuman 0,1875
  // são 11 anos e 0,5 são 25)
  const age = child ? 0.15 + rnd() * 0.06 : 0.5 + rnd() * rnd() * 0.45;
  const old = age > 0.78,
    mid = age > 0.62;
  const stage = old ? 'old' : mid ? 'middleage' : 'young';
  // a mistura das malhas e a pele
  let african = 0,
    asian = 0,
    caucasian = 1,
    skinRace = 'caucasian';
  let tint: [number, number, number] | undefined;
  if (o === 'africana') (african = 0.8 + rnd() * 0.2), (caucasian = 1 - african), (skinRace = 'african');
  else if (o === 'parda') {
    african = 0.35 + rnd() * 0.3;
    caucasian = 1 - african;
    skinRace = 'caucasian';
    const k = 0.5 + rnd() * 0.2;
    tint = [k + 0.1, k - 0.03, k - 0.12];
  } else if (o === 'asiatica') (asian = 0.85), (caucasian = 0.15), (skinRace = 'asian');
  const sex = male ? 'male' : 'female';
  const skin = `${stage}_${skinRace}_${sex}`;
  const clothes = pick(male ? MEN : WOMEN);
  const color = pick(COLORS);
  const hair = old && male && !child && rnd() < 0.45 ? null : o === 'africana' && rnd() < 0.5 ? 'afro01' : pick(male ? HAIR_M : HAIR_W);
  const shoes = pick(SHOES);
  const brow = pick(['eyebrow001', 'eyebrow002', 'eyebrow003', 'eyebrow006', 'eyebrow009', 'eyebrow010']);
  const eyes = o === 'europeia' && rnd() < 0.3 ? pick(['blue', 'green', 'grey', 'bluegreen']) : pick(['brown', 'brown', 'brownlight']);
  const pieces: PieceSpec[] = [
    { path: clothes.path, recolor: clothes.zones.map(z => ({ box: z.box, hsv: color })) },
    { path: `clothes/${shoes}/${shoes}` },
    ...(hair ? [{ path: `hair/${hair}/${hair}` }] : []),
    { path: `eyebrows/${brow}/${brow}` },
    { path: 'eyes/low-poly/low-poly', mat: `eyes/materials/${eyes}` }
  ];
  return {
    label: `${sex} ${o} ${child ? 'criança' : stage}`,
    macro: {
      gender: male ? 0.9 + rnd() * 0.1 : rnd() * 0.1,
      age,
      muscle: 0.35 + rnd() * 0.35,
      weight: child ? 0.35 + rnd() * 0.3 : 0.3 + rnd() * rnd() * 0.65 + (mid ? 0.08 : 0),
      height: child ? 0.35 + rnd() * 0.3 : 0.3 + rnd() * 0.45,
      proportions: 0.4 + rnd() * 0.3,
      african,
      asian,
      caucasian
    },
    body: male ? 'male_generic' : 'female_generic',
    skin,
    skinTint: tint,
    pieces,
    atlas: 1024,
    near: 0.5,
    far: 0.1
  };
}

const cityKey = process.argv[2];
const city = CITIES[cityKey];
if (!city) throw new Error('uso: node pipeline/pessoas/populacao.ts rio|porto [quantas]');
const N = Number(process.argv[3] ?? 16);
/** As crianças, a mais (depois dos adultos). */
const KIDS = Number(process.argv[4] ?? 2);
seed = cityKey === 'rio' ? 2022 : 1755;
mkdirSync(city.dir, { recursive: true });
const list: unknown[] = [];
let total = 0;
// as origens por quotas (o maior resto), não sorteadas uma a uma: com 16 pessoas o sorteio desviava-se da cidade
const T = N + KIDS;
const quota = city.origins.map(([o, w]) => ({ o, n: Math.floor(w * T), r: w * T - Math.floor(w * T) }));
for (let left = T - quota.reduce((s2, q) => s2 + q.n, 0); left > 0; left--) quota.sort((a, b) => b.r - a.r)[0].n++, (quota[0].r = -1);
const origins: Origin[] = quota.flatMap(q => Array<Origin>(q.n).fill(q.o));
for (let i = origins.length - 1; i > 0; i--) {
  const j = Math.floor(rnd() * (i + 1));
  [origins[i], origins[j]] = [origins[j], origins[i]];
}
for (let i = 0; i < T; i++) {
  const male = i % 2 === 0;
  const o = origins[i];
  const child = i >= N;
  const p = person(o, male, child);
  const name = String(i).padStart(2, '0');
  const r = buildPerson(p, CLIPS, `${city.dir}/${name}`);
  total += r.size;
  list.push({ file: name, label: p.label, male, child, verts: r.verts });
  console.log(`${name} ${p.label}: ${r.verts[0]} + ${r.verts[1]} vértices, ${(r.size / 1024).toFixed(0)} KB`);
}
writeFileSync(`${city.dir}/pessoas.json`, JSON.stringify({ people: list, clips: CLIPS.map(c => c.name) }, null, 1));
console.log(`${T} pessoas (${KIDS} crianças) em ${city.dir} (${(total / 1048576).toFixed(1)} MB de malhas)`);
