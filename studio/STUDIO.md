# Recife Milionário Premium Game Studio

Fonte de trabalho comum para GPT, Codex e Claude. Responda em português do Brasil. Leia primeiro CLAUDE.md, este guia, GAMEPLAY_V2.md e, quando disponível no main, MAP_EXPERIENCE.md. A proposta original está no PR #18. Confira o main e os PRs antes de trabalhar.

## Prioridade de plataforma (12/12/2026)
- **Desktop First**: o lançamento inicial prioriza computador e qualidade visual Premium. Leia [DESKTOP-FIRST.md](DESKTOP-FIRST.md). Mobile é perfil secundário; manter regressão e fallback, sem limitar a arte PC. Metas e orçamentos anteriores abaixo são baseline de compatibilidade; o documento Desktop First define os experimentos premium, sujeitos a teste e aprovação.

## Contrato
- GPT: toda direção artística, CSS, imagens, ícones, especificações e criação de modelos. Claude: JS, HTML estrutural, regras, integração, testes. Codex pode executar o papel explicitamente atribuído; não misture funções no mesmo PR sem aprovação.
- Arte: cartoon 3D premium, Recife e Olinda, paleta #08243D, #17608A, #D4A43E, #FFE18A, #FFF3DB, materiais refinados, sem emojis como arte final. A imagem oficial aprovada é referência principal; se indisponível, registre. Business Tour é inspiração de ritmo e organização, não fonte de assets.
- Estado: 40 casas, 2–8 jogadores, 2D/3D, PeerJS com autoridade do anfitrião; preserve modos tradicionais. Three.js local 0.187 (r187), import de js/vendor/three-0.187-r2.min.js; não trocar versão nem loader por padrão.
- Não alterar nomes de IDs/classes sem acordo; nenhuma imagem Base64 nova. Integração atualiza ?v= de todos os recursos, pelo agente de programação.
- Modelos em models/<tipo>/; para cenário M5, models/cenario/ conforme PR #18. GLB com frente +Z, piso na origem, sem Draco, texturas embutidas 512/1024. Peões 500–8000 tris, construções 2000–6000, monumentos 4000–12000, decoração 300–2000 (metas, não mínimos obrigatórios); cenário até 15000 por modelo e 150000 total. Fallback quando ausente. Não usar chaves no Git.
- Não declarar modelo, arte ou teste concluído quando apenas houve conceito, prompt ou especificação. Registre resultados observados, riscos e limitações.

## Seleção de skills próprias
Leia somente 1–3 relevantes por tarefa. Canonical: .agents/skills/<nome>/SKILL.md. Claude tem wrappers .claude/skills/<nome>/SKILL.md apontando para o mesmo texto. ChatGPT conversacional deve consultar os arquivos no GitHub quando tiver acesso; não há instalação automática de skills nesse chat.
- **recife-art-director** — Direção artística premium, paleta, referências, coerência entre famílias e aprovação visual.
- **recife-asset-factory** — Produção, individualização, normalização e registro de imagens, ícones e texturas.
- **recife-meshy-pipeline** — Preparação, geração autorizada, otimização e validação de GLB no Meshy ou DCC.
- **recife-premium-ui** — HUD, barra de ações, gavetas, ficha imobiliária, menu, lobby e CSS responsivo.
- **recife-board-designer** — Design do tabuleiro 3D, composição, monumentos, Rio Capibaribe, materiais e câmera.
- **recife-character-designer** — Peões, mascote, oito avatares, personagens e skins cosméticas.
- **recife-visual-effects** — Feedback de dados, moedas, compra, construção, eventos, vitória e acessibilidade.
- **recife-visual-qa** — Auditoria visual e técnica, capturas, legibilidade, proveniência e aprovação.
- **recife-mobile-optimization** — Orçamento de GPU, memória, carregamento e desempenho no navegador móvel.
- **recife-business-tour-experience** — Ritmo de turnos, mapa protagonista, decisões rápidas e evolução do Turbo Recife.

## Processo de entrega
1. Inventário: conferir main, PRs, arte oficial, IDs, modelos e manifesto.
2. Escolher família e alvo visual; registrar decisão. Preferir asset individual e reutilização.
3. Produzir em branch própria; aplicar só mudanças do papel atribuído.
4. Validar dimensões/alpha/GLB, provenance/licença, escala e legibilidade.
5. Integrar em PR separado quando necessário; executar testes relevantes; medir FPS e capturar telas 2D/3D.
6. Atualizar manifesto e abrir PR com resumo, arquivos, comandos executados, resultado, riscos e pendências. Sem merge automático.
   
## Skills externas
Consulte [UPSTREAM.md](UPSTREAM.md). O repositório externo não substitui as regras locais. Não execute scripts de terceiros sem revisão. Não instalar as 79 skills indiscriminadamente.
