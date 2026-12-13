/*
 * Recife Milionário — interface (V0.6)
 *
 * Esta parte só DESENHA o estado e ENVIA ações para Regras.aplicarAcao.
 * Nenhuma regra do jogo mora aqui.
 *
 * EU = índice do jogador deste aparelho. Hoje é sempre 0; no multiplayer (V0.5)
 * esse valor virá do servidor quando o jogador entrar na sala.
 */
(function () {
  'use strict';
  // Versão dos arquivos (o ?v=… do index.html): o 3D é baixado com a mesma versão, sem misturar com arquivos antigos
  const VERSAO = (document.currentScript && new URL(document.currentScript.src).searchParams.get('v')) || '';
  // Página antiga guardada no celular (cache) com código novo: faltam peças da página e o jogo travaria.
  // Recarrega uma vez para buscar a página nova.
  if (['decisao', 'faixaJogada', 'leiloar', 'purchaseInfo', 'obra', 'resumoCasa', 'relogio', 'divida', 'efeitos', 'mesa', 'barraAcoes', 'janelaDecisao', 'fichaCasa', 'gavetaHistorico'].some(id => !document.getElementById(id))) {
    let tentou = false;
    try { tentou = sessionStorage.getItem('recife-recarregou') === '1'; sessionStorage.setItem('recife-recarregou', '1'); } catch (e) { }
    if (!tentou) { location.reload(); return; }
  } else { try { sessionStorage.removeItem('recife-recarregou'); } catch (e) { } }
  const R = window.Regras, Bots = window.Bots;
  const { NOMES, PROPS, IDS, ESTAGIOS, CARTAS, fmt } = R;
  const $ = id => document.getElementById(id);

  let EU = 0;
  const CHAVE_SAVE = 'recife-v045-save', CHAVE_NOME = 'recife-nome', CHAVE_PERSONAGEM = 'recife-personagem';
  // Personagens (retrato em img/avatars/ e peão 3D). A escolha fica em S.players[j].personagem (não é regra:
  // o motor ignora). Sem escolha, vale a ordem dos lugares, como antes.
  const PERSONAGENS = ['foliao', 'folia', 'empresario', 'gamer', 'cozinheira', 'executivo', 'estudante', 'construtor'];
  const NOME_PERSONAGEM = { foliao: 'Folião', folia: 'Foliã', empresario: 'Empresário', gamer: 'Gamer', cozinheira: 'Cozinheira', executivo: 'Executivo', estudante: 'Estudante', construtor: 'Construtor' };
  const retrato = nome => 'img/avatars/0' + (PERSONAGENS.indexOf(nome) + 1) + '-' + nome + '.webp';
  const personagemValido = n => PERSONAGENS.includes(n) ? n : null;
  const personagemPreferido = () => { try { return personagemValido(localStorage.getItem(CHAVE_PERSONAGEM)) || 'foliao'; } catch (e) { return 'foliao'; } };
  // Reparte sem repetir: cada um fica com a sua escolha se ainda estiver livre (pela ordem dos lugares);
  // quem não escolheu, ou chegou depois, fica com o primeiro livre.
  function repartirPersonagens(escolhas) {
    const usados = new Set(), r = escolhas.map(e => { const n = personagemValido(e); if (n && !usados.has(n)) { usados.add(n); return n; } return null; });
    return r.map(n => n || PERSONAGENS.find(x => !usados.has(x) && usados.add(x)));
  }
  const darPersonagens = (estado, escolhas) => repartirPersonagens(estado.players.map((_, j) => escolhas[j])).forEach((n, j) => { estado.players[j].personagem = n; });
  const personagemDe = j => (S && S.players[j] && personagemValido(S.players[j].personagem)) || PERSONAGENS[j];
  const CHAVE_ANFITRIAO = 'recife-v05-anfitriao', CHAVE_CONVIDADO = 'recife-v05-convidado';
  const CORES_GRUPO = ['#87502d', '#79cde8', '#e27daf', '#e99b38', '#d65454', '#e6c246', '#329c64', '#325da8', '#9ba6ae', '#a4bfbf'];
  const CORES_JOG = ['#258eff', '#ef5350', '#44c57a', '#ffb436', '#b874ff', '#ff75b4', '#18cbd1', '#eee'];
  const ARTE = { 1: 'img/ibura.webp', 3: 'img/jordao.webp', 6: 'img/afogados.webp', 8: 'img/estancia.webp', 9: 'img/imbiribeira.webp', 11: 'img/arruda.webp',
    // v0.9.21: catálogo V4 do GPT (512×512) para as 16 casas que usavam emoji
    13: 'img/encruzilhada.webp', 14: 'img/casa-amarela.webp', 16: 'img/varzea.webp', 18: 'img/torre.webp', 19: 'img/madalena.webp', 21: 'img/carmo.webp',
    23: 'img/alto-da-se.webp', 24: 'img/olinda.webp', 26: 'img/aflitos.webp', 27: 'img/gracas.webp', 29: 'img/jaqueira.webp', 31: 'img/recife-antigo.webp',
    32: 'img/porto-digital.webp', 34: 'img/marco-zero.webp', 37: 'img/pina.webp', 39: 'img/boa-viagem.webp' };
  // Reserva: se a ilustração de um imóvel não carregar, volta o emoji temático com fundo na cor do grupo (2D e 3D)
  const EMOJI = { 13: '🛒', 14: '🏠', 16: '🎓', 18: '🏘️', 19: '🌳', 21: '⛪', 23: '🔔', 24: '🎭', 26: '⚽', 27: '🌸', 29: '🌴', 31: '🏛️', 32: '💻', 34: '⭐', 37: '🦀', 39: '🏖️' };
  const SIMBOLO = { 0: '🏁', 2: '🎁', 4: '💸', 5: '🚇', 7: '⚠️', 10: '🚓', 12: '⚡', 15: '🚌', 17: '🎁', 20: '🏖️', 22: '⚠️', 25: '✈️', 28: '💧', 30: '🚨', 33: '🎁', 35: '⚓', 36: '⚠️', 38: '💸' };
  // v0.9.23: ícones V4 do GPT (img/especiais-v4/*.svg) nas casas especiais; o SIMBOLO (emoji) fica de reserva se o arquivo faltar
  const ESPECIAL = Object.fromEntries([[0, 'partida'], [2, 'deu-bom'], [4, 'iptu'], [5, 'metro'], [7, 'deu-aperreio'], [10, 'delegacia'], [12, 'energia'],
    [15, 'terminal'], [17, 'deu-bom'], [20, 'folga-praia'], [22, 'deu-aperreio'], [25, 'aeroporto'], [28, 'agua'], [30, 'va-preso'], [33, 'deu-bom'],
    [35, 'porto'], [36, 'deu-aperreio'], [38, 'taxa-luxo']].map(([i, n]) => [i, 'img/especiais-v4/' + n + '.svg']));
  // Nomes longos com hífen opcional (­) para não quebrar no meio da palavra de qualquer jeito
  const H = '­';
  const ROTULO = { 9: 'Imbiri' + H + 'beira', 10: 'Dele' + H + 'gacia', 13: 'Encruzi' + H + 'lhada', 14: 'Casa Ama' + H + 'rela', 15: 'Terminal', 19: 'Mada' + H + 'lena', 20: 'Folga na praia', 22: 'Deu Aper' + H + 'reio', 7: 'Deu Aper' + H + 'reio', 36: 'Deu Aper' + H + 'reio', 25: 'Aero' + H + 'porto', 30: 'Vá preso' };

  let S = null;            // estado atual da partida
  let animando = false, timer = null, selecionado = 1;
  let posVisual = null, trilha = [], dadosTemp = null, assinatura = '';
  const casas = [];        // referências das 40 casas (criadas uma vez só)

  // ---------- Visão 3D (V0.6) ----------
  // Cenário de teste do estúdio (maquetes provisórias no miolo do 3D): só com ?prototipos no endereço.
  // Não é a arte final; fica desligado para todo mundo até o GPT aprovar os modelos definitivos.
  const BUSCA = new URLSearchParams(location.search);
  const PROTOTIPOS = BUSCA.has('prototipos');
  // MAP PREMIUM V2 (experimental, GPT): ?mapapremium liga o piso urbano novo e a composição de
  // studio/map-premium-v2/composicao.json. Comparação A/B pelo endereço: &luz=atual|quente,
  // &tom=nenhum|aces|neutro, &exposicao=1.0, &camera=25|35|42 (graus a partir da vertical).
  const MAPA_PREMIUM = BUSCA.has('mapapremium');
  const CENARIO = MAPA_PREMIUM ? 'premium' : PROTOTIPOS ? 'prototipo' : null;
  if (CENARIO) document.documentElement.dataset.cenario = CENARIO;
  // Modo de gravação (?gravacao), para o reel: sem HUD, cartões e barra (só o tabuleiro). Teclas no computador:
  // H mostra/esconde a interface; P faz o passeio da câmera do Ibura até Boa Viagem (P de novo ou Esc para).
  const GRAVACAO = BUSCA.has('gravacao');
  let passeio = null;
  if (GRAVACAO) document.documentElement.classList.add('gravacao');
  function passear() {
    clearInterval(passeio && passeio.t);
    if (passeio) { passeio = null; desenhar3d(); return; }
    passeio = { casa: 1 };   // Ibura (80 mil) → Boa Viagem (600 mil), pela ordem do tabuleiro
    passeio.t = setInterval(() => {
      if (passeio.casa >= 39) { clearInterval(passeio.t); setTimeout(() => { passeio = null; desenhar3d(); }, 2500); return; }
      passeio.casa++; desenhar3d();
    }, 420);
    desenhar3d();
  }
  if (GRAVACAO) document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input, select, textarea')) return;
    const k = e.key.toLowerCase();
    if (k === 'h') document.documentElement.classList.toggle('gravacao');
    else if (k === 'p') passear();
    else if (k === 'escape' && passeio) passear();
  });
  const numero = k => { const v = parseFloat(BUSCA.get(k)); return Number.isFinite(v) ? v : undefined; };
  // Construções PC V2 (candidatas do GPT, teste): ?prediospremium usa models/buildings/premium/ no Premium do computador
  // Desde a v0.9.10 os prédios novos do GPT são o padrão no Premium do computador; ?prediosoriginais volta aos de antes.
  const PREDIOS_PREMIUM = !BUSCA.has('prediosoriginais');
  // Visual definitivo aprovado (v0.9.23): fundo acetinado V4 no tabuleiro (2D e 3D) e materiais 3D acetinados (só no
  // Premium do computador; perfis leves ficam como antes). O menu continua o de sempre (menu-por-do-sol.webp).
  // Diagnóstico, não precisa para jogar: ?texturav4=original volta ao fundo antigo; ?materiaisv4=0 aos materiais antigos.
  const TEXTURA_PREMIUM = BUSCA.get('texturav4') === 'original' ? null : 'img/cidade-v4-acetinado.webp';
  const FUNDO_TABULEIRO = TEXTURA_PREMIUM ? 'url(' + TEXTURA_PREMIUM + '),url(img/cidade.webp)' : 'url(img/cidade.webp)';
  const MATERIAIS_V4 = BUSCA.get('materiaisv4') !== '0';
  const FUNDO_MENU = 'url(img/menu-por-do-sol.webp)';
  const AJUSTE_PREMIUM = MAPA_PREMIUM ? { luz: BUSCA.get('luz') || undefined, tom: BUSCA.get('tom') || undefined, exposicao: numero('exposicao'), camera: numero('camera') } : {};
  // O tabuleiro 3D (js/tabuleiro3d.js + three.js) só é baixado quando a pessoa liga a visão 3D.
  const CHAVE_VISAO = 'recife-visao';
  let vista3d = null, abrindo3d = false, dadosRolando = false, destino = null, chegada = null;
  let passoAtual = null, levando = false, passoMs = 145, quemRola = 0;   // passo do roteiro sendo animado
  const VOO_MS = 700, SEGURA_CHEGADA = 1600;                // voo até a delegacia; tempo da câmera na casa de chegada
  const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Para onde a câmera 3D olha: dados rolando → peão andando → casa de chegada → visão geral
  function focoCamera() {
    if (passeio) return { modo: 'casa', casa: passeio.casa };   // modo de gravação: câmera passeando pelas casas
    // levado direto (voo até a delegacia): a câmera abre para a visão geral, que mostra o voo inteiro
    if (animando) return !passoAtual ? { modo: 'dados', jogador: quemRola } : passoAtual.tipo === 'andar' ? { modo: 'peao', jogador: passoAtual.jogador } : { modo: 'geral' };
    if (chegada && S.phase !== 'over' && chegada.quem === S.turn && !S.offer &&
      (S.phase === 'buy' || (S.auction && S.auction.tile === chegada.casa) || Date.now() < chegada.ate)) return { modo: 'casa', casa: chegada.casa };
    return { modo: 'geral' };
  }
  function info3d() {
    const posDe = j => posVisual && posVisual[j] !== undefined ? posVisual[j] : S.players[j].pos;
    return {
      jogadores: S.players.map((p, j) => ({ pos: posDe(j), dead: p.dead })),
      vez: S.turn, atual: posDe(S.turn), trilha, selecionado,
      owners: S.owners, levels: S.levels, mortgages: S.mortgages,
      eventoGrupo: S.event ? S.event.group : null, cores: CORES_JOG, personagens: S.players.map((_, j) => personagemDe(j)),
      dados: dadosTemp || S.dice, rolando: dadosRolando, destino, passoMs: rapido() ? 45 : passoMs,
      voando: levando && passoAtual ? passoAtual.jogador : null, vooMs: rapido() ? 200 : VOO_MS,
      camera: focoCamera(),
      // última casa de cada adversário desde a sua última jogada (anel no chão, na cor do jogador)
      marcas: Object.entries(ultimas).filter(([j, u]) => u.nova && +j !== EU).map(([j, u]) => ({ casa: u.casa, jogador: +j })),
    };
  }
  function desenhar3d() { if (vista3d && S) vista3d.desenhar(info3d()); }
  function pintarBotao3d() { $('visao3d').textContent = vista3d || abrindo3d ? 'Ver em 2D' : 'Ver em 3D'; }
  async function ligar3d() {
    if (vista3d || abrindo3d) return;
    abrindo3d = true; pintarBotao3d();
    const caixa = $('board3d');
    caixa.classList.remove('hidden'); $('board').classList.add('hidden');
    try {
      const teste = document.createElement('canvas');
      if (!(teste.getContext('webgl2') || teste.getContext('webgl'))) throw new Error('sem WebGL');
      const m = await import(new URL('js/tabuleiro3d.js' + (VERSAO ? '?v=' + VERSAO : ''), document.baseURI).href);
      const v = await m.criar(caixa, {
        NOMES, PROPS, CORES_GRUPO, ARTE, EMOJI, SIMBOLO, ESPECIAL,
        rotulo: i => ROTULO[i] || NOMES[i],
        aoTocarCasa: i => abrirFicha(i),
        cenario: CENARIO, ...AJUSTE_PREMIUM, qualidade: qualidadeEscolhida(), prediosPremium: PREDIOS_PREMIUM, texturaPremium: TEXTURA_PREMIUM, materiaisV4: MATERIAIS_V4,
      });
      if (!abrindo3d) { v.destruir(); return; }   // desligou enquanto carregava
      vista3d = v; desenhar3d();
      try { localStorage.setItem(CHAVE_VISAO, '3d'); } catch (e) { }
    } catch (e) {
      console.warn('Visão 3D indisponível:', e);
      avisar('Não foi possível abrir o 3D neste aparelho. Continuando em 2D.');
      desligar3d(); return;
    } finally { abrindo3d = false; pintarBotao3d(); }
  }
  function desligar3d() {
    abrindo3d = false;
    if (vista3d) { vista3d.destruir(); vista3d = null; }
    $('board3d').classList.add('hidden'); $('board').classList.remove('hidden');
    try { localStorage.setItem(CHAVE_VISAO, '2d'); } catch (e) { }
    pintarBotao3d(); pintarDados(animando);
  }
  const quer3d = () => { try { return localStorage.getItem(CHAVE_VISAO) === '3d'; } catch (e) { return false; } };
  // Qualidade do 3D: Automática (celular = equilibrada, computador = premium), Econômica, Equilibrada ou Premium.
  // Escolhida no menu e guardada no aparelho; ?qualidade=... no endereço vence (para testes).
  const CHAVE_QUALIDADE = 'recife-qualidade', QUALIDADES = ['economico', 'equilibrado', 'premium'];
  function qualidadeEscolhida() {
    const u = BUSCA.get('qualidade'); if (QUALIDADES.includes(u)) return u;
    try { const q = localStorage.getItem(CHAVE_QUALIDADE); return QUALIDADES.includes(q) ? q : undefined; } catch (e) { return undefined; }
  }
  $('qualidade').value = qualidadeEscolhida() || 'auto';
  $('qualidade').addEventListener('change', () => {
    const q = $('qualidade').value;
    try { if (QUALIDADES.includes(q)) localStorage.setItem(CHAVE_QUALIDADE, q); else localStorage.removeItem(CHAVE_QUALIDADE); } catch (e) { }
    if (vista3d) { desligar3d(); ligar3d(); }   // o 3D é refeito com a qualidade nova
  });
  // ?fps: medidor na tela para testar em aparelho real (FPS agora, média e mínimo dos últimos 10 s)
  if (BUSCA.has('fps')) {
    const m = document.createElement('div'); m.id = 'medidorFps'; m.setAttribute('aria-hidden', 'true'); m.title = 'Clique para mudar de canto';
    // começa no meio do topo (não cobre o Menu nem "Jogar dados"); cada clique leva ao próximo canto
    const CANTOS = ['n', 'ne', 'se', 'so', 'no']; m.dataset.canto = 'n';
    m.addEventListener('click', () => { m.dataset.canto = CANTOS[(CANTOS.indexOf(m.dataset.canto) + 1) % CANTOS.length]; });
    document.body.append(m);
    let quadros = 0, t0 = performance.now();
    const ultimos = [];
    const contar = agora => {
      quadros++;
      if (agora - t0 >= 1000) {
        const fps = Math.round(quadros * 1000 / (agora - t0)); quadros = 0; t0 = agora;
        ultimos.push(fps); if (ultimos.length > 10) ultimos.shift();
        const media = Math.round(ultimos.reduce((a, b) => a + b, 0) / ultimos.length), min = Math.min(...ultimos);
        const d = vista3d && vista3d.desempenho ? vista3d.desempenho() : null;
        m.textContent = 'FPS ' + fps + ' · média ' + media + ' · mínimo ' + min + ' (10 s)\n'
          + (vista3d ? '3D ' + vista3d.qualidade() + (d ? ' · ' + d.chamadas + ' chamadas · ' + Math.round(d.triangulos / 1000) + ' mil triângulos' : '') : '2D')
          + '\n' + innerWidth + '×' + innerHeight + ' · densidade ' + (devicePixelRatio || 1) + (d ? ' · resolução ' + d.pixel + 'x' : '') + (CENARIO ? ' · cenário ' + CENARIO : '');
      }
      requestAnimationFrame(contar);
    };
    requestAnimationFrame(contar);
  }

  // ---------- Multiplayer ----------
  // sala = null (partida contra bots) ou {papel: 'anfitriao' | 'convidado', codigo, ...}
  // O ANFITRIÃO aplica as regras e manda o estado para todos; o CONVIDADO só envia ações.
  let sala = null, conexao = null, esperando = false, pendente = null;
  const fila = [];                       // anfitrião: ações que chegaram durante a animação dos dados
  const ESPERA_DESCONECTADO = 25000;     // ms até um bot jogar no lugar de quem caiu
  const souConvidado = () => !!sala && sala.papel === 'convidado';
  const souAnfitriao = () => !!sala && sala.papel === 'anfitriao';
  const online = j => !sala || !sala.presenca || sala.presenca[j] !== false;

  const el = (tag, txt, cls) => { const e = document.createElement(tag); if (txt !== undefined) e.textContent = txt; if (cls) e.className = cls; return e; };
  const botao = (txt, fn, ativo = true, cls) => { const b = el('button', txt, cls); b.disabled = !ativo; b.onclick = fn; return b; };
  const d6 = () => 1 + Math.floor(Math.random() * 6);
  const dormir = ms => new Promise(r => setTimeout(r, ms));
  const rapido = () => S && S.players[R.quemJoga(S) ?? 0] && S.players[R.quemJoga(S) ?? 0].isBot && $('speed').value === 'fast';
  const vezLivre = () => S.turn === EU && R.quemJoga(S) === EU && !S.auction && !S.offer && !animando && !esperando && (S.phase === 'roll' || S.phase === 'end');

  function avisar(msg) {
    const a = $('aviso'); a.textContent = msg; a.classList.remove('hidden');
    clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.add('hidden'), 2600);
  }

  // ---------- Envio de ações ----------
  // Aplica uma ação neste aparelho (partida contra bots ou anfitrião). Devolve {ok, erro}.
  function aplicar(acao) {
    if (animando || !S) return { ok: false, erro: 'Aguarde a jogada terminar.' };
    if (acao.type === 'roll' && !acao.dice) acao.dice = [d6(), d6()];
    const r = R.aplicarAcao(S, acao);
    if (!r.ok) return r;
    if (souAnfitriao()) transmitir(r.estado);   // todos animam os dados ao mesmo tempo
    if (acao.type === 'roll') animarRolagem(r.estado);
    else { S = r.estado; depois(); }
    return r;
  }

  function enviar(acao) {
    if (!S) return false;
    if (souConvidado()) {
      if (esperando || animando) return false;
      esperando = conexao.enviar({ t: 'acao', acao });
      if (!esperando) avisar('Sem conexão com o anfitrião. Tentando reconectar…');
      atualizar();
      return esperando;
    }
    const r = aplicar(acao);
    if (!r.ok) {
      if (acao.player === EU) avisar(r.erro);
      else console.warn('Ação automática inválida', acao, r.erro);
    }
    return r.ok;
  }
  const minha = (type, extra) => enviar(Object.assign({ type, player: EU }, extra));

  function depois() {
    salvar(); atualizar();
    if (souAnfitriao()) { transmitir(S); processarFila(); }
    agendar();
  }

  // Ação segura caso um bot proponha algo inválido (evita travar a partida)
  function acaoReserva(id) {
    if (S.divida) return { type: 'pagarDivida', player: id };
    if (S.offer) return { type: 'respond', player: id, accept: false };
    if (S.auction) return { type: 'fold', player: id };
    if (S.phase === 'buy') return { type: 'auction', player: id };
    if (S.phase === 'roll') return { type: 'roll', player: id };
    return { type: 'endTurn', player: id };
  }

  // Faz os bots jogarem. No multiplayer, um bot também joga no lugar de quem
  // está desconectado há mais de ESPERA_DESCONECTADO.
  function agendar() {
    clearTimeout(timer);
    if (!S || animando || S.phase === 'over' || souConvidado()) return;
    const ator = R.quemJoga(S);
    if (ator === null) return;
    let atraso;
    if (S.players[ator].isBot) atraso = rapido() ? 180 : S.auction ? 380 : 650;
    else if (souAnfitriao() && ator !== EU && !online(ator)) atraso = Math.max(800, ESPERA_DESCONECTADO - (Date.now() - (sala.offlineDesde[ator] || Date.now())));
    else return;
    timer = setTimeout(() => {
      if (!S || animando || R.quemJoga(S) !== ator) return;
      if (!S.players[ator].isBot && online(ator)) return; // a pessoa voltou
      const a = Bots.decidir(S, ator);
      if (!a || !enviar(a)) enviar(acaoReserva(ator));
    }, atraso);
  }

  // Roteiro de movimentos da jogada (Gameplay V2 · Etapa 1). Estados de versões antigas só têm lastMove.
  function roteiro(novo) {
    if (Array.isArray(novo.passos)) return novo.passos;
    const m = novo.lastMove;
    return m ? [{ tipo: 'andar', jogador: m.player, de: m.from, casas: m.steps }] : [];
  }
  const fimDoPasso = p => p.tipo === 'andar' ? (p.de + p.casas) % 40 : p.para;
  // Em caminhadas longas o passo acelera: nenhuma jogada passa de ~1,6 s andando
  const duracaoPasso = casas => rapido() ? 45 : Math.max(80, Math.min(145, Math.round(1600 / Math.max(1, casas))));

  const som = nome => !!(window.Sons && window.Sons.tocar(nome));   // js/sons.js (sem arquivo de áudio)
  const falar = nome => !!(window.Locutor && window.Locutor.falar(nome));   // js/locutor.js (voz gravada)
  async function animarRolagem(novo) {
    animando = true; clearTimeout(timer);
    // Tudo vem da jogada recebida (novo): quem se moveu, de onde, quantas casas e para onde foi levado.
    // Sem movimento (tentativa na delegacia) o peão não refaz trilha nenhuma.
    const passos = roteiro(novo), quem = passos.length ? passos[0].jogador : novo.turn, fast = rapido();
    quemRola = quem;
    const presoAntes = !!(S.players[quem] && S.players[quem].preso);
    trilha = []; chegada = null; passoAtual = null; levando = false;
    if (passos.length && S.players[quem].pos !== passos[0].de) posVisual = { [quem]: passos[0].de };   // aparelho atrasado: parte do ponto certo
    destino = passos.length ? fimDoPasso(passos[0]) : null;
    atualizar();
    try {
      som('dado');
      if (vista3d) {
        // Dados 3D: giram, quicam e param exatamente nas faces sorteadas (novo.dice). Só depois o peão anda.
        await vista3d.lancar(novo.dice, reduzido() ? 0 : fast ? 800 : 1700);
      } else {
        for (let j = 0; j < (fast ? 4 : 9); j++) { dadosTemp = [d6(), d6()]; pintarDados(true); await dormir(fast ? 55 : 85); }
      }
      dadosTemp = novo.dice; pintarDados(false, novo.dice[0] + novo.dice[1]);
      $('guide').firstChild.textContent = novo.players[quem].name + ' tirou ' + novo.dice[0] + ' + ' + novo.dice[1] + ' = ' + (novo.dice[0] + novo.dice[1]) + '!';
      await dormir(fast ? 100 : 350);
      for (const passo of passos) {
        passoAtual = passo; destino = fimDoPasso(passo);
        if (passo.tipo === 'andar') {
          const ms = duracaoPasso(passo.casas);
          passoMs = ms; atualizarFaixa();
          const t0 = performance.now();
          for (let j = 1; j <= passo.casas; j++) {
            const pos = (passo.de + j) % 40;
            posVisual = { [passo.jogador]: pos }; trilha.push(pos);
            pintarPeoes(); som('passo');
            await dormir(Math.max(0, t0 + j * ms - performance.now()));   // aparelho lento: desconta o tempo de desenhar
          }
        } else {
          // Levado direto (delegacia; depois: viagens e cartas): no 3D o peão faz um voo em arco
          levando = true; atualizarFaixa();
          posVisual = { [passo.jogador]: passo.para }; trilha = [];
          pintarPeoes(); await dormir(fast ? 250 : reduzido() ? 300 : VOO_MS + 150);
          levando = false;
        }
      }
    } finally {
      animando = false; posVisual = null; trilha = []; dadosTemp = null; destino = null; passoAtual = null; levando = false; passoMs = 145;
      // Onde o jogador realmente parou (pode ser diferente do destino: "Vá preso", cartas, 3ª dupla)
      const p = novo.players[quem];
      chegada = { quem, casa: p.pos, estado: p.preso && !presoAntes ? 'preso' : p.preso ? 'parado' : 'chegou', ate: Date.now() + SEGURA_CHEGADA };
      if (chegada.estado === 'preso') som('preso');
      // Locutor: só o que aconteceu com você (os outros jogadores ficam no som)
      if (quem === EU && !p.dead) {
        if (passos.some(ps => ps.tipo === 'andar' && ps.de + ps.casas >= 40) && !p.preso) falar('partida');
        if (chegada.estado === 'preso') falar('preso');
        else if (!p.preso) falar('casa-' + p.pos);
        if (novo.extra && !p.preso) falar('dupla');
      }
      S = novo; selecionado = S.players[S.turn].pos;
      depois();
      setTimeout(desenhar3d, SEGURA_CHEGADA + 30);   // a câmera solta a casa de chegada e volta à visão geral
      if (pendente) { const p = pendente; pendente = null; receberEstado(p); }
    }
  }

  // ---------- Mesa (MAP EXPERIENCE · M1) ----------
  // O visual é do GPT (css/estilo.css, dentro de .mapa-jogo). Aqui só a parte funcional:
  // atributos de tela, janela contextual, ficha da casa, aviso curto e gavetas.
  function organizarMesa() {
    const g = $('game'), w = innerWidth, h = innerHeight;
    g.dataset.jogadores = S.players.length;
    g.dataset.orientacao = w > h ? 'paisagem' : 'retrato';
    g.dataset.tela = w >= 1024 ? 'pc' : w >= 700 ? 'tablet' : 'celular';
    g.dataset.visao = vista3d ? '3d' : '2d';
    // M2 · Computador: jogadores em volta do mapa (CSS do GPT: data-arranjo + data-lugar). Celular/tablet: faixa.
    const box = $('players'), n = S.players.length;
    const arranjo = MESA_PC.matches ? (n <= 4 ? 'cantos' : 'laterais') : 'faixa';
    box.dataset.arranjo = arranjo;
    const lugares = arranjo === 'cantos' ? LUGARES_CANTOS : arranjo === 'laterais' ? lugaresLaterais(n) : [];
    box.querySelectorAll('.player').forEach(e => { const l = lugares[+e.dataset.jogador]; if (l) e.dataset.lugar = l; else delete e.dataset.lugar; });
  }
  // Ordem das jogadas no sentido horário: canto de cima à esquerda, cima à direita, baixo à direita, baixo à esquerda
  const LUGARES_CANTOS = ['nw', 'ne', 'se', 'sw'];
  // 5 a 8: começa em cima à esquerda, desce pela direita e sobe pela esquerda (metade de cada lado)
  function lugaresLaterais(n) {
    const dir = Math.floor(n / 2), esq = n - dir, l = ['w1'];
    for (let k = 1; k <= dir; k++) l.push('e' + k);
    for (let k = esq; k >= 2; k--) l.push('w' + k);
    return l;
  }
  // Mesmo limite do CSS (css/estilo.css: min-width 1024 e min-height 550)
  const MESA_PC = matchMedia('(min-width: 1024px) and (min-height: 550px)');
  // Onde está uma casa na tela (2D ou 3D)
  function casaNaTelaXY(i) {
    if (vista3d && vista3d.casaNaTela) { const [x, y] = vista3d.casaNaTela(i); if (Number.isFinite(x)) return { x, y }; }
    const c = casas[i]; if (!c || !c.el.offsetParent) return null;
    const r = c.el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  // Janela de decisão e ficha ficam do lado oposto ao da casa ativa (no celular em pé: embaixo ou em cima)
  function ladoLivre(i) {
    const p = i === undefined || i === null ? null : casaNaTelaXY(i), r = $('mesa').getBoundingClientRect();
    if (!p) return 'direita';
    // Celular em pé: a janela fica embaixo; se a casa estiver na metade de baixo, vai para cima
    if (innerWidth < 700 && innerHeight > innerWidth) { const t = document.querySelector('.mesa-tabuleiro').getBoundingClientRect(); return p.y > t.top + t.height / 2 ? 'cima' : 'baixo'; }
    return p.x > r.left + r.width / 2 ? 'esquerda' : 'direita';
  }
  function posicionarJanela() {
    const j = $('janelaDecisao'), aberta = !$('decisao').classList.contains('hidden');
    j.classList.toggle('hidden', !aberta);
    if (!aberta) { janelaVista = ''; return; }
    j.dataset.lado = ladoLivre(S.players[S.turn].pos); marcarTopoTabuleiro(j);
    // Decisão nova: rola a janela até os botões, para não precisar procurar (a arte fica por cima)
    const painel = [...$('decisao').children].find(e => !e.classList.contains('hidden'));
    const chave = (S.n || 0) + ':' + S.turn + ':' + (painel ? painel.id : '');
    if (chave === janelaVista || !painel) return;
    janelaVista = chave;
    const botoes = painel.querySelector('.decisao-botoes') || painel.querySelector('button:not(:disabled)');
    if (!botoes) return;
    const rolar = () => {
      if (janelaVista !== chave) return;
      const jr = j.getBoundingClientRect(), br = botoes.getBoundingClientRect();
      if (br.bottom > jr.bottom) j.scrollTop += br.bottom - jr.bottom + 8;
    };
    rolar();
    // a arte da casa pode carregar depois e empurrar os botões para baixo
    painel.querySelectorAll('img').forEach(im => { if (!im.complete) im.addEventListener('load', rolar, { once: true }); });
  }
  // Altura do topo do tabuleiro dentro da mesa (a janela "cima" começa ali, sem cobrir o HUD)
  function marcarTopoTabuleiro(el) {
    const pai = el.offsetParent, w = document.querySelector('.mesa-tabuleiro');
    if (!pai || !w) return;
    el.style.setProperty('--janela-topo', Math.round(w.getBoundingClientRect().top - pai.getBoundingClientRect().top + 4) + 'px');
  }
  let janelaVista = '';
  function abrirFicha(i) {
    selecionado = i; atualizarDetalhe(); atualizarGestao();
    const f = $('fichaCasa'); f.dataset.lado = ladoLivre(i); f.dataset.casa = i; f.classList.remove('hidden'); marcarTopoTabuleiro(f);
  }
  const fecharFicha = () => $('fichaCasa').classList.add('hidden');
  // Aviso curto: mostra a mensagem nova da jogada e some sozinho
  let avisoVisto = '', avisoTimer = null;
  function mostrarAviso(texto) {
    if (texto === avisoVisto) return;
    avisoVisto = texto; clearTimeout(avisoTimer);
    $('message').textContent = texto || '';
    if (texto) avisoTimer = setTimeout(() => { $('message').textContent = ''; }, 4000);
  }
  // Gavetas: uma aberta por vez
  const GAVETAS = ['gavetaImoveis', 'gavetaCartas', 'gavetaNegociar', 'gavetaHistorico', 'gavetaMenu'];
  function abrirGaveta(id) {
    const ja = !$(id).classList.contains('hidden');
    fecharGavetas();
    if (ja) return;
    $(id).classList.remove('hidden'); $('fundoGaveta').classList.remove('hidden');
    document.querySelectorAll('[data-gaveta="' + id + '"]').forEach(b => b.setAttribute('aria-expanded', 'true'));
    const t = $(id).querySelector('.gaveta-titulo'); if (t) t.focus({ preventScroll: true });
  }
  function fecharGavetas() {
    GAVETAS.forEach(g => $(g).classList.add('hidden'));
    $('fundoGaveta').classList.add('hidden');
    document.querySelectorAll('[data-gaveta]').forEach(b => b.setAttribute('aria-expanded', 'false'));
  }

  // ---------- Saldos, pagamentos e últimas jogadas (Gameplay V2 · Etapa 3) ----------
  // Tudo aqui só olha a diferença entre o estado anterior e o novo: vale igual no anfitrião e nos convidados,
  // em todos os modos, e não muda nenhuma regra.
  let visto = null;                 // último estado já comparado
  const saldos = {};                // jogador -> animação do saldo em andamento
  let ultimas = {};                 // jogador -> {casa, feitos: [...], nova}
  let pagamentoVisto = '';

  // Dinheiro nos cartões dos jogadores: no celular em pé o cartão é estreito, então abrevia
  // (R$ 1,55 mi / R$ 950 mil). O valor completo fica no title do cartão e na gaveta de imóveis.
  const celularEmPe = matchMedia('(max-width:700px) and (orientation:portrait)');
  // Abaixo de 1440 px os cartões também são estreitos: cantos/laterais do computador (coluna de 138 a 220 px),
  // coluna do celular deitado e faixa do tablet
  const cartaoEstreito = () => celularEmPe.matches || innerWidth < 1440;
  const fmtCartao = (v, semRS = false) => {
    if (!cartaoEstreito()) return fmt(v);
    const a = Math.abs(v), sinal = v < 0 ? '-' : '', rs = semRS ? '' : 'R$ ';
    if (a >= 1000) return sinal + rs + (Math.floor(a / 10) / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' mi';
    return sinal + rs + Math.round(a).toLocaleString('pt-BR') + ' mil';
  };
  // Saldo na coluna estreita do celular deitado: a moeda já diz que é dinheiro, então sai o "R$"
  const fmtSaldo = v => fmtCartao(v, celularDeitado.matches);
  const celularDeitado = matchMedia('(orientation:landscape) and (max-height:550px) and (max-width:1023px)');
  let estreitoAntes = null;
  const revisarCartoes = () => { const e = cartaoEstreito(); if (e !== estreitoAntes) { estreitoAntes = e; if (S && cartoes.length) atualizarJogadores(); } };
  celularEmPe.addEventListener('change', revisarCartoes); celularDeitado.addEventListener('change', () => { if (S && cartoes.length) atualizarJogadores(); }); MESA_PC.addEventListener('change', revisarCartoes);
  addEventListener('resize', revisarCartoes);

  // Saldo contado aos poucos (em degraus) até o valor novo; com movimento reduzido, vai direto
  function contarSaldo(j, de, para) {
    const c = cartoes[j]; if (!c) return;
    pararSaldo(j);
    const dif = para - de, sentido = dif > 0 ? 'sobe' : 'desce';
    const delta = el('span', (dif > 0 ? '+' : '−') + fmtCartao(Math.abs(dif)), 'saldo-delta'); delta.dataset.sentido = sentido;
    c.e.dataset.saldo = sentido; c.saldo.after(delta);
    const fim = () => { c.saldo.textContent = fmtSaldo(S.players[j].dead ? 0 : S.players[j].cash); };
    if (reduzido()) { fim(); saldos[j] = { t: setTimeout(() => pararSaldo(j), 1800), delta, v: para }; return; }
    const degraus = Math.min(12, Math.max(4, Math.round(Math.abs(dif) / 25))), ms = 650;
    let k = 0;
    const passo = () => {
      k++;
      const v = k >= degraus ? para : Math.round((de + dif * k / degraus) / 10) * 10;
      c.saldo.textContent = fmtSaldo(v); saldos[j].v = v;
      if (k < degraus) saldos[j].t = setTimeout(passo, ms / degraus);
      else { fim(); saldos[j].t = setTimeout(() => pararSaldo(j), 1200); }
    };
    saldos[j] = { t: setTimeout(passo, ms / degraus), delta, v: de };
  }
  function pararSaldo(j) {
    const a = saldos[j]; if (!a) return;
    clearTimeout(a.t); a.delta.remove(); delete saldos[j];
    const c = cartoes[j]; if (c) { delete c.e.dataset.saldo; if (S.players[j]) c.saldo.textContent = S.players[j].dead ? 'Faliu' : fmtSaldo(S.players[j].cash); }
  }

  // Moeda voando de um ponto a outro da tela (jogador ↔ jogador, ou jogador ↔ banco/casa do tabuleiro)
  function centroDe(alvo) {
    let r = null;
    if (alvo && alvo.jogador !== undefined && cartoes[alvo.jogador]) r = cartoes[alvo.jogador].e.getBoundingClientRect();
    else if (alvo && alvo.casa !== undefined) {
      if (vista3d && vista3d.casaNaTela) { const [x, y] = vista3d.casaNaTela(alvo.casa); if (Number.isFinite(x)) return { x, y }; }
      if (casas[alvo.casa] && casas[alvo.casa].el.offsetParent) r = casas[alvo.casa].el.getBoundingClientRect();
    }
    if (!r || !r.width) r = document.querySelector('.board-wrap').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  function moeda(de, para, valor, tipo) {
    if (reduzido() || !valor) return;
    const a = centroDe(de), b = centroDe(para);
    if (Math.hypot(b.x - a.x, b.y - a.y) < 8) return;
    const m = el('div', undefined, 'moeda-voando'); m.dataset.tipo = tipo;
    const icone = el('span', undefined, 'moeda-icone studio-effect-icon'); icone.dataset.efeito = 'moeda';   // símbolo do estúdio (SVG no CSS)
    m.append(icone, el('span', fmt(valor), 'moeda-valor'));
    $('efeitos').append(m);
    const meio = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 40 };
    const anim = m.animate([
      { transform: `translate(${a.x}px,${a.y}px) translate(-50%,-50%) scale(.7)`, opacity: 0 },
      { transform: `translate(${a.x}px,${a.y}px) translate(-50%,-50%) scale(1)`, opacity: 1, offset: 0.12 },
      { transform: `translate(${meio.x}px,${meio.y}px) translate(-50%,-50%) scale(1.1)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${b.x}px,${b.y}px) translate(-50%,-50%) scale(.8)`, opacity: 0 }
    ], { duration: 900, easing: 'ease-in-out' });
    anim.onfinish = anim.oncancel = () => m.remove();
  }

  function observarMudancas() {
    const antes = visto; visto = S;
    if (!antes || antes === S || antes.players.length !== S.players.length) { if (!antes) { ultimas = {}; pagamentoVisto = ''; if (window.Locutor) Locutor.preparar(); if (!S.n) falar('inicio'); } return; }
    // 1) Saldos que mudaram
    S.players.forEach((p, j) => { const a = antes.players[j].cash; if (a !== p.cash && !p.dead) contarSaldo(j, saldos[j] ? saldos[j].v : a, p.cash); });
    // 2) Moedas: pagamento na casa, compra, leilão e obra
    const pg = S.pagamento, chave = pg ? [S.round, S.turn, S.n].join(':') : '';
    const novoPg = pg && JSON.stringify(pg) !== JSON.stringify(antes.pagamento);
    if (novoPg && chave !== pagamentoVisto) {
      pagamentoVisto = chave;
      som(pg.tipo === 'sorte' ? 'carta' : pg.tipo === 'reves' ? 'reves' : pg.para === EU ? 'moeda' : 'pagar');
      if (pg.tipo === 'sorte' && pg.para === EU) falar('deubom');
      else if (pg.tipo === 'reves' && pg.de === EU) falar('aperreio');
      else if (pg.tipo === 'aluguel' && pg.de === EU) falar('aluguel');
      else if (pg.tipo === 'aluguel' && pg.para === EU) falar('recebeu');
      if (pg.tipo === 'aluguel') moeda({ jogador: pg.de }, { jogador: pg.para }, pg.valor, 'aluguel');
      else if (pg.tipo === 'sorte') moeda({ casa: pg.casa }, { jogador: pg.para }, pg.valor, 'sorte');
      else moeda({ jogador: pg.de }, { casa: pg.casa }, pg.valor, pg.tipo);
    }
    const feitos = [];
    for (let i = 0; i < 40; i++) {
      const dono = S.owners[i];
      if (dono !== undefined && antes.owners[i] !== dono) {
        const pagou = antes.players[dono].cash - S.players[dono].cash;
        if (pagou > 0 && antes.players.some((q, k) => k !== dono && q.cash < S.players[k].cash) === false) moeda({ jogador: dono }, { casa: i }, pagou, antes.auction ? 'leilao' : 'compra');
        feitos.push({ j: dono, t: (antes.auction ? 'arrematou ' : 'comprou ') + NOMES[i] });
        som('compra');
        if (dono === EU) falar(antes.auction ? 'arremate' : 'compra');
      }
      if ((S.levels[i] || 0) > (antes.levels[i] || 0) && dono !== undefined) {
        moeda({ jogador: dono }, { casa: i }, PROPS[i].cost, 'obra');
        feitos.push({ j: dono, t: 'construiu ' + ESTAGIOS[S.levels[i]] });
        som('obra');
        if (dono === EU) falar(S.levels[i] >= ESTAGIOS.length - 1 ? 'complexo' : 'obra');
      }
      if (S.mortgages[i] && !antes.mortgages[i] && dono !== undefined) { feitos.push({ j: dono, t: 'hipotecou ' + NOMES[i] }); som('hipoteca'); if (dono === EU) falar('hipoteca'); }
    }
    if (novoPg && pg.tipo === 'aluguel') feitos.push({ j: pg.de, t: 'pagou ' + fmt(pg.valor) + ' de aluguel' });
    else if (novoPg && pg.tipo === 'sorte') feitos.push({ j: pg.para, t: 'ganhou ' + fmt(pg.valor) });
    else if (novoPg) feitos.push({ j: pg.de, t: 'pagou ' + fmt(pg.valor) });
    // Sua vez começou / faltou dinheiro para você
    const vezNova = S.phase !== 'over' && S.turn !== antes.turn && !S.players[S.turn].dead;
    if (S.phase !== 'over' && S.turn === EU && S.players[EU] && !S.players[EU].isBot && (antes.turn !== EU || antes.phase === 'over') && R.quemJoga(S) === EU) { som('vez'); falar('vez'); }
    else if (vezNova && S.turn !== EU && (!S.players[S.turn].isBot || $('speed').value !== 'fast')) falar('vez-' + personagemDe(S.turn));
    if (S.divida && S.divida.jogador === EU && !antes.divida) { som('alerta'); falar('faltou'); }
    if (S.auction && !antes.auction) falar('leilao');
    if (S.players[EU] && antes.players[EU].preso && !S.players[EU].preso && !S.players[EU].dead) falar('solto');
    if (S.players.some((q, k) => q.dead && !antes.players[k].dead)) falar('faliu');
    if (S.limit && S.round !== antes.round && S.round === S.limit && S.phase !== 'over') falar('ultima');
    // 3) Última jogada de cada um: onde parou e o que fez
    const quem = S.turn, p = S.players[quem];
    if (S.ultimaAcao === 'roll' && S.n !== antes.n) {
      ultimas[quem] = { casa: p.pos, feitos: [], nova: true };
      if (quem === EU) Object.values(ultimas).forEach(u => { u.nova = false; });   // você jogou: as marcas dos outros já foram vistas
      ultimas[quem].nova = quem !== EU;
    }
    feitos.forEach(f => { const u = ultimas[f.j]; if (u && !u.feitos.includes(f.t)) u.feitos.push(f.t); });
    atualizarJogadores(); marcarUltimas(); desenhar3d();
  }
  // Casas onde os adversários pararam desde a sua última jogada (.ultima-jogada, data-jogadores, --cor-jogador)
  function marcarUltimas() {
    const por = {};
    Object.entries(ultimas).forEach(([j, u]) => { if (u.nova && +j !== EU) (por[u.casa] = por[u.casa] || []).push(+j); });
    casas.forEach((c, i) => {
      const js = por[i];
      c.el.classList.toggle('ultima-jogada', !!js);
      if (js) { c.el.dataset.jogadores = js.join(' '); c.el.style.setProperty('--cor-jogador', CORES_JOG[js[js.length - 1]]); }
      else { delete c.el.dataset.jogadores; c.el.style.removeProperty('--cor-jogador'); }
    });
  }

  // ---------- Faltou dinheiro (Turbo) ----------
  function atualizarDivida() {
    const box = $('divida'), d = S.divida;
    const mostrar = !animando && !!d && d.jogador === EU && R.quemJoga(S) === EU;
    box.classList.toggle('hidden', !mostrar);
    if (!mostrar) return;
    const me = S.players[EU], falta = Math.max(0, d.valor - me.cash);
    const motivo = d.pagamento.tipo === 'aluguel' ? 'Aluguel para ' + S.players[d.credor].name + ' em ' + NOMES[d.pagamento.casa]
      : d.pagamento.tipo === 'taxa' ? 'Taxa (' + NOMES[d.pagamento.casa] + ')' : d.pagamento.nome || 'Pagamento';
    $('dividaInfo').replaceChildren(el('strong', 'Faltou dinheiro', 'decisao-casa'), el('p', motivo + ': ' + fmt(d.valor), 'divida-motivo'),
      el('p', 'Seu saldo: ' + fmt(me.cash) + (falta ? ' · faltam ' + fmt(falta) : ' · já dá para pagar'), 'divida-falta'));
    const ops = $('dividaOpcoes'); ops.replaceChildren();
    if (falta) R.IDS.filter(k => S.owners[k] === EU).forEach(k => {
      if (R.podeVender(S, k, EU)) { const b = botao('Vender obra em ' + NOMES[k] + ' (+' + fmt(PROPS[k].cost / 2) + ')', () => minha('sell', { tile: k }), true, 'divida-opcao'); b.dataset.acao = 'vender'; b.dataset.casa = k; ops.append(b); }
      else if (R.podeHipotecar(S, k, EU)) { const b = botao('Hipotecar ' + NOMES[k] + ' (+' + fmt(PROPS[k].price / 2) + ')', () => minha('mortgage', { tile: k }), true, 'divida-opcao'); b.dataset.acao = 'hipotecar'; b.dataset.casa = k; ops.append(b); }
    });
    $('pagarDivida').textContent = falta ? 'Pagar ' + fmt(d.valor) + ' (o banco vende o que faltar)' : 'Pagar ' + fmt(d.valor);
    $('dividaStatus').textContent = falta ? 'Escolha o que hipotecar ou vender. Se o tempo acabar, o banco escolhe por você.' : '';
  }

  // ---------- Cronômetro do Turbo (Gameplay V2 · Etapa 3) ----------
  // Quem roda as regras (anfitrião, ou este aparelho contra bots) conta o tempo e faz a ação segura quando zera.
  // Convidados só mostram o tempo que o anfitrião mandou. Bots jogam sozinhos, sem cronômetro.
  const PRAZOS = { jogar: 20000, comprar: 20000, lance: 12000, proposta: 20000, pagar: 20000, decidir: 20000, encerrar: 1500 };
  const ROTULO_RELOGIO = { jogar: 'Jogar', comprar: 'Comprar?', lance: 'Lance', proposta: 'Responder', pagar: 'Pagar', decidir: 'Decidir', encerrar: 'Encerrando' };
  let relogio = null, relogioTimer = null, relogioTique = null;

  // Ainda há o que decidir no fim da jogada? (no Turbo: construir no imóvel onde parou)
  function temDecisao(quem) {
    if (S.players[quem].dead || S.extra) return false;
    return S.obra !== null && S.obra !== undefined && !R.motivoSemObra(S, S.obra, quem);
  }
  function faseDoRelogio() {
    if (!S || S.mode !== 'turbo' || S.phase === 'over' || animando) return null;
    const quem = R.quemJoga(S);
    if (quem === null || quem === undefined || S.players[quem].isBot) return null;
    const fase = S.offer ? 'proposta' : S.auction ? 'lance' : S.divida ? 'pagar' : S.phase === 'roll' ? 'jogar' : S.phase === 'buy' ? 'comprar' : S.phase === 'end' ? (temDecisao(quem) ? 'decidir' : 'encerrar') : null;
    if (!fase) return null;
    const chave = [S.round, S.turn, S.doubles, fase, quem, S.auction ? S.auction.bid + '/' + S.auction.winner : '', S.offer ? S.n : '', fase === 'decidir' ? S.obra : ''].join(':');
    return { fase, quem, chave };
  }
  function armarRelogio() {
    if (souConvidado()) { mostrarRelogio(); return; }
    clearTimeout(relogioTimer);
    const f = faseDoRelogio();
    if (!f) { if (relogio) { relogio = null; enviarRelogio(); } mostrarRelogio(); return; }
    if (!relogio || relogio.chave !== f.chave) {
      // fim automático: um pouco mais de tempo quando houve pagamento, para ler o resumo
      const total = f.fase === 'encerrar' && S.pagamento ? 2500 : PRAZOS[f.fase];
      relogio = { chave: f.chave, fase: f.fase, quem: f.quem, total, ate: Date.now() + total };
      enviarRelogio();
    }
    relogioTimer = setTimeout(estourou, Math.max(0, relogio.ate - Date.now()));
    mostrarRelogio();
  }
  function estourou() {
    const f = faseDoRelogio();
    if (!relogio || !f || f.chave !== relogio.chave) { armarRelogio(); return; }
    if (Date.now() < relogio.ate - 30) { armarRelogio(); return; }
    const q = relogio.quem, a = f.fase === 'jogar' ? { type: 'roll', player: q } : f.fase === 'comprar' ? { type: 'auction', player: q }
      : f.fase === 'lance' ? { type: 'fold', player: q } : f.fase === 'proposta' ? { type: 'respond', player: q, accept: false }
      : f.fase === 'pagar' ? { type: 'pagarDivida', player: q } : { type: 'endTurn', player: q };
    relogio = null;
    if (!enviar(a)) enviar(acaoReserva(q));
  }
  function enviarRelogio() {
    if (!souAnfitriao()) return;
    const m = relogio ? { t: 'relogio', chave: relogio.chave, fase: relogio.fase, quem: relogio.quem, total: relogio.total, restante: Math.max(0, relogio.ate - Date.now()) } : { t: 'relogio', nada: true };
    sala.conns.forEach(c => { if (c) conexao.enviar(c, m); });
  }
  function receberRelogio(m) {
    relogio = m.nada ? null : { chave: m.chave, fase: m.fase, quem: m.quem, total: m.total, ate: Date.now() + m.restante };
    mostrarRelogio();
  }
  function mostrarRelogio() {
    const box = $('relogio'); if (!box) return;
    const ver = !!relogio && !!S && S.phase !== 'over' && !animando;
    box.classList.toggle('hidden', !ver);
    clearInterval(relogioTique);
    if (!ver) return;
    const pintar = () => {
      if (!relogio) { box.classList.add('hidden'); clearInterval(relogioTique); return; }
      const resta = Math.max(0, relogio.ate - Date.now()), seg = Math.ceil(resta / 1000), meu = relogio.quem === EU;
      box.dataset.fase = relogio.fase; box.dataset.meu = meu ? 'true' : 'false';
      box.dataset.urgente = relogio.fase !== 'encerrar' && resta <= 5000 ? 'true' : 'false';
      if (meu && box.dataset.urgente === 'true' && !relogio.avisou) { relogio.avisou = true; falar('tempo'); }
      box.style.setProperty('--resta', (resta / relogio.total).toFixed(3));
      $('relogioTexto').textContent = relogio.fase === 'encerrar' ? 'Encerrando…' : (meu ? ROTULO_RELOGIO[relogio.fase] : S.players[relogio.quem].name) + ' · ' + seg + ' s';
      $('relogioBarra').style.transform = 'scaleX(' + (resta / relogio.total).toFixed(3) + ')';
    };
    pintar(); relogioTique = setInterval(pintar, 200);
  }

  // ---------- Salvar / continuar ----------
  // Só quem roda as regras salva (partida contra bots ou anfitrião).
  // O anfitrião também guarda o código da sala e as "senhas" de cada amigo para reabrir a mesma sala.
  function salvar() {
    if (animando || !S || souConvidado()) return;
    try {
      if (S.phase === 'over') { localStorage.removeItem(CHAVE_SAVE); localStorage.removeItem(CHAVE_ANFITRIAO); return; }
      localStorage.setItem(CHAVE_SAVE, JSON.stringify(S));
      if (souAnfitriao()) localStorage.setItem(CHAVE_ANFITRIAO, JSON.stringify({ codigo: sala.codigo, tokens: sala.tokens, n: S.n }));
      else localStorage.removeItem(CHAVE_ANFITRIAO);
    } catch (e) { /* modo anônimo ou sem espaço: segue sem salvar */ }
  }
  function lerSave() {
    try {
      const s = JSON.parse(localStorage.getItem(CHAVE_SAVE));
      if (s && ['0.4.5', '0.5'].includes(s.versao) && Array.isArray(s.players) && s.players.length >= 2 && s.phase !== 'over') {
        const a = JSON.parse(localStorage.getItem(CHAVE_ANFITRIAO) || 'null');
        return { estado: s, anfitriao: a && a.n === s.n ? a : null };
      }
    } catch (e) { }
    return null;
  }
  const lerConvidado = () => { try { return JSON.parse(localStorage.getItem(CHAVE_CONVIDADO) || 'null'); } catch (e) { return null; } };

  // ---------- Tabuleiro (criado uma vez) ----------
  function criarTabuleiro() {
    const b = $('board'); b.replaceChildren(); casas.length = 0;
    const centro = el('div', undefined, 'center');
    centro.style.backgroundImage = 'linear-gradient(#052c4310,#052c4330),' + FUNDO_TABULEIRO;
    const logo = el('img'); logo.src = 'img/logo.webp'; logo.alt = '';
    const dados = el('div'); dados.id = 'dice';
    centro.append(logo, dados); b.append(centro);

    NOMES.forEach((nome, i) => {
      const t = el('div', undefined, 'tile');
      const x = i <= 10 ? 11 - i : i <= 20 ? 1 : i <= 30 ? i - 19 : 11;
      const y = i <= 10 ? 11 : i <= 20 ? 21 - i : i <= 30 ? 1 : i - 29;
      t.style.gridColumn = x; t.style.gridRow = y;
      t.style.borderTopColor = PROPS[i] ? CORES_GRUPO[PROPS[i].group] : '#e1c27a';
      const semArte = antes => {
        t.classList.add('sem-arte'); t.insertBefore(el('span', EMOJI[i], 'emoji'), antes || null);
        t.style.background = 'linear-gradient(160deg,#fff8e6 35%,' + CORES_GRUPO[PROPS[i].group] + '66)';
      };
      if (ARTE[i]) {
        const im = el('img', undefined, 'tile-art'); im.src = ARTE[i]; im.alt = ''; im.loading = 'lazy'; t.append(im);
        if (EMOJI[i]) im.onerror = () => { semArte(im); im.remove(); };   // arquivo faltando: volta o emoji
      }
      else if (EMOJI[i]) semArte();
      const rot = el('span', (ROTULO[i] || nome).replace(/\u00ad/g, ''), 'nome'); rot.dataset.hifen = ROTULO[i] || nome; t.append(rot);
      let preco = null;
      if (PROPS[i]) { preco = el('small'); t.append(preco); }
      if (SIMBOLO[i]) {
        const sim = el('span', undefined, 'symbol'); t.append(sim);
        if (ESPECIAL[i]) {
          const im = el('img'); im.src = ESPECIAL[i]; im.alt = ''; sim.append(im);
          im.onerror = () => { sim.textContent = SIMBOLO[i]; };   // arquivo faltando: volta o emoji
        } else sim.textContent = SIMBOLO[i];
      }
      const peoes = el('div', undefined, 'tokens'); t.append(peoes);
      t.title = nome + (PROPS[i] ? ' — ' + fmt(PROPS[i].price) : '');
      t.onclick = () => abrirFicha(i);
      b.append(t);
      casas.push({ el: t, preco, peoes });
    });
    new ResizeObserver(() => ajustarNomes()).observe(b);
  }

  // Nomes das casas no 2D sem quebrar no meio da palavra: cada palavra cabe inteira numa linha, no máximo
  // 2 linhas. Só reduz a letra (variável --nome-escala, de 1 até 0,7; menor que isso, volta o hífen combinado), nunca aumenta; o CSS do GPT pode mudar a base.
  const medidor = document.createElement('canvas').getContext('2d');
  function ajustarNomes() {
    for (const { el: t } of casas) {
      const n = t.querySelector('.nome');
      if (!n) continue;
      const inteiro = n.dataset.hifen.replace(/\u00ad/g, '');
      if (n.textContent !== inteiro) n.textContent = inteiro;
      n.style.setProperty('--nome-escala', '1');
      const largura = n.clientWidth;
      if (!largura) continue;   // tabuleiro escondido (visão 3D): ajusta quando aparecer
      const cs = getComputedStyle(n), fonte = parseFloat(cs.fontSize);
      medidor.font = cs.fontWeight + ' ' + fonte + 'px ' + cs.fontFamily;
      const palavras = n.textContent.replace(/\u00ad/g, '').split(' '), w = palavras.map(p => medidor.measureText(p).width), espaco = medidor.measureText(' ').width;
      const linhas = esc => { let k = 1, atual = 0; w.forEach(x => { const l = atual ? atual + espaco * esc + x * esc : x * esc; if (l > largura - 1 && atual) { k++; atual = x * esc; } else atual = l; }); return k; };
      let esc = Math.min(1, (largura - 1) / Math.max(...w));
      while (esc > 0.7 && linhas(esc) > 2) esc -= 0.02;
      esc = Math.max(0.7, esc);
      // tabuleiro pequeno demais até com a letra a 70%: volta o hífen combinado (Encruzi-lhada) em vez de cortar
      if (Math.max(...w) * esc > largura - 1) {
        if (n.dataset.hifen.includes('\u00ad')) n.textContent = n.dataset.hifen;
        else esc = Math.max(0.5, (largura - 1) / Math.max(...w));   // sem ponto de hífen: encolhe mais para não cortar
      }
      n.style.setProperty('--nome-escala', esc.toFixed(3));
      n.dataset.linhas = linhas(esc);
    }
  }

  function pintarDados(rolando, total) {
    dadosRolando = !!rolando;
    const d = $('dice'); if (!d) return;
    d.replaceChildren(); d.classList.toggle('rolling', rolando);
    for (const n of (dadosTemp || S.dice)) {
      const f = el('span', String.fromCodePoint(0x267f + n), 'die'); f.setAttribute('aria-label', 'Dado ' + n); d.append(f);
    }
    const soma = total || (!animando && S.last);
    if (!rolando && soma) d.append(el('b', '= ' + soma));
    desenhar3d();
  }

  function pintarPeoes() {
    const posDe = j => posVisual && posVisual[j] !== undefined ? posVisual[j] : S.players[j].pos;
    const atual = posDe(S.turn);
    casas.forEach((c, i) => {
      c.el.classList.toggle('current-tile', i === atual);
      // casa de destino enquanto o peão anda (contorno provisório; o GPT pode estilizar .destino-alvo)
      const alvo = animando && destino !== null && i === destino;
      c.el.classList.toggle('destino-alvo', alvo);
      c.el.style.outline = alvo ? '3px dashed #ffca28' : ''; c.el.style.outlineOffset = alvo ? '-4px' : '';
      c.el.classList.toggle('trail', trilha.includes(i));
      c.peoes.replaceChildren();
      S.players.forEach((p, j) => {
        if (p.dead || posDe(j) !== i) return;
        const k = el('span', undefined, 'token' + (j === S.turn ? ' turn-token' : ''));
        k.style.background = CORES_JOG[j]; k.title = p.name; c.peoes.append(k);
      });
    });
    desenhar3d();
  }

  // ---------- Atualização da tela ----------
  function atualizar() {
    if (!S) return;
    casas.forEach((c, i) => {
      const dono = S.owners[i];
      c.el.style.boxShadow = dono !== undefined ? 'inset 0 0 0 3px ' + CORES_JOG[dono] : '';
      if (c.preco) c.preco.textContent = S.mortgages[i] ? 'Hipoteca' : S.levels[i] ? ESTAGIOS[S.levels[i]] : PROPS[i].price + ' mil';
      c.el.classList.toggle('evento', !!(S.event && PROPS[i] && PROPS[i].group === S.event.group));
    });
    pintarPeoes();
    pintarDados(animando);
    $('round').textContent = 'Rodada ' + Math.min(S.round, S.limit) + '/' + S.limit + (sala ? ' • Sala ' + sala.codigo + (souConvidado() && !sala.conectado ? ' • 📴 reconectando…' : '') : '');
    atualizarJogadores();
    atualizarGuia();
    mostrarAviso(S.message);
    $('log').replaceChildren(...S.log.slice(0, 30).map(t => el('p', t)));
    atualizarBotoes();
    atualizarCompra();
    atualizarObra();
    atualizarResumo();
    atualizarDivida();
    atualizarProposta();
    atualizarLeilao();
    atualizarFim();
    $('decisao').classList.toggle('hidden', ['purchase', 'obra', 'divida', 'resumoCasa', 'auction', 'offer'].every(id => $(id).classList.contains('hidden')));
    posicionarJanela();
    organizarMesa();
    const cartas = S.players[EU].hand.length;
    $('contCartas').textContent = cartas ? '(' + cartas + ')' : '';
    if (!animando) observarMudancas();
    armarRelogio();
    marcarObrasNovas();
    atualizarFaixa();
    atualizarDetalhe();
    $('event').textContent = S.event ? 'Evento: ' + S.event.name + ' · aluguel x' + S.event.factor + ' em ' + R.doGrupo(S.event.group).map(k => NOMES[k]).join(', ') + ' (casas piscando)' : '';

    // Painéis com formulários só são recriados quando algo relevante muda,
    // para não apagar o que você está escolhendo.
    const me = S.players[EU];
    const nova = JSON.stringify([S.turn, S.phase, !!S.offer, !!S.auction, animando, me.hand, me.used, me.cash, S.owners, S.levels, S.mortgages, S.players.map(p => p.dead), S.obra]);
    if (nova !== assinatura) { assinatura = nova; atualizarCarteira(); atualizarGestao(); atualizarCartas(); atualizarTroca(); }
  }

  // Cartões dos jogadores: criados uma vez e atualizados no lugar (o saldo anima sem ser recriado)
  let cartoes = [];
  function atualizarJogadores() {
    const box = $('players');
    if (cartoes.length !== S.players.length || !box.contains(cartoes[0] && cartoes[0].e)) {
      box.replaceChildren(); cartoes = [];
      S.players.forEach((p, j) => {
        const e = el('div', undefined, 'player'); e.dataset.jogador = j;
        e.style.borderLeftColor = CORES_JOG[j]; e.style.setProperty('--cor-jogador', CORES_JOG[j]);
        const av = el('span', String(j + 1), 'avatar'); av.style.background = CORES_JOG[j];
        const nome = el('b'), saldo = el('div', undefined, 'player-saldo'), pat = el('small'), tags = el('span', undefined, 'tags'), ultima = el('span', undefined, 'player-ultima');
        e.append(av, nome, saldo, pat, tags, ultima); box.append(e);
        cartoes.push({ e, nome, saldo, pat, tags, ultima });
      });
      organizarMesa();
    }
    S.players.forEach((p, j) => {
      const c = cartoes[j];
      c.e.classList.toggle('active', j === S.turn); c.e.classList.toggle('faliu', p.dead);
      if (c.e.dataset.personagem !== personagemDe(j)) { c.e.dataset.personagem = personagemDe(j); c.e.querySelector('.avatar').title = NOME_PERSONAGEM[personagemDe(j)]; }
      c.nome.textContent = p.name + (j === EU ? ' (você)' : '');
      c.pat.textContent = 'Patrimônio: ' + fmtCartao(R.patrimonio(S, j));
      c.e.title = p.name + ': ' + (p.dead ? 'faliu' : fmt(p.cash) + ' em dinheiro, patrimônio ' + fmt(R.patrimonio(S, j)));
      const tags = [sala && !p.isBot && !online(j) && '📴 desconectado', p.preso && '🚓 preso', p.shield && '🛡️ proteção', p.boost && '⚡ aluguel x2', p.discount && '🏷️ desconto', p.skip && '⏸️ perde turno'].filter(Boolean).join(' ');
      c.tags.textContent = tags; c.tags.hidden = !tags;
      if (p.dead) { pararSaldo(j); c.saldo.textContent = 'Faliu'; }
      else if (!saldos[j]) c.saldo.textContent = fmtSaldo(p.cash);
      const u = ultimas[j];
      c.ultima.hidden = !u || j === EU;
      if (u && j !== EU) { c.ultima.textContent = 'Última: ' + NOMES[u.casa] + (u.feitos.length ? ' · ' + u.feitos.join(', ') : ''); c.ultima.dataset.nova = u.nova ? 'true' : 'false'; }
    });
  }

  function atualizarGuia() {
    const ator = R.quemJoga(S), p = S.players[S.turn], me = S.players[EU];
    let t;
    if (S.phase === 'over') t = S.winner === EU ? '🏆 Você venceu! Recife é sua!' : 'Partida encerrada. ' + S.message;
    else if (animando) t = p.name + ' está jogando os dados…';
    else if (S.offer) t = S.offer.to === EU ? '🤝 ' + S.players[S.offer.from].name + ' quer negociar com você!' : S.players[S.offer.to].name + ' está avaliando a proposta…';
    else if (S.auction) t = S.auction.next === EU ? '🔨 Leilão: sua vez de dar lance.' : 'Leilão em andamento…';
    else if (ator === EU) {
      if (me.dead) t = 'Você faliu. Encerre o turno para assistir os bots.';
      else if (S.phase === 'roll') t = me.preso ? '🚓 Você está na delegacia: pague a fiança ou tente tirar dupla.' : 'É sua vez! Jogue os dados.';
      else if (S.phase === 'buy') t = 'Decida se quer comprar o imóvel.';
      else t = S.extra ? 'Dados iguais! Toque para jogar de novo.' : 'Jogada concluída. Encerre seu turno.';
    } else t = p.name + ' está jogando. Aguarde…';
    $('guide').replaceChildren(el('div', t), el('small', 'Seu saldo: ' + fmt(me.cash) + ' • Sua posição: ' + NOMES[me.pos]));
  }

  // ---------- Faixa da jogada (acima do tabuleiro, igual em 2D e 3D) ----------
  // De quem é a vez + destino do peão enquanto anda + onde realmente parou.
  // Só mostra nomes de casas: não antecipa compra, aluguel nem outras decisões.
  function atualizarFaixa() {
    const faixa = $('faixaJogada');
    let quem = S.turn, rotulo;
    if (S.phase === 'over') rotulo = 'Partida encerrada';
    else if (S.auction && !animando) { quem = S.auction.next; rotulo = 'Leilão · ' + (quem === EU ? 'seu lance' : 'lance de ' + S.players[quem].name); }
    else if (S.offer && !animando) { quem = S.offer.to; rotulo = 'Negociação · ' + (quem === EU ? 'você responde' : S.players[quem].name + ' responde'); }
    else rotulo = quem === EU ? 'Sua vez' : 'Vez de ' + S.players[quem].name;
    faixa.style.setProperty('--cor-vez', CORES_JOG[quem]);
    faixa.dataset.jogador = quem; faixa.classList.toggle('minha-vez', quem === EU && S.phase !== 'over');
    // Visual da faixa: .faixa-jogada, .vez-cor, .vez-nome e .destino no CSS do GPT (provisório no index.html)
    $('vezCor').style.background = CORES_JOG[quem];
    $('vezNome').textContent = rotulo;

    if (chegada && (chegada.quem !== S.turn || S.phase === 'over')) chegada = null;   // virou o turno
    let estado = '', texto = '';
    const sujeito = j => j === EU ? '' : S.players[j].name + ' ';
    if (animando && destino !== null) { estado = 'movendo'; texto = '→ ' + NOMES[destino]; }
    else if (animando) { estado = 'rolando'; texto = 'jogando os dados…'; }
    else if (S.auction || S.offer) { /* leilão e negociação têm o próprio painel */ }
    else if (chegada) {
      estado = chegada.estado;
      texto = sujeito(chegada.quem) + (chegada.estado === 'preso' ? 'foi para a ' + NOMES[R.DELEGACIA] : chegada.estado === 'parado' ? 'continua na ' + NOMES[R.DELEGACIA] : 'parou em ' + NOMES[chegada.casa]);
    } else if (S.phase === 'buy') { estado = 'chegou'; texto = sujeito(S.turn) + 'parou em ' + NOMES[S.players[S.turn].pos]; }   // ex.: depois de reconectar
    texto = texto.charAt(0).toUpperCase() + texto.slice(1);
    const d = $('destino'); d.dataset.estado = estado; d.textContent = texto;
  }

  function atualizarBotoes() {
    const ator = R.quemJoga(S), me = S.players[EU];
    const minhaVez = ator === EU && S.turn === EU && !animando && !esperando && !S.offer && !S.auction && S.phase !== 'over';
    const roll = $('roll'), fianca = $('payJail'), fim = $('end');
    roll.classList.toggle('hidden', !(minhaVez && S.phase === 'roll'));
    roll.textContent = me.preso ? 'Tentar dupla' : 'Jogar dados'; // o ícone de dados vem do CSS (visual do GPT)
    fianca.classList.toggle('hidden', !(minhaVez && S.phase === 'roll' && me.preso));
    fianca.textContent = 'Pagar fiança (' + fmt(R.FIANCA) + ')';
    fianca.disabled = me.cash < R.FIANCA;
    // Na compra, as decisões ficam no painel abaixo do tabuleiro (Comprar / Leiloar)
    fim.classList.toggle('hidden', !(minhaVez && S.phase === 'end'));
    fim.classList.toggle('primary', S.phase === 'end');
    fim.textContent = S.extra && !me.preso ? 'Jogar novamente' : 'Encerrar turno';
    // Sem botão para apertar, a barra mostra um aviso no lugar e mantém a altura
    // (se ela encolhesse, o tabuleiro mudaria de tamanho a cada jogada)
    const vazia = [roll, fianca, fim].every(b => b.classList.contains('hidden')), espera = $('esperaVez');
    espera.classList.toggle('hidden', !vazia);
    if (vazia) espera.textContent = S.phase === 'over' ? 'Fim de jogo'
      : ator === EU ? (animando || esperando ? 'Aguarde…' : 'Decida na janela do mapa')
      : S.players[ator] ? 'Vez de ' + S.players[ator].name : 'Aguarde…';
  }

  // ---------- Painel de decisão (abaixo do tabuleiro) ----------
  // Todos veem o que está sendo decidido; só quem pode agir tem os botões habilitados.
  let decisaoVista = -1;
  function atualizarCompra() {
    const box = $('purchase'), info = $('purchaseInfo');
    const mostrar = S.phase === 'buy' && !animando && !S.offer && !S.auction;
    box.classList.toggle('hidden', !mostrar); info.replaceChildren();
    if (!mostrar) return;
    const dono = S.turn, p = S.players[dono], i = p.pos, q = PROPS[i], eu = dono === EU;
    const posso = eu && R.quemJoga(S) === EU && !esperando;
    box.dataset.jogador = dono; box.classList.toggle('minha-decisao', eu);
    if (ARTE[i]) { const im = el('img'); im.src = ARTE[i]; im.alt = NOMES[i]; info.append(im); }
    info.append(el('strong', NOMES[i], 'decisao-casa'),
      el('p', 'Preço: ' + fmt(q.price), 'decisao-preco'),
      el('p', q.group === 9 ? 'Aluguel: depende dos dados' : q.group === 8 ? 'Aluguel: ' + fmt(25) + ' (dobra a cada transporte do dono)' : 'Aluguel inicial: ' + fmt(q.rent), 'decisao-aluguel'));
    if (eu) info.append(el('p', p.cash >= q.price ? 'Seu saldo depois da compra: ' + fmt(p.cash - q.price) : 'Saldo insuficiente: mande a leilão.', 'decisao-saldo'));
    $('buy').disabled = !posso || p.cash < q.price;
    $('leiloar').disabled = !posso;
    $('decisaoStatus').textContent = eu ? (esperando ? 'Enviando…' : '') : 'Aguardando ' + p.name + ' decidir…';
    // No celular, traz o painel para a tela quando a decisão é sua (sem cobrir o tabuleiro)
    if (posso && decisaoVista !== S.n && matchMedia('(max-width: 800px)').matches) {
      decisaoVista = S.n; requestAnimationFrame(() => $('decisao').scrollIntoView({ block: 'nearest', behavior: reduzido() ? 'auto' : 'smooth' }));
    }
  }

  // ---------- Obra: construir na casa onde parou (Gameplay V2 · Etapa 2) ----------
  // Turbo: ao comprar ou parar no seu imóvel, constrói ali (um nível por vez). Clássico/Resenha/Caos: o painel
  // aparece quando você para num imóvel seu e as regras normais deixam construir (bairro completo).
  let obraDispensada = '';
  const chaveObra = () => S.round + ':' + S.turn + ':' + S.players[S.turn].pos + ':' + (S.levels[S.players[S.turn].pos] || 0);
  const MOTIVO_OBRA = { maximo: 'Já está no nível máximo (Complexo).', bairro: 'O Complexo exige o bairro completo.', saldo: 'Saldo insuficiente para construir.' };
  function aluguelComNivel(i, nivel) {
    const t = Object.assign({}, S, { levels: Object.assign({}, S.levels, { [i]: nivel }) });
    if (!nivel) delete t.levels[i];
    return R.aluguel(t, i, S.owners[i]);
  }
  let obraVista = -1;
  function atualizarObra() {
    const box = $('obra'), info = $('obraInfo'), i = S.players[S.turn].pos, q = PROPS[i];
    info.replaceChildren();
    let mostrar = !animando && !esperando && !S.offer && !S.auction && S.phase === 'end' && S.turn === EU && R.quemJoga(S) === EU &&
      !!q && q.group < 8 && S.owners[i] === EU && !S.players[EU].dead && obraDispensada !== chaveObra();
    let motivo = null;
    if (mostrar && S.mode === 'turbo') { motivo = R.motivoSemObra(S, i, EU); if (motivo === 'fora') mostrar = false; }
    else if (mostrar) mostrar = !!chegada && chegada.quem === EU && chegada.casa === i && R.podeConstruir(S, i, EU);
    box.classList.toggle('hidden', !mostrar);
    if (!mostrar) return;
    const n = S.levels[i] || 0, prox = Math.min(4, n + 1);
    if (ARTE[i]) { const im = el('img'); im.src = ARTE[i]; im.alt = NOMES[i]; info.append(im); }
    info.append(el('strong', NOMES[i], 'decisao-casa'));
    if (motivo === 'maximo') info.append(el('p', 'Nível: ' + ESTAGIOS[n], 'obra-nivel'));
    else info.append(el('p', 'Nível: ' + ESTAGIOS[n] + ' → ' + ESTAGIOS[prox], 'obra-nivel'),
      el('p', 'Custo da obra: ' + fmt(q.cost), 'decisao-preco'),
      el('p', 'Aluguel: ' + fmt(aluguelComNivel(i, n)) + ' → ' + fmt(aluguelComNivel(i, prox)), 'decisao-aluguel'));
    if (!motivo) info.append(el('p', 'Seu saldo depois da obra: ' + fmt(S.players[EU].cash - q.cost), 'decisao-saldo'));
    $('construirAqui').textContent = motivo === 'maximo' ? 'Nível máximo' : 'Construir ' + ESTAGIOS[prox];
    $('construirAqui').disabled = !!motivo;
    $('construirAqui').dataset.casa = i;
    $('obraStatus').textContent = motivo ? MOTIVO_OBRA[motivo] : S.mode === 'turbo' ? 'Um nível por vez, enquanto você estiver aqui.' : '';
    if (obraVista !== S.n && matchMedia('(max-width: 800px)').matches) {
      obraVista = S.n; requestAnimationFrame(() => $('decisao').scrollIntoView({ block: 'nearest', behavior: reduzido() ? 'auto' : 'smooth' }));
    }
  }

  // Resumo do que aconteceu na casa de chegada (todos veem): aluguel pago e para quem, taxa, Sorte/Revés
  function atualizarResumo() {
    const box = $('resumoCasa'), pg = S.pagamento;
    const mostrar = !animando && !S.offer && !S.auction && !!pg && S.phase === 'end' && !!chegada && chegada.quem === S.turn && chegada.casa === pg.casa;
    box.classList.toggle('hidden', !mostrar);
    if (!mostrar) { box.replaceChildren(); return; }
    const Quem = j => j === EU ? 'Você' : S.players[j].name, quem = j => j === EU ? 'você' : S.players[j].name;
    let t;
    if (pg.tipo === 'aluguel') t = Quem(pg.de) + ' pagou ' + fmt(pg.valor) + ' de aluguel para ' + quem(pg.para) + ' em ' + NOMES[pg.casa] + '.' + (pg.valor < pg.devido ? ' Faltou dinheiro: o aluguel era ' + fmt(pg.devido) + '.' : '');
    else if (pg.tipo === 'taxa') t = Quem(pg.de) + ' pagou ' + fmt(pg.valor) + ' de taxa (' + NOMES[pg.casa] + ').';
    else if (pg.tipo === 'sorte') t = pg.nome + ': ' + quem(pg.para) + ' recebeu ' + fmt(pg.valor) + '.';
    else t = pg.nome + ': ' + quem(pg.de) + ' pagou ' + fmt(pg.valor) + '.';
    t = t.charAt(0).toUpperCase() + t.slice(1);
    box.dataset.tipo = pg.tipo;
    box.dataset.sentido = pg.para === EU ? 'recebeu' : pg.de === EU ? 'pagou' : 'outros';
    // Deu Bom / Deu Aperreio: a carta sorteada aparece na moldura do estúdio (texto em HTML, nunca na arte)
    if (pg.tipo === 'sorte' || pg.tipo === 'reves') box.replaceChildren(cartaEstudio(pg.tipo, NOMES[pg.casa], t));
    else box.textContent = t;
  }

  // ---------- Fim de jogo (tela de vitória do estúdio) ----------
  // A classificação segue o motor (encerrarPartida): quem sobrou, por patrimônio; depois quem faliu.
  // Abre uma vez por partida; "Ver o tabuleiro" fecha e deixa olhar o mapa.
  let fimVisto = false;
  function atualizarFim() {
    const box = $('fimDeJogo');
    if (S.phase !== 'over' || animando) { if (S.phase !== 'over') { fimVisto = false; box.classList.add('hidden'); } return; }
    if (fimVisto) return;
    fimVisto = true;
    const vivos = S.players.map((p, j) => j).filter(j => !S.players[j].dead).sort((a, b) => R.patrimonio(S, b) - R.patrimonio(S, a));
    const falidos = S.players.map((p, j) => j).filter(j => S.players[j].dead);
    const venceu = S.winner;
    $('fimTitulo').textContent = venceu === null || venceu === undefined ? 'Fim de jogo' : venceu === EU ? 'Você venceu!' : S.players[venceu].name + ' venceu!';
    $('fimResumo').textContent = venceu === null || venceu === undefined ? 'Ninguém sobrou de pé.' : (venceu === EU ? 'Recife é sua' : 'Recife é de ' + S.players[venceu].name) + ' · patrimônio de ' + fmt(R.patrimonio(S, venceu)) + '.';
    $('fimRanking').replaceChildren(...[...vivos, ...falidos].map((j, k) => {
      const p = S.players[j], li = el('li');
      li.dataset.jogador = j; if (j === venceu) li.dataset.vencedor = 'true';
      li.append(el('span', (k + 1) + 'º ' + p.name + (j === EU ? ' (você)' : '')), el('span', p.dead ? 'faliu' : fmt(R.patrimonio(S, j))));
      return li;
    }));
    $('revanche').classList.toggle('hidden', !!sala);   // numa sala, quem decide é o anfitrião pelo menu
    fecharGavetas(); fecharFicha();
    box.classList.remove('hidden');
    som(venceu === EU ? 'vitoria' : 'reves');   // fanfarra só para quem venceu
    falar(venceu === EU ? 'vitoria' : 'fim');
    $('fimTitulo').focus({ preventScroll: true });
    // Festa curta: troféu, estrelas e confete sobre a tela (sem movimento reduzido)
    const r = box.querySelector('.studio-victory').getBoundingClientRect();
    ['estrela', 'confete', 'estrela', 'confete', 'estrela', 'confete'].forEach((ef, k) =>
      efeitoNoPonto(ef, { x: r.left + r.width * (0.12 + 0.15 * k), y: r.top + 30 + (k % 2) * 24 }, k * 120));
  }
  const fecharFim = () => $('fimDeJogo').classList.add('hidden');
  $('fimVerMapa').onclick = fecharFim;
  $('fimMenu').onclick = () => sair();
  $('revanche').onclick = () => {
    if (sala) return;
    const jogadores = S.players.map(p => ({ name: p.name, isBot: p.isBot })), antes = S.players.map(p => p.personagem);
    S = R.criarPartida({ jogadores, mode: S.mode, ajustes: S.ajustes || ajustesDeTeste() });
    darPersonagens(S, antes);
    fecharFim(); abrirJogo();
  };

  // Carta do estúdio: moldura por tipo (sorte | reves | estrategica), título e texto vindos das regras
  function cartaEstudio(tipo, titulo, texto) {
    const c = el('div', undefined, 'studio-card'); c.dataset.tipo = tipo;
    c.append(el('div', titulo, 'studio-card-title'), el('div', texto, 'studio-card-body'));
    return c;
  }
  // Símbolo do estúdio que sobe e some sobre um ponto da tela (obra, estrela, confete). Só enfeite:
  // não mexe em saldo nem em regra; com movimento reduzido não aparece.
  function efeitoNoPonto(efeito, ponto, atraso = 0) {
    if (reduzido()) return;
    const e = el('span', undefined, 'studio-effect-icon efeito-voando'); e.dataset.efeito = efeito;
    $('efeitos').append(e);
    const a = e.animate([
      { transform: `translate(${ponto.x}px,${ponto.y}px) translate(-50%,-50%) scale(.4)`, opacity: 0 },
      { transform: `translate(${ponto.x}px,${ponto.y - 18}px) translate(-50%,-50%) scale(1.1)`, opacity: 1, offset: 0.3 },
      { transform: `translate(${ponto.x}px,${ponto.y - 46}px) translate(-50%,-50%) scale(.9)`, opacity: 0 }
    ], { duration: 1100, delay: atraso, easing: 'ease-out', fill: 'backwards' });
    a.onfinish = a.oncancel = () => e.remove();
  }

  // 2D: casa que acabou de ganhar um nível recebe a classe .obra-nova por 1,2 s (o GPT pode animar)
  let niveisAntes = null;
  function marcarObrasNovas() {
    if (niveisAntes) for (let i = 0; i < 40; i++) {
      if ((S.levels[i] || 0) > (niveisAntes[i] || 0) && casas[i]) {
        const t = casas[i].el; t.classList.add('obra-nova'); setTimeout(() => t.classList.remove('obra-nova'), 1200);
        efeitoNoPonto('obra', centroDe({ casa: i }));
      }
    }
    niveisAntes = Object.assign({}, S.levels);
  }

  function atualizarLeilao() {
    const box = $('auction'), a = S.auction;
    box.classList.toggle('hidden', !a); box.replaceChildren();
    if (!a) return;
    box.append(el('b', '🔨 Leilão: ' + NOMES[a.tile] + ' (vale ' + fmt(PROPS[a.tile].price) + ')'),
      el('p', a.winner < 0 ? 'Sem lance ainda • mínimo ' + fmt(a.min) : 'Lance atual: ' + fmt(a.bid) + ' • ' + S.players[a.winner].name),
      el('p', a.next === EU ? 'Sua vez de dar lance' : 'Vez de ' + S.players[a.next].name, 'leilao-vez'));
    if (a.out[EU] || S.players[EU].dead) { box.append(el('p', 'Você está fora deste leilão.', 'leilao-fora')); return; }
    // Os botões aparecem para quem ainda está no leilão, mas só funcionam na sua vez
    const vez = a.next === EU && !animando && !esperando;
    const cash = S.players[EU].cash, m = R.lanceMinimo(a), m2 = m + 40;
    const linha = el('div', undefined, 'decisao-botoes');
    linha.append(botao('Lance de ' + fmt(m), () => minha('bid', { amount: m }), vez && cash >= m, 'verde'),
      botao('Lance de ' + fmt(m2), () => minha('bid', { amount: m2 }), vez && cash >= m2, 'verde'),
      botao('Desistir', () => minha('fold'), vez, 'vermelho'));
    box.append(linha);
  }

  function descreverProposta(o) {
    const de = S.players[o.from], para = S.players[o.to];
    const da = [...o.give.map(k => NOMES[k]), ...(o.cash > 0 ? [fmt(o.cash)] : [])];
    const pede = [...o.want.map(k => NOMES[k]), ...(o.cash < 0 ? [fmt(-o.cash)] : [])];
    return de.name + ' oferece ' + (da.join(' + ') || 'nada') + ' e pede ' + (pede.join(' + ') || 'nada') + ' de ' + para.name + '.';
  }

  function atualizarProposta() {
    const box = $('offer'), o = S.offer;
    box.classList.toggle('hidden', !o); box.replaceChildren();
    if (!o) return;
    box.append(el('strong', '🤝 Proposta de negócio'), el('p', descreverProposta(o)));
    const fecha = [...o.want].find(k => R.grupoDe(k).every(x => x === k || S.owners[x] === o.from));
    if (o.to === EU && fecha !== undefined) box.append(el('p', '⚠️ Com isso, ' + S.players[o.from].name + ' completa o grupo e pode construir.'));
    if (o.to === EU) {
      const linha = el('div', undefined, 'botoes');
      linha.append(botao('Aceitar', () => minha('respond', { accept: true }), true, 'verde'), botao('Recusar', () => minha('respond', { accept: false }), true, 'vermelho'));
      box.append(linha);
    } else box.append(el('p', 'Aguardando resposta…'));
  }

  function atualizarDetalhe() {
    const i = selecionado, q = PROPS[i], d = $('detail');
    d.replaceChildren(); desenhar3d();
    if (ARTE[i]) { const im = el('img', undefined, 'property-art'); im.src = ARTE[i]; im.alt = NOMES[i]; d.append(im); }
    d.append(el('b', NOMES[i]), el('div', q ? 'Compra: ' + fmt(q.price) : 'Casa especial'));
    if (!q) return;
    const dono = S.owners[i];
    d.append(el('div', 'Proprietário: ' + (dono === undefined ? 'Livre' : S.players[dono].name)),
      el('div', 'Grupo: ' + R.grupoDe(i).map(k => NOMES[k]).join(', ')),
      el('div', q.group === 9 ? 'Aluguel variável pelos dados' : 'Aluguel: ' + fmt(dono === undefined ? q.rent : R.aluguel(S, i, dono))));
    if (q.cost) d.append(el('div', 'Construção: ' + fmt(q.cost) + ' por nível'), el('div', 'Nível: ' + ESTAGIOS[S.levels[i] || 0]));
    if (S.mortgages[i]) d.append(el('div', 'Hipotecado • resgate por ' + fmt(R.custoResgate(i))));
  }

  function atualizarCarteira() {
    const box = $('portfolio'); box.replaceChildren();
    const meus = IDS.filter(k => S.owners[k] === EU);
    if (!meus.length) { box.textContent = 'Nenhum imóvel'; return; }
    const sel = el('select');
    meus.forEach(k => { const op = el('option', NOMES[k] + (S.levels[k] ? ' · ' + ESTAGIOS[S.levels[k]] : '') + (S.mortgages[k] ? ' · hipotecado' : '')); op.value = k; sel.append(op); });
    if (meus.includes(selecionado)) sel.value = selecionado;
    sel.onchange = () => { selecionado = +sel.value; atualizarDetalhe(); atualizarGestao(); };
    box.append(sel);
  }

  // Dicas dos botões de gestão: o que cada um faz e, quando está desligado, por quê.
  // Só lê as regras (R.*); não muda nada nelas.
  const listaNomes = ks => ks.map(k => NOMES[k]).join(ks.length > 2 ? ', ' : ' e ').replace(/, ([^,]*)$/, ' e $1');
  function motivoVez() {
    if (vezLivre()) return null;
    if (S.turn !== EU) return 'Não é a sua vez (agora joga ' + S.players[S.turn].name + ').';
    return 'Espere a jogada terminar.';
  }
  function motivosGestao(i) {
    const p = S.players[EU], q = PROPS[i], nivel = S.levels[i] || 0, grupo = R.grupoDe(i), vez = motivoVez();
    const m = {};
    // Construir
    if (!q.cost || q.group >= 8) m.build = 'Este imóvel não recebe construção.';
    else if (S.mode === 'turbo') {
      const t = R.motivoSemObra(S, i, EU);
      m.build = t === 'maximo' ? 'Já está no nível máximo (Complexo).' : t === 'bairro' ? 'O Complexo exige o bairro inteiro: falta ' + listaNomes(grupo.filter(k => S.owners[k] !== EU || S.mortgages[k])) + '.'
        : t === 'saldo' ? 'Saldo insuficiente: precisa de ' + fmt(q.cost) + '.' : t ? 'No Turbo, você constrói quando para no seu imóvel.' : null;
    } else {
      const faltam = grupo.filter(k => S.owners[k] !== EU), hipot = grupo.filter(k => S.mortgages[k]);
      const menor = Math.min(...grupo.map(k => S.levels[k] || 0));
      m.build = faltam.length ? 'Precisa do bairro inteiro: falta ' + listaNomes(faltam) + '.'
        : hipot.length ? 'Resgate antes a hipoteca de ' + listaNomes(hipot) + '.'
        : nivel >= 4 ? 'Já está no nível máximo (Complexo).'
        : nivel > menor ? 'Construa por igual: primeiro em ' + listaNomes(grupo.filter(k => (S.levels[k] || 0) === menor)) + '.'
        : p.cash < q.cost ? 'Saldo insuficiente: precisa de ' + fmt(q.cost) + '.' : vez;
    }
    // Vender
    const maior = Math.max(...grupo.map(k => S.levels[k] || 0));
    m.sell = !nivel ? 'Não há construção para vender.' : nivel < maior ? 'Venda por igual: primeiro em ' + listaNomes(grupo.filter(k => (S.levels[k] || 0) === maior)) + '.' : vez;
    // Hipotecar
    m.mortgage = S.mortgages[i] ? 'Já está hipotecado.' : grupo.some(k => S.levels[k] > 0) ? 'Venda antes as construções do bairro (' + listaNomes(grupo.filter(k => S.levels[k] > 0)) + ').' : vez;
    // Resgatar
    m.redeem = !S.mortgages[i] ? 'Não está hipotecado.' : p.cash < R.custoResgate(i) ? 'Saldo insuficiente: precisa de ' + fmt(R.custoResgate(i)) + '.' : vez;
    if (S.mode === 'turbo' && m.build === null) m.build = vez;
    return m;
  }
  function acaoGestao(tipo, txt, fn, ativo, dica, motivo) {
    const caixa = el('div', undefined, 'acao-gestao'), id = 'dica-' + tipo;
    const b = botao(txt, fn, ativo); b.dataset.acao = tipo; b.setAttribute('aria-describedby', id);
    const d = el('small', dica, 'dica'); d.id = id;
    caixa.append(b, d);
    if (!ativo && motivo) { const mt = el('small', motivo, 'dica-motivo'); d.append(' ', mt); caixa.dataset.bloqueado = ''; }
    return caixa;
  }

  function atualizarGestao() {
    const box = $('manage'); box.replaceChildren();
    const i = selecionado;
    if (S.owners[i] !== EU) return;
    const ok = vezLivre(), q = PROPS[i], m = motivosGestao(i);
    const podeObra = !!q.cost && q.group < 8;
    box.append(el('b', NOMES[i]));
    if (podeObra) box.append(
      acaoGestao('build', 'Construir (' + fmt(q.cost) + ')', () => minha('build', { tile: i }), ok && R.podeConstruir(S, i, EU),
        S.mode === 'turbo' ? 'Sobe um nível (casa → sobrado → edifício → complexo) e o aluguel aumenta. No Turbo, constrói ao parar no seu imóvel.'
          : 'Sobe um nível (casa → sobrado → edifício → complexo) e o aluguel aumenta. Precisa do bairro inteiro e de construir por igual.', m.build),
      acaoGestao('sell', 'Vender construção', () => minha('sell', { tile: i }), ok && R.podeVender(S, i, EU),
        'Desfaz um nível e devolve ' + fmt(q.cost / 2) + ' (metade do custo). O aluguel cai.', m.sell));
    box.append(
      acaoGestao('mortgage', 'Hipotecar (+' + fmt(q.price / 2) + ')', () => minha('mortgage', { tile: i }), ok && R.podeHipotecar(S, i, EU),
        'Recebe ' + fmt(q.price / 2) + ' agora. Enquanto estiver hipotecado, o imóvel não cobra aluguel.', m.mortgage),
      acaoGestao('redeem', 'Resgatar (' + fmt(R.custoResgate(i)) + ')', () => minha('redeem', { tile: i }), ok && R.podeResgatar(S, i, EU),
        'Paga ' + fmt(R.custoResgate(i)) + ' (o valor da hipoteca + 10%) e o imóvel volta a cobrar aluguel.', m.redeem));
  }

  function selectDe(valores, rotulo) {
    const sel = el('select');
    valores.forEach(v => { const op = el('option', rotulo(v)); op.value = v; sel.append(op); });
    return sel;
  }

  function atualizarCartas() {
    const st = $('strategy'); st.replaceChildren();
    if (S.mode === 'classic') { st.append(el('small', 'Cartas só nos modos Resenha e Caos.')); return; }
    const me = S.players[EU], ok = vezLivre() && S.phase === 'roll' && !me.used;
    const adversarios = S.players.map((p, i) => i).filter(i => i !== EU && !S.players[i].dead);
    st.append(el('small', 'Cartas: ' + me.hand.length + '/3 • uma por turno, antes de jogar os dados'));
    const alvo = selectDe(adversarios, i => 'Alvo: ' + S.players[i].name);
    st.append(alvo);
    const desc = { cash: c => 'receba ' + fmt(c[2]), fee: c => 'cobra ' + fmt(c[2]) + ' do alvo', skip: () => 'alvo perde um turno', shield: () => 'proteção contra cartas', discount: () => 'paga meio aluguel', boost: () => 'aluguel dobrado' };
    // Cada carta na moldura do estúdio; o botão fica fora da área de texto
    const mao = el('div', undefined, 'cartas-mao');
    me.hand.forEach((id, j) => {
      const c = CARTAS[id], texto = desc[c[1]](c), item = el('div', undefined, 'carta-mao');
      const usar = botao('Usar', () => minha('useCard', { index: j, target: +alvo.value }), ok);
      usar.setAttribute('aria-label', 'Usar ' + c[0] + ': ' + texto);
      item.append(cartaEstudio('estrategica', c[0], texto.charAt(0).toUpperCase() + texto.slice(1)), usar);
      mao.append(item);
    });
    st.append(mao);
  }

  function atualizarTroca() {
    const tr = $('trade'); tr.replaceChildren();
    if (S.phase === 'over') return;
    const adversarios = S.players.map((p, i) => i).filter(i => i !== EU && !S.players[i].dead);
    if (!adversarios.length) return;
    const ok = vezLivre();
    const quem = selectDe(adversarios, i => 'Negociar com ' + S.players[i].name);
    const listas = el('div');
    tr.append(quem, listas);

    const montar = () => {
      listas.replaceChildren();
      const alvo = +quem.value;
      const deles = IDS.filter(k => S.owners[k] === alvo && R.negociavel(S, k));
      const meus = IDS.filter(k => S.owners[k] === EU && R.negociavel(S, k));
      const quero = selectDe([-1, ...deles], k => k === -1 ? 'Não pedir imóvel' : NOMES[k] + ' (' + fmt(PROPS[k].price) + ')');
      const dou = selectDe([-1, ...meus], k => k === -1 ? 'Não oferecer imóvel' : NOMES[k] + ' (' + fmt(PROPS[k].price) + ')');
      const sentido = selectDe(['paga', 'pede'], v => v === 'paga' ? 'Você paga em dinheiro' : 'Você pede em dinheiro');
      const valor = el('input'); valor.type = 'number'; valor.min = '0'; valor.step = '10'; valor.value = '0'; valor.inputMode = 'numeric';
      listas.append(el('small', 'Pedir imóvel'), quero, el('small', 'Oferecer imóvel'), dou, sentido, el('small', 'Valor (R$ mil)'), valor,
        botao('Enviar proposta', () => {
          const v = Math.max(0, Math.round(+valor.value || 0));
          minha('propose', { to: alvo, want: +quero.value === -1 ? [] : [+quero.value], give: +dou.value === -1 ? [] : [+dou.value], cash: sentido.value === 'paga' ? v : -v });
        }, ok));
      if (!ok) listas.append(el('small', 'Negociação disponível no seu turno.'));
    };
    quem.onchange = montar; montar();
  }

  // ---------- Salas (multiplayer) ----------
  const nomeDigitado = () => { const n = $('name').value.trim() || 'Jogador'; try { localStorage.setItem(CHAVE_NOME, n); } catch (e) { } return n; };
  const linkConvite = c => location.origin + location.pathname + '?sala=' + c;
  const novoToken = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
  const telas = ['menu', 'lobby', 'game'];
  const mostrarTela = id => { telas.forEach(t => $(t).classList.toggle('hidden', t !== id)); if (id === 'menu') ligarVitrine(); else desligarVitrine(); };

  // Vitrine da tela inicial (computador): o tabuleiro 3D em balanço atrás do menu, com prédios e peões de exemplo.
  // Desde a v0.9.15 fica desligada (o dono preferiu o menu só com a imagem); ?vitrine liga, por exemplo para gravar
  // vídeo. Só com tela grande, mouse e WebGL. Some ao entrar numa sala ou partida.
  let vitrine = null, abrindoVitrine = false;
  const querVitrine = () => BUSCA.has('vitrine') && matchMedia('(min-width: 1024px) and (min-height: 550px) and (pointer: fine)').matches;
  async function ligarVitrine() {
    if (vitrine || abrindoVitrine || !querVitrine()) return;
    const caixa = $('vitrine');
    abrindoVitrine = true;
    try {
      const teste = document.createElement('canvas');
      if (!(teste.getContext('webgl2') || teste.getContext('webgl'))) return;
      const m = await import(new URL('js/tabuleiro3d.js' + (VERSAO ? '?v=' + VERSAO : ''), document.baseURI).href);
      if (!abrindoVitrine) return;
      caixa.classList.remove('hidden');
      const v = await m.criar(caixa, { NOMES, PROPS, CORES_GRUPO, ARTE, EMOJI, SIMBOLO, ESPECIAL, rotulo: i => ROTULO[i] || NOMES[i], aoTocarCasa: () => { },
        vitrine: true, qualidade: qualidadeEscolhida(), prediosPremium: PREDIOS_PREMIUM, texturaPremium: TEXTURA_PREMIUM, materiaisV4: MATERIAIS_V4 });
      if (!abrindoVitrine) { v.destruir(); caixa.classList.add('hidden'); return; }
      vitrine = v;
      // Exemplo fixo: Boa Viagem, Marco Zero e Recife Antigo construídos; quatro peões espalhados
      const owners = { 1: 0, 3: 0, 6: 1, 8: 1, 9: 1, 16: 2, 18: 2, 19: 2, 31: 3, 32: 3, 34: 0, 37: 1, 39: 1 };
      const levels = { 1: 1, 3: 2, 6: 1, 8: 3, 9: 2, 16: 1, 18: 4, 19: 2, 31: 1, 32: 3, 34: 3, 37: 2, 39: 4 };
      vitrine.desenhar({ jogadores: [5, 12, 24, 38].map(pos => ({ pos, dead: false })), vez: 0, atual: 5, trilha: [], selecionado: null,
        owners, levels, mortgages: {}, eventoGrupo: null, cores: CORES_JOG, dados: [3, 4], rolando: false, destino: null,
        passoMs: 145, voando: null, vooMs: 600, camera: { modo: 'geral' }, marcas: [] });
    } catch (e) { console.warn('Vitrine 3D indisponível:', e); caixa.classList.add('hidden'); }
    finally { abrindoVitrine = false; }
  }
  function desligarVitrine() {
    abrindoVitrine = false;
    if (vitrine) { vitrine.destruir(); vitrine = null; }
    $('vitrine').classList.add('hidden');
  }
  const ERROS_REDE = {
    'sala-nao-encontrada': 'Sala não encontrada. Confira o código ou peça um link novo ao anfitrião.',
    'sem-conexao': 'Não deu para conectar com o anfitrião. Tentem os dois no mesmo Wi-Fi ou troquem de rede.',
    'rede': 'Sem internet ou servidor de salas fora do ar. Tente de novo.',
    'codigo-em-uso': 'Essa sala já está aberta em outro aparelho ou aba.'
  };

  function transmitir(estado) {
    if (!souAnfitriao()) return;
    sala.conns.forEach((c, i) => { if (c) conexao.enviar(c, { t: 'estado', estado, presenca: sala.presenca, lugar: i }); });
    if (relogio && !animando) enviarRelogio();
  }
  function transmitirLobby() {
    const pers = repartirPersonagens(sala.lobby.map(j => j.personagem));
    sala.conns.forEach(c => { if (c) conexao.enviar(c, { t: 'lobby', jogadores: sala.lobby.map(j => j.nome), personagens: pers }); });
  }
  function processarFila() {
    while (fila.length && !animando) {
      const { conn, acao } = fila.shift();
      const r = aplicar(acao);
      if (!r.ok) conexao.enviar(conn, { t: 'erro', msg: r.erro });
    }
  }

  // Anfitrião: cria a sala nova ou reabre a sala salva (salvo = {codigo, tokens})
  function criarSala(salvo) {
    if (!window.Peer) { avisar('Não foi possível carregar o multiplayer. Verifique a internet.'); return; }
    const codigo = salvo ? salvo.codigo : Rede.gerarCodigo();
    EU = 0;
    sala = {
      papel: 'anfitriao', codigo, conectado: true, conns: [], offlineDesde: {},
      tokens: salvo ? salvo.tokens : ['anfitriao'],
      lobby: salvo ? null : [{ nome: nomeDigitado(), token: 'anfitriao', personagem: personagemPreferido() }],
      presenca: salvo ? S.players.map((p, i) => i === 0 || p.isBot) : [true]
    };
    if (salvo) S.players.forEach((p, i) => { if (!online(i)) sala.offlineDesde[i] = Date.now(); });
    conexao = Rede.criarSala(codigo, {
      pronto() { if (S) atualizar(); else desenharLobby(); },
      erro(tipo) {
        if (tipo === 'codigo-em-uso' && !salvo && !S) { conexao.fechar(); criarSala(); return; } // código repetido: sorteia outro
        avisar(ERROS_REDE[tipo] || 'Problema de conexão.');
        if (!S) desenharLobby(ERROS_REDE[tipo]);
      },
      conectou() { },
      mensagem: anfitriaoRecebe,
      saiu: anfitriaoSaiu
    });
    if (salvo) abrirJogo(); else desenharLobby('Abrindo a sala…');
  }

  function anfitriaoRecebe(conn, msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'entrar') {
      const nome = String(msg.nome || 'Amigo').trim().slice(0, 22) || 'Amigo';
      let lugar = msg.token ? sala.tokens.indexOf(msg.token) : -1;
      let token = msg.token;
      if (lugar <= 0) {
        if (S) { conexao.enviar(conn, { t: 'recusado', motivo: 'Essa partida já começou.' }); return; }
        if (sala.lobby.length >= 8) { conexao.enviar(conn, { t: 'recusado', motivo: 'A sala está cheia (8 jogadores).' }); return; }
        token = novoToken();
        sala.lobby.push({ nome, token, personagem: personagemValido(msg.personagem) }); sala.tokens.push(token); sala.presenca.push(true);
        lugar = sala.lobby.length - 1;
      }
      const antiga = sala.conns[lugar];
      sala.conns[lugar] = conn; conn.lugar = lugar;
      if (antiga && antiga !== conn) { try { antiga.close(); } catch (e) { } }
      sala.presenca[lugar] = true; delete sala.offlineDesde[lugar];
      conexao.enviar(conn, { t: 'bemvindo', token, codigo: sala.codigo });
      if (S) { transmitir(S); atualizar(); agendar(); }
      else { transmitirLobby(); desenharLobby(); }
      return;
    }
    if (msg.t === 'acao' && S && msg.acao && typeof msg.acao === 'object' && sala.conns[conn.lugar] === conn) {
      const acao = Object.assign({}, msg.acao, { player: conn.lugar }); // ninguém joga no lugar de outro
      delete acao.dice;                                                  // os dados são sorteados aqui
      if (animando) { fila.push({ conn, acao }); return; }
      const r = aplicar(acao);
      if (!r.ok) conexao.enviar(conn, { t: 'erro', msg: r.erro });
    }
  }

  function anfitriaoSaiu(conn) {
    const lugar = conn.lugar;
    if (lugar === undefined || sala.conns[lugar] !== conn) return;
    if (!S) {
      // ainda na sala de espera: tira o jogador da lista
      sala.lobby.splice(lugar, 1); sala.tokens.splice(lugar, 1); sala.conns.splice(lugar, 1); sala.presenca.splice(lugar, 1);
      sala.conns.forEach((c, i) => { if (c) c.lugar = i; });
      transmitirLobby(); desenharLobby();
      return;
    }
    sala.conns[lugar] = null; sala.presenca[lugar] = false; sala.offlineDesde[lugar] = Date.now();
    transmitir(S); atualizar(); agendar();
  }

  function comecarSala() {
    const bots = +$('lobbyBots').value, humanos = sala.lobby.length;
    if (humanos + bots < 2) { avisar('Espere um amigo entrar ou adicione um bot.'); return; }
    const jogadores = [...sala.lobby.map(j => ({ name: j.nome, isBot: false })), ...Array.from({ length: bots }, (_, i) => ({ name: 'Bot ' + (i + 1), isBot: true }))];
    S = R.criarPartida({ jogadores, mode: $('lobbyModo').value, ajustes: ajustesDeTeste() });
    darPersonagens(S, sala.lobby.map(j => j.personagem));
    sala.presenca = jogadores.map((j, i) => j.isBot || i === 0 || !!sala.conns[i]);
    abrirJogo();
  }

  // Convidado
  function entrarSala(codigoDigitado) {
    const codigo = Rede.limparCodigo(codigoDigitado);
    if (codigo.length !== 5) { avisar('O código da sala tem 5 letras ou números.'); return; }
    if (!window.Peer) { avisar('Não foi possível carregar o multiplayer. Verifique a internet.'); return; }
    const salvo = lerConvidado();
    sala = { papel: 'convidado', codigo, conectado: false, token: salvo && salvo.codigo === codigo ? salvo.token : null, lobby: [], presenca: [] };
    desenharLobby('Conectando na sala…');
    conexao = Rede.entrarSala(codigo, {
      abriu() { sala.conectado = true; conexao.enviar({ t: 'entrar', nome: nomeDigitado(), token: sala.token, personagem: personagemPreferido() }); },
      mensagem: convidadoRecebe,
      caiu() { sala.conectado = false; esperando = false; if (S) { avisar('Conexão perdida. Reconectando…'); atualizar(); } else desenharLobby('Conexão perdida. Reconectando…'); },
      erro(tipo) { sala.conectado = false; if (S) avisar(ERROS_REDE[tipo]); else desenharLobby(ERROS_REDE[tipo] || 'Problema de conexão.', true); }
    });
  }

  function convidadoRecebe(m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'bemvindo') {
      sala.token = m.token;
      try { localStorage.setItem(CHAVE_CONVIDADO, JSON.stringify({ codigo: sala.codigo, token: m.token })); } catch (e) { }
    } else if (m.t === 'lobby') {
      sala.lobby = m.jogadores.map((nome, i) => ({ nome, personagem: personagemValido((m.personagens || [])[i]) }));
      if (!S) desenharLobby();
    } else if (m.t === 'estado') {
      EU = m.lugar; sala.presenca = m.presenca || [];
      if (!S) { S = m.estado; abrirJogo(); }
      else receberEstado(m.estado);
      if (m.estado.phase === 'over') { try { localStorage.removeItem(CHAVE_CONVIDADO); } catch (e) { } }
    } else if (m.t === 'relogio') {
      receberRelogio(m);
    } else if (m.t === 'erro') {
      esperando = false; avisar(m.msg); if (S) atualizar();
    } else if (m.t === 'recusado') {
      conexao.fechar(); sala = null;
      try { localStorage.removeItem(CHAVE_CONVIDADO); } catch (e) { }
      mostrarTela('menu'); avisar(m.motivo || 'Não foi possível entrar na sala.');
    }
  }

  function receberEstado(novo) {
    if (animando) { pendente = novo; return; }
    if (S && novo.n <= S.n) { atualizar(); return; }   // nada novo (só presença dos jogadores)
    esperando = false;
    if (novo.ultimaAcao === 'roll' && S) animarRolagem(novo);
    else { S = novo; assinatura = ''; atualizar(); }
  }

  function desenharLobby(status, comVoltar) {
    mostrarTela('lobby');
    const host = souAnfitriao();
    $('lobbyTitulo').textContent = 'Sala ' + sala.codigo;
    $('lobbyStatus').textContent = status || (host ? 'Convide seus amigos e comece quando todos entrarem.' : 'Você está na sala! Aguarde o anfitrião começar a partida.');

    const convite = $('lobbyConvite'); convite.replaceChildren();
    if (host && !status) {
      const link = linkConvite(sala.codigo);
      const texto = 'Bora jogar Recife Milionário! Entra na minha sala: ' + link + ' (código ' + sala.codigo + ')';
      const zap = el('a', 'Convidar pelo WhatsApp', 'botao-link'); zap.href = 'https://wa.me/?text=' + encodeURIComponent(texto); zap.target = '_blank'; zap.rel = 'noopener';
      convite.append(el('div', sala.codigo, 'codigo-sala'), zap,
        botao('Copiar link do convite', () => {
          const ok = () => avisar('Link copiado!');
          if (navigator.clipboard) navigator.clipboard.writeText(link).then(ok, () => prompt('Copie o link:', link));
          else prompt('Copie o link:', link);
        }));
      if (navigator.share) convite.append(botao('Compartilhar…', () => navigator.share({ title: 'Recife Milionário', text: texto }).catch(() => { })));
    }

    const lista = $('lobbyJogadores'); lista.replaceChildren();
    if (sala.lobby && sala.lobby.length) {
      lista.append(el('h3', 'Jogadores na sala (' + sala.lobby.length + '/8)'));
      const pers = host ? repartirPersonagens(sala.lobby.map(j => j.personagem)) : sala.lobby.map((j, i) => j.personagem || PERSONAGENS[i]);
      sala.lobby.forEach((j, i) => {
        const linha = el('div', undefined, 'lobby-jogador'); linha.dataset.personagem = pers[i];
        const im = el('img', undefined, 'lobby-retrato'); im.src = retrato(pers[i]); im.alt = NOME_PERSONAGEM[pers[i]];
        linha.append(im, (i === 0 ? '👑 ' : '🟢 ') + j.nome + (host && i === 0 ? ' (você)' : '') + ' · ' + NOME_PERSONAGEM[pers[i]]);
        lista.append(linha);
      });
    }

    const opcoes = $('lobbyOpcoes'); opcoes.replaceChildren();
    if (host && !status) {
      const modoAntes = $('lobbyModo') ? $('lobbyModo').value : 'resenha', botsAntes = $('lobbyBots') ? $('lobbyBots').value : '0';
      const modo = el('select'); modo.id = 'lobbyModo';
      [['classic', 'Clássico (até 40 rodadas)'], ['resenha', 'Resenha (25 rodadas)'], ['chaos', 'Caos Recifense (15 rodadas)'], ['turbo', 'Turbo Recife · novo (15 rodadas)']].forEach(([v, t]) => { const o = el('option', t); o.value = v; modo.append(o); });
      modo.value = modoAntes;
      const bots = el('select'); bots.id = 'lobbyBots';
      for (let n = 0; n <= 8 - sala.lobby.length; n++) { const o = el('option', n === 0 ? 'Sem bots' : n + (n === 1 ? ' bot' : ' bots')); o.value = n; bots.append(o); }
      bots.value = Math.min(+botsAntes, 8 - sala.lobby.length);
      opcoes.append(modo, bots, botao('COMEÇAR PARTIDA', comecarSala, true, 'gold'));
    }
    $('lobbySair').textContent = comVoltar ? 'Voltar ao menu' : 'Sair da sala';
  }

  function sair() {
    if (sala && S && S.phase !== 'over' && !confirm(souAnfitriao() ? 'Sair? A partida fica salva neste aparelho e você pode reabrir a sala em "Continuar partida salva".' : 'Sair da partida? Você pode voltar depois pelo menu.')) return;
    if (conexao) conexao.fechar();
    // Volta ao menu mantendo os parâmetros de teste do endereço (?texturav4, ?fps…); só o convite (?sala=) sai
    const q = new URLSearchParams(location.search); q.delete('sala');
    location.href = location.pathname + (q.toString() ? '?' + q : '');
  }

  // ---------- Menu ----------
  function comecar() {
    const nome = nomeDigitado();
    const n = +$('count').value;
    const jogadores = Array.from({ length: n }, (_, i) => i === 0 ? { name: nome, isBot: false } : { name: 'Bot ' + i, isBot: true });
    EU = 0; sala = null;
    S = R.criarPartida({ jogadores, mode: $('mode').value, ajustes: ajustesDeTeste() });
    darPersonagens(S, [personagemPreferido()]);
    abrirJogo();
  }

  function abrirJogo() {
    mostrarTela('game');
    criarTabuleiro(); assinatura = ''; niveisAntes = null; selecionado = S.players[EU].pos || 1;
    visto = null; ultimas = {}; cartoes = []; relogio = null; Object.keys(saldos).forEach(pararSaldo);
    fecharGavetas(); fecharFicha(); avisoVisto = '';
    depois();
    if (quer3d()) ligar3d();
  }

  if (!$('menu').classList.contains('hidden')) ligarVitrine();
  $('menu').style.backgroundImage = $('lobby').style.backgroundImage = 'linear-gradient(90deg,#06263c55,transparent),' + FUNDO_MENU;   // v0.9.14: pôr do sol no Recife Antigo (a imagem antiga, img/menu.webp, continua no projeto)
  try { $('name').value = localStorage.getItem(CHAVE_NOME) || ''; } catch (e) { }
  const save = lerSave();
  if (save) { $('resume').classList.remove('hidden'); if (save.anfitriao) $('resume').textContent = 'Reabrir sala ' + save.anfitriao.codigo + ' (partida salva)'; }
  const convidado = lerConvidado();
  if (convidado) { $('voltarSala').classList.remove('hidden'); $('voltarSala').textContent = 'Voltar para a sala ' + convidado.codigo; }
  const codigoUrl = Rede.limparCodigo(new URLSearchParams(location.search).get('sala'));
  if (codigoUrl.length === 5) { $('codigoSala').value = codigoUrl; $('convite').textContent = '🎉 Você foi convidado para a sala ' + codigoUrl + '! Digite seu nome e toque em Entrar.'; $('convite').classList.remove('hidden'); }

  $('start').onclick = comecar;
  // Escolha do personagem no menu (cartões com o retrato; guardada neste aparelho)
  function montarEscolha() {
    const box = $('escolhaPersonagem'); if (!box) return;
    const atual = personagemPreferido();
    box.replaceChildren();
    PERSONAGENS.forEach(n => {
      const b = el('button', undefined, 'personagem-opcao'); b.type = 'button'; b.dataset.personagem = n;
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(n === atual)); b.tabIndex = n === atual ? 0 : -1;
      const im = el('img'); im.src = retrato(n); im.alt = ''; im.loading = 'lazy';
      b.append(im, el('span', NOME_PERSONAGEM[n]));
      b.onclick = () => { try { localStorage.setItem(CHAVE_PERSONAGEM, n); } catch (e) { } montarEscolha(); box.querySelector('[aria-checked="true"]').focus(); };
      box.append(b);
    });
    // setas mudam a escolha (padrão de grupo de opções)
    box.onkeydown = e => {
      const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return;
      e.preventDefault(); const i = (PERSONAGENS.indexOf(personagemPreferido()) + k + 8) % 8;
      box.children[i].click();
    };
  }
  montarEscolha();
  $('pagarDivida').onclick = () => minha('pagarDivida');
  document.querySelectorAll('[data-gaveta]').forEach(b => { b.onclick = () => abrirGaveta(b.dataset.gaveta); });
  document.querySelectorAll('.gaveta-fechar').forEach(b => { b.onclick = fecharGavetas; });
  $('fundoGaveta').onclick = fecharGavetas;
  $('fecharFicha').onclick = fecharFicha;
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { fecharGavetas(); fecharFicha(); fecharFim(); } });
  // Computador: Espaço ou Enter faz a ação principal da vez ("Jogar dados" ou "Encerrar turno"), menos cliques por turno.
  // Não age com foco num campo, botão ou menu (lá o Enter já tem dono) nem com gaveta, ficha ou janela de decisão aberta.
  document.addEventListener('keydown', e => {
    if (!(e.key === ' ' || e.key === 'Enter') || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.target.closest && e.target.closest('input, select, textarea, button, a, summary, [contenteditable]')) return;
    if (!S || $('game').classList.contains('hidden') || document.querySelector('aside.gaveta:not(.hidden), #fichaCasa:not(.hidden), #janelaDecisao:not(.hidden), #fimDeJogo:not(.hidden)')) return;
    const b = ['roll', 'end'].map($).find(x => x && !x.disabled && !x.classList.contains('hidden') && x.offsetParent);
    if (!b) return;
    e.preventDefault(); b.click();
  });
  ['roll', 'end'].forEach(id => { $(id).setAttribute('aria-keyshortcuts', 'Space Enter'); $(id).title = 'Atalho: Espaço ou Enter'; });
  // Bots: velocidade rápida por padrão no computador (no celular continua normal); a escolha fica guardada
  const VELOCIDADE = 'recife-velocidade';
  $('speed').value = localStorage.getItem(VELOCIDADE) || (matchMedia('(pointer: coarse)').matches ? 'normal' : 'fast');
  $('speed').addEventListener('change', () => localStorage.setItem(VELOCIDADE, $('speed').value));
  // Som (js/sons.js): botão no menu inicial e opções no Menu da partida, sempre em sintonia
  function pintarSom() {
    const S0 = window.Sons; if (!S0) return;
    const ligado = S0.ligado();
    $('somMenu').setAttribute('aria-pressed', String(ligado));
    $('somMenu').textContent = ligado ? '🔊 Som ligado' : '🔇 Som desligado';
    $('somLigado').checked = ligado;
    $('somVolume').value = Math.round(S0.volume() * 100);
    $('somVolume').disabled = !ligado && !(window.Locutor && Locutor.ligado());
    if (window.Locutor) {
      const fala = Locutor.ligado();
      $('locutorMenu').setAttribute('aria-pressed', String(fala));
      $('locutorMenu').textContent = fala ? '🎙️ Locutor ligado' : '🎙️ Locutor desligado';
      $('locutorLigado').checked = fala;
    }
  }
  if (window.Sons) {
    $('somMenu').onclick = () => { Sons.ligar(!Sons.ligado()); pintarSom(); som('moeda'); };
    $('somLigado').addEventListener('change', () => { Sons.ligar($('somLigado').checked); pintarSom(); som('moeda'); });
    $('somVolume').addEventListener('input', () => Sons.definirVolume($('somVolume').value / 100));
    $('somVolume').addEventListener('change', () => som('moeda'));   // amostra do volume ao soltar
    if (window.Locutor) {
      const trocar = v => { Locutor.ligar(v); pintarSom(); if (v) falar('vez'); };   // amostra da voz ao ligar
      $('locutorMenu').onclick = () => trocar(!Locutor.ligado());
      $('locutorLigado').addEventListener('change', () => trocar($('locutorLigado').checked));
    } else { $('locutorMenu').classList.add('hidden'); $('locutorLigado').closest('label').classList.add('hidden'); }
    pintarSom();
  } else { $('somMenu').classList.add('hidden'); document.querySelectorAll('.som-opcao').forEach(e => e.classList.add('hidden')); }
  addEventListener('resize', () => { if (S && !$('game').classList.contains('hidden')) { organizarMesa(); posicionarJanela(); } });

  // ---------- Ajustes de teste (Turbo) ----------
  // Painel escondido para balancear o Turbo jogando: abra o jogo com ?ajustes no endereço.
  // Fica guardado neste aparelho; numa sala, valem os ajustes de quem cria a sala.
  const CHAVE_AJUSTES = 'recife-ajustes';
  const painelAjustes = /[?&#]ajustes\b/.test(location.search + location.hash);
  function lerAjustes() { try { return JSON.parse(localStorage.getItem(CHAVE_AJUSTES)) || null; } catch (e) { return null; } }
  function ajustesDeTeste() { return painelAjustes ? lerAjustes() : null; }
  function mostrarAjustes() {
    const a = Object.assign({}, R.PADRAO_TURBO, lerAjustes() || {});
    $('ajDinheiro').value = a.dinheiro; $('ajRodadas').value = a.rodadas; $('ajLeilao').value = Math.round(a.leilao * 100);
    $('ajDinheiroVer').textContent = R.fmt(a.dinheiro); $('ajRodadasVer').textContent = a.rodadas; $('ajLeilaoVer').textContent = Math.round(a.leilao * 100) + '%';
  }
  function guardarAjustes() {
    const a = { dinheiro: +$('ajDinheiro').value, rodadas: +$('ajRodadas').value, leilao: +$('ajLeilao').value / 100 }, p = R.PADRAO_TURBO;
    if (a.dinheiro === p.dinheiro && a.rodadas === p.rodadas && a.leilao === p.leilao) localStorage.removeItem(CHAVE_AJUSTES);
    else localStorage.setItem(CHAVE_AJUSTES, JSON.stringify(a));
    mostrarAjustes();
  }
  if (painelAjustes) {
    $('ajustes').classList.remove('hidden');
    ['ajDinheiro', 'ajRodadas', 'ajLeilao'].forEach(id => { $(id).oninput = guardarAjustes; });
    $('ajPadrao').onclick = () => { localStorage.removeItem(CHAVE_AJUSTES); mostrarAjustes(); };
    mostrarAjustes();
  }
  $('resume').onclick = () => {
    const s = lerSave(); if (!s) { avisar('Não foi possível recuperar a partida.'); return; }
    S = s.estado;
    if (s.anfitriao) criarSala(s.anfitriao); else { sala = null; EU = 0; abrirJogo(); }
  };
  $('criarSala').onclick = () => { S = null; criarSala(); };
  $('entrarSala').onclick = () => entrarSala($('codigoSala').value);
  $('codigoSala').onkeydown = e => { if (e.key === 'Enter') entrarSala($('codigoSala').value); };
  $('voltarSala').onclick = () => entrarSala(convidado.codigo);
  $('lobbySair').onclick = sair;
  $('toMenu').onclick = sair;
  $('visao3d').onclick = () => vista3d || abrindo3d ? desligar3d() : ligar3d();
  $('roll').onclick = () => minha('roll');
  $('payJail').onclick = () => minha('payJail');
  $('buy').onclick = () => minha('buy');
  $('leiloar').onclick = () => minha('auction');
  $('construirAqui').onclick = () => minha('build', { tile: +$('construirAqui').dataset.casa });
  // No Turbo, "Agora não" já encerra a jogada (não há mais nada a decidir ali)
  $('pularObra').onclick = () => { obraDispensada = chaveObra(); if (S.mode === 'turbo' && vezLivre() && S.phase === 'end') minha('endTurn'); else atualizar(); };
  $('end').onclick = () => minha(S.phase === 'buy' ? 'auction' : 'endTurn');

  // Usado pelos testes automáticos
  window.__jogo = { estado: () => S, enviar, eu: () => EU, sala: () => sala, vista3d: () => vista3d, redesenhar: () => atualizar() };
})();
