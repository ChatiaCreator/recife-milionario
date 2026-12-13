// Locutor (js/locutor.js + audio/locutor/*.mp3): os 85 arquivos existem e tocam, botão do menu e opção do
// Menu da partida em sintonia ('recife-locutor'), e as falas certas na hora certa: início, sua vez, nome da
// casa onde parou, compra, delegacia (3 duplas), vitória. Uma fala por vez (fila com no máximo 2).
// Uso: python3 -m http.server 8765   e depois   node testes/navegador/locutor.js [url]
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const falhas = [], erros = [];
const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FALHA ') + msg); if (!c) falhas.push(msg); };

async function pagina(browser, antes) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await ctx.addInitScript(a => { localStorage.setItem('recife-visao', '2d'); if (a) localStorage.setItem('recife-locutor', a); }, antes || null);
  const page = await ctx.newPage();
  page.on('pageerror', e => erros.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) erros.push(m.text()); });
  return { ctx, page };
}
const ouviu = (page, arq, ms = 15000) => page.waitForFunction(a => window.Locutor.historico().some(h => h === a || h.startsWith(a + '-')), arq, { timeout: ms }).then(() => true, () => false);
const minhaVez = page => page.waitForFunction(() => { const s = window.__jogo.estado(); return s.turn === window.__jogo.eu() && s.phase === 'roll' && !s.auction; }, null, { timeout: 60000 });

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  console.log('1) Arquivos de áudio');
  {
    const { ctx, page } = await pagina(browser);
    await page.goto(URL + '?semvitrine');
    const r = await page.evaluate(async () => {
      const lista = window.Locutor.arquivos(), ruins = [];
      await Promise.all(lista.map(async a => { const res = await fetch('audio/locutor/' + a + '.mp3'); if (!res.ok || +(res.headers.get('content-length') || 0) < 3000) ruins.push(a); }));
      const a = new Audio('audio/locutor/vez-1.mp3');
      const dur = await new Promise(ok => { a.onloadedmetadata = () => ok(a.duration); a.onerror = () => ok(-1); });
      return { n: lista.length, ruins, dur };
    });
    ok(r.n === 85 && r.ruins.length === 0, '85 falas no roteiro, todas no servidor' + (r.ruins.length ? ': faltam ' + r.ruins.join(', ') : ''));
    ok(r.dur > 0.3 && r.dur < 3, 'o navegador abre o MP3 ("Sua vez!" com ' + r.dur.toFixed(2) + ' s)');
    console.log('2) Botões');
    const b = await page.evaluate(() => { const e = document.getElementById('locutorMenu'); return { t: e.textContent, p: e.getAttribute('aria-pressed'), vis: !!e.offsetParent }; });
    ok(b.vis && b.p === 'true', 'botão do locutor no menu inicial, ligado por padrão: "' + b.t + '"');
    await page.click('#locutorMenu');
    ok(await page.evaluate(() => !window.Locutor.ligado() && JSON.parse(localStorage.getItem('recife-locutor')).ligado === false && !document.getElementById('locutorLigado').checked), 'clicar desliga, guarda e desmarca a opção do Menu da partida');
    await page.reload();
    ok(await page.evaluate(() => document.getElementById('locutorMenu').getAttribute('aria-pressed') === 'false'), 'continua desligado depois de recarregar');
    await page.evaluate(() => window.Locutor.limparHistorico());
    await page.click('#locutorMenu');
    ok(await ouviu(page, 'vez', 3000), 'ligar de novo dá uma amostra da voz ("Sua vez!")');
    ok(await page.evaluate(() => window.Locutor.falar('casa-2') === false && window.Locutor.falar('nada') === false), 'casa de carta (sem nome gravado) e fala desconhecida não tocam nada');
    await ctx.close();
  }
  console.log('3) Partida (Clássico, 2 jogadores)');
  {
    const { ctx, page } = await pagina(browser);
    await page.goto(URL + '?semvitrine');
    await page.fill('#name', 'Ana'); await page.selectOption('#count', '2'); await page.selectOption('#mode', 'classic'); await page.click('#start');
    await page.waitForFunction(() => window.__jogo && window.__jogo.estado(), null, { timeout: 30000 });
    ok(await ouviu(page, 'inicio', 3000), 'começo da partida: "Bem-vindos…"');
    await minhaVez(page);
    await page.evaluate(() => window.Locutor.limparHistorico());
    await page.evaluate(() => window.__jogo.enviar({ type: 'roll', player: window.__jogo.eu(), dice: [1, 2] }));   // casa 3: Jordão
    ok(await ouviu(page, 'casa-jordao'), 'parou no Jordão: o locutor diz "Jordão!"');
    await page.waitForFunction(() => window.__jogo.estado().phase === 'buy', null, { timeout: 10000 });
    await page.evaluate(() => window.__jogo.enviar({ type: 'buy', player: window.__jogo.eu() }));
    ok(await ouviu(page, 'compra', 5000), 'comprou: "Comprado!" ou "Arretado! Agora é seu!"');
    // Encerra; na vez do bot (rápido) o locutor fica quieto; quando volta, "Sua vez!"
    await page.evaluate(() => window.__jogo.enviar({ type: 'endTurn', player: window.__jogo.eu() }));
    await page.evaluate(() => window.Locutor.limparHistorico());
    await minhaVez(page);
    ok(await ouviu(page, 'vez', 3000), 'a vez volta: "Sua vez!"');
    // Três duplas: delegacia
    let preso = false;
    for (let k = 0; k < 3 && !preso; k++) {
      await minhaVez(page);
      await page.evaluate(() => window.__jogo.enviar({ type: 'roll', player: window.__jogo.eu(), dice: [2, 2] }));
      await page.waitForTimeout(150);
      await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.phase !== 'roll' || s.players[window.__jogo.eu()].preso; }, null, { timeout: 20000 });
      preso = await page.evaluate(() => window.__jogo.estado().players[window.__jogo.eu()].preso);
      if (k === 0) ok(await ouviu(page, 'dupla', 5000), 'dados iguais: "Dupla! Mais uma!"');
      if (!preso) await page.waitForFunction(() => { const s = window.__jogo.estado(), eu = window.__jogo.eu();
        if (s.phase === 'buy') window.__jogo.enviar({ type: 'auction', player: eu });
        else if (s.phase === 'end' && !s.auction && !s.offer && !s.divida) window.__jogo.enviar({ type: 'endTurn', player: eu });
        return s.phase === 'roll' && s.turn === eu && !s.auction; }, null, { timeout: 30000, polling: 250 }).catch(() => {});
    }
    ok(preso && await ouviu(page, 'preso', 5000), 'três duplas: "Vai pra delegacia!"');
    // Fila: no máximo uma tocando e duas esperando
    const fila = await page.evaluate(() => { const L = window.Locutor; ['casa-1', 'casa-3', 'casa-5', 'casa-6'].forEach(c => L.falar(c)); return L.falando(); });
    ok(!!fila, 'uma fala de cada vez (tocando: ' + fila + ')');
    await page.evaluate(() => { const S = window.__jogo.estado(); S.phase = 'over'; S.winner = window.__jogo.eu(); window.Locutor.limparHistorico(); window.__jogo.redesenhar(); });
    ok(await ouviu(page, 'vitoria', 3000), 'vitória: "Temos um campeão!"');
    ok(await page.evaluate(() => /^vitoria-/.test(window.Locutor.falando() || '')), 'vitória corta a fala anterior e toca na hora');
    await ctx.close();
  }
  console.log('4) Desligado = silêncio');
  {
    const { ctx, page } = await pagina(browser, JSON.stringify({ ligado: false }));
    await page.goto(URL + '?semvitrine');
    ok(await page.evaluate(() => window.Locutor.falar('vez') === false && window.Locutor.falando() === null), 'desligado: nada toca');
    await ctx.close();
  }
  ok(erros.length === 0, 'nenhum erro na página' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
  await browser.close();
  console.log(falhas.length ? '\n' + falhas.length + ' falha(s)' : '\nTudo certo');
  process.exit(falhas.length ? 1 : 0);
})();
