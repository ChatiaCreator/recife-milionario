# Correção GLB — Recife Milionário Desktop First

Resposta ao PR #38 (v0.9.7). Os sete V2 e 19 candidatos Lote 04 não tinham material explícito; as cores COLOR_0 dos 33 arquivos eram sRGB. Conversão aplicada uma única vez para float32 linear RGBA, alpha preservado. Materiais nomeados Recife_Matte_Linear_v1 (metallicFactor 0, roughnessFactor 0.78) e Recife_PBR_Linear_v1 (metallicFactor 0, roughnessFactor 1 e mapa de rugosidade mantido). A desativação global de metalicidade no PBR é intencional nesta variante de segurança; recuperar detalhes metálicos localmente somente após comparação visual. UV, normais, posições, índices e imagens incorporadas preservados. Não utilizar o script sobre modelos de outras origens ou já lineares.

## Integração (Claude)
- Prioridade: ZIP menor, substituir somente os sete GLBs de models/buildings/premium/ no modo ?prediospremium. Não tocar nos GLBs originais. O material nomeado evita a correção antiga de acertarPredioV2 (já pula material com name ou map); mantenha o fallback para arquivos legados, sem reconverter os corrigidos.
- Os sete premium-pbr ficam em models/buildings/premium-pbr/; testar separadamente, ainda não é o caminho que ?prediospremium carrega. Não mover automaticamente para premium/ antes da avaliação A/B.
- Os 19 candidatos ficam em models/cenario/candidatos-pc/ e models/characters/candidatos-pc/. Não alterar glb_status no manifesto principal (carregamento definitivo); preservar modelos atuais e folião Meshy. Personagens continuam estáticos.
- Atualizar cache e rodar testes de construções 3D, câmera e mapa. Comparar capturas em 1920×1080 e 2560×1440; confirmar materiais e COLOR_0 linear no GLTFLoader, iluminação sem preto/cinza anormal e nenhuma regressão. Validar com gltf-transform validate ou Khronos glTF Validator no ambiente de integração.
- Corrigir o processo de exportação: usar as cores sRGB do gerador como entrada e converter apenas uma vez para linear no arquivo glTF. Exportar material PBR nomeado com metalness 0, roughness 0.78 para cores sólidas. O script incluído converte os lotes legados reconhecidos e rejeita uma segunda execução sobre arquivo marcado.

## Validação local
33 GLBs reabertos com trimesh. Comparação binária de posições, normais e índices; cores comparadas à função de transferência sRGB; UVs e imagens embutidas preservadas. Sem degeneração (limiar de área dupla 1e-12), normais não unitárias (tolerância 1e-3) ou orientação de face oposta à média das normais (limiar 1e-8) detectadas. Não equivale a validação oficial glTF, inspeção GPU ou teste no jogo. Não é aprovação artística.
