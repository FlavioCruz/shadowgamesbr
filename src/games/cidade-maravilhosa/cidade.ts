/**
 * O Rio de Janeiro para o motor das cidades (src/cidade/): a Zona Norte, de Vila Isabel, Grajaú e Andaraí ao Méier e ao Jacarezinho, o
 * sol de março, a partida na Praça Barão de Drummond, as marcas inventadas (com humor carioca), as placas do
 * Mercosul.
 */
import { t } from './i18n.ts';
import type { City } from '../../cidade/city.ts';

export const RIO: City = {
  id: 'cidade-maravilhosa',
  settingsKey: 'cidadeMaravilhosa.v1',
  data: 'cidade-maravilhosa/metropole',
  sun: { lat: -22.917, lon: -43.251, utc: -3, day: 60 },
  // no Boulevard 28 de Setembro, junto à praça, virado para leste (para o Maracanã)
  start: { id: 'drummond', name: 'Praça Barão de Drummond', x: 30, z: 5, y: 23, yaw: -Math.PI / 2 },
  shops: [
    { name: 'Padaria Pão Nosso', bg: '#f3e2b8', fg: '#7a3b12', kind: 'cafe' },
    { name: 'Botequim do Noel', bg: '#1d3b2a', fg: '#f2e6c8', kind: 'cafe' },
    { name: 'Açaí da Esquina', bg: '#4a1a5a', fg: '#ffffff', kind: 'cafe' },
    { name: 'Farmácia Bem-Estar', bg: '#ffffff', fg: '#1c8a3c', kind: 'loja' },
    { name: 'Mercadinho Boa Vista', bg: '#2b4a7a', fg: '#ffffff', kind: 'mercearia' },
    { name: 'Barbearia Navalha de Ouro', bg: '#141414', fg: '#d8b45a', kind: 'barbearia' },
    { name: 'Lanchonete Salgadão', bg: '#e8742a', fg: '#ffffff', kind: 'cafe' },
    { name: 'Bar Samba de Raiz', bg: '#7a1414', fg: '#ffe08a', kind: 'cafe' },
    { name: 'Ótica Enxerga Bem', bg: '#f0f0f0', fg: '#1a1a1a', kind: 'loja' },
    { name: 'Hortifruti Sacolão', bg: '#2f7a2a', fg: '#fff6c8', kind: 'mercearia' },
    { name: 'Pet Shop Au Au', bg: '#3ab0d8', fg: '#ffffff', kind: 'loja' },
    { name: 'Sapataria Pé Quente', bg: '#3a2a20', fg: '#f0d0a0', kind: 'loja' },
    { name: 'Chaveiro 24 Horas', bg: '#f2c500', fg: '#111111', kind: 'loja' },
    { name: 'Loja de Tudo 1,99', bg: '#c8281e', fg: '#ffffff', kind: 'loja' },
    { name: 'Salão Cabelo & Cia', bg: '#f4d0e0', fg: '#6a1a3a', kind: 'barbearia' },
    { name: 'Papelaria Clips', bg: '#1a6a8a', fg: '#ffffff', kind: 'loja' }
  ],
  ads: [
    { brand: 'GUARANÁ TROPICÃO', line: 'Mais gelado que\no ar do ônibus.', sub: 'Quando o ar funciona.', bg: '#1f8a3a', fg: '#ffffff', accent: '#ffd24a' },
    { brand: 'CHUVA S.A.', line: 'Seguro contra\nalagamento.', sub: 'Cobertura até o meio-fio.', bg: '#2b3b52', fg: '#e8eef6', accent: '#8fb3d8' },
    { brand: 'ALUGA-SE', line: 'Quarto e sala\ncom vista pro muro.', sub: 'R$ 3.900 + condomínio + IPTU.', bg: '#f2efe8', fg: '#1a1a1a', accent: '#e0402a' },
    { brand: 'RÁDIO PAGODÃO', line: 'Pagode 24 horas.\nSem intervalo.', sub: '105,9 · Nem que você peça.', bg: '#5a1a8a', fg: '#ffffff', accent: '#ffcf3a' },
    { brand: 'BISCOITO VENTANIA', line: 'Tão leve que\nsome no ar.', sub: 'Sobra só o farelo.', bg: '#f2b21a', fg: '#2a1408', accent: '#c8281e' },
    { brand: 'METRÔ DO GRAJAÚ', line: 'Prometido\ndesde sempre.', sub: 'Agora vai. Talvez.', bg: '#1a7a8a', fg: '#ffffff', accent: '#ffe27a' },
    { brand: 'BANCO DO JEITINHO', line: 'Crédito na hora.\nJuros pra sempre.', sub: 'Parcela até o neto.', bg: '#1d2a1d', fg: '#e8f0d8', accent: '#7ac84a' },
    { brand: 'CELULAR 13', line: 'Bateria que dura\num samba-enredo.', sub: 'Carrega na concentração.', bg: '#101014', fg: '#ffffff', accent: '#3ad2ff' }
  ],
  plates: 'br',
  // amendoeira, oiti, mangueira, pau-ferro e o plátano das praças; o pinheiro e o eucalipto dos morros; coqueiro e
  // palmeira-imperial
  trees: { broad: [8, 9, 11, 12, 9, 8], conifer: [6, 1], palm: [2, 2, 10], shrub: [13, 14] },
  halls: [],
  text: { back: t('Voltar ao Rio'), swimming: t('Nadando'), sunk: t('O carro afundou.') },
  // fim de tarde: o sol baixo e quente
  hour: 16,
  weather: { rain: 0.2 },
  // o turquesa do mar sobre a areia (Copacabana, Ipanema)
  shallowTint: [0.06, 0.42, 0.4],
  // a calçada portuguesa; as ondas de basalto no calçadão de Copacabana e no de Ipanema e Leblon
  walk: { style: 'calcada', cycleYellow: true, waves: [[-43.1862, -22.9762, 1400], [-43.1752, -22.9648, 1300], [-43.2045, -22.9868, 1500], [-43.2235, -22.9875, 900]] },
  // o Metrô (prateado com laranja), os trens da SuperVia e o VLT do Centro (branco, articulado)
  rail: { metro: 0xe86a1c, train: 0xf0b400, tram: 0xf4f6f8, modernTram: true },
  // (as ruas do Rio nas fotos têm muito mais carros que as do jogo: Paulo de Frontin, Atlântica, Leblon)
  trafficCars: 90,
  // o verde tropical (a foto da relva é de um prado europeu, mais seco)
  // (de cima a relva era verde-amarela, (135,134,73) no Santos Dumont; os ortofotos dão (118,127,109))
  grassTint: [0.64, 0.9, 0.68],
  // o mar do Rio, azul-esverdeado (a baía um pouco mais verde, o oceano mais azul: um tom no meio)
  waterTint: [0.012, 0.05, 0.07],
  seaBeaches: true
};
