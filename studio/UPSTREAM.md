# Referências e instalação — awesome-gamedev-agent-skills

Origem: https://github.com/gamedev-skills/awesome-gamedev-agent-skills
Revisão consultada: 38c4a0267b7fc7e454a53186992ba30d209f04ac. Licença declarada pelo projeto: Apache-2.0. Este studio contém instruções próprias e links, não uma cópia integral do catálogo externo. As referências foram selecionadas para a tecnologia atual (three.js r187).

- [create-game-assets](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/disciplines/create-game-assets/SKILL.md)
- [game-ui-ux](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/disciplines/game-ui-ux/SKILL.md)
- [game-feel](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/disciplines/game-feel/SKILL.md)
- [camera-systems](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/disciplines/camera-systems/SKILL.md)
- [performance-optimization](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/disciplines/performance-optimization/SKILL.md)
- [shader-programming](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/disciplines/shader-programming/SKILL.md)
- [audio-design](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/disciplines/audio-design/SKILL.md)
- [game-ai](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/disciplines/game-ai/SKILL.md)
- [card-game](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/genres/card-game/SKILL.md)
- [game-docs](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/workflows/game-docs/SKILL.md)
- [threejs-scene-setup](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/web-engines/threejs-scene-setup/SKILL.md)
- [threejs-gltf-loading](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/web-engines/threejs-gltf-loading/SKILL.md)
- [threejs-materials-lighting](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/skills/web-engines/threejs-materials-lighting/SKILL.md)

## Instalação opcional em ambiente de desenvolvimento
O agente deve revisar o instalador, permissões e versão antes de executar; a instalação abaixo busca a versão disponível naquele momento, não garante o SHA acima. Para reprodução exata, obter o checkout do SHA citado e revisar/copiar as pastas selecionadas, incluindo scripts/assets necessários. Não execute durante simples leitura de uma skill. Não foi executado por este PR.

Node.js 22.20+ segundo a documentação consultada:
```bash
npx skills add gamedev-skills/awesome-gamedev-agent-skills --list
npx skills add gamedev-skills/awesome-gamedev-agent-skills --skill create-game-assets --skill game-ui-ux --skill threejs-scene-setup --skill threejs-materials-lighting --skill threejs-gltf-loading --skill game-feel --skill camera-systems --skill performance-optimization --skill shader-programming --skill audio-design --skill game-ai --skill card-game --skill game-docs
```
Escolher Codex e/ou Claude no instalador. Revisar as alterações antes de commit; evitar sobrescrever skills locais. O router externo pode ser instalado se desejado; o roteamento local neste studio já funciona por consulta das instruções.
Documentação: https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/38c4a0267b7fc7e454a53186992ba30d209f04ac/docs/INSTALLATION.md
