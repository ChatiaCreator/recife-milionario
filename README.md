# Recife Milionário

Jogo de tabuleiro de compra e venda de imóveis com os bairros do Recife. Versão atual: **V0.6** (com amigos online ou contra os bots, tabuleiro em 2D ou 3D).

Para jogar, abra o `index.html` pelo GitHub Pages ou num servidor local. As imagens ficam na pasta `img/`, então o arquivo precisa estar junto com as pastas.

## Estrutura

| Arquivo | O que faz |
|---|---|
| `index.html` | Estrutura da página |
| `css/estilo.css` | Visual |
| `js/regras.js` | **Todas as regras do jogo.** Não mexe na tela. Recebe ações (`{type:'buy', player:0}`) e devolve o novo estado. Roda no navegador e no Node (servidor). |
| `js/bots.js` | Decisões dos bots. Devolve ações no mesmo formato de um jogador humano. |
| `js/interface.js` | Desenha o estado, transforma cliques em ações e cuida das salas (anfitrião/convidado). |
| `js/rede.js` | Conexão entre os celulares (criar sala, entrar, reconectar, sinal de vida). |
| `js/vendor/peerjs.min.js` | Biblioteca PeerJS 1.5.5 (licença MIT em `peerjs.LICENSE`). |
| `js/tabuleiro3d.js` | Tabuleiro 3D (V0.6). Só desenha; é baixado apenas quando a pessoa toca em "Ver em 3D". |
| `js/vendor/three-0.187-r2.min.js` | three.js 0.187 com GLTFLoader, OrbitControls e RoundedBoxGeometry (licença MIT em `three.LICENSE`). |
| `models/` | Modelos 3D `.glb` (Meshy), por tipo: `tokens/`, `buildings/`… Veja `models/LEIA-ME.md`. |
| `img/` | Ilustrações (antes ficavam embutidas no HTML em base64) |
| `testes/navegador/lote01-3d.js` | Teste no navegador: 36 combinações dos dados, partidas de 2 a 8 jogadores, peões no 3D |
| `testes/navegador/camera-3d.js` | Teste no navegador da câmera dinâmica (Gameplay V2, Etapa 1) |
| `testes/navegador/turbo-obra.js` | Teste no navegador do modo Turbo Recife: construir ao parar no próprio imóvel e resumo do aluguel (Gameplay V2, Etapa 2) |
| `testes/navegador/etapa3-turbo.js` | Teste no navegador da Etapa 3: cronômetro, fim de turno automático, "Faltou dinheiro", saldos e moedas, últimas jogadas e sala com anfitrião e convidado |
| `testes/motor.js` | Roteiro de movimentos e prova de que as regras não mudaram (compara com o motor antigo) |
| `testes/simular.js` | Simula centenas de partidas para testar regras e balanceamento |
| `GAMEPLAY_V2.md` | Plano da Gameplay V2, em etapas |

## Testar o balanceamento

```bash
node testes/simular.js 200 4
```

Isso mostra, para cada modo, a média de rodadas, falências, construções e trocas, e quantas vezes o jogador 0 vence com a estratégia normal e com a estratégia "só leilão" (que não pode valer a pena).

## O que mudou na V0.4.5

- **Código reorganizado para o multiplayer:** estado único, regras separadas da tela, `quemJoga(estado)` diz quem precisa agir e os dados chegam dentro da ação (no multiplayer, quem sorteia é o servidor).
- **Leilão:** quem recusa a compra fica de fora do leilão, e o lance inicial mínimo é metade do preço. Antes, recusar tudo e arrematar barato era a melhor estratégia.
- **Bots negociam:** propõem trocas entre si e para você quando falta um imóvel para fechar um grupo. Você recebe uma caixa com Aceitar/Recusar.
- **Modo Clássico** agora tem limite de 40 rodadas (antes podia não acabar).
- **Delegacia:** pague a fiança (R$ 50 mil) ou tente tirar dupla; na 3ª tentativa a fiança é cobrada.
- **Falência:** os imóveis vão para o jogador credor; dívida com o banco devolve os imóveis ao banco.
- **Bots mais espertos:** guardam reserva de caixa, constroem várias vezes por turno e resgatam hipotecas.
- **Visual:** nomes não quebram mais no meio da palavra, o evento mostra os bairros afetados e faz as casas piscarem, imóveis sem ilustração ganharam emoji e cor do grupo, e o nome do jogador é lembrado.
- **Desempenho:** o tabuleiro é criado uma vez e só atualizado; as imagens viraram arquivos (o HTML caiu de 1,5 MB para poucos KB).

## Como funciona o multiplayer (V0.5)

- Quem toca em **CRIAR SALA** vira o **anfitrião**: o celular dele roda o `regras.js`, sorteia os dados e manda o estado da partida para todos.
- Os amigos entram pelo link do convite (`?sala=CODIGO`) ou digitando o código de 5 letras. Eles só enviam ações; o anfitrião confere se cada ação é válida e se é a vez de quem mandou.
- A conexão é direta entre os aparelhos (WebRTC, via PeerJS). O servidor público e gratuito do PeerJS só serve para os aparelhos se encontrarem pelo código. Não precisa de conta nem de servidor próprio.
- **Reconexão:** cada aparelho manda um sinal de vida a cada 3 s. Quem cair aparece como 📴 desconectado; depois de 25 s sem voltar, um bot joga no lugar dele até ele voltar pelo botão "Voltar para a sala".
- **Se o anfitrião sair:** a partida fica salva no aparelho dele. Ao tocar em "Reabrir sala", a mesma sala volta e os amigos se reconectam sozinhos.
- **Limites conhecidos:** o anfitrião precisa manter o jogo aberto. Em algumas redes móveis a conexão direta pode falhar (o jogo avisa); se acontecer com frequência, o próximo passo é um servidor de retransmissão (TURN) ou um servidor próprio (PartyKit/Cloudflare) rodando o mesmo `regras.js`.

## Tabuleiro 3D (V0.6)

- O botão **Ver em 3D** (no topo) troca o tabuleiro por uma versão 3D; **Ver em 2D** volta. A escolha fica salva no aparelho.
- O 3D (cerca de 200 KB compactado) só é baixado quando a pessoa liga. Quem joga em 2D não baixa nada a mais.
- Arraste para girar a câmera e use pinça ou roda do mouse para o zoom. Toque numa casa para ver os detalhes.
- Peças provisórias feitas em código: peões, casas (nível 1), sobrados (2), edifícios (3) e complexos (4). O telhado tem a cor do dono.
- Quando os arquivos `.glb` do Meshy forem colocados em `models/`, eles substituem as peças provisórias sozinhos.
- Se o aparelho não tiver 3D (WebGL), aparece um aviso e o jogo continua em 2D.
- O 3D não funciona abrindo o `index.html` direto do computador (`file://`); funciona no GitHub Pages ou num servidor local.

## Lote 01: dados e peões 3D

- **Dados em código:** marfim, cantos arredondados, pontos pretos, verniz brilhante. São lançados, quicam três vezes, se esbarram e param **exatamente** nas faces sorteadas pelo jogo, que mostra o total ("= 8"). Faces opostas: 1/6, 2/5 e 3/4. A animação só mostra o resultado; o sorteio continua o mesmo de antes. Duração: 1,7 s (0,8 s com bots rápidos; instantânea com "reduzir movimento" no aparelho).
- **Peão oficial (Meshy):** o mascote folião (`models/tokens/foliao.glb`) sobre uma base brilhante com friso dourado, nas 8 cores dos jogadores. Mesma geometria e textura para todos; só a cor da base muda.
- **Movimento:** casa a casa, com um pulinho; o peão olha para onde anda e, parado, vira para a câmera. A casa de destino pisca em dourado e o jogador da vez tem um brilho dourado na base. Peões juntos se espalham pela casa e ficam menores quando são muitos.
- **Celular:** sem sombras projetadas (ficam as sombras de contato, que são leves) e menos pixels.
- O mascote é baixado **depois** que o tabuleiro aparece; enquanto isso, aparece o peão provisório.
