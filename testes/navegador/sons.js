// Efeitos sonoros (js/sons.js): catálogo, botão do menu inicial e opções do Menu da partida em sintonia,
// preferência guardada ('recife-som'), sons pedidos durante a partida (dados, passos, sua vez, compra, obra,
// cartas, delegacia, vitória) e som desligado = silêncio, sem erro. Não depende de caixa de som:
// confere o histórico de pedidos (Sons.historico) e se o áudio do navegador foi destravado.
// Uso: python3 -m http.server 8765   e depois   node testes/navegador/sons.js [url]
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const falhas = [], erros = [];
const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FALHA ') + msg); if (!c) falhas.push(msg); };

async function pagina(browser, antes) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await ctx.addInitScript(a => { localStorage.setItem('recife-visao', '2d'); if (a) localStorage.setItem('recife-som', a); }, antes || null);
  const page = await ctx.newPage();
  page.on('pageerror', e => erros.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) erros.push(m.text()); });
  return { ctx, page };
}
const hist = page => page.evaluate(() => window.Sons.historico());
const esperarSom = (page, nome, ms = 20000) => page.waitForFunction(n => window.Sons.historico().includes(n), nome, { timeout: ms }).then(() => true, () => false);

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  console.log('1) Menu inicial');
  {
    const { ctx, page } = await pagina(browser);
    await page.goto(URL + '?semvitrine');
    const nomes = await page.evaluate(() => window.Sons && window.Sons.nomes());
    ok(Array.isArray(nomes) && ['dado', 'passo', 'moeda', 'pagar', 'compra', 'obra', 'hipoteca', 'vez', 'carta', 'reves', 'preso', 'vitoria', 'alerta'].every(n => nomes.includes(n)), 'catálogo com 13 sons: ' + nomes);
    const b = await page.evaluate(() => { const e = document.getElementById('somMenu'); return { t: e.textContent, p: e.getAttribute('aria-pressed'), vis: !!e.offsetParent }; });
    ok(b.vis && b.p === 'true' && /ligado/.test(b.t), 'botão de som visível no menu, ligado por padrão: "' + b.t + '"');
    await page.click('#somMenu');
    const d = await page.evaluate(() => ({ t: document.getElementById('somMenu').textContent, p: document.getElementById('somMenu').getAttribute('aria-pressed'), g: JSON.parse(localStorage.getItem('recife-som')), cx: document.getElementById('somLigado').checked, vol: document.getElementById('somVolume').disabled }));
    ok(d.p === 'false' && /desligado/.test(d.t) && d.g.ligado === false, 'clicar desliga e guarda no aparelho');
    ok(!d.cx && !d.vol, 'opções do Menu da partida acompanham (caixa desmarcada; volume segue ativo, o locutor usa)');
    await page.click('#locutorMenu');
    ok(await page.evaluate(() => document.getElementById('somVolume').disabled), 'som e locutor desligados: volume travado');
    await page.click('#locutorMenu');
    await page.reload();
    ok(await page.evaluate(() => !window.Sons.ligado() && document.getElementById('somMenu').getAttribute('aria-pressed') === 'false'), 'continua desligado depois de recarregar');
    await page.evaluate(() => window.Sons.limparHistorico());
    const tocou = await page.evaluate(() => window.Sons.tocar('dado'));
    ok(tocou === false, 'desligado: tocar() não faz barulho');
    await page.click('#somMenu');
    ok(await page.evaluate(() => window.Sons.ligado()), 'clicar de novo liga');
    ok(['running', 'suspended'].includes(await page.evaluate(() => window.Sons.estado())), 'áudio do navegador criado depois do clique: ' + await page.evaluate(() => window.Sons.estado()));
    await ctx.close();
  }
  console.log('2) Partida contra os bots (Turbo, 2 jogadores)');
  {
    const { ctx, page } = await pagina(browser, JSON.stringify({ ligado: true, volume: 0.4 }));
    await page.goto(URL + '?semvitrine');
    await page.fill('#name', 'Ana'); await page.selectOption('#count', '2'); await page.click('#start');
    await page.waitForFunction(() => window.__jogo && window.__jogo.estado(), null, { timeout: 30000 });
    // Volume no Menu da partida
    await page.click('[data-gaveta="gavetaMenu"]');
    const v = await page.evaluate(() => ({ c: document.getElementById('somLigado').checked, v: +document.getElementById('somVolume').value }));
    ok(v.c && v.v === 40, 'Menu da partida mostra som ligado e volume 40: ' + JSON.stringify(v));
    await page.$eval('#somVolume', e => { e.value = 75; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
    ok(await page.evaluate(() => window.Sons.volume() === 0.75 && JSON.parse(localStorage.getItem('recife-som')).volume === 0.75), 'mudar o volume guarda 75%');
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.Sons.limparHistorico());
    // Primeira jogada: dados e passos
    await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.turn === window.__jogo.eu() && s.phase === 'roll'; }, null, { timeout: 30000 });
    await page.evaluate(() => window.__jogo.enviar({ type: 'roll', player: window.__jogo.eu(), dice: [1, 2] }));
    ok(await esperarSom(page, 'dado'), 'jogar os dados toca o som dos dados');
    ok(await esperarSom(page, 'passo'), 'cada casa andada toca um passo');
    await page.waitForFunction(() => window.__jogo.estado().phase !== 'roll' || window.__jogo.estado().turn !== window.__jogo.eu(), null, { timeout: 20000 });
    const passos = (await hist(page)).filter(n => n === 'passo').length;
    ok(passos >= 2 && passos <= 3, 'passos para 3 casas: ' + passos);
    // Compra (se caiu num imóvel livre)
    const s1 = await page.evaluate(() => window.__jogo.estado().phase);
    if (s1 === 'buy') {
      await page.evaluate(() => window.__jogo.enviar({ type: 'buy', player: window.__jogo.eu() }));
      ok(await esperarSom(page, 'compra', 5000), 'comprar toca o som de compra');
      // Turbo: pode construir na hora; depois vender e hipotecar
      const casa = await page.evaluate(() => window.__jogo.estado().players[window.__jogo.eu()].pos);
      for (const [tipo, nome] of [['build', 'obra'], ['sell', null], ['mortgage', 'hipoteca']]) {
        await page.waitForTimeout(150);
        const r = await page.evaluate(([t, c]) => window.__jogo.enviar({ type: t, player: window.__jogo.eu(), tile: c }), [tipo, casa]);
        if (nome) ok(r && await esperarSom(page, nome, 5000), (tipo === 'build' ? 'construir toca a obra' : 'hipotecar toca o som da hipoteca'));
      }
    } else console.log('  (casa sem compra: ' + s1 + ')');
    // Passa a vez; quando volta para Ana, toca "sua vez"
    await page.evaluate(() => window.Sons.limparHistorico());
    await page.waitForFunction(() => {
      const s = window.__jogo.estado(), eu = window.__jogo.eu();
      if (s.turn === eu && (s.phase === 'end' || s.phase === 'buy') && !s.divida && !s.auction && !s.offer) window.__jogo.enviar(s.phase === 'buy' ? { type: 'auction', player: eu } : { type: 'endTurn', player: eu });
      return s.turn !== eu;
    }, null, { timeout: 30000, polling: 300 });
    ok(await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.turn === window.__jogo.eu() && s.phase === 'roll'; }, null, { timeout: 60000 }).then(() => true, () => false), 'a vez volta para Ana');
    ok(await esperarSom(page, 'vez', 3000), 'começo da sua vez toca o aviso');
    const h = await hist(page);
    ok(h.includes('dado'), 'jogada do bot também toca os dados: ' + [...new Set(h)].join(', '));
    await ctx.close();
  }
  console.log('3) Delegacia e vitória (Clássico)');
  {
    const { ctx, page } = await pagina(browser);
    await page.goto(URL + '?semvitrine');
    await page.fill('#name', 'Ana'); await page.selectOption('#count', '2'); await page.selectOption('#mode', 'classic'); await page.click('#start');
    await page.waitForFunction(() => window.__jogo && window.__jogo.estado(), null, { timeout: 30000 });
    await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.turn === window.__jogo.eu() && s.phase === 'roll'; }, null, { timeout: 30000 });
    // Três duplas seguidas = delegacia (regra de sempre)
    await page.evaluate(() => window.Sons.limparHistorico());
    let preso = false;
    for (let k = 0; k < 3 && !preso; k++) {
      await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.turn === window.__jogo.eu() && s.phase === 'roll'; }, null, { timeout: 20000 }).catch(() => {});
      await page.evaluate(() => window.__jogo.enviar({ type: 'roll', player: window.__jogo.eu(), dice: [1, 1] }));
      await page.waitForTimeout(200);
      preso = await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.players[window.__jogo.eu()].preso || s.phase !== 'roll'; }, null, { timeout: 20000 }).then(() => page.evaluate(() => window.__jogo.estado().players[window.__jogo.eu()].preso));
      const s = await page.evaluate(() => window.__jogo.estado().phase);
      if (!preso && s === 'buy') await page.evaluate(() => window.__jogo.enviar({ type: 'auction', player: window.__jogo.eu() }));
      if (!preso) await page.waitForFunction(() => { const s = window.__jogo.estado(), eu = window.__jogo.eu();
        if (s.phase === 'end' && !s.auction && !s.offer && !s.divida) window.__jogo.enviar({ type: 'endTurn', player: eu });   // dupla: joga de novo
        return s.phase === 'roll' && s.turn === eu; }, null, { timeout: 30000, polling: 250 }).catch(() => {});
    }
    ok(preso, 'três duplas mandam Ana para a delegacia');
    ok(preso && await esperarSom(page, 'preso', 5000), 'ir para a delegacia toca a sirene');
    // Vitória: a tela de fim é aberta pela interface quando o estado chega em 'over' (aqui marcado à mão; o motor não muda)
    await page.evaluate(() => { const S = window.__jogo.estado(); S.phase = 'over'; S.winner = window.__jogo.eu(); window.Sons.limparHistorico(); window.__jogo.redesenhar(); });
    ok(await esperarSom(page, 'vitoria', 3000), 'tela de vitória de Ana toca a fanfarra');
    await ctx.close();
  }
  console.log('4) Sons sintetizados direto (sem erro com o áudio destravado)');
  {
    const { ctx, page } = await pagina(browser);
    await page.goto(URL + '?semvitrine');
    await page.click('#name');
    const res = await page.evaluate(async () => {
      await new Promise(r => setTimeout(r, 200));
      const out = {};
      for (const n of window.Sons.nomes()) { out[n] = window.Sons.tocar(n); await new Promise(r => setTimeout(r, 70)); }
      return { estado: window.Sons.estado(), out };
    });
    ok(Object.values(res.out).every(x => x === true) || res.estado !== 'running', 'os 13 sons tocam sem erro (áudio: ' + res.estado + '): ' + JSON.stringify(res.out));
    const rep = await page.evaluate(() => { window.Sons.limparHistorico(); return [window.Sons.tocar('passo'), window.Sons.tocar('passo')]; });
    ok(rep[1] === false, 'o mesmo som não se amontoa em menos de 40 ms');
    ok(await page.evaluate(() => { window.Sons.definirVolume(7); const a = window.Sons.volume(); window.Sons.definirVolume(-1); return a === 1 && window.Sons.volume() === 0; }), 'volume fica entre 0 e 100%');
    await ctx.close();
  }
  ok(erros.length === 0, 'nenhum erro na página' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
  await browser.close();
  console.log(falhas.length ? '\n' + falhas.length + ' falha(s)' : '\nTudo certo');
  process.exit(falhas.length ? 1 : 0);
})();
