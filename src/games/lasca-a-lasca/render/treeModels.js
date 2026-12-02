/**
 * Os modelos das espécies, usados pela floresta instanciada, pelas árvores sendo cortadas e pelas que
 * caem: o detalhado (perto, com contorno), o simples (longe) e a copa sem o tronco (a árvore em corte
 * ganha um tronco próprio, com o entalhe). O toco é o mesmo para todas. As árvores douradas usam os mesmos
 * modelos com a copa pintada de ouro.
 */
import { stylePine, tuftTree, PINE_BARK } from '../../../shared/three/trees.js';
import { merge, CY } from '../../../shared/three/materials.js';

/* saias começando acima dos olhos: dá para chegar no tronco sem a copa tapar a vista */
const PINE_TIERS = [
  [2.5, 2.3, 2.2],
  [3.9, 1.95, 2.0],
  [5.1, 1.6, 1.9],
  [6.2, 1.2, 1.75],
  [7.2, 0.8, 1.6]
];

/** trunk: raio na base, altura e cor da casca (o topo do tronco tem 70% do raio da base). */
const SHAPES = {
  pinheiro: {
    trunk: { radius: 0.35, height: 3, bark: PINE_BARK },
    build: (low, withTrunk) => stylePine(PINE_TIERS, [0.35, 3], [0x2f7a4f, 0x3a8a5a], 23, low, { snow: false, withTrunk })
  },
  eucalipto: {
    trunk: { radius: 0.32, height: 7.4, bark: 0xd9cfbf },
    build: (low, withTrunk) =>
      tuftTree({
        trunk: [0.32, 7.4],
        bark: 0xd9cfbf,
        branches: [[0.6, 5.8, 1.6, 0.7], [3.4, 6.2, 1.4, 0.6]],
        tufts: [[0, 8.4, 0, 1.6], [0.9, 7.7, 0.4, 1.2], [-0.8, 7.9, -0.5, 1.3], [0.2, 9.5, 0.1, 1.1], [-0.3, 7.1, 0.8, 1]],
        greens: [0x5e9460, 0x6ea56c, 0x547f57],
        low,
        withTrunk
      })
  },
  carvalho: {
    trunk: { radius: 0.6, height: 3.6, bark: 0x6b4a2f },
    build: (low, withTrunk) =>
      tuftTree({
        trunk: [0.6, 3.6],
        bark: 0x6b4a2f,
        branches: [[0.4, 3.2, 2.4, 0.9], [2.5, 3.4, 2.2, 0.8], [4.4, 3.1, 2.1, 0.9]],
        tufts: [[0, 5.6, 0, 2.6], [1.9, 5, 0.6, 1.9], [-1.8, 5.1, -0.4, 2], [0.4, 6.8, -0.3, 1.9], [-0.6, 4.7, 1.7, 1.7], [0.8, 4.8, -1.7, 1.7]],
        greens: [0x3f7f3c, 0x4b8c45, 0x356f34],
        low,
        withTrunk
      })
  }
};

export const MODELS = Object.fromEntries(
  Object.entries(SHAPES).map(([kind, shape]) => [kind, { near: shape.build(false, true), far: shape.build(true, true), crown: shape.build(false, false), trunk: shape.trunk }])
);

export const STUMP = merge([
  [CY(0.32, 0.42, 0.5, 10), 0x6b4a2f, 0, 0.25, 0],
  [CY(0.3, 0.3, 0.04, 10), 0xe2c48e, 0, 0.51, 0]
]);

/** A mesma geometria com o verde da copa trocado por dourado (a casca continua igual). */
function goldenize(geometry) {
  const out = geometry.clone(),
    color = out.attributes.color;
  for (let i = 0; i < color.count; i++) {
    const r = color.getX(i),
      g = color.getY(i),
      b = color.getZ(i);
    if (g <= r * 1.1 || g <= b) continue; // casca
    const light = Math.min(1.2, 0.72 + (r + g + b) / 3);
    color.setXYZ(i, 1.0 * light, 0.78 * light, 0.2 * light);
  }
  return out;
}
export const GOLDEN_MODELS = Object.fromEntries(
  Object.entries(MODELS).map(([kind, model]) => [kind, { near: goldenize(model.near), far: goldenize(model.far), crown: goldenize(model.crown), trunk: model.trunk }])
);
/** O modelo da árvore (dourado se ela for dourada). */
export const modelFor = tree => (tree.golden ? GOLDEN_MODELS : MODELS)[tree.kind];
