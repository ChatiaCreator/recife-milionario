# Recife Milionário

Jogo de tabuleiro de compra e venda de imóveis com os bairros do Recife. Versão atual: **V0.4.5** (você contra os bots).

Para jogar, abra o `index.html` pelo GitHub Pages ou num servidor local. As imagens ficam na pasta `img/`, então o arquivo precisa estar junto com as pastas.

## Estrutura

| Arquivo | O que faz |
|---|---|
| `index.html` | Estrutura da página |
| `css/estilo.css` | Visual |
| `js/regras.js` | **Todas as regras do jogo.** Não mexe na tela. Recebe ações (`{type:'buy', player:0}`) e devolve o novo estado. Roda no navegador e no Node (servidor). |
| `js/bots.js` | Decisões dos bots. Devolve ações no mesmo formato de um jogador humano. |
| `js/interface.js` | Desenha o estado e transforma cliques em ações. |
| `img/` | Ilustrações (antes ficavam embutidas no HTML em base64) |
| `testes/simular.js` | Simula centenas de partidas para testar regras e balanceamento |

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

## Plano para a V0.5 (multiplayer)

Como `js/regras.js` já funciona sozinho, o servidor pode rodar o mesmo arquivo:

1. O celular manda uma ação → o servidor chama `aplicarAcao` → se valer, envia o novo estado para todos na sala.
2. O servidor sorteia os dados e guarda o estado; ninguém consegue trapacear editando o próprio navegador.
3. Reconexão: quem volta recebe o estado completo.
4. Quem cair ou demorar demais é substituído por um bot (`Bots.decidir`), com tempo limite por turno.

Opções de hospedagem para comparar:

- **PartyKit / Cloudflare Durable Objects (recomendado):** cada sala é um pequeno servidor JavaScript que roda o `regras.js` de verdade. Tem plano gratuito e funciona com o site no GitHub Pages.
- **Supabase Realtime ou Firebase:** mais fáceis de começar, mas sem servidor próprio as regras ficariam nos celulares e seria mais fácil trapacear.
