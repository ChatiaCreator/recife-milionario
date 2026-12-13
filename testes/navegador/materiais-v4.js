// Materiais V4 acetinados (GPT PR #51), padrão desde a v0.9.23, só no Premium do computador.
// Compara ?materiaisv4=0 (antigos, diagnóstico) com o padrão e com o padrão sem a textura acetinada (Full HD e 1280×720):
// casas, dados, peões e construções na tela, mesmas chamadas de desenho e triângulos, jogada normal.
// No celular os materiais continuam os antigos. Capturas em /tmp/materiais-v4-*.png.
// Uso: python3 -m http.server 8765   e depois   node testes/navegador/materiais-v4.js [url]
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = '/tmp/materiais-v4-';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const falhas = [], erros = [];
const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FALHA ') + msg); if (!c) falhas.push(msg); };

async function abrir(browser, opcoes, busca) {
  const ctx = await browser.newContext(opcoes);
  await ctx.addInitScript(() => { localStorage.setItem('recife-visao', '3d'); });
  const page = await ctx.newPage(), faltando = [];
  page.on('pageerror', e => erros.push(busca + ': ' + e.message));
  page.on('console', m => { if (m.type() === 'error') erros.push(busca + ': ' + m.text()); });
  page.on('response', r => { if (r.status() >= 400) faltando.push(r.status() + ' ' + r.url()); });
  await page.goto(URL + busca); await page.fill('#name', 'Ana'); await page.selectOption('#count', '4'); await page.selectOption('#mode', 'resenha'); await page.click('#start');
  await page.waitForFunction(() => window.__jogo && window.__jogo.estado(), null, { timeout: 30000 });
  await page.waitForFunction(() => { const v = window.__jogo.vista3d(); return v && v.fundo().largura && v.modelosCarregados().includes('foliao') && v.personagens().length === 4; }, null, { timeout: 120000 });
  await page.waitForTimeout(2500);
  return { ctx, page, faltando };
}

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  for (const [nome, tela] of [['Full HD', { width: 1920, height: 1080 }], ['1280x720', { width: 1280, height: 720 }]]) {
    const res = {};
    for (const [rot, busca, liga] of [['original', '?semvitrine&materiaisv4=0&texturav4=original', false], ['materiais', '?semvitrine&texturav4=original', true], ['materiais+textura', '?semvitrine', true]]) {
      console.log(nome + ' · ' + rot);
      const { ctx, page, faltando } = await abrir(browser, { viewport: tela, deviceScaleFactor: 1 }, busca);
      const info = await page.evaluate(() => {
        const v = window.__jogo.vista3d(), r = document.getElementById('board3d').getBoundingClientRect();
        const dentro = ([x, y]) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
        return { mat: v.materiaisV4(), casas: [...Array(40)].map((_, i) => v.casaNaTela(i)).every(dentro), dados: v.dadosNaTela().every(dentro), mod: v.modelosCarregados(), d: v.desempenho(), fundo: v.fundo().arquivo };
      });
      ok(info.mat === liga, nome + ' · ' + rot + ': materiais acetinados ' + (liga ? 'ligados' : 'desligados'));
      ok(info.casas && info.dados, nome + ' · ' + rot + ': 40 casas e dados na tela');
      ok(['terreno', 'casa', 'sobrado', 'edificio', 'complexo'].every(n => info.mod.includes(n)), nome + ' · ' + rot + ': construções carregadas');
      ok(!faltando.length, nome + ' · ' + rot + ': nenhum arquivo faltando' + (faltando.length ? ' ' + faltando : ''));
      if (rot === 'materiais+textura') ok(info.fundo === 'img/cidade-v4-acetinado.webp', nome + ': junto com a textura acetinada');
      res[rot] = info.d;
      console.log('       ' + info.d.chamadas + ' chamadas · ' + info.d.triangulos + ' triângulos');
      await page.screenshot({ path: OUT + nome.replace(/\W+/g, '') + '-' + rot.replace(/\W+/g, '-') + '.png' });
      await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.turn === 0 && s.phase === 'roll' && !document.getElementById('roll').disabled; }, null, { timeout: 60000 });
      await page.evaluate(() => window.__jogo.enviar({ type: 'roll', player: 0, dice: [2, 3] }));
      await page.waitForFunction(() => window.__jogo.estado().phase !== 'roll' && !['movendo', 'rolando'].includes(document.getElementById('destino').dataset.estado), null, { timeout: 30000 });
      await page.waitForTimeout(800);
      const j = await page.evaluate(() => ({ jogo: window.__jogo.estado().players[0].pos, peao: window.__jogo.vista3d().casasDosPeoes()[0], faces: window.__jogo.vista3d().facesParaCima && window.__jogo.vista3d().facesParaCima() }));
      ok(j.jogo === 5 && j.peao === 5, nome + ' · ' + rot + ': jogada normal (peão na casa ' + j.peao + (j.faces ? ', dados ' + j.faces : '') + ')');
      if (rot !== 'original') await page.screenshot({ path: OUT + nome.replace(/\W+/g, '') + '-' + rot.replace(/\W+/g, '-') + '-jogada.png' });
      await ctx.close();
    }
    for (const v of ['materiais', 'materiais+textura']) ok(res[v].chamadas === res.original.chamadas && res[v].triangulos === res.original.triangulos, nome + ' · ' + v + ': mesmas chamadas e triângulos (' + res[v].chamadas + ', ' + res[v].triangulos + ')');
  }
  console.log('Celular');
  {
    const { ctx, page } = await abrir(browser, { ...devices['Pixel 7'] }, '?semvitrine');
    ok(await page.evaluate(() => window.__jogo.vista3d().materiaisV4()) === false, 'celular: materiais de sempre (perfil leve)');
    await ctx.close();
  }
  await browser.close();
  console.log('\nFALHAS: ' + (falhas.length ? falhas.length : 'nenhuma')); console.log('ERROS: ' + (erros.length ? erros.join(' | ') : 'nenhum'));
  console.log('Capturas em ' + OUT + '*.png');
  process.exit(falhas.length || erros.length ? 1 : 0);
})();
