# Auditoria de jogabilidade — 0.9.23
Base: d5f381ada7933081929dc6ee736a6e814ef5a087. Motor e bots reais, executados isoladamente em JavaScript com sementes determinísticas. 100 partidas por modo e tamanho (2, 4, 8 jogadores), total 1200. Todas concluídas, nenhuma ação rejeitada, sem atingir limite de 3000 ações.
## Reprodução
node studio/auditoria-jogabilidade/simular.cjs
O script entregue replica o código da simulação executada; o arquivo Node em si ainda não foi executado localmente. Resultados em resultados.json.
## Observações
- Turbo 4 jogadores: vitórias 27/26/23/24; manter compensação até ampliar amostra.
- Clássico 8 jogadores: média 6,2 falências; testar tempo de espera após eliminação com humanos.
- Caos 4 jogadores: 38/19/29/14 vitórias; investigar com amostra maior. Os bots possuem personalidades determinadas pelo índice, portanto a comparação confunde estratégia e posição.
- meanRounds representa o contador final do estado, que pode avançar uma unidade além do limite ao encerrar, não rodadas efetivamente jogadas.
- meanOwned inclui transportes e serviços.
## Limites e próximos testes
Sem navegador, renderização, relógio real, rede ou humanos; não certifica multiplayer, tempo de partida, desempenho gráfico nem ausência geral de bugs. Não testou 3/5/6/7 jogadores. Antes de ajustar regras: ampliar sementes, controlar personalidade por posição, medir tempo real, verificar negociação, falência, hipoteca, reconexão e casos adversariais. Não alterar economia neste PR.
