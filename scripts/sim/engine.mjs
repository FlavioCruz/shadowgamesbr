// Motor do simulador de balanceamento do Continente Nevado.
// Usa os PRÓPRIOS arquivos do jogo (catálogo, fórmulas de economia e estado), então os números
// medidos aqui são os do jogo. O que é modelo (não vem do jogo) é o comportamento do jogador:
//   - a pé: cava com a ferramenta até encher o trenó e anda até a fábrica ou um posto (ida e volta);
//   - de veículo: o mesmo, com a taxa, a carga e a velocidade do veículo;
//   - a frota manda neve direto para o funil; a fábrica é o gargalo (facRate);
//   - o robô compra sempre o item com melhor retorno (tempo de espera + tempo para se pagar),
//     compra antes o que sai rápido enquanto espera algo caro (impaciência) e equilibra
//     fornecimento e fábrica quando os dois travam juntos (pacotes).
import { SNOWMAN_VOLUME } from '../../src/games/continente-nevado/config/constants.js';
import { state, replaceState } from '../../src/games/continente-nevado/game/state.js';
import * as E from '../../src/games/continente-nevado/game/economy.js';
import { UPGRADES as U, DECORATIONS } from '../../src/games/continente-nevado/config/catalog.js';
import { candidates as gameCandidates, manualSupply as gameManualSupply } from './model.mjs';

export const PROFILES = {
  // fração do tempo cavando de verdade (o resto é olhar a loja, explorar, distrair-se)
  ativo: { activity: 0.85 },
  meio: { activity: 0.45 },
  idle: { activity: 0.1 }
};
export { state, replaceState, E };

export function makeSim(profileName = 'ativo', { digDist, players = 1 } = {}) {
  const P = PROFILES[profileName];
  // (multijogador: cada jogador cava com o próprio equipamento, igual ao do robô)
  const manualSupply = () => gameManualSupply(state, P.activity, digDist) * players;
  // multijogador: ferramenta, trenó, botas, melhorias a pé e veículos (com as melhorias) são de cada jogador:
  // a sala paga uma vez por jogador
  const PERSONAL = /^(Ferramenta:|Trenó:|Botas|Força|Reforço|Veículo:|Motor \D|Caçamba|Ferramenta \D)/;
  const candidates = () => gameCandidates(state).map((c) => (players > 1 && PERSONAL.test(c.k) ? { ...c, cost: c.cost * players } : c));
  const mult = () => E.incomeMult();
  const supplyNow = () => manualSupply() + E.helpRate();
  // renda = bonecos (limitado pela fábrica) + o excesso do funil, vendido pelo botão como neve crua
  // (metade do preço de um boneco sem decoração)
  const incomeRate = () => {
    const s = supplyNow(), f = E.facRate();
    return ((Math.min(s, f) * E.mval() + Math.max(0, s - f) * DECORATIONS[0].v * U.hopperSale) / SNOWMAN_VOLUME) * mult();
  };
  const snapshot = () => JSON.stringify(state);
  const restore = (s) => replaceState(JSON.parse(s));
  function gainOf(it) {
    const snap = snapshot(), before = incomeRate();
    it.apply();
    const after = incomeRate();
    restore(snap);
    return after - before;
  }
  function sideGain(it) {
    const snap = snapshot(), s0 = supplyNow(), f0 = E.facRate();
    it.apply();
    const ds = supplyNow() - s0, df = E.facRate() - f0;
    restore(snap);
    return { ds: ds / s0, df: df / f0 };
  }
  // pacote balanceado: um item de um lado (fábrica ou fornecimento) completado com o outro lado
  function bundles(list) {
    const out = [];
    const sides = list.filter((it) => !it.util).map((it) => ({ it, ...sideGain(it) }));
    const seeds = [
      ...sides.filter((x) => x.df > 1e-9).sort((a, b) => b.df / b.it.cost - a.df / a.it.cost).slice(0, 2),
      ...sides.filter((x) => x.ds > 1e-9).sort((a, b) => b.ds / b.it.cost - a.ds / a.it.cost).slice(0, 2)
    ];
    for (const seed of seeds) {
      const snap = snapshot(), keys = [];
      let cost = 0;
      const take = (it) => { cost += it.cost; keys.push(it.k); it.apply(); };
      take(seed.it);
      const wantSupply = seed.df > 1e-9;
      for (let n = 0; n < 25; n++) {
        const sup = supplyNow(), fac = E.facRate();
        if (wantSupply ? sup >= fac : fac >= sup) break;
        let best = null;
        for (const it of candidates()) {
          if (it.util) continue;
          const g = sideGain(it), d = wantSupply ? g.ds : g.df;
          if (d > 1e-9 && (!best || d / it.cost > best.r)) best = { it, r: d / it.cost };
        }
        if (!best) break;
        take(best.it);
      }
      restore(snap);
      out.push({ k: keys.join(' + '), cost, keys });
    }
    return out;
  }
  function bundleGain(keys) {
    const snap = snapshot(), before = incomeRate();
    for (const k of keys) {
      const it = candidates().find((c) => c.k === k);
      if (!it) break;
      it.apply();
    }
    const after = incomeRate();
    restore(snap);
    return after - before;
  }
  /** Escolhe a próxima compra. Devolve { best, score } (best = null se não há nada útil). */
  function choose() {
    const inc = Math.max(incomeRate(), 1e-9);
    let best = null, bestScore = Infinity;
    const cands = candidates();
    for (const it of [...cands, ...bundles(cands)]) {
      if (it.util) {
        if (it.cost <= inc * 40 && state.money >= it.cost) return { best: it, score: -1 };
        continue;
      }
      const g = it.keys ? bundleGain(it.keys) : gainOf(it);
      if (g <= 1e-12) continue;
      const first = it.keys ? cands.find((c) => c.k === it.keys[0]) : it;
      if (!first) continue;
      const score = Math.max(0, first.cost - state.money) / inc + it.cost / g;
      if (score < bestScore) { bestScore = score; best = first; }
    }
    if (best && (best.cost - state.money) / inc > 40) {
      let quick = null, qs = Infinity;
      for (const it of cands) {
        if (it.util || it.cost > state.money + inc * 40) continue;
        const g = gainOf(it);
        if (g <= 1e-12 || it.cost / g > 600) continue;
        const sc = Math.max(0, it.cost - state.money) / inc + it.cost / g;
        if (sc < qs) { qs = sc; quick = it; }
      }
      if (quick) best = quick;
    }
    return { best, score: bestScore, inc };
  }
  /**
   * Joga uma temporada a partir do estado atual. stop(t, última compra) encerra (ex.: prestígio).
   * Devolve log de compras, tempo e se parou por falta do que comprar.
   */
  function runSeason({ maxSeconds = 3600, stop = () => false, DT = 0.5, maxJump = 600 } = {}) {
    const log = [];
    let t = 0, hop = 0, stalled = 0, lastBuy = 0;
    while (t < maxSeconds) {
      if (stop(t, lastBuy)) break;
      const { best, inc } = choose();
      if (!best) {
        // nada útil para comprar: o tempo passa só acumulando dinheiro
        const jump = Math.min(60, maxJump, maxSeconds - t);
        const v = incomeRate() * jump;
        state.money += v; state.earned += v; state.totalEarned += v;
        t += jump; stalled += jump;
        continue;
      }
      // espera até poder comprar; com o funil vazio a renda é constante e o tempo pula direto
      while (state.money < best.cost && t < maxSeconds && !stop(t, lastBuy)) {
        const sup = supplyNow(), fac = E.facRate();
        if (hop < 1e-9 || sup >= fac) {
          const need = (best.cost - state.money) / Math.max(inc, 1e-12);
          const jump = Math.max(DT, Math.min(need, maxSeconds - t, maxJump));
          hop = Math.max(0, hop + (sup - fac) * jump);
          const v = incomeRate() * jump;
          state.money += v; state.earned += v; state.totalEarned += v;
          t += jump;
        } else {
          hop += sup * DT;
          const use = Math.min(hop, fac * DT);
          hop -= use;
          const v = (use / SNOWMAN_VOLUME) * E.mval() * mult();
          state.money += v; state.earned += v; state.totalEarned += v;
          t += DT;
        }
      }
      if (t >= maxSeconds || stop(t, lastBuy)) break;
      state.money -= best.cost;
      best.apply();
      log.push({ t, k: best.k, inc: incomeRate() });
      lastBuy = t;
    }
    return { log, t, stalled };
  }
  return { incomeRate, choose, runSeason, candidates, manualSupply, supplyNow };
}
