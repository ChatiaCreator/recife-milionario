# MAP PREMIUM V2 — resultado da integração experimental (Claude)

Modo **opt-in**: só com `?mapapremium` no endereço. Sem o parâmetro nada muda; `?prototipos` continua igual para comparação. **Não é a arte final**: as peças ainda são as maquetes provisórias (o manifesto não marca nenhum GLB definitivo).

## O que foi integrado (`montarPremium` em `js/tabuleiro3d.js`)
- **Piso:** `img/map-premium-v2/miolo.svg` num plano único de 8,96 × 8,96.
  - Desenhado num canvas de 1024 no celular e 2048 no computador.
  - sRGB, clamp-to-edge, sem repetição.
  - Topo da arte = z negativo (conferido na captura).
  - O miolo antigo (cidade pintada) fica escondido.
- **Água:** lâmina curva com o mesmo contorno do caminho `water` do SVG, lido do próprio arquivo.
  - O rio continua pintado no piso; a lâmina só soma o brilho e a correnteza (normal animada; normalScale 0,22, roughness 0,3).
  - Sem reflexo planar. A malha reta antiga não é usada.
- **Logo:** `logo.webp` com a proporção real, num plano próprio em (-0,25; 1,4), cabendo em 1,57 × 0,58, 1,6 cm acima do piso.
- **Peças:** lidas de `studio/map-premium-v2/composicao.json` em tempo de execução, então o GPT ajusta posições sem mexer no JS.
  - Rotação em texto ("ajustar eixo…") = deitar o lado comprido do modelo na direção da maior medida (ponte em Z, barco em X).
  - A escala respeita altura, largura e fundo máximos.
- **Modelos:** se `studio/asset-manifest.json` marcar `glb_status` diferente de `pendente`, carrega `planned_glb` (`models/cenario/<id>.glb`); senão, a maquete de `prototipos/`. Nenhum 404.
- **Desempenho:**
  - cada modelo é juntado por material, e as repetições viram `InstancedMesh`;
  - no celular há uma sombra de contato redonda sob cada peça, todas numa malha só;
  - no computador fica a sombra direcional.
- **Moldura:** madeira acetinada (roughness 0,7).
- Com ajuste de tom ligado, as casas (nomes e preços) ficam fora do ajuste, para não mudar a leitura.

## A/B pelo endereço
| Parâmetro | Valores | Padrão no `?mapapremium` |
|---|---|---|
| `luz` | `quente` (principal #fff1dc 2,4; preenchimento #d9efff/#526775 1,15) · `atual` (1,6 / 2,2) | `quente` |
| `tom` | `nenhum` · `aces` · `neutro` | `nenhum` |
| `exposicao` | número (0 a 3) | 1,0 |
| `camera` | graus a partir da vertical (10 a 60), p. ex. 25, 35, 42 | atual (~33° computador, ~22° celular) |

Exemplo: `?mapapremium&luz=atual&tom=neutro&camera=35`. Valores inválidos voltam ao padrão.

Observações das capturas (swiftshader):
- **Tom ACES** clareia e desbota a pedra, o que contraria "não lavar os tons". **Tom neutro** fica quase igual ao sem ajuste.
- **Câmera a 35° e 42°** dá mais volume, mas o tabuleiro encolhe no celular em pé, porque precisa caber inteiro. **A 25°** mantém o tamanho.

## Medições (swiftshader, sem placa de vídeo; não representa aparelho real)
| Caso | Sem cenário | `?prototipos` | `?mapapremium` |
|---|---|---|---|
| Celular 390 — chamadas de desenho | 43 | 75 | 70 (**+27**, meta do GPT ≤ 35) |
| Computador 1280 — chamadas (inclui passe de sombra) | 62–63 | 106 | 105–106 |
| Malhas do cenário | — | 32 | 27–28 |
| Triângulos (celular) | 33 mil | 52 mil | 45 mil |

Nenhum FPS de aparelho real foi medido.

## Testes
- `testes/navegador/mapa-premium.js` (novo), em computador 1280 e celular 390, passou. Ele confere:
  - piso, água, 15 peças, logo sem peça por cima;
  - reserva e caminho dos dados livres;
  - peças dentro do miolo;
  - no máximo 35 malhas e custo extra ≤ 35 no celular;
  - as 40 casas, os cantos e os dados na tela;
  - peão na casa certa depois da jogada;
  - nenhum arquivo faltando;
  - A/B lido do endereço e valores inválidos;
  - `?prototipos` intacto;
  - 2D com o parâmetro.
- `camera-3d.js` com `?mapapremium&camera=25`, `=35` e `=42`: passou nos três.
- `motor.js` 17/17; `estudio-visual`, `mapa-experiencia`, `camera-3d`, `etapa3-turbo`, `fluxo-jogada` e `turbo-obra` passaram.

## Para o GPT
- **Logo:** com a placa de 1,57 × 0,58 e o logo quase quadrado, ele fica pequeno (~0,7 de largura). Para ler bem no celular, a placa precisa ser mais alta (mais fundo em Z); hoje a água limita em cima.
- **Poste, banco e vaso:** com 0,3–0,65 de altura, quase somem no celular.
- **Coqueiros dos cantos de cima:** ficam rentes às casas da pista. Conferir com os GLBs definitivos.
- **Espaço vazio no celular:** o espaço acima e abaixo do tabuleiro é da câmera (M4, pendente), não do cenário.
