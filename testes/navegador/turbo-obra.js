// Etapa 2 (Gameplay V2): construir na hora certa, no celular de 390 px (3D).
// Precisa do Playwright e de um servidor local:
//   python3 -m http.server 8765   e depois   node testes/navegador/turbo-obra.js [url]
// Cobre: Turbo (painel de obra ao parar no próprio imóvel, construir, "Agora não", Complexo exige bairro,
// a construção sobe no 3D, resumo do aluguel) e Clássico (painel só com o bairro completo).
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const falhas = [], erros = [];
const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  FALHA ') + msg); if (!cond) falhas.push(msg); };

async function abrir(browser, modo) {
  const ctx = await browser.newContext(devices['iPhone 13']);
  await ctx.addInitScript(() => localStorage.setItem('recife-visao', '3d'));
  const page = await ctx.newPage();
  page.on('pageerror', e => erros.push(modo + ': ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) erros.push(modo + ' console: ' + m.text()); });
  await page.goto(URL); await page.fill('#name', 'Ana'); await page.selectOption('#count', '4'); await page.selectOption('#mode', modo); await page.click('#start');
  await page.waitForFunction(() => window.__jogo.vista3d() && window.__jogo.vista3d().modelosCarregados().includes('foliao'), null, { timeout: 60000 });
  return { ctx, page };
}
// Espera a vez da Ana para rolar (recusa propostas, sai de leilões dos robôs e encerra o turno
// se uma carta fez a Ana perder a vez)
const minhaVez = async page => { const n0 = await page.evaluate(() => window.__jogo.estado().n || 0); return page.waitForFunction(n0 => {
  const s = window.__jogo.estado(), eu = window.__jogo.eu();
  if (s.offer && s.offer.to === eu) window.__jogo.enviar({ type: 'respond', player: eu, accept: false });
  else if (s.auction && s.auction.next === eu) window.__jogo.enviar({ type: 'fold', player: eu });
  else if (s.turn === eu && s.phase === 'end' && (s.n || 0) > n0 && s.log[0] === s.players[eu].name + ' perdeu o turno.') window.__jogo.enviar({ type: 'endTurn', player: eu });
  return s.turn === eu && s.phase === 'roll' && !document.getElementById('roll').disabled;
}, n0, { timeout: 90000 }); };
// Monta o cenário: Ana na casa 0, sem preso, com dinheiro; donos e níveis dados
const montar = (page, donos, niveis = {}, cash = 5000) => page.evaluate(([d, n, c]) => {
  const s = window.__jogo.estado();
  s.owners = {}; s.levels = {}; s.mortgages = {};
  Object.assign(s.owners, d); Object.assign(s.levels, n);
  s.players.forEach(p => { p.preso = false; p.skip = 0; });
  s.players[0].pos = 0; s.players[0].cash = c; s.doubles = 0;
  window.__jogo.redesenhar();
}, [donos, niveis, cash]);
const rolar = (page, dados) => page.evaluate(d => window.__jogo.enviar({ type: 'roll', player: window.__jogo.eu(), dice: d }), dados);
const chegou = page => page.waitForFunction(() => window.__jogo.estado().phase === 'end' && !['movendo', 'rolando'].includes(document.getElementById('destino').dataset.estado), null, { timeout: 20000 });
const visivel = (page, id) => page.evaluate(i => { const e = document.getElementById(i); return !!e && !e.classList.contains('hidden') && !!e.offsetParent; }, id);
const encerrar = page => page.evaluate(() => window.__jogo.enviar({ type: 'endTurn', player: window.__jogo.eu() }));

(async () => {
  const browser = await chromium.launch({ args: ARGS });

  console.log('1) Turbo Recife, celular 390 px, 3D');
  {
    const { ctx, page } = await abrir(browser, 'turbo');
    ok(await page.evaluate(() => window.__jogo.estado().mode === 'turbo' && window.__jogo.estado().players[0].cash === 1500), 'Turbo começa com R$ 1.500 mil');

    // a) Para no próprio imóvel (casa 3, bairro incompleto) → painel de obra
    await minhaVez(page); await montar(page, { 3: 0 });
    await rolar(page, [1, 2]); await chegou(page);
    await page.waitForTimeout(300);
    ok(await visivel(page, 'obra'), 'ao parar no próprio imóvel aparece o painel de obra');
    const painel = await page.evaluate(() => ({ botao: document.getElementById('construirAqui').textContent, desab: document.getElementById('construirAqui').disabled, info: document.getElementById('obraInfo').textContent }));
    ok(/Construir/.test(painel.botao) && !painel.desab, 'botão "' + painel.botao + '" habilitado');
    ok(/Custo da obra/.test(painel.info) && /Aluguel/.test(painel.info) && /saldo depois/.test(painel.info), 'painel mostra custo, aluguel antes → depois e saldo depois');
    const noTela = await page.evaluate(() => { const r = document.getElementById('construirAqui').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; });
    ok(noTela, 'botão de construir aparece na tela do celular (sem rolar à mão)');
    const cash0 = await page.evaluate(() => window.__jogo.estado().players[0].cash);
    await page.click('#construirAqui');
    await page.waitForFunction(() => (window.__jogo.estado().levels[3] || 0) === 1, null, { timeout: 5000 });
    const subindo = await page.evaluate(() => new Promise(r => requestAnimationFrame(() => r(window.__jogo.vista3d().obrasSubindo()))));
    ok(subindo.length === 1 && subindo[0] > 0 && subindo[0] < 1.25, 'no 3D a construção nova sobe do chão (escala ' + subindo.join(',') + ')');
    const poeira = await page.evaluate(() => window.__jogo.vista3d().efeitosObra());
    ok(poeira >= 9, 'poeira e brilho da obra aparecem (' + poeira + ' partículas)');
    await page.waitForTimeout(900);
    ok((await page.evaluate(() => window.__jogo.vista3d().obrasSubindo().length)) === 0, 'a animação termina em menos de 1 s');
    ok((await page.evaluate(() => window.__jogo.vista3d().efeitosObra())) === 0, 'a poeira some sozinha (nada fica sobrando na cena)');
    ok((await page.evaluate(() => window.__jogo.vista3d().predios()[3] && window.__jogo.vista3d().predios()[3].nivel)) === 1, 'peça de nível 1 no 3D');
    const st = await page.evaluate(() => ({ cash: window.__jogo.estado().players[0].cash, obra: window.__jogo.estado().obra }));
    ok(cash0 - st.cash > 0 && st.obra === null, 'pagou a obra e não pode construir de novo nesta visita');
    ok(!(await visivel(page, 'obra')), 'painel some depois de construir');
    ok((await page.evaluate(() => [...document.querySelectorAll('.tile.obra-nova')].length)) <= 1, 'no 2D, só a casa da obra ganha a marca .obra-nova');
    await encerrar(page);

    // b) "Agora não" fecha o painel e o turno segue
    await minhaVez(page); await montar(page, { 3: 0 }, { 3: 1 });
    await rolar(page, [1, 2]); await chegou(page); await page.waitForTimeout(300);
    ok(await visivel(page, 'obra'), 'na volta ao imóvel (nível 1) o painel aparece de novo');
    await page.click('#pularObra'); await page.waitForTimeout(200);
    ok(!(await visivel(page, 'obra')), '"Agora não" fecha o painel');
    ok((await page.evaluate(() => window.__jogo.estado().levels[3])) === 1, '... sem construir');
    await encerrar(page);

    // c) Complexo exige bairro completo: nível 3 sem o bairro → botão travado com explicação
    await minhaVez(page); await montar(page, { 3: 0 }, { 3: 3 });
    await rolar(page, [1, 2]); await chegou(page); await page.waitForTimeout(300);
    const c = await page.evaluate(() => ({ desab: document.getElementById('construirAqui').disabled, st: document.getElementById('obraStatus').textContent }));
    ok(await visivel(page, 'obra') && c.desab && c.st.length > 0, 'Complexo sem o bairro: botão travado e motivo "' + c.st + '"');
    await encerrar(page);

    // d) Cai no imóvel de outro: resumo do aluguel, sem painel de obra
    await minhaVez(page); await montar(page, { 6: 1 }, { 6: 2 });
    const antes = await page.evaluate(() => window.__jogo.estado().players.map(p => p.cash));
    await rolar(page, [2, 4]); await chegou(page); await page.waitForTimeout(300);
    const r = await page.evaluate(() => { const b = document.getElementById('resumoCasa'); return { txt: b.textContent, tipo: b.dataset.tipo, sentido: b.dataset.sentido }; });
    const depois = await page.evaluate(() => window.__jogo.estado().players.map(p => p.cash));
    ok(await visivel(page, 'resumoCasa'), 'resumo aparece ao pagar aluguel');
    ok(r.tipo === 'aluguel' && r.sentido === 'pagou' && /Você pagou .* de aluguel para/.test(r.txt), 'resumo: "' + r.txt + '"');
    ok(antes[0] - depois[0] === depois[1] - antes[1] && antes[0] > depois[0], 'o valor saiu da Ana e entrou no dono');
    ok(!(await visivel(page, 'obra')), 'sem painel de obra em imóvel de outro');
    await encerrar(page);
    await page.waitForTimeout(300);
    ok(!(await visivel(page, 'resumoCasa')), 'resumo some quando o turno passa');
    await ctx.close();
  }

  console.log('2) Clássico, celular 390 px, 3D');
  {
    const { ctx, page } = await abrir(browser, 'classic');
    await minhaVez(page); await montar(page, { 3: 0 });
    await rolar(page, [1, 2]); await chegou(page); await page.waitForTimeout(300);
    ok(!(await visivel(page, 'obra')), 'sem o bairro completo, nada de painel de obra');
    await encerrar(page);
    await minhaVez(page); await montar(page, { 1: 0, 3: 0 });
    await rolar(page, [1, 2]); await chegou(page); await page.waitForTimeout(300);
    ok(await visivel(page, 'obra'), 'com o bairro completo, o painel de obra aparece ao parar no imóvel');
    await page.click('#construirAqui');
    await page.waitForFunction(() => (window.__jogo.estado().levels[3] || 0) === 1, null, { timeout: 5000 }).catch(() => {});
    ok((await page.evaluate(() => window.__jogo.estado().levels[3])) === 1, 'constrói pelo painel no Clássico também');
    await ctx.close();
  }

  console.log('3) Painel de ajustes de teste (?ajustes)');
  {
    const ctx = await browser.newContext(devices['iPhone 13']), page = await ctx.newPage();
    page.on('pageerror', e => erros.push('ajustes: ' + e.message));
    await page.goto(URL);
    ok(await page.evaluate(() => document.getElementById('ajustes').classList.contains('hidden')), 'sem ?ajustes o painel fica escondido');
    await page.goto(URL + (URL.includes('?') ? '&' : '?') + 'ajustes');
    ok(await page.isVisible('#ajustes'), 'com ?ajustes o painel aparece');
    await page.fill('#ajDinheiro', '1000'); await page.fill('#ajRodadas', '8'); await page.fill('#ajLeilao', '70');
    ok((await page.textContent('#ajLeilaoVer')) === '70%', 'mostra o valor escolhido');
    await page.fill('#name', 'Ana'); await page.selectOption('#mode', 'turbo'); await page.click('#start');
    await page.waitForFunction(() => window.__jogo && window.__jogo.estado() && window.__jogo.estado().players);
    const s = await page.evaluate(() => { const s = window.__jogo.estado(); return { limit: s.limit, cash: s.players[0].cash, aj: s.ajustes }; });
    ok(s.limit === 8 && s.cash === 1000 && s.aj && s.aj.leilao === 0.7, 'a partida Turbo usa os ajustes (' + JSON.stringify(s.aj) + ')');
    await page.goto(URL); await page.fill('#name', 'Ana'); await page.selectOption('#mode', 'turbo'); await page.click('#start');
    await page.waitForFunction(() => window.__jogo && window.__jogo.estado() && window.__jogo.estado().limit === 15 && !window.__jogo.estado().ajustes, null, { timeout: 10000 }).then(() => ok(true, 'sem ?ajustes, o jogo normal ignora o que ficou guardado'), () => ok(false, 'sem ?ajustes, o jogo normal ignora o que ficou guardado'));
    await ctx.close();
  }

  await browser.close();
  if (erros.length) console.log('ERROS da página:\n  ' + erros.join('\n  '));
  console.log(falhas.length || erros.length ? `\n${falhas.length} falha(s), ${erros.length} erro(s)` : '\nTudo certo.');
  process.exit(falhas.length || erros.length ? 1 : 0);
})();
