/**
 * Dados guardados no navegador (recordes, caça escolhido, som), com a versão do formato junto.
 * Se o navegador bloquear o localStorage (aba anônima, cota), o jogo segue normalmente sem salvar.
 */
export function createStore(key, version, defaults) {
  let data = read();

  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved && saved.v === version && saved.data && typeof saved.data === 'object') return { ...clone(defaults), ...saved.data };
    } catch {
      // sem acesso ao localStorage ou conteúdo inválido: começa do padrão
    }
    return clone(defaults);
  }

  return {
    get: () => data,
    update(changes) {
      data = { ...data, ...changes };
      try {
        localStorage.setItem(key, JSON.stringify({ v: version, data }));
      } catch {
        // sem espaço ou bloqueado: fica só na memória
      }
      return data;
    }
  };
}
const clone = value => JSON.parse(JSON.stringify(value));

/* ---------- recordes ---------- */
export const TOP_SCORES = 5;

/**
 * Põe a pontuação na lista dos melhores (maior primeiro, no máximo TOP_SCORES).
 * Devolve a lista nova e a posição que ela ganhou (-1 se não entrou).
 */
export function recordScore(scores, entry) {
  if (!(entry.score > 0)) return { scores, rank: -1 };
  const list = [...scores, entry].sort((a, b) => b.score - a.score).slice(0, TOP_SCORES);
  return { scores: list, rank: list.indexOf(entry) };
}
export const bestScore = scores => (scores[0] ? scores[0].score : 0);
