# V4 — materiais 3D acetinados (etapa 03)
Proposta executável para Claude, sem editar JS ativo nesta branch. Base conferida: f4ade36aac6ae1bf4a441b24f826457fc93ab7c9.
## Aplicação
1. Em branch de integração, revisar studio/materiais-v4/materiais-v4.json.
2. Rodar python studio/materiais-v4/aplicar.py (dry run); somente após revisão, acrescentar --apply. O script aborta se qualquer trecho divergir.
3. Testar ?materiaisv4 no perfil Premium desktop; sem parâmetro, aparência anterior. Em celular ou outro perfil, não altera materiais. Não muda geometrias, posições, regras, faces ou rotação dos dados.
4. Testar isoladamente com textura original e depois com a textura acetinada do lote 02. Não aplicar duas dessaturações. A luz altera também a aparência dos modelos; não alterar cor dos jogadores ou texto das casas sem comparar.
5. O parâmetro de materiais tem precedência sobre a seleção de luz quente/atual do modo mapapremium; não modifica toneMapping/câmera. Comparar com tom=nenhum inicialmente.
6. Validar 1280x720, Full HD, QHD, 2/4/6/8 jogadores, dados 1–6, trilhas, seleção, fallback, sombras e FPS real. Verificar versões 2D/3D e mobile sem flag. Coordenar cache com PR #50.
## Metas
Moldura nogueira escura, friso bronze metalness .25 roughness .75, base peão roughness .78 clearcoat .08, dado roughness .8 clearcoat .05, luz hemisférica 1.25 e direcional 1.65. Sem geometria nova, sem draw calls extras previstos; medir. Modelos GLB importados não são modificados por este patch. Imagens do lote 02 não incluídas neste PR.
## Estado
15 substituições únicas verificadas contra o arquivo original via conector. Não executado no navegador, não aplicado ao JS ativo, nem validado por Node/Khronos. PR de handoff, não publicação.
