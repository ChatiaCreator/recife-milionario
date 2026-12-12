---
name: recife-board-designer
description: "Design do tabuleiro 3D, composição, monumentos, Rio Capibaribe, materiais e câmera."
---
# recife-board-designer

Responsabilidade: GPT (direção), Claude/Codex (Three.js).
Antes de agir, leia studio/STUDIO.md e respeite CLAUDE.md.

## Procedimento
Preserve as 40 casas, faixa de nomes, preços, donos e níveis. Cenário só no miolo 9×9 e fora da pista, altura interna até 1,2 casa. Planeje água, pontes e monumentos sem oclusão; luz direcional e preenchimento, sombras econômicas, PBR quando útil. Reutilize geometrias, não importe uma cidade monolítica. Desktop First: compare câmera 35° e 42° em 1080p, com margens dinâmicas de HUD e pista legível; mantenha enquadramento frontal mobile como fallback. Leia studio/DESKTOP-FIRST.md para metas experimentais de geometria e materiais.

## Entrega
Mapa de composição, medidas, lista de GLBs e critérios para integração; sem alteração de regras.
Use studio/CHECKLIST.md e indique quais verificações foram efetivamente executadas.

## Referências técnicas externas (revisão fixada)
- [threejs-materials-lighting](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/web-engines/threejs-materials-lighting/SKILL.md)
- [threejs-scene-setup](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/web-engines/threejs-scene-setup/SKILL.md)
- [camera-systems](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/disciplines/camera-systems/SKILL.md)
