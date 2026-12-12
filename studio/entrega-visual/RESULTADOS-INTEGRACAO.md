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
- ~~O logo do miolo fica coberto pela grama quando o cenário está ligado~~: resolvido na V0.9.2 (placa própria).
- 6 texturas (azulejo e tijolo) ainda sem uso; reservadas para os GLBs definitivos.
- Avatares por índice (provisório, como o pacote indica); trocar por skin escolhida quando a seleção existir.
- Direitos/termos dos retratos e referências: revisão pendente antes de uso comercial (conforme o pacote).
- Nenhum asset provisório foi ligado para todo mundo: maquetes e texturas só aparecem com `?prototipos`.

## V0.9.2 — MAP PREMIUM V2 (integração técnica; a arte do cenário segue com o GPT)

O cenário atual continua **só com `?prototipos`** e **não é a versão artística definitiva**.

### O que mudou
- **PR #27 (GPT) integrado:** cartas horizontais com selos, classificação colorida, cartões dos jogadores no celular e botão dos dados. A regra provisória de 150 px da carta saiu do `index.html` (o CSS do GPT manda).
- **Menos chamadas de desenho** (`js/tabuleiro3d.js`, `juntarPorMaterial`):
  - cada GLB vira uma geometria por material; a cor do material vira cor de vértice, então peças que só mudam de cor caem no mesmo grupo;
  - as peças repetidas (coqueiros, postes, bancos, vasos, árvores, casarios) são desenhadas como instâncias (`InstancedMesh`);
  - funciona igual para os GLBs definitivos (com texturas, o agrupamento respeita cada mapa). Arquivo ausente continua sendo pulado.
- **Logo em área própria:** placa de pedra no canto de baixo à direita do miolo (fora do caminho dos dados), sem grama nem peça por cima. Para abrir espaço, os 2 bancos foram para a praça e 1 coqueiro subiu. O GPT pode mudar o lugar em `LOGO` dentro de `montarCenario`.
- **M2 (computador ≥ 1024×550):** `#players[data-arranjo]` = `cantos` (até 4) ou `laterais` (5 a 8) e `.player[data-lugar]` (`nw ne se sw` / `w1 e1…e4 w4…w2`, sentido horário na ordem das jogadas). Celular e tablet continuam em `faixa`.
- Dinheiro dos cartões abreviado abaixo de 1440 px ("R$ 1,55 mi"); no celular deitado o saldo mostra só "1,55 mi" ao lado da moeda. Valor completo no `title`.

### Medições (swiftshader, sem placa de vídeo)

| Caso | Sem cenário | `?prototipos` antes (V0.9.1) | `?prototipos` agora |
|---|---|---|---|
| Computador 1280×800 | 62 chamadas | 215 chamadas | 104 chamadas |
| Celular 390 px | 43 chamadas | 162 chamadas | 69 chamadas |
| Malhas do cenário | — | 115 | 32 (23 peças) |

No swiftshader o FPS oscila muito (computador com cenário entre 6 e 9 fps; celular entre 15 e 19). Isso não substitui o teste num celular de verdade.

### Testes
`motor.js` 17/17; `estudio-visual` (agora confere logo livre e no máximo 45 malhas), `mapa-experiencia` (agora com 1024×600 e conferindo arranjo, lugares, cartões fora do mapa, textos sem corte e tabuleiro estável em **todas** as telas), `camera-3d`, `etapa3-turbo`, `fluxo-jogada`, `turbo-obra` e `construcoes-3d` passaram. `lote01-3d`: ver o PR.

### Para o GPT (CSS)
- Celular deitado (844×390): a coluna dos jogadores tem só ~64 px de texto. Hoje o nome e o patrimônio quebram a linha (regra provisória); um cartão mais largo ou compacto resolveria melhor.
- Computador com 5 a 8 jogadores: a janela de decisão (`data-lado` esquerda/direita) fica por cima da coluna de cartões daquele lado enquanto aberta. Se quiser, ela pode respeitar a largura da coluna (`clamp(138px,15vw,220px)`).

## V0.9.4 — decisões aprovadas pelo GPT (M2, PR #27, qualidade e desempenho)

| Decisão | Situação |
|---|---|
| 1. Cenário provisório só com `?prototipos` | feito (V0.9.2) |
| 2. Instâncias e junção de malhas por material | feito (V0.9.2) |
| 3. Logo como mosaico no piso | **feito agora**: painel de ~6.500 pastilhas de 3,2 cm rente ao piso, com rejunte, moldura azul e filete dourado. O coqueiro ao lado subiu 0,35 para não encostar |
| 4. Cartas horizontais do PR #27 | feito (V0.9.2) |
| 5. Azulejo e tijolo reservados para os modelos arquitetônicos | mantido: nenhuma das 6 texturas é usada no piso |
| 6. Três níveis de qualidade gráfica | **feito agora** (tabela abaixo) |
| 7. Maquetes provisórias até os definitivos | mantido |
| 8. Teste em celular físico (meta ≥ 30 FPS) | **ferramenta pronta** (`?fps`); falta a medição no aparelho |
| M2 (cantos 2–4, laterais 5–8, cartões compactos, destaque da vez, celular preservado) | feito (V0.9.2) |

### Níveis de qualidade (Menu → "Qualidade do 3D", ou `?qualidade=`)
| Nível | Pixels por ponto | Serrilhado suave | Sombra projetada | Anisotropia | Piso premium | Água |
|---|---|---|---|---|---|---|
| Econômica | 1 | não | não (só sombras de contato) | 2× | 1024 | parada |
| Equilibrada (automática no celular) | até 1,5 | sim | não | 4× | 1024 | animada |
| Premium (automática no computador) | até 2 | sim | sim (mapa 1024) | 8× | 2048 | animada |

Medição de referência no navegador de teste (swiftshader, sem placa de vídeo; **não é celular real**), iPhone 13 emulado com `?prototipos`: econômica ~31–35 FPS, equilibrada ~15, premium ~6.

### Como medir no celular físico
1. Abrir `https://chatiacreator.github.io/recife-milionario/?fps` (ou `?prototipos&fps`, ou `?mapapremium&fps`).
2. Começar uma partida no 3D e esperar 10 s parado na visão geral.
3. Anotar a linha "média … · mínimo …" e repetir em cada qualidade (Menu → Qualidade do 3D).
4. Jogar 2 ou 3 rodadas e anotar o mínimo durante os dados e o peão andando.
Meta: média ≥ 30 FPS na Equilibrada num aparelho intermediário.

## V0.9.6 — Desktop First (PR #33 integrado)

- PR #33 do GPT entrou sem alteração: `css/premium-studio.css` (acabamento do HUD no computador, letras de 14 px a partir de 1440×750), `studio/DESKTOP-FIRST.md`, `STUDIO.md`, `CHECKLIST.md` e skills.
- Perfil Premium (computador): mapa de sombra 1024 → 2048 (com `normalBias` para não riscar), filtro anisotrópico 8 → 16 (limitado pela placa), WebGL pede a placa de vídeo de alto desempenho (notebooks com duas placas). Econômico e Equilibrado não mudaram.
- Teste `mapa-experiencia` agora inclui 2560×1440 (4 jogadores, 3D) e 1280×720 (2 jogadores, 3D): sem falhas.
- Medição em 1920×1080 e 2560×1440 (navegador de teste, SwiftShader = sem placa de vídeo; vale só como teste funcional, não como FPS real): padrão 63 chamadas / 62 mil triângulos; `?mapapremium` 106 chamadas / 84 mil triângulos. Orçamento do Desktop First: até 150 mil triângulos visíveis.
- **FPS real:** falta medir num PC com `?fps` (1080p e 1440p), anotando placa de vídeo, navegador, perfil, média e mínimo.
- **Casario âncora:** a referência `03-casario.png` tem árvores, postes, bancos, vasos e calçada; o Desktop First pede recortar/refazer antes de modelar, ou gerar só pelo prompt de texto. Esta sessão não tem chave do Meshy; a geração fica pendente até o dono liberar o acesso e confirmar os créditos. `glb_status` continua `pendente`.

## V0.9.7 — resolução 2× no PC e construções PC V2 (teste)

- **Resolução:** no Premium do computador o 3D desenha com o dobro de pixels mesmo em monitor comum (densidade 1). A cada 2 s mede o FPS; abaixo de 50 desce um pouco, abaixo de 30 volta ao normal. Na medição do dono (1920×945, placa de vídeo não informada) o jogo fazia ~197 FPS em 1×, então há folga. O medidor `?fps` agora mostra "resolução Nx".
- **Construções PC V2 (`?prediospremium`):** os 7 GLBs do pacote `Recife_Construcoes_PC_V2` ficam em `models/buildings/premium/` (os originais não mudaram). Só no Premium do computador e só com o parâmetro.
  - Problema encontrado e contornado no código: os GLBs não têm material (o padrão glTF vira metal puro, cinza/preto) e as cores de vértice estão em sRGB (ficam lavadas). `acertarPredioV2` põe material fosco e converte as cores. **Para o GPT:** na próxima exportação, incluir um material com `metallicFactor: 0` e gravar `COLOR_0` em linear.
  - `construcoes-3d` passa no caso novo (1920×1080, 8 jogadores, todos os níveis e variantes): nome, peão e selo visíveis, peças nos lugares certos.
- **Teste `mapa-experiencia`:** o caso 1280×720 às vezes falhava porque o cronômetro do Turbo jogava os dados sozinho no meio do preparo do teste. O teste agora arruma o estado e joga no mesmo instante (6 de 6 rodadas sem falha).
