# Construções PC V2 — resultados da integração

## V0.9.8 — exportação corrigida (pacote Recife_Predios_PC_V2_Corrigidos, PR #39)
- Trocados só os 7 GLBs de `models/buildings/premium/`; `models/buildings/*.glb` (originais) intactos. Relatório e script do GPT em `corrigidos/`.
- Conferido em cada arquivo: 1 primitiva, material `Recife_Matte_Linear_v1` (metallicFactor 0, roughnessFactor 0,78), `COLOR_0` Float32 VEC4, sem extensões obrigatórias.
- Validador oficial (`gltf-transform validate`, Khronos): 0 erros, 0 avisos, 0 informações nos 7 arquivos.
- No jogo (GLTFLoader r187): `construcoes-3d` confere material nomeado, metal 0, aspereza 0,78 e cor Float32/4, e que `acertarPredioV2` não converteu nenhuma peça (`prediosPremium().corrigidos` vazio). A correção antiga continua só para arquivos sem material.
- Capturas lado a lado (modelos de sempre × PC V2 corrigido) em 1920×1080 e 2560×1440, 2 jogadores, níveis 1–4 e variantes: sem faces pretas ou cinza anormal. Capturas enviadas ao dono no chat (não versionadas).
- Testes sem falhas: construcoes-3d (celular, computador e 1920×1080 com `?prediospremium`), camera-3d, mapa-experiencia.
- Pendente: FPS real em PC com `?prediospremium&fps`, avaliação dos `premium-pbr` e candidatos do Lote 04 (não incluídos neste pacote) e aprovação artística. Continua experimental: só com `?prediospremium`.
