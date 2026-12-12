// Teste de aceite do fluxo "rolar → acompanhar o peão → decidir" (celular de 390 px).
// Precisa do Playwright e de um servidor local:
//   python3 -m http.server 8765   e depois   node testes/navegador/fluxo-jogada.js [url]
// Cobre: faixa da vez/destino, painel de decisão, compra, leilão com vez respeitada,
// 3ª dupla seguida, troca 2D/3D, câmera em retrato e paisagem, anfitrião x convidado.
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = require('os').tmpdir() + '/fluxo-';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const falhas = [], erros = [];
const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  FALHA ') + msg); if (!cond) falhas.push(msg); };

async function novaPagina(browser, opts, nome, visao = '3d') {
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(v => localStorage.setItem('recife-visao', v), visao);
  const page = await ctx.newPage();
  page.on('pageerror', e => erros.push(nome + ': ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) erros.push(nome + ' console: ' + m.text()); });
  return { ctx, page };
}
const esperar3d = page => page.waitForFunction(() => window.__jogo.vista3d() && window.__jogo.vista3d().modelosCarregados().includes('foliao'), null, { timeout: 60000 });

// Botões visíveis e habilitados que ficam por cima do tabuleiro
const botoesSobreTabuleiro = page => page.evaluate(() => {
  const t = document.querySelector('.board-wrap').getBoundingClientRect();
  return [...document.querySelectorAll('button')].filter(b => {
    if (!b.offsetParent) return false;
    const r = b.getBoundingClientRect();
    return r.width && r.bottom > t.top && r.top < t.bottom && r.right > t.left && r.left < t.right && !document.querySelector('.board-wrap').contains(b) && !b.closest('#janelaDecisao, #fichaCasa');
  }).map(b => b.id || b.textContent);
});
const faixa = page => page.evaluate(() => {
  const d = document.getElementById('destino'), v = document.getElementById('vezNome'), r = d.getBoundingClientRect();
  return { vez: v.textContent, estado: d.dataset.estado, texto: d.textContent, fonte: parseFloat(getComputedStyle(d).fontSize), fonteVez: parseFloat(getComputedStyle(v).fontSize), dentro: r.left >= 0 && r.right <= innerWidth + 1 };
});
// Anota tudo o que a faixa e o tabuleiro mostram durante uma jogada
const gravar = page => page.evaluate(() => {
  window.__obs = []; clearInterval(window.__obsT);
  window.__obsT = setInterval(() => {
    const d = document.getElementById('destino');
    window.__obs.push({ estado: d.dataset.estado, texto: d.textContent, trilha: document.querySelectorAll('.tile.trail').length, alvo: [...document.querySelectorAll('.tile.destino-alvo')].map(t => [...document.querySelectorAll('.tile')].indexOf(t)) });
  }, 40);
});
const parar = page => page.evaluate(() => { clearInterval(window.__obsT); return window.__obs; });
// Enquanto espera, recusa propostas e sai de leilões dos robôs (senão a partida fica esperando a Ana)
// e, se uma carta fez a Ana perder a vez (fase 'end' logo no começo do turno dela), encerra esse turno.
const esperarMinhaVez = async (page, fases) => { const n0 = await page.evaluate(() => window.__jogo.estado().n || 0); return page.waitForFunction(([f, n0]) => { const s = window.__jogo.estado(), eu = window.__jogo.eu();
  if (s.offer && s.offer.to === eu) window.__jogo.enviar({ type: 'respond', player: eu, accept: false });
  else if (s.auction && s.auction.next === eu) window.__jogo.enviar({ type: 'fold', player: eu });
  else if (s.turn === eu && s.phase === 'end' && !f.includes('end') && (s.n || 0) > n0 && s.log[0] === s.players[eu].name + ' perdeu o turno.') window.__jogo.enviar({ type: 'endTurn', player: eu });
  return s.turn === eu && f.includes(s.phase) && !document.getElementById('game').classList.contains('hidden') && window.__jogo.estado() && !document.querySelector('#guide').textContent.includes('jogando os dados'); }, [fases, n0], { timeout: 60000 }); };
const rolar = (page, dados) => page.evaluate(d => window.__jogo.enviar({ type: 'roll', player: window.__jogo.eu(), dice: d }), dados);
const fimAnimacao = page => page.waitForFunction(() => !['movendo', 'rolando'].includes(document.getElementById('destino').dataset.estado), null, { timeout: 20000 });

(async () => {
  const browser = await chromium.launch({ args: ARGS });

  // ===== 1) Celular 390 px, 8 jogadores, 3D: compra =====
  console.log('1) Compra num celular de 390 px com 8 jogadores (3D)');
  {
    const { ctx, page } = await novaPagina(browser, devices['iPhone 13'], 'solo');
    await page.goto(URL); await page.fill('#name', 'Ana'); await page.selectOption('#count', '8'); await page.selectOption('#mode', 'resenha'); await page.click('#start');   // Resenha: o padrão agora é o Turbo
    await esperar3d(page);
    const innerW = await page.evaluate(() => innerWidth);
    ok(innerW === 390, 'tela de 390 px (' + innerW + ')');
    await page.evaluate(() => { document.getElementById('speed').value = 'fast'; });
    let f = await faixa(page);
    ok(f.vez === 'Sua vez', 'faixa mostra de quem é a vez: "' + f.vez + '"');
    // Ana vai de 0 para Jordão (3)
    await page.evaluate(() => { const s = window.__jogo.estado(); s.players[0].pos = 0; delete s.owners[3]; });
    await gravar(page); await rolar(page, [1, 2]);
    await page.waitForFunction(() => document.getElementById('destino').dataset.estado === 'movendo', null, { timeout: 10000 });
    f = await faixa(page);
    await page.screenshot({ path: OUT + '1-movendo.png' });
    ok(f.texto === '→ Jordão', 'destino enquanto anda: "' + f.texto + '"');
    ok(f.dentro && f.fonte >= 12, 'destino legível sem zoom (fonte ' + f.fonte + ' px, dentro da tela)');
    const decisaoDuranteMovimento = await page.evaluate(() => !document.getElementById('decisao').classList.contains('hidden'));
    ok(!decisaoDuranteMovimento, 'o destino não antecipa a decisão (painel escondido durante o movimento)');
    await fimAnimacao(page); await page.waitForTimeout(300);
    f = await faixa(page);
    ok(f.estado === 'chegou' && f.texto === 'Parou em Jordão', 'chegada: "' + f.texto + '"');
    const d = await page.evaluate(() => ({ painel: !document.getElementById('decisao').classList.contains('hidden'), casa: (document.querySelector('#purchaseInfo .decisao-casa') || {}).textContent, buy: !document.getElementById('buy').disabled, leiloar: !document.getElementById('leiloar').disabled, barra: ['roll', 'payJail', 'end'].some(id => !document.getElementById(id).classList.contains('hidden')) }));
    ok(d.painel && d.casa === 'Jordão' && d.buy && d.leiloar, 'painel de decisão com a casa e Comprar/Leiloar habilitados');
    const sobre = await botoesSobreTabuleiro(page);
    ok(!sobre.length, 'nenhum botão solto por cima do tabuleiro na decisão (só os da janela de decisão)' + (sobre.length ? ': ' + sobre : ''));
    ok(!d.barra, 'sem botões de ação na barra durante a decisão (só o aviso)');
    // MAP EXPERIENCE: a janela de decisão fica sobre o mapa, mas longe da casa onde o peão parou
    const livre = await page.evaluate(() => {
      const j = document.getElementById('janelaDecisao').getBoundingClientRect();
      const [x, y] = window.__jogo.vista3d().casaNaTela(window.__jogo.estado().players[0].pos);
      return !(x >= j.left && x <= j.right && y >= j.top && y <= j.bottom);
    });
    ok(livre, 'janela de decisão não cobre a casa onde o peão parou');
    await page.screenshot({ path: OUT + '1-decisao-3d.png' });
    // Troca 2D/3D no meio da decisão
    await page.click('#visao3d'); await page.waitForTimeout(400);
    const em2d = await page.evaluate(() => ({ board: !!document.querySelector('#board').offsetParent, painel: !document.getElementById('decisao').classList.contains('hidden'), destino: document.getElementById('destino').textContent }));
    ok(em2d.board && em2d.painel && em2d.destino === 'Parou em Jordão', 'troca para 2D mantém faixa e painel');
    await page.screenshot({ path: OUT + '1-decisao-2d.png' });
    await page.click('#visao3d'); await page.waitForFunction(() => window.__jogo.vista3d(), null, { timeout: 30000 });
    ok(await page.evaluate(() => window.__jogo.vista3d().casasDosPeoes()[0] === 3), 'volta ao 3D com o peão em Jordão');
    await page.click('#buy');
    await page.waitForFunction(() => window.__jogo.estado().owners[3] === 0, null, { timeout: 5000 });
    ok(true, 'compra concluída (Jordão é da Ana)');
    await parar(page);

    // ===== 2) Terceira dupla seguida =====
    console.log('2) Terceira dupla seguida');
    await page.click('#end');   // encerra o turno
    await esperarMinhaVez(page, ['roll']);
    await page.evaluate(() => { const s = window.__jogo.estado(); s.players[0].pos = 0; s.players[0].preso = false; delete s.owners[6]; delete s.owners[14]; });
    const passos = [[[3, 3], 6], [[4, 4], 14]];
    for (const [dados, casa] of passos) {
      await rolar(page, dados); await fimAnimacao(page);
      await page.waitForFunction(() => window.__jogo.estado().phase === 'buy', null, { timeout: 10000 });
      ok(await page.evaluate(c => window.__jogo.estado().players[0].pos === c, casa), 'dupla ' + dados + ' → casa ' + casa);
      await page.click('#buy'); await page.waitForFunction(() => window.__jogo.estado().phase === 'end', null, { timeout: 5000 });
      ok(await page.evaluate(() => document.getElementById('end').textContent === 'Jogar novamente'), 'botão "Jogar novamente"');
      await page.click('#end'); await esperarMinhaVez(page, ['roll']);
    }
    await gravar(page); await rolar(page, [1, 1]); await fimAnimacao(page); await page.waitForTimeout(300);
    const obs = await parar(page);
    f = await faixa(page);
    const s3 = await page.evaluate(() => ({ pos: window.__jogo.estado().players[0].pos, preso: window.__jogo.estado().players[0].preso, peao3d: window.__jogo.vista3d().casasDosPeoes()[0] }));
    ok(s3.pos === 10 && s3.preso && s3.peao3d === 10, '3ª dupla: Ana presa na Delegacia (3D também)');
    // Gameplay V2: o peão é levado direto à Delegacia (sem andar a soma dos dados); o único destino mostrado é a Delegacia
    ok(obs.every(o => o.trilha === 0 && o.alvo.every(i => i === 10) && (o.estado !== 'movendo' || o.texto === '→ Delegacia')), '3ª dupla: nenhuma trilha nem destino falso durante a animação (' + obs.length + ' amostras)');
    ok(f.estado === 'preso' && f.texto === 'Foi para a Delegacia', '3ª dupla: faixa "' + f.texto + '"');
    await page.screenshot({ path: OUT + '2-terceira-dupla.png' });
    await ctx.close();
  }

  // ===== 3) Câmera 3D: retrato e paisagem =====
  console.log('3) Câmera 3D no celular: retrato e paisagem');
  for (const [nome, dev] of [['retrato', devices['iPhone 13']], ['paisagem', devices['iPhone 13 landscape']]]) {
    const { ctx, page } = await novaPagina(browser, dev, nome);
    await page.goto(URL); await page.fill('#name', 'Ana'); await page.selectOption('#count', '8'); await page.selectOption('#mode', 'resenha'); await page.click('#start');   // Resenha: o padrão agora é o Turbo
    await esperar3d(page); await page.waitForTimeout(600);
    await page.locator('#board3d').scrollIntoViewIfNeeded();
    const c = await page.evaluate(() => { const r = document.getElementById('board3d').getBoundingClientRect(); return { cantos: window.__jogo.vista3d().cantosNaTela(), cabe: r.height <= innerHeight + 1, h: Math.round(r.height), vh: innerHeight }; });
    ok(c.cantos && c.cabe, nome + ': 4 bordas visíveis (área 3D ' + c.h + ' px, tela ' + c.vh + ' px)');
    await page.locator('#board3d').screenshot({ path: OUT + '3-camera-' + nome + '.png' });
    await ctx.close();
  }

  // ===== 4) Anfitrião x convidado: o que cada um vê na compra e no leilão =====
  console.log('4) Anfitrião (Ana) x convidado (Beto) + 1 bot');
  {
    const A = await novaPagina(browser, devices['iPhone 13'], 'Ana'), B = await novaPagina(browser, devices['iPhone 13'], 'Beto', '2d');
    await A.page.goto(URL); await A.page.fill('#name', 'Ana'); await A.page.click('#criarSala');
    await A.page.waitForSelector('.codigo-sala', { timeout: 30000 });
    const codigo = await A.page.textContent('.codigo-sala');
    await B.page.goto(URL + '?sala=' + codigo); await B.page.fill('#name', 'Beto'); await B.page.click('#entrarSala');
    await A.page.waitForFunction(() => document.querySelectorAll('.lobby-jogador').length === 2, null, { timeout: 30000 });
    await A.page.selectOption('#lobbyBots', '1');
    await A.page.click('#lobbyOpcoes button.gold');
    await B.page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
    await esperar3d(A.page);
    ok(await B.page.evaluate(() => document.getElementById('vezNome').textContent === 'Vez de Ana'), 'convidado vê "Vez de Ana"');
    await A.page.evaluate(() => { const s = window.__jogo.estado(); s.players[0].pos = 0; delete s.owners[3]; });
    await rolar(A.page, [1, 2]);
    await B.page.waitForFunction(() => document.getElementById('destino').textContent === '→ Jordão', null, { timeout: 15000 }).then(() => ok(true, 'convidado vê o destino "→ Jordão" durante o movimento'), () => ok(false, 'convidado vê o destino durante o movimento'));
    await A.page.waitForFunction(() => window.__jogo.estado().phase === 'buy' && !document.getElementById('purchase').classList.contains('hidden'), null, { timeout: 15000 });
    await B.page.waitForFunction(() => !document.getElementById('purchase').classList.contains('hidden'), null, { timeout: 15000 });
    const vB = await B.page.evaluate(() => ({ casa: document.querySelector('#purchaseInfo .decisao-casa').textContent, buy: document.getElementById('buy').disabled, leiloar: document.getElementById('leiloar').disabled, status: document.getElementById('decisaoStatus').textContent, destino: document.getElementById('destino').textContent }));
    ok(vB.casa === 'Jordão' && vB.buy && vB.leiloar && vB.status === 'Aguardando Ana decidir…', 'convidado vê o painel da Ana com botões desabilitados ("' + vB.status + '")');
    ok(vB.destino === 'Ana parou em Jordão', 'convidado vê a chegada: "' + vB.destino + '"');
    await B.page.screenshot({ path: OUT + '4-convidado-compra.png' });
    // Ana manda a leilão; a vez de lance é do Beto (lugar 1)
    await A.page.click('#leiloar');
    await B.page.waitForFunction(() => { const a = window.__jogo.estado().auction; return a && a.next === 1; }, null, { timeout: 15000 });
    await B.page.waitForTimeout(300);
    const lB = await B.page.evaluate(() => [...document.querySelectorAll('#auction button')].map(b => [b.textContent, b.disabled]));
    const lA = await A.page.evaluate(() => ({ fora: !!document.querySelector('#auction .leilao-fora'), botoes: document.querySelectorAll('#auction button').length, vez: document.getElementById('vezNome').textContent }));
    ok(lB.length === 3 && lB.every(([, dis]) => !dis), 'leilão: na vez do Beto, os botões dele estão habilitados');
    ok(lA.fora && lA.botoes === 0 && lA.vez === 'Leilão · lance de Beto', 'leilão: Ana (fora) vê "' + lA.vez + '" sem botões');
    await B.page.screenshot({ path: OUT + '4-convidado-leilao.png' });
    await B.page.click('#auction button.verde');   // Beto dá o lance mínimo
    await B.page.waitForFunction(() => { const a = window.__jogo.estado().auction; return !a || a.next !== 1; }, null, { timeout: 15000 });
    const depois = await B.page.evaluate(() => { const a = window.__jogo.estado().auction; return a ? { next: a.next, todosDesab: [...document.querySelectorAll('#auction button')].every(b => b.disabled) } : null; });
    ok(!depois || depois.todosDesab, 'leilão: fora da vez do Beto, os botões dele ficam desabilitados');
    // termina o leilão (Beto desiste se voltar a vez dele)
    for (let k = 0; k < 20; k++) {
      const a = await B.page.evaluate(() => window.__jogo.estado().auction);
      if (!a) break;
      if (a.next === 1) await B.page.click('#auction button.vermelho').catch(() => { });
      await B.page.waitForTimeout(500);
    }
    const fim = await A.page.evaluate(() => { const s = window.__jogo.estado(); return { auction: !!s.auction, dono: s.owners[3] }; });
    ok(!fim.auction && fim.dono !== undefined, 'leilão encerrado; Jordão foi para o jogador ' + fim.dono);
    const igual = await Promise.all([A, B].map(J => J.page.evaluate(() => JSON.stringify({ n: window.__jogo.estado().n, owners: window.__jogo.estado().owners }))));
    ok(igual[0] === igual[1], 'anfitrião e convidado com o mesmo estado');
    await A.ctx.close(); await B.ctx.close();
  }

  console.log('\nFALHAS:', falhas.length ? falhas : 'nenhuma');
  console.log('ERROS:', erros.length ? erros : 'nenhum');
  console.log('Fotos em', OUT + '*.png');
  await browser.close();
  process.exit(falhas.length || erros.length ? 1 : 0);
})();
