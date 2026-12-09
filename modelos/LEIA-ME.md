# Modelos 3D (Meshy)

Coloque aqui os arquivos `.glb` exportados do Meshy, com **exatamente** estes nomes.
Cada arquivo que existir substitui a peça provisória. O que faltar continua provisório.

| Arquivo | O que é | Quando aparece |
|---|---|---|
| `peao.glb` | Peão do jogador | Caminho legado. O [mascote](../models/tokens/README.md) tem prioridade. A cor do assento aparece só na base. |
| `casa.glb` | Uma casinha | Imóvel no nível 1 (Casa) |
| `sobrado.glb` | Sobrado de 2 andares | Nível 2 (Sobrado) |
| `edificio.glb` | Prédio de apartamentos | Nível 3 (Edifício) |
| `complexo.glb` | Torre grande ou conjunto de prédios | Nível 4 (Complexo) |

Dicas para o Meshy:
- Formato **GLB**, **sem** compressão Draco.
- Até **2 MB por arquivo** (menos é melhor no celular). Use "low poly" e textura de 1024 px.
- O tamanho não importa: o jogo ajusta a altura sozinho. A **frente** da peça deve olhar para o eixo +Z.
- O modelo deve estar "em pé" (base embaixo, topo para cima).
