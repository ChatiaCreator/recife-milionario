/*
 * Simulador de partidas (só bots) para testar regras e balanceamento.
 * Uso:  node testes/simular.js [partidas] [jogadores]
 * Ex.:  node testes/simular.js 300 4
 *
 * O jogador 0 pode usar a estratégia "só leilão" (sempre recusa comprar e tenta
 * arrematar barato) para conferir se o leilão continua explorável.
 *
 * Ajustes do Turbo (os mesmos do painel ?ajustes), para testar números antes de virar regra:
 *   AJUSTES='{"dinheiro":1200,"rodadas":12,"leilao":0.7}' node testes/simular.js 400 4
 */
const R = require('../js/regras.js');
const Bots = require('../js/bots.js');

const PARTIDAS = +process.argv[2] || 200;
const JOGADORES = +process.argv[3] || 4;
const AJUSTES = process.env.AJUSTES ? JSON.parse(process.env.AJUSTES) : undefined;
if (AJUSTES) console.log('Turbo com ajustes:', JSON.stringify(R.limparAjustes(AJUSTES)));
const d6 = () => 1 + Math.floor(Math.random() * 6);

function jogar(mode, soLeilao) {
  let s = R.criarPartida({ jogadores: Array.from({ length: JOGADORES }, (_, i) => ({ name: 'J' + i, isBot: true })), mode, ajustes: AJUSTES });
  let passos = 0, construcoes = 0, trocas = 0;
  while (s.phase !== 'over' && passos < 20000) {
    passos++;
    const id = R.quemJoga(s);
    let a = Bots.decidir(s, id);
    if (soLeilao && id === 0) {
      if (a.type === 'buy') a = { type: 'auction', player: 0 };
      if (a.type === 'bid' && a.amount > R.PROPS[s.auction.tile].price) a = { type: 'fold', player: 0 };
    }
    if (a.type === 'roll') a.dice = [d6(), d6()];
    const r = R.aplicarAcao(s, a);
    if (!r.ok) throw new Error('Ação recusada: ' + JSON.stringify(a) + ' -> ' + r.erro);
    if (a.type === 'build') construcoes++;
    if (a.type === 'respond' && a.accept && r.estado.message.startsWith('Negócio')) trocas++;
    s = r.estado;
  }
  if (s.phase !== 'over') throw new Error('Partida travou em ' + mode);
  return { rodadas: s.round, vencedor: s.winner, falidos: s.players.filter(p => p.dead).length, construcoes, trocas };
}

for (const mode of ['classic', 'resenha', 'chaos', 'turbo']) {
  for (const soLeilao of [false, true]) {
    const res = Array.from({ length: PARTIDAS }, () => jogar(mode, soLeilao));
    const media = k => (res.reduce((t, r) => t + r[k], 0) / res.length).toFixed(1);
    const vit0 = (100 * res.filter(r => r.vencedor === 0).length / res.length).toFixed(0);
    console.log(`${mode.padEnd(8)} ${soLeilao ? 'J0 só leilão' : 'todos bots  '} | rodadas ${media('rodadas')} | falências ${media('falidos')} | construções ${media('construcoes')} | trocas ${media('trocas')} | J0 venceu ${vit0}% (justo: ${(100 / JOGADORES).toFixed(0)}%)`);
  }
}
