# Recife Milionário

- Responda em português do Brasil e explique o resultado para quem joga e mantém o projeto.
- Trabalhe sobre a versão mais recente de `main`, em branches curtas. Confira os PRs abertos antes de começar e mantenha a divisão de trabalho descrita em [CLAUDE.md](CLAUDE.md). Preserve as classes e os IDs usados pela interface.
- Preserve o motor de regras, partidas salvas, bots, os três modos, o suporte de 2 a 8 jogadores e a reconexão. O anfitrião valida as ações e sorteia os dados em partidas online. O 3D consome o estado e anima a apresentação.
- Preserve a identidade aprovada. Use a referência oficial quando disponível, com cartoon 3D, azul-marinho e dourado, arquitetura tropical brasileira e elementos reconhecíveis de Recife e Olinda.
- Use Three.js para a cena, código procedural para formas simples e GLB externo para modelos complexos. Preserve os materiais do mascote e identifique os jogadores pela cor das bases.
- Use `models/tokens/`, `models/characters/`, `models/buildings/`, `models/landmarks/`, `models/vegetation/`, `models/transport/` e `models/props/` conforme adicionar arquivos. Preserve os caminhos legados durante a migração. Mantenha imagens em arquivos individuais nas pastas de `img/` e evite Base64 no CSS.
- Carregue os recursos 3D sob demanda, compartilhe geometrias e materiais, mantenha a alternativa 2D e respeite a preferência por movimento reduzido. Almeje 60 FPS em desktop e pelo menos 30 FPS em celulares compatíveis. Valide com oito jogadores.
- Rode `node testes/lote01.mjs` após alterar os dados ou a movimentação e `node testes/simular.js 200 4` após alterar regras ou bots. Registre o resultado no PR.
- Siga o [planejamento por lotes](PLANEJAMENTO.md). Deixe minigames para uma etapa posterior.
