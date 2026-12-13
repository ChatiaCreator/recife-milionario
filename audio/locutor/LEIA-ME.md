# Falas do locutor

- 85 arquivos MP3 (mono, 44,1 kHz, 96 kbps, silêncio das pontas cortado), ~1,4 MB no total.
- Roteiro e nomes dos arquivos: `studio/locutor/LISTA.md` (perfil da voz em `studio/locutor/ROTEIRO.md`).
- Voz criada pelo dono no ElevenLabs (Voice Design), id `0OSgYCmCK4lDVLol0aAu`.
- 8 falas gravadas pelo dono no site (inicio-1/2, leilao-1/2, aluguel-1/2, arremate-2, recebeu-1); os arquivos com
  duas falas foram cortados no silêncio do meio.
- 77 falas geradas pela API (modelo `eleven_multilingual_v2`, `language_code: pt`, stability 0,4, similarity 0,8,
  style 0,35, speaker boost), uma fala por pedido, cerca de 1.060 letras.
- A chave da API **nunca** vai para o repositório.
- Para regravar uma fala: gere com a mesma voz, salve com o mesmo nome e troque o `?v=` no `index.html`.
