/**
 * Os números do Bota-Abaixo: as etapas (da sua rua até a Antártida), as equipes que demolem sozinhas
 * (prédios por segundo), as ferramentas da obra que você toca, as melhorias e quanto vale cada prédio.
 *
 * Quantos prédios existem: estimativas redondas (o planeta tem uns 2,4 bilhões de construções).
 */

/**
 * Etapas, em ordem. `count` = prédios na etapa; `value` = quanto paga cada prédio que vai abaixo;
 * `theme` = o tipo de quarteirão da obra (world/block.js). A última é só no braço: as equipes não vão.
 */
export const STAGES = [
  { id: 'rua', n: 'Sua rua', count: 12, value: 10, theme: 'rua' },
  { id: 'bairro', n: 'O bairro', count: 400, value: 25, theme: 'bairro' },
  { id: 'cidade', n: 'A cidade', count: 30e3, value: 60, theme: 'cidade' },
  { id: 'estado', n: 'O estado', count: 2e6, value: 220, theme: 'cidade' },
  { id: 'brasil', n: 'O Brasil', count: 35e6, value: 700, theme: 'metropole' },
  { id: 'sulamerica', n: 'A América do Sul', count: 100e6, value: 1400, theme: 'metropole' },
  { id: 'americas', n: 'As Américas', count: 500e6, value: 2400, theme: 'arranhaceu' },
  { id: 'eurafrica', n: 'Europa e África', count: 900e6, value: 3600, theme: 'velho' },
  { id: 'asia', n: 'Ásia e Oceania', count: 1.6e9, value: 5500, theme: 'arranhaceu' },
  { id: 'antartida', n: 'A Antártida', count: 1, value: 0, theme: 'polo', manual: true }
];
/** Prédios somados até o começo de cada etapa (STAGE_START[i]) e no total. */
export const STAGE_START = [];
{
  let sum = 0;
  for (const s of STAGES) {
    STAGE_START.push(sum);
    sum += s.count;
  }
  STAGE_START.push(sum);
}
export const TOTAL_BUILDINGS = STAGE_START[STAGES.length];
/** Cada etapa vencida deixa todas as equipes mais rápidas (fama: contratos maiores). */
export const STAGE_BONUS = 1.1;

/**
 * Equipes: demolem prédios da etapa sozinhas, mesmo com o jogo fechado. `rate` = prédios por segundo
 * de cada uma; `cost` = preço da primeira (cada nova custa GROWTH vezes a anterior).
 */
export const CREWS = [
  { id: 'pedreiro', n: 'Pedreiro com marreta', rate: 0.02, cost: 20, icon: '🔨' },
  { id: 'britadeira', n: 'Turma da britadeira', rate: 0.16, cost: 1000, icon: '⚒️' },
  { id: 'guindaste', n: 'Guindaste com bola', rate: 1.3, cost: 50e3, icon: '🏗️' },
  { id: 'escavadeira', n: 'Escavadeira de demolição', rate: 10, cost: 2.5e6, icon: '🚜' },
  { id: 'implosao', n: 'Equipe de implosão', rate: 80, cost: 125e6, icon: '🧨' },
  { id: 'demolidora', n: 'Demolidora nacional', rate: 650, cost: 6.2e9, icon: '🏢' },
  { id: 'robos', n: 'Robôs demolidores', rate: 2.6e3, cost: 400e9, icon: '🤖' },
  { id: 'consorcio', n: 'Consórcio continental', rate: 18e3, cost: 4e12, icon: '🌎' },
  { id: 'satelite', n: 'Satélites de demolição', rate: 150e3, cost: 3e13, icon: '🛰️' }
];
export const GROWTH = 1.15;
/** Melhoria de cada equipe ao chegar em N unidades: dobra o que cada uma faz. Preço = custo base × mult. */
export const CREW_TIERS = [
  { at: 10, mult: 12 },
  { at: 25, mult: 150 },
  { at: 50, mult: 6e3 },
  { at: 100, mult: 4e5 }
];

/**
 * Ferramentas da obra (o quarteirão que você demole com as próprias mãos). `power` compara com a dureza
 * dos materiais; `radius` em metros; `hold` = segurar repete os golpes (`rate` por segundo).
 * `mult` multiplica o dinheiro da obra.
 */
export const TOOLS = [
  { id: 'marreta', n: 'Marreta', cost: 0, radius: 0.75, power: 5, rate: 0, mult: 1, icon: '🔨', d: 'Um golpe por clique.' },
  { id: 'britadeira', n: 'Britadeira', cost: 150, radius: 0.7, power: 5.5, rate: 9, mult: 1.5, icon: '⚒️', d: 'Segure: quebra sem parar.' },
  { id: 'bola', n: 'Bola de demolição', cost: 4e3, radius: 1.7, power: 9, rate: 0, mult: 2.5, icon: '⚫', d: 'O guindaste balança a bola até onde você clicar.' },
  { id: 'garra', n: 'Garra de escavadeira', cost: 90e3, radius: 1.3, power: 10, rate: 5, mult: 4, icon: '🦾', d: 'Segure: a garra morde o prédio.' },
  { id: 'dinamite', n: 'Dinamite', cost: 2.5e6, radius: 2.6, power: 14, rate: 0, mult: 7, icon: '🧨', d: 'Clique para pôr; explode em 1,5 s.' },
  { id: 'implosao', n: 'Cargas de implosão', cost: 80e6, radius: 0, power: 20, rate: 0, mult: 12, icon: '💥', d: 'Clique num prédio: cargas no térreo e ele desce inteiro.' },
  { id: 'raio', n: 'Raio orbital', cost: 40e9, radius: 2.4, power: 30, rate: 6, mult: 20, icon: '☄️', d: 'Segure: um feixe do céu corta tudo de cima a baixo.' }
];

/** Melhorias gerais (uma vez cada). `kind`: money (o que cada prédio paga), crews (todas as equipes), hands (a obra). */
export const UPGRADES = [
  { id: 'cacambas', n: 'Caçambas de entulho', d: 'Vender o entulho: +50% de dinheiro.', cost: 400, kind: 'money', mult: 1.5 },
  { id: 'prefeitura', n: 'Contrato com a prefeitura', d: 'Equipes 50% mais rápidas.', cost: 6e3, kind: 'crews', mult: 1.5 },
  { id: 'luvas', n: 'Luvas de couro', d: 'Na obra, o dinheiro rende o dobro.', cost: 900, kind: 'hands', mult: 2 },
  { id: 'reciclagem', n: 'Reciclagem de ferro', d: 'O ferro das vigas vale ouro: +50% de dinheiro.', cost: 250e3, kind: 'money', mult: 1.5 },
  { id: 'turno', n: 'Turno da noite', d: 'As equipes trabalham dia e noite: o dobro.', cost: 4e6, kind: 'crews', mult: 2 },
  { id: 'capacete', n: 'Capacete com lanterna', d: 'Na obra, o dinheiro rende o triplo.', cost: 15e6, kind: 'hands', mult: 3 },
  { id: 'licitacao', n: 'Licitação nacional', d: 'Cada prédio paga o dobro.', cost: 1.5e9, kind: 'money', mult: 2 },
  { id: 'logistica', n: 'Logística por satélite', d: 'Equipes 2 vezes mais rápidas.', cost: 400e9, kind: 'crews', mult: 2 },
  { id: 'bolsa', n: 'Ações na bolsa', d: 'Cada prédio paga o dobro.', cost: 60e12, kind: 'money', mult: 2 }
];

/** A obra: quanto paga (em prédios da etapa) cada prédio do quarteirão e o quarteirão inteiro. */
export const HANDS = {
  perBuilding: 4, // prédio do quarteirão abaixo: 4 × o valor de um prédio da etapa
  perVoxels: 2, // e mais 2 × o valor espalhados pelos blocos dele (o dinheiro pinga a cada golpe)
  blockBonus: 10, // quarteirão limpo: 10 × o valor…
  blockSeconds: 30, // …mais 30 s do que as equipes rendem
  fallen: 0.4 // sobrou menos de 40% do prédio de pé: o resto desaba sozinho e ele conta como abaixo
};
/** Fora do jogo, as equipes trabalham no máximo isso (segundos). */
export const OFFLINE_CAP = 8 * 3600;
/** Nova Terra: cada planeta inteiro posto abaixo multiplica tudo por (1 + PRESTIGE × planetas). */
export const PRESTIGE = 1;
