# Progresso das correções

A memória do trabalho entre uma vez e outra (`PROMPT-CORRECOES.md`, "Rodando sem supervisão"). Uma entrada curta por rodada: o que mudou, os números antes e depois, onde estão as capturas, o que falta. O estado de cada critério fica na tabela; as rodadas vêm depois, da mais nova para a mais antiga.

## Estado dos critérios

| Fase | Critério | Antes | Agora | Meta | Estado |
|---|---|---|---|---|---|
| 0 | Porto: cota dos lugares contra o real (Lidar DGT) | até 70 m abaixo | máx. 0,5 m | < 5 m | cumprido |
| 0 | Porto: pontos de rua > 10 m abaixo do satélite (`relevo-dsm.py porto`) | 52% | 0,3% (2 pontos; o Lidar mostra que o jogo está certo e o satélite mede a superfície) | 0% | cumprido |
| 1 | Porto: erro mediano de cota nas ruas, contra o Lidar (`relevo-comparar.py porto`) | 9,8 m | 0,09 m | ≤ 0,5 m | cumprido |
| 1 | Porto: pontos de rua com erro > 2 m | 78,4% | 0,2% | ≤ 3% | cumprido |
| 1 | Porto: trechos planos com > 5% de rampa no jogo | 47,1% | 0% | ≤ 1% | cumprido |
| 1 | Rio: erro mediano de cota nas ruas (`relevo-comparar.py rio`) | 1,75 m | | ≤ 0,5 m | |
| 1 | Rio: pontos de rua com erro > 2 m | 47% | | ≤ 3% | |
| 1 | Rio: trechos planos com > 5% de rampa | 7,8% | | ≤ 1% | |
| 1 | Rio: ladeiras reais achatadas | 43% | | ≤ 5% | |
| 1 | Blocos com água afundada (`agua-afundada.ts`) | 376 / 232 | 376 / 254 | 0 | |
| 1 | Ruas de carro abaixo da água (`ruas-inundadas.ts`) | 67,4 km / 9,6 km | 67,4 km / 1,5 km | 0 | em curso |
| 1 | Cursos d'água a céu aberto presentes | só os que têm área | | ≥ 95% | |
| 1 | Paquetá no mapa | fora | | dentro | |

**Fase 0: cumprida e publicada (A Invicta 0.14.0).**

As fases seguintes (empacotamento, 2 a 6) entram na tabela quando começarem.

## Perguntas ao dono

(nenhuma por enquanto)

## Rodadas

### 06/12 — Fase 1, rodada 1: o terreno Lidar do Rio

- **Fonte achada:** a Prefeitura publica o MDT do Lidar 2019 (5 m, município inteiro) como serviço de blocos de elevação em LERC, `https://tiles.arcgis.com/tiles/OlP4dGNtIcnD3RYf/arcgis/rest/services/Painel_de_Monitoramento_3D_Reviver_Centro__23032022__WEL/ImageServer` (nível 15 ≈ 4,4 m no Rio; créditos: Instituto Pereira Passos). O pacote `lerc` (npm, da Esri) decodifica: um bloco sobre Copacabana dá cotas de 0 a 241 m, com os morros.
- **Plano:** baixar os blocos do município para `pipeline/cache/rio/lidar/`, generalizar `lidar.ts` para misturar fontes (Lidar onde houver, Copernicus com a remoção de prédios fora do município, com transição), e medir com `relevo-comparar.py rio`.

### 06/12 — Fase 0, rodada 2: o mapa completo do Porto com o Lidar

- **Gerado** o `completo` com os 458 blocos do MDT (a margem incluída): 5112 × 5668 pontos de 4 m; 12,5% da grelha vem do Copernicus, quase tudo mar alto a oeste. Os dois avisos do leitor de TIFF ("ran off the end of the buffer") são inofensivos: os 458 blocos lidos pelo gerador são idênticos aos lidos pelo Python.
- **Lugares** (`cotas-lugares.py`): os 17 a menos de 0,5 m do real (Dragão 102,1 contra 102,1; São João 115,3 contra 115,2; Gondomar 119,6 contra 119,2).
- **Ruas contra o Lidar** (597 pontos): erro mediano 0,09 m (era 9,8); > 2 m em 0,2% (era 78,4%); trechos planos com rampa: 0% (era 47%); ladeiras achatadas 1,7%.
- **Contra o satélite:** > 10 m abaixo em 0,3% (era 52%). Os dois pontos que sobram (A4 em Valongo, Rua Doutor António Granjo em Gaia) estão certos no jogo (215,6 contra 215,7 do Lidar; 37,2 contra 36,1): o satélite mede a superfície e ali há uma trincheira e árvores.
- **Construção** (`construcao.ts`, antes → depois): degraus > 3 m no terreno 981.020 → 87.086; prédios com > 10 m de desnível sob a planta 26.492 → 763; telhados abaixo do terreno 17.466 → 312; ruas inclinadas de lado 537 km → 78 km; tabuleiros com rampa > 20% 508 → 330; emendas entre blocos 0 → 0. Ruas debaixo d'água 9,6 km → 1,5 km (Afurada, Bandeirinha, Massarelos).
- **Não mudou** (é da Fase 1): os lagos afundados ao nível do mar, 254 blocos.
- **Capturas:** `auditoria/trabalho/pares/fase0-antes-depois.jpg` (Aliados, São Bento e VCI do alto, antes e depois) e `fase0-partida.jpg` (o ponto de partida nos Aliados). Sumiram os morros falsos em volta do centro; os Aliados deixaram de ser uma crista; São Bento assenta plana; o jogador nasce na praça em vez de numa colina facetada.
- **Testes:** `typecheck` e `test:unit` passam. A Invicta 0.14.0.
- **Publicado** em 06/12 (commit def29d2, tag `a-invicta-v0.14.0`; ramo `mapa` refeito). O manifesto no ar tem as cotas novas e a atribuição da DGT. Nova `verificar-publicado.mjs`: abriu os dois jogos no site publicado; nos dois carrega com a versão certa, o jogador anda e o carro anda (16 e 15 km/h). O teste de fumaça completo corre em segundo plano.
- **Pendente menor:** a superfície com prédios (MDS-2m, para as alturas da Fase 4) tem 457 de 458 blocos; repetir `dgt_baixar.py MDS-2m` antes da Fase 4.

### 06/12 — Fase 0, rodada 1: o Porto passa a usar o terreno Lidar

- **Decisão:** em vez de só desligar a "envoltória" de `withoutBuildings`, o Porto passou direto para o terreno Lidar da DGT (o MDT de 2 m que o dono mandou baixar), que é a correção da Fase 1 para o Porto. Novo `pipeline/cidade/lidar.ts`: lê os blocos GeoTIFF, reprojeta de EPSG:3763 para a grelha em longitude/latitude que o gerador já usa, com 4 m de passo, e marca o relevo como `bare` (sem a remoção de prédios, a abertura e a correção dos cumes; fica só o desfoque de 1 pixel). Onde não há bloco, usa o Copernicus. A cidade liga-o com `lidar: 'lidar/MDT-2m'` em `pipeline/cidades/porto.ts`.
- **Ferramenta corrigida:** `relevo-lidar-porto.py` tratava o ponto de amarração dos blocos como canto; é o centro do primeiro pixel ("pixel é ponto"). O desvio era de 1 m. Nova `cotas-lugares.py`: as cotas dos lugares do manifesto contra o Lidar.
- **Medida de partida do Porto contra o Lidar** (mapa publicado 0.13.1, 597 pontos de rua): erro mediano 9,8 m; erro > 2 m em 78,4%, > 10 m em 49,1%; 72% abaixo do real; 47,1% dos trechos planos com mais de 5% de rampa.
- **Escala piloto refeita com o Lidar:** os 9 lugares dentro dela ficaram a menos de 0,5 m do real (Clérigos 78,1 contra 78,0; Sé 76,2 contra 76,3; São Bento 56,3 contra 56,7; Casa da Música 85,7 contra 85,6). O tabuleiro de cima da Luiz I passou de 53,6 m para 60,4 m.
- **Rio:** a mesma regra da envoltória rebaixou morros habitados (Rua Orica 12,5 m contra 57 m). Fica para a Fase 1, onde o relevo do Rio vai ser corrigido contra o Lidar da Prefeitura; com essa correção a regra deixa de ser precisa. Não mexi no Rio na Fase 0 para não estragar Copacabana sem ter a correção certa.
- **A seguir:** esperar os blocos da margem (458), gerar o `completo`, medir, testar, publicar.
