// MAP PREMIUM V2 (experimental): ?mapapremium no endereço.
// Piso urbano do GPT, água curva, logo na placa reservada, peças de studio/map-premium-v2/composicao.json,
// área e caminho dos dados livres, poucas chamadas de desenho, 40 casas e peão no lugar certo,
// comparação A/B (luz, tom, câmera), os modos antigos intactos (padrão e ?prototipos), os três níveis de
// qualidade do 3D (endereço e menu), o medidor ?fps e o logo em mosaico do ?prototipos.
// Uso: python3 -m http.server 8765   e depois   node testes/navegador/mapa-premium.js [url]
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = '/tmp/mapa-premium-';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const falhas = [], erros = [];
const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FALHA ') + msg); if (!c) falhas.push(msg); };

async function abrir(browser, ap, busca, visao = '3d') {
  const ctx = await browser.newContext(ap);
  await ctx.addInitScript(v => localStorage.setItem('recife-visao', v), visao);
  const page = await ctx.newPage(), faltando = [];
  page.on('pageerror', e => erros.push(busca + ': ' + e.message));
  page.on('console', m => { if (m.type() === 'error') erros.push(busca + ': ' + m.text()); });
  page.on('response', r => { if (r.status() >= 400) faltando.push(r.status() + ' ' + r.url()); });
  await page.goto(URL + busca); await page.fill('#name', 'Ana'); await page.selectOption('#count', '4'); await page.selectOption('#mode', 'turbo'); await page.click('#start');
  await page.waitForFunction(() => window.__jogo && window.__jogo.estado(), null, { timeout: 30000 });
  if (visao === '3d') {
    await page.waitForFunction(() => window.__jogo.vista3d() && window.__jogo.vista3d().modelosCarregados().includes('foliao'), null, { timeout: 90000 });
    await page.waitForFunction(() => { const c = window.__jogo.vista3d().cenario(); return !c.ativo || (c.pecas.length + c.falhas.length >= (c.modo === 'premium' ? 15 : 23) && (c.modo !== 'premium' || (c.piso && c.logo && c.agua))); }, null, { timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(1200);
  }
  return { ctx, page, faltando };
}
const chamadas = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(window.__jogo.vista3d().desempenho().chamadas)))));

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const telas = [['computador 1280', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }], ['celular 390', devices['iPhone 13']]];
  for (const [nome, ap] of telas) {
    console.log(nome);
    // mesmo aparelho, sem cenário: base para medir o custo do mapa premium
    const base = await abrir(browser, ap, '');
    const semCenario = await chamadas(base.page);
    ok(!(await base.page.evaluate(() => window.__jogo.vista3d().cenario().ativo)), nome + ': sem parâmetro, nenhum cenário (nada muda para quem joga)');
    await base.ctx.close();

    const { ctx, page, faltando } = await abrir(browser, ap, '?mapapremium');
    const c = await page.evaluate(() => window.__jogo.vista3d().cenario());
    ok(c.modo === 'premium' && c.piso && c.agua, nome + ': piso urbano único e água curva carregados');
    ok(c.pecas.length === 15 && !c.falhas.length, nome + ': 15 peças da composição' + (c.falhas.length ? ' (faltou: ' + c.falhas + ')' : ''));
    ok(c.logo && !c.sobreLogo.length, nome + ': logo na placa reservada, sem peça por cima' + (c.sobreLogo.length ? ' (' + c.sobreLogo + ')' : ''));
    ok(!c.sobreDados.length, nome + ': área reservada aos dados livre' + (c.sobreDados.length ? ' (invadem: ' + c.sobreDados + ')' : ''));
    // caminho dos dados: entram pelo canto (até x 4,1, z 3,7) e param perto de (1,4; 1,6) e (2,65; 1,35)
    const caminho = { x0: 1.0, x1: 4.15, z0: 1.0, z1: 3.9 };
    const noCaminho = c.caixas.filter(b => b.x0 < caminho.x1 && b.x1 > caminho.x0 && b.z0 < caminho.z1 && b.z1 > caminho.z0).map(b => b.id);
    ok(!noCaminho.length, nome + ': nada no caminho dos dados' + (noCaminho.length ? ' (' + noCaminho + ')' : ''));
    const fora = c.caixas.filter(b => b.x0 < -4.5 || b.x1 > 4.5 || b.z0 < -4.5 || b.z1 > 4.5).map(b => b.id);
    ok(!fora.length, nome + ': todas as peças dentro do miolo (sem invadir as casas)' + (fora.length ? ' (' + fora + ')' : ''));
    ok(c.malhas <= 35, nome + ': cenário com ' + c.malhas + ' malhas (máximo 35)');
    const com = await chamadas(page);
    if (/celular/.test(nome)) ok(com - semCenario <= 35, nome + ': custo extra do mapa premium: ' + (com - semCenario) + ' chamadas de desenho (meta do GPT: até 35)');
    console.log('       chamadas de desenho: sem cenário ' + semCenario + ', com mapa premium ' + com + ' (swiftshader)');
    ok(!c.definitivos.length, nome + ': sem GLB definitivo no manifesto, usa as maquetes (não é arte final)');
    const tela = await page.evaluate(() => {
      const v = window.__jogo.vista3d(), r = document.getElementById('board3d').getBoundingClientRect();
      const dentro = ([x, y]) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      return { casas: [...Array(40)].map((_, i) => v.casaNaTela(i)).every(dentro), dados: v.dadosNaTela().every(dentro), cantos: v.cantosNaTela() };
    });
    ok(tela.casas && tela.cantos && tela.dados, nome + ': as 40 casas, os cantos e os dados na tela');
    await page.screenshot({ path: OUT + nome.replace(/\W+/g, '-') + '.png' });
    // Uma jogada: dados param na área reservada e o peão chega na casa certa
    await page.evaluate(() => { const s = window.__jogo.estado(); s.players.forEach(q => { q.preso = false; q.skip = 0; }); window.__jogo.enviar({ type: 'roll', player: 0, dice: [2, 4] }); });
    await page.waitForFunction(() => window.__jogo.estado().phase !== 'roll' && !['movendo', 'rolando'].includes(document.getElementById('destino').dataset.estado), null, { timeout: 30000 });
    await page.waitForTimeout(1200);
    const j = await page.evaluate(() => ({ jogo: window.__jogo.estado().players[0].pos, peao: window.__jogo.vista3d().casasDosPeoes()[0] }));
    ok(j.jogo === j.peao && j.jogo === 6, nome + ': com o mapa premium, o peão para na casa do jogo (' + j.peao + ')');
    await page.screenshot({ path: OUT + nome.replace(/\W+/g, '-') + '-jogada.png' });
    ok(!faltando.length, nome + ': nenhum arquivo faltando' + (faltando.length ? ': ' + faltando.join(', ') : ''));
    await ctx.close();
  }

  console.log('Comparação A/B pelo endereço');
  {
    const { ctx, page } = await abrir(browser, { viewport: { width: 1280, height: 800 } }, '?mapapremium&luz=atual&tom=aces&exposicao=0.9&camera=42');
    const a = await page.evaluate(() => window.__jogo.vista3d().cenario().ajuste);
    ok(a && a.luz === 'atual' && a.tom === 'aces' && a.exposicao === 0.9 && a.camera === 42, 'luz, tom, exposição e câmera lidos do endereço: ' + JSON.stringify(a));
    const cam = await page.evaluate(() => window.__jogo.vista3d().camera());
    ok(Math.abs(cam.inclinacao * 180 / Math.PI - 42) < 1, 'câmera geral a ' + (cam.inclinacao * 180 / Math.PI).toFixed(1) + '° da vertical');
    const tela = await page.evaluate(() => { const v = window.__jogo.vista3d(), r = document.getElementById('board3d').getBoundingClientRect(); return [...Array(40)].map((_, i) => v.casaNaTela(i)).every(([x, y]) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom); });
    ok(tela, 'a 42°, as 40 casas continuam na tela');
    await ctx.close();
    const b = await abrir(browser, { viewport: { width: 1280, height: 800 } }, '?mapapremium&tom=xyz&camera=999');
    const a2 = await b.page.evaluate(() => window.__jogo.vista3d().cenario().ajuste);
    ok(a2.tom === 'nenhum' && a2.camera === null && a2.luz === 'quente', 'valores inválidos no endereço voltam ao padrão');
    await b.ctx.close();
  }

  console.log('Modos antigos e 2D');
  {
    const { ctx, page } = await abrir(browser, { viewport: { width: 1280, height: 800 } }, '?prototipos');
    const c = await page.evaluate(() => window.__jogo.vista3d().cenario());
    ok(c.modo === 'prototipo' && c.pecas.length === 23 && c.logo, '?prototipos continua igual (23 peças e logo) para comparação');
    await ctx.close();
    const d = await abrir(browser, devices['iPhone 13'], '?mapapremium', '2d');
    await d.page.evaluate(() => window.__jogo.enviar({ type: 'roll', player: 0, dice: [1, 2] }));
    await d.page.waitForFunction(() => window.__jogo.estado().phase !== 'roll', null, { timeout: 20000 });
    ok(await d.page.evaluate(() => document.querySelectorAll('#board .tile').length === 40 && !document.getElementById('board').classList.contains('hidden')), '2D com ?mapapremium: 40 casas e jogada normal');
    await d.ctx.close();
  }

  console.log('Qualidade do 3D (econômica, equilibrada, premium) e medidor ?fps');
  {
    const cel = devices['iPhone 13'];
    const e = await abrir(browser, cel, '?qualidade=economico&fps');
    const d = await e.page.evaluate(() => ({ q: window.__jogo.vista3d().qualidade(), ...window.__jogo.vista3d().desempenho() }));
    ok(d.q === 'economico' && d.pixel === 1 && !d.sombras, 'econômica pelo endereço: 1 pixel por ponto e sem sombra projetada (' + JSON.stringify({ q: d.q, pixel: d.pixel, sombras: d.sombras }) + ')');
    await e.page.waitForFunction(() => /FPS \d+/.test((document.getElementById('medidorFps') || {}).textContent || ''), null, { timeout: 10000 }).catch(() => {});
    const texto = await e.page.evaluate(() => (document.getElementById('medidorFps') || {}).textContent || '');
    ok(/FPS \d+ · média \d+ · mínimo \d+/.test(texto) && /3D economico · \d+ chamadas/.test(texto), '?fps mostra o medidor: ' + texto.replace(/\n/g, ' | '));
    await e.ctx.close();
    const a = await abrir(browser, cel, '');
    const auto = await a.page.evaluate(() => ({ q: window.__jogo.vista3d().qualidade(), ...window.__jogo.vista3d().desempenho() }));
    ok(auto.q === 'equilibrado' && auto.pixel === 1.5 && !auto.sombras, 'celular no automático: equilibrada, como sempre foi');
    ok(!(await a.page.$('#medidorFps')), 'sem ?fps, nenhum medidor na tela');
    await a.page.click('#abrirMenu'); await a.page.selectOption('#qualidade', 'premium'); await a.page.click('#gavetaMenu .gaveta-fechar');
    await a.page.waitForFunction(() => window.__jogo.vista3d() && window.__jogo.vista3d().qualidade() === 'premium', null, { timeout: 60000 }).catch(() => {});
    const p = await a.page.evaluate(() => ({ q: window.__jogo.vista3d() && window.__jogo.vista3d().qualidade(), ...(window.__jogo.vista3d() ? window.__jogo.vista3d().desempenho() : {}), guardada: localStorage.getItem('recife-qualidade') }));
    ok(p.q === 'premium' && p.sombras && p.pixel === 2 && p.guardada === 'premium', 'menu troca para premium na hora (sombras e 2 pixels por ponto) e guarda no aparelho');
    await a.page.reload(); await a.page.waitForTimeout(300);
    ok((await a.page.inputValue('#qualidade')) === 'premium', 'depois de recarregar, o menu lembra a escolha');
    await a.ctx.close();
    const c = await abrir(browser, { viewport: { width: 1280, height: 800 } }, '');
    ok((await c.page.evaluate(() => window.__jogo.vista3d().qualidade())) === 'premium', 'computador no automático: premium, como sempre foi');
    await c.ctx.close();
  }

  console.log('Logo em mosaico no piso (?prototipos)');
  {
    const { ctx, page } = await abrir(browser, { viewport: { width: 1280, height: 800 } }, '?prototipos');
    const m = await page.evaluate(() => { const c = window.__jogo.vista3d().cenario(); return { logo: c.logo, sobre: c.sobreLogo, mosaico: window.__jogo.vista3d().logoMosaico && window.__jogo.vista3d().logoMosaico() }; });
    ok(m.logo && m.mosaico && m.mosaico.pastilhas > 3000 && m.mosaico.altura < 0.02, 'logo em mosaico rente ao piso (' + JSON.stringify(m.mosaico) + ')');
    await ctx.close();
  }

  await browser.close();
  console.log(falhas.length ? '\nFALHAS: ' + falhas.length : '\nFALHAS: nenhuma');
  console.log('ERROS:', erros.length ? erros : 'nenhum');
  console.log('Fotos em ' + OUT + '*.png');
  process.exit(falhas.length || erros.length ? 1 : 0);
})();
