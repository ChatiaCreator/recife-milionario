# Integração do pacote "Recife_Milionario_Studio_Entrega_Visual" (Claude)

Data: 2026-12-12. Branch `claude/studio-entrega`, versão `?v=0.9.1`. Papel: integração e testes (sem editar `css/estilo.css` nem as imagens).

## O que foi integrado e como

| Parte | Onde | Como aparece no jogo | Estado |
|---|---|---|---|
| CSS complementar | `css/premium-studio.css` | Carregado depois do `estilo.css` (não o substitui) | Ativo |
| 8 avatares | `img/avatars/` | Cartões dos jogadores (por posição: jogador 1 = folião…) | Ativo |
| 3 bases de cartas | `img/cards/` | Deu Bom / Deu Aperreio na janela de decisão; cartas estratégicas na gaveta "Cartas" | Ativo |
| 5 efeitos | `img/effects/` | Moeda voando (sem emoji), obra nova no tabuleiro, troféu + estrelas + confete na vitória | Ativo (sem animação com movimento reduzido) |
| Tela de vitória | `#fimDeJogo` > `.studio-victory` | Abre no fim da partida; classificação do motor | Ativo |
| 24 texturas PBR | `img/textures/` | Chão do miolo (grama, rio, rua, margens, praça) e moldura de madeira | **Só com `?prototipos`** |
| 11 maquetes GLB | `models/cenario/prototipos/` | Igreja, casario ×2, ponte, barco, Marco Zero, galo, coqueiros, árvores, postes, bancos, vasos | **Só com `?prototipos`** (não é arte final) |
| Referências e documentação | `studio/entrega-visual/` | Não carregadas pelo jogo | Arquivo |

Texturas e maquetes: basecolor sRGB; normal e roughness sem espaço de cor; RepeatWrapping com repetição pelas UVs; anisotropia até 4 no celular; normalScale 0,45; água com roughness 0,25 e correnteza lenta no normal (parada com movimento reduzido). Luzes, tone mapping e sombras do renderer **não** foram trocados. As maquetes ficam no miolo 9×9, até 1,2 casa de altura, fora das 40 casas e da área dos dados. Arquivo que falta é pulado. Sombras só nas peças grandes.

Endereço para avaliar o cenário: `https://chatiacreator.github.io/recife-milionario/?prototipos` (depois que o PR for juntado), visão 3D.

## Componentes para o GPT estilizar
- `.studio-card[data-tipo="sorte|reves|estrategica"]` com `.studio-card-title` e `.studio-card-body`. Na janela fica em `#resumoCasa.decisao-resumo`; na gaveta, em `.cartas-mao` > `.carta-mao` (carta + botão "Usar").
- `#fimDeJogo.fim-jogo` (fundo escuro), com:
  - `.studio-victory`, `.studio-trophy` e `#fimTitulo`;
  - `#fimResumo.fim-resumo`;
  - `#fimRanking.studio-ranking`, em que cada `li` tem `[data-jogador]` e o vencedor tem `[data-vencedor="true"]`;
  - `.fim-botoes` com `#revanche`, `#fimVerMapa` e `#fimMenu`.
- `.studio-effect-icon[data-efeito]` dentro de `.moeda-voando .moeda-icone` e como `.efeito-voando` em `#efeitos`.
- `html[data-cenario="prototipo"]` quando o cenário de teste está ligado.
- Regras provisórias mínimas no `#estilo-provisorio` do `index.html` (tamanho da carta na janela e na gaveta, fundo da tela de vitória, diferença de saldo legível).

## Testes executados (servidor local, Chromium com swiftshader, sem placa de vídeo)

| Teste | Resultado |
|---|---|
| `node testes/motor.js` | 17/17 |
| `testes/navegador/estudio-visual.js` (novo) | passou: avatares, cartas, moeda, vitória, Esc, revanche, movimento reduzido, cenário 1280 e 390 |
| `mapa-experiencia.js` (360/390/430, 844×390, 1280, 1920; 2/4/6/8; 2D/3D) | passou |
| `camera-3d.js` | passou |
| `etapa3-turbo.js` (inclui anfitrião x convidado) | passou |
| `fluxo-jogada.js` (inclui anfitrião x convidado) | passou |
| `turbo-obra.js` | passou |
| `construcoes-3d.js` | passou |
| `lote01-3d.js` (2 a 8 jogadores) | passou (sozinho; leva mais de 10 min no swiftshader e estoura o limite de 590 s quando roda junto com outros) |

### Desempenho medido (swiftshader = processador, não representa celular real)

| Caso | Sem cenário | Com `?prototipos` |
|---|---|---|
| Computador 1280×800 | 14 fps · 61 mil triângulos · 62 chamadas de desenho | 11 fps · 86 mil · 215 chamadas |
| Celular 390 px | 37 fps · 33 mil · 43 chamadas | 17 fps · 52 mil · 162 chamadas |

O custo vem mais do número de chamadas de desenho (cada maquete tem 3–8 malhas) do que dos triângulos. Antes de ligar o cenário para todos:
- juntar as malhas por material, ou pedir GLBs com menos malhas;
- usar instâncias para coqueiros, postes, bancos e vasos;
- medir num celular de verdade (meta de 30 fps).

## Não verificado / pendências
- Validador oficial glTF não executado nas maquetes (o pacote também não executou).
- FPS em aparelho real não medido.
- O logo do miolo fica coberto pela grama quando o cenário está ligado; decidir se volta como placa no chão.
- 6 texturas (azulejo e tijolo) ainda sem uso; reservadas para os GLBs definitivos.
- Avatares por índice (provisório, como o pacote indica); trocar por skin escolhida quando a seleção existir.
- Direitos/termos dos retratos e referências: revisão pendente antes de uso comercial (conforme o pacote).
- Nenhum asset provisório foi ligado para todo mundo: maquetes e texturas só aparecem com `?prototipos`.
