# Refino V2.1 — próximos ajustes visuais
- Placa: centro (-0,25; 1,65), logo até 1,65 × 1,0 (profundidade anterior 0,58, +72%). SVG acompanha posição; verificar proporção real e leitura no celular.
- Postes: altura máx 0,80; banco 0,38; vaso 0,40. Coqueiros superiores recuados para ±3,88 e z -3,98; envelopes de 0,62. Poste esquerdo afastado do coqueiro após verificação estática.
- 15 envelopes retangulares propostos + placa + reserva de dados: nenhum cruzamento entre peças, placa ou reserva; todos dentro do miolo. Não é verificação de oclusão, geometria real ou trajetória em runtime.
- Seleção recomendada de A/B, baseada em RESULTADOS.md: luz quente; tom nenhum; câmera 25° em retrato e 35° no computador, avaliar 42° somente com leitura e área útil preservadas. Nenhuma alteração de presets em JS neste PR.
- M3/M4 podem avançar em paralelo. Manter ?mapapremium experimental. Próximo GLB definitivo: casario isolado, fachada colorida e legível, 2–6 mil tris como meta inicial, frente +Z, piso na origem, 512/1024, sem Draco. Validar dimensões, materiais, glTF e custo de chamadas antes de atualizar manifesto. Não há GLB definitivo neste PR.
- Reexecutar mapa-premium.js, camera-3d e testes de telas; comparar capturas reais. Atualizar cache, inclusive textura/JSON conforme loader. Não substituir maquetes por conceitos.
