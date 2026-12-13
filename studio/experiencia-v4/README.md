# Premium V4 — etapa 04–09: experiência visual e navegação
Base: PR #50 (branch premium-v4-css-01). PR empilhado; integrar #50 antes.
- CSS real em estilo.css: gestão de imóveis, ficha, compra, negociação, cartas, histórico, lobby, classificação, efeitos discretos.
- Preserva os handlers, DOM e estados existentes. Não inventa recursos ou valores imobiliários.
- Adaptador de menu separado em studio/experiencia-v4/menu-v4.js. Não é carregado pelo jogo nesta entrega. Claude pode copiar para js/menu-v4.js, incluir após interface.js e testar ?menuv4. Os controles originais continuam os mesmos nós do DOM. Sem flag, nenhuma mudança.
- Menu inicial aprovado é a referência. Adaptador organiza opções, mas não inclui nova lógica de telas, autenticação ou economia.
- Validar convites ?sala=..., retorno da sala, partidas salvas, seleção por teclado, som e locutor, configurações de teste, modos 2D e 3D, todos os controles e 2/4/6/8 jogadores. Testar 1280x720, 1080p, QHD, 4K, mobile. Conferir conflito com CSS provisório e reavaliar largura das janelas para não cobrir casa ativa.
- Cache permanece 0.9.18 na branch empilhada; coordenar bump final com Claude.
- Texturas binárias do lote 02 e proposta de materiais #51 precisam de integração separada. Não afirmar que o V4 foi publicado ou validado.

> **Atualização (v0.9.23):** o menu V4 em telas não foi aprovado. O adaptador (`menu-v4.js`) foi removido do jogo e desta pasta. O CSS desta etapa (gestão, ficha, negociação, lobby, vitória) continua valendo.
