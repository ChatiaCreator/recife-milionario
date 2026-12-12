# Correção técnica dos GLBs procedurais (PR #38)
Foram preparados localmente dois ZIPs pelo GPT: Recife_Predios_PC_V2_Corrigidos.zip (7 arquivos GLB) e Recife_GLB_Correcao_33_Modelos.zip (7 V2, 7 PBR e 19 candidatos do Lote 04). Incluem script Python e relatório por arquivo. Não estão incorporados ao repositório neste PR.
- RGB sRGB convertido para linear float32 uma vez, alpha preservado; material fosco explicitamente nomeado, metalness 0. Nos PBR, mapas/UV intactos e rugosidade via mapa; metalicidade global desativada nesta variante.
- 33 arquivos, 100832 triângulos; geometria preservada byte a byte, nenhum triângulo degenerado, normal não unitária ou face oposta à normal detectados nas tolerâncias do script; reabertos em trimesh.
- Priorizar substituição dos sete arquivos em models/buildings/premium/ apenas em ?prediospremium. Manter modelos originais e fallback; acertarPredioV2 já pula materiais nomeados. PBR e demais candidatos separados; não mudar status de arte definitiva.
- Pendente: validador oficial, teste Three.js, capturas desktop, performance real e aprovação artística. Não tratar a validação local como prova de renderização.
