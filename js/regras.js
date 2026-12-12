/*
 * Recife Milionário — motor de regras (V0.4.5)
 *
 * Este arquivo NÃO mexe na tela. Ele só sabe:
 *   - criar uma partida:            Regras.criarPartida({...})
 *   - aplicar uma ação ao estado:   Regras.aplicarAcao(estado, acao) -> {ok, estado, erro}
 *   - dizer quem precisa agir:      Regras.quemJoga(estado)
 *
 * Toda ação traz o campo `player` (índice do jogador que está agindo) e é
 * validada aqui. Assim, no multiplayer (V0.5), o servidor pode rodar este
 * mesmo arquivo, receber ações dos celulares e devolver o estado novo.
 *
 * Os dados NÃO são sorteados aqui: chegam dentro da ação {type:'roll', dice:[a,b]}.
 * Hoje quem sorteia é a interface; no multiplayer será o servidor.
 * Cartas e eventos usam um gerador pseudoaleatório guardado no próprio estado (seed).
 */
(function (root) {
  'use strict';

  // ---------- Dados do tabuleiro ----------
  const NOMES = ['Partida', 'Ibura', 'Deu Bom', 'Jordão', 'IPTU', 'Metrô', 'Afogados', 'Deu Aperreio', 'Estância', 'Imbiribeira',
    'Delegacia', 'Arruda', 'Energia', 'Encruzilhada', 'Casa Amarela', 'Terminal Integrado', 'Várzea', 'Deu Bom', 'Torre', 'Madalena',
    'Folga na praia', 'Carmo', 'Deu Aperreio', 'Alto da Sé', 'Olinda', 'Aeroporto', 'Aflitos', 'Graças', 'Água', 'Jaqueira',
    'Vá à delegacia', 'Recife Antigo', 'Porto Digital', 'Deu Bom', 'Marco Zero', 'Porto', 'Deu Aperreio', 'Pina', 'Taxa de luxo', 'Boa Viagem'];

  // price/rent em R$ mil. group 8 = transportes, group 9 = serviços (energia/água)
  const PROPS = {
    1: { price: 80, rent: 8, group: 0 }, 3: { price: 100, rent: 12, group: 0 },
    6: { price: 120, rent: 14, group: 1 }, 8: { price: 140, rent: 18, group: 1 }, 9: { price: 160, rent: 20, group: 1 },
    11: { price: 180, rent: 22, group: 2 }, 13: { price: 200, rent: 26, group: 2 }, 14: { price: 220, rent: 30, group: 2 },
    16: { price: 240, rent: 34, group: 3 }, 18: { price: 260, rent: 38, group: 3 }, 19: { price: 280, rent: 42, group: 3 },
    21: { price: 300, rent: 46, group: 4 }, 23: { price: 320, rent: 50, group: 4 }, 24: { price: 340, rent: 54, group: 4 },
    26: { price: 360, rent: 58, group: 5 }, 27: { price: 380, rent: 62, group: 5 }, 29: { price: 400, rent: 66, group: 5 },
    31: { price: 420, rent: 70, group: 6 }, 32: { price: 450, rent: 78, group: 6 }, 34: { price: 480, rent: 86, group: 6 },
    37: { price: 520, rent: 95, group: 7 }, 39: { price: 600, rent: 110, group: 7 },
    5: { price: 200, rent: 25, group: 8 }, 15: { price: 200, rent: 25, group: 8 }, 25: { price: 200, rent: 25, group: 8 }, 35: { price: 200, rent: 25, group: 8 },
    12: { price: 150, rent: 0, group: 9 }, 28: { price: 150, rent: 0, group: 9 }
  };
  const ALUGUEIS = [[40, 120, 300, 450], [60, 180, 500, 700], [70, 200, 550, 750], [90, 250, 700, 875], [100, 300, 750, 950], [110, 330, 800, 975],
    [130, 390, 900, 1100], [150, 450, 1000, 1200], [170, 500, 1100, 1300], [190, 550, 1200, 1400], [210, 600, 1300, 1500], [230, 700, 1450, 1650],
    [250, 750, 1550, 1750], [270, 800, 1650, 1850], [290, 875, 1750, 2000], [310, 925, 1850, 2100], [330, 975, 1950, 2200], [350, 1100, 2100, 2350],
    [390, 1200, 2250, 2500], [430, 1300, 2450, 2750], [475, 1450, 2650, 3000], [550, 1650, 3000, 3500]];
  const IDS = Object.keys(PROPS).map(Number).sort((a, b) => a - b);
  IDS.filter(i => PROPS[i].group < 8).forEach((i, j) => {
    PROPS[i].rents = ALUGUEIS[j];
    PROPS[i].cost = [50, 50, 100, 100, 150, 150, 200, 200][PROPS[i].group];
  });
  const ESTAGIOS = ['Terreno', 'Casa', 'Sobrado', 'Edifício', 'Complexo'];

  const CASAS_SORTE = [2, 17, 33], CASAS_REVES = [7, 22, 36], DELEGACIA = 10, VA_DELEGACIA = 30;
  const FIANCA = 50, BONUS_PARTIDA = 200, DINHEIRO_INICIAL = 2000;

  const SORTE = [['Galo da Madrugada', 150], ['Rei do caranguejo', 100], ['Espetinho milionário', 70], ['Frevo premiado', 80], ['Achou dinheiro no bolso', 20], ['Vendeu água de coco', 40], ['São João arretado', 90], ['Turista alugou sua casa', 120], ['Feira rendeu', 60], ['Pix recebido', 50], ['Bônus do trabalho', 100], ['Frete bem pago', 70], ['Restaurante lotado', 110], ['Desconto inesperado', 30], ['Venda de tapioca', 40], ['Reembolso da passagem', 20], ['Prêmio de decoração', 80], ['Cliente pagou adiantado', 100], ['Venda no Recife Antigo', 130], ['Fim de semana na praia', 60], ['Açaí fez sucesso', 50], ['Brechó bombou', 70], ['Artesanato vendido', 60], ['Festa de bairro', 80], ['Estacionamento lotado', 90], ['Economizou na obra', 50], ['Bolo de rolo esgotado', 40], ['Mercado movimentado', 90], ['Negócio fechado', 150], ['Oxe, tô rico!', 200]];
  const REVES = [['Recife virou Veneza', 80], ['Pix errado', 40], ['Conta da resenha', 60], ['Pneu furado', 30], ['Ar-condicionado quebrou', 50], ['Obra atrasou', 90], ['Telhado vazando', 70], ['Multa de trânsito', 50], ['Conta de energia', 40], ['Internet caiu', 20], ['Comprou demais na feira', 30], ['Perdeu o ônibus', 20], ['Celular quebrou', 60], ['Conserto do carro', 100], ['Cadeira de praia quebrou', 20], ['Chuva no churrasco', 40], ['Geladeira deu ruim', 80], ['Taxa inesperada', 50], ['Almoço saiu caro', 30], ['Chaveiro de emergência', 20], ['Vazamento de água', 60], ['Mudança de última hora', 70], ['Estacionamento caro', 30], ['Reforma do banheiro', 100], ['Mercadoria estragou', 60], ['Portão emperrou', 40], ['Atraso na entrega', 50], ['Agamenon travada', 0], ['Ônibus errado', 0], ['Aperreio danado', 120]];
  const CARTAS = [['Obra interminável', 'fee', 60], ['Fiscalização surpresa', 'fee', 100], ['Desenrola, meu patrão', 'discount', 0], ['Blindado, visse?', 'shield', 0], ['Aluguel abusado', 'boost', 0], ['Ônibus errado', 'skip', 0], ['Conheço um pedreiro', 'cash', 50], ['Caranguejo da sorte', 'cash', 40], ['Pix surpresa', 'cash', 75], ['Taxa de manutenção', 'fee', 40], ['Seguro residencial', 'shield', 0], ['Desconto de amigo', 'discount', 0], ['Temporada turística', 'boost', 0], ['Engarrafamento', 'skip', 0], ['Bolo de rolo premiado', 'cash', 60], ['Frete perdido', 'fee', 50], ['Proteção do mangue', 'shield', 0], ['Cupom de aluguel', 'discount', 0], ['Festival gastronômico', 'cash', 90], ['Conta atrasada', 'fee', 80]];
  const EVENTOS = [['Carnaval', 6, 2], ['Verão na praia', 7, 2], ['São João', 2, 1.5], ['Clássico de futebol', 2, 2], ['Chuva forte', 1, .5], ['Feira de bairro', 0, 1.5], ['Festival de Olinda', 4, 2], ['Semana universitária', 3, 1.5], ['Festa na Jaqueira', 5, 1.5], ['Congresso de tecnologia', 6, 1.5], ['Trânsito intenso', 8, .5], ['Férias escolares', 8, 1.5], ['Economia de energia', 9, .5], ['Calorão', 9, 1.5], ['Reforma da orla', 7, .5], ['Festival cultural', 4, 1.5], ['Comércio aquecido', 1, 1.5], ['Mercado em baixa', 5, .5], ['Obras no bairro', 3, .5], ['Fim de semana popular', 0, 2]];
  const LIMITE_RODADAS = { classic: 40, resenha: 25, chaos: 15, turbo: 15 };
  // Turbo Recife (Gameplay V2): partida curta, menos dinheiro e construção ao parar no próprio imóvel
  const DINHEIRO_DO_MODO = { turbo: 1500 };
  // Turbo: quem joga depois começa uma casa à frente e com R$ 50 mil a mais por posição.
  // Simulador (Etapa 3): sem isso o 1º jogador vencia 55% com 2 jogadores, 30% com 4 e 17,5% com 8; com isso, 50,5%, 27% e 10,6%.
  const VANTAGEM_TURBO = { casas: 1, dinheiro: 50 };

  // ---------- Utilidades ----------
  const fmt = n => 'R$ ' + Math.round(n * 1000).toLocaleString('pt-BR');
  const clonar = s => JSON.parse(JSON.stringify(s));
  const doGrupo = g => IDS.filter(k => PROPS[k].group === g);
  const grupoDe = i => doGrupo(PROPS[i].group);

  // gerador pseudoaleatório (mulberry32) guardado no estado: mesmo seed => mesma sequência
  function aleatorio(s) {
    s.seed = (s.seed + 0x6D2B79F5) | 0;
    let t = s.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const sortear = (s, lista) => lista[Math.floor(aleatorio(s) * lista.length)];

  function dizer(s, texto) {
    s.message = texto;
    s.log.unshift(texto);
    if (s.log.length > 100) s.log.length = 100;
  }

  // ---------- Consultas (não alteram o estado) ----------
  const completo = (s, i, o) => grupoDe(i).every(k => s.owners[k] === o && !s.mortgages[k]);
  const temGrupoTodo = (s, i, o) => grupoDe(i).every(k => s.owners[k] === o);

  function aluguel(s, i, dono, pagador) {
    const q = PROPS[i];
    if (s.mortgages[i]) return 0;
    const n = grupoDe(i).filter(k => s.owners[k] === dono && !s.mortgages[k]).length;
    const dados = s.last || 7;
    let base = q.group === 8 ? 25 * 2 ** (n - 1)
      : q.group === 9 ? dados * (n === 2 ? 10 : 4)
        : s.levels[i] ? q.rents[s.levels[i] - 1]
          : q.rent * (completo(s, i, dono) ? 2 : 1);
    const ev = s.event && s.event.group === q.group ? s.event.factor : 1;
    const turbo = s.players[dono] && s.players[dono].boost ? 2 : 1;
    const desconto = pagador !== undefined && s.players[pagador] && s.players[pagador].discount ? 0.5 : 1;
    return Math.round(base * ev * turbo * desconto);
  }

  const podeConstruirClassico = (s, i, o) => s.owners[i] === o && PROPS[i].group < 8 && completo(s, i, o) && (s.levels[i] || 0) < 4 &&
    (s.levels[i] || 0) === Math.min(...grupoDe(i).map(k => s.levels[k] || 0)) && s.players[o].cash >= PROPS[i].cost;
  // Turbo: constrói ao PARAR no próprio imóvel (s.obra), um nível por visita, sem precisar do bairro completo.
  // Só o Complexo (nível 4) exige o bairro completo. Preços e aluguéis são os mesmos.
  const motivoSemObra = (s, i, o) => {
    if (s.obra !== i || s.owners[i] !== o || !PROPS[i] || PROPS[i].group >= 8 || s.mortgages[i]) return 'fora';
    const n = s.levels[i] || 0;
    if (n >= 4) return 'maximo';
    if (n === 3 && !completo(s, i, o)) return 'bairro';
    if (s.players[o].cash < PROPS[i].cost) return 'saldo';
    return null;
  };
  const podeConstruir = (s, i, o) => s.mode === 'turbo' ? !motivoSemObra(s, i, o) : podeConstruirClassico(s, i, o);
  const podeVender = (s, i, o) => s.owners[i] === o && s.levels[i] > 0 && s.levels[i] === Math.max(...grupoDe(i).map(k => s.levels[k] || 0));
  const podeHipotecar = (s, i, o) => s.owners[i] === o && !s.mortgages[i] && !grupoDe(i).some(k => s.levels[k] > 0);
  const custoResgate = i => Math.ceil(PROPS[i].price * 0.55);
  const podeResgatar = (s, i, o) => s.owners[i] === o && !!s.mortgages[i] && s.players[o].cash >= custoResgate(i);
  const negociavel = (s, i) => !!PROPS[i] && !s.mortgages[i] && !grupoDe(i).some(k => s.levels[k] > 0);

  function patrimonio(s, idx) {
    const p = s.players[idx];
    return p.cash + IDS.filter(k => s.owners[k] === idx).reduce((t, k) =>
      t + PROPS[k].price + (s.levels[k] || 0) * (PROPS[k].cost || 0) - (s.mortgages[k] ? custoResgate(k) : 0), 0);
  }

  // Quem precisa agir agora (para a interface e os bots saberem de quem é a vez)
  function quemJoga(s) {
    if (s.phase === 'over') return null;
    if (s.offer) return s.offer.to;
    if (s.auction) return s.auction.next;
    return s.turn;
  }

  // ---------- Operações internas (alteram o estado) ----------
  function construir(s, i, o) { if (!podeConstruir(s, i, o)) return false; s.players[o].cash -= PROPS[i].cost; s.levels[i] = (s.levels[i] || 0) + 1; if (s.mode === 'turbo') s.obra = null; return true; }
  function vender(s, i, o) { if (!podeVender(s, i, o)) return false; s.levels[i]--; if (!s.levels[i]) delete s.levels[i]; s.players[o].cash += PROPS[i].cost / 2; return true; }
  function hipotecar(s, i, o) { if (!podeHipotecar(s, i, o)) return false; s.mortgages[i] = true; s.players[o].cash += PROPS[i].price / 2; return true; }
  function resgatar(s, i, o) { if (!podeResgatar(s, i, o)) return false; s.players[o].cash -= custoResgate(i); delete s.mortgages[i]; return true; }

  // Cobra `valor` do jogador. Se faltar dinheiro, vende construções e hipoteca.
  // Se ainda faltar: falência. Os imóveis vão para o credor (se for um jogador)
  // ou voltam para o banco (se a dívida for com o banco).
  function cobrar(s, pagador, valor, credor) {
    const p = s.players[pagador];
    let mudou = true;
    while (p.cash < valor && mudou) { mudou = false; for (const k of IDS) if (p.cash < valor && vender(s, k, pagador)) mudou = true; }
    for (const k of IDS) if (p.cash < valor) hipotecar(s, k, pagador);
    const pago = Math.min(p.cash, valor);
    p.cash -= pago;
    const temCredor = credor !== undefined && credor !== null && !s.players[credor].dead;
    if (temCredor) s.players[credor].cash += pago;
    if (pago >= valor) return true;

    // Falência
    const meus = IDS.filter(k => s.owners[k] === pagador);
    for (const k of meus) {
      delete s.levels[k];
      if (temCredor) s.owners[k] = credor; // hipotecas continuam valendo para o novo dono
      else { delete s.owners[k]; delete s.mortgages[k]; }
    }
    const destino = meus.length ? (temCredor ? ' Imóveis passaram para ' + s.players[credor].name + '.' : ' Imóveis voltaram ao banco.') : '';
    if (s.mode !== 'classic' && !p.rescue) {
      p.rescue = true; p.cash = 300;
      s.log.unshift(p.name + ' quebrou, mas recebeu segunda chance: ' + fmt(300) + '.' + destino);
    } else {
      p.dead = true; p.cash = 0;
      s.log.unshift(p.name + ' ficou liso! Falência.' + destino);
      if (s.offer && (s.offer.from === pagador || s.offer.to === pagador)) s.offer = null;
    }
    if (pagador === s.turn) s.extra = false;
    return false;
  }

  // Turbo: uma pessoa (bot não) sem dinheiro na mão, mas com o que hipotecar ou vender, escolhe o quê (s.divida).
  // Ao tocar "Pagar" (ou quando o tempo acaba) o motor cobra como sempre: vende e hipoteca o que faltar.
  function deveEscolher(s, pagador, valor) {
    const p = s.players[pagador];
    if (s.mode !== 'turbo' || p.isBot || p.cash >= valor) return false;
    return cobrar(clonar(s), pagador, valor);   // dá para pagar sem falir?
  }
  function pagarOuDever(s, pagador, valor, credor, pagamento) {
    if (deveEscolher(s, pagador, valor)) { s.divida = { jogador: pagador, valor, credor: credor === undefined ? null : credor, pagamento }; return false; }
    pagarAgora(s, pagador, valor, credor, pagamento);
    return true;
  }
  function pagarAgora(s, pagador, valor, credor, pagamento) {
    const temCredor = credor !== undefined && credor !== null, antes = temCredor ? s.players[credor].cash : 0;
    const ok = cobrar(s, pagador, valor, temCredor ? credor : undefined);
    // quanto o dono realmente recebeu (menos que o aluguel se o pagador quebrou)
    if (pagamento.tipo === 'aluguel') pagamento.valor = s.players[credor].cash - antes;
    s.pagamento = pagamento;
    return ok;
  }

  // Roteiro de movimentos da jogada (s.passos), na ordem em que aconteceram. A tela só segue o roteiro:
  //   {tipo: 'andar', jogador, de, casas}         anda casa por casa (pode passar pela Partida)
  //   {tipo: 'levar', jogador, de, para, motivo}  vai direto para outra casa (delegacia; depois: viagens e cartas)
  function levar(s, p, para, motivo) {
    if (p.pos !== para) s.passos.push({ tipo: 'levar', jogador: p.id, de: p.pos, para, motivo });
    p.pos = para;
  }

  function prender(s, p) {
    levar(s, p, DELEGACIA, 'delegacia');
    p.preso = true; p.tentativas = 0;
    s.extra = false; s.doubles = 0;
  }

  function comprarCarta(s, p) { if (p.hand.length < 3) p.hand.push(Math.floor(aleatorio(s) * CARTAS.length)); }

  function andar(s, p, passos) {
    const de = p.pos;
    s.lastMove = { player: s.turn, from: de, steps: passos };   // compatibilidade: o primeiro deslocamento a pé
    s.passos.push({ tipo: 'andar', jogador: p.id, de, casas: passos });
    let extra = '';
    if (de + passos >= 40) { p.cash += BONUS_PARTIDA; extra = 'Passou pela Partida: +' + fmt(BONUS_PARTIDA) + '. '; }
    p.pos = (de + passos) % 40;
    return extra;
  }

  const FALTOU = ' Faltou dinheiro: escolha o que hipotecar ou vender e pague.';
  // Resolve a casa onde o jogador da vez parou
  function cair(s, p, texto) {
    const i = p.pos;
    s.phase = 'end';
    texto += 'Chegou em ' + NOMES[i] + '. ';
    if (PROPS[i]) {
      const dono = s.owners[i];
      if (dono === undefined) { s.phase = 'buy'; texto += 'Disponível por ' + fmt(PROPS[i].price) + '.'; }
      else if (dono === s.turn) {
        texto += 'Seu próprio imóvel.';
        if (s.mode === 'turbo' && PROPS[i].group < 8 && !s.mortgages[i]) {
          s.obra = i;
          const motivo = motivoSemObra(s, i, s.turn);
          if (!motivo) texto += ' Pode construir aqui: ' + ESTAGIOS[(s.levels[i] || 0) + 1] + ' por ' + fmt(PROPS[i].cost) + '.';
          else if (motivo === 'bairro') texto += ' O Complexo exige o bairro completo.';
        }
      }
      else if (s.mortgages[i]) texto += 'Imóvel hipotecado: não paga aluguel.';
      else {
        const v = aluguel(s, i, dono, s.turn);
        const pago = pagarOuDever(s, s.turn, v, dono, { tipo: 'aluguel', de: s.turn, para: dono, valor: 0, devido: v, casa: i });
        s.players[dono].boost = false; p.discount = false;
        texto += 'Aluguel para ' + s.players[dono].name + ': ' + fmt(v) + '.' + (pago ? '' : FALTOU);
      }
    } else if (CASAS_SORTE.includes(i)) {
      const c = sortear(s, SORTE); p.cash += c[1]; texto += c[0] + ': recebeu ' + fmt(c[1]) + '.';
      s.pagamento = { tipo: 'sorte', de: null, para: s.turn, valor: c[1], casa: i, nome: c[0] };
    } else if (CASAS_REVES.includes(i)) {
      const c = sortear(s, REVES);
      if (c[1]) { const pago = pagarOuDever(s, s.turn, c[1], null, { tipo: 'reves', de: s.turn, para: null, valor: c[1], casa: i, nome: c[0] }); texto += c[0] + ': ' + (pago ? 'pagou ' : 'deve ') + fmt(c[1]) + '.' + (pago ? '' : FALTOU); }
      else { p.skip = (p.skip || 0) + 1; texto += c[0] + ': perde o próximo turno.'; }
    } else if (i === 4 || i === 38) {
      const v = i === 4 ? 100 : 150;
      const pago = pagarOuDever(s, s.turn, v, null, { tipo: 'taxa', de: s.turn, para: null, valor: v, casa: i });
      texto += 'Taxa: ' + fmt(v) + '.' + (pago ? '' : FALTOU);
    } else if (i === VA_DELEGACIA) {
      prender(s, p); texto += 'Foi para a delegacia!';
    }
    dizer(s, texto);
  }

  function novaRodada(s) {
    s.event = null;
    if (s.mode === 'classic') return;
    if (s.round % (s.mode === 'chaos' ? 2 : 3) === 0) {
      const e = sortear(s, EVENTOS);
      s.event = { name: e[0], group: e[1], factor: e[2] };
      s.players.filter(p => !p.dead).forEach(p => comprarCarta(s, p));
      s.log.unshift('Evento: ' + e[0] + ' — aluguel x' + e[2] + ' em ' + doGrupo(e[1]).map(k => NOMES[k]).join(', ') + '.');
    }
  }

  function encerrarPartida(s) {
    s.phase = 'over'; s.auction = null; s.offer = null;
    const vivos = s.players.map((p, i) => i).filter(i => !s.players[i].dead).sort((a, b) => patrimonio(s, b) - patrimonio(s, a));
    s.winner = vivos.length ? vivos[0] : null;
    dizer(s, 'Fim de jogo! ' + (vivos.length ? s.players[vivos[0]].name : 'Ninguém') + ' é o dono de Recife!');
  }

  // Primeiro lance: no mínimo metade do preço. Depois: +10 mil sobre o atual.
  const lanceMinimo = a => a.winner < 0 ? a.min : a.bid + 10;

  function proximoLance(s) {
    const a = s.auction;
    const aptos = s.players.map((p, j) => j).filter(j => !s.players[j].dead && !a.out[j] && j !== a.winner && s.players[j].cash >= lanceMinimo(a));
    if (!aptos.length) {
      let msg = 'Leilão de ' + NOMES[a.tile] + ' sem comprador.';
      if (a.winner >= 0) {
        s.owners[a.tile] = a.winner; s.players[a.winner].cash -= a.bid;
        msg = s.players[a.winner].name + ' arrematou ' + NOMES[a.tile] + ' por ' + fmt(a.bid) + '.';
      }
      s.auction = null; s.phase = 'end';
      dizer(s, msg);
      return;
    }
    a.next = aptos.find(j => j >= a.next) ?? aptos[0];
  }

  function iniciarTurno(s) {
    const p = s.players[s.turn];
    p.used = false; p.propostas = 0;
    s.phase = 'roll';
    if (p.skip > 0) { p.skip--; s.phase = 'end'; dizer(s, p.name + ' perdeu o turno.'); }
    else if (p.preso) dizer(s, 'É a vez de ' + p.name + ' (na delegacia).');
    else dizer(s, 'É a vez de ' + p.name + '!');
  }

  // ---------- Ações ----------
  // Cada função recebe (s, a) já clonado e devolve uma string de erro ou nada.
  const VEZ_LIVRE = s => !s.auction && !s.offer && (s.phase === 'roll' || s.phase === 'end');

  const ACOES = {
    roll(s, a) {
      if (s.phase !== 'roll' || s.offer) return 'Não é hora de jogar os dados.';
      const d = a.dice;
      if (!Array.isArray(d) || d.length !== 2 || !d.every(n => Number.isInteger(n) && n >= 1 && n <= 6)) return 'Dados inválidos.';
      const p = s.players[s.turn], [x, y] = d, dupla = x === y;
      s.dice = [x, y]; s.last = x + y;
      s.obra = null; s.pagamento = null;   // valem só para a casa onde o peão parar agora
      let texto = p.name + ' tirou ' + x + ' + ' + y + '. ';

      if (p.preso) {
        if (dupla) { p.preso = false; s.extra = false; texto += 'Dupla! Saiu da delegacia. '; }
        else {
          p.tentativas = (p.tentativas || 0) + 1;
          if (p.tentativas < 3) { s.phase = 'end'; dizer(s, texto + 'Continua na delegacia (tentativa ' + p.tentativas + '/3).'); return; }
          p.preso = false; texto += 'Pagou fiança de ' + fmt(FIANCA) + ' e saiu. ';
          if (!cobrar(s, s.turn, FIANCA)) { s.phase = 'end'; dizer(s, texto); return; }
        }
        s.doubles = 0;
        texto += andar(s, p, x + y);
        cair(s, p, texto);
        return;
      }

      s.doubles = dupla ? s.doubles + 1 : 0;
      if (s.doubles === 3) { prender(s, p); s.phase = 'end'; dizer(s, p.name + ' tirou três duplas seguidas: delegacia!'); return; }
      s.extra = dupla;
      texto += andar(s, p, x + y);
      cair(s, p, texto);
    },

    payJail(s) {
      const p = s.players[s.turn];
      if (s.phase !== 'roll' || !p.preso || s.offer) return 'Você não está na delegacia.';
      if (p.cash < FIANCA) return 'Saldo insuficiente para a fiança.';
      p.cash -= FIANCA; p.preso = false; p.tentativas = 0;
      dizer(s, p.name + ' pagou fiança de ' + fmt(FIANCA) + ' e saiu da delegacia.');
    },

    buy(s) {
      if (s.phase !== 'buy') return 'Nada para comprar agora.';
      const p = s.players[s.turn], i = p.pos;
      if (p.cash < PROPS[i].price) return 'Saldo insuficiente.';
      p.cash -= PROPS[i].price; s.owners[i] = s.turn; s.phase = 'end';
      let extra = '';
      // Turbo: quem compra pelo preço cheio já pode construir ali (quem arremata em leilão, não)
      if (s.mode === 'turbo' && PROPS[i].group < 8) { s.obra = i; if (!motivoSemObra(s, i, s.turn)) extra = ' Pode construir aqui: ' + ESTAGIOS[(s.levels[i] || 0) + 1] + ' por ' + fmt(PROPS[i].cost) + '.'; }
      dizer(s, p.name + ' comprou ' + NOMES[i] + '!' + extra);
    },

    auction(s) {
      if (s.phase !== 'buy') return 'Nada para leiloar agora.';
      s.phase = 'auction';
      const tile = s.players[s.turn].pos;
      // Quem recusou a compra fica de fora do leilão (senão recusar para pagar mais barato vira truque)
      const out = s.players.map((p, j) => p.dead || j === s.turn);
      // Lance inicial mínimo: metade do preço; no Turbo, 80% (com pouco dinheiro na mesa, recusar para arrematar barato compensava)
      const piso = s.mode === 'turbo' ? (s.ajustes && s.ajustes.leilao) || 0.8 : 0.5;
      s.auction = { tile, bid: 0, min: Math.ceil(PROPS[tile].price * piso / 10) * 10, winner: -1, out, next: (s.turn + 1) % s.players.length };
      dizer(s, NOMES[tile] + ' foi a leilão! Lance inicial mínimo: ' + fmt(s.auction.min) + '.');
      proximoLance(s);
    },

    bid(s, a) {
      const l = s.auction;
      if (!l) return 'Não há leilão.';
      const v = a.amount;
      if (!Number.isInteger(v) || v < lanceMinimo(l)) return 'O lance mínimo agora é ' + fmt(lanceMinimo(l)) + '.';
      if (v > s.players[a.player].cash) return 'Saldo insuficiente para esse lance.';
      l.bid = v; l.winner = a.player; l.next = (a.player + 1) % s.players.length;
      proximoLance(s);
    },

    fold(s, a) {
      if (!s.auction) return 'Não há leilão.';
      s.auction.out[a.player] = true; s.auction.next = (a.player + 1) % s.players.length;
      proximoLance(s);
    },

    pagarDivida(s) {
      const d = s.divida;
      if (!d) return 'Não há nada para pagar.';
      s.divida = null;
      const p = s.players[d.jogador], ok = pagarAgora(s, d.jogador, d.valor, d.credor, d.pagamento);
      if (ok) dizer(s, p.name + ' pagou ' + fmt(d.valor) + (d.credor !== null ? ' para ' + s.players[d.credor].name : '') + '.');
      else s.message = s.log[0];   // cobrar() já contou a falência ou a segunda chance
    },

    endTurn(s) {
      if (s.phase !== 'end' || s.offer || s.auction) return 'Ainda não dá para encerrar o turno.';
      const p = s.players[s.turn];
      if (s.extra && !p.dead && !p.preso) { s.extra = false; s.phase = 'roll'; dizer(s, 'Dados iguais! ' + p.name + ' joga novamente.'); return; }
      s.doubles = 0; s.extra = false; s.lastMove = null; s.obra = null; s.pagamento = null;
      if (s.players.filter(q => !q.dead).length <= 1) { encerrarPartida(s); return; }
      do {
        s.turn = (s.turn + 1) % s.players.length;
        if (s.turn === 0) {
          s.round++;
          if (s.round > s.limit) { encerrarPartida(s); return; }
          novaRodada(s);
        }
      } while (s.players[s.turn].dead);
      iniciarTurno(s);
    },

    build(s, a) {
      if (!VEZ_LIVRE(s)) return 'Agora não.';
      if (s.mode === 'turbo' && !construir(s, a.tile, s.turn)) {
        const m = motivoSemObra(s, a.tile, s.turn);
        return m === 'bairro' ? 'O Complexo exige o bairro completo.' : m === 'saldo' ? 'Saldo insuficiente para construir.' : m === 'maximo' ? 'Já está no nível máximo.' : 'No Turbo, você constrói quando para no seu imóvel.';
      }
      if (s.mode !== 'turbo' && !construir(s, a.tile, s.turn)) return 'Não é possível construir aí.'; dizer(s, s.players[s.turn].name + ' construiu em ' + NOMES[a.tile] + ' (' + ESTAGIOS[s.levels[a.tile]] + ').'); },
    sell(s, a) { if (!VEZ_LIVRE(s)) return 'Agora não.'; if (!vender(s, a.tile, s.turn)) return 'Não é possível vender a construção.'; dizer(s, s.players[s.turn].name + ' vendeu construção em ' + NOMES[a.tile] + '.'); },
    mortgage(s, a) { if (!VEZ_LIVRE(s)) return 'Agora não.'; if (!hipotecar(s, a.tile, s.turn)) return 'Não é possível hipotecar.'; dizer(s, s.players[s.turn].name + ' hipotecou ' + NOMES[a.tile] + '.'); },
    redeem(s, a) { if (!VEZ_LIVRE(s)) return 'Agora não.'; if (!resgatar(s, a.tile, s.turn)) return 'Não é possível resgatar.'; dizer(s, s.players[s.turn].name + ' resgatou ' + NOMES[a.tile] + '.'); },

    useCard(s, a) {
      const p = s.players[s.turn];
      if (s.mode === 'classic' || s.phase !== 'roll' || s.offer || p.used) return 'Não dá para usar carta agora.';
      if (!Number.isInteger(a.index) || p.hand[a.index] === undefined) return 'Carta inválida.';
      const [nome, tipo, valor] = CARTAS[p.hand[a.index]];
      const alvo = s.players[a.target];
      if ((tipo === 'fee' || tipo === 'skip') && (!alvo || a.target === s.turn || alvo.dead)) return 'Escolha um adversário.';
      p.hand.splice(a.index, 1); p.used = true;
      let texto = p.name + ' usou ' + nome;
      if (tipo === 'cash') { p.cash += valor; texto += ' e recebeu ' + fmt(valor); }
      else if (tipo === 'fee' || tipo === 'skip') {
        if (alvo.shield) { alvo.shield = false; texto += ' em ' + alvo.name + ', mas foi bloqueada pela proteção'; }
        else if (tipo === 'skip') { alvo.skip = (alvo.skip || 0) + 1; texto += ': ' + alvo.name + ' perde um turno'; }
        else { const v = Math.min(alvo.cash, valor); alvo.cash -= v; texto += ': ' + alvo.name + ' pagou ' + fmt(v); }
      } else p[tipo] = true;
      dizer(s, texto + '!');
    },

    // Proposta de troca: o jogador da vez (from) oferece `give` + `cash` e pede `want`.
    // cash > 0: quem propõe paga; cash < 0: quem propõe pede dinheiro.
    propose(s, a) {
      const from = s.turn, p = s.players[from], to = a.to, alvo = s.players[to];
      if (!VEZ_LIVRE(s)) return 'Agora não dá para negociar.';
      if ((p.propostas || 0) >= 3) return 'Limite de 3 propostas por turno.';
      if (!alvo || to === from || alvo.dead) return 'Escolha um adversário.';
      const give = Array.isArray(a.give) ? a.give : [], want = Array.isArray(a.want) ? a.want : [], cash = a.cash || 0;
      if (!Number.isInteger(cash)) return 'Valor inválido.';
      if (!give.length && !want.length) return 'Inclua pelo menos um imóvel.';
      if (give.some(k => s.owners[k] !== from || !negociavel(s, k))) return 'Você só pode oferecer imóveis seus, sem construção nem hipoteca.';
      if (want.some(k => s.owners[k] !== to || !negociavel(s, k))) return 'Esse imóvel não pode ser negociado.';
      if (cash > 0 && p.cash < cash) return 'Você não tem esse dinheiro.';
      if (cash < 0 && alvo.cash < -cash) return alvo.name + ' não tem esse dinheiro.';
      p.propostas = (p.propostas || 0) + 1;
      s.offer = { from, to, give, want, cash };
      dizer(s, p.name + ' fez uma proposta para ' + alvo.name + '.');
    },

    respond(s, a) {
      const o = s.offer;
      if (!o) return 'Não há proposta.';
      s.offer = null;
      const de = s.players[o.from], para = s.players[o.to];
      const valida = o.give.every(k => s.owners[k] === o.from && negociavel(s, k)) && o.want.every(k => s.owners[k] === o.to && negociavel(s, k)) &&
        (o.cash <= 0 || de.cash >= o.cash) && (o.cash >= 0 || para.cash >= -o.cash);
      if (!a.accept || !valida) {
        s.refused[o.from + ':' + o.want.join(',')] = s.round;
        dizer(s, para.name + ' recusou a proposta de ' + de.name + (a.accept ? ' (a proposta deixou de valer).' : ': melhore a oferta, meu patrão!'));
        return;
      }
      o.give.forEach(k => { s.owners[k] = o.to; });
      o.want.forEach(k => { s.owners[k] = o.from; });
      de.cash -= o.cash; para.cash += o.cash;
      const partes = [];
      if (o.want.length) partes.push(de.name + ' levou ' + o.want.map(k => NOMES[k]).join(', '));
      if (o.give.length) partes.push(para.name + ' levou ' + o.give.map(k => NOMES[k]).join(', '));
      if (o.cash) partes.push((o.cash > 0 ? de.name : para.name) + ' pagou ' + fmt(Math.abs(o.cash)));
      dizer(s, 'Negócio fechado! ' + partes.join(' • ') + '.');
    }
  };

  // Quem tem o direito de fazer cada ação
  function autorizado(s, a) {
    if (a.type === 'bid' || a.type === 'fold') return !!s.auction && a.player === s.auction.next;
    if (a.type === 'respond') return !!s.offer && a.player === s.offer.to;
    return a.player === s.turn;
  }

  function aplicarAcao(estado, acao) {
    if (!acao || !ACOES[acao.type]) return { ok: false, estado, erro: 'Ação desconhecida.' };
    if (estado.phase === 'over') return { ok: false, estado, erro: 'A partida acabou.' };
    if (!autorizado(estado, acao)) return { ok: false, estado, erro: 'Não é sua vez.' };
    if (estado.players[acao.player].dead && acao.type !== 'endTurn') return { ok: false, estado, erro: 'Jogador falido.' };
    const s = clonar(estado);
    s.lastMove = null; // só andar() registra deslocamento nesta ação (evita repetir a trilha antiga na 3ª dupla)
    s.passos = [];     // roteiro de movimentos desta ação
    if (s.divida && !['mortgage', 'sell', 'pagarDivida'].includes(acao.type))
      return { ok: false, estado, erro: 'Primeiro pague ' + fmt(s.divida.valor) + ': hipoteque ou venda o que precisar e toque em Pagar.' };
    if (acao.type === 'pagarDivida' && !s.divida) return { ok: false, estado, erro: 'Não há nada para pagar.' };
    const erro = ACOES[acao.type](s, acao);
    if (erro) return { ok: false, estado, erro };
    s.n = (estado.n || 0) + 1;          // número da jogada: os celulares usam para saber o que é novo
    s.ultimaAcao = acao.type;           // a interface anima os dados quando for 'roll'
    return { ok: true, estado: s };
  }

  // Ajustes de teste (painel escondido, só no Turbo): dinheiro inicial, rodadas e lance mínimo do leilão (0,5 a 1)
  function limparAjustes(a) {
    if (!a || typeof a !== 'object') return null;
    const num = (v, min, max) => Number.isFinite(+v) && v !== null && v !== '' ? Math.min(max, Math.max(min, +v)) : undefined;
    const r = { dinheiro: num(a.dinheiro, 100, 10000), rodadas: num(a.rodadas, 3, 60), leilao: num(a.leilao, 0.1, 1) };
    if (r.dinheiro !== undefined) r.dinheiro = Math.round(r.dinheiro / 10) * 10;
    if (r.rodadas !== undefined) r.rodadas = Math.round(r.rodadas);
    Object.keys(r).forEach(k => r[k] === undefined && delete r[k]);
    return Object.keys(r).length ? r : null;
  }

  function criarPartida({ jogadores, mode = 'resenha', seed, ajustes }) {
    const aj = mode === 'turbo' ? limparAjustes(ajustes) : null;
    const s = {
      versao: '0.5', mode, limit: (aj && aj.rodadas) || LIMITE_RODADAS[mode] || 25,
      players: jogadores.map((j, i) => ({
        id: i, name: j.name, isBot: !!j.isBot, cash: (aj && aj.dinheiro) || DINHEIRO_DO_MODO[mode] || DINHEIRO_INICIAL, pos: 0, dead: false, skip: 0,
        preso: false, tentativas: 0, hand: [], used: false, propostas: 0, rescue: false, shield: false, discount: false, boost: false
      })),
      owners: {}, levels: {}, mortgages: {}, turn: 0, round: 1, phase: 'roll', dice: [1, 1], last: 0, doubles: 0, extra: false,
      auction: null, offer: null, event: null, log: [], message: '', winner: null, lastMove: null, passos: [], obra: null, pagamento: null, divida: null, refused: {},
      seed: Number.isInteger(seed) ? seed : Math.floor(Math.random() * 2 ** 31)
    };
    if (aj) s.ajustes = aj;
    if (mode === 'turbo') s.players.forEach((p, i) => { p.pos = (i * VANTAGEM_TURBO.casas) % 40; p.cash += i * VANTAGEM_TURBO.dinheiro; });
    if (mode !== 'classic') s.players.forEach(p => comprarCarta(s, p));
    if (aj) dizer(s, 'Partida de teste com ajustes: ' + [aj.dinheiro && 'dinheiro inicial ' + fmt(aj.dinheiro), aj.rodadas && aj.rodadas + ' rodadas', aj.leilao && 'leilão a partir de ' + Math.round(aj.leilao * 100) + '%'].filter(Boolean).join(', ') + '.');
    if (mode === 'turbo' && s.players.length > 1) dizer(s, 'Turbo: quem joga depois começa uma casa à frente e com ' + fmt(VANTAGEM_TURBO.dinheiro) + ' a mais por posição.');
    dizer(s, 'Bora simbora! É a vez de ' + s.players[0].name + '.');
    return s;
  }

  const Regras = {
    NOMES, PROPS, IDS, ESTAGIOS, CARTAS, FIANCA, DELEGACIA,
    criarPartida, limparAjustes, PADRAO_TURBO: { dinheiro: DINHEIRO_DO_MODO.turbo, rodadas: LIMITE_RODADAS.turbo, leilao: 0.8 }, VANTAGEM_TURBO, aplicarAcao, quemJoga, lanceMinimo, fmt, doGrupo, grupoDe,
    aluguel, patrimonio, completo, temGrupoTodo, negociavel, custoResgate,
    podeConstruir, podeVender, podeHipotecar, podeResgatar, motivoSemObra
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Regras;
  else root.Regras = Regras;
})(typeof window !== 'undefined' ? window : globalThis);
