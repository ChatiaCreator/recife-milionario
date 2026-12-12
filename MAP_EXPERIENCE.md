# MAP EXPERIENCE · proposta técnica

Objetivo: o tabuleiro vira o centro da tela, e a partida deixa de parecer uma página com painéis administrativos.

Referência de ritmo, organização e interação: Business Tour, sem copiar nada dele (nem código, nem interface, nem assets). A arte segue a imagem oficial do Recife Milionário.

Esta etapa **não muda nenhuma regra**. Ela mexe só na organização da tela e na câmera. O motor, o multiplayer, os bots, as partidas salvas, os modos e o 2D continuam como estão.

## 1. O que existe hoje e vai ser reaproveitado

| Já existe | Fica | Muda |
|---|---|---|
| `#players` (cartões `.player`, saldo animado, `.player-ultima`) | IDs e classes | Sai da coluna e vai para os cantos e laterais do mapa |
| `#faixaJogada` (vez, destino, `#relogio`) | Inteira | Vira um HUD por cima do mapa (alto e central) |
| `#decisao` (`#purchase`, `#obra`, `#divida`, `#resumoCasa`, `#auction`) | Todos os IDs | Passa a ficar dentro da janela contextual `#janelaDecisao` |
| `.actions` (`#roll`, `#payJail`, `#end`) | Botões e IDs | Ficam dentro da barra inferior `#barraAcoes` |
| `.right` (`#detail`, `#portfolio`, `#manage`, `#strategy`, `#trade`, `#log`, "Como jogar") | Todos os IDs | Saem da coluna fixa e vão para gavetas abertas pela barra |
| `#guide`, `#message` | IDs | Viram uma linha curta no HUD (`#guide`) e um aviso que some sozinho (`#message`) |
| `#offer` | ID | Entra na janela contextual quando a proposta é para você |
| Câmera dinâmica, dados 3D, modelos GLB, construções | Tudo | A câmera aprende a enquadrar só a área livre (fora do HUD e da barra) |

## 2. Estrutura nova (HTML)

```html
<main id="game" class="hidden mapa-jogo"
      data-jogadores="4" data-orientacao="retrato|paisagem" data-tela="celular|tablet|pc" data-visao="2d|3d">
  <div id="efeitos" class="efeitos" aria-hidden="true"></div>

  <!-- Mesa: o mapa ocupa tudo; o resto fica por cima ou em volta -->
  <div id="mesa" class="mesa">
    <div class="board-wrap mesa-tabuleiro">
      <div class="board" id="board"></div><div class="board3d hidden" id="board3d"></div>
    </div>

    <!-- HUD do alto: rodada, vez, destino e cronômetro -->
    <div id="hudTopo" class="hud-topo">
      <button id="abrirMenu" class="hud-botao" aria-label="Menu">☰</button>
      <span id="round" class="hud-rodada"></span>
      <div id="faixaJogada" class="faixa-jogada">… (como hoje, com #relogio) …</div>
      <button id="visao3d" class="visao3d hud-botao">Ver em 3D</button>
    </div>

    <!-- Jogadores em volta do mapa -->
    <section id="players" class="players mesa-jogadores" data-arranjo="cantos|laterais|faixa"></section>
    <!-- cada cartão: .player[data-jogador][data-lugar="ne|nw|se|sw|e1..e4|w1..w4|topo"] -->

    <!-- Janela contextual: perto do mapa, nunca em cima da casa ativa nem do peão -->
    <div id="janelaDecisao" class="janela-contextual hidden" data-lado="esquerda|direita|baixo" role="dialog" aria-live="polite">
      <div id="decisao" class="decisao">… (#purchase, #obra, #divida, #resumoCasa, #auction, #offer) …</div>
    </div>

    <!-- Ficha da casa tocada (substitui o painel fixo "Propriedade") -->
    <div id="fichaCasa" class="ficha-casa hidden" role="dialog" data-lado="esquerda|direita|baixo">
      <button class="ficha-fechar" aria-label="Fechar">×</button>
      <div id="detail"></div>
    </div>

    <!-- Aviso curto do que aconteceu (substitui #message fixo) -->
    <div id="message" class="aviso-jogada" aria-live="polite"></div>
  </div>

  <!-- Barra inferior de ações: sempre visível, sem rolar a página -->
  <nav id="barraAcoes" class="barra-acoes">
    <div class="actions barra-principal">
      <button class="gold" id="roll">Jogar dados</button>
      <button id="payJail">Pagar fiança</button>
      <button id="end">Encerrar turno</button>
    </div>
    <div class="barra-gavetas">
      <button id="abrirImoveis" class="barra-gaveta" data-gaveta="gavetaImoveis">Imóveis</button>
      <button id="abrirCartas" class="barra-gaveta" data-gaveta="gavetaCartas">Cartas <span class="barra-contador" id="contCartas"></span></button>
      <button id="abrirNegociar" class="barra-gaveta" data-gaveta="gavetaNegociar">Negociar</button>
      <button id="abrirHistorico" class="barra-gaveta" data-gaveta="gavetaHistorico">Histórico</button>
    </div>
    <div id="guide" class="barra-guia" role="status"></div>
  </nav>

  <!-- Gavetas: abrem por cima do mapa (lateral no PC, de baixo para cima no celular); uma por vez -->
  <aside id="gavetaImoveis" class="gaveta hidden" aria-label="Meus imóveis"><h3 class="gaveta-titulo">Meus imóveis</h3><div id="portfolio"></div><div id="manage"></div></aside>
  <aside id="gavetaCartas" class="gaveta hidden" aria-label="Cartas"><h3 class="gaveta-titulo">Cartas estratégicas</h3><div id="strategy"></div><div id="event"></div></aside>
  <aside id="gavetaNegociar" class="gaveta hidden" aria-label="Negociar"><h3 class="gaveta-titulo">Negociar imóveis</h3><div id="trade"></div></aside>
  <aside id="gavetaHistorico" class="gaveta hidden" aria-label="Histórico"><h3 class="gaveta-titulo">Histórico</h3><div id="log"></div></aside>
  <aside id="gavetaMenu" class="gaveta hidden" aria-label="Menu"><h3 class="gaveta-titulo">Menu</h3><button id="toMenu">Sair para o menu</button><label>Velocidade dos bots <select id="speed">…</select></label><details><summary>Como jogar</summary>…</details></aside>
  <div id="fundoGaveta" class="gaveta-fundo hidden"></div>
</main>
```

Regras da estrutura:
- Nenhum ID que o CSS ou os testes usam hoje desaparece. Os elementos só mudam de lugar.
- `.layout`, `.right` e `.legend` saem. Eu aviso o GPT antes, porque o `css/estilo.css` usa essas classes.
- Nada de imagem nova em Base64 no CSS. Ícones e ilustrações vão para `img/`.

## 3. Distribuição na tela

### Computador (≥ 1024 px)
- **Mapa:** quadrado o maior possível no centro, com a altura da tela menos o HUD e a barra.
- **Jogadores:**
  - 2 a 4: um cartão em cada canto (`data-arranjo="cantos"`, lugares `nw`, `ne`, `se`, `sw`), na ordem das jogadas, no sentido horário.
  - 5 a 8: duas colunas compactas, à esquerda e à direita (`laterais`, lugares `w1..w4` e `e1..e4`).
- **Janela contextual:** ao lado do mapa, no lado oposto ao da casa ativa (`data-lado`).
- **Gavetas:** abrem na lateral direita, com 360 px de largura, por cima do mapa, e fecham com "×", com Esc ou tocando fora.

### Celular retrato (360, 390 e 430 px)
- **Ordem na tela:** HUD de 44 px → faixa dos jogadores (avatar, saldo e cor; toque abre o cartão completo) → mapa na largura da tela → barra de ações fixa embaixo.
- **Sem rolar a página** durante a jogada: tudo cabe na altura (`100dvh`).
- **Janela contextual:** vem de baixo, por cima da barra, com no máximo 45% da altura. Antes de abrir, a câmera ou o 2D sobe a casa ativa para a parte de cima do mapa, para que ela continue visível.
- **Mapa de frente**, sem losango: no 3D, a visão geral do celular em retrato olha o tabuleiro de frente, levemente inclinada. Girar continua possível com o dedo.

### Celular paisagem
- Mapa à esquerda, com a altura toda. Jogadores numa coluna estreita à direita. A barra vira uma coluna de botões na lateral direita.

## 4. Mudanças de programação (Claude)

| Arquivo | Mudança |
|---|---|
| `index.html` | Estrutura da seção 2, mantendo todos os IDs atuais |
| `js/interface.js` | (a) `organizarMesa()`: preenche `data-jogadores`, `data-orientacao`, `data-tela` e `data-lugar` de cada cartão; roda ao abrir e ao girar ou redimensionar. (b) `posicionarJanela()`: escolhe `data-lado` da janela e da ficha a partir da posição da casa ativa na tela (`casaNaTela` no 3D, `getBoundingClientRect` no 2D). (c) Gavetas: abrir e fechar, uma por vez, Esc, fundo, foco no título (acessibilidade). (d) Tocar numa casa abre `#fichaCasa`. (e) `#message` vira aviso de 3 s. (f) Contador de cartas na barra |
| `js/tabuleiro3d.js` | (a) `margens({topo, base, esquerda, direita})`: a visão geral e a câmera dinâmica enquadram só a área livre (fora do HUD, da barra e da janela aberta). (b) Visão frontal no celular em retrato (giro 0, inclinação menor), sem losango. (c) A casa ativa e o peão nunca ficam atrás da janela: o "guarda de borda" que já existe passa a usar as margens. (d) Medidor de FPS em `desempenho()` |
| `testes/navegador/mapa-experiencia.js` (novo) | 360, 390 e 430 px em retrato e paisagem, mais PC 1280 e 1920, com 2, 4, 6 e 8 jogadores: (1) o mapa ocupa pelo menos 55% da tela no celular e 65% no PC; (2) "Jogar dados" visível sem rolar; (3) a janela contextual não cobre a casa ativa nem o peão; (4) nenhum texto de nome ou valor abaixo de 11 px; (5) gavetas abrem e fecham; (6) 2D e 3D; (7) FPS ≥ 30 no perfil de celular (swiftshader, 4× mais lento) |
| Testes atuais | Atualizo os seletores que mudarem de lugar (os IDs continuam os mesmos) |

## 5. O que o GPT faz (CSS e direção visual)

**Elementos novos para estilizar:**
- `.mapa-jogo` (e os atributos `data-jogadores`, `data-orientacao`, `data-tela`, `data-visao`)
- `#mesa.mesa`, `.mesa-tabuleiro`
- `#hudTopo.hud-topo`, `.hud-botao`, `.hud-rodada`
- `.mesa-jogadores[data-arranjo]`, `.player[data-lugar]`, `.player[data-saldo="sobe|desce"]`, `.saldo-delta[data-sentido]`, `.player-ultima[data-nova]`
- `#janelaDecisao.janela-contextual[data-lado]`
- `#fichaCasa.ficha-casa[data-lado]`, `.ficha-fechar`
- `#message.aviso-jogada`
- `#barraAcoes.barra-acoes`, `.barra-principal`, `.barra-gavetas`, `.barra-gaveta`, `.barra-contador`, `.barra-guia`
- `.gaveta`, `.gaveta-titulo`, `.gaveta-fundo`
- Da Etapa 3, ainda com estilo provisório:
  - `#relogio.relogio` com `data-fase="jogar|comprar|lance|proposta|pagar|decidir|encerrar"`, `data-urgente`, `data-meu` e a variável `--resta` (de 0 a 1), mais `.relogio-texto`, `.relogio-barra`, `.relogio-progresso`;
  - `#divida`, `#dividaInfo`, `.divida-motivo`, `.divida-falta`, `#dividaOpcoes.divida-opcoes`, `.divida-opcao[data-acao="hipotecar|vender"]`, `#pagarDivida`, `#dividaStatus`;
  - `.moeda-voando[data-tipo="aluguel|compra|leilao|obra|taxa|sorte|reves"]`, `.moeda-icone`, `.moeda-valor`;
  - `.tile.ultima-jogada` (com `--cor-jogador` e `data-jogadores`).

**Direção artística do mapa 3D (GPT especifica, Meshy modela, eu integro):**
- O que entra no mapa: Rio Capibaribe, pontes, Marco Zero, casario histórico, coqueiros e monumentos regionais.
- **Cenário só fora da pista:**
  - no miolo do tabuleiro (9 × 9 casas) e na borda externa;
  - nunca em cima das 40 casas;
  - nada mais alto que o prédio de nível 4 na fileira de dentro.
- **Pista:**
  - a faixa das 40 casas continua clara e plana;
  - cada casa mostra a cor do grupo, o selo do dono, o preço ou o aluguel atual e o nível;
  - os peões têm base colorida.
- **Formato dos modelos:** GLB em `models/cenario/<nome>.glb`, com até 15 mil triângulos cada e até 150 mil triângulos no cenário inteiro. Registro em `models/LEIA-ME.md`, como já fazemos.
- **Sem modelo ainda = peça provisória**, igual às construções hoje: o jogo nunca espera o modelo.

## 6. Ordem das entregas (um PR cada)

1. **M1 · Mesa e barra:**
   - estrutura nova, barra inferior, gavetas e o mapa maior;
   - os jogadores ainda ficam numa faixa simples.
   - Aceite: "Jogar dados" visível sem rolar em 360, 390 e 430 px; todos os testes atuais passam.
2. **M2 · Jogadores em volta e janela contextual:**
   - cantos (4 jogadores) e laterais (5 a 8);
   - a janela contextual escolhe o lado sem cobrir a casa ativa.
3. **M3 · Ficha da casa e histórico sob demanda:** tocar numa casa abre a ficha; o histórico fica numa gaveta.
4. **M4 · Câmera com margens e visão frontal no celular:**
   - o enquadramento respeita o HUD, a barra e a janela;
   - medição de FPS (meta: 30 em celular intermediário).
5. **M5 · Mapa de Recife:** integração do cenário quando os modelos e a direção do GPT chegarem.

Cada PR atualiza o `?v=` e roda todos os testes (camera-3d, construcoes-3d, lote01-3d, fluxo-jogada, turbo-obra, etapa3-turbo e o novo mapa-experiencia).

## 7. Depois da MAP EXPERIENCE (seção 7 do pedido)

Estas mecânicas vêm depois, sempre só no Turbo, simuladas antes e aprovadas pelo dono:
- condições alternativas de vitória (Etapa 4);
- eventos turísticos regionais e viagens (Etapa 5);
- cartas que movem o peão (Etapa 6; o roteiro de movimentos `s.passos` já suporta);
- compra de imóvel de adversário (experimental);
- proteção do nível máximo;
- partidas 2 contra 2 (avaliação).
