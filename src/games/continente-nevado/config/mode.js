/**
 * Modo de jogo: 'infinito' (o continente sem fim, com invernos e cristais), 'niveis' (mapas fechados
 * para limpar, cada vez maiores) ou 'multi' (o maior mapa, para até 4 jogadores numa sala com código).
 * Vem do endereço (?modo=niveis); sem ele, o último modo jogado.
 * Cada modo tem o seu save. Trocar de modo recarrega a página (o mundo é montado para um modo só).
 */
const KEY = 'continenteNevado.modo';
export const MODES = ['infinito', 'niveis', 'multi'];

function detect() {
  try {
    const q = new URLSearchParams(location.search).get('modo');
    if (MODES.includes(q)) {
      localStorage.setItem(KEY, q);
      return q;
    }
    const last = localStorage.getItem(KEY);
    return MODES.includes(last) ? last : 'infinito';
  } catch (e) {
    return 'infinito';
  }
}
/** O modo atual. Mutável só para os testes (no Node não há endereço: começa no infinito). */
export const mode = { id: typeof location === 'undefined' ? 'infinito' : detect() };
export const isLevels = () => mode.id === 'niveis';
export const isMulti = () => mode.id === 'multi';
/** Modos de mapa fechado (Níveis e Multijogador): sem inverno, sem nevasca, mapa de um nível. */
export const isMapMode = () => mode.id === 'niveis' || mode.id === 'multi';
/** Abre o jogo no modo `id` (recarrega a página). */
export function switchMode(id) {
  try {
    localStorage.setItem(KEY, id);
  } catch (e) {}
  const u = new URL(location.href);
  u.searchParams.set('modo', id);
  u.hash = '';
  location.href = u.toString();
}
