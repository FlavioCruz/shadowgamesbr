/** O Porto (A Invicta): o Centro Histórico e Gaia primeiro, depois o Grande Porto. */
import { CELL, ESTACAO_BAY, ESTACAO_FLOOR } from '../../src/cidade/data/atlas.ts';
import type { CityDef } from '../cidade/city.ts';

export const CITY: CityDef = {
  id: 'porto',
  game: 'a-invicta',
  name: 'Porto',
  origin: { lon: -8.611, lat: 41.141 }, // a Ribeira
  scales: [
    { id: 'piloto', name: 'Zona piloto (Centro Histórico e Gaia)', bbox: [-8.635, 41.132, -8.595, 41.158], mapRes: 2 },
    { id: 'completo', name: 'Grande Porto', bbox: [-8.72, 41.08, -8.5, 41.26], mapRes: 4 }
  ],
  // o centro do Porto, a frente ribeirinha de Gaia, Miragaia e Massarelos
  cores: [
    { lon: -8.6115, lat: 41.1445, r: 1150 },
    { lon: -8.6125, lat: 41.1368, r: 650 },
    { lon: -8.6235, lat: 41.1425, r: 700 }
  ],
  landmarks: [
    { re: /torre dos cl[ée]rigos/i, cell: CELL.granito, minH: 66, spire: 10, spireCell: CELL.granito },
    { re: /igreja dos cl[ée]rigos/i, cell: CELL.granito, minH: 22 },
    { re: /^s[ée] (do porto|catedral)|catedral do porto|^s[ée]$/i, cell: CELL.granito, minH: 24 },
    { re: /c[âa]mara municipal do porto|paços do concelho/i, cell: CELL.granito, minH: 28 },
    { re: /pal[áa]cio da bolsa/i, cell: CELL.granito, minH: 20 },
    { re: /esta[çc][ãa]o (ferrovi[áa]ria )?de s[ãa]o bento/i, cell: CELL.estacao, minH: 17, mansard: 5, bay: ESTACAO_BAY, floor: ESTACAO_FLOOR },
    { re: /serra do pilar/i, cell: CELL.granito, minH: 20 },
    // a Casa da Música: o poliedro branco de faces inclinadas (não a cobertura da estação de autocarros com o mesmo nome)
    { re: /casa da m[úu]sica/i, cell: CELL.betao, minH: 26, facet: true, skip: /^roof$/ },
    { re: /est[áa]dio do drag[ãa]o|est[áa]dio do bessa/i, cell: CELL.betao, minH: 30 },
    { re: /igreja|capela|convento|mosteiro|bas[íi]lica/i, cell: CELL.granito },
    // o Paço Episcopal, ao lado da Sé: reboco branco com as cantarias de granito (os cunhais e as molduras saem pela regra
    // do centro histórico); era granito escuro de ponta a ponta (o par da Sé)
    { re: /pa[çc]o episcopal|pa[çc]o dos arcebispos/i, cell: CELL.reboco, color: 0xf1efe8 },
    { re: /mercado do bolh[ãa]o|teatro|museu|pal[áa]cio/i, cell: CELL.granito }
  ],
  palette: [0xd9a441, 0xd98b6c, 0xe3a6a0, 0x8fb3d1, 0xe8cf6a, 0x9cbf8a, 0xece6d8, 0xc46a4a, 0xb9a1c9, 0xf0dcb4, 0x7fa7a0],
  // o centro histórico: reboco, azulejo e cantaria. Fora dele, os escritórios, o comércio e os hotéis com vidro ou
  // betão em banda; o resto (no Porto quase tudo habitação dos anos 50 a 90: Constituição, Boavista, Gaia,
  // Matosinhos) com pastilha, reboco ou azulejo e varandas. Antes os altos eram todos vidro ou betão em banda, e os
  // blocos de habitação pareciam escritórios (pares foto × jogo da Fase 6)
  facade: (r, hw, h, ctx) =>
    // o coração da Baixa (Aliados, Sá da Bandeira, Santa Catarina): os prédios altos são de cantaria de granito
    hw > 0.5 && h >= 15 && h < 40
      ? r < 0.45
        ? CELL.granito
        : r < 0.85
          ? CELL.reboco
          : CELL.azulejo
      // (o azulejo nas casas antigas estreitas, até 15 m; os mais altos destas zonas com reboco, pedra clara ou pastilha: o
      // par da marginal de Matosinhos, um prédio de pedra clara que saía de azulejo)
      : hw > 0.15 && h < 26
      ? h < 15
        ? r < 0.62
          ? CELL.reboco
          : r < 0.86
            ? CELL.azulejo
            : CELL.granito
        : r < 0.45
          ? CELL.reboco
          : r < 0.8
            ? CELL.granito
            : CELL.pastilha
      // (commercial e retail não: no Porto e em Gaia são quase sempre prédios de habitação com lojas em baixo, e saíam como
      // escritórios de vidro: o par do centro de Gaia)
      : /^(office|hotel|hospital|university|college|public|government|civic|industrial)$/.test(ctx.kind)
        ? h > 22
          ? r < 0.45
            ? CELL.vidro
            : CELL.moderno
          : r < 0.55
            ? CELL.moderno
            : CELL.reboco
        // (os de habitação do OSM nunca de escritório; os outros altos com menos: o par do centro de Gaia)
        : h > 22
          ? /^(apartments|residential|dormitory)$/.test(ctx.kind)
            ? r < 0.6
              ? CELL.pastilha
              : CELL.reboco
            : r < 0.5
              ? CELL.pastilha
              : r < 0.82
                ? CELL.reboco
                : r < 0.94
                  ? CELL.moderno
                  : CELL.vidro
          : r < 0.5
            ? CELL.reboco
            : r < 0.66
              ? CELL.azulejo
              : r < 0.94 || /^(apartments|residential|dormitory)$/.test(ctx.kind)
                ? CELL.pastilha
                : CELL.moderno,
  // a telha em três quartos dos telhados que a podem ter (nos pares aéreos dos Aliados e de São Bento o jogo tinha o dobro
  // dos píxeis cor de telha do ortofoto: no Porto antigo há muitas coberturas planas e de zinco)
  tileRoofs: 0.75,
  // (as palmeiras inteiras só na marginal, até 150 m do mar; eram 400 m e chegavam às ruas do centro de Matosinhos)
  trees: { street: 0.15, avenue: 0.7, avenuePalms: 0.08, palmCoast: [150, 1500, 0.03] },
  // fiação aérea nos bairros de fora (no centro os cabos vão enterrados)
  streetWires: 0.3,
  acUnits: 0.08,
  guideSigns: 'blue',
  graffiti: 0.15,
  fenceRailing: 0.45,
  // as escadas do Porto (Codeçal, Guindais, Vitória) são de granito
  stairs: 'granito',
  // as moradias do Porto: muitas com sebe ou muro baixo de granito com gradil (Foz, Paranhos, Leça)
  fronts: { hedge: 0.25, railing: 0.35 },
  shopStreets: 0.55,
  slateRoofs: 0.45,
  pilotis: 0.08,
  // o OSM recortado do extrato de Portugal (Geofabrik)
  pbf: 'europe/portugal',
  // o terreno do levantamento Lidar da DGT (MDT de 2 m), baixado com pipeline/cache/dgt_baixar.py
  lidar: 'lidar/MDT-2m',
  lidarSurface: 'lidar/MDS-2m',
  lidarCredit: 'Modelos Digitais do Terreno e de Superfície LiDAR © Direção-Geral do Território (DGT), CC BY 4.0, reamostrados (o relevo e a altura dos prédios)',
  arches: [
    { key: 'luiz', re: /luiz|lu[íi]s i/i, iron: true },
    { key: 'mariapia', re: /maria pia/i, iron: true },
    { key: 'infante', re: /infante/i },
    { key: 'arrabida', re: /arr[áa]bida/i }
  ],
  customBridge: 'luiz',
  reportBridges: /luiz|infante|maria pia|arr[áa]bida|s[ãa]o jo[ãa]o|freixo/i,
  places: [
    ['aliados', 'Avenida dos Aliados', -8.611, 41.148],
    ['ribeira', 'Cais da Ribeira', -8.6133, 41.1405],
    ['clerigos', 'Torre dos Clérigos', -8.6142, 41.1459],
    ['se', 'Sé do Porto', -8.6112, 41.1424],
    ['sao-bento', 'Estação de São Bento', -8.6106, 41.1455],
    ['fontainhas', 'Fontainhas', -8.6045, 41.1418],
    ['gaia', 'Cais de Gaia', -8.614, 41.1375],
    ['serra-do-pilar', 'Serra do Pilar', -8.6078, 41.1383],
    // o Grande Porto
    ['casa-da-musica', 'Casa da Música', -8.6307, 41.1588],
    ['foz', 'Foz do Douro', -8.6745, 41.15],
    ['parque-cidade', 'Parque da Cidade', -8.678, 41.169],
    ['matosinhos', 'Praia de Matosinhos', -8.693, 41.182],
    ['dragao', 'Estádio do Dragão', -8.5837, 41.1617],
    ['sao-joao', 'Hospital de São João', -8.6005, 41.1817],
    ['aeroporto', 'Aeroporto Francisco Sá Carneiro', -8.6781, 41.237],
    ['maia', 'Maia', -8.623, 41.235],
    ['gondomar', 'Gondomar', -8.532, 41.144]
  ],
  deckPlaces: [
    ['luiz-inferior', 'Ponte Luiz I (tabuleiro inferior)', /luiz|lu[íi]s i/i, 1],
    ['luiz-superior', 'Ponte Luiz I (tabuleiro superior)', /luiz|lu[íi]s i/i, 2]
  ]
};
