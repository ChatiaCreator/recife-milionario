// Fundo acetinado V4 (padrão desde a v0.9.23): img/cidade-v4-acetinado.webp 2048×2048 no miolo do 3D. ?texturav4=original
// volta ao fundo antigo (diagnóstico); variantes rejeitadas (?texturav4=suave, ?menuv4) não ligam nada.
// (e no 2D), sem esticar, com mipmaps, filtro trilinear, sRGB e anisotropia de até 16× (limitada pela placa).
// Compara com o fundo de sempre em Full HD e QHD: logo, 40 casas, dados, construções e personagens intactos,
// tempo de carga, chamadas de desenho e nitidez do miolo (variância do laplaciano na captura).
// Uso: python3 -m http.server 8765   e depois   node testes/navegador/textura-premium.js [url]
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = '/tmp/textura-v4-';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const falhas = [], erros = [];
const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FALHA ') + msg); if (!c) falhas.push(msg); };

async function abrir(browser, tela, busca, visao = '3d') {
  const ctx = await browser.newContext({ viewport: tela, deviceScaleFactor: 1 });
  await ctx.addInitScript(v => { localStorage.setItem('recife-visao', v); }, visao);
  const page = await ctx.newPage(), faltando = [];
  page.on('pageerror', e => erros.push(busca + ': ' + e.message));
  page.on('console', m => { if (m.type() === 'error') erros.push(busca + ': ' + m.text()); });
  page.on('response', r => { if (r.status() >= 400) faltando.push(r.status() + ' ' + r.url()); });
  await page.goto(URL + busca); await page.fill('#name', 'Ana'); await page.selectOption('#count', '4'); await page.selectOption('#mode', 'resenha'); await page.click('#start');
  await page.waitForFunction(() => window.__jogo && window.__jogo.estado(), null, { timeout: 30000 });
  return { ctx, page, faltando };
}
// Nitidez: variância do laplaciano (tons de cinza) num recorte do miolo
const nitidez = async (page, r) => page.evaluate(async ([b64, r]) => {
  const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
  const c = document.createElement('canvas'); c.width = r.w; c.height = r.h; const g = c.getContext('2d');
  g.drawImage(im, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  const d = g.getImageData(0, 0, r.w, r.h).data, L = (x, y) => { const k = (y * r.w + x) * 4; return 0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2]; };
  let s = 0, s2 = 0, n = 0;
  for (let y = 1; y < r.h - 1; y++) for (let x = 1; x < r.w - 1; x++) { const v = 4 * L(x, y) - L(x - 1, y) - L(x + 1, y) - L(x, y - 1) - L(x, y + 1); s += v; s2 += v * v; n++; }
  return s2 / n - (s / n) ** 2;
}, [(await page.screenshot()).toString('base64'), r]);

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  for (const [nome, tela] of [['Full HD', { width: 1920, height: 1080 }], ['QHD', { width: 2560, height: 1440 }]]) {
    const res = {};
    for (const [rot, busca] of [['original', '?semvitrine&texturav4=original'], ['acetinado', '?semvitrine']]) {
      console.log(nome + ' · ' + rot);
      const { ctx, page, faltando } = await abrir(browser, tela, busca);
      await page.waitForFunction(() => { const v = window.__jogo.vista3d(); return v && v.fundo().largura && v.fundo().logo && v.modelosCarregados().includes('foliao') && v.personagens().length === 4; }, null, { timeout: 120000 });
      await page.waitForTimeout(2500);
      const f = await page.evaluate(() => window.__jogo.vista3d().fundo());
      const d = await page.evaluate(() => window.__jogo.vista3d().desempenho());
      const tela3d = await page.evaluate(() => {
        const v = window.__jogo.vista3d(), r = document.getElementById('board3d').getBoundingClientRect();
        const dentro = ([x, y]) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
        return { casas: [...Array(40)].map((_, i) => v.casaNaTela(i)).every(dentro), dados: v.dadosNaTela().every(dentro), centro: v.casaNaTela(0) && [r.left + r.width / 2, r.top + r.height / 2], pers: v.personagens(), mod: v.modelosCarregados() };
      });
      if (rot !== 'original') {
        ok(f.premium && f.arquivo === 'img/cidade-v4-' + rot + '.webp' && !f.falhou, nome + ': sem parâmetro, carregou img/cidade-v4-' + rot + '.webp');
        ok(f.largura === 2048 && f.altura === 2048 && f.tela === 2048, nome + ': imagem 2048×2048 no miolo de ' + f.tela + '×' + f.tela + ' (1 para 1, sem esticar)');
        ok(f.aniso === Math.min(16, f.anisoGpu) && f.mipmaps && f.trilinear && f.srgb, nome + ': anisotropia ' + f.aniso + '× (placa permite ' + f.anisoGpu + '×), mipmaps, trilinear, sRGB');
      } else ok(f.arquivo === 'img/cidade.webp' && !f.premium, nome + ': ?texturav4=original volta ao fundo antigo');
      ok(f.logo, nome + ' · ' + rot + ': logo desenhado no miolo');
      ok(tela3d.casas && tela3d.dados, nome + ' · ' + rot + ': 40 casas e dados na tela');
      ok(tela3d.pers.length === 4 && ['terreno', 'casa', 'sobrado', 'edificio', 'complexo'].every(n => tela3d.mod.includes(n)), nome + ' · ' + rot + ': personagens e construções carregados');
      ok(!faltando.length, nome + ' · ' + rot + ': nenhum arquivo faltando' + (faltando.length ? ' ' + faltando : ''));
      // recorte do miolo: quadrado no meio da área 3D
      const r = await page.evaluate(() => { const b = document.getElementById('board3d').getBoundingClientRect(), l = Math.round(Math.min(b.width, b.height) * 0.3); return { x: Math.round(b.left + b.width / 2 - l / 2), y: Math.round(b.top + b.height * 0.55 - l / 2), w: l, h: l }; });
      res[rot] = { nit: await nitidez(page, r), ms: f.ms, chamadas: d.chamadas, tri: d.triangulos, fps: d.fps };
      console.log('       carga do fundo ' + f.ms + ' ms · ' + d.chamadas + ' chamadas · ' + d.triangulos + ' triângulos · nitidez do miolo ' + res[rot].nit.toFixed(0) + ' (swiftshader)');
      await page.screenshot({ path: OUT + nome.replace(/\W+/g, '') + '-' + rot + '.png' });
      // uma jogada: o peão chega na casa certa (jogabilidade igual)
      await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.turn === 0 && s.phase === 'roll' && !document.getElementById('roll').disabled; }, null, { timeout: 60000 });
      await page.evaluate(() => window.__jogo.enviar({ type: 'roll', player: 0, dice: [2, 3] }));
      await page.waitForFunction(() => window.__jogo.estado().phase !== 'roll' && !['movendo', 'rolando'].includes(document.getElementById('destino').dataset.estado), null, { timeout: 30000 });
      await page.waitForTimeout(800);
      const j = await page.evaluate(() => ({ jogo: window.__jogo.estado().players[0].pos, peao: window.__jogo.vista3d().casasDosPeoes()[0] }));
      ok(j.jogo === 5 && j.peao === 5, nome + ' · ' + rot + ': jogada normal (peão na casa ' + j.peao + ')');
      await ctx.close();
    }
    for (const v of ['acetinado']) ok(res[v].chamadas === res.original.chamadas && res[v].tri === res.original.tri, nome + ' · ' + v + ': mesmas chamadas de desenho e triângulos (' + res[v].chamadas + ', ' + res[v].tri + ')');
    console.log('       nitidez do miolo: original ' + res.original.nit.toFixed(0) + ' · acetinado ' + res.acetinado.nit.toFixed(0));
  }
  console.log('2D e menu');
  for (const [rot, busca, cidade] of [['padrão', '?semvitrine', 'cidade-v4-acetinado'], ['original', '?semvitrine&texturav4=original', null],
    ['suave (rejeitada)', '?semvitrine&texturav4=suave', 'cidade-v4-acetinado'], ['menuv4 (rejeitado)', '?semvitrine&menuv4', 'cidade-v4-acetinado']]) {
    const menu = null;
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => { localStorage.setItem('recife-visao', '2d'); });
    const page = await ctx.newPage();
    page.on('pageerror', e => erros.push(busca + ': ' + e.message));
    await page.goto(URL + busca); await page.waitForTimeout(600);
    const m = await page.evaluate(() => getComputedStyle(document.getElementById('menu')).backgroundImage);
    ok(menu ? m.includes(menu + '.webp') && m.indexOf(menu) < m.indexOf('menu-por-do-sol') : !/menu-v4/.test(m) && /menu-por-do-sol/.test(m), 'menu ' + rot + ': fundo de sempre (menu-por-do-sol)');
    ok(await page.evaluate(() => !document.querySelector('.v4-nav') && !document.documentElement.dataset.v4Menu), 'menu ' + rot + ': menu de sempre, sem telas V4');
    if (rot === 'padrão') await page.screenshot({ path: OUT + 'menu.png' });
    await page.fill('#name', 'Ana'); await page.selectOption('#count', '4'); await page.selectOption('#mode', 'resenha'); await page.click('#start');
    await page.waitForFunction(() => window.__jogo && window.__jogo.estado() && document.querySelector('#board .center'), null, { timeout: 30000 });
    const bg = await page.evaluate(() => getComputedStyle(document.querySelector('#board .center')).backgroundImage);
    ok(cidade ? bg.includes(cidade + '.webp') && /cidade\.webp/.test(bg) : !/cidade-v4/.test(bg) && /cidade\.webp/.test(bg), '2D ' + rot + ': ' + (cidade || 'fundo de sempre'));
    if (rot === 'padrão' || rot === 'original') await page.screenshot({ path: OUT + '2D-' + rot.replace('ã', 'a') + '.png' });
    await ctx.close();
  }
  console.log('Arquivo faltando e celular');
  {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    await ctx.route('**/img/cidade-v4-acetinado.webp*', r => r.abort());
    await ctx.addInitScript(() => { localStorage.setItem('recife-visao', '3d'); });
    const page = await ctx.newPage();
    page.on('pageerror', e => erros.push('faltando: ' + e.message));
    await page.goto(URL + '?semvitrine'); await page.fill('#name', 'Ana'); await page.click('#start');
    await page.waitForFunction(() => { const v = window.__jogo && window.__jogo.vista3d(); return v && v.fundo().largura; }, null, { timeout: 120000 });
    const f = await page.evaluate(() => window.__jogo.vista3d().fundo());
    ok(f.falhou && f.arquivo === 'img/cidade.webp', '3D sem o arquivo acetinado: volta ao img/cidade.webp');
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ ...require('playwright').devices['Pixel 7'] });
    await ctx.addInitScript(() => { localStorage.setItem('recife-visao', '3d'); });
    const page = await ctx.newPage();
    page.on('pageerror', e => erros.push('celular: ' + e.message));
    await page.goto(URL); await page.fill('#name', 'Ana'); await page.click('#start');
    await page.waitForFunction(() => { const v = window.__jogo && window.__jogo.vista3d(); return v && v.fundo().largura; }, null, { timeout: 120000 });
    const f = await page.evaluate(() => window.__jogo.vista3d().fundo());
    ok(f.arquivo === 'img/cidade-v4-acetinado.webp' && f.aniso <= 4, 'celular: fundo acetinado com o filtro do perfil equilibrado (anisotropia ' + f.aniso + '×)');
    await ctx.close();
  }
  await browser.close();
  console.log('\nFALHAS: ' + (falhas.length ? falhas.length : 'nenhuma')); console.log('ERROS: ' + (erros.length ? erros.join(' | ') : 'nenhum'));
  console.log('Capturas em ' + OUT + '*.png');
  process.exit(falhas.length || erros.length ? 1 : 0);
})();
