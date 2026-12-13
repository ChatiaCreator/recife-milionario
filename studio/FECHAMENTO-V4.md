# Fechamento visual — decisão do diretor
- Menu atual (estrutura original e fundo menu-por-do-sol.webp).
- Fundo do tabuleiro acetinado, padrão em 2D e 3D.
- Materiais 3D acetinados V4 por padrão, respeitando a restrição existente ao perfil Premium desktop; perfis leves continuam com materiais anteriores.
- Removido carregamento do adaptador de menu V4. PR #59 não é necessário para o menu escolhido. Arquivos experimentais mantidos temporariamente para rollback, não excluídos antes de teste.
- Textura suave não selecionável pelo novo código; originais disponíveis para fallback. Diagnóstico: ?texturav4=original&materiaisv4=0. Convites e regras preservados.
- Cache proposto 0.9.23, alinhar com Claude antes de merge. Base 2ea59a7216c78ddd00af7ba370c85a4978996e45.
- Verificar sem parâmetros: menu e lobby, partidas 2D/3D, perfil Premium, equilibrado/econômico/mobile, convite e reconexão. Comparar com diagnóstico, simular textura ausente, medir FPS. Conferir que URLs antigas ?menuv4 e ?texturav4=suave não ativam variantes rejeitadas.
- Marco Zero e ícones: incorporar separadamente o ZIP de fechamento entregue pelo GPT. Não estão neste PR. PRs #57/#58 fora do escopo desta decisão.
- Não publicar antes de testes. Não foram executados testes de navegador neste PR.
