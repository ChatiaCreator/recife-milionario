/*
 * Recife Milionário — interface (V0.4.5)
 *
 * Esta parte só DESENHA o estado e ENVIA ações para Regras.aplicarAcao.
 * Nenhuma regra do jogo mora aqui.
 *
 * EU = índice do jogador deste aparelho. Hoje é sempre 0; no multiplayer (V0.5)
 * esse valor virá do servidor quando o jogador entrar na sala.
 */
(function () {
  'use strict';
  const R = window.Regras, Bots = window.Bots;
  const { NOMES, PROPS, IDS, ESTAGIOS, CARTAS, fmt } = R;
  const $ = id => document.getElementById(id);

  const EU = 0;
  const CHAVE_SAVE = 'recife-v045-save', CHAVE_NOME = 'recife-nome';
  const CORES_GRUPO = ['#87502d', '#79cde8', '#e27daf', '#e99b38', '#d65454', '#e6c246', '#329c64', '#325da8', '#9ba6ae', '#a4bfbf'];
  const CORES_JOG = ['#258eff', '#ef5350', '#44c57a', '#ffb436', '#b874ff', '#ff75b4', '#18cbd1', '#eee'];
  const ARTE = { 1: 'img/ibura.webp', 3: 'img/jordao.webp', 6: 'img/afogados.webp', 8: 'img/estancia.webp', 9: 'img/imbiribeira.webp', 11: 'img/arruda.webp' };
  // Imóveis ainda sem ilustração: emoji temático + fundo na cor do grupo
  const EMOJI = { 13: '🛒', 14: '🏠', 16: '🎓', 18: '🏘️', 19: '🌳', 21: '⛪', 23: '🔔', 24: '🎭', 26: '⚽', 27: '🌸', 29: '🌴', 31: '🏛️', 32: '💻', 34: '⭐', 37: '🦀', 39: '🏖️' };
  const SIMBOLO = { 0: '🏁', 2: '🎁', 4: '💸', 5: '🚇', 7: '⚠️', 10: '🚓', 12: '⚡', 15: '🚌', 17: '🎁', 20: '🏖️', 22: '⚠️', 25: '✈️', 28: '💧', 30: '🚨', 33: '🎁', 35: '⚓', 36: '⚠️', 38: '💸' };
  // Nomes longos com hífen opcional (­) para não quebrar no meio da palavra de qualquer jeito
  const H = '­';
  const ROTULO = { 9: 'Imbiri' + H + 'beira', 10: 'Dele' + H + 'gacia', 13: 'Encruzi' + H + 'lhada', 14: 'Casa Ama' + H + 'rela', 15: 'Terminal', 19: 'Mada' + H + 'lena', 20: 'Folga na praia', 22: 'Deu Aper' + H + 'reio', 7: 'Deu Aper' + H + 'reio', 36: 'Deu Aper' + H + 'reio', 25: 'Aero' + H + 'porto', 30: 'Vá preso' };

  let S = null;            // estado atual da partida
  let animando = false, timer = null, selecionado = 1;
  let posVisual = null, trilha = [], dadosTemp = null, assinatura = '';
  const casas = [];        // referências das 40 casas (criadas uma vez só)

  const el = (tag, txt, cls) => { const e = document.createElement(tag); if (txt !== undefined) e.textContent = txt; if (cls) e.className = cls; return e; };
  const botao = (txt, fn, ativo = true, cls) => { const b = el('button', txt, cls); b.disabled = !ativo; b.onclick = fn; return b; };
  const d6 = () => 1 + Math.floor(Math.random() * 6);
  const dormir = ms => new Promise(r => setTimeout(r, ms));
  const rapido = () => S && S.players[R.quemJoga(S) ?? 0] && S.players[R.quemJoga(S) ?? 0].isBot && $('speed').value === 'fast';
  const vezLivre = () => S.turn === EU && R.quemJoga(S) === EU && !S.auction && !S.offer && !animando && (S.phase === 'roll' || S.phase === 'end');

  function avisar(msg) {
    const a = $('aviso'); a.textContent = msg; a.classList.remove('hidden');
    clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.add('hidden'), 2600);
  }

  // ---------- Envio de ações ----------
  function enviar(acao) {
    if (animando || !S) return false;
    if (acao.type === 'roll' && !acao.dice) acao.dice = [d6(), d6()];
    const r = R.aplicarAcao(S, acao);
    if (!r.ok) {
      if (S.players[acao.player] && !S.players[acao.player].isBot) avisar(r.erro);
      else console.warn('Bot tentou ação inválida', acao, r.erro);
      return false;
    }
    if (acao.type === 'roll') animarRolagem(r.estado);
    else { S = r.estado; depois(); }
    return true;
  }
  const minha = (type, extra) => enviar(Object.assign({ type, player: EU }, extra));

  function depois() { salvar(); atualizar(); agendar(); }

  // Ação segura caso um bot proponha algo inválido (evita travar a partida)
  function acaoReserva(id) {
    if (S.offer) return { type: 'respond', player: id, accept: false };
    if (S.auction) return { type: 'fold', player: id };
    if (S.phase === 'buy') return { type: 'auction', player: id };
    if (S.phase === 'roll') return { type: 'roll', player: id };
    return { type: 'endTurn', player: id };
  }

  function agendar() {
    clearTimeout(timer);
    if (!S || animando || S.phase === 'over') return;
    const ator = R.quemJoga(S);
    if (ator === null || !S.players[ator].isBot) return;
    const atraso = rapido() ? 180 : S.auction ? 380 : 650;
    timer = setTimeout(() => {
      if (!S || animando || R.quemJoga(S) !== ator) return;
      const a = Bots.decidir(S, ator);
      if (!a || !enviar(a)) enviar(acaoReserva(ator));
    }, atraso);
  }

  async function animarRolagem(novo) {
    animando = true; clearTimeout(timer);
    const quem = S.turn, origem = S.players[quem].pos, fast = rapido();
    trilha = [];
    atualizar();
    try {
      for (let j = 0; j < (fast ? 4 : 9); j++) { dadosTemp = [d6(), d6()]; pintarDados(true); await dormir(fast ? 55 : 85); }
      dadosTemp = novo.dice; pintarDados(false, novo.dice[0] + novo.dice[1]);
      $('guide').firstChild.textContent = S.players[quem].name + ' tirou ' + novo.dice[0] + ' + ' + novo.dice[1] + ' = ' + (novo.dice[0] + novo.dice[1]) + '!';
      await dormir(fast ? 100 : 350);
      if (novo.lastMove) {
        for (let j = 1; j <= novo.lastMove.steps; j++) {
          const pos = (origem + j) % 40;
          posVisual = { [quem]: pos }; trilha.push(pos);
          pintarPeoes(); await dormir(fast ? 45 : 145);
        }
      }
    } finally {
      animando = false; posVisual = null; trilha = []; dadosTemp = null;
      S = novo; selecionado = S.players[S.turn].pos;
      depois();
    }
  }

  // ---------- Salvar / continuar ----------
  function salvar() {
    if (animando || !S) return;
    try {
      if (S.phase === 'over') localStorage.removeItem(CHAVE_SAVE);
      else localStorage.setItem(CHAVE_SAVE, JSON.stringify(S));
    } catch (e) { /* modo anônimo ou sem espaço: segue sem salvar */ }
  }
  function lerSave() {
    try {
      const s = JSON.parse(localStorage.getItem(CHAVE_SAVE));
      if (s && s.versao === '0.4.5' && Array.isArray(s.players) && s.players.length >= 2 && s.phase !== 'over') return s;
    } catch (e) { }
    return null;
  }

  // ---------- Tabuleiro (criado uma vez) ----------
  function criarTabuleiro() {
    const b = $('board'); b.replaceChildren(); casas.length = 0;
    const centro = el('div', undefined, 'center');
    centro.style.backgroundImage = 'linear-gradient(#052c4310,#052c4330),url(img/cidade.webp)';
    const logo = el('img'); logo.src = 'img/logo.webp'; logo.alt = '';
    const dados = el('div'); dados.id = 'dice';
    centro.append(logo, dados); b.append(centro);

    NOMES.forEach((nome, i) => {
      const t = el('div', undefined, 'tile');
      const x = i <= 10 ? 11 - i : i <= 20 ? 1 : i <= 30 ? i - 19 : 11;
      const y = i <= 10 ? 11 : i <= 20 ? 21 - i : i <= 30 ? 1 : i - 29;
      t.style.gridColumn = x; t.style.gridRow = y;
      t.style.borderTopColor = PROPS[i] ? CORES_GRUPO[PROPS[i].group] : '#e1c27a';
      if (ARTE[i]) { const im = el('img', undefined, 'tile-art'); im.src = ARTE[i]; im.alt = ''; im.loading = 'lazy'; t.append(im); }
      else if (EMOJI[i]) {
        t.classList.add('sem-arte'); t.append(el('span', EMOJI[i], 'emoji'));
        t.style.background = 'linear-gradient(160deg,#fff8e6 35%,' + CORES_GRUPO[PROPS[i].group] + '66)';
      }
      t.append(el('span', ROTULO[i] || nome, 'nome'));
      let preco = null;
      if (PROPS[i]) { preco = el('small'); t.append(preco); }
      if (SIMBOLO[i]) t.append(el('span', SIMBOLO[i], 'symbol'));
      const peoes = el('div', undefined, 'tokens'); t.append(peoes);
      t.title = nome + (PROPS[i] ? ' — ' + fmt(PROPS[i].price) : '');
      t.onclick = () => { selecionado = i; atualizarDetalhe(); atualizarGestao(); };
      b.append(t);
      casas.push({ el: t, preco, peoes });
    });
  }

  function pintarDados(rolando, total) {
    const d = $('dice'); if (!d) return;
    d.replaceChildren(); d.classList.toggle('rolling', rolando);
    for (const n of (dadosTemp || S.dice)) {
      const f = el('span', String.fromCodePoint(0x267f + n), 'die'); f.setAttribute('aria-label', 'Dado ' + n); d.append(f);
    }
    const soma = total || (!animando && S.last);
    if (!rolando && soma) d.append(el('b', '= ' + soma));
  }

  function pintarPeoes() {
    const posDe = j => posVisual && posVisual[j] !== undefined ? posVisual[j] : S.players[j].pos;
    const atual = posDe(S.turn);
    casas.forEach((c, i) => {
      c.el.classList.toggle('current-tile', i === atual);
      c.el.classList.toggle('trail', trilha.includes(i));
      c.peoes.replaceChildren();
      S.players.forEach((p, j) => {
        if (p.dead || posDe(j) !== i) return;
        const k = el('span', undefined, 'token' + (j === S.turn ? ' turn-token' : ''));
        k.style.background = CORES_JOG[j]; k.title = p.name; c.peoes.append(k);
      });
    });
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
    $('round').textContent = 'Rodada ' + Math.min(S.round, S.limit) + '/' + S.limit;
    atualizarJogadores();
    atualizarGuia();
    $('message').textContent = S.message;
    $('log').replaceChildren(...S.log.slice(0, 30).map(t => el('p', t)));
    atualizarBotoes();
    atualizarCompra();
    atualizarLeilao();
    atualizarProposta();
    atualizarDetalhe();
    $('event').textContent = S.event ? 'Evento: ' + S.event.name + ' · aluguel x' + S.event.factor + ' em ' + R.doGrupo(S.event.group).map(k => NOMES[k]).join(', ') + ' (casas piscando)' : '';

    // Painéis com formulários só são recriados quando algo relevante muda,
    // para não apagar o que você está escolhendo.
    const me = S.players[EU];
    const nova = JSON.stringify([S.turn, S.phase, !!S.offer, !!S.auction, animando, me.hand, me.used, me.cash, S.owners, S.levels, S.mortgages, S.players.map(p => p.dead)]);
    if (nova !== assinatura) { assinatura = nova; atualizarCarteira(); atualizarGestao(); atualizarCartas(); atualizarTroca(); }
  }

  function atualizarJogadores() {
    const box = $('players'); box.replaceChildren();
    S.players.forEach((p, j) => {
      const e = el('div', undefined, 'player' + (j === S.turn ? ' active' : '') + (p.dead ? ' faliu' : ''));
      e.style.borderLeftColor = CORES_JOG[j];
      const av = el('span', String(j + 1), 'avatar'); av.style.background = CORES_JOG[j];
      const tags = [p.preso && '🚓 preso', p.shield && '🛡️ proteção', p.boost && '⚡ aluguel x2', p.discount && '🏷️ desconto', p.skip && '⏸️ perde turno'].filter(Boolean).join(' ');
      e.append(av, el('b', p.name + (j === EU ? ' (você)' : '')), el('div', p.dead ? 'Faliu' : fmt(p.cash)), el('small', 'Patrimônio: ' + fmt(R.patrimonio(S, j))));
      if (tags) e.append(el('span', tags, 'tags'));
      box.append(e);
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

  function atualizarBotoes() {
    const ator = R.quemJoga(S), me = S.players[EU];
    const minhaVez = ator === EU && S.turn === EU && !animando && !S.offer && !S.auction && S.phase !== 'over';
    const compra = minhaVez && S.phase === 'buy';
    const roll = $('roll'), fianca = $('payJail'), comprar = $('buy'), fim = $('end');
    roll.classList.toggle('hidden', !(minhaVez && S.phase === 'roll'));
    roll.textContent = me.preso ? '🎲 Tentar dupla' : '🎲 Jogar dados';
    fianca.classList.toggle('hidden', !(minhaVez && S.phase === 'roll' && me.preso));
    fianca.textContent = 'Pagar fiança (' + fmt(R.FIANCA) + ')';
    fianca.disabled = me.cash < R.FIANCA;
    comprar.classList.toggle('hidden', !compra);
    comprar.disabled = !compra || me.cash < PROPS[me.pos].price;
    fim.classList.toggle('hidden', !(minhaVez && (S.phase === 'buy' || S.phase === 'end')));
    fim.classList.toggle('primary', S.phase === 'end');
    fim.textContent = compra ? 'Não comprar / leilão' : S.extra && !me.preso ? 'Jogar novamente' : 'Encerrar turno';
  }

  function atualizarCompra() {
    const box = $('purchase'), p = S.players[EU], q = PROPS[p.pos];
    const mostrar = S.turn === EU && S.phase === 'buy' && !animando && !S.offer;
    box.classList.toggle('hidden', !mostrar); box.replaceChildren();
    if (!mostrar) return;
    if (ARTE[p.pos]) { const im = el('img'); im.src = ARTE[p.pos]; im.alt = NOMES[p.pos]; box.append(im); }
    box.append(el('strong', 'Você chegou em ' + NOMES[p.pos] + '!'), el('p', 'Preço: ' + fmt(q.price)),
      el('p', q.group === 9 ? 'Aluguel: depende dos dados' : q.group === 8 ? 'Aluguel: ' + fmt(25) + ' (dobra a cada transporte seu)' : 'Aluguel inicial: ' + fmt(q.rent)),
      el('p', p.cash >= q.price ? 'Saldo após compra: ' + fmt(p.cash - q.price) : 'Saldo insuficiente. Mande a leilão.'));
  }

  function atualizarLeilao() {
    const box = $('auction'), a = S.auction;
    box.classList.toggle('hidden', !a); box.replaceChildren();
    if (!a) return;
    box.append(el('b', '🔨 Leilão: ' + NOMES[a.tile] + ' (vale ' + fmt(PROPS[a.tile].price) + ')'),
      el('p', a.winner < 0 ? 'Sem lance ainda • mínimo ' + fmt(a.min) : 'Lance atual: ' + fmt(a.bid) + ' • ' + S.players[a.winner].name),
      el('p', 'Vez de ' + S.players[a.next].name));
    if (a.next === EU) {
      const cash = S.players[EU].cash, m = R.lanceMinimo(a), m2 = m + 40;
      box.append(botao('Lance de ' + fmt(m), () => minha('bid', { amount: m }), cash >= m, 'verde'),
        botao('Lance de ' + fmt(m2), () => minha('bid', { amount: m2 }), cash >= m2, 'verde'),
        botao('Desistir', () => minha('fold'), true, 'vermelho'));
    }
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
    d.replaceChildren();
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

  function atualizarGestao() {
    const box = $('manage'); box.replaceChildren();
    const i = selecionado;
    if (S.owners[i] !== EU) return;
    const ok = vezLivre();
    box.append(el('b', NOMES[i]),
      botao('Construir (' + fmt(PROPS[i].cost || 0) + ')', () => minha('build', { tile: i }), ok && R.podeConstruir(S, i, EU)),
      botao('Vender construção', () => minha('sell', { tile: i }), ok && R.podeVender(S, i, EU)),
      botao('Hipotecar (+' + fmt(PROPS[i].price / 2) + ')', () => minha('mortgage', { tile: i }), ok && R.podeHipotecar(S, i, EU)),
      botao('Resgatar (' + fmt(R.custoResgate(i)) + ')', () => minha('redeem', { tile: i }), ok && R.podeResgatar(S, i, EU)));
    if (!ok) box.append(el('small', 'Disponível no seu turno, antes ou depois de jogar os dados.'));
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
    me.hand.forEach((id, j) => {
      const c = CARTAS[id];
      st.append(botao(c[0] + ' — ' + desc[c[1]](c), () => minha('useCard', { index: j, target: +alvo.value }), ok));
    });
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

  // ---------- Menu ----------
  function comecar() {
    const nome = $('name').value.trim() || 'Jogador';
    try { localStorage.setItem(CHAVE_NOME, nome); } catch (e) { }
    const n = +$('count').value;
    const jogadores = Array.from({ length: n }, (_, i) => i === EU ? { name: nome, isBot: false } : { name: 'Bot ' + i, isBot: true });
    S = R.criarPartida({ jogadores, mode: $('mode').value });
    abrirJogo();
  }

  function abrirJogo() {
    $('menu').classList.add('hidden'); $('game').classList.remove('hidden');
    criarTabuleiro(); assinatura = ''; selecionado = S.players[EU].pos || 1;
    depois();
  }

  $('menu').style.backgroundImage = 'linear-gradient(90deg,#06263c55,transparent),url(img/menu.webp)';
  try { $('name').value = localStorage.getItem(CHAVE_NOME) || ''; } catch (e) { }
  if (lerSave()) $('resume').classList.remove('hidden');
  $('start').onclick = comecar;
  $('resume').onclick = () => { const s = lerSave(); if (!s) { avisar('Não foi possível recuperar a partida.'); return; } S = s; abrirJogo(); };
  $('toMenu').onclick = () => location.reload();
  $('roll').onclick = () => minha('roll');
  $('payJail').onclick = () => minha('payJail');
  $('buy').onclick = () => minha('buy');
  $('end').onclick = () => minha(S.phase === 'buy' ? 'auction' : 'endTurn');

  // Usado pelos testes automáticos
  window.__jogo = { estado: () => S, enviar, EU };
})();
