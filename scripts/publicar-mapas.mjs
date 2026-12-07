// Publica os mapas gerados das cidades (public/<jogo>/<escala>/ com manifest.json) e as pessoas (public/<jogo>/pessoas/) no ramo "mapa": um
// commit único, sem histórico, que substitui o anterior (o histórico do main não cresce a cada mapa novo).
// O deploy (.github/workflows/deploy.yml) copia o ramo para public/ antes do build.
// Uso: node scripts/publicar-mapas.mjs [--push]
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
const git = (args, env = {}) => execFileSync('git', args, { cwd: root, env: { ...process.env, ...env }, encoding: 'utf8' }).trim();

// só as escalas que os jogos usam (o campo data de src/games/<jogo>/cidade.ts): as outras (a zona piloto
// do Porto, que os testes usam) ficam no disco
const dirs = [];
for (const game of readdirSync(join(root, 'src', 'games'))) {
  const f = join(root, 'src', 'games', game, 'cidade.ts');
  if (!existsSync(f)) continue;
  const m = /\bdata: '([^']+)'/.exec(readFileSync(f, 'utf8'));
  if (!m) continue;
  if (!existsSync(join(root, 'public', m[1], 'manifest.json'))) throw new Error(`falta o mapa public/${m[1]}/ (gere-o com pipeline/cidade/build.ts)`);
  dirs.push(`public/${m[1]}`);
  // as pessoas do jogo (pipeline/pessoas/populacao.ts), se já foram geradas
  const people = `public/${m[1].split('/')[0]}/pessoas`;
  if (existsSync(join(root, people, 'pessoas.json'))) dirs.push(people);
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
  // em HTTP/1.1 e com um buffer grande: com os mapas de centenas de MB, o envio padrão (HTTP/2) dava 408 no GitHub
  git(['-c', 'http.version=HTTP/1.1', '-c', 'http.postBuffer=2147483648', 'push', '--force', 'origin', 'mapa']);
  console.log('enviado (origin/mapa)');
}
