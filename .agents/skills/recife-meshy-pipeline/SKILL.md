---
name: recife-meshy-pipeline
description: "Preparação, geração autorizada, otimização e validação de GLB no Meshy ou DCC."
---
# recife-meshy-pipeline

Responsabilidade: GPT (arte), Claude/Codex (integração).
Antes de agir, leia studio/STUDIO.md e respeite CLAUDE.md.

## Procedimento
Confirme acesso e créditos antes de iniciar tarefa paga; nunca grave chaves. Use referência isolada; mantenha frente +Z, origem central no piso, texturas embutidas 512/1024; para perfil Premium Desktop, 2048 nas peças principais quando justificado (studio/DESKTOP-FIRST.md) e sem Draco conforme loader atual. Inspecione com gltf-transform inspect e validate; verifique bounds, triângulos, normais, materiais e UVs. Registre ID da tarefa, créditos e tamanho em models/LEIA-ME.md. Sem acesso, entregue prompt e marque GLB pendente; não simule conclusão.

## Entrega
GLB validado ou prompt com pendência explícita; ficha técnica e registro.
Use studio/CHECKLIST.md e indique quais verificações foram efetivamente executadas.

## Referências técnicas externas (revisão fixada)
- [threejs-gltf-loading](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/web-engines/threejs-gltf-loading/SKILL.md)

## Exportação procedural — correção obrigatória do PR #38
Para modelos originais com cores de vértice provenientes de uma paleta sRGB, converter RGB para linear exatamente uma vez antes de escrever COLOR_0 (preferir float32; alpha permanece linear). Não converter texturas basecolor incorporadas: glTF/Three.js já tratam o espaço de cor da textura. Não reconverter modelos Meshy ou DCC sem determinar o espaço de cor original. Todo primitive deve referenciar material PBR explícito e nomeado; para superfícies sólidas foscas, baseColorFactor branco, metallicFactor 0 e roughnessFactor 0.78. Sem material, o default glTF é metálico. Materiais com mapas devem ter fatores explícitos coerentes e passar por teste de iluminação. Conferir normais unitárias, orientação de faces, índices e triângulos degenerados; reabrir GLB, validar com ferramenta oficial e testar no GLTFLoader r187. A correção legada acertarPredioV2 pula material com nome/mapa; nunca aplicar conversão dupla. Candidatos permanecem em modo experimental até aceite artístico.
