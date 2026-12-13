# Modelos 3D (Meshy AI)

Os modelos ficam em pastas por tipo. Cada arquivo que existir substitui a peça provisória feita em código; o que faltar continua provisório (lista em `MODELOS`, no topo de `js/tabuleiro3d.js`).

| Pasta | Conteúdo |
|---|---|
| `tokens/` | Mascote dos peões (`foliao.glb`) e personagens por jogador (`personagens/<nome>.glb`) |
| `buildings/` | Construções por nível: `casa.glb` (1), `sobrado.glb` (2), `edificio.glb` (3), `complexo.glb` (4) |
| `landmarks/`, `vegetation/`, `transport/`, `props/`, `characters/` | Próximos lotes |

## Registro dos modelos

| Arquivo | Origem | Triângulos | Textura | Tamanho | Créditos | Tarefa Meshy |
|---|---|---|---|---|---|---|
| `tokens/foliao.glb` | Meshy text-to-3D (`latest`, remesh 6.000 triângulos) | 6.000 | 1024×1024 JPEG (cor base) | 406 KB | 30 | `01a258b1-411f-734d-8615-5fe52bbbdbac` |
| `tokens/personagens/cozinheira.glb` | Meshy text-to-3D prévia (remesh 6.000) + pintura PBR 2k | 6.260 | 1024×1024 JPEG (só cor base; metal 0, aspereza 0,6 fixos) | 573 KB | 30 (20 + 10) | prévia `01a26cb5-4ed3-754e-b7a1-6e2aaa6f87b1`, pintura `01a26cb6-1c29-7238-8e7a-e13254478017` |
| `tokens/personagens/folia.glb` | Meshy text-to-3D prévia (remesh 6.000) + pintura PBR 2k | 6.000 | 1024×1024 JPEG (só cor base) | 402 KB | 30 (20 + 10) | prévia `01a26cd0-7ce4-72ee-81f4-3dd1b997b185`, pintura `01a26cd1-29d7-77b5-b1cf-c12a3431e8a6` |
| `tokens/personagens/empresario.glb` | Meshy text-to-3D prévia (remesh 6.000) + pintura PBR 2k | 6.000 | 1024×1024 JPEG (só cor base) | 327 KB | 30 (20 + 10) | prévia `01a26cd0-7ce0-7217-9f63-c15a70e40cee`, pintura `01a26cd0-f2ee-778c-b369-20bebc0ecde5` |
| `tokens/personagens/gamer.glb` | Meshy text-to-3D prévia (remesh 6.000) + pintura PBR 2k | 6.000 | 1024×1024 JPEG (só cor base) | 361 KB | 30 (20 + 10) | prévia `01a26cd0-7cc1-779d-856f-6a058d877f45`, pintura `01a26cd1-2c22-7135-8383-54c6e7a4f726` |
| `tokens/personagens/executivo.glb` | Meshy text-to-3D prévia (remesh 6.000) + pintura PBR 2k | 6.000 | 1024×1024 JPEG (só cor base) | 289 KB | 30 (20 + 10) | prévia `01a26cd0-7cdf-70be-b46b-c228db8fa27f`, pintura `01a26cd0-ef33-7357-b810-f5b21464a817` |
| `tokens/personagens/estudante.glb` | Meshy text-to-3D prévia (remesh 6.000) + pintura PBR 2k | 6.000 | 1024×1024 JPEG (só cor base) | 385 KB | 30 (20 + 10) | prévia `01a26cd0-7cc2-7195-ac01-3de9e49ec17e`, pintura `01a26cd1-2bee-761e-b4f9-8d8ece1667ff` |
| `tokens/personagens/construtor.glb` | Meshy text-to-3D prévia (remesh 6.000) + pintura PBR 2k | 6.000 | 1024×1024 JPEG (só cor base) | 334 KB | 30 (20 + 10) | prévia `01a26cd0-7cc0-7277-bae3-d6da271840e5`, pintura `01a26cd1-2c56-701a-91d3-825b860ff4bc` |

Otimização aplicada com `@gltf-transform/cli` 4: `center --pivot below` (base no chão, origem no centro), `resize 1024`, `jpeg 86`, `prune`, `weld`. Validado sem erros nem avisos (`gltf-transform validate`).

## Padrão para novos modelos

- Seguir a referência visual oficial: cartoon 3D premium, Recife tropical, azul-marinho e dourado, formas arredondadas.
- GLB com texturas embutidas, **sem** compressão Draco. Textura 512 ou 1024 px.
- Um objeto por arquivo, em pé, frente para +Z. O jogo ajusta a altura sozinho.
- Metas de triângulos: peões 500–8.000; construções 2.000–6.000; monumentos 4.000–12.000; decoração 300–2.000.

## Lote 02 · Construções

As oito peças são maquetes geométricas originais feitas no Blender. Os materiais estão no GLB e dispensam texturas externas, arquivos extras e decodificadores. A base fica no chão e a fachada principal está voltada para +Z.

| Arquivo em `buildings/` | Peça | Uso no tabuleiro atual | Triângulos | KiB |
|---|---|---|---:|---:|
| `terreno.glb` | Terreno com piquetes | Nível 0 · Terreno comprado (todas as casas construíveis) | 340 | 26 |
| `casa.glb` | Casa popular com telhado de duas águas | Nível 1 · Casa | 412 | 36 |
| `casa-colonial.glb` | Casa colonial com molduras claras | Nível 1 · variante em Carmo, Alto da Sé, Olinda e Recife Antigo | 500 | 36 |
| `sobrado.glb` | Sobrado com sacadas | Nível 2 · Sobrado | 716 | 55 |
| `edificio.glb` | Edifício residencial com varandas | Nível 3 · Edifício | 812 | 60 |
| `centro-comercial.glb` | Centro comercial com vitrines | Nível 1 · variante em Afogados, Encruzilhada e Casa Amarela (mercados) | 564 | 41 |
| `hotel.glb` | Hotel com marquise | Nível 3 · variante em Marco Zero, Pina e Boa Viagem | 808 | 61 |
| `complexo.glb` | Complexo empresarial com duas torres | Nível 4 · Complexo | 1.576 | 95 |

Os quatro arquivos ativos substituem as construções provisórias pelo carregador existente. As quatro variantes podem ser integradas como opções visuais sem criar novos estágios de construção. As cores do proprietário continuam visíveis no contorno da casa do tabuleiro. Origem dos arquivos deste lote: Blender, materiais embutidos, sem consumo de créditos do Meshy.

### Integração no tabuleiro 3D (`js/tabuleiro3d.js`)

- **Variantes só de aparência:** a casa continua no mesmo nível, com o mesmo preço e aluguel. A escolha é fixa por bairro (tabela `VARIANTES`), igual em todos os aparelhos.
- **Altura por nível:** cada peça é ajustada à altura do seu nível (`ALTURA_DO_NIVEL` = 0,16 · 0,48 · 0,70 · 0,92 · 1,20 casa), sem passar de 0,8 × 0,62 casa (`LARGURA_PREDIO`, `FUNDO_PREDIO`). Por isso o centro comercial ficou no nível 1 e o hotel no nível 3: nos outros níveis eles teriam de ficar largos demais para a altura.
- **Posição:** a peça fica na borda de dentro do tabuleiro, fora da casa, com a fachada (+Z) virada para a casa. O afastamento é calculado pela altura e pela câmera inicial, para o topo não cobrir o nome. Nas casas vizinhas de uma esquina, a peça se afasta 0,2 da esquina (`AFASTA_ESQUINA`).
- **Lote do dono:** uma placa fina na cor do dono fica embaixo de cada peça.
- **Selo do nível:** bolinha na cor do dono com o número de 1 a 4, sempre com 14 px na tela (`TAM_SELO`), no chão, colada à borda de dentro da casa. O terreno não tem selo.
- **Para ajustar escala e cores:** `ALTURA_DO_NIVEL`, `LARGURA_PREDIO`, `FUNDO_PREDIO`, `TAM_SELO` e a função `selo()` ficam no começo da seção de construções de `js/tabuleiro3d.js`.

## Cenário M5 · maquetes provisórias (pacote Premium Game Studio)

Onze maquetes geométricas do GPT (trimesh, materiais PBR sólidos, sem texturas), em `cenario/prototipos/`. **Não são a arte final.** O jogo só as mostra com `?prototipos` no endereço, no miolo do 3D, junto com as texturas de `img/textures/`. Servem para avaliar composição e enquadramento. Os GLBs definitivos vão para `cenario/<nome>.glb` (lista e metas em `studio/asset-manifest.json`; prompts em `studio/entrega-visual/INSTRUCOES-MESHY.md`).

| Arquivo | Triângulos | KiB | Uso no teste |
|---|---:|---:|---|
| `igreja.glb` | 552 | 13 | margem de cima, à esquerda |
| `casario.glb` | 512 | 15 | margem de cima (2 cópias) |
| `ponte-mauricio.glb` | 888 | 20 | atravessa o rio |
| `barco.glb` | 184 | 7 | no rio |
| `marco-zero.glb` | 296 | 9 | praça de calçada portuguesa |
| `galo.glb` | 1.864 | 37 | ao lado da praça |
| `coqueiro.glb` | 712 | 17 | 6 cópias |
| `arvore-tropical.glb` | 760 | 14 | 2 cópias |
| `poste.glb` | 968 | 20 | 3 cópias |
| `banco.glb` | 284 | 9 | 2 cópias |
| `vaso.glb` | 1.904 | 36 | 3 cópias |

## Personagens dos peões (Meshy)

Cada jogador tem o personagem do seu retrato (ordem de `img/avatars/`): 1 folião, 2 foliã, 3 empresário, 4 gamer, 5 cozinheira, 6 executivo, 7 estudante, 8 construtor. Arquivo em `tokens/personagens/<nome>.glb`, ligado em `PERSONAGENS_PRONTOS` (`js/tabuleiro3d.js`); quem ainda não tem arquivo usa o folião. Cada personagem só é baixado quando um jogador com ele entra na partida. A base do peão continua na cor do jogador.

Receita (a mesma da cozinheira, prompt em `studio/personagens/cozinheira.txt`): text-to-3D prévia com remesh de 6.000 triângulos e `origin_at: bottom`; pintura com `texture_prompt` das cores do retrato, 2k; depois `center --pivot below`, `resize 1024`, `jpeg 86`, `prune`, `weld`, e as texturas de metal/aspereza e normal retiradas (metal ≈ 0 e aspereza quase constante; peão pequeno não mostra o relevo). Cerca de 30 créditos por personagem.

| Personagem | Estado |
|---|---|
| cozinheira | pronto (v0.9.10) |
| foliã, empresário, gamer, executivo, estudante, construtor | prontos (v0.9.11; 180 créditos, gerados juntos) |
| folião | usa `tokens/foliao.glb` |
