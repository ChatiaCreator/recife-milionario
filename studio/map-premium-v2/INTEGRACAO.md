# MAP PREMIUM V2 — reconstrução artística (GPT)
## Decisão
Captura real mobile V0.9.1 reprovada artisticamente. Referência oficial 4 painéis aprovada pelo usuário: cenário tropical urbano envolvendo água, casas e peões com profundidade, logo reconhecível; não copiar Business Tour. O miolo antigo era grama integral + rio reto + modelos provisórios. V2 troca a composição, não as regras.

## Entrega deste PR
- img/map-premium-v2/miolo.svg: textura única de piso, 1024×1024, sem texto, sem construções baked; cais sinuoso, ruas, praças, jardins controlados, placa vazia do logo e espaço de dados. Não é textura repetível nem render final.
- studio/map-premium-v2/composicao.json: limites, posições e escalas de referência; validar colisões/oclusão.
- studio/map-premium-v2/planta.svg: planta técnica dos objetos, NÃO carregar como textura.
- Sem alteração de JS/HTML, sem GLBs definitivos novos. Não apresentar esta planta como screenshot.

## Integração (Claude)
Criar modo opt-in separado ?mapapremium (preservar ?prototipos e padrão) ou combinar outro nome com GPT. Substituir grama integral e faixas retas por um único plano de 8.96×8.96 com a textura SVG rasterizada a 1024 se necessário. Material basecolor sRGB; clamp-to-edge, não RepeatWrapping, UV sem repetição. Conferir orientação: topo da arte = z negativo. Usar plano separado de logo em (-0.25,1.4), elevá-lo discretamente acima do piso sem cobrir água ou dados; preservar proporção real. Água começa como cor ilustrada no piso; para versão 3D adicionar geometria curva seguindo o path water e normal animada suave; sem reflexão planar no mobile. Não somar a malha reta anterior. Não incorporar prédios/peões na textura. Coordenadas são propostas e precisam ser verificadas com bounds dos GLBs, pista, área de construção e trajetória dos dados. Dados mantêm repouso original e trajetória funcional. Manter fallback 2D/3D. Se GLB definitivo ausente, não divulgar cenário como arte final. Aplique a mesma convenção nos modelos premium em models/cenario/; os atuais protótipos continuam em subpasta.
## Iluminação e materiais (proposta A/B, não alteração aplicada)
Atual: hemisphere 1.6 e directional 2.2, sem sombras no mobile. Testar luz principal quente #fff1dc intensidade 2.2–2.6, fill #d9efff com chão #526775 intensidade 0.9–1.3, ACESFilmicToneMapping ou NeutralToneMapping A/B com exposure inicial 1.0; manter r187, sRGB e textura de nomes em material unlit se necessário. Não trocar renderer às cegas. Sombra de contato baked/procedural simples em mobile e sombra direcional no PC. Casario com fachadas coloridas saturadas, telhas, sacadas e janelas; PBR com roughness 0.55–0.8; água roughness 0.25–0.4, normalScale 0.15–0.3. Madeira acetinada, pedra marfim e calçadas com relevo discreto. Azulejo/tijolo apenas detalhes localizados em fachadas, não todo o piso. Não aumentar brilho até lavar os tons.
## Câmera
A captura mostra pouco volume. Testar presets a 25°, 35° e 42° da vertical, sem giro obrigatório no celular; manter todos os nomes e peões dentro da área útil, sem cortar pista. A/B por captura real e pelo teste camera-3d; não fixar zoom que prejudique leitura. No toque de propriedade, aproximação contextual com retorno ao geral, nomes e preços legíveis.
## Metas
Reduzir draw calls com instâncias e materiais compartilhados; medir sem cenário/com cenário no mesmo aparelho. Meta inicial incremental: cenário <= 35 chamadas de desenho extras em mobile (não resultado medido), 30 FPS em aparelho intermediário; 60 FPS desktop como meta. Priorizar legibilidade. 15 mil tris por modelo, até 150 mil no cenário; decoração 300–2000. Validar com gltf-transform validate, registrar malhas, materiais e texturas. Não prometer FPS antes de medir.
## Aceite
Comparar capturas com imagem oficial e captura V0.9.1 em 360/390/430, desktop 1280/1920, 2/4/6/8 jogadores e 2D. Verificar logo, carta, dados, casa ativa e pista; sem oclusão ou regressão. Testes do estúdio e mapa-experiencia/camera-3d/construcoes-3d/fluxo-jogada/etapa3-turbo. Manter M2 em PR independente. Atualizar ?v= quando integrar. A aprovação artística exige novos GLBs e validação em jogo real.

## Verificação estática executada pelo GPT
15 volumes retangulares propostos: 0 interseções entre volumes, 0 fora do miolo, 0 na reserva retangular dos dados. Dois coqueiros foram reposicionados após a primeira verificação. Isto não valida geometria real, projeção da câmera, trajetória completa ou renderização do SVG.
