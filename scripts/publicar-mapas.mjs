// Publica os mapas gerados das cidades (public/<jogo>/<escala>/ com manifest.json) no ramo "mapa": um
// commit único, sem histórico, que substitui o anterior (o histórico do main não cresce a cada mapa novo).
// O deploy (.github/workflows/deploy.yml) copia o ramo para public/ antes do build.
// Uso: node scripts/publicar-mapas.mjs [--push]
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
const git = (args, env = {}) => execFileSync('git', args, { cwd: root, env: { ...process.env, ...env }, encoding: 'utf8' }).trim();

const dirs = [];
for (const game of readdirSync(join(root, 'public'))) {
  const g = join(root, 'public', game);
  if (!statSync(g).isDirectory()) continue;
  for (const scale of readdirSync(g)) if (existsSync(join(g, scale, 'manifest.json'))) dirs.push(`public/${game}/${scale}`);
}
if (!dirs.length) throw new Error('nenhum mapa gerado em public/<jogo>/<escala>/');
console.log('Mapas:', dirs.join(', '));

const index = join(root, '.git', 'mapa-index');
rmSync(index, { force: true });
const env = { GIT_INDEX_FILE: index };
git(['add', '-f', '--', ...dirs], env);
const tree = git(['write-tree'], env);
rmSync(index, { force: true });
const commit = git(['commit-tree', tree, '-m', `Mapas das cidades: ${dirs.join(', ')}`]);
git(['update-ref', 'refs/heads/mapa', commit]);
console.log(`ramo mapa → ${commit.slice(0, 10)}`);
if (process.argv.includes('--push')) {
  git(['push', '--force', 'origin', 'mapa']);
  console.log('enviado (origin/mapa)');
}
