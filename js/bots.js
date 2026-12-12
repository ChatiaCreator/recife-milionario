/*
 * Recife Milionário — cérebro dos bots (V0.4.5)
 *
 * Bots.decidir(estado, id) olha o estado e devolve UMA ação, no mesmo formato
 * que um jogador humano mandaria (ex.: {type:'buy', player:id}).
 * Para jogar os dados, devolve {type:'roll'} sem os dados: quem sorteia é a interface
 * (ou o servidor, no multiplayer).
 */
(function (root) {
  'use strict';
  const R = typeof module !== 'undefined' && module.exports ? require('./regras.js') : root.Regras;
  const { PROPS, IDS } = R;

  // Personalidade: cada bot topa pagar um pouco diferente nos leilões
  const ousadia = id => [0.95, 1.05, 1.15][id % 3];

  // Dinheiro que o bot tenta guardar para não quebrar com um aluguel caro
  function reserva(s, id) {
    let maior = 0;
    for (const k of IDS) {
      const o = s.owners[k];
      if (o !== undefined && o !== id && !s.players[o].dead) maior = Math.max(maior, R.aluguel(s, k, o, id));
    }
    return Math.min(700, 120 + maior * 0.6);
  }

  // Quantos imóveis do grupo de `i` pertencem a `o`
  const qtdNoGrupo = (s, i, o) => R.grupoDe(i).filter(k => s.owners[k] === o).length;
  // Comprar `i` completaria o grupo de `o`?
  const completaria = (s, i, o) => R.grupoDe(i).every(k => k === i || s.owners[k] === o);
  // Outro jogador completaria o grupo com `i`?
  const bloqueia = (s, i, eu) => s.players.some((p, o) => o !== eu && !p.dead && completaria(s, i, o) && qtdNoGrupo(s, i, o) > 0);

  function lanceMaximo(s, id, i) {
    const preco = PROPS[i].price;
    let f = ousadia(id);
    if (completaria(s, i, id)) f = 1.4;
    else if (bloqueia(s, i, id)) f = Math.max(f, 1.2);
    else if (qtdNoGrupo(s, i, id) > 0) f += 0.1;
    return Math.floor(Math.min(preco * f, s.players[id].cash - reserva(s, id)));
  }

  // Valor de um imóvel para quem vai recebê-lo
  function valorPara(s, k, quem, aposTroca) {
    let v = PROPS[k].price;
    if (R.grupoDe(k).every(x => x === k || aposTroca[x] === quem)) v *= 1.6; // fecha o grupo
    return v;
  }

  function avaliarProposta(s, id) {
    const o = s.offer;
    const apos = Object.assign({}, s.owners);
    o.give.forEach(k => { apos[k] = o.to; });
    o.want.forEach(k => { apos[k] = o.from; });
    let recebe = o.give.reduce((t, k) => t + valorPara(s, k, id, apos), 0) + Math.max(o.cash, 0);
    let perde = Math.max(-o.cash, 0);
    for (const k of o.want) {
      let v = PROPS[k].price * 1.1;
      if (R.grupoDe(k).every(x => apos[x] === o.from)) v = PROPS[k].price * 1.5; // está entregando um grupo completo
      if (R.grupoDe(k).some(x => x !== k && s.owners[x] === id)) v *= 1.25;      // eu também tenho imóveis nesse grupo
      perde += v;
    }
    if (s.players[id].cash - Math.max(-o.cash, 0) < 0) return false;
    return recebe >= perde;
  }

  // Procura um imóvel que falta para o bot fechar um grupo e faz uma oferta em dinheiro
  function proposta(s, id) {
    const p = s.players[id];
    if (p.propostas > 0) return null;
    for (const k of IDS) {
      const dono = s.owners[k];
      if (dono === undefined || dono === id || s.players[dono].dead || !R.negociavel(s, k)) continue;
      if (!completaria(s, k, id) || qtdNoGrupo(s, k, id) === 0) continue;
      const recusa = s.refused[id + ':' + k];
      if (recusa !== undefined && s.round - recusa < 3) continue;
      const valor = Math.round(PROPS[k].price * 1.6 / 10) * 10;
      if (p.cash - valor < reserva(s, id)) continue;
      return { type: 'propose', player: id, to: dono, give: [], want: [k], cash: valor };
    }
    return null;
  }

  function usarCarta(s, id) {
    const p = s.players[id];
    if (s.mode === 'classic' || p.used || !p.hand.length) return null;
    const alvo = s.players.map((q, i) => i).filter(i => i !== id && !s.players[i].dead)
      .sort((a, b) => R.patrimonio(s, b) - R.patrimonio(s, a))[0];
    if (alvo === undefined) return null;
    return { type: 'useCard', player: id, index: 0, target: alvo };
  }

  function decidir(s, id) {
    if (R.quemJoga(s) !== id) return null;
    const p = s.players[id];
    if (s.divida) return { type: 'pagarDivida', player: id };   // no lugar de quem caiu: paga como o motor sempre fez
    if (s.offer) return { type: 'respond', player: id, accept: avaliarProposta(s, id) };
    if (s.auction) {
      const prox = R.lanceMinimo(s.auction);
      return prox <= lanceMaximo(s, id, s.auction.tile) ? { type: 'bid', player: id, amount: prox } : { type: 'fold', player: id };
    }
    if (p.dead) return { type: 'endTurn', player: id };

    if (s.phase === 'roll') {
      const carta = usarCarta(s, id); if (carta) return carta;
      const troca = proposta(s, id); if (troca) return troca;
      if (p.preso && s.round < 12 && p.cash >= R.FIANCA + reserva(s, id)) return { type: 'payJail', player: id };
      return { type: 'roll', player: id };
    }

    if (s.phase === 'buy') {
      const i = p.pos, preco = PROPS[i].price;
      const importante = completaria(s, i, id) || bloqueia(s, i, id);
      if (p.cash - preco >= reserva(s, id) || (importante && p.cash >= preco + 30)) return { type: 'buy', player: id };
      return { type: 'auction', player: id };
    }

    if (s.phase === 'end') {
      const r = reserva(s, id);
      // constrói nos grupos mais caros primeiro, enquanto sobrar dinheiro
      const obra = IDS.slice().reverse().find(k => R.podeConstruir(s, k, id) && p.cash - PROPS[k].cost >= r);
      if (obra !== undefined) return { type: 'build', player: id, tile: obra };
      const resgate = IDS.find(k => R.podeResgatar(s, k, id) && p.cash - R.custoResgate(k) >= r + 150);
      if (resgate !== undefined) return { type: 'redeem', player: id, tile: resgate };
      return { type: 'endTurn', player: id };
    }
    return null;
  }

  const Bots = { decidir, reserva, lanceMaximo };
  if (typeof module !== 'undefined' && module.exports) module.exports = Bots;
  else root.Bots = Bots;
})(typeof window !== 'undefined' ? window : globalThis);
