# Recife Milionário · Gameplay V2

Este documento é o plano para deixar o Recife Milionário mais rápido, mais visual e com mais decisões por turno. Ele foi escrito depois de inspecionar o código atual (V0.6, com os PRs #11 a #14).

**Referência.** O Business Tour serve só como referência de *ritmo* e de *experiência*:
- turnos curtos;
- câmera que acompanha a jogada;
- decisões na hora certa;
- mais de um jeito de vencer.

Não copiamos dele visual, código, personagens, nomes, mapas, sons nem nenhum outro material. O tabuleiro, os bairros, as cores, a arte e o humor continuam sendo do Recife Milionário.

**Regra de ouro.** As mudanças de regra entram num **modo novo, o "Turbo Recife"**. Os modos que já existem continuam iguais, com o mesmo comportamento de hoje:
- Clássico;
- Resenha;
- Caos.

## 1. O que o jogo já tem hoje

| Área | Situação atual | Onde fica |
|---|---|---|
| Regras | Motor puro, sem tela: compra, leilão, aluguel, construção em 5 estágios (Terreno → Complexo), hipoteca, delegacia, Sorte/Revés, cartas na mão, eventos por rodada, trocas, falência com segunda chance | `js/regras.js` |
| Modos | Clássico (40 rodadas), Resenha (25), Caos (15) | `LIMITE_RODADAS` |
| Jogadores | 2 a 8, humanos e bots | `criarPartida` |
| Bots | Compram, constroem, negociam, dão lances e usam cartas | `js/bots.js` |
| Multiplayer | Anfitrião com autoridade (aplica as regras e transmite o estado), convidados por PeerJS, reconexão, bot no lugar de quem cai por 25 s | `js/rede.js`, `js/interface.js` |
| Dados | Sorteados pelo anfitrião e enviados dentro da ação `roll`. No 3D, os dados são feitos em código e param na face sorteada | `interface.js`, `tabuleiro3d.js` |
| Movimento | Um único deslocamento por jogada (`lastMove`). O peão anda casa por casa; "Vá preso" e reconexão pulam direto | `andar()`, `animarRolagem()` |
| Câmera 3D | Fixa, enquadrada para caber o tabuleiro inteiro; a pessoa pode girar com o dedo | `enquadrar()` |
| Construções 3D | Modelos do Lote 02 por nível, variantes por bairro e selo com o número do nível | `tabuleiro3d.js` |
| Pagamentos | Aluguel e taxas já são cobrados sozinhos; se faltar dinheiro, o motor vende construções e hipoteca antes de declarar falência | `cobrar()` |
| Testes | Simulador de balanceamento e testes no navegador (3D, construções, fluxo da jogada) | `testes/` |

**Pontos fracos para a V2:**
1. Turnos lentos: é preciso tocar em "Encerrar turno" até quando não há nada a decidir.
2. A câmera não conta a história da jogada.
3. O motor só sabe descrever *um* movimento por jogada, o que impede viagens e cartas que movem o peão.
4. Só existe uma forma de vencer.
5. As partidas são longas.

## 2. Modo novo: Turbo Recife

| Item | Turbo Recife (proposta) | Por quê |
|---|---|---|
| Duração | 15 rodadas ou 25 minutos, o que vier primeiro | Partida de celular |
| Dinheiro inicial | R$ 1.500 mil | Decisões mais apertadas desde o começo |
| Preços e aluguéis | **Iguais às tabelas atuais** | Não mexer no que já está balanceado |
| Cronômetro | 20 s para jogar os dados ou decidir a compra; 12 s por lance de leilão. Ao zerar, o jogo faz a ação segura: rola, manda a leilão, desiste do lance ou encerra o turno | Ritmo e fim das esperas |
| Fim do turno | Automático quando não há nada a decidir (1,5 s para ver o resultado) | Menos toques |
| Construção | Ao parar no **seu** imóvel, você pode subir um nível ali mesmo. Também vale logo depois de comprar pelo preço cheio. Os níveis 1 a 3 não exigem o bairro completo; o Complexo (nível 4) exige. Um nível por visita | Evolução progressiva, decisão contextual |
| Leilão | Lance mínimo de 80% do preço (nos outros modos, 50%) | Sem isso, "nunca comprar e esperar o leilão" vencia (simulador) |
| Bairro completo | Continua dobrando o aluguel do terreno e é exigido para o Complexo | Mantém o valor de fechar bairro |
| Vitórias | Veja a seção 4 | Mais de um caminho |
| Viagens e eventos | Veja a seção 5 | Mais estratégia no tabuleiro |

Os números são o ponto de partida. Cada um será ajustado com o simulador (`testes/simular.js`) antes de virar regra. Meta: uma partida de 4 jogadores em 15 a 25 minutos, sem uma estratégia dominante.

**Ideias aproveitadas de outros projetos:** o dinheiro contado na tela, a jogada dos outros marcada, o fim de partida no tabuleiro e o painel de ajustes vieram das notas de "sensação de jogo de tabuleiro" do modelo aberto Claude Code Game Studios (licença MIT). Só aproveitamos as ideias, sem código.

## 3. Etapas

Cada etapa é independente, tem teste próprio e vira um PR separado. Uma etapa só começa depois que a anterior estiver estável e aprovada.

### Etapa 1 · Motor de turnos, dados, movimento e câmera 3D (este PR)

Esta etapa não muda nenhuma regra; ela prepara a base para as outras.

1. **Roteiro de movimentos no motor (`s.passos`).** Cada jogada passa a guardar a lista do que os peões fizeram: andar *n* casas, ou ser levado direto para uma casa (delegacia, e depois viagens e cartas). A tela só segue o roteiro.
   - Hoje "Vá à delegacia" anda até a casa 30 e o peão some e reaparece na delegacia. Agora ele anda e depois *é levado* até a delegacia, com animação própria.
   - O `lastMove` continua existindo, para compatibilidade.
2. **Animação da jogada guiada pelo roteiro.** Ordem: dados → peão anda → peão é levado (se for o caso) → chegada. Em caminhadas longas, o passo acelera, para nenhuma jogada demorar mais que cerca de 1,6 s andando.
3. **Câmera dinâmica no 3D.**
   - **Visão geral:** o tabuleiro inteiro, como hoje.
   - **Dados:** aproxima dos dados enquanto rolam, já enquadrando o peão de quem jogou.
   - **Seguir peão:** acompanha o peão de perto, olhando de fora para dentro do lado onde ele está, para que os nomes daquele lado fiquem de pé na tela. Nas esquinas a câmera gira suave, no máximo cerca de 120° por segundo. Se o peão chegar perto da borda da tela (por exemplo, num celular lento), a câmera se ajusta no mesmo quadro.
   - **Levado direto:** quando o peão vai direto para a delegacia, a câmera abre para a visão geral e mostra o voo inteiro.
   - **Chegada:** segura na casa onde o peão parou enquanto houver decisão (compra ou leilão) ou por cerca de 1,6 s.
   - Depois volta para a visão geral.
   - **Peão sozinho numa casa:** fica na parte de fora da casa, em cima do preço, para não cobrir o nome.
   - **Controle da pessoa:** se ela girar ou der zoom com o dedo, a câmera automática pausa até a próxima rolagem de dados.
   - **Movimento reduzido** (configuração de acessibilidade do aparelho): a câmera fica parada na visão geral.
   - **Visual isométrico:** perspectiva com ângulo fixo e lente estreita (efeito de maquete). Não giramos o tabuleiro em losango, porque num celular de 390 px as casas ficariam cerca de 30% menores e os nomes deixariam de ser legíveis.
4. **Dados 3D feitos em código:** já existem desde o Lote 01, então só são integrados à câmera.
5. **Testes:**
   - `testes/motor.js` confere o roteiro de movimentos e prova que as regras não mudaram: compara centenas de partidas sorteadas com a versão anterior do motor, ação por ação.
   - `testes/navegador/camera-3d.js` confere a sequência da câmera e que o peão, os dados e a casa de chegada ficam na tela no celular (390 px) e no computador, com 8 jogadores.
   - Os testes que já existem continuam passando.

**Correção que veio junto:** no primeiro quadro depois de um salto (reconexão, peão reposicionado), a animação do peão podia calcular um tempo negativo e desenhá-lo por um instante longe do tabuleiro. O mesmo valia para os dados. Com a câmera fixa ninguém via; com a câmera seguindo o peão, apareceu e foi corrigido.

**Critério de estabilidade para seguir à Etapa 2:**
- todos os testes passam três vezes seguidas;
- o simulador mostra os mesmos resultados de antes;
- o dono aprova a câmera num celular de verdade.

### Etapa 2 · Interface contextual de compra e construção

- **Painel de decisão** ao parar:
  - num imóvel livre: comprar ou leiloar (já existe);
  - num imóvel seu: construir o próximo nível, mostrando o aluguel novo;
  - num imóvel de outro jogador: mostrar quanto foi pago e para quem.
- No 3D, a construção nova "sobe" com uma animação curta.
- Regra da construção progressiva só no Turbo (seção 2).
- Os bots aprendem a nova decisão.

**Feito (Etapa 2):**
- Modo **Turbo Recife** no menu: 15 rodadas, R$ 1.500 mil, preços e aluguéis iguais.
- Motor: `s.obra` guarda a casa onde dá para construir nesta visita. `motivoSemObra()` explica por que não dá: Complexo sem bairro, saldo curto ou nível máximo. `s.pagamento` registra o último aluguel, taxa, Sorte ou Revés (de quem, para quem, quanto).
- Tela:
  - painel `#obra` (nível atual → próximo, custo, aluguel antes → depois, saldo depois, "Agora não");
  - resumo `#resumoCasa` do que foi pago e para quem;
  - no 2D, a casa ganha `.obra-nova` por 1,2 s;
  - no 3D, a construção nova sobe do chão em 0,55 s (sem animação com movimento reduzido).
- Os bots usam a mesma regra (`podeConstruir`) e constroem de 7 a 18 vezes por partida no Turbo.
- Clássico, Resenha e Caos: regras idênticas, provado em 360 partidas (`testes/motor.js`). O painel de obra também aparece nesses modos, mas só com o bairro completo, como antes.
- Balanceamento (simulador, 800 partidas): "só leilão" fica abaixo do justo com 4 ou mais jogadores (14% contra 25% com 4). Com 2 jogadores, o primeiro a jogar vence 58%. A vantagem de quem começa fica para ajustar na Etapa 3 (cronômetro e fim de turno).
- Teste no navegador: `testes/navegador/turbo-obra.js`.
- **Painel de ajustes de teste:** abra o jogo com `?ajustes` no fim do endereço (por exemplo `https://chatiacreator.github.io/recife-milionario/?ajustes`). Aparecem controles para o dinheiro inicial, as rodadas e o lance mínimo do leilão do Turbo.
  - Os valores ficam guardados no aparelho e só valem no Turbo e com o `?ajustes` no endereço. Numa sala, valem os de quem cria.
  - A partida avisa no histórico que é de teste.
  - O simulador aceita os mesmos números: `AJUSTES='{"leilao":0.7}' node testes/simular.js 400 4`.
  - Serve para achar bons números jogando. Um número só vira regra depois de passar no simulador.

### Etapa 3 · Cronômetro de turno e pagamentos automáticos

- **Cronômetro no motor:** prazo guardado no estado e conferido pelo anfitrião. Todos os aparelhos veem o mesmo tempo, e quem cai não trava a mesa.
  - Fica unificado com a espera de 25 s por desconectado.
- **Encerrar turno automático** quando não houver nada a decidir.
- **Pagamentos e recebimentos** animados: a moeda sai de um jogador e vai para o outro.
- **Dinheiro contado na tela:** o saldo sobe ou desce aos poucos, em degraus, com um som que fica mais agudo a cada degrau. Quem joga acompanha o valor se formando. Com movimento reduzido, mostra direto o valor final.
- **Jogada dos outros fica marcada:** a última casa onde cada robô ou amigo parou, e o que fez lá (comprou, construiu, pagou), fica destacada até você jogar. Em partidas de 8 no celular, dá para ver o que mudou enquanto você não olhava.
- **Painel "Faltou dinheiro":** se faltar dinheiro, a pessoa escolhe o que vender ou hipotecar dentro do tempo. Se o tempo acabar, o motor decide como hoje.

**Feito (Etapa 3):**
- **Cronômetro (só no Turbo):**
  - 20 s para jogar os dados, decidir a compra, decidir a obra, responder a uma proposta e pagar o que faltou; 12 s por lance de leilão.
  - Quem conta o tempo é o anfitrião (ou o aparelho, na partida contra bots). Ele manda o tempo que falta para os convidados (mensagem `relogio`), e todos veem o mesmo número.
  - Ao zerar, o anfitrião faz a ação segura: joga os dados, manda a leilão, desiste do lance, recusa a proposta, paga a dívida ou encerra o turno.
  - Ficou no anfitrião, e não no motor, porque o motor não sabe que horas são. O estado salvo e as regras continuam iguais.
  - Bots não têm cronômetro. Quem cai ainda passa para um bot depois de 25 s, mas o cronômetro de 20 s já resolve antes.
- **Fim de turno automático (Turbo):** sem decisão pendente, o turno passa sozinho em 1,5 s (2,5 s quando houve pagamento, para dar tempo de ler o resumo). "Agora não" no painel de obra já encerra a jogada.
- **"Faltou dinheiro" (Turbo, só pessoas):**
  - O motor guarda `s.divida = {jogador, valor, credor, pagamento}` sem vender nada sozinho.
  - Enquanto houver dívida, só valem hipotecar, vender obra e `pagarDivida`.
  - Ao pagar (ou quando o tempo acaba), o motor cobra como sempre: vende e hipoteca o que faltar.
  - Bots e os outros modos pagam na hora, como antes.
- **Saldos contados:**
  - o saldo do cartão anda em degraus até o valor novo, com `.saldo-delta` (+/−) ao lado;
  - com movimento reduzido, vai direto ao valor final;
  - o som fica para a V0.8 (locutor e efeitos sonoros).
- **Moedas voando** (`.moeda-voando`):
  - de quem paga para quem recebe: aluguel, compra, leilão, obra, taxa, Sorte e Revés;
  - no 3D, a moeda vai até a casa no tabuleiro;
  - com movimento reduzido, não voam.
- **Última jogada dos adversários:**
  - o cartão mostra "Última: casa · o que fez";
  - a casa ganha `.ultima-jogada` no 2D e um anel na cor do jogador no 3D;
  - as marcas somem quando você joga.
- **Vantagem de quem começa (Turbo):** quem joga depois começa uma casa à frente e com R$ 50 mil a mais por posição. Antes de mudar a regra, testamos estas alternativas no simulador:

  | Alternativa | 2 jog. | 4 jog. | 8 jog. |
  |---|---|---|---|
  | Sem compensação (1º jogador) | 55% | 30% | 17,5% |
  | Dinheiro por posição (+R$ 100 mil) | 48% | 26% | 12,7%, mas o último fica com 8% |
  | Começar uma casa à frente | 54% | 28% | 12% |
  | **Uma casa à frente + R$ 50 mil por posição (adotada)** | **50,5%** | **27%** | **10,6% a 13,6%** |

  Justo seria 50%, 25% e 12,5%. Com 6 ou mais jogadores, só dinheiro não resolve: quem joga por último encontra menos imóveis livres, e a casa à frente compensa isso. "Só leilão" continua abaixo do justo (36% com 2, 11% com 4, 0% com 8).
- Testes: `testes/navegador/etapa3-turbo.js` (cronômetro, fim automático, dívida, moedas, saldos, marcas 2D/3D, movimento reduzido, Clássico sem cronômetro, anfitrião x convidado) e `testes/motor.js` (dívida e compensação).

### Etapa 4 · Condições alternativas de vitória (Turbo)

Vence na hora quem conseguir uma destas condições:
1. **Dono do Recife:** três bairros completos.
2. **Rota completa:** todos os imóveis de um lado do tabuleiro.
3. **Senhor dos transportes:** Metrô, Terminal, Aeroporto e Porto, mais um bairro completo.

Se ninguém conseguir até o fim, vence o maior patrimônio, como hoje.

**Fim de partida no tabuleiro:**
- os imóveis do vencedor acendem;
- o peão comemora;
- toca uma musiquinha curta;
- "Jogar de novo" aparece com um toque, com o mesmo modo e os mesmos jogadores.

A tela de resultado continua existindo, mas vem depois.
- **Na tela:** um aviso aparece quando alguém está a um imóvel de vencer.
- **Bots:** passam a considerar essas metas ao comprar e negociar.
- **Simulador:** confere que as vitórias alternativas acontecem em 30% a 50% das partidas.

### Etapa 5 · Viagens estratégicas e eventos turísticos regionais

- **Aeroporto:** quem para nele pode, no turno seguinte, voar para qualquer casa em vez de rolar os dados. A passagem custa R$ 100 mil ao banco, de graça para o dono do Aeroporto. Não ganha o bônus da Partida.
- **Rede de transportes:** quem para num transporte seu pode seguir para outro transporte seu.
- **Eventos turísticos regionais:** substituem o evento sorteado no Turbo.
  - **Calendário fixo:** Carnaval (Olinda, Recife Antigo), São João, Réveillon na orla, Festival de Inverno e outros, cada um valorizando o seu bairro de verdade.
  - **Casa "Folga na praia":** quem para nela escolhe um bairro seu para sediar um festival, com aluguel x2 até o próximo festival.
- **Animação:** viagens e transportes usam o roteiro de movimentos da Etapa 1, com o peão "voando" no 3D.

### Etapa 6 · Cartas especiais com humor recifense

- Novas cartas que mexem no tabuleiro, além das de dinheiro:
  - "Pegou o BRT certo": ande até o Terminal.
  - "Ladeira de Olinda": volte 3 casas.
  - "Maré alta no Pina": o aluguel do Pina não é cobrado nesta rodada.
  - "Frevo no pé": jogue de novo.
- As cartas que já existem continuam, com os mesmos efeitos.
- Textos revisados pelo dono para manter o humor local sem ofender ninguém.

### Etapa 7 · Personalização só cosmética

- **Peões:** modelos do Meshy, um por personagem, todos originais.
- **Mais itens:** pele dos dados, cor da trilha, moldura do avatar e comemoração de vitória.
- **Nada muda a regra:** a personalização é guardada no aparelho e só é enviada no lobby para os outros verem.
- **Divisão:** o GPT cuida dos modelos e da arte; o Claude, do encaixe, da escolha no menu e da transmissão.

### Etapa 8 · Desempenho e acabamento

- **Metas:**
  - pelo menos 30 quadros por segundo num celular intermediário;
  - menos de 150 chamadas de desenho (hoje são cerca de 300 com 22 construções);
  - 3D baixado só quando ligado (já é assim).
- **Técnicas:**
  - juntar construções iguais numa mesma chamada de desenho (*instancing*);
  - modo "leve" automático em celulares fracos;
  - texturas de no máximo 1024 px.

## 4. O que não pode quebrar (em todas as etapas)

- Partidas de **2 a 8 jogadores**.
- **Multiplayer com anfitrião, bots e reconexão.** Toda regra nova fica em `js/regras.js`, e o anfitrião continua sendo a autoridade.
- **Modo clássico** e os modos Resenha e Caos sem mudança de regra.
- **Partida salva:** as que já estão salvas continuam abrindo.
- **Visão 2D** funcionando, para aparelhos sem 3D.
- **Divisão de trabalho:** visual e arte com o GPT; programação, testes e encaixe com o Claude.

## 5. Riscos e cuidados

- **Enjoo com a câmera:** movimentos suaves, sem tremer, sem girar mais de 90° de uma vez. A câmera respeita o movimento reduzido e o controle manual.
- **Tempo no multiplayer:** o cronômetro é conferido pelo anfitrião. Os outros aparelhos só mostram o tempo, para nada depender do relógio de cada celular.
- **Vitória rápida demais:** limites ajustados pelo simulador antes de ir para o jogo.
- **Celular fraco:** cada recurso visual novo tem medição de quadros por segundo no teste do navegador.
