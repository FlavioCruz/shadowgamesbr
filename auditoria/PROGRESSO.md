# Progresso das correções

A memória do trabalho entre uma vez e outra (`PROMPT-CORRECOES.md`, "Rodando sem supervisão"). Uma entrada curta por rodada: o que mudou, os números antes e depois, onde estão as capturas, o que falta. O estado de cada critério fica na tabela; as rodadas vêm depois, da mais nova para a mais antiga.

## Estado dos critérios

| Fase | Critério | Antes | Agora | Meta | Estado |
|---|---|---|---|---|---|
| 0 | Porto: cota dos lugares contra o real (Lidar DGT) | até 70 m abaixo | | < 5 m | em curso |
| 0 | Porto: pontos de rua > 10 m abaixo do satélite (`relevo-dsm.py porto`) | 52% | | 0% | em curso |
| 1 | Porto: erro mediano de cota nas ruas, contra o Lidar (`relevo-comparar.py porto`) | 9,8 m | | ≤ 0,5 m | em curso |
| 1 | Porto: pontos de rua com erro > 2 m | 78,4% | | ≤ 3% | em curso |
| 1 | Porto: trechos planos com > 5% de rampa no jogo | 47,1% | | ≤ 1% | |
| 1 | Rio: erro mediano de cota nas ruas (`relevo-comparar.py rio`) | 1,75 m | | ≤ 0,5 m | |
| 1 | Rio: pontos de rua com erro > 2 m | 47% | | ≤ 3% | |
| 1 | Rio: trechos planos com > 5% de rampa | 7,8% | | ≤ 1% | |
| 1 | Rio: ladeiras reais achatadas | 43% | | ≤ 5% | |
| 1 | Blocos com água afundada (`agua-afundada.ts`) | 376 / 232 | | 0 | |
| 1 | Ruas de carro abaixo da água (`ruas-inundadas.ts`) | 67,4 km / 9,6 km | | 0 | |
| 1 | Cursos d'água a céu aberto presentes | só os que têm área | | ≥ 95% | |
| 1 | Paquetá no mapa | fora | | dentro | |

As fases seguintes (empacotamento, 2 a 6) entram na tabela quando começarem.

## Perguntas ao dono

(nenhuma por enquanto)

## Rodadas

### 06/12 — Fase 0, rodada 1: o Porto passa a usar o terreno Lidar

- **Decisão:** em vez de só desligar a "envoltória" de `withoutBuildings`, o Porto passou direto para o terreno Lidar da DGT (o MDT de 2 m que o dono mandou baixar), que é a correção da Fase 1 para o Porto. Novo `pipeline/cidade/lidar.ts`: lê os blocos GeoTIFF, reprojeta de EPSG:3763 para a grelha em longitude/latitude que o gerador já usa, com 4 m de passo, e marca o relevo como `bare` (sem a remoção de prédios, a abertura e a correção dos cumes; fica só o desfoque de 1 pixel). Onde não há bloco, usa o Copernicus. A cidade liga-o com `lidar: 'lidar/MDT-2m'` em `pipeline/cidades/porto.ts`.
- **Ferramenta corrigida:** `relevo-lidar-porto.py` tratava o ponto de amarração dos blocos como canto; é o centro do primeiro pixel ("pixel é ponto"). O desvio era de 1 m. Nova `cotas-lugares.py`: as cotas dos lugares do manifesto contra o Lidar.
- **Medida de partida do Porto contra o Lidar** (mapa publicado 0.13.1, 597 pontos de rua): erro mediano 9,8 m; erro > 2 m em 78,4%, > 10 m em 49,1%; 72% abaixo do real; 47,1% dos trechos planos com mais de 5% de rampa.
- **Escala piloto refeita com o Lidar:** os 9 lugares dentro dela ficaram a menos de 0,5 m do real (Clérigos 78,1 contra 78,0; Sé 76,2 contra 76,3; São Bento 56,3 contra 56,7; Casa da Música 85,7 contra 85,6). O tabuleiro de cima da Luiz I passou de 53,6 m para 60,4 m.
- **Rio:** a mesma regra da envoltória rebaixou morros habitados (Rua Orica 12,5 m contra 57 m). Fica para a Fase 1, onde o relevo do Rio vai ser corrigido contra o Lidar da Prefeitura; com essa correção a regra deixa de ser precisa. Não mexi no Rio na Fase 0 para não estragar Copacabana sem ter a correção certa.
- **A seguir:** esperar os blocos da margem (458), gerar o `completo`, medir, testar, publicar.
