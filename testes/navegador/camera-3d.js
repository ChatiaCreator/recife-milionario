// Gameplay V2 · Etapa 1: câmera dinâmica, roteiro de movimentos e voo até a delegacia no 3D.
// Celular (390 px) e computador, 8 jogadores. Confere a sequência da câmera
// (dados → peão → casa → visão geral), que peão, dados e casa de chegada ficam na tela,
// que a câmera gira suave, que o controle manual pausa o automático e que
// "movimento reduzido" deixa a câmera parada.
// Precisa do Playwright e de um servidor local:
//   python3 -m http.server 8765   e depois   node testes/navegador/camera-3d.js [url]
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = require('os').tmpdir() + '/camera-';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const falhas = [], erros = [];
const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  FALHA ') + msg); if (!cond) falhas.push(msg); };

async function abrir(browser, aparelho, extra = {}) {
  const ctx = await browser.newContext({ ...aparelho, ...extra });
  await ctx.addInitScript(() => localStorage.setItem('recife-visao', '3d'));
  const page = await ctx.newPage();
  page.on('pageerror', e => erros.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) erros.push('console: ' + m.text()); });
  await page.goto(URL); await page.fill('#name', 'Ana'); await page.selectOption('#count', '8'); await page.selectOption('#mode', 'resenha'); await page.click('#start');   // Resenha: o padrão agora é o Turbo
  await page.waitForFunction(() => window.__jogo.vista3d(), null, { timeout: 60000 });
  await page.waitForFunction(() => window.__jogo.vista3d().modelosCarregados().includes('foliao'), null, { timeout: 90000 });
  await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.turn === 0 && s.phase === 'roll'; }, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  return { ctx, page };
}

// Grava, quadro a quadro, o que a câmera faz durante uma jogada da Ana
const gravar = page => page.evaluate(() => {
  window.__rec = [];
  const v = window.__jogo.vista3d(), canvas = document.querySelector('#board3d canvas');
  const f = () => {
    if (!window.__rec) return;
    const r = canvas.getBoundingClientRect(), c = v.camera();
    window.__rec.push({ t: performance.now(), modo: c.modo, manual: c.manual, giro: c.giro, dist: c.distancia, peao: v.peaoNaTela(0), dados: v.dadosNaTela(),
      casas: v.casasDosPeoes()[0], mira: v.depurar.controles.target.toArray().map(n => +n.toFixed(2)), cp: v.depurar.camera.position.toArray().map(n => +n.toFixed(2)), pp: v.depurar.peao(0), des: v.depurar.desejo(), rect: [r.left, r.top, r.right, r.bottom], fase: window.__jogo.estado().phase });
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
});
const parar = page => page.evaluate(() => { const r = window.__rec; window.__rec = null; return r; });
// Prepara a Ana numa casa, pronta para jogar, e joga os dados escolhidos
const jogar = (page, casa, dados) => page.evaluate(([casa, dados]) => {
  const s = window.__jogo.estado();
  s.turn = 0; s.phase = 'roll'; s.extra = false; s.doubles = 0;
  Object.assign(s.players[0], { pos: casa, preso: false, tentativas: 0, skip: 0, cash: 3000 });
  window.__jogo.redesenhar();
  return window.__jogo.enviar({ type: 'roll', player: 0, dice: dados });
}, [casa, dados]);
const dentro = (p, r, folga = 0) => p && p[0] >= r[0] - folga && p[0] <= r[2] + folga && p[1] >= r[1] - folga && p[1] <= r[3] + folga;
const ordem = rec => rec.map(q => q.modo).filter((m, k, l) => k === 0 || m !== l[k - 1]);
const passoMaxGiro = rec => { let m = 0; for (let k = 1; k < rec.length; k++) { let d = Math.abs(rec[k].giro - rec[k - 1].giro); d = Math.min(d, 2 * Math.PI - d); m = Math.max(m, d); } return m; };

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  for (const [rotulo, aparelho] of [['celular 390 px', devices['iPhone 13']], ['computador', { viewport: { width: 1280, height: 860 } }]]) {
    console.log(rotulo + ', 8 jogadores, 3D');
    const { ctx, page } = await abrir(browser, aparelho);
    const v = () => page.evaluate(() => window.__jogo.vista3d().camera());
    ok((await v()).modo === 'geral' && await page.evaluate(() => window.__jogo.vista3d().cantosNaTela()), 'começa na visão geral, com o tabuleiro inteiro na tela');

    // 1. Compra: dados → segue o peão → segura na casa enquanto a pessoa decide
    await gravar(page);
    ok(await jogar(page, 0, [1, 2]), 'Ana joga 1 + 2 a partir da Partida');
    await page.waitForFunction(() => window.__jogo.estado().phase === 'buy' && !document.getElementById('decisao').classList.contains('hidden'), null, { timeout: 20000 });
    await page.waitForTimeout(2600);   // mais que o tempo normal de segurar a chegada
    let rec = await parar(page);
    let seq = ordem(rec);
    console.log('       câmera:', seq.join(' → '));
    ok(seq.join() === 'geral,dados,peao,casa' || seq.join() === 'dados,peao,casa', 'sequência dados → peão → casa de chegada');
    ok(rec.filter(q => q.modo === 'dados').every(q => q.dados.every(d => dentro(d, q.rect, 4))) , 'os dados ficam na tela enquanto rolam');
    const fora = rec.filter(q => q.modo === 'peao' && !dentro(q.peao, q.rect));
    if (fora.length) console.log('       fora da tela:', fora.length, 'de', rec.filter(q => q.modo === 'peao').length, JSON.stringify(fora.slice(0, 3).map(q => [Math.round(q.t - rec[0].t), q.peao.map(Math.round), q.rect.map(Math.round), q.casas, +q.giro.toFixed(2), q.mira, +q.dist.toFixed(1), q.cp, q.pp, q.des])));
    ok(!fora.length, 'o peão fica na tela o tempo todo enquanto anda');
    ok((await v()).modo === 'casa', 'a câmera continua na casa enquanto a compra não é decidida');
    const casa3 = await page.evaluate(() => { const v = window.__jogo.vista3d(), r = document.querySelector('#board3d canvas').getBoundingClientRect(), [x, y] = v.casaNaTela(3); return { x, y, r: [r.left, r.top, r.right, r.bottom], dist: v.camera().distancia, geral: v.camera().distanciaGeral }; });
    ok(dentro([casa3.x, casa3.y], casa3.r) && casa3.dist < casa3.geral * 0.75, 'casa de chegada (Jordão) na tela e mais perto que a visão geral (' + casa3.dist.toFixed(1) + ' × ' + casa3.geral.toFixed(1) + ')');
    await page.screenshot({ path: OUT + rotulo.replace(/\W+/g, '-') + '-chegada.png' });
    await page.evaluate(() => window.__jogo.enviar({ type: 'buy', player: 0 }));
    await page.waitForTimeout(2500);
    ok((await v()).modo === 'geral' && await page.evaluate(() => window.__jogo.vista3d().cantosNaTela()), 'depois da compra volta para a visão geral, com o tabuleiro inteiro na tela');

    // 2. "Vá à delegacia": anda até a casa 30 e voa até a delegacia; gira suave na esquina
    await gravar(page);
    ok(await jogar(page, 25, [2, 3]), 'Ana joga 2 + 3 a partir do Aeroporto');
    await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.players[0].preso && s.phase === 'end'; }, null, { timeout: 20000 });
    await page.waitForTimeout(3000);
    rec = await parar(page);
    seq = ordem(rec);
    console.log('       câmera:', seq.join(' → '));
    const casas = rec.map(q => q.casas).filter((c, k, l) => k === 0 || c !== l[k - 1]);
    ok(casas.includes(30) && casas[casas.length - 1] === 10, 'o peão chega à casa 30 e depois vai para a delegacia (' + casas.join(',') + ')');
    ok(seq.includes('peao') && seq.indexOf('casa') > seq.indexOf('peao') && seq[seq.length - 1] === 'geral', 'sequência peão → (voo na visão geral) → delegacia → visão geral');
    const giro = passoMaxGiro(rec);
    ok(giro < 0.2, 'a câmera gira suave, sem saltos (maior giro num quadro: ' + (giro * 180 / Math.PI).toFixed(1) + '°)');
    const andando = rec.filter(q => q.modo === 'peao');
    const fora2 = andando.filter(q => !dentro(q.peao, q.rect));
    if (fora2.length) console.log('       fora da tela:', fora2.length, 'de', andando.length, JSON.stringify(fora2.slice(0, 4).map(q => [Math.round(q.t - rec[0].t), q.peao.map(Math.round), q.rect.map(Math.round), q.casas, +q.giro.toFixed(2), q.mira, +q.dist.toFixed(1), q.cp, q.pp, q.des])));
    ok(andando.length && !fora2.length, 'o peão fica na tela enquanto anda até a esquina');

    // 3. Caminhada longa (12 casas) não demora mais que ~2 s
    await gravar(page);
    await jogar(page, 0, [6, 6]);
    await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.phase !== 'roll' && document.getElementById('board3d') && !window.__jogo.vista3d().camera().modo.startsWith('d'); }, null, { timeout: 20000 });
    await page.waitForFunction(() => window.__jogo.vista3d().camera().modo === 'casa', null, { timeout: 20000 });
    rec = await parar(page);
    const ini = rec.find(q => q.modo === 'peao'), fim = rec.find(q => q.modo === 'casa');
    const ms = ini && fim ? fim.t - ini.t : 1e9;
    ok(ms < 2200, '12 casas andadas em ' + Math.round(ms) + ' ms (limite 2,2 s)');
    await page.waitForTimeout(2200);
    await page.evaluate(() => { const s = window.__jogo.estado(); s.phase = 'end'; s.extra = false; window.__jogo.redesenhar(); });

    // 4. Controle manual: arrastar pausa a câmera automática; a próxima rolagem devolve o automático
    const r = await page.locator('#board3d canvas').boundingBox();
    const toque = await page.evaluate(() => window.__jogo.vista3d().camera().manual);
    await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
    ok(!(await v()).manual && !toque, 'um toque simples numa casa não pausa a câmera automática');
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down();
    for (let k = 1; k <= 8; k++) await page.mouse.move(r.x + r.width / 2 + k * 12, r.y + r.height / 2, { steps: 2 });
    await page.mouse.up(); await page.waitForTimeout(300);
    const giroManual = (await v()).giro;
    ok((await v()).manual, 'arrastar o tabuleiro pausa a câmera automática');
    await page.waitForTimeout(1200);
    ok(Math.abs((await v()).giro - giroManual) < 0.3 && (await v()).manual, 'a câmera fica onde a pessoa deixou');
    await gravar(page);
    await jogar(page, 0, [2, 2]);
    await page.waitForFunction(() => window.__jogo.vista3d().camera().modo === 'casa', null, { timeout: 20000 });
    rec = await parar(page);
    ok(!(await v()).manual && rec.some(q => q.modo === 'peao' && !q.manual), 'a próxima rolagem devolve a câmera automática');

    const fps = await page.evaluate(() => new Promise(ok => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else ok(Math.round(n / 2)); }; requestAnimationFrame(f); }));
    console.log('       desempenho:', JSON.stringify({ fps, ...(await page.evaluate(() => window.__jogo.vista3d().desempenho())) }));
    await ctx.close();
  }

  // 5. Movimento reduzido: a câmera não se mexe sozinha
  console.log('celular 390 px, movimento reduzido');
  const { ctx, page } = await abrir(browser, devices['iPhone 13'], { reducedMotion: 'reduce' });
  await gravar(page);
  await jogar(page, 0, [1, 2]);
  await page.waitForFunction(() => window.__jogo.estado().phase === 'buy', null, { timeout: 20000 });
  await page.waitForTimeout(800);
  const rec = await parar(page);
  ok(rec.every(q => q.modo === 'geral') && Math.max(...rec.map(q => q.dist)) - Math.min(...rec.map(q => q.dist)) < 0.01, 'com movimento reduzido a câmera fica parada na visão geral');
  await ctx.close();

  await browser.close();
  console.log(falhas.length ? '\nFALHAS: ' + falhas.length : '\nFALHAS: nenhuma');
  console.log('ERROS:', erros.length ? erros : 'nenhum');
  console.log('Fotos em ' + OUT + '*.png');
  process.exit(falhas.length || erros.length ? 1 : 0);
})();
