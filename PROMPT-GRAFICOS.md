# Gráficos de nível GTA nas cidades (a barra é o Sete Colinas)

Você vai trabalhar nos gráficos dos jogos de cidade do shadowgames, na pasta `C:\Users\Admin\shadowgames`: A Invicta (Porto) e Cidade Maravilhosa (Rio de Janeiro). São mundos abertos no estilo GTA que rodam no navegador (só computador), em three.js r128 e TypeScript, gerados a partir do OpenStreetMap. Os dois usam o mesmo motor, em `src/cidade/`. O objetivo é que pareçam um GTA de verdade (4 ou 5), e hoje parecem uma maquete de blocos.

Leia primeiro o `CONTEXTO.md`, na raiz. Ele explica o motor, o gerador dos mapas e as regras do projeto (commits, push, traduções, testes, capturas de tela).

## O problema

O dono do projeto já pediu gráficos melhores várias vezes, e as passadas anteriores não resolveram. Nas palavras dele, em ordem:

- "muito aquém";
- "o mais realista possível, próximo do GTA 4/5, se der do 6";
- "menos quadrado";
- "o Sete Colinas está muito mais bonito do que o nosso";
- "blocos estranhos estupidamente low poly".

Ele tem razão. As passadas anteriores mexeram na luz e pintaram mais detalhe no shader, mas a cidade continua feita de caixas. Esta tarefa é sobre a geometria e os materiais do cenário. Mais um ajuste de cor ou de pós-processamento não resolve.

## A referência

https://gtalisbon.vercel.app ("Sete Colinas", um GTA de Lisboa). É a barra mínima, e dá para alcançar: ele também é three.js no navegador.

Abra, jogue e tire capturas antes de mexer no código: clique em "I have a keyboard", depois em "Play", e espere uns 25 segundos. Use-o só como referência visual; não copie código nem arquivos de lá.

O que se vê lá:

- **Fachadas com volume de verdade.** Janelas recuadas na parede, com caixilho e travessas; vãos em arco no térreo; embasamento de cantaria com juntas; varandas de ferro salientes, com barras finas; cornijas. O detalhe aguenta a câmera de perto e em ângulo rasante.
- **Chão com relevo.** Paralelepípedo que pega a luz baixa do sol, meio-fio de pedra em degrau, calçada de outro material, pintura no asfalto.
- **Luz.** Sol baixo e quente, brilho e reflexo de lente contra o sol, sombras compridas atravessando a rua, névoa clara sobre o rio, nuvens grandes.
- **Vida.** Grupos de pedestres andando e atravessando, trânsito, carros de vidro transparente com bancos e volante à vista.
- **Monumentos** como modelos detalhados (o arco e a estátua da Praça do Comércio).

O que se vê no nosso hoje:

- **Os prédios são plantas extrudadas, de parede lisa.** A fachada é desenhada no shader. Do outro lado de uma praça, viram caixas cinzentas com faixas escuras no lugar das janelas. De cima, é um mar de caixas com tampa cinza.
- **No Rio, 21,6 mil dos 29,9 mil prédios vêm do preenchimento de lotes** (`pipeline/cidade/fill.ts`): retângulos iguais em fila, com o mesmo ritmo e a mesma laje. São esses os "blocos estranhos".
- **Telhados planos vazios**, chão de uma cor só, terrenos sem prédio que são gramados lisos e calçada sem meio-fio.
- **Luz de meio-dia azulada**, com uma faixa de névoa cinza no horizonte e nenhum brilho.
- **Carro de vidro preto opaco**, nenhum pedestre, e folhas de árvore que de perto parecem recortes de papel.

## O que conta como pronto

Três capturas nossas ao lado de três do Sete Colinas, na mesma situação:

1. atrás do carro, no nível da rua;
2. a pé, a uns 8 m de uma fachada, olhando ao longo da rua em ângulo rasante;
3. do alto, a 60–80 m.

Nas três, o nosso tem de estar no mesmo nível ou acima, e ninguém pode descrever o que vê como "caixas". Se a captura ainda mostra um prisma com faixas pintadas, não está pronto, por mais recursos que tenham sido implementados.

## Por onde ir (em ordem de impacto visual)

A técnica é escolha sua; o resultado é o que está descrito acima.

1. **Volume nos prédios.** Geometria nas fachadas onde a câmera chega perto: janelas e portas recuadas com caixilho, varandas salientes com grade, cornijas, pilastras, embasamento, marquises e toldos nas lojas, ar-condicionado, tubos de queda. Térreo diferente dos andares de cima. Volumes variados: recuos, último andar recuado, telhados inclinados com beiral, empenas cegas. Coisas em cima dos telhados: caixas d'água, casa de máquinas, platibandas, antenas. Os prédios são montados no navegador a partir de plantas (`src/cidade/gen/buildings.ts`, em workers), então mais detalhe custa triângulos e não download. Use níveis de detalhe: tudo de perto, simplificado de longe.
2. **Os lotes preenchidos.** São a maior parte do Rio. Varie as plantas (L, recuos, pátios, e não só retângulos), as alturas e os tipos conforme a cidade. No Rio: sobrados, casas com muro e portão na frente, prédios de 3 a 5 andares com varanda, edifícios sobre pilotis, vilas. No Porto: casas burguesas estreitas com claraboia. Dois vizinhos não podem ser cópias um do outro.
3. **Chão e rua.** Meio-fio em degrau, calçada com relevo (pedra portuguesa no Rio, granito no Porto), asfalto com remendos e pintura gasta, tampas de bueiro, postes com fiação aérea (a cara do Rio), muros, portões, carros estacionados. No nível da rua, nenhuma superfície de cor lisa; terreno vazio é mato ou lote murado, não gramado.
4. **Materiais.** Desgaste: manchas de chuva embaixo dos peitoris, reboco sujo, variação de cor entre vizinhos, mapas de normal e de rugosidade para o sol desenhar o relevo.
5. **Luz e atmosfera.** Sol quente, brilho contra o sol, distância tingida pela cor do céu no lugar da faixa cinza, nuvens grandes, e uma hora de início que favoreça a cidade.
6. **Vida.** Pedestres andando (o boneco do jogador ainda é de caixas), trânsito variado, carro de vidro transparente com interior.

## Como trabalhar

- **Comece por um trecho e leve-o até a barra antes de espalhar.** No Rio, a Praça Barão de Drummond e o Boulevard 28 de Setembro. No Porto, São Bento → Avenida Vimara Peres → Ponte Luiz I. É melhor um trecho no nível do Sete Colinas do que a cidade inteira um pouco melhor.
- **A solução tem de ficar no gerador, como regra.** O mapa é a cidade inteira e vêm mais cidades (Bruxelas é a próxima); nada de detalhe posto à mão num endereço.
- **Olhe o resultado.** Depois de cada mudança, tire as três capturas, ponha ao lado das do Sete Colinas e julgue com os olhos, com honestidade. Diga o que ainda está pior. O `CONTEXTO.md` explica como capturar (Playwright com a placa de vídeo, ganchos em `window.__invicta`).
- **Orçamento.** 60 quadros por segundo em 1080p numa RTX 3060 na qualidade Alta, menos de 1,5 GB de RAM, e o download do mapa sem crescer muito.
- **Só material livre** (CC0: Poly Haven, ambientCG) e marcas inventadas.
- **Ao chegar a uma versão funcional e visivelmente melhor:** atualize versão e changelog, rode os testes, faça o push (o dono autorizou publicar cada versão funcional destes jogos) e mostre o antes e depois.

## O que não conta como resolver

- Mudar só cores, névoa ou pós-processamento.
- Pintar mais detalhe no shader sobre uma parede lisa, no lugar de dar volume.
- "Melhor do que antes". A comparação é com o Sete Colinas, não com a nossa versão anterior.
