/**
 * O Porto para o motor das cidades (src/cidade/): os dados do mapa, o sol de fim de maio, a partida em
 * frente a São Bento, as marcas inventadas (com slogans do Porto), as matrículas portuguesas e o átrio da
 * estação.
 */
import { t } from './i18n.ts';
import type { City } from '../../cidade/city.ts';

export const PORTO: City = {
  id: 'a-invicta',
  settingsKey: 'aInvicta.v1',
  data: 'a-invicta/completo',
  sun: { lat: 41.15, lon: -8.61, utc: 1, day: 150 },
  // na rua em frente à estação, virado para norte (para a Avenida dos Aliados)
  start: { id: 'sao-bento', name: 'Estação de São Bento', x: 16, z: -470, y: 70, yaw: -0.14 },
  shops: [
    { name: 'Café Invicta', bg: '#1d3b2a', fg: '#f2e6c8', kind: 'cafe' },
    { name: 'Pastelaria Nata Feliz', bg: '#f4efe2', fg: '#7a2b1c', kind: 'cafe' },
    { name: 'Talho do Tripeiro', bg: '#7a1414', fg: '#ffffff', kind: 'mercearia' },
    { name: 'Ourivesaria Ouro Fino', bg: '#0e0e0e', fg: '#d8b45a', kind: 'loja' },
    { name: 'Mercearia da Esquina', bg: '#2b4a7a', fg: '#ffffff', kind: 'mercearia' },
    { name: 'Barbearia O Bigode', bg: '#141414', fg: '#e0e0e0', kind: 'barbearia' },
    { name: 'Tasca do Zé Gordo', bg: '#5a3a1a', fg: '#f6d98c', kind: 'cafe' },
    { name: 'Farmácia Saudável', bg: '#ffffff', fg: '#1c8a3c', kind: 'loja' },
    { name: 'Francesinha Express', bg: '#c8281e', fg: '#ffe08a', kind: 'cafe' },
    { name: 'Livraria Página Torta', bg: '#2a2a40', fg: '#e8e4d0', kind: 'loja' },
    { name: 'Bacalhau 24 Horas', bg: '#123a5c', fg: '#f0f0f0', kind: 'mercearia' },
    { name: 'Sapataria Pé de Chumbo', bg: '#3a2a20', fg: '#f0d0a0', kind: 'loja' },
    { name: 'Conservas Sardinha Lda.', bg: '#e8c840', fg: '#1a2a5a', kind: 'mercearia' },
    { name: 'Óptica Vê Melhor', bg: '#f0f0f0', fg: '#1a1a1a', kind: 'loja' },
    { name: 'Papelaria Clips', bg: '#e8742a', fg: '#ffffff', kind: 'loja' },
    { name: 'Retrosaria Linha Fina', bg: '#6a2a4a', fg: '#f4e0ea', kind: 'loja' }
  ],
  ads: [
    { brand: 'TRIPEIRO COLA', line: 'Sabe a tripas.\nNão sabe mal.', sub: 'Refrigerante oficial do Norte.', bg: '#b3121f', fg: '#ffffff', accent: '#ffd24a' },
    { brand: 'NEVOEIRO', line: 'O seguro que\nnão se vê.', sub: 'Também não paga. Mas é barato.', bg: '#2b3b52', fg: '#e8eef6', accent: '#8fb3d8' },
    { brand: 'ALUGA-SE', line: 'T0 com vista\npara o T1 ao lado.', sub: '1450 €/mês. Despesas à parte.', bg: '#f2efe8', fg: '#1a1a1a', accent: '#e0402a' },
    { brand: 'PIMBA FM', line: 'A rádio que\nnão sai da cabeça.', sub: '99,9 · Por mais que tentes.', bg: '#5a1a8a', fg: '#ffffff', accent: '#ffcf3a' },
    { brand: 'FRANCESINHA+', line: '3000 calorias.\nZero arrependimentos.', sub: 'Agora com molho de entrega.', bg: '#e2a21a', fg: '#2a1408', accent: '#b3121f' },
    { brand: 'METRO DA PRAIA', line: 'Chega à Foz\nem 45 minutos.', sub: 'Ou 90. Depende da maré.', bg: '#1a7a8a', fg: '#ffffff', accent: '#ffe27a' },
    { brand: 'BANCO DO TACHO', line: 'Crédito a 50 anos.\nA casa é dos netos.', sub: 'Juros? Não perguntes.', bg: '#1d2a1d', fg: '#e8f0d8', accent: '#7ac84a' },
    { brand: 'TELEMÓVEL 9', line: 'Ecrã partido\nde série.', sub: 'Já vem pronto para a calçada.', bg: '#101014', fg: '#ffffff', accent: '#3ad2ff' }
  ],
  plates: 'pt',
  // plátano, tília, magnólia e carvalho; pinheiro-manso, pinheiro-bravo e eucalipto; o coqueiro dos jardins
  trees: { broad: [0, 0, 3, 4, 7], conifer: [1, 5, 6], palm: [2], shrub: [13, 13, 14] },
  // fim de tarde: o sol baixo e quente pelas ruas
  hour: 16.5,
  // a relva do Porto é verde (clima atlântico): sem isto a textura saía cor de palha, quase areia, nos parques
  grassTint: [0.76, 0.93, 0.72],
  trafficCars: 70,
  // os passeios do Porto: granito (cubos cinzentos e lajes), alguma calçada branca; sem as ondas de Lisboa e do Rio
  walk: { style: 'granito' },
  weather: { rain: 0.3 },
  // o Atlântico sobre a areia de Matosinhos e da Foz: verde-acinzentado
  shallowTint: [0.09, 0.22, 0.19],
  // a areia clara até à água nas praias do Atlântico (Matosinhos, Foz, Gaia); da foz para dentro, as margens do
  // Douro são pedra e lodo
  seaBeaches: { westOf: -8.669 },
  // o átrio da estação (do OSM: a parte "Átrio da Estação Ferroviária de São Bento"); a fachada olha a oeste
  halls: [{ id: 'sao-bento', a: [30.7, -486.7], b: [34.8, -528.2], depth: 16, height: 11, outward: -1 }],
  text: { back: t('Voltar ao Porto'), swimming: t('A nadar no Douro'), sunk: t('O carro foi ao fundo do Douro.') }
};
