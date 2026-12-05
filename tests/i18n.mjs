// Testes das traduções: escolha do idioma, dicionários completos e coerentes (mesmos {nomes} e mesma
// marcação HTML do original) e todo texto que o código passa para t('…') com tradução.
// Rodar: node tests/i18n.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickLanguage, matchLanguage, t, COLUMNS } from '../src/shared/i18n.js';

const root = fileURLToPath(new URL('..', import.meta.url));
let failed = 0;
const ok = (condition, message) => {
  if (!condition) failed++;
  console.log(`${condition ? '  ✓' : '  ✘'} ${message}`);
};

console.log('Idioma');
ok(matchLanguage('pt-BR') === 'pt-BR' && matchLanguage('pt') === 'pt-BR', 'pt e pt-BR → português do Brasil');
ok(matchLanguage('pt-PT') === 'pt-PT' && matchLanguage('pt-AO') === 'pt-PT', 'pt-PT (e Angola…) → português de Portugal');
ok(matchLanguage('en-US') === 'en' && matchLanguage('es-419') === 'es' && matchLanguage('fr-CA') === 'fr' && matchLanguage('it') === 'it', 'en-US, es-419, fr-CA, it → idioma base');
ok(matchLanguage('de-DE') === null && matchLanguage('') === null, 'idioma sem tradução → nada');
ok(pickLanguage({ browser: ['de-DE', 'fr-FR', 'en'] }) === 'fr', 'navegador: o primeiro idioma da lista que tem tradução');
ok(pickLanguage({ browser: ['de-DE', 'ja'] }) === 'en', 'nenhum idioma conhecido → inglês');
ok(pickLanguage({ saved: 'es', browser: ['fr'] }) === 'es', 'a escolha guardada vale mais que o navegador');
ok(pickLanguage({ requested: 'it', saved: 'es', browser: ['fr'] }) === 'it', '?lang= no endereço vale mais que tudo');
ok(t('Loja') === 'Loja' && t('{n} palitos', { n: 3 }) === '3 palitos', 'no Node (texto original): t() devolve o original, com os {nomes} preenchidos');

/* ---------- dicionários ---------- */
const DICTIONARIES = [
  'src/shared/i18n-site.js',
  'src/shared/arcade/i18n.js',
  'src/games/patrulha-do-canion/i18n.js',
  'src/games/cinturao-perdido/i18n.js',
  'src/games/invasao-xarn/i18n.js',
  'src/games/lasca-a-lasca/i18n.js',
  'src/games/continente-nevado/i18n.js',
  'src/games/fratura/i18n.js',
  'src/games/brigada-sombra/i18n.js',
  'src/games/ruina-arcana/i18n.js',
  'src/games/fortim/i18n.js',
  'src/games/bordada/i18n.js',
  'src/games/implosao/i18n.js',
  'src/games/rali-de-terra/i18n.js',
  'src/games/bota-abaixo/i18n.js',
  'src/cidade/i18n.ts',
  'src/games/a-invicta/i18n.ts',
  'src/games/cidade-maravilhosa/i18n.ts'
];
const all = new Map(); // original → { texts, file }
const byFile = new Map(); // dicionário → os originais dele
const portugal = new Map();
const brazil = new Map();
const placeholders = text => [...text.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
const tags = text => [...text.matchAll(/<\/?([a-z0-9]+)/gi)].map(m => m[0].toLowerCase()).join('');

console.log('Dicionários');
for (const file of DICTIONARIES) {
  const { ENTRIES, PORTUGAL = {}, BRASIL = {} } = await import(new URL(`../${file}`, import.meta.url));
  const problems = [];
  byFile.set(file, new Set(Object.keys(ENTRIES)));
  for (const [source, texts] of Object.entries(ENTRIES)) {
    if (!Array.isArray(texts) || texts.length !== COLUMNS.length || texts.some(x => typeof x !== 'string' || !x.trim())) problems.push(`incompleta: ${source}`);
    else
      texts.forEach((text, i) => {
        if (placeholders(text) !== placeholders(source)) problems.push(`{nomes} diferentes (${COLUMNS[i]}): ${source}`);
        if (tags(text) !== tags(source)) problems.push(`marcação diferente (${COLUMNS[i]}): ${source}`);
      });
    const earlier = all.get(source);
    if (earlier && earlier.texts.join('|') !== texts.join('|')) problems.push(`traduzida diferente em ${earlier.file}: ${source}`);
    all.set(source, { texts, file });
  }
  for (const [source, text] of Object.entries(PORTUGAL)) {
    if (placeholders(text) !== placeholders(source) || tags(text) !== tags(source)) problems.push(`pt-PT com {nomes} ou marcação diferentes: ${source}`);
    if (text === source) problems.push(`pt-PT igual ao original (não precisa estar na lista): ${source}`);
    portugal.set(source, file);
  }
  // jogos escritos em pt-PT (A Invicta): o que muda no Brasil
  for (const [source, text] of Object.entries(BRASIL)) {
    if (placeholders(text) !== placeholders(source) || tags(text) !== tags(source)) problems.push(`pt-BR com {nomes} ou marcação diferentes: ${source}`);
    if (text === source) problems.push(`pt-BR igual ao original (não precisa estar na lista): ${source}`);
    if (!(source in ENTRIES)) problems.push(`pt-BR de um texto que não existe: ${source}`);
    brazil.set(source, file);
  }
  ok(!problems.length, `${file}: ${Object.keys(ENTRIES).length} textos em ${COLUMNS.join(', ')}${problems.length ? '\n      ' + problems.slice(0, 12).join('\n      ') : ''}`);
}
const strayPortugal = [...portugal.keys()].filter(source => !all.has(source));
ok(!strayPortugal.length, `as versões de Portugal são de textos que existem${strayPortugal.length ? ': ' + strayPortugal.slice(0, 5).join(' | ') : ''}`);

/* ---------- o código ---------- */
/* cada página só carrega os dicionários dela: o texto precisa estar num desses */
const SITE = 'src/shared/i18n-site.js',
  ARCADE = 'src/shared/arcade/i18n.js';
const PAGE_DICTIONARIES = {
  'src/games/patrulha-do-canion/': [SITE, ARCADE, 'src/games/patrulha-do-canion/i18n.js'],
  'src/games/cinturao-perdido/': [SITE, ARCADE, 'src/games/cinturao-perdido/i18n.js'],
  'src/games/invasao-xarn/': [SITE, ARCADE, 'src/games/invasao-xarn/i18n.js'],
  'src/games/lasca-a-lasca/': [SITE, 'src/games/lasca-a-lasca/i18n.js'],
  'src/games/continente-nevado/': [SITE, 'src/games/continente-nevado/i18n.js'],
  'src/games/fratura/': [SITE, 'src/games/fratura/i18n.js'],
  'src/games/brigada-sombra/': [SITE, 'src/games/brigada-sombra/i18n.js'],
  'src/games/ruina-arcana/': [SITE, 'src/games/ruina-arcana/i18n.js'],
  'src/games/fortim/': [SITE, 'src/games/fortim/i18n.js'],
  'src/games/bordada/': [SITE, 'src/games/bordada/i18n.js'],
  'src/games/implosao/': [SITE, 'src/games/implosao/i18n.js'],
  'src/games/rali-de-terra/': [SITE, 'src/games/rali-de-terra/i18n.js'],
  'src/games/bota-abaixo/': [SITE, 'src/games/bota-abaixo/i18n.js'],
  'src/games/a-invicta/': [SITE, 'src/cidade/i18n.ts', 'src/games/a-invicta/i18n.ts'],
  'src/games/cidade-maravilhosa/': [SITE, 'src/cidade/i18n.ts', 'src/games/cidade-maravilhosa/i18n.ts'],
  'src/cidade/': [SITE, 'src/cidade/i18n.ts'],
  'src/shared/arcade/': [SITE, ARCADE],
  'src/': [SITE]
};
const reachable = path => {
  const prefix = Object.keys(PAGE_DICTIONARIES).find(p => path.split('\\').join('/').startsWith(p));
  return text => PAGE_DICTIONARIES[prefix].some(file => byFile.get(file).has(text));
};
console.log('Código');
function sources(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : /\.(js|ts)$/.test(name) && !/\.d\.ts$/.test(name) ? [path] : [];
  });
}
const literal = /\bt\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|`((?:[^`\\$]|\\.)*)`)/g;
const untranslated = [];
let calls = 0;
for (const file of sources(join(root, 'src'))) {
  const known = reachable(relative(root, file));
  const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1'); // sem os comentários
  for (const match of code.matchAll(literal)) {
    const text = (match[1] ?? match[2] ?? match[3]).replace(/\\(.)/g, '$1');
    calls++;
    if (!known(text)) untranslated.push(`${relative(root, file)}: ${text}`);
  }
}
ok(!untranslated.length, `${calls} chamadas t('…') no código, todas com tradução nos dicionários da página${untranslated.length ? '\n      ' + untranslated.slice(0, 25).join('\n      ') : ''}`);

/* nomes e descrições traduzidos com localize() (vêm das tabelas do jogo) */
const fieldTexts = (items, fields = ['n', 'd']) => (Array.isArray(items) ? items : Object.values(items)).flatMap(item => fields.map(f => item[f]).filter(v => typeof v === 'string'));
const tables = [];
{
  const arcade = await import('../src/shared/arcade/fighters.js');
  const factions = await import('../src/shared/arcade/factions.js');
  const powerups = await import('../src/shared/arcade/powerups.js');
  const arcadeOnly = reachable('src/shared/arcade/');
  tables.push(['caças', fieldTexts(arcade.FIGHTERS, ['name', 'role', 'text']), arcadeOnly]);
  tables.push(['facções e inimigos', [...fieldTexts(factions.FACTIONS, ['name', 'text']), ...fieldTexts(factions.ENEMIES, ['name'])], arcadeOnly]);
  tables.push(['bônus', [...fieldTexts(powerups.WEAPONS, ['name']), ...fieldTexts(powerups.POWERUPS, ['name'])], arcadeOnly]);
  const lasca = await import('../src/games/lasca-a-lasca/config.js');
  tables.push([
    'Lasca a Lasca',
    [lasca.TOOLS, lasca.BAGS, lasca.VEHICLES, lasca.PALITOS, lasca.SPECIES, lasca.HELPERS, lasca.ACHIEVEMENTS, lasca.GOALS, lasca.ENDLESS_GOALS].flatMap(list => fieldTexts(list)),
    reachable('src/games/lasca-a-lasca/')
  ]);
  const fratura = await import('../src/games/fratura/config.js');
  tables.push(['Fratura', [...[fratura.ORES, fratura.ROCKS, fratura.RECIPES, fratura.PARTS].flatMap(list => fieldTexts(list)), ...fieldTexts(fratura.ORDERS, ['client', 'text'])], reachable('src/games/fratura/')]);
  {
    const B = '../src/games/brigada-sombra/';
    const classes = await import(B + 'config/classes.js'),
      weapons = await import(B + 'config/weapons.js'),
      story = await import(B + 'config/story.js'),
      enemies = await import(B + 'config/enemies.js'),
      maps = await import(B + 'config/maps.js'),
      match = await import(B + 'core/match.js');
    const lines = story.MISSIONS.flatMap(m => [...m.briefing, ...Object.values(m.radio), ...m.ending].map(l => l[1]));
    tables.push([
      'Brigada Sombra',
      [
        ...[classes.CLASSES, classes.ABILITIES, classes.RANKS, classes.PAINTS, classes.TEAMS, weapons.WEAPONS, weapons.PERKS, story.SPEAKERS, story.CHAPTERS, story.MISSIONS, story.STORY_DIFFICULTY, enemies.ENEMIES, enemies.DIFFICULTY, maps.ARENAS, match.MODES].flatMap(list => fieldTexts(list)),
        ...lines
      ],
      reachable('src/games/brigada-sombra/')
    ]);
  }
  {
    const R = '../src/games/ruina-arcana/';
    const spells = await import(R + 'config/spells.js'),
      creatures = await import(R + 'config/creatures.js'),
      maps = await import(R + 'config/maps.js'),
      story = await import(R + 'config/story.js'),
      progression = await import(R + 'config/progression.js'),
      match = await import(R + 'core/match.js');
    const lines = story.MISSIONS.flatMap(m => [...m.brief, ...m.ending, ...m.steps.flatMap(s => [...(s.radio || []), ...(s.milestones || []).flatMap(x => x.radio || [])])].map(l => l.text));
    const steps = story.MISSIONS.flatMap(m => m.steps.map(s => s.text).filter(Boolean));
    tables.push([
      'Ruína Arcana',
      [
        ...[spells.SCHOOLS, spells.TIERS, spells.SPELLS, creatures.CREATURES, creatures.DIFFICULTY, maps.ARENAS, maps.STORY_MAPS, story.SPEAKERS, story.CHAPTERS, story.MISSIONS, progression.TITLES, match.MODES].flatMap(list => fieldTexts(list)),
        ...lines,
        ...steps
      ],
      reachable('src/games/ruina-arcana/')
    ]);
  }
  {
    const F = '../src/games/fortim/config/';
    const blocks = await import(F + 'blocks.js'),
      enemies = await import(F + 'enemies.js'),
      ups = await import(F + 'upgrades.js'),
      maps = await import(F + 'maps.js');
    const rs = await import('../src/games/rali-de-terra/config/stages.js');
    tables.push(['Rali de Terra', [rs.STAGES, rs.CAR_INFO, rs.DIFFICULTY].flatMap(list => fieldTexts(list)), reachable('src/games/rali-de-terra/')]);
    const ba = await import('../src/games/bota-abaixo/config/economy.js');
    tables.push(['Bota-Abaixo', [ba.STAGES, ba.CREWS, ba.TOOLS, ba.UPGRADES].flatMap(list => fieldTexts(list)), reachable('src/games/bota-abaixo/')]);
    const lv = await import('../src/games/implosao/config/levels.js');
    tables.push(['Implosão', [lv.LEVELS, lv.CHARGES, lv.FREE].flatMap(list => fieldTexts(list)), reachable('src/games/implosao/')]);
    const B2 = '../src/games/bordada/config/';
    const ships = await import(B2 + 'ships.js'),
      missions = await import(B2 + 'missions.js');
    tables.push(['Bordada', [ships.SHIPS, ships.SHOTS, ships.UPGRADES, ships.DIFFICULTY, missions.MISSIONS, missions.SEAS].flatMap(list => fieldTexts(list)).concat(missions.MISSIONS.map(m => m.g)), reachable('src/games/bordada/')]);
    tables.push(['Fortim', [blocks.RESOURCES, blocks.BUILD_MATS, blocks.PIECES, enemies.ENEMIES, enemies.DIFFICULTY, ups.UPGRADES, maps.MAPS].flatMap(list => fieldTexts(list)), reachable('src/games/fortim/')]);
  }
  const catalog = await import('../src/games/continente-nevado/config/catalog.js');
  const areas = await import('../src/games/continente-nevado/config/areas.js');
  const levels = await import('../src/games/continente-nevado/config/levels.js');
  const ice = await import('../src/games/continente-nevado/world/ice.js');
  tables.push([
    'Continente Nevado',
    [
      ...[catalog.TOOLS, catalog.SLEDS, catalog.FOOT_UPGRADES, catalog.VEHICLES, catalog.VEHICLE_UPGRADES, catalog.FLEET, [catalog.HELPER_SPEED], catalog.DECORATIONS, catalog.PERKS].flatMap(list => fieldTexts(list)),
      ...fieldTexts(areas.LAYERS),
      ...areas.PLACES,
      ...areas.OF,
      ...Object.values(areas.ZONES).flat(),
      ...fieldTexts(levels.LEVELS),
      ...fieldTexts([levels.MULTI]),
      ...fieldTexts(ice.ICE_ITEMS)
    ],
    reachable('src/games/continente-nevado/')
  ]);
  const { games, categories } = await import('../games.config.js');
  tables.push(['games.config.js', [...fieldTexts(games, ['title', 'description', 'controls']), ...fieldTexts(categories, ['name', 'text'])], reachable('src/')]);
}
for (const [name, texts, known] of tables) {
  const missing = texts.filter(text => !known(text));
  ok(!missing.length, `${name}: ${texts.length} nomes e descrições com tradução${missing.length ? '\n      ' + missing.slice(0, 12).join('\n      ') : ''}`);
}

console.log(failed ? `\n${failed} verificação(ões) falharam.` : '\nTudo certo.');
process.exit(failed ? 1 : 0);
