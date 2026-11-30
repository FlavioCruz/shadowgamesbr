// Mede o quanto o ganho de uma temporada de duração fixa responde ao bônus de renda dos cristais:
// ganho(M) ∝ M^γ. Com γ, dá para escolher a fórmula dos cristais que mantém as temporadas estáveis.
// Uso: node scripts/sim/elasticity.mjs [perfil] [minutos]
import { makeSim, state, replaceState, E } from './engine.mjs';
const profile = process.argv[2] || 'ativo', MIN = +(process.argv[3] || 20);
const pts = [];
for (const c of [10, 100, 1000, 10000]) {
  replaceState({ crystals: c });
  const sim = makeSim(profile);
  sim.runSeason({ maxSeconds: MIN * 60 });
  const M = E.incomeMult();
  pts.push([Math.log10(M), Math.log10(state.earned)]);
  console.log(`bônus ×${M.toFixed(0).padStart(5)} → ganho em ${MIN} min: ${state.earned.toExponential(2)}`);
}
for (let i = 1; i < pts.length; i++) console.log(`γ entre ×${(10 ** pts[i - 1][0]).toFixed(0)} e ×${(10 ** pts[i][0]).toFixed(0)}: ${((pts[i][1] - pts[i - 1][1]) / (pts[i][0] - pts[i - 1][0])).toFixed(2)}`);
