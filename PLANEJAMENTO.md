# Planejamento do Recife Milionário

## Estado de partida

A base oficial é a V0.6, em `main` no commit `48943d6`. As branches de Claude já integradas separaram regras, interface e bots, corrigiram o balanceamento dos leilões, adicionaram trocas entre bots, multiplayer PeerJS, reconexão e tabuleiro Three.js opcional. O jogo publicado exibia o botão 3D, embora o título e o menu ainda exibissem V0.5.

| PR | Estado e conteúdo |
| --- | --- |
| [#5](https://github.com/ChatiaCreator/recife-milionario/pull/5) | Aberto. Extrai cinco ícones WebP do CSS. |
| [#7](https://github.com/ChatiaCreator/recife-milionario/pull/7) | Aberto. Inclui os mesmos cinco ícones, caminhos relativos corrigidos e oito avatares WebP por assento. |

O #7 cobre a extração do #5. A revisão visual pode verificar os dois conjuntos de mudanças no #7 e tratar o #5 como supersedido se o #7 for aceito. O Lote 01 parte da `main` e deixa esses arquivos a cargo dos PRs visuais.

## Lote 01 · Dados e peões

- Dados procedurais com cantos arredondados, faces marfim, pontos pretos e bandeja azul-marinho e dourada. A animação prepara o lançamento e assenta cada dado com o valor recebido do motor de regras. A preferência por movimento reduzido é respeitada.
- O tabuleiro acompanha os passos entregues pelo motor, com pequenos saltos, curvas suaves, oito bases coloridas e um anel dourado para o jogador da vez. A terceira dupla antes de ir para a delegacia agora descarta qualquer trilha anterior.
- A cena usa peões provisórios enquanto carrega o mascote em `models/tokens/mascote.glb`. O caminho `modelos/peao.glb` continua aceito. As cores do GLB vêm do próprio asset.
- O 3D passa a abrir antes de carregar os GLBs, reutiliza geometrias, redesenha a cena quando há mudanças e volta ao 2D se perder o contexto WebGL.
- Falta o GLB oficial e a imagem de referência citada no briefing. O repositório e o anexo recebido não incluem esses arquivos. A [API do Meshy](https://docs.meshy.ai/en/api/image-to-3d) oferece exportação GLB. O ambiente não tem ferramenta Meshy MCP nem credencial de API Meshy configurada. Para encerrar o lote, importar o arquivo aprovado, verificar escala e silhueta com oito peões na mesma casa e medir desempenho em dispositivos físicos.

## Verificações do Lote 01

- O teste automatizado cobriu os 36 pares ordenados, as faces opostas, a volta pela Partida e a terceira dupla. O teste no Chromium conferiu as faces superiores das malhas e os pontos das texturas, inclusive com movimento reduzido.
- O simulador concluiu 1.200 partidas com quatro jogadores e 240 com oito, nos três modos. Na execução com quatro jogadores, a estratégia de só leiloar venceu de 7% a 10%, abaixo da referência de 25%.
- No Chromium, oito jogadores iniciaram juntos na mesma casa em resolução desktop e em celular emulado. Foram conferidos os dados após uma rolagem, a alternância 2D/3D, a perda de WebGL e o carregamento progressivo de um GLB de teste em ambos os caminhos.
- O teste visual dos assets do #7 carregou os oito retratos e os cinco ícones. Os cinco arquivos de ícones são idênticos aos do #5.
- Duas abas e seis bots confirmaram que anfitrião e convidado recebem o mesmo estado após rolagens de ambos os jogadores e após o convidado voltar à sala. O teste usou transporte simulado. A sinalização pública falhou neste ambiente e, com sinalização local, o Chromium não apresentou candidatos ICE.
- Ainda falta medir FPS em hardware real e verificar a geometria, a escala e a fidelidade do mascote aprovado.

## Sequência de desenvolvimento

| Lote | Entrega e critério de aceitação |
| --- | --- |
| 02 · Construções | Modelos dos oito estágios descritos no briefing. Associar os modelos à progressão existente sem mudar custos ou aluguéis. |
| 03 · Monumentos | Assets reconhecíveis de Recife e Olinda, com escala e posicionamento que preservem a leitura das casas. |
| 04 · Decoração | Coqueiros, árvores, mobiliário de rua, sombrinhas, carrinho de coco e barcos. Reutilizar geometrias e materiais. |
| 05 · Transportes e companhias | Metrô, terminal, aeroporto, porto, energia e água nas casas corretas. |
| 06 · Personagens | Oito figuras caricatas conforme o briefing. Revisar o #7 para reaproveitar seus retratos e validar identificação pelas cores. |
| 07 · Tabuleiro definitivo | Integrar os lotes anteriores, preservar as 40 casas e validar leitura, enquadramento, seleção e zoom por toque. |
| 08 · Cartas e efeitos | Apresentar as cartas existentes com efeitos visuais e sonoros que respeitem as preferências do jogador. |
| 09 · Interfaces | Aplicar o visual aprovado ao menu, lobby, turno, compras, leilões e negociações. Rever a barra fixa de ações em celulares, que pode cobrir parte do tabuleiro. |
| 10 · Lançamento | Testar partidas completas e reconexão em redes distintas, medir 60 FPS em desktop e 30 FPS em celulares compatíveis e revisar compatibilidade com partidas salvas. |

A conexão entre redes depende do serviço de sinalização PeerJS e da rede dos jogadores. As regras e o balanceamento estão cobertos pelo simulador. A sincronização entre abas, a reconexão e os limites de renderização exigem testes no navegador e em dispositivos reais.
