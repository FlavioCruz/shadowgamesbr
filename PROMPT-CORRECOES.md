# Corrigir as cidades e levá-las ao nível do GTA V

Você vai trabalhar nos dois jogos de cidade do shadowgames, na pasta `D:\coding\shadowgames`: **A Invicta** (Porto) e **Cidade Maravilhosa** (Rio de Janeiro e Niterói). São mundos abertos no estilo GTA que rodam no navegador (só computador), em three.js r128 e TypeScript, gerados a partir de dados públicos. Os dois usam o mesmo motor (`src/cidade/`) e o mesmo gerador de mapas (`pipeline/cidade/`).

O trabalho tem duas metades, nesta ordem:

1. **Fidelidade:** consertar o que está errado em relação à cidade real. Uma auditoria mediu os erros um a um.
2. **Gráficos:** tirar o aspecto de maquete "low poly" e chegar perto do GTA V, incluindo transporte público, jogador, carros e pedestres.

Você trabalha em ciclos e não para enquanto os critérios deste documento não forem cumpridos, a não ser que o dono do projeto diga que já chega.

## Leia antes de tocar em qualquer coisa

1. `CONTEXTO.md` (raiz): o motor, o gerador, as regras do projeto (commits, push, traduções, testes, finais de linha, segredos) e como capturar a tela.
2. `auditoria/AUDITORIA.md`: os erros, com a medida de cada um, a causa no código e as fontes de dados. É a sua lista de trabalho.
3. `PROMPT-GRAFICOS.md` (raiz): o pedido anterior de gráficos e a referência mínima (o Sete Colinas). Continua valendo; este documento sobe a barra.
4. `auditoria/evidencias/`: fotos reais ao lado do jogo. Olhe as imagens: elas mostram o problema melhor que os números.
5. `auditoria/dados/`: as tabelas de estações (com o nível de cada uma), a lista dos cruzamentos sem desnível, os exemplos de malha com coordenadas e os pontos das capturas.

Se você está na mesma conversa em que a auditoria foi feita, leia estes arquivos mesmo assim: o histórico pode estar resumido, e os números e as causas certas estão neles, não na memória da conversa.

## Por que este trabalho existe

O dono pediu várias vezes gráficos melhores e fidelidade à cidade, e as passadas anteriores não resolveram. Duas coisas deram errado, e você precisa evitá-las:

- **Mexeu-se na luz e no shader quando o problema era geometria e dado.** Um prédio de altura errada sobre um morro que não existe não melhora com bloom.
- **Declarou-se pronto sem medir.** A última versão publicada do Porto tem o relevo desabado (o chão dos Clérigos a 7,8 m de altitude, quando o real é 78 m) e ninguém notou, porque ninguém comparou com a realidade. Por isso cada correção aqui tem uma medida que você roda antes e depois.

## Como trabalhar: o ciclo

Para cada item:

1. **Meça antes.** Rode a ferramenta da auditoria que corresponde ao item e guarde o número.
2. **Corrija na regra, não no endereço.** A solução fica no gerador ou no motor e vale para a cidade inteira e para as próximas cidades. Só monumentos com modelo próprio são feitos à mão.
3. **Gere o mapa de novo** (primeiro uma escala pequena, para iterar rápido; depois a completa).
4. **Meça depois** com a mesma ferramenta.
5. **Olhe.** Capture o jogo no mesmo lugar e direção das fotos reais e ponha lado a lado (`auditoria/ferramentas/captura-rua.mjs`, `captura-aerea.mjs`, `pares-rua.py`, `pares-aereo.py`). Julgue com honestidade e diga o que ainda está pior que a foto.
6. **Registre** em `auditoria/PROGRESSO.md`: o item, o número antes, o número depois, as capturas, o que falta. Uma entrada curta por rodada, sem enfeite. Esse arquivo é a sua memória entre uma vez e outra.
7. Se o critério não foi atingido, volte ao passo 2. Se foi, passe ao próximo item.

Ao fim de cada fase: rode os testes do projeto, atualize versão e changelog, e publique conforme as regras do `CONTEXTO.md`. Depois de publicar, repita a auditoria completa daquela fase no mapa publicado, para pegar regressões.

Se a auditoria estiver errada num ponto (uma medida que não reflete o que se vê, uma ferramenta com defeito), conserte a ferramenta e registre no `PROGRESSO.md`. Os números são o meio; o fim é o jogo parecer a cidade.

Quando encontrar um erro que não está na auditoria, acrescente-o ao `AUDITORIA.md` com a medida e trate-o como os outros.

## Fase 0: reparo urgente (o mapa publicado do Porto está quebrado)

O passo `withoutBuildings` em `pipeline/cidade/terrain.ts` afundou o planalto do Porto em dezenas de metros e inverteu o relevo do centro. A causa é o bloco final da função, a "envoltória" (`env`): nos pixels com prédio e menos de 10% de inclinação, o chão não pode subir mais de 1% a partir do chão firme mais próximo. A regra foi feita para deixar Copacabana plana e vale para o mapa inteiro; num planalto a 800 m do rio ela dá 8 m de altitude. Antes de qualquer outra coisa, publique um mapa do Porto com o relevo são. O caminho mais curto é desligar esse bloco (ou limitá-lo à faixa junto ao mar onde ele faz sentido) até a Fase 1 trazer a solução certa. Confira também o Rio: a mesma regra rebaixou morros habitados de pouca inclinação.

**Critério:** as cotas dos lugares do manifesto voltam a ficar a menos de 5 m das da tabela A1 do `AUDITORIA.md`, e `relevo-dsm.py porto` deixa de mostrar pontos mais de 10 m abaixo do satélite.

## A área do mapa (pedido do dono)

- **Porto:** o mapa é o que já está publicado (a escala `completo`: a cidade do Porto e a parte da área metropolitana à volta dela), e o terreno Lidar tem de cobrir toda essa área, sem buracos: são 458 blocos por coleção, contando a margem de 1 km que os blocos do jogo pedem além da borda. O download cuida disso (`pipeline/cache/dgt_baixar.py`); confira a contagem antes de gerar o mapa.
- **Rio, o que falta:**
  - **Paquetá.** A ilha fica logo ao norte da borda atual do mapa (latitude -22,775) e ficou de fora. Inclua já na primeira vez que gerar o mapa de novo: é pequena, e as barcas precisam dela.
  - **A Zona Oeste** do município: Barra da Tijuca, Recreio, Jacarepaguá, Realengo, Bangu, Campo Grande, Guaratiba. O dono autorizou deixar de fora quase toda Santa Cruz se isso ajudar no tamanho (são uns 3% do mapa final, então só vale se faltar pouco). O terreno Lidar da Prefeitura cobre o município todo.
  - **O resto de São Gonçalo**, a leste da borda atual (longitude -42,96).
- **Ordem:** Paquetá entra na Fase 1. A Zona Oeste e o resto de São Gonçalo entram depois da Fase 2, quando o relevo, a água e os viadutos já saem certos do gerador; cada região nova passa pelas mesmas medidas da auditoria antes de ser publicada. Use os limites dos municípios do OSM para a área. A Baixada Fluminense e a área metropolitana do Porto continuam no roteiro para depois destas.
- **Tamanho:** no formato de hoje, o Rio com a Zona Oeste, o resto de São Gonçalo e, mais tarde, a Baixada chegaria perto de 800 MB, e com o Porto o site bateria no limite de 1 GB. Por isso o empacotamento dos blocos (seção seguinte) vem antes de crescer; com ele a mesma área fica por volta de 320 MB. Se mesmo assim não couber, gere e teste a região localmente, publique o que couber e deixe a pergunta da hospedagem nas "Perguntas ao dono".

## Empacotamento dos blocos (antes de crescer o mapa)

O dono perguntou se dá para gravar o mapa compactado como o Sete Colinas faz. Medido em 06/12:

- **O Sete Colinas** entrega o mundo inteiro em 16 arquivos que somam 13 MB. É pouco porque a área é pequena (o centro de Lisboa), mas o empacotamento é bom: um formato próprio com previsão (o relevo fica 3 vezes menor que cru, o tipo de chão 6 vezes), servido em brotli. Não copie o formato deles; a ideia é que serve.
- **Os nossos blocos** (`auditoria/ferramentas/tamanho-blocos.ts`), no mapa do Rio de 340 MB: árvores 36%, relevo 24%, plantas dos prédios 15%, malhas prontas (pontes, túneis, muros) 10%, ruas 10%, grafo 2%, objetos de rua 2%. No do Porto, de 127 MB: relevo 28%, malhas prontas 23%, árvores 21%, ruas 14%, prédios 6%.
- **O que cada mudança rende** (medido no mapa do Rio):
  - relevo com previsão (a diferença para os vizinhos, bytes altos e baixos separados): de 77 MB para 23 MB;
  - árvores de mata e de parque geradas no navegador, e as outras em 7 bytes (posição em 2 cm, escala, rotação, tipo; a altura sai do relevo): de 115 MB para menos de 29 MB;
  - ruas sem as alturas dos cantos (o jogo lê do relevo): de 32 MB para 16 MB;
  - muros e outras malhas prontas como polilinhas, montadas no navegador como já acontece com prédios e ruas;
  - brotli no lugar do gzip rende mais uns 13%, mas pede um descompressor no navegador (o `DecompressionStream` só faz gzip): deixe por último.

| Medida | Ferramenta | Hoje | Meta |
|---|---|---|---|
| Mapa do Rio, na área de hoje | tamanho de `public/cidade-maravilhosa/<escala>/` | 340 MB | até 150 MB |
| Mapa do Porto | tamanho de `public/a-invicta/completo/` | 127 MB | até 60 MB |
| Site inteiro depois das áreas novas do Rio | tamanho do que vai para o GitHub Pages | não cabe | até 700 MB, para sobrar espaço para a Baixada e para o detalhe das fases 3 a 6 |

Isto muda o formato dos blocos: suba a versão do formato, gere todos os mapas de novo e confira com `construcao.ts` que nada mudou de lugar (as emendas entre blocos continuam em zero).

## Fase 1: relevo e água

O que consertar (seções A1 a A6 da auditoria):

- **Relevo do Rio:** a referência dentro do município é o Modelo Digital de Terreno Lidar 2019 da Prefeitura (5 m, terreno já sem prédios). O serviço que a auditoria usou só devolve a cota ponto a ponto (`identify`), o que serve para medir mas não para baixar a cidade inteira: procure no Data.Rio o download em blocos desse modelo, ou as curvas de nível e os pontos cotados da cartografia municipal; se não achar, peça ao dono para solicitar ao IPP e, enquanto isso, use uma amostra em grade para corrigir o Copernicus (a diferença entre os dois, suavizada). Fora do município (Niterói, São Gonçalo, Baixada), mantenha o Copernicus com uma remoção de prédios que não apague morros habitados nem invente degraus.
- **Relevo do Porto:** o terreno real é o levantamento Lidar da DGT, que o dono já mandou baixar com a conta dele para `pipeline/cache/porto/lidar/`: `MDT-2m` (terreno sem prédios) e `MDS-2m` (superfície com prédios; a diferença entre as duas dá a altura de cada prédio, para a Fase 4). São 374 blocos de 1 km por coleção, GeoTIFF de 500 × 500 pontos a cada 2 m, em EPSG:3763, sem dado = -999. `auditoria/ferramentas/relevo-lidar-porto.py` mostra como ler (a projeção e o índice dos blocos). Se faltarem blocos, `python pipeline/cache/dgt_baixar.py` retoma o download sem pedir nada (o usuário e a senha estão em arquivos locais, fora do git; não os mostre nem os copie). Antes de mexer no relevo, meça o ponto de partida do Porto contra esse terreno, como no Rio: `relevo-pontos.py porto 600 -8.0`, `relevo-amostra.ts`, `relevo-lidar-porto.py porto`, `relevo-comparar.py porto`.
- **Água no seu nível:** lagos, açudes, tanques e rios ficam na cota do terreno em volta, não no nível do mar. Rios descem ao longo do curso.
- **Rios, canais e mangue desenhados como linha** passam a existir (leito, margens, muros de canal onde for canal).
- **Paquetá** entra no mapa (ver "A área do mapa").
- **Costa, cais e portos:** cais com muro vertical, píeres e quebra-mares como estrutura, linha de costa sem dentes de serra, nenhum cais inundado, nenhum prédio na água.

**Critérios:**

| Medida | Ferramenta | Hoje | Meta |
|---|---|---|---|
| Rio: erro mediano de cota nas ruas | `relevo-comparar.py rio` | 1,75 m | até 0,5 m |
| Rio: pontos de rua com erro acima de 2 m | idem | 47% | até 3% |
| Rio: trechos planos com mais de 5% de rampa no jogo | idem | 7,8% | até 1% |
| Rio: ladeiras reais achatadas | idem | 43% | até 5% |
| Porto: pontos mais de 10 m abaixo do satélite | `relevo-dsm.py porto` | 52% | 0% |
| Porto: erro mediano de cota nas ruas, contra o Lidar da DGT | `relevo-comparar.py porto` | medir no início | até 0,5 m |
| Porto: pontos de rua com erro acima de 2 m | idem | medir no início | até 3% |
| Blocos com água afundada | `agua-afundada.ts` | 376 (Rio), 232 (Porto) | 0 |
| Cursos d'água a céu aberto presentes | `osm-inventario.py` contra o jogo | só os que também estão desenhados como área (Douro, baía, lagoas) | pelo menos 95% dos quilômetros |
| Ruas de carro abaixo da água | `ruas-inundadas.ts` | 67,4 km (Rio), 9,6 km (Porto) | 0 |
| Leixões, Centro de Niterói, Caju, Praça XV, Ribeira, Gaia | captura aérea ao lado da ortofoto | cais e orla inundados (Leixões, Niterói) ou barranco de grama | o contorno da orla e do cais igual ao da foto |

## Fase 2: viadutos, pontes, trincheiras e túneis

Hoje o tabuleiro só ganha altura sobre a água; em terra fica a 0,6 m do chão (`pipeline/cidade/bridges.ts`). Faça os desníveis de verdade: tabuleiro com vão livre sobre o que passa por baixo, rampas de acesso com inclinação de estrada, pilares, e as vias em trincheira rebaixadas (a VCI, trechos de metrô e trem). Use a camada (`layer`) do OSM, o que cruza por baixo e as alturas conhecidas das pontes famosas.

**Critérios:**

| Medida | Ferramenta | Hoje | Meta |
|---|---|---|---|
| Cruzamentos em desnível com 5 m ou mais de vão | `cruzamentos-desnivel.py` | 7% (Rio), 12% (Porto) | pelo menos 97% |
| Tabuleiros de rua com rampa acima de 12% | `construcao.ts` | 53% e 48% | até 2% |
| Ponte Rio–Niterói, vão central | `pontes-altura.py rio` | 14 m | 72 m, com os pilares e a viga de aço |
| Arcos da Lapa com o bonde por cima | captura | uma parede de dois andares com vãos pequenos | 17 m, duas ordens de arcos brancos, o bonde em cima |
| Pontes do Douro | `pontes-altura.py porto` | perto | a menos de 3 m da cota real; a do Infante como arco único |
| Túneis de pedestre e passagens subterrâneas | `osm-inventario.py` | descartados | presentes |

## Fase 3: transporte público e trânsito

**Ordem (o dono, 06/12):** esta fase é menos importante que as outras e fica para o fim de tudo: depois da 6, da nova auditoria e da segunda volta deste protocolo (ver "Depois da Fase 6"), quando houver modelos 3D em condições (dos veículos, das pessoas e do resto que a fase pede; o dono, 06/12). As batidas zero no trânsito também ficam para depois. O que já foi feito dela (BRT, pistas de aeroporto, semáforos, trânsito com muito menos batidas) está publicado; o resto espera.

Seções D e E da auditoria. As tabelas de linhas e estações, com o nível de cada uma, estão em `auditoria/dados/`.

- **Metrô subterrâneo:** túneis, estações com plataforma e mezanino, e os acessos na rua (102 no Rio, 99 no Porto), por onde o jogador desce. A profundidade vem da camada do OSM e das poucas cotas publicadas (seção D); marque no código o que é estimativa.
- **Estações de superfície e elevadas:** plataformas, coberturas, passarelas, catenária onde há.
- **BRT do Rio:** os 195 km de corredor, as estações em nível de plataforma, os ônibus articulados.
- **Aeroportos:** pistas com marcação, caminhos de circulação, pátios, terminais, aviões parados.
- **Barcas e barcos:** as linhas da baía com os terminais; rabelos e barcos de passeio no Douro; a travessia da Afurada.
- **Teleféricos e planos inclinados:** o de Gaia e os do Rio que estão nos dados.
- **Modelos de cada cidade e de cada empresa, nessa ordem (pedido do dono):** cada veículo é modelado a partir do que roda de verdade. Primeiro a cidade (um ônibus do Rio não é um autocarro do Porto), depois a empresa que opera a linha. Pesquise fotos de cada um (Wikimedia Commons, páginas das operadoras) e anote a fonte; forma, proporções, portas, janelas e as cores da pintura seguem o real.
  - **Rio:** as composições de aço inox do MetrôRio (também nos trechos de superfície e elevados); os trens da SuperVia; o VLT Carioca (Alstom Citadis de sete módulos, sem catenária); o bonde amarelo de Santa Teresa; o trem de cremalheira do Corcovado; os ônibus urbanos de carroceria brasileira nas pinturas dos consórcios da cidade; os articulados do BRT; as barcas e os catamarãs da travessia da baía.
  - **Porto:** os veículos do Metro do Porto (o Eurotram e o Tram-train da Bombardier e as unidades novas da CRRC); os autocarros da STCP; as automotoras dos urbanos da CP; os elétricos históricos da STCP; o Funicular dos Guindais; o Teleférico de Gaia.
  - Os números e nomes das linhas, das estações e dos destinos são os reais. Os logotipos e nomes das empresas são inventados, lembrando os reais, como no resto do jogo (o dono confirmou).
- **Operação:** trens, metrô, VLT, bondes, ônibus e barcas seguem as linhas reais (as relações de rota do OSM; para ônibus do Rio também a camada da Prefeitura) e **param em todas as paradas da linha**: cada estação, cada parada de VLT e de elétrico, cada ponto de ônibus, cada terminal. Param encostados na plataforma ou no meio-fio, abrem as portas, esperam e seguem.
- **Usar o transporte como passageiro (pedido expresso do dono):** o jogador pega o transporte público como na vida real, nas duas cidades.
  - **O que tem de funcionar:** no Rio, metrô, trem, VLT, ônibus (inclusive o BRT) e barcas; no Porto, metro, comboio, autocarro e elétrico. O mesmo mecanismo serve depois ao bonde de Santa Teresa, ao Trem do Corcovado, aos teleféricos e ao funicular.
  - **Entrar pela entrada real:** o jogador vai a pé até a entrada que existe de verdade (o acesso da estação de metrô, o portão da estação de trem, o terminal das barcas, a parada do VLT, o ponto de ônibus) e segue o caminho real até a plataforma ou o cais (escadas, mezanino, passarela, ponte de embarque). Não há atalho de qualquer lugar do mapa.
  - **Embarcar:** basta entrar a pé pela porta aberta do veículo parado. Não há bilhete, catraca que bloqueie nem tecla especial.
  - **Barcas, e só elas, com destino escolhido e viagem acelerada:** ao embarcar numa barca o jogo mostra os terminais daquela linha e o jogador escolhe onde descer. A barca faz o trajeto real sobre a baía, que se vê pelas janelas, mas muito mais rápido que na vida real, sem corte nem tela de carregamento: a travessia Praça XV–Paquetá leva perto de uma hora de verdade e deve levar cerca de dois minutos no jogo; as outras, menos.
  - **Os outros modos andam na velocidade normal e sem menu de destino:** metrô, trem, VLT, bonde e ônibus seguem a linha no ritmo real, param em cada parada, e o jogador desce em qualquer uma quando a porta abre.
  - **Sempre há como embarcar:** em cada um dos cinco terminais das barcas (Praça XV, Arariboia, Charitas, Cocotá e Paquetá) há sempre pelo menos uma barca atracada, de portas abertas. Nos outros modos a espera fica abaixo de um minuto porque há serviço de sobra, e não porque um veículo aparece do nada: aumente bastante o fluxo de ônibus nas ruas e a quantidade de composições de metrô, trem, VLT e elétrico em cada linha, até um veículo passar em cada parada a intervalos de menos de um minuto.
  - **Linhas claras:** cada veículo traz o número e o nome da linha e o destino no letreiro; cada estação, parada e ponto tem a placa com as linhas que passam ali e as paradas de cada uma; o mapa mostra as linhas com cor e nome e as estações; durante a viagem a tela mostra a linha, o sentido e a próxima parada. No Porto, as linhas A a F do metro com as cores oficiais e as linhas de autocarro da STCP com o número real; no Rio, as Linhas 1, 2 e 4 do metrô, os ramais da SuperVia, as linhas 1 a 4 do VLT, as linhas das barcas e os ônibus com o número real da linha.
  - **De onde vêm as linhas e as paradas:** os arquivos GTFS oficiais, se houver acesso aberto (ônibus do Rio pela Prefeitura; STCP e Metro do Porto), e as relações de rota do OSM (1.649 linhas de ônibus no Rio, 475 no Porto, e todas as de trilhos e de barca).
  - **Por dentro:** interior modelado (piso, bancos, barras, janelas), portas que abrem e fecham com aviso antes de fechar e pelo menos 15 segundos abertas; plataforma ou cais no nível do piso; o jogador preso ao referencial do veículo enquanto está dentro (não escorrega nem atravessa a parede), com a câmera funcionando lá dentro; o mundo carregando ao longo do trajeto na velocidade acelerada, inclusive nos túneis e sobre a baía.
- **Trânsito (o dono relata que hoje os carros batem uns nos outros, entram na frente dele e batem nele, e que não há semáforo funcionando):**
  - semáforos de verdade nos cruzamentos onde existem (os dados têm 3.431 no Rio e 1.506 no Porto), com as fases coordenadas entre as vias que se cruzam e com tempo de pedestre; todos os veículos e os pedestres obedecem, e param na linha de retenção;
  - nos cruzamentos sem semáforo, preferência (a via maior, a rotatória, quem vem pela direita) e parada antes de entrar;
  - nenhum veículo do trânsito bate em outro: distância de seguimento, freio antes do carro parado, reserva do cruzamento antes de entrar, sem dois carros na mesma faixa lado a lado;
  - densidade proporcional à via e à hora, faixas respeitadas, carros estacionados.

**Critérios:**

| Medida | Ferramenta | Hoje | Meta |
|---|---|---|---|
| Cada linha sobre trilhos presente no jogo | `linhas.py` | Linha 1 do Rio 2%, Linha 4 0%, Linha D do Porto 50% | pelo menos 98% em todas |
| Estações com plataforma no nível certo | `estacoes.py` | nenhuma tem plataforma | 100% |
| Corredores de BRT | `osm-inventario.py` contra o jogo | 0 de 195 km | pelo menos 98% |
| Pistas de aeroporto | idem | 0 de 16 km | 100% |
| Veículo de cada linha | captura em cada linha | trocado em quatro tipos de linha | o tipo certo em todas |
| Usar cada transporte como passageiro | teste automático no `tests/smoke.mjs` e captura de dentro do veículo | impossível (não há portas, interior, plataforma nem cais) | em cada cidade e para cada modo pedido, entrar pela entrada real, embarcar a pé, viajar e desembarcar numa parada seguinte, sem tecla especial (nas barcas, escolhendo o destino); o teste repete o percurso |
| Barca sempre disponível | teste em Praça XV, Arariboia, Charitas, Cocotá e Paquetá, em horas diferentes | não há barcas, e Paquetá está fora do mapa | uma barca atracada de portas abertas nos cinco, em todas as tentativas |
| Espera nos outros modos | cronômetro em 10 estações, paradas e pontos por cidade | sem serviço | menos de 1 minuto, com o veículo chegando pela linha (não aparecendo na parada) |
| Viagem de barca | cronômetro das quatro linhas | sem barcas | cerca de 2 minutos na mais longa (Praça XV–Paquetá), com o trajeto real à vista; os outros modos em velocidade normal |
| Paradas | seguir 5 veículos de cada modo por uma linha inteira | os ônibus não param; os trens só nas pontas | 100% das paradas da linha atendidas |
| Linhas identificadas | captura do letreiro, da placa da parada e do mapa | o ônibus tem um retângulo aceso sem texto; o mapa não mostra linhas | número, nome e destino legíveis nos três |
| Semáforos obedecidos | observar 10 cruzamentos com semáforo por cidade durante dois ciclos | não há semáforo funcionando | nenhum veículo nem pedestre avança no vermelho |
| Batidas entre veículos do trânsito | contador no jogo, 20 minutos de observação em 5 lugares movimentados por cidade | batem com frequência | zero |

(O dono tirou em 06/12 os critérios "veículos que cortam o jogador" e "tipos de veículo no trânsito": não importam.)

## Fase 4: construções

Seção F da auditoria.

- **Altura real:** no município do Rio, use a base de edificações do IPP (Data.Rio, CC BY 4.0), que tem a altura; no Porto, os andares do OSM e, quando houver o Lidar da DGT, a diferença entre superfície e terreno. Onde não houver dado, uma regra calibrada contra os prédios que têm altura (`alturas-predios.ts` faz o teste).
- **Favelas** pelos limites oficiais da Prefeitura do Rio, com a densidade real (sem vãos de terra entre as casas).
- **Estilo pelo lugar:** nada de azulejo português no Centro do Rio, de portadas do Porto em sobrado carioca, de torre de vidro na orla de Ipanema. Cada bairro com a sua tipologia.
- **Telhados com vida:** caixas d'água, casas de máquinas, terraços, piscinas, antenas, placas solares, telha com variação de cor.
- **Nada de casa na areia:** quiosques e postos de salvamento no lugar dos prédios que hoje aparecem nas praias.
- **Monumentos e marcos com modelo fiel**, a começar pelos listados em F: Maracanã e o complexo em volta, Candelária, Central do Brasil, Theatro Municipal, Arcos da Lapa, Catedral, Sambódromo, Boulevard Rio Shopping, Condomínio do Tijolinho; Clérigos, Sé, Câmara do Porto, São Bento com a gare, Casa da Música, Dragão, Serra do Pilar, Palácio da Bolsa.
- **Portos e infraestrutura:** navios, guindastes, tanques, silos, torres e linhas de alta tensão, chaminés, faróis, cercas, defensas.

**Critérios:**

| Medida | Ferramenta | Hoje | Meta |
|---|---|---|---|
| Prédios do Rio (município) com altura de dado real | `alturas-predios.ts` | 5% | pelo menos 90% |
| Prédios altos reais que saem baixos na regra | idem | 79% | até 20% |
| Prédios dentro de favela com estilo de favela | `favelas.py` | 18% | pelo menos 90% |
| Prédios fora de favela com estilo de favela | idem | 1,9% | até 1% |
| Fachadas de azulejo no Rio | `chao.py rio` | 7,5% | até 0,5% |
| Cada marco da lista ao lado de uma foto real | captura | caixas | reconhecível de qualquer ângulo |

## Fase 5: malhas e montagem

Seção G da auditoria. Depois das fases 1 a 4 muitos destes números caem sozinhos; o que sobrar se corrige aqui.

**O dono (06/12):** a Fase 5 fecha com o que já foi feito; o que falta para cumprir tudo (os telhados abaixo do terreno vizinho no Rio, os prédios do Porto na faixa a 0,204%) fica para depois da Fase 3, no fim de tudo, porque os modelos 3D vão mudar esta geometria. Siga para a Fase 6.

| Medida (`construcao.ts`) | Hoje (Rio / Porto) | Meta |
|---|---|---|
| Prédios que invadem a faixa da rua | 3.461 / 8.149 | até 0,2% dos prédios |
| Prédios com o telhado abaixo do terreno vizinho | 9.197 / 17.466 | 0 |
| Prédios com mais de 10 m de desnível sob a planta sem embasamento em degraus | 6.132 / 26.492 | 0 |
| Árvores na pista, no trilho ou dentro de prédio | 64.915 / 8.345 | até 0,05% das árvores |
| Objetos de rua na pista ou dentro de prédio | 35.426 / 16.361 | até 0,1% |
| Trechos de rua com mais de 8% de inclinação lateral | 72.852 / 151.226 | até 0,5% |
| Degraus nas emendas entre blocos | 0 / 0 | 0 (não pode piorar) |

E, olhando as capturas: nenhuma peça de fachada no ar, nenhuma textura esticada em encosta, nenhum terreno facetado em praça, nenhum poste ou árvore no meio da rua.

## Fase 6: gráficos no nível do GTA V

Seção H da auditoria e o `PROMPT-GRAFICOS.md`. Só comece depois da Fase 2: detalhar um mundo com o relevo e os viadutos errados é trabalho jogado fora.

A barra: **uma captura do jogo ao lado da foto real do mesmo lugar deve parecer o mesmo lugar, num jogo de mundo aberto de grande orçamento.** O Sete Colinas é o mínimo; o GTA V é o alvo. Use o GTA V e o Sete Colinas só como referência visual, sem copiar código, modelos, texturas ou marcas.

Uma pista de como o Sete Colinas chega àquele nível: as pessoas, os carros e o mobiliário de rua dele são modelos prontos em glTF, com esqueleto e animações, texturas comprimidas em KTX2 e céus em HDRI; o nosso jogador, os pedestres e os vagões são caixas e cilindros feitos no código. O caminho para nós é o mesmo: modelos de licença livre (CC0), com níveis de detalhe e texturas comprimidas, e cada licença anotada. Não use os arquivos deles.

Em ordem de impacto:

1. **Chão.** No Rio, 71% do chão das quadras construídas é gramado; no Porto, 81% é um cinza nu. Troque pelo que há de verdade: quintais cimentados, lajes, muros e portões, pátios, estacionamentos, terra batida, mato em terreno baldio, calçadas do material de cada bairro (pedra portuguesa só onde existe, com o desenho de cada lugar), canteiros centrais, asfalto com remendos e pintura completa (faixas, setas, retenção, faixa de ônibus, ciclofaixa).
2. **Rua.** Fiação aérea com postes de concreto e transformadores (é a cara do Rio e não existe no jogo), placas de trânsito e de direção, letreiros e toldos do comércio, camelôs, gradis, cercas, pichação, lixeiras e pontos de ônibus do modelo de cada cidade, postes de luz do modelo certo.
3. **Prédios.** Volume nas fachadas (o que o `PROMPT-GRAFICOS.md` pede), telhados com vida, materiais com desgaste, vidro que reflete, interiores visíveis à noite.
4. **Vegetação.** Pelo menos oito espécies por cidade com a silhueta certa (no Rio: amendoeira, oiti, palmeira-imperial, coqueiro na orla, mangueira, pau-ferro, mata atlântica nas encostas, mangue; no Porto: plátano, tília, magnólia, pinheiro-bravo, eucalipto, carvalho), folhagem com recorte e transparência, vento, arbustos, capim, jardins de lote, e mata contínua vista do alto em vez de pirulitos. Árvores de rua pelos dados (as árvores e os alinhamentos do OSM) antes do sorteio. Os penhascos de granito do Rio (Pão de Açúcar, Corcovado, Urca, Dois Irmãos, Pedra da Gávea) ficam em rocha nua, com a textura sem esticar; hoje a regra de mata em encosta cobre tudo de árvores.
5. **Veículos.** Carros com painéis arredondados, rodas com aro e pneu, vidro transparente e interior completo, faróis e lanternas que acendem, retrovisores, placas, sujeira, três níveis de detalhe. Ônibus, trens, metrô, VLT, bondes e barcos no mesmo nível (hoje um vagão tem 850 triângulos).
6. **Pessoas.** O jogador e os pedestres com corpo articulado (esqueleto, joelhos e cotovelos que dobram), rosto, mãos, roupas e tipos físicos variados, animações de andar, correr, parar, esperar, sentar, entrar no carro. Hoje o jogador são 13 caixas.
7. **Água, céu e luz.** Mar com a cor de cada lugar, ondas e espuma na arrebentação; rios com corrente; céu claro com névoa de calor em vez do azul-marinho; sombras que não fecham em preto; noite com poças de luz dos postes, faróis e letreiros; chuva com rua molhada.

Use só material livre (CC0 ou equivalente, com a licença anotada) ou feito por você. Marcas são inventadas.

**Critérios:**

- **Fotos de rua:** para os pontos de `auditoria/dados/*-pts.json` (cerca de 30 por cidade) e mais 20 novos que você escolher em bairros que a auditoria não visitou, o par foto real × jogo. Em cada par, dê nota de 0 a 5 a: volume e estilo dos prédios, chão e rua, vegetação, veículos e pessoas, luz. A meta é 4 ou mais em tudo, em pelo menos 90% dos pares, com a justificativa escrita de cada nota abaixo de 4.
- **Fotos aéreas:** os 16 pares por cidade de `auditoria/dados/*-a1.json`, com a mesma régua para telhados, chão, vegetação e água.
- **Modelos de perto** (`captura-modelos.mjs`): o carro, o jogador, um pedestre, um ônibus e uma composição de cada tipo a 3 m de distância, sem que se veja uma caixa, um cilindro liso ou um rosto vazio.
- **Ninguém que veja as capturas pode descrevê-las como maquete ou low poly.** Se você mesmo descreveria assim, não está pronto.

## Depois da Fase 6: nova auditoria e segunda volta

Pedido do dono (06/12): quando a Fase 6 estiver cumprida e publicada nas duas cidades,

1. **Faça uma auditoria nova**, do mesmo jeito que a primeira (`auditoria/AUDITORIA.md`): as duas cidades contra os dados públicos e as imagens reais, com as ferramentas de `auditoria/ferramentas/` e as que forem precisas, os erros medidos um a um e a causa no código. Guarde-a ao lado da primeira (por exemplo `auditoria/AUDITORIA-2.md`), sem apagar a antiga.
2. **Percorra este protocolo de novo** com os achados dela: as fases 0, 1, 2, 4, 5 e 6, com os critérios atualizados pelos números novos (no `PROGRESSO.md`, uma tabela nova para a segunda volta), publicando quando cada cidade fechar uma fase, como na primeira volta.
3. **Mecânicas novas logo a seguir à auditoria nova** (pedido do dono, 06/12; **mudança de ordem do dono, 07/12: "faz as mecânicas novas logo após as auditorias"** — já não esperam pelas fases da segunda volta, que vêm depois delas):
   - **Armas de fogo**, com **mira em primeira e em terceira pessoa** (trocar entre as duas), recuo, recarga, munição e o impacto onde a bala acerta.
   - **Entrar e sair do carro com animação**: abrir a porta, sentar, fechar; sair pelo lado certo.
   - **Física dos veículos parecida com a do GTA**: peso, transferência de carga nas curvas e na travagem, derrapagem controlável, travão de mão, suspensão, batidas com dano e capotamento.
   - **Pedestres**: atropelar (com a reação e a física do corpo), **brigar no soco** com eles e com o jogador (golpes, defesa, queda), e os pedestres reagem (fogem, revidam, chamam atenção).
   - **Interiores** de todos os pontos turísticos e de interesse (estações, museus, igrejas, estádios, mercados, centros comerciais...) e **casas seguras**: o esconderijo do jogador, onde se guarda o jogo e se descansa.
   - **Aviões nos aeroportos, só para ver** (o jogador não os pilota): a taxiar entre a placa e a pista, a descolar, a voar por cima da cidade e a aterrar, nas pistas e nos caminhos de circulação que o mapa já tem (Francisco Sá Carneiro, Galeão, Santos Dumont).
   - **Helicóptero para usar**: o jogador pega num (um heliporto, uma base) e voa por cima da cidade, com controlos simples e a física de um helicóptero (subir, descer, inclinar, rodar), para ver o mapa do alto.
   - Os critérios de cada mecânica entram no `PROGRESSO.md` quando ela começar, com capturas e um teste de jogo (o que se faz, o que acontece). Os modelos (armas, corpos, interiores) seguem a regra de sempre: só material livre (CC0 ou equivalente, com a licença anotada) ou feito por você; marcas inventadas; todo texto novo traduzido.
   - **Modo de jogo "simulador de motorista de aplicativo"** (pedido do dono, 07/12): o jogador é motorista de uma app de transporte (nome e marca inventados: nada de Uber, 99 ou Bolt). Recebe pedidos de viagem e escolhe o melhor (distância até ao passageiro, valor, destino, nota do passageiro); leva-o com a física nova de condução e a viagem é avaliada pelo conforto (travagens e curvas bruscas, buracos, velocidade, batidas, o caminho escolhido) e pelo tempo; a nota do motorista e o dinheiro sobem ou descem. **Preço dinâmico**: a procura muda com a hora, o dia e os **eventos da cidade** — jogo no Maracanã (a saída do estádio cheia), as zonas de bares mais cheias à noite e ao fim de semana (Baixo Botafogo, Baixo Méier, Lapa, Praça Varnhagen na Tijuca), rodas de samba, e o equivalente no Porto (jogo no Dragão, Galerias de Paris e a Ribeira à noite, o São João). Os eventos aparecem no mapa e enchem as ruas de pedestres (as pessoas modeladas). Critérios no `PROGRESSO.md` quando começar, com um teste de jogo (aceitar uma corrida, levar o passageiro, receber a nota e o valor).
4. **A Fase 3 fica para o fim de tudo**, depois da segunda volta, quando houver modelos 3D em condições (os veículos de cada cidade e de cada empresa, as pessoas; o dono confirmou que são os modelos 3D).

## Limites que não podem ser quebrados

- **Desempenho:** 60 quadros por segundo em 1080p numa RTX 3060 na qualidade Alta e menos de 1,5 GB de RAM. Meça com `__invicta.gpu()` e `__invicta.timing()` depois de cada fase. Mais detalhe pede níveis de detalhe, instâncias e geração no navegador.
- **Tamanho:** o site inteiro tem de caber em 1 GB no GitHub Pages; os dois mapas somam cerca de 470 MB hoje. O caminho para caber com as áreas novas está em "Empacotamento dos blocos". Se não couber, proponha ao dono outra hospedagem para os blocos antes de publicar.
- **Disco:** a máquina tem cerca de 9 GB livres. Limpe os dados de trabalho que não precisa mais (`auditoria/trabalho/` ocupa cerca de 600 MB; as capturas em `caps/` podem ser apagadas).
- **Dados e licenças:** só fontes abertas, com a atribuição no manifesto e nos créditos. Não use imagens do Google (Street View, satélite, 3D).
- **Regras do projeto** (`CONTEXTO.md`): commits em português, textos traduzidos, versões e changelogs, finais de linha, o que não vai para o git, quando publicar.
- **A área do mapa** cresce como está na seção "A área do mapa", sem deixar de corrigir o que já existe.
- **O que já funciona não pode piorar:** o traçado das ruas, as emendas entre blocos, a Ponte Luiz I, o Cristo, o MAC, o bondinho, os interiores, o mapa e a viagem rápida.

## Quando precisar do dono

Nada disto impede o trabalho de seguir. Anote a pergunta (ver "Rodando sem supervisão") e siga com o que não depende da resposta:

- onde hospedar os mapas, se passarem de 1 GB;
- o número de andares dos blocos do Condomínio do Tijolinho e se a construção de 50 × 39 m junto à Rua Mendes Tavares é a ASBAC (pendentes de antes);
- qualquer material que exija conta ou licença que não seja livre.

## Rodando sem supervisão

O dono vai deixar você trabalhando sem responder a perguntas. Por isso:

- **Não termine a vez para perguntar nem para esperar.** Uma dúvida que não bloqueia tudo vai para a seção "Perguntas ao dono" do `auditoria/PROGRESSO.md`, com a escolha que você fez enquanto ele não responde e como desfazê-la. Escolha a opção mais segura e reversível e siga.
- **O estado fica nos arquivos, não na conversa.** No começo de cada vez, leia o `auditoria/PROGRESSO.md` e continue do primeiro critério ainda não cumprido. A conversa é longa e vai ser resumida; o que não estiver escrito lá se perde.
- **Trabalhos longos vão para segundo plano** (gerar mapas, capturas, downloads), e você segue com outra coisa enquanto esperam.
- **Só pare de verdade** quando todos os critérios estiverem cumpridos ou quando nada mais puder avançar sem o dono. Nos dois casos, a última mensagem diz exatamente o que falta e por quê.
- **Publique sempre que uma cidade fechar uma fase** (autorizado pelo dono em 06/12): quando o Rio ou o Porto cumprir os critérios de uma fase, suba o que estiver pronto (o ramo `mapa`, depois o `main` com as etiquetas) antes de passar à fase seguinte, sem esperar pela outra cidade.
- **Publicar sozinho pede cuidado dobrado.** Ninguém está olhando o site entre uma publicação e outra: publique só com os testes do projeto passando e depois de abrir o jogo publicado e conferir que carrega, anda e dirige nas duas cidades. Se uma publicação quebrar o jogo no ar, reverta primeiro e investigue depois.
- **O que continua proibido sem o dono:** apagar ou reescrever o histórico do git, mexer em segredos, gastar dinheiro, usar material que não seja livre, e qualquer ação que um bloqueio de permissão tenha negado. Se uma ação for negada, não contorne: anote e siga por outro caminho.

## Avisos práticos

- As ferramentas da auditoria estão em `auditoria/ferramentas/` e os comandos no fim do `AUDITORIA.md`. Rode-as a partir de `auditoria/trabalho/`.
- Nas capturas com a câmera de depuração (`__invicta.look`), o carro do jogador fica no ponto da viagem: leve-o para trás da câmera, senão o vidro dele aparece como um retângulo azul no chão. O relógio do jogo anda durante as capturas: fixe a hora antes de cada uma.
- A posição do GPS de uma foto pode cair dentro da planta de um prédio do jogo: encoste o ponto ao eixo da rua (`fotos-encostar.py`).
- Gerar as escalas grandes precisa de `node --max-old-space-size=20000`.
- O servidor de desenvolvimento para as capturas é `npx vite --port 5174`.

## O que entregar a cada rodada

No `auditoria/PROGRESSO.md`, uma entrada curta com: o que mudou, os números antes e depois, duas ou três capturas ao lado da foto real (o caminho dos arquivos), o que ainda está pior que a realidade e o que vem a seguir. Sem declarar pronto o que ainda não passou no critério. Quando parar de verdade, a mensagem final ao dono resume essas entradas.
