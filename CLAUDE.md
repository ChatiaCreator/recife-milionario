# Recife Milionário — instruções para o Claude

Responda sempre em português do Brasil. O dono do projeto não é programador: explique em linguagem simples.

## Divisão de trabalho (combinada com o dono do projeto)

| Quem | Arquivos | Responsabilidade |
|---|---|---|
| **GPT** | `css/estilo.css` e `img/` | Visual: cores, fontes, layout, animações em CSS, ilustrações, logo, fundos, modelos 3D (Meshy) |
| **Claude** | `js/`, `testes/`, estrutura do `index.html` | Programação: regras, bots, multiplayer, salvar partida, testes, balanceamento, integração das imagens e dos modelos 3D |

Regras do combinado:
- **Não altere `css/estilo.css` nem as imagens de `img/`** por conta própria. Se uma mudança de programação precisar de estilo novo, crie o elemento com classes claras e entregue ao dono a lista de classes para o GPT estilizar. Uma regra de CSS mínima só para funcionar é aceitável, desde que você avise.
- **Mantenha estáveis os nomes de classes e IDs** que o CSS usa (`.tile`, `.player`, `.board`, `#guide`, `#auction`, `#offer`, `#purchase`, `.actions` etc.). Se precisar mudar um, avise o dono para repassar ao GPT.
- **Imagens novas em `img/`:** ligue cada uma à casa certa (`ARTE` em `js/interface.js`) e tire o emoji provisório (`EMOJI`) daquela casa.
- **Antes de começar uma tarefa,** traga a versão mais nova do `main`: o dono pode ter subido mudanças do GPT pela interface do GitHub.
- **A cada atualização que vai para o `main`,** troque o `?v=…` de todos os arquivos no `index.html` (CSS e scripts) pelo mesmo número novo. Sem isso, o celular pode misturar a página guardada (cache) com o código novo, e o jogo trava. O 3D herda esse número sozinho. Se o GPT mudar só o CSS, também vale trocar.

## Estrutura

- `js/regras.js`: todas as regras; nada de DOM. `aplicarAcao(estado, acao)` e `quemJoga(estado)`. Roda no navegador e no Node, para o servidor do multiplayer.
- `js/bots.js`: `Bots.decidir(estado, id)` devolve uma ação.
- `js/interface.js`: desenha o estado e envia ações. `EU` é o jogador deste aparelho. Também cuida das salas: o anfitrião aplica as ações (`aplicar`) e transmite o estado; o convidado só envia ações.
- `js/rede.js`: PeerJS (anfitrião/convidado, reconexão, ping). Não conhece as regras.
- `js/tabuleiro3d.js`: tabuleiro 3D (módulo ES, three.js em `js/vendor/`). Só lê o estado que a interface manda em `desenhar(info)`. Modelos do Meshy em `models/<tipo>/*.glb` (lista em `MODELOS`); arquivo ausente = peça provisória.
- `testes/navegador/lote01-3d.js`: teste do 3D no navegador (Playwright + servidor local). Rode após mexer em `tabuleiro3d.js`.
- `testes/motor.js`: roteiro de movimentos (`s.passos`). Com o motor antigo como argumento (`git show main:js/regras.js > /tmp/antigo.js`), prova em 360 partidas que as regras não mudaram. Rode após mexer em `regras.js`.
- `testes/navegador/camera-3d.js`: câmera dinâmica (dados → peão → casa → visão geral), peão sempre na tela, giro suave, controle manual e movimento reduzido. Rode após mexer na câmera, nos peões ou na animação da jogada.
- `testes/navegador/construcoes-3d.js`: construções 3D (390 px e computador, 8 jogadores): nome e peão visíveis, peça e selo de cada nível. Rode após mexer em construções ou câmera.
- `testes/navegador/turbo-obra.js`: Turbo Recife (construir ao parar no próprio imóvel, "Agora não", Complexo exige bairro, resumo do aluguel, construção subindo no 3D) e painel de obra no Clássico. Rode após mexer em construção, pagamentos ou painel de decisão.
- `testes/navegador/etapa3-turbo.js`: cronômetro (20 s/12 s, ação segura), fim de turno automático, "Faltou dinheiro", moedas, saldos, últimas jogadas (2D e 3D), movimento reduzido, Clássico sem cronômetro e anfitrião x convidado. Rode após mexer no cronômetro, pagamentos ou cartões dos jogadores.
- Meshy AI: a chave NUNCA vai para o repositório. Registre cada modelo gerado (triângulos, tamanho, créditos, id da tarefa) em `models/LEIA-ME.md`.
- `testes/navegador/mapa-experiencia.js`: MAP EXPERIENCE (M1). Celular em pé (360/390/430 px), deitado, computador (1024/1280/1920); 2/4/6/8 jogadores; 2D e 3D. Confere: página sem rolar, tabuleiro grande, "Jogar dados" à vista, textos com 11 px ou mais, gavetas (botão, X, fundo, Esc), ficha da casa, janela de decisão longe da casa do peão e tabuleiro sem mudar de tamanho durante a jogada. Rode após mexer no `index.html`, na mesa, nas gavetas ou na janela de decisão.
- `testes/navegador/estudio-visual.js`: pacote do Premium Game Studio. Avatares dos 8 jogadores, cartas Deu Bom/Deu Aperreio e estratégicas (`.studio-card`), moeda com símbolo SVG, tela de vitória `#fimDeJogo` (classificação do motor, foco, Esc, "Jogar de novo"), movimento reduzido e o cenário de teste do 3D (`?prototipos`: 11 maquetes + texturas no miolo, casas e dados livres). Rode após mexer em cartas, efeitos, fim de jogo ou cenário.
- Cenário de teste (Premium Game Studio): com `?prototipos` no endereço, o 3D põe no miolo as maquetes provisórias de `models/cenario/prototipos/` e as texturas de `img/textures/` (`montarCenario` em `tabuleiro3d.js`). Sem o parâmetro, nada muda. Cada GLB é juntado por material (`juntarPorMaterial`) e as repetições viram `InstancedMesh`; o logo tem placa própria (`LOGO`). O cenário atual é provisório: a arte definitiva é do GPT. Não ligar para todo mundo sem aprovação do GPT/dono. Os GLBs definitivos vão para `models/cenario/` (manifesto em `studio/asset-manifest.json`).
- MAP PREMIUM V2 (experimental, GPT): `?mapapremium` liga `montarPremium` em `tabuleiro3d.js`. Piso único `img/map-premium-v2/miolo.svg`, água curva lida do caminho `water` do SVG, logo na placa e peças de `studio/map-premium-v2/composicao.json`. Modelo definitivo só quando `studio/asset-manifest.json` tirar o `glb_status` de `pendente`. A/B pelo endereço: `&luz=quente|atual`, `&tom=nenhum|aces|neutro`, `&exposicao=`, `&camera=` (graus da vertical). Teste: `testes/navegador/mapa-premium.js`; resultados em `studio/map-premium-v2/RESULTADOS.md`. Não ligar para todo mundo sem aprovação.
- Qualidade do 3D: três perfis em `PERFIS` (`tabuleiro3d.js`): `economico` (1 pixel por ponto, sem serrilhado suave, sem sombra projetada, água parada), `equilibrado` (o que o celular sempre usou) e `premium` (computador; Desktop First: sombra 2048, filtro de textura até 16, placa de vídeo de alto desempenho). "Automática" = celular equilibrado e computador premium. Escolha no Menu (`#qualidade`, guardada em `localStorage` 'recife-qualidade') ou `?qualidade=` no endereço. `?fps` mostra o medidor `#medidorFps` (FPS, média e mínimo de 10 s, chamadas, triângulos) para testar em aparelho real; começa no meio do topo e cada clique o leva a outro canto (`data-canto`).
- M4 (câmera com margens): na visão geral, `enquadrar()` desliza a mira (`MIRA_GERAL`, a partir de `MIRA_BASE`) até o tabuleiro ficar centrado na altura e o mais perto possível; a fileira de trás conta na altura de um prédio. `mapa-experiencia` confere no computador 3D.
- Desktop First (PR #33, `studio/DESKTOP-FIRST.md`): o computador (1920×1080 e 2560×1440) é a prioridade; o perfil Premium não é limitado pelo celular. Celular continua como regressão. `mapa-experiencia` também confere 2560×1440 e 1280×720. Casario do Recife Antigo é o modelo âncora (GPT/Meshy); não marcar `glb_status` pronto sem aprovação.
- Logo no `?prototipos`: mosaico de pastilhas rente ao piso (`mosaicoDoLogo`). Texturas de azulejo e tijolo ficam reservadas para os modelos arquitetônicos (não usar no piso).
- `testes/simular.js`: `node testes/simular.js 200 4` simula partidas. Rode após mudar regras ou bots; a estratégia "só leilão" não pode vencer mais que o justo.
- Ajustes de teste do Turbo: `?ajustes` no endereço mostra o painel (dinheiro inicial, rodadas, leilão), guardado em `localStorage` 'recife-ajustes' e copiado para `s.ajustes`. No simulador, use `AJUSTES='{"leilao":0.7}'`. Os outros modos ignoram esses ajustes.

## Gameplay V2

Plano em `GAMEPLAY_V2.md` (referência de ritmo: Business Tour, sem copiar nada dele). Regras novas só no modo novo "Turbo Recife"; Clássico, Resenha e Caos não mudam. Uma etapa por PR, e a próxima só começa depois que a anterior estiver estável e aprovada. Etapa 1 (motor de turnos, roteiro de movimentos `s.passos` e câmera dinâmica) feita. Etapa 2 (modo Turbo, painel de obra `#obra`, resumo `#resumoCasa`, construção que sobe no 3D) feita. Etapa 3 (cronômetro do anfitrião, fim de turno automático, `s.divida`, saldos e moedas animados, última jogada marcada, compensação de quem joga depois) feita. MAP EXPERIENCE (plano em `MAP_EXPERIENCE.md`, PR #18, aprovado): M1 feito — `#game.mapa-jogo` com `#mesa` (HUD `#hudTopo`, faixa `#players.mesa-jogadores`, `.mesa-tabuleiro`, `#janelaDecisao`, `#fichaCasa`, aviso `#message`), barra `#barraAcoes` (`#roll`/`#payJail`/`#end`/`#esperaVez` e botões `[data-gaveta]`) e gavetas `aside.gaveta` (`#gavetaImoveis`, `#gavetaCartas`, `#gavetaNegociar`, `#gavetaHistorico`, `#gavetaMenu`). M2 feito: no computador (≥ 1024×550) `#players[data-arranjo]` vira `cantos` (até 4) ou `laterais` (5 a 8), com `.player[data-lugar]` (`organizarMesa`); celular e tablet ficam em `faixa`. Nada de estilo escrito direto pelo JS (`el.style`): só variáveis CSS (`--cor-vez`, `--janela-topo`) e classes/atributos. Estilo provisório de componentes novos fica em `<style id="estilo-provisorio">` no `index.html`, com `:where()`, para o CSS do GPT sempre vencer.

## Roteiro

V0.5 multiplayer (feito: anfitrião + PeerJS) → V0.6 modelos 3D do Meshy (feito: tabuleiro 3D; Lote 01 dados + peão folião; próximos lotes em `models/LEIA-ME.md`) → V0.7 câmera e animações → V0.8 locutor e efeitos sonoros → V0.9 testes e balanceamento → V1.0 lançamento.
