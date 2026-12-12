# Lote de construções PC — candidatos V2

Sete GLBs originais gerados proceduralmente com Python/trimesh. Frente +Z, piso Y=0, centralizados em X/Z, cores de vértice e PBR padrão, sem Draco, sem texturas externas. Não são modelos Meshy nem arte final aprovada. Centro comercial e complexo têm menos triângulos que as versões anteriores; a contagem não comprova qualidade.

| Arquivo | Antes | V2 | Primitivas |
|---|---:|---:|---:|
| casa.glb | 412 | 1504 | 1 |
| casa-colonial.glb | 500 | 2244 | 1 |
| sobrado.glb | 716 | 2992 | 1 |
| centro-comercial.glb | 564 | 420 | 1 |
| edificio.glb | 812 | 1932 | 1 |
| hotel.glb | 808 | 2940 | 1 |
| complexo.glb | 1576 | 1092 | 1 |

Integração Claude: copiar a pasta models/buildings/premium/ sem substituir models/buildings/*.glb. Criar teste opt-in (?prediospremium, nome proposto) que selecione estes modelos no perfil Premium desktop; fallback para os originais. Preservar terreno, VARIANTES, níveis, limites 0,8×0,62, cores, selos, valores, regras e multiplayer. Confirmar escala com ALTURA_DO_NIVEL, bordas e câmera; testar 2/4/6/8 jogadores, todos os níveis, 1080p/1440p. Comparar as capturas antes/depois e medir FPS real com ?fps. Não integrar como padrão antes de aprovação.

Verificações executadas: reabertura dos sete GLB via trimesh, cabeçalho GLB v2 e tamanho, contagem de faces, limites finitos e piso Y=0, ausência de buffers externos e extensões obrigatórias, uma primitiva por modelo. Validador Khronos/glTF Transform e teste em Three.js não executados. A prévia é renderização ortográfica por software com z-buffer, não captura do jogo. Modelos sem atlas UV ou mapas PBR dedicados; acabamento ainda estilizado geométrico.
