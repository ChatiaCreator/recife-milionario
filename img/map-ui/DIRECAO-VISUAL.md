# Direção artística — MAP EXPERIENCE premium
Referência principal: imagem oficial aprovada pelo proprietário. Business Tour apenas como referência de interação. Paleta #08243D, #17608A, #D4A43E, #FFE18A, #FFF3DB. Cartões e botões com relevo discreto, contraste e texto legível; sem emojis como arte definitiva.
## M4 — câmera e composição
Visão geral ortogonal inclinada em retrato; enquadramento por margens reais do HUD, barra, jogadores e janelas. A casa ativa e peão devem ficar livres. Não alterar regras. Testar 360/390/430 px, paisagem e PC. A meta de área ocupada deve distinguir área do canvas e área efetiva do tabuleiro; não sacrificar legibilidade.
## M5 — cenário GLB
Pista de 40 casas livre. Miolo 9x9 e borda externa. Altura máxima 1,2 casa na fileira interna; preservar faixa dos prédios e nomes. Modelos separados em models/cenario/, origem no piso, materiais/texturas incorporados, até 15 mil triângulos por modelo, 150 mil total. Água, ruas, calçadas e iluminação preferencialmente procedurais. Sem modelos, manter fallback.
| Modelo | Prompt Meshy (original) | Meta tris |
|---|---|---:|
| ponte-mauricio.glb | Premium stylized miniature Recife historic masonry bridge, pale stone arches, ornamental railings, low profile, warm ivory and gold accents, tropical board game diorama, isolated, no water or surroundings, GLB | 5000 |
| marco-zero.glb | Original premium stylized miniature Recife Marco Zero plaza, circular radial stone pavement, low coastal historic facades, colorful pastel architecture, isolated modular diorama, no text, no people | 9000 |
| casario.glb | Three modular colorful Recife Antigo colonial facades, pastel ochre teal coral, white trim, terracotta roofs, premium rounded cartoon miniature, no street, no text | 8000 |
| galo.glb | Original stylized colorful giant carnival rooster sculpture inspired by Recife festivities, low compact pedestal, vibrant feathers, collectible premium miniature, isolated | 7000 |
| coqueiro.glb | Low-poly premium tropical coconut palm, lush stylized rounded fronds, clean silhouette, single tree, no terrain | 1500 |
| barco.glb | Small colorful traditional Brazilian river boat, rounded wooden hull, blue white red trim, premium cartoon miniature, isolated no water | 2500 |
| igreja.glb | Stylized historic Pernambuco baroque church, cream facade, restrained gold ornaments, terracotta roof, compact low-profile miniature, isolated | 9000 |
Reuse geometry and materials for vegetation and buildings. Confirm scale and legibility before integrating. These are specifications, not generated GLBs.
## M6/M7 — effects and polish
Original separate SVG icons in img/map-ui. Coin overlay preserves JS transform. Reduced motion remains supported. No new Base64. Final QA on physical devices, 2D/3D, 2–8 players, multiplayer, camera occlusion, contrast, performance and cache version. Existing avatar and property artwork must be verified and integrated separately; no claim of final art until screenshots and tests pass.
