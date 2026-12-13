// Ajustes do relato de partida (v0.9.9): tela inicial com o tabuleiro (computador), Turbo como padrão,
// bots rápidos no computador, nomes das casas sem quebrar no meio da palavra, Espaço/Enter para jogar
// e o modo de gravação (?gravacao) para o reel.
// Precisa do Playwright e de um servidor local:
//   python3 -m http.server 8765   e depois   node testes/navegador/relato-partida.js [url]
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = require('os').tmpdir() + '/relato-';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const falhas = [], erros = [];
const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  FALHA ') + msg); if (!cond) falhas.push(msg); };

async function abrir(browser, ap, busca = '', visao) {
  const ctx = await browser.newContext(ap);
  if (visao) await ctx.addInitScript(v => localStorage.setItem('recife-visao', v), visao);
  const page = await ctx.newPage();
  page.on('pageerror', e => erros.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) erros.push('console: ' + m.text()); });
  await page.goto(URL + busca);
  return { ctx, page };
}
const comecar = async (page, modo) => {
  await page.fill('#name', 'Ana'); if (modo) await page.selectOption('#mode', modo); await page.click('#start');
  await page.waitForFunction(() => window.__jogo && window.__jogo.estado(), null, { timeout: 30000 });
};

// Nomes do 2D: nenhum cortado e, sem hífen combinado, nenhuma palavra em duas linhas
const nomes = page => page.evaluate(() => [...document.querySelectorAll('#board .tile>.nome')].map(n => {
  const node = n.firstChild, rg = document.createRange(), txt = n.textContent; let meio = false, pos = 0;
  for (const p of txt.split(' ')) { rg.setStart(node, pos); rg.setEnd(node, pos + p.length); if (rg.getClientRects().length > 1) meio = true; pos += p.length + 1; }
  return { txt: txt.replace(/­/g, ''), meio, hifen: txt.includes('­'), corta: n.scrollWidth > n.clientWidth + 1 };
}));

(async () => {
  const browser = await chromium.launch({ args: ARGS });

  console.log('Tela inicial no computador (1920x1080)');
  {
    // Sem parâmetro, o menu fica só com a imagem (v0.9.15); ?vitrine liga o tabuleiro em balanço
    {
      const s = await abrir(browser, { viewport: { width: 1920, height: 1080 } });
      await s.page.waitForTimeout(2500);
      const v0 = await s.page.evaluate(() => ({ escondida: document.getElementById('vitrine').classList.contains('hidden'), canvas: !!document.querySelector('#vitrine canvas') }));
      ok(v0.escondida && !v0.canvas, 'sem ?vitrine, nenhum tabuleiro no menu principal');
      await s.ctx.close();
    }
    const { ctx, page } = await abrir(browser, { viewport: { width: 1920, height: 1080 } }, '?vitrine');
    await page.waitForFunction(() => document.querySelector('#vitrine canvas'), null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    const v = await page.evaluate(() => {
      const c = document.querySelector('#vitrine canvas').getBoundingClientRect(), m = document.querySelector('#menu>.menu').getBoundingClientRect();
      return { visivel: !document.getElementById('vitrine').classList.contains('hidden'), largura: c.width, sobreMenu: c.left < m.right - 1, clique: getComputedStyle(document.getElementById('vitrine')).pointerEvents,
        modo: document.getElementById('mode').value, velocidade: document.getElementById('speed').value, versao: document.querySelector('#menu .menu p').textContent };
    });
    ok(v.visivel && v.largura > 800, 'com ?vitrine, tabuleiro 3D na tela inicial (' + Math.round(v.largura) + ' px de largura)');
    ok(!v.sobreMenu && v.clique === 'none', 'a vitrine fica ao lado do menu e não recebe clique');
    ok(v.modo === 'turbo', 'Turbo Recife é o modo padrão');
    ok(v.velocidade === 'fast', 'bots rápidos por padrão no computador');
    ok(/V0\.9/.test(v.versao), 'versão certa na tela inicial: ' + v.versao);
    await page.screenshot({ path: OUT + 'inicio-1920.png' });
    await comecar(page);
    const d = await page.evaluate(() => ({ escondida: document.getElementById('vitrine').classList.contains('hidden'), canvas: !!document.querySelector('#vitrine canvas'), modo: window.__jogo.estado().mode }));
    ok(d.escondida && !d.canvas && d.modo === 'turbo', 'ao começar, a vitrine some (sem canvas sobrando) e a partida é Turbo');
    await ctx.close();
  }

  console.log('Tela inicial no celular (390 px)');
  {
    const { ctx, page } = await abrir(browser, devices['iPhone 13']);
    await page.waitForTimeout(2500);
    const v = await page.evaluate(() => ({ escondida: document.getElementById('vitrine').classList.contains('hidden'), canvas: !!document.querySelector('#vitrine canvas'), velocidade: document.getElementById('speed').value }));
    ok(v.escondida && !v.canvas, 'sem tabuleiro 3D na tela inicial do celular');
    ok(v.velocidade === 'normal', 'bots em velocidade normal no celular');
    await ctx.close();
  }

  for (const [nome, ap, semHifen] of [['computador 1920x1080', { viewport: { width: 1920, height: 1080 } }, true], ['computador 1280x800', { viewport: { width: 1280, height: 800 } }, false], ['celular 390 px', devices['iPhone 13'], false]]) {
    console.log('Nomes das casas no 2D, ' + nome);
    const { ctx, page } = await abrir(browser, ap, '', '2d');
    await comecar(page, 'resenha');
    await page.waitForTimeout(800);
    const r = await nomes(page);
    const cortados = r.filter(x => x.corta).map(x => x.txt), meio = r.filter(x => x.meio && !x.hifen).map(x => x.txt), hifen = r.filter(x => x.meio && x.hifen).map(x => x.txt);
    ok(!cortados.length, 'nenhum nome cortado' + (cortados.length ? ': ' + cortados.join(', ') : ''));
    ok(!meio.length, 'nenhuma palavra quebrada fora do hífen combinado' + (meio.length ? ': ' + meio.join(', ') : ''));
    if (semHifen) ok(!hifen.length, 'em 1920x1080, nem o hífen é preciso' + (hifen.length ? ': ' + hifen.join(', ') : ''));
    else console.log('       (com hífen combinado neste tamanho: ' + (hifen.join(', ') || 'nenhum') + ')');
    await page.locator('#board').screenshot({ path: OUT + 'nomes-' + nome.replace(/\W+/g, '-') + '.png' });
    await ctx.close();
  }

  console.log('Atalho de teclado (computador, Turbo)');
  {
    const { ctx, page } = await abrir(browser, { viewport: { width: 1280, height: 800 } }, '', '2d');
    await comecar(page);
    await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.turn === 0 && s.phase === 'roll' && !document.getElementById('roll').disabled; }, null, { timeout: 60000 });
    const antes = await page.evaluate(() => window.__jogo.estado().round + ':' + window.__jogo.estado().players[0].pos);
    await page.locator('body').focus(); await page.keyboard.press('Space');
    await page.waitForFunction(a => { const s = window.__jogo.estado(); return s.round + ':' + s.players[0].pos !== a || s.phase !== 'roll'; }, antes, { timeout: 10000 }).then(() => ok(true, 'Espaço joga os dados'), () => ok(false, 'Espaço joga os dados'));
    // com o campo de nome... não há campo aqui: confere que o atalho não age com uma gaveta aberta
    await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.turn === 0 && s.phase === 'roll' && !document.getElementById('roll').disabled; }, null, { timeout: 90000, polling: 200 }).catch(() => { });
    const pronto = await page.evaluate(() => { const s = window.__jogo.estado(); return s.turn === 0 && s.phase === 'roll'; });
    if (pronto) {
      await page.click('[data-gaveta="gavetaHistorico"]'); await page.waitForTimeout(150);
      const fase = await page.evaluate(() => window.__jogo.estado().phase);
      await page.locator('body').focus(); await page.keyboard.press('Space'); await page.waitForTimeout(400);
      ok(await page.evaluate(f => window.__jogo.estado().phase === f, fase), 'com uma gaveta aberta, o Espaço não joga');
    }
    await ctx.close();
  }

  console.log('Modo de gravação (?gravacao, 1920x1080, 3D)');
  {
    const { ctx, page } = await abrir(browser, { viewport: { width: 1920, height: 1080 } }, '?gravacao', '3d');
    await comecar(page, 'resenha');
    await page.waitForFunction(() => window.__jogo.vista3d() && window.__jogo.vista3d().modelosCarregados().includes('foliao'), null, { timeout: 90000 });
    const vis = () => page.evaluate(() => ['hudTopo', 'players', 'barraAcoes'].map(id => getComputedStyle(document.getElementById(id)).visibility));
    ok((await vis()).every(v => v === 'hidden'), 'HUD, jogadores e barra escondidos');
    await page.keyboard.press('p'); await page.waitForTimeout(1200);
    const c1 = await page.evaluate(() => window.__jogo.vista3d().camera().modo);
    ok(c1 === 'casa', 'P começa o passeio da câmera pelas casas (modo ' + c1 + ')');
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    ok(await page.evaluate(() => window.__jogo.vista3d().camera().modo === 'geral'), 'Esc para o passeio');
    await page.keyboard.press('h');
    ok((await vis()).every(v => v === 'visible'), 'H mostra a interface de novo');
    await ctx.close();
  }

  await browser.close();
  console.log(falhas.length ? '\nFALHAS: ' + falhas.length : '\nFALHAS: nenhuma');
  console.log('ERROS:', erros.length ? erros : 'nenhum');
  console.log('Fotos em ' + OUT + '*.png');
  process.exit(falhas.length || erros.length ? 1 : 0);
})();
