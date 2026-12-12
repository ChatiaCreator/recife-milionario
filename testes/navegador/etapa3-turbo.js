// Etapa 3 (Gameplay V2): cronômetro, fim de turno automático, "Faltou dinheiro", saldos e pagamentos animados,
// última jogada dos adversários. Celular de 390 px.
// Precisa do Playwright e de um servidor local:
//   python3 -m http.server 8765   e depois   node testes/navegador/etapa3-turbo.js [url]
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const falhas = [], erros = [];
const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  FALHA ') + msg); if (!cond) falhas.push(msg); };

async function pagina(browser, nome, { visao = '2d', reduzido = false } = {}) {
  const ctx = await browser.newContext(Object.assign({}, devices['iPhone 13'], reduzido ? { reducedMotion: 'reduce' } : {}));
  await ctx.addInitScript(v => localStorage.setItem('recife-visao', v), visao);
  const page = await ctx.newPage();
  page.on('pageerror', e => erros.push(nome + ': ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) erros.push(nome + ' console: ' + m.text()); });
  return { ctx, page };
}
async function partida(browser, modo, n, opts) {
  const J = await pagina(browser, modo, opts);
  await J.page.goto(URL); await J.page.fill('#name', 'Ana'); await J.page.selectOption('#count', String(n)); await J.page.selectOption('#mode', modo); await J.page.click('#start');
  await J.page.waitForFunction(() => window.__jogo && window.__jogo.estado(), null, { timeout: 30000 });
  if (opts && opts.visao === '3d') await J.page.waitForFunction(() => window.__jogo.vista3d() && window.__jogo.vista3d().modelosCarregados().includes('foliao'), null, { timeout: 60000 });
  return J;
}
// Vez da Ana para rolar (recusa propostas, sai de leilões dos robôs, encerra o turno se uma carta fez perder a vez)
const minhaVez = async page => { const n0 = await page.evaluate(() => window.__jogo.estado().n || 0); return page.waitForFunction(n0 => {
  const s = window.__jogo.estado(), eu = window.__jogo.eu();
  if (s.offer && s.offer.to === eu) window.__jogo.enviar({ type: 'respond', player: eu, accept: false });
  else if (s.auction && s.auction.next === eu) window.__jogo.enviar({ type: 'fold', player: eu });
  else if (s.turn === eu && s.phase === 'end' && (s.n || 0) > n0 && s.log[0] === s.players[eu].name + ' perdeu o turno.') window.__jogo.enviar({ type: 'endTurn', player: eu });
  return s.turn === eu && s.phase === 'roll' && !document.getElementById('roll').disabled;
}, n0, { timeout: 120000 }); };
const rolar = (page, d) => page.evaluate(d => window.__jogo.enviar({ type: 'roll', player: window.__jogo.eu(), dice: d }), d);
const chegou = page => page.waitForFunction(() => window.__jogo.estado().ultimaAcao === 'roll' && !['movendo', 'rolando'].includes(document.getElementById('destino').dataset.estado), null, { timeout: 20000 });
const relogio = page => page.evaluate(() => { const r = document.getElementById('relogio'); return { visivel: !r.classList.contains('hidden'), texto: document.getElementById('relogioTexto').textContent, fase: r.dataset.fase, meu: r.dataset.meu, urgente: r.dataset.urgente }; });
// Ana na Partida, sem carta de perder a vez; donos/níveis e dinheiro dados
const montar = (page, donos = {}, niveis = {}, cash) => page.evaluate(([d, n, c]) => {
  const s = window.__jogo.estado();
  s.owners = Object.assign({}, d); s.levels = Object.assign({}, n); s.mortgages = {};
  s.players.forEach(p => { p.preso = false; p.skip = 0; }); s.players[0].pos = 0; s.doubles = 0;
  if (c !== undefined) s.players[0].cash = c;
  window.__jogo.redesenhar();
}, [donos, niveis, cash]);

(async () => {
  const browser = await chromium.launch({ args: ARGS });

  console.log('1) Turbo: cronômetro de 20 s e jogada automática');
  {
    const { ctx, page } = await partida(browser, 'turbo', 3);
    await minhaVez(page); await page.waitForTimeout(300);
    let r = await relogio(page);
    ok(r.visivel && r.fase === 'jogar' && r.meu === 'true' && /20 s|19 s/.test(r.texto), 'na vez da Ana aparece "' + r.texto + '"');
    const n0 = await page.evaluate(() => window.__jogo.estado().n || 0);
    await page.waitForFunction(() => document.getElementById('relogio').dataset.urgente === 'true', null, { timeout: 20000 });
    ok(true, 'nos últimos 5 s o cronômetro fica urgente (data-urgente)');
    const t0 = Date.now();
    await page.waitForFunction(n0 => (window.__jogo.estado().n || 0) > n0, n0, { timeout: 15000 });
    ok(await page.evaluate(() => window.__jogo.estado().ultimaAcao === 'roll'), 'ao zerar, o jogo rola os dados pela Ana (' + Math.round((Date.now() - t0) / 1000) + ' s depois do aviso)');
    await ctx.close();
  }

  console.log('2) Turbo: fim de turno automático e "Faltou dinheiro"');
  {
    const { ctx, page } = await partida(browser, 'turbo', 3);
    // a) Taxa (casa 4): nada a decidir → encerra sozinho em ~2,5 s
    await minhaVez(page); await montar(page);
    await rolar(page, [1, 3]); await chegou(page);
    await page.waitForTimeout(200);
    const r = await relogio(page);
    ok(r.visivel && r.fase === 'encerrar', 'sem decisão pendente, aparece "' + r.texto + '"');
    const t0 = Date.now();
    await page.waitForFunction(() => window.__jogo.estado().turn !== 0, null, { timeout: 8000 }).catch(() => {});
    const dt = Date.now() - t0;
    ok(dt < 4000, 'o turno passa sozinho em ' + (dt / 1000).toFixed(1) + ' s');

    // b) Aluguel maior que o saldo: painel para escolher o que hipotecar
    await minhaVez(page);
    await montar(page, { 1: 0, 3: 0, 37: 0, 39: 0, 6: 1 }, { 6: 3 }, 50);
    await rolar(page, [2, 4]); await chegou(page); await page.waitForTimeout(300);
    const d = await page.evaluate(() => ({ divida: window.__jogo.estado().divida, visivel: !document.getElementById('divida').classList.contains('hidden'), info: document.getElementById('dividaInfo').textContent, opcoes: [...document.querySelectorAll('#dividaOpcoes button')].map(b => b.dataset.acao + ':' + b.dataset.casa), fase: document.getElementById('relogio').dataset.fase }));
    ok(d.divida && d.visivel && /Faltou dinheiro/.test(d.info), 'painel "Faltou dinheiro" aparece: "' + d.info + '"');
    ok(d.opcoes.length >= 3 && d.opcoes.every(o => o.startsWith('hipotecar:')), 'mostra o que dá para hipotecar (' + d.opcoes.join(', ') + ')');
    ok(d.fase === 'pagar', 'cronômetro de 20 s para pagar');
    const saldoBot0 = await page.evaluate(() => window.__jogo.estado().players[1].cash);
    await page.click('#dividaOpcoes button[data-casa="39"]');
    await page.waitForFunction(() => window.__jogo.estado().mortgages[39], null, { timeout: 5000 });
    await page.click('#pagarDivida');
    await page.waitForFunction(() => !window.__jogo.estado().divida, null, { timeout: 5000 });
    // durante o pagamento: moeda voando e saldo com a diferença
    await page.waitForTimeout(150);
    const efeito = await page.evaluate(() => ({ moedas: document.querySelectorAll('.moeda-voando').length, delta: [...document.querySelectorAll('.player[data-jogador="1"] .saldo-delta')].map(e => e.dataset.sentido + ' ' + e.textContent), ana: document.querySelectorAll('.player[data-jogador="0"] .saldo-delta').length }));
    ok(efeito.moedas >= 1, 'uma moeda voa da Ana para o dono');
    ok(efeito.delta.some(t => /^sobe \+R\$ 550(\.000| mil)$/.test(t)) && efeito.ana === 1, 'saldos mostram a diferença (dono: ' + efeito.delta.join(' | ') + ')');
    const st = await page.evaluate(() => ({ s: window.__jogo.estado(), resumo: document.getElementById('resumoCasa').textContent }));
    ok(st.s.players[1].cash - saldoBot0 === st.s.pagamento.devido && !st.s.players[0].dead, 'o dono recebeu o aluguel inteiro e a Ana não faliu');
    ok(/Você pagou .* de aluguel para Bot 1/.test(st.resumo), 'resumo: "' + st.resumo + '"');
    await page.waitForTimeout(1500);
    ok((await page.evaluate(() => document.querySelectorAll('.moeda-voando').length)) === 0, 'a moeda some depois do voo');
    // c) os robôs jogam: última jogada de cada um aparece no cartão e na casa
    await minhaVez(page); await page.waitForTimeout(300);
    const u = await page.evaluate(() => ({ cartoes: [...document.querySelectorAll('.player-ultima')].filter(e => !e.hidden).map(e => e.textContent), casas: [...document.querySelectorAll('.tile.ultima-jogada')].length }));
    ok(u.cartoes.length === 2 && u.cartoes.every(t => t.startsWith('Última: ')), 'cartões dos robôs mostram a última jogada (' + u.cartoes.join(' | ') + ')');
    ok(u.casas >= 1, 'as casas onde os robôs pararam ficam marcadas (.ultima-jogada)');
    await rolar(page, [1, 2]); await chegou(page); await page.waitForTimeout(200);
    ok((await page.evaluate(() => document.querySelectorAll('.tile.ultima-jogada').length)) === 0, 'depois que a Ana joga, as marcas somem');
    await ctx.close();
  }

  console.log('3) Turbo 3D, movimento reduzido');
  {
    const { ctx, page } = await partida(browser, 'turbo', 4, { visao: '3d', reduzido: true });
    await minhaVez(page); await rolar(page, [1, 3]); await chegou(page);   // depois da Ana, os robôs jogam
    await minhaVez(page); await page.waitForTimeout(300);
    const m = await page.evaluate(() => window.__jogo.vista3d().marcas());
    ok(m.length >= 1 && m.every(x => x.jogador !== 0), 'no 3D, anel no chão onde cada robô parou (' + m.map(x => x.casa + '/' + x.jogador).join(' ') + ')');
    await montar(page, { 6: 1 }, { 6: 1 });
    await page.evaluate(() => { window.__moedas = 0; new MutationObserver(l => l.forEach(r => r.addedNodes.forEach(n => n.classList && n.classList.contains('moeda-voando') && window.__moedas++))).observe(document.getElementById('efeitos'), { childList: true }); });
    await rolar(page, [2, 4]); await chegou(page); await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({ moedas: window.__moedas, saldo: document.querySelector('.player[data-jogador="0"] .player-saldo').textContent, cash: window.__jogo.estado().players[0].cash }));
    ok(r.moedas === 0, 'com movimento reduzido, nenhuma moeda voa');
    // no celular em pé o cartão abrevia (R$ 1,55 mi / R$ 950 mil)
    const curto = r.cash >= 1000 ? 'R$ ' + (Math.floor(r.cash / 10) / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' mi' : 'R$ ' + r.cash.toLocaleString('pt-BR') + ' mil';
    ok(r.saldo === 'R$ ' + (r.cash * 1000).toLocaleString('pt-BR') || r.saldo === curto, 'saldo vai direto ao valor final (' + r.saldo + ')');
    await ctx.close();
  }

  console.log('4) Clássico: sem cronômetro e sem fim automático');
  {
    const { ctx, page } = await partida(browser, 'classic', 2);
    await minhaVez(page); await page.waitForTimeout(300);
    ok(!(await relogio(page)).visivel, 'sem cronômetro na vez da Ana');
    await montar(page); await rolar(page, [1, 3]); await chegou(page);
    await page.waitForTimeout(4500);
    ok(await page.evaluate(() => { const s = window.__jogo.estado(); return s.turn === 0 && s.phase === 'end'; }), 'o turno espera a Ana encerrar');
    await ctx.close();
  }

  console.log('5) Sala: anfitrião (Ana) x convidado (Beto), Turbo');
  {
    const A = await pagina(browser, 'Ana'), B = await pagina(browser, 'Beto');
    await A.page.goto(URL); await A.page.fill('#name', 'Ana'); await A.page.click('#criarSala');
    await A.page.waitForSelector('.codigo-sala', { timeout: 30000 });
    const codigo = await A.page.textContent('.codigo-sala');
    await B.page.goto(URL + '?sala=' + codigo); await B.page.fill('#name', 'Beto'); await B.page.click('#entrarSala');
    await A.page.waitForFunction(() => document.querySelectorAll('.lobby-jogador').length === 2, null, { timeout: 30000 });
    await A.page.selectOption('#lobbyModo', 'turbo');
    await A.page.click('#lobbyOpcoes button.gold');
    await B.page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
    await B.page.waitForTimeout(1000);
    const [ra, rb] = await Promise.all([relogio(A.page), relogio(B.page)]);
    const seg = t => +(t.match(/(\d+) s/) || [0, -99])[1];
    ok(ra.visivel && rb.visivel && ra.fase === 'jogar' && rb.fase === 'jogar', 'os dois veem o cronômetro da vez da Ana');
    ok(ra.meu === 'true' && rb.meu === 'false' && /^Ana · /.test(rb.texto), 'Beto vê "' + rb.texto + '", Ana vê "' + ra.texto + '"');
    ok(Math.abs(seg(ra.texto) - seg(rb.texto)) <= 1, 'mesmo tempo nos dois aparelhos (' + seg(ra.texto) + ' e ' + seg(rb.texto) + ' s)');
    // Ninguém toca: o anfitrião rola pela Ana; depois é a vez do Beto (o anfitrião conta o tempo dele)
    await B.page.waitForFunction(() => window.__jogo.estado().turn === 1 && window.__jogo.estado().phase === 'roll', null, { timeout: 150000 });
    await B.page.waitForTimeout(800);
    const rb2 = await relogio(B.page);
    ok(rb2.visivel && rb2.meu === 'true' && rb2.fase === 'jogar', 'na vez do Beto, o convidado vê o próprio cronômetro ("' + rb2.texto + '")');
    await B.page.click('#roll');
    await B.page.waitForFunction(() => window.__jogo.estado().ultimaAcao === 'roll' && window.__jogo.estado().turn === 1, null, { timeout: 10000 });
    ok(true, 'Beto joga pelo botão normalmente');
    const igual = await Promise.all([A, B].map(J => J.page.evaluate(() => { const s = window.__jogo.estado(); return JSON.stringify({ n: s.n, cash: s.players.map(p => p.cash) }); })));
    ok(igual[0] === igual[1], 'anfitrião e convidado com o mesmo estado');
    await A.ctx.close(); await B.ctx.close();
  }

  await browser.close();
  if (erros.length) console.log('ERROS da página:\n  ' + erros.join('\n  '));
  console.log(falhas.length || erros.length ? `\n${falhas.length} falha(s), ${erros.length} erro(s)` : '\nTudo certo.');
  process.exit(falhas.length || erros.length ? 1 : 0);
})();
