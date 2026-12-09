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
| `terreno.glb` | Terreno com piquetes | Variante para futura integração | 340 | 26 |
| `casa.glb` | Casa popular com telhado de duas águas | Nível 1 · Casa | 412 | 36 |
| `casa-colonial.glb` | Casa colonial com molduras claras | Variante para futura integração | 500 | 36 |
| `sobrado.glb` | Sobrado com sacadas | Nível 2 · Sobrado | 716 | 55 |
| `edificio.glb` | Edifício residencial com varandas | Nível 3 · Edifício | 812 | 60 |
| `centro-comercial.glb` | Centro comercial com vitrines | Variante para futura integração | 564 | 41 |
| `hotel.glb` | Hotel com marquise | Variante para futura integração | 808 | 61 |
| `complexo.glb` | Complexo empresarial com duas torres | Nível 4 · Complexo | 1.576 | 95 |

Os quatro arquivos ativos substituem as construções provisórias pelo carregador existente. As quatro variantes podem ser integradas como opções visuais sem criar novos estágios de construção. As cores do proprietário continuam visíveis no contorno da casa do tabuleiro. Origem dos arquivos deste lote: Blender, materiais embutidos, sem consumo de créditos do Meshy.
