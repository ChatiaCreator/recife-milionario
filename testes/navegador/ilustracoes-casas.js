// Catálogo V4 (GPT): as 22 casas de imóvel com ilustração e as 18 casas especiais com ícone SVG (v0.9.23), no 2D e no 3D, sem emoji.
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
  const page = await ctx.newPage(), carregadas = new Set(), carregadasSvg = new Set();
  page.on('pageerror', e => erros.push(visao + ': ' + e.message));
  page.on('response', r => { const m = r.url().match(/img\/([a-z-]+)\.webp/); if (m && r.status() < 400) carregadas.add(m[1]); const v = r.url().match(/especiais-v4\/([a-z-]+)\.svg/); if (v && r.status() < 400) carregadasSvg.add(v[1]); });
  await page.goto(URL + '?semvitrine'); await page.fill('#name', 'Ana'); await page.selectOption('#count', '4'); await page.selectOption('#mode', 'resenha'); await page.click('#start');
  await page.waitForFunction(() => window.__jogo && window.__jogo.estado(), null, { timeout: 30000 });
  return { ctx, page, carregadas, carregadasSvg };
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
    await page.waitForFunction(() => [...document.querySelectorAll('#board .tile .symbol img')].every(i => i.complete), null, { timeout: 15000 });
    const esp = await page.evaluate(() => { const ts = document.querySelectorAll('#board .tile'); return [...ts].map((t, i) => [i, t.querySelector('.symbol img'), t.querySelector('.symbol')])
      .filter(([, , sim]) => sim).map(([i, im, sim]) => ({ i, src: im && im.getAttribute('src'), w: im ? im.naturalWidth : 0, texto: sim.textContent.trim(), larg: im ? im.getBoundingClientRect().width : 0 })); });
    ok(esp.length === 18 && esp.every(e => e.src && e.src.startsWith('img/especiais-v4/') && e.w > 0 && !e.texto), '18 casas especiais com ícone SVG carregado (sem emoji)');
    ok(esp.every(e => e.larg >= 12), 'ícones à vista no tabuleiro (menor: ' + Math.min(...esp.map(e => e.larg)).toFixed(0) + ' px)');
    ok(['0:partida', '10:delegacia', '30:va-preso', '17:deu-bom', '36:deu-aperreio', '38:taxa-luxo'].every(k => { const [i, n] = k.split(':'); const e = esp.find(x => x.i === +i); return e && e.src === 'img/especiais-v4/' + n + '.svg'; }), 'ícones nas casas certas (Partida, Delegacia, Vá preso, Deu Bom, Deu Aperreio, Taxa de luxo)');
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
  {
    const { ctx, page } = await abrir(browser, '2d', 'x');
    await ctx.route('**/img/especiais-v4/partida.svg*', r => r.abort());
    await page.evaluate(() => { const im = document.querySelectorAll('#board .tile')[0].querySelector('.symbol img'); if (im) im.src = im.src.split('?')[0] + '?falha'; });
    await page.waitForTimeout(800);
    const t = await page.evaluate(() => document.querySelectorAll('#board .tile')[0].querySelector('.symbol').textContent.trim());
    ok(t === '🏁', 'Partida sem o ícone: volta o emoji 🏁');
    await ctx.close();
  }
  console.log('3D');
  for (const bloquear of [null, 'marco-zero']) {
    const { ctx, page, carregadas, carregadasSvg } = await abrir(browser, '3d', bloquear);
    await page.waitForFunction(() => { const v = window.__jogo.vista3d(); return v && v.fundo().largura && v.modelosCarregados().includes('foliao'); }, null, { timeout: 120000 });
    await page.waitForTimeout(2500);
    if (!bloquear) {
      ok(Object.values(NOVAS).every(n => carregadas.has(n)), '3D baixou as 16 ilustrações novas');
      ok(['partida', 'deu-bom', 'deu-aperreio', 'va-preso', 'taxa-luxo'].every(n => carregadasSvg.has(n)), '3D baixou os ícones das casas especiais');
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
