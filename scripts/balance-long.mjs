// Simulador de longo prazo: várias temporadas seguidas, com novo inverno (prestígio) entre elas.
// Mostra onde a progressão trava: temporadas que não chegam ao próximo inverno, tempo sem nada
// útil para comprar, dinheiro sobrando e linhas de melhoria que chegaram ao máximo.
//
// Uso: node scripts/balance-long.mjs [ativo|meio|idle] [temporadas] [limite de horas por temporada]
// Política do robô (como um jogador): o primeiro inverno assim que libera; depois, quando ele já rende
// +25% de cristais e a próxima compra útil está a mais de 3 min (o jogo ficou lento), ou quando dobra.
// --dobrar usa só a regra de dobrar os cristais.
import { makeSim, state, replaceState, E } from './sim/engine.mjs';
import { maxedLines } from './sim/model.mjs';
import { KEEP_ON_PRESTIGE } from '../src/games/continente-nevado/game/state.js';
import { formatNumber } from '../src/games/continente-nevado/core/format.js';

const profile = process.argv[2] || 'ativo';
const SEASONS = +(process.argv[3] || 12);
const CAP_H = +(process.argv[4] || 6);
const sim = makeSim(profile);
const hm = (s) => `${Math.floor(s / 3600)}h${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`;
const json = process.argv.includes('--json');

replaceState();
let clock = 0;
const rows = [];
for (let n = 1; n <= SEASONS; n++) {
  const owned = state.crystals || 0,
    target = n === 1 ? 1 : Math.max(1, owned);
  const dobrar = process.argv.includes("--dobrar");
  const stop = (t, lastBuy) => {
    const g = E.prestigeGain();
    if (n === 1 || dobrar) return g >= target;
    return g >= target || (g >= Math.max(1, Math.ceil(owned * 0.25)) && t - lastBuy > 180);
  };
  const { log, t, stalled } = sim.runSeason({ maxSeconds: CAP_H * 3600, stop });
  clock += t;
  // tempo "sem objetivo": intervalos de mais de 5 min sem nenhuma compra útil
  let prev = 0, idle = 0, longest = 0;
  for (const e of log) {
    const g = e.t - prev;
    if (g > 300) idle += g;
    longest = Math.max(longest, g);
    prev = e.t;
  }
  idle += Math.max(0, t - prev - 300);
  longest = Math.max(longest, t - prev);
  const reached = E.prestigeGain() >= (n === 1 ? 1 : Math.max(1, Math.ceil(owned * 0.25)));
  // de onde vem a renda (em ordens de grandeza): capacidade da fábrica, valor do boneco e cristais
  const lf = Math.log10(E.facRate() / 0.15), lv = Math.log10(E.mval() / 2), lm = Math.log10(E.incomeMult()), lt = Math.max(1e-9, lf + lv + lm);
  const row = {
    n, t, clock, purchases: log.length, income: sim.incomeRate(), money: state.money, earned: state.earned,
    gain: E.prestigeGain(), crystals: owned, idle, longest, stalled, maxed: maxedLines(state), reached
  };
  rows.push(row);
  // --detalhe N: composição da renda e compras da temporada N
  const det = process.argv.indexOf("--detalhe");
  if (det > 0 && +process.argv[det + 1] === n) {
    const lMotor = Math.log10(Math.pow(1.1, state.motor)), lLines = Math.log10(Math.pow(2, state.lines));
    console.log(`  motor nível ${state.motor} (${lMotor.toFixed(1)} ordens) · linhas ${state.lines} (${lLines.toFixed(1)} ordens) · decoração ${state.deco} · frota ${state.help.join("/")} · veículos ${state.own.filter(Boolean).length}`);
    const fam = {};
    for (const e of log) { const f = e.k.replace(/ #?[0-9]+$/, "").replace(/ [^ ]+ ✦[0-9]+$/, ""); fam[f] = (fam[f] || 0) + 1; }
    console.log("  compras por tipo:", Object.entries(fam).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + " " + v).join(" · "));
    let p = 0; const gaps = log.map((e) => { const g = [e.t - p, e.k]; p = e.t; return g; }).filter((g) => g[0] > 240);
    console.log("  pausas > 4 min antes de:", gaps.map(([g, k]) => Math.round(g / 60) + " min → " + k).join(" · "));
  }
  if (!json)
    console.log(
      `T${String(n).padStart(2)} ${hm(t)} (total ${hm(clock)}) · renda vem de: fábrica ${Math.round((100 * lf) / lt)}% · valor ${Math.round((100 * lv) / lt)}% · cristais ${Math.round((100 * lm) / lt)}% · ${String(log.length).padStart(4)} compras · maior pausa ${hm(longest)} · sem compra útil ${Math.round((100 * idle) / Math.max(1, t))}% · renda ${formatNumber(row.income)}/s · sobra R$ ${formatNumber(state.money)} · ❄ ${owned} → +${row.gain}${reached ? '' : ' (NÃO chegou ao próximo inverno)'}${row.maxed.length ? ' · no máximo: ' + row.maxed.join(', ') : ''}`
    );
  if (!reached) break;
  const keep = {};
  for (const k of KEEP_ON_PRESTIGE) keep[k] = state[k];
  keep.crystals = owned + E.prestigeGain();
  keep.prestiges = (state.prestiges || 0) + 1;
  replaceState(keep);
  E.applyPerks(); // lembranças do inverno, como no jogo
}
if (json) console.log(JSON.stringify({ profile, rows }));
