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

// ---------- As regras não mudaram: comparação com o motor antigo ----------
const arqAntigo = process.argv[2];
if (arqAntigo) {
  const Antigo = require(path.resolve(arqAntigo));
  // Gerador próprio (não depende de Math.random): a mesma partida nos dois motores
  const gerador = semente => () => { semente = (semente * 1103515245 + 12345) & 0x7fffffff; return semente / 0x80000000; };
  const semPassos = s => { const c = JSON.parse(JSON.stringify(s)); delete c.passos; return c; };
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
