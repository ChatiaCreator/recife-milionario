// Lote 01 (dados 3D e peões). Precisa do Playwright e de um servidor local:
//   python3 -m http.server 8765   e depois   node testes/navegador/lote01-3d.js [url]
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = require('os').tmpdir() + '/l1-';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const falhas = [], erros = [];
const ok = (cond, msg) => { if (!cond) falhas.push(msg); };

async function abrir(browser, opts, n, nome) {
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(() => localStorage.setItem('recife-visao', '3d'));
  const page = await ctx.newPage();
  page.on('pageerror', e => erros.push(nome + ': ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) erros.push(nome + ' console: ' + m.text()); });
  await page.goto(URL);
  await page.fill('#name', 'Ana');
  await page.selectOption('#count', String(n));
  await page.selectOption('#mode', 'resenha'); await page.click('#start');   // Resenha: o padrão agora é o Turbo
  await page.waitForFunction(() => window.__jogo.vista3d(), null, { timeout: 60000 });
  await page.waitForFunction(() => window.__jogo.vista3d().modelosCarregados().includes('foliao'), null, { timeout: 60000 });
  await page.evaluate(() => { document.getElementById('speed').value = 'fast'; });
  return { ctx, page };
}

// Espera a vez do humano (ou o fim) e confere dados e peões contra o estado oficial
async function conferir(page, rotulo) {
  await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.phase === 'over' || [...document.querySelectorAll('#auction button, #offer button')].some(x => x.offsetParent && /Desistir|Recusar/.test(x.textContent)) || (s.turn === 0 && !document.getElementById('roll').disabled) || (s.turn === 0 && !document.getElementById('buy').disabled && document.getElementById('buy').offsetParent) || (s.turn === 0 && !document.getElementById('end').disabled); }, null, { timeout: 90000 });
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => {
    const s = window.__jogo.estado(), v = window.__jogo.vista3d();
    return { dice: s.dice, faces: v.facesParaCima(), pos: s.players.map(p => p.dead ? null : p.pos), casas: v.casasDosPeoes(), over: s.phase === 'over' };
  });
  ok(JSON.stringify(r.dice) === JSON.stringify(r.faces), rotulo + ': dados ' + r.dice + ' mas faces ' + r.faces);
  ok(JSON.stringify(r.pos) === JSON.stringify(r.casas), rotulo + ': peões ' + r.pos + ' mas 3D ' + r.casas);
  return r;
}

async function jogar(page, rodadas, rotulo, antes) {
  let passou = 0, rolagens = 0;
  for (let k = 0; k < rodadas; k++) {
    const r = await conferir(page, rotulo + ' #' + k);
    if (r.over) break;
    const resp = page.locator('#auction button:has-text("Desistir"), #offer button:has-text("Recusar")');
    if (await resp.count() && await resp.first().isVisible()) { await resp.first().click(); await page.waitForTimeout(400); continue; }
    for (const id of ['roll', 'buy', 'end']) {
      const b = page.locator('#' + id);
      if (await b.isVisible() && await b.isEnabled()) {
        if (id === 'roll' && antes) await page.evaluate(antes, rolagens++);
        const n0 = await page.evaluate(() => window.__jogo.estado().n || 0);
        await b.click();
        if (id === 'roll') {
          await page.waitForFunction(n0 => (window.__jogo.estado().n || 0) > n0, n0, { timeout: 20000 });
          const log = await page.evaluate(n0 => { const s = window.__jogo.estado(); return s.log.slice(0, s.n - n0 + 2).filter(t => t.startsWith('Ana')).slice(0, 1).join(' | '); }, n0);
          const vezes = (log.match(/Passou pela Partida/g) || []).length;
          if (vezes) { passou++; if (passou === 1) console.log('   ', log.slice(0, 110)); }
          ok(vezes <= 1, rotulo + ': bônus da Partida repetido: ' + log);
        }
        break;
      }
    }
  }
  return passou;
}

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  // 1) As 36 combinações
  {
    const { ctx, page } = await abrir(browser, { viewport: { width: 1280, height: 900 } }, 2, 'pc');
    const res = await page.evaluate(async () => {
      const v = window.__jogo.vista3d(), r = [];
      for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) { await v.lancar([a, b], 220); r.push([a, b, ...v.facesParaCima()]); }
      return r;
    });
    const erradas = res.filter(([a, b, fa, fb]) => a !== fa || b !== fb);
    ok(res.length === 36 && !erradas.length, '36 combinações: erradas ' + JSON.stringify(erradas));
    console.log('36 combinações:', res.length, 'testadas,', erradas.length, 'erradas');
    // Lançamento completo (1,7 s): foto no meio e no fim
    await page.evaluate(() => { window.__p = window.__jogo.vista3d().lancar([6, 3], 1700); });
    await page.waitForTimeout(500); await page.locator('#board3d').screenshot({ path: OUT + 'dados-meio.png' });
    await page.waitForTimeout(1500); await page.locator('#board3d').screenshot({ path: OUT + 'dados-fim.png' });
    console.log('faces após lançamento 6+3:', await page.evaluate(() => window.__jogo.vista3d().facesParaCima()));
    await ctx.close();
  }
  // 2) Partidas de 2 a 8 jogadores (celular e computador alternados)
  for (let n = 2; n <= 8; n++) {
    const opts = n % 2 ? { viewport: { width: 1366, height: 900 } } : devices['iPhone 13'];
    const { ctx, page } = await abrir(browser, opts, n, n + 'j');
    // força passar pela Partida e pelos cantos de vez em quando
    const passou = await jogar(page, 12, n + ' jogadores', k => {
      const s = window.__jogo.estado();
      if (k === 0) s.players[0].pos = 37;          // passa pela Partida
      if (k === 2) s.players[0].pos = 18;          // passa pelo canto 20
      if (k === 4) s.players[0].pos = 27;          // passa pelo canto 30
    });
    ok(passou >= 1, n + ' jogadores: não passou pela Partida');
    console.log(n, 'jogadores OK; passou pela Partida', passou, 'vez(es)');
    if (n === 8 || n === 4) {
      // todos na mesma casa
      await page.evaluate(() => { const s = window.__jogo.estado(); s.players.forEach(p => p.pos = 15); document.querySelectorAll('.tile')[15].click(); });
      await page.waitForTimeout(900);
      await page.locator('#board3d').screenshot({ path: OUT + 'juntos-' + n + '.png' });
      const c = await page.waitForFunction(() => JSON.stringify(window.__jogo.vista3d().casasDosPeoes()) === JSON.stringify(window.__jogo.estado().players.map(p => p.dead ? null : p.pos)), null, { timeout: 15000 }).then(() => true, () => false);
      ok(c, n + ' juntos: 3D diferente do estado');
    }
    if (n === 8) {
      const perf = await page.evaluate(async () => {
        let q = 0; const t0 = performance.now();
        await new Promise(r => { const f = () => { q++; performance.now() - t0 < 3000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); });
        return { fps: Math.round(q / 3), ...window.__jogo.vista3d().desempenho(), heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null };
      });
      console.log('desempenho (8 jogadores, navegador sem placa de vídeo):', JSON.stringify(perf));
    }
    if (n === 2) await page.locator('#board3d').screenshot({ path: OUT + 'celular.png' });
    await ctx.close();
  }
  console.log('FALHAS:', falhas.length ? falhas : 'nenhuma');
  console.log('ERROS:', erros.length ? erros : 'nenhum');
  await browser.close();
})();
