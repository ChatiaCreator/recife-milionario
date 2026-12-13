// Catálogo V4 (GPT): as 22 casas de imóvel com ilustração no 2D e no 3D, sem emoji.
// Confere: todas as imagens carregam (512×512 as novas), nenhuma casa sem arte, ficha mostra a imagem,
// arquivo faltando volta ao emoji (2D e 3D sem erro), jogada normal. Capturas em /tmp/ilustracoes-*.png.
// Uso: python3 -m http.server 8765   e depois   node testes/navegador/ilustracoes-casas.js [url]
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = '/tmp/ilustracoes-';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const NOVAS = { 13: 'encruzilhada', 14: 'casa-amarela', 16: 'varzea', 18: 'torre', 19: 'madalena', 21: 'carmo', 23: 'alto-da-se', 24: 'olinda',
  26: 'aflitos', 27: 'gracas', 29: 'jaqueira', 31: 'recife-antigo', 32: 'porto-digital', 34: 'marco-zero', 37: 'pina', 39: 'boa-viagem' };
const falhas = [], erros = [];
const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FALHA ') + msg); if (!c) falhas.push(msg); };

async function abrir(browser, visao, bloquear) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(v => { localStorage.setItem('recife-visao', v); }, visao);
  if (bloquear) await ctx.route('**/img/' + bloquear + '.webp*', r => r.abort());
  const page = await ctx.newPage(), carregadas = new Set();
  page.on('pageerror', e => erros.push(visao + ': ' + e.message));
  page.on('response', r => { const m = r.url().match(/img\/([a-z-]+)\.webp/); if (m && r.status() < 400) carregadas.add(m[1]); });
  await page.goto(URL + '?semvitrine'); await page.fill('#name', 'Ana'); await page.selectOption('#count', '4'); await page.selectOption('#mode', 'resenha'); await page.click('#start');
  await page.waitForFunction(() => window.__jogo && window.__jogo.estado(), null, { timeout: 30000 });
  return { ctx, page, carregadas };
}

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  console.log('2D');
  {
    const { ctx, page } = await abrir(browser, '2d');
    await page.evaluate(() => document.querySelectorAll('#board .tile-art').forEach(i => { i.loading = 'eager'; }));
    await page.waitForFunction(() => [...document.querySelectorAll('#board .tile-art')].every(i => i.complete), null, { timeout: 30000 });
    const r = await page.evaluate(() => ({ artes: [...document.querySelectorAll('#board .tile-art')].map(i => ({ src: i.getAttribute('src'), w: i.naturalWidth, h: i.naturalHeight })),
      semArte: document.querySelectorAll('#board .tile.sem-arte').length, emojis: document.querySelectorAll('#board .tile .emoji').length }));
    ok(r.artes.length === 22 && r.artes.every(a => a.w > 0), '22 casas com ilustração carregada');
    ok(Object.values(NOVAS).every(n => r.artes.some(a => a.src === 'img/' + n + '.webp' && a.w === 512 && a.h === 512)), 'as 16 novas em 512×512 na casa certa');
    ok(r.semArte === 0 && r.emojis === 0, 'nenhuma casa com emoji');
    await page.screenshot({ path: OUT + '2D.png' });
    await page.evaluate(() => document.querySelectorAll('#board .tile')[39].click()); await page.waitForTimeout(500);
    const ficha = await page.evaluate(() => [...document.querySelectorAll('#fichaCasa img, #detail img')].map(i => i.getAttribute('src')));
    ok(ficha.includes('img/boa-viagem.webp'), 'ficha de Boa Viagem mostra a ilustração');
    await page.screenshot({ path: OUT + '2D-ficha.png' });
    await ctx.close();
  }
  console.log('2D com arquivo faltando');
  {
    const { ctx, page } = await abrir(browser, '2d', 'pina');
    await page.evaluate(() => document.querySelectorAll('#board .tile-art').forEach(i => { i.loading = 'eager'; }));
    await page.waitForFunction(() => document.querySelectorAll('#board .tile')[37].classList.contains('sem-arte'), null, { timeout: 15000 }).catch(() => {});
    const t = await page.evaluate(() => { const t = document.querySelectorAll('#board .tile')[37]; return { sem: t.classList.contains('sem-arte'), emoji: t.querySelector('.emoji') && t.querySelector('.emoji').textContent, img: !!t.querySelector('.tile-art') }; });
    ok(t.sem && t.emoji === '🦀' && !t.img, 'Pina sem arquivo: volta o emoji 🦀');
    await ctx.close();
  }
  console.log('3D');
  for (const bloquear of [null, 'marco-zero']) {
    const { ctx, page, carregadas } = await abrir(browser, '3d', bloquear);
    await page.waitForFunction(() => { const v = window.__jogo.vista3d(); return v && v.fundo().largura && v.modelosCarregados().includes('foliao'); }, null, { timeout: 120000 });
    await page.waitForTimeout(2500);
    if (!bloquear) {
      ok(Object.values(NOVAS).every(n => carregadas.has(n)), '3D baixou as 16 ilustrações novas');
      await page.screenshot({ path: OUT + '3D.png' });
      await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.turn === 0 && s.phase === 'roll' && !document.getElementById('roll').disabled; }, null, { timeout: 60000 });
      await page.evaluate(() => window.__jogo.enviar({ type: 'roll', player: 0, dice: [2, 3] }));
      await page.waitForFunction(() => window.__jogo.estado().phase !== 'roll' && !['movendo', 'rolando'].includes(document.getElementById('destino').dataset.estado), null, { timeout: 30000 });
      ok(await page.evaluate(() => window.__jogo.vista3d().casasDosPeoes()[0]) === 5, '3D: jogada normal');
    } else ok(!carregadas.has('marco-zero'), '3D com Marco Zero faltando abre sem erro (emoji no lugar)');
    await ctx.close();
  }
  await browser.close();
  console.log('\nFALHAS: ' + (falhas.length ? falhas.length : 'nenhuma')); console.log('ERROS: ' + (erros.length ? erros.join(' | ') : 'nenhum'));
  process.exit(falhas.length || erros.length ? 1 : 0);
})();
