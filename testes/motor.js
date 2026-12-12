/*
 * Teste do motor de turnos (Gameplay V2 · Etapa 1).
 * Uso:  node testes/motor.js [arquivo-do-motor-antigo.js]
 *
 * 1. Roteiro de movimentos (s.passos): andar, passar pela Partida, "Vá à delegacia",
 *    três duplas, sair da delegacia.
 * 2. Se receber o motor antigo (ex.: git show main:js/regras.js > /tmp/antigo.js),
 *    joga centenas de partidas sorteadas nos dois, ação por ação, nos três modos,
 *    e confere que o estado é idêntico (tirando o roteiro novo): as regras não mudaram.
 */
const assert = require('assert');
const path = require('path');
const R = require('../js/regras.js');
const Bots = require('../js/bots.js');

let ok = 0;
const conferir = (nome, fn) => { fn(); ok++; console.log('ok  ' + nome); };
const nova = (n = 2, mode = 'classic') => R.criarPartida({ jogadores: Array.from({ length: n }, (_, i) => ({ name: 'J' + i })), mode, seed: 7 });
function agir(s, a) { const r = R.aplicarAcao(s, a); assert.ok(r.ok, JSON.stringify(a) + ' -> ' + r.erro); return r.estado; }

conferir('andar registra um passo a pé', () => {
  const s = agir(nova(), { type: 'roll', player: 0, dice: [2, 3] });
  assert.deepStrictEqual(s.passos, [{ tipo: 'andar', jogador: 0, de: 0, casas: 5 }]);
  assert.strictEqual(s.players[0].pos, 5);
  assert.deepStrictEqual(s.lastMove, { player: 0, from: 0, steps: 5 });
});

conferir('passar pela Partida continua pagando o bônus', () => {
  let s = nova(); s.players[0].pos = 37;
  const antes = s.players[0].cash;
  s = agir(s, { type: 'roll', player: 0, dice: [1, 3] });
  assert.deepStrictEqual(s.passos, [{ tipo: 'andar', jogador: 0, de: 37, casas: 4 }]);
  assert.strictEqual(s.players[0].pos, 1);
  assert.ok(s.players[0].cash >= antes + 200 - 1);
});

conferir('"Vá à delegacia": anda até a casa 30 e é levado à delegacia', () => {
  let s = nova(); s.players[0].pos = 25;
  s = agir(s, { type: 'roll', player: 0, dice: [2, 3] });
  assert.deepStrictEqual(s.passos, [
    { tipo: 'andar', jogador: 0, de: 25, casas: 5 },
    { tipo: 'levar', jogador: 0, de: 30, para: 10, motivo: 'delegacia' }]);
  assert.strictEqual(s.players[0].pos, 10);
  assert.ok(s.players[0].preso);
});

conferir('três duplas: vai direto para a delegacia, sem andar', () => {
  let s = nova(); s.players[0].pos = 3; s.doubles = 2;
  s = agir(s, { type: 'roll', player: 0, dice: [4, 4] });
  assert.deepStrictEqual(s.passos, [{ tipo: 'levar', jogador: 0, de: 3, para: 10, motivo: 'delegacia' }]);
  assert.strictEqual(s.lastMove, null);
});

conferir('na delegacia sem dupla: nenhum movimento', () => {
  let s = nova(); s.players[0].pos = 10; s.players[0].preso = true;
  s = agir(s, { type: 'roll', player: 0, dice: [1, 2] });
  assert.deepStrictEqual(s.passos, []);
  assert.strictEqual(s.players[0].pos, 10);
});

conferir('sai da delegacia com dupla e anda', () => {
  let s = nova(); s.players[0].pos = 10; s.players[0].preso = true;
  s = agir(s, { type: 'roll', player: 0, dice: [3, 3] });
  assert.deepStrictEqual(s.passos, [{ tipo: 'andar', jogador: 0, de: 10, casas: 6 }]);
  assert.ok(!s.players[0].preso);
});

conferir('ações sem movimento limpam o roteiro', () => {
  let s = agir(nova(), { type: 'roll', player: 0, dice: [1, 2] });   // casa 3: Jordão, à venda
  s = agir(s, { type: 'buy', player: 0 });
  assert.deepStrictEqual(s.passos, []);
});

// ---------- Turbo Recife (Gameplay V2 · Etapa 2) ----------
conferir('Turbo: 15 rodadas e R$ 1.500 mil para começar', () => {
  const s = nova(4, 'turbo');
  assert.strictEqual(s.limit, 15);
  assert.ok(s.players.every(p => p.hand.length === 1));   // cartas como na Resenha
});

conferir('Turbo: quem joga depois começa uma casa à frente e com R$ 50 mil a mais por posição', () => {
  const s = nova(4, 'turbo');
  assert.deepStrictEqual(s.players.map(p => p.cash), [1500, 1550, 1600, 1650]);
  assert.deepStrictEqual(s.players.map(p => p.pos), [0, 1, 2, 3]);
  const c = nova(4, 'resenha');
  assert.ok(c.players.every(p => p.pos === 0 && p.cash === c.players[0].cash), 'outros modos: todos iguais na Partida');
});

conferir('Turbo: pessoa sem dinheiro escolhe o que hipotecar e paga; bot paga na hora como sempre', () => {
  const montar = isBot => { const s = nova(2, 'turbo'); s.players[0].isBot = isBot; s.owners[6] = 1; s.levels[6] = 3; s.owners[1] = 0; s.owners[3] = 0; s.owners[37] = 0; s.owners[39] = 0; s.players[0].cash = 50; s.players[0].pos = 3; return s; };
  let s = agir(montar(false), { type: 'roll', player: 0, dice: [1, 2] });
  const devido = s.divida.valor;
  assert.ok(devido > 50 && s.divida.credor === 1 && s.players[0].cash === 50, 'fica devendo, sem vender nada sozinho');
  assert.ok(s.message.includes('Faltou dinheiro'));
  assert.ok(!R.aplicarAcao(s, { type: 'endTurn', player: 0 }).ok, 'não encerra o turno devendo');
  assert.ok(!R.aplicarAcao(s, { type: 'build', player: 0, tile: 3 }).ok, 'não constrói devendo');
  s = agir(s, { type: 'mortgage', player: 0, tile: 1 });
  const dono0 = s.players[1].cash;
  s = agir(s, { type: 'pagarDivida', player: 0 });
  assert.strictEqual(s.divida, null);
  assert.strictEqual(s.players[1].cash - dono0, devido, 'o dono recebe tudo');
  assert.deepStrictEqual([s.pagamento.tipo, s.pagamento.valor, s.pagamento.devido], ['aluguel', devido, devido]);
  assert.ok(s.mortgages[1] && s.players[0].cash >= 0 && !s.players[0].dead, 'pagou hipotecando, sem falir');
  s = agir(s, { type: 'endTurn', player: 0 });
  // bot: paga na hora, sem dívida
  const b = agir(montar(true), { type: 'roll', player: 0, dice: [1, 2] });
  assert.strictEqual(b.divida, null); assert.strictEqual(b.pagamento.tipo, 'aluguel');
  // clássico: igual a antes
  const c = nova(2, 'classic'); c.owners[6] = 1; c.levels[6] = 3; c.owners[1] = 0; c.owners[3] = 0; c.owners[37] = 0; c.owners[39] = 0; c.players[0].cash = 50; c.players[0].pos = 3;
  assert.strictEqual(agir(c, { type: 'roll', player: 0, dice: [1, 2] }).divida, null);
});

conferir('Turbo: ajustes de teste mudam dinheiro, rodadas e leilão; nos outros modos são ignorados', () => {
  const jogadores = [{ name: 'A' }, { name: 'B' }];
  let s = R.criarPartida({ jogadores, mode: 'turbo', seed: 7, ajustes: { dinheiro: 1200, rodadas: 10, leilao: 0.7 } });
  assert.strictEqual(s.limit, 10); assert.strictEqual(s.players[0].cash, 1200); assert.strictEqual(s.players[1].cash, 1250);
  s.players[0].pos = 0; s = agir(s, { type: 'roll', player: 0, dice: [1, 2] }); s = agir(s, { type: 'auction', player: 0 });
  assert.strictEqual(s.auction.min, Math.ceil(R.PROPS[3].price * 0.7 / 10) * 10);
  const c = R.criarPartida({ jogadores, mode: 'classic', seed: 7, ajustes: { dinheiro: 1200, rodadas: 10 } });
  assert.strictEqual(c.limit, 40); assert.ok(!('ajustes' in c));
  assert.strictEqual(R.limparAjustes({ dinheiro: 'abc', leilao: 9 }).leilao, 1);
  assert.strictEqual(R.limparAjustes({}), null);
});

conferir('Turbo: ao parar no próprio imóvel, pode construir um nível ali, sem bairro completo', () => {
  let s = nova(2, 'turbo'); s.owners[3] = 0;               // Jordão (grupo com Ibura, que está livre)
  s = agir(s, { type: 'roll', player: 0, dice: [1, 2] });
  assert.strictEqual(s.obra, 3);
  assert.ok(R.podeConstruir(s, 3, 0));
  assert.ok(/Pode construir aqui: Casa/.test(s.message));
  const antes = s.players[0].cash;
  s = agir(s, { type: 'build', player: 0, tile: 3 });
  assert.strictEqual(s.levels[3], 1);
  assert.strictEqual(s.players[0].cash, antes - R.PROPS[3].cost);
  assert.strictEqual(s.obra, null);                         // um nível por visita
  assert.strictEqual(R.aplicarAcao(s, { type: 'build', player: 0, tile: 3 }).erro, 'No Turbo, você constrói quando para no seu imóvel.');
});

conferir('Turbo: o Complexo exige o bairro completo', () => {
  let s = nova(2, 'turbo'); s.owners[3] = 0; s.levels[3] = 3;
  s = agir(s, { type: 'roll', player: 0, dice: [1, 2] });
  assert.strictEqual(R.motivoSemObra(s, 3, 0), 'bairro');
  assert.strictEqual(R.aplicarAcao(s, { type: 'build', player: 0, tile: 3 }).erro, 'O Complexo exige o bairro completo.');
  let t = nova(2, 'turbo'); t.owners[1] = 0; t.owners[3] = 0; t.levels[3] = 3;
  t = agir(t, { type: 'roll', player: 0, dice: [1, 2] });
  t = agir(t, { type: 'build', player: 0, tile: 3 });
  assert.strictEqual(t.levels[3], 4);
});

conferir('Turbo: não constrói em imóvel de outra casa, nem depois de encerrar o turno', () => {
  let s = nova(2, 'turbo'); s.owners[3] = 0; s.owners[1] = 0;
  s = agir(s, { type: 'roll', player: 0, dice: [1, 2] });
  assert.ok(!R.podeConstruir(s, 1, 0));                     // Ibura é dele, mas ele parou em Jordão
  s = agir(s, { type: 'endTurn', player: 0 });
  assert.strictEqual(s.obra, null);
});

conferir('Turbo: saldo curto avisa e não deixa construir', () => {
  let s = nova(2, 'turbo'); s.owners[3] = 0; s.players[0].cash = 20;
  s = agir(s, { type: 'roll', player: 0, dice: [1, 2] });
  assert.strictEqual(R.motivoSemObra(s, 3, 0), 'saldo');
  assert.ok(!R.aplicarAcao(s, { type: 'build', player: 0, tile: 3 }).ok);
});

conferir('Clássico: construir continua exigindo o bairro completo', () => {
  let s = nova(2, 'classic'); s.owners[3] = 0;
  s = agir(s, { type: 'roll', player: 0, dice: [1, 2] });
  assert.strictEqual(s.obra, null);
  assert.ok(!R.podeConstruir(s, 3, 0));
  s.owners[1] = 0;
  assert.ok(R.podeConstruir(s, 3, 0));
});

conferir('pagamento de aluguel fica registrado (de quem, para quem, quanto)', () => {
  let s = nova(2, 'classic'); s.owners[3] = 1;
  s = agir(s, { type: 'roll', player: 0, dice: [1, 2] });
  assert.deepStrictEqual(s.pagamento, { tipo: 'aluguel', de: 0, para: 1, valor: 12, devido: 12, casa: 3 });
  s = agir(s, { type: 'endTurn', player: 0 });
  assert.strictEqual(s.pagamento, null);
});

// ---------- As regras não mudaram: comparação com o motor antigo ----------
const arqAntigo = process.argv[2];
if (arqAntigo) {
  const Antigo = require(path.resolve(arqAntigo));
  // Gerador próprio (não depende de Math.random): a mesma partida nos dois motores
  const gerador = semente => () => { semente = (semente * 1103515245 + 12345) & 0x7fffffff; return semente / 0x80000000; };
  // Campos só informativos (roteiro, último pagamento) ou do Turbo (obra, dívida) não entram na comparação
  const semPassos = s => { const c = JSON.parse(JSON.stringify(s)); delete c.passos; delete c.pagamento; delete c.obra; delete c.divida; return c; };
  let jogadas = 0, movimentos = { andar: 0, levar: 0 };
  for (const mode of ['classic', 'resenha', 'chaos']) {
    for (let k = 0; k < 120; k++) {
      const n = 2 + (k % 7), rnd = gerador(1000 + k), seed = 50000 + k;
      const jogadores = Array.from({ length: n }, (_, i) => ({ name: 'J' + i, isBot: true }));
      let a = Antigo.criarPartida({ jogadores, mode, seed }), b = R.criarPartida({ jogadores, mode, seed });
      assert.deepStrictEqual(semPassos(b), semPassos(a), 'partida nova diferente');
      let passos = 0;
      while (a.phase !== 'over' && passos++ < 20000) {
        const id = Antigo.quemJoga(a);
        const acao = Bots.decidir(a, id);
        if (acao.type === 'roll') acao.dice = [1 + Math.floor(rnd() * 6), 1 + Math.floor(rnd() * 6)];
        const ra = Antigo.aplicarAcao(a, acao), rb = R.aplicarAcao(b, JSON.parse(JSON.stringify(acao)));
        assert.strictEqual(rb.ok, ra.ok, mode + ' ' + k + ': resultado diferente para ' + JSON.stringify(acao));
        if (!ra.ok) throw new Error('bot fez ação inválida: ' + ra.erro);
        a = ra.estado; b = rb.estado; jogadas++;
        b.passos.forEach(p => movimentos[p.tipo]++);
        assert.deepStrictEqual(semPassos(b), semPassos(a), mode + ' partida ' + k + ' jogada ' + passos + ': estados diferentes');
        // O roteiro termina onde o peão realmente está
        const fim = b.passos[b.passos.length - 1];
        if (fim) assert.strictEqual(fim.tipo === 'andar' ? (fim.de + fim.casas) % 40 : fim.para, b.players[fim.jogador].pos);
      }
    }
  }
  ok++;
  console.log('ok  regras idênticas ao motor antigo: 360 partidas, ' + jogadas + ' jogadas, ' + movimentos.andar + ' caminhadas, ' + movimentos.levar + ' idas direto à delegacia');
}

console.log(ok + ' testes passaram.');
