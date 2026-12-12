# Desktop First — direção artística premium
Decisão do proprietário, 12/12/2026: primeiro lançar para computador. O mobile permanece compatível quando viável, mas não limita a arte do perfil Premium. Esta política substitui metas visuais anteriores que usavam o celular como referência principal. Não altera regras, multiplayer, compatibilidade 2D ou divisão de responsabilidades.
## Alvo
- PC 1920×1080 e 2560×1440 como alvos de apresentação; 1280×720 como mínimo de validação de layout, não de hardware. Browser desktop, mouse/teclado, fullscreen opcional se implementado.
- Business Tour como referência de experiência; imagem oficial Recife Milionário como referência de arte. Não copiar conteúdo de terceiros.
- Tabuleiro tridimensional com volume real, casas legíveis, diorama urbano coerente, pista e dados livres; água, pontes e arquitetura modeladas, materiais PBR e luz quente com sombras de contato. Eliminar aparência de maquete geométrica genérica. Sem confundir mais polígonos com qualidade.
- Perfis existentes: Premium PC, Equilibrado e Econômico como alternativas. Não degradar o perfil Premium para atingir metas mobile. Não ligar experimental ?mapapremium por padrão antes de aprovação.
## Orçamento inicial experimental (não requisitos mínimos)
| Família | Meta desktop |
|---|---|
| Monumentos principais | 8–20 mil tris por modelo, só após teste comparativo |
| Casario modular | 6–12 mil tris por conjunto |
| Personagens | 8–18 mil tris por personagem |
| Decoração | 500–3 mil tris; instâncias |
| Cenário completo | começar até 150 mil tris visíveis; experimentar até 250 mil somente com perfil Premium e medição |
| Texturas | atlas 1024–2048; 2048 para peças principais quando detalhe visível; 512–1024 para decoração |
| Render | 60 FPS como meta em PC intermediário a 1080p; medir GPU, frame time e mínimos, sem garantir resultado |
Manter GLB com texturas incorporadas, sem Draco enquanto loader não suportar, origem no piso, frente +Z. Esses limites são proposta de teste, não autorização para substituir orçamento publicado automaticamente; preservar fallback e composição. Manter material compartilhado e medir draw calls. Não exigir aumento de triângulos para cumprir meta.
## Primeiro modelo âncora — casario
Usar referência original studio/entrega-visual/referencias-meshy/03-casario.png após verificar que só contém fachadas. Se houver elementos extras, recortar/refazer antes de modelar. Claude dispõe de fluxo Meshy utilizado no folião; confirmar acesso e créditos antes de gerar. Um conjunto compacto de 3 ou 4 sobrados, fachada +Z, proporções adaptadas aos envelopes atuais 2,2 × 1,25 × 1 casa. Não incluir árvores, água, praça, texto ou pedestal.
Prompt Meshy: Original premium stylized 3D collectible diorama of a row of four historic Recife Antigo colonial townhouses, compact contiguous facades, warm coral, turquoise, ochre and ivory plaster, ornate white pilasters and cornices, arched tall windows with deep blue glass, delicate dark wrought iron balconies, terracotta barrel tile roofs with distinct ridges, shallow doorway recesses, hand-painted PBR textures and crisp bevels, coherent miniature scale, front facing +Z, isolated architecture only, flat base at ground level, no streets, no plants, no people, no letters. Game-ready mesh, clean UVs, few materials, embedded textures, readable silhouette from elevated camera, not photorealistic.
Primeiro integrar em modo experimental separado ou manter flag ?mapapremium. Validar GLB oficial, tamanho, materiais, tris, escala, oclusão; capturar antes/depois em 1080p com câmera 35° e 42°, luz quente e tom nenhum. Aprovação artística pelo GPT/dono antes de replicar qualidade nos demais monumentos. Não marcar glb_status como pronto sem validação e aprovação.
## Ordem das entregas
1. Casario âncora e calibração de câmera e luz no PC.
2. Marco Zero, igreja, ponte, galo; vegetação e decoração em seguida.
3. Pista e construções com volumes refinados, preços e nomes legíveis.
4. HUD, menu, lobby, fichas, personagens, feedback e áudio.
5. Testes reais com 2/4/6/8 jogadores; 1080p e 1440p; medir FPS por perfil com ?fps; testar reconexão e 2D. Mobile: regressão básica sem bloquear direção artística PC.
## Aceite
Comparar captura real com referência oficial, não com prancha promocional. Sem oclusão da casa ativa, pista completa, sem corte de nomes e valores, sem queda de FPS não investigada. Registrar GPU, navegador, resolução, qualidade, médias e mínimos; SwiftShader é teste funcional, não evidência de GPU real. Preservar acessibilidade e movimento reduzido. Não publicar cenário provisório como final.
