# Modelos 3D (Meshy AI)

Os modelos ficam em pastas por tipo. Cada arquivo que existir substitui a peça provisória feita em código; o que faltar continua provisório (lista em `MODELOS`, no topo de `js/tabuleiro3d.js`).

| Pasta | Conteúdo |
|---|---|
| `tokens/` | Mascote dos peões |
| `buildings/` | Construções por nível: `casa.glb` (1), `sobrado.glb` (2), `edificio.glb` (3), `complexo.glb` (4) |
| `landmarks/`, `vegetation/`, `transport/`, `props/`, `characters/` | Próximos lotes |

## Registro dos modelos

| Arquivo | Origem | Triângulos | Textura | Tamanho | Créditos | Tarefa Meshy |
|---|---|---|---|---|---|---|
| `tokens/foliao.glb` | Meshy text-to-3D (`latest`, remesh 6.000 triângulos) | 6.000 | 1024×1024 JPEG (cor base) | 406 KB | 30 | `01a258b1-411f-734d-8615-5fe52bbbdbac` |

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

## Casario do Recife Antigo · candidato Meshy (v1, não aprovado)

Gerado em 12/12/2026 (Meshy text-to-3D, prévia + pintura PBR 2k), a partir do prompt do `studio/DESKTOP-FIRST.md` encurtado para 600 caracteres (`studio/casario-meshy/prompt.txt`). Texturas convertidas para WebP (10,3 MB → 2,3 MB). Só aparece com `?mapapremium&candidatos`; `glb_status` continua `pendente`. Projeto pausado a pedido do dono (Meshy passa a ser usado nos personagens).

| Arquivo | Origem | Triângulos | Texturas | Tamanho | Créditos | Tarefas Meshy |
|---|---|---:|---|---:|---:|---|
| `cenario/candidatos/casario-meshy-v1.glb` | text-to-3D, remesh triângulos | 12.000 | 2048 WebP (cor, normal, aspereza) | 2,2 MB | 30 (20 + 10) | prévia `01a26ca8-8690-70bd-a857-497b3d40939e`, pintura `01a26ca9-bbc3-706e-983d-0c097858f30f` |

Observações: frente em +Z, origem no piso, metal ≈ 0. Pela altura (1 casa) fica com 1,34 de largura no envelope de 2,2. Saiu sem o turquesa pedido (3 fachadas ocre e 1 coral). Validador: 0 erros, 1 aviso (tangentes geradas pelo three.js). Capturas em `studio/casario-meshy/`.
