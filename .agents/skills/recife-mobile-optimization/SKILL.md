---
name: recife-mobile-optimization
description: "Orçamento de GPU, memória, carregamento e desempenho no navegador móvel."
---
# recife-mobile-optimization

Responsabilidade: Claude/Codex (implementação), GPT (limites visuais).
Antes de agir, leia studio/STUDIO.md e respeite CLAUDE.md.

## Procedimento
Meça antes de otimizar: frame time, draw calls, triângulos, memória/texturas e rede. Preserve loader local r187 e fallback 2D. Use instâncias para decoração repetida, materiais compartilhados, texturas limitadas e sombras reduzidas. Desktop First: preserve qualidade Premium no PC, meta 60 FPS desktop e 30 FPS móvel no perfil reduzido como meta secundária. Leia studio/DESKTOP-FIRST.md; não trate emulação como prova física. Compare cenas com 8 jogadores e todas as construções. Não degrade leitura da pista.

## Entrega
Baseline, comparação, gargalo, ação, números medidos e aparelho/perfil usado.
Use studio/CHECKLIST.md e indique quais verificações foram efetivamente executadas.

## Referências técnicas externas (revisão fixada)
- [performance-optimization](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/disciplines/performance-optimization/SKILL.md)
- [threejs-gltf-loading](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/web-engines/threejs-gltf-loading/SKILL.md)
- [threejs-materials-lighting](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/web-engines/threejs-materials-lighting/SKILL.md)
