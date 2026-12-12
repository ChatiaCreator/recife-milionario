# Recife Milionário — Lote M5 | pacote para modelagem

Este pacote contém referências, não GLBs. Use referencia-oficial.jpg como alvo artístico. As seis peças isoladas são candidatas à modelagem; os quatro monumentos compostos precisam de limpeza/individualização; a igreja é recorte provisório e deve ser refeita em imagem própria. Não enviar a prancha inteira ao Meshy.

## Configuração comum
GLB com texturas 512/1024 incorporadas, frente +Z, pivô central no piso, sem Draco no loader atual. Triângulos abaixo são metas; não aprovar pela aparência isolada. Conferir gltf-transform inspect/validate e escala no jogo. Registrar créditos e IDs de tarefa em models/LEIA-ME.md. Nunca incluir chave API.

## Prompts por arquivo

### marco-zero — 9000 tris
Referência: referencias/01-marco-zero.png (conceito composto).
Historic Recife waterfront plaza, circular compass rose pavement and compact colorful colonial facades. Remove water, display base, palms and street furniture; keep only plaza architecture and paving. Premium stylized 3D cartoon miniature, cohesive tropical Brazilian board game style. GLB, embedded textures, front +Z, bottom-centered origin, no text, no external environment.

### ponte-mauricio — 5000 tris
Referência: referencias/02-ponte-mauricio.png (conceito composto).
Historic Recife-inspired three-span low bridge, stone piers, coral railings, restrained gold accents. Bridge only, no water, boats, buildings or vegetation. Premium stylized 3D cartoon miniature, cohesive tropical Brazilian board game style. GLB, embedded textures, front +Z, bottom-centered origin, no text, no external environment.

### casario — 8000 tris
Referência: referencias/03-casario.png (conceito composto).
Compact row of three colorful colonial facades, terracotta roofs, ivory trim. No trees, benches, lamps, pots or sidewalk. Modular architecture only. Premium stylized 3D cartoon miniature, cohesive tropical Brazilian board game style. GLB, embedded textures, front +Z, bottom-centered origin, no text, no external environment.

### galo — 7000 tris
Referência: referencias/04-galo.png (conceito composto).
Colorful stylized carnival rooster sculpture, red crest, vivid multicolored feathers, compact low pedestal. No surrounding plaza, palms, flags, lamps, letters or people. Premium stylized 3D cartoon miniature, cohesive tropical Brazilian board game style. GLB, embedded textures, front +Z, bottom-centered origin, no text, no external environment.

### coqueiro — 1500 tris
Referência: referencias/05-coqueiro.png (isolado).
Single coconut palm, curved segmented trunk, broad green fronds, three coconuts, simplified silhouette, no ground. Premium stylized 3D cartoon miniature, cohesive tropical Brazilian board game style. GLB, embedded textures, front +Z, bottom-centered origin, no text, no external environment.

### arvore-tropical — 1800 tris
Referência: referencias/06-arvore-tropical.png (isolado).
Single tropical broadleaf tree, rounded canopy, warm brown trunk, simplified clusters, no ground. Premium stylized 3D cartoon miniature, cohesive tropical Brazilian board game style. GLB, embedded textures, front +Z, bottom-centered origin, no text, no external environment.

### banco — 800 tris
Referência: referencias/07-banco.png (isolado).
One park bench, navy curved metal frame, warm wooden seat, colorful back slats, simplify tiny ornaments. Premium stylized 3D cartoon miniature, cohesive tropical Brazilian board game style. GLB, embedded textures, front +Z, bottom-centered origin, no text, no external environment.

### poste — 1000 tris
Referência: referencias/08-poste.png (isolado).
One vintage street lamp with three lanterns, dark navy-green iron, restrained gold accents, amber emissive glass; no actual light sources in model. Premium stylized 3D cartoon miniature, cohesive tropical Brazilian board game style. GLB, embedded textures, front +Z, bottom-centered origin, no text, no external environment.

### vaso — 1500 tris
Referência: referencias/09-vaso.png (isolado).
One glazed ceramic planter, navy ivory and gold decorative pattern, red and yellow hibiscus, broad green leaves; bake patterns into texture. Premium stylized 3D cartoon miniature, cohesive tropical Brazilian board game style. GLB, embedded textures, front +Z, bottom-centered origin, no text, no external environment.

### barco — 2500 tris
Referência: referencias/10-barco.png (isolado).
Single compact passenger riverboat, blue roof, red and white hull, yellow trim, simplified benches and life rings. No water, no passengers; simplify flag. Premium stylized 3D cartoon miniature, cohesive tropical Brazilian board game style. GLB, embedded textures, front +Z, bottom-centered origin, no text, no external environment.

### igreja — 9000 tris
Referência: referencias/11-igreja.png (recorte provisório).
One historic Olinda-inspired baroque church, cream walls, restrained ochre trim, twin bell towers, terracotta roof, front steps; isolated building, no surrounding houses, vegetation, signs or plaza. Premium stylized 3D cartoon miniature, cohesive tropical Brazilian board game style. GLB, embedded textures, front +Z, bottom-centered origin, no text, no external environment.

## Integração M5
Preservar pista de 40 casas, nomes, preços, proprietário, níveis e peões. Cenário no miolo 9×9 e fora da pista. Altura interna ≤ 1,2 casa. Água e ruas procedurais; reutilizar instâncias de decoração. Limite planejado: 150 mil triângulos de cenário, incluindo instâncias visíveis, e 15 mil por modelo. Começar pelas seis peças isoladas, validar uma por vez. Depois monumentos. Não trocar Three.js r187 nem modificar regras. Testar 2D/3D, 2–8 jogadores, celular e PC, medir FPS e evitar oclusão.