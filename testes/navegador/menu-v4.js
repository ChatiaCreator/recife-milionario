// Menu V4 (GPT, experimental, ?menuv4): o menu inicial vira telas (Jogar online, Jogar contra bots, Meu personagem,
// Som e locutor, Como jogar) com os mesmos controles de sempre. Sem o parâmetro, nada muda.
// Confere cada tela, Voltar, foco do teclado, partida contra bots, volta ao menu, convite (?sala=) e celular.
// Uso: python3 -m http.server 8765   e depois   node testes/navegador/menu-v4.js [url]
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = '/tmp/menu-v4-';
const falhas = [], erros = [];
const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FALHA ') + msg); if (!c) falhas.push(msg); };
const visiveis = (page, ids) => page.evaluate(ids => Object.fromEntries(ids.map(id => { const e = document.getElementById(id); return [id, !!e && !!e.offsetParent]; })), ids);
const TODOS = ['criarSala', 'codigoSala', 'entrarSala', 'count', 'mode', 'start', 'escolhaPersonagem', 'somMenu', 'locutorMenu', 'name'];

async function nova(browser, opcoes, busca) {
  const ctx = await browser.newContext(opcoes);
  await ctx.addInitScript(() => { localStorage.setItem('recife-visao', '2d'); });
  const page = await ctx.newPage();
  page.on('pageerror', e => erros.push(busca + ': ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/peerjs|PeerJS|0\.peerjs/.test(m.text())) erros.push(busca + ': ' + m.text()); });
  await page.goto(URL + busca); await page.waitForTimeout(500);
  return { ctx, page };
}
const botao = (page, texto) => page.locator('#menu .v4-nav button', { hasText: texto });

(async () => {
  const browser = await chromium.launch();
  console.log('Sem o parâmetro');
  {
    const { ctx, page } = await nova(browser, { viewport: { width: 1920, height: 1080 } }, '?semvitrine');
    ok(await page.evaluate(() => !document.querySelector('.v4-nav') && !document.documentElement.dataset.v4Menu), 'menu de sempre, sem telas');
    const v = await visiveis(page, TODOS);
    ok(TODOS.every(id => v[id]), 'todos os controles à vista como antes');
    await ctx.close();
  }
  console.log('Com ?menuv4 (computador)');
  {
    const { ctx, page } = await nova(browser, { viewport: { width: 1920, height: 1080 } }, '?semvitrine&menuv4');
    ok(await page.evaluate(() => document.documentElement.dataset.v4Menu) === 'ready', 'menu V4 ligado');
    const nav = await page.$$eval('#menu .v4-nav button', bs => bs.map(b => b.textContent));
    ok(nav.join('|') === 'Jogar online|Jogar contra bots|Meu personagem|Som e locutor|Como jogar', 'tela inicial com 5 opções: ' + nav.join(', '));
    let v = await visiveis(page, TODOS);
    ok(v.name && ['criarSala', 'start', 'count', 'escolhaPersonagem', 'somMenu'].every(id => !v[id]), 'tela inicial: só o nome e as opções');
    await page.screenshot({ path: OUT + 'pc-inicio.png' });
    const telas = [['Jogar online', ['criarSala', 'codigoSala', 'entrarSala'], 'online'], ['Jogar contra bots', ['count', 'mode', 'start'], 'bots'],
      ['Meu personagem', ['escolhaPersonagem'], 'personagem'], ['Som e locutor', ['somMenu', 'locutorMenu'], 'som']];
    for (const [nome, ids, arq] of telas) {
      await botao(page, nome).click(); await page.waitForTimeout(150);
      v = await visiveis(page, TODOS);
      const outros = TODOS.filter(id => !ids.includes(id) && id !== 'name');
      ok(ids.every(id => v[id]) && outros.every(id => !v[id]), nome + ': mostra ' + ids.join(', ') + ' e esconde o resto');
      ok(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('v4-back') && !!document.querySelector('.v4-back').offsetParent), nome + ': foco no Voltar');
      ok(await page.evaluate(() => document.querySelector('.v4-screen-title').textContent) === nome, nome + ': título da tela');
      if (arq === 'personagem') {
        await page.click('.personagem-opcao[data-personagem="gamer"]');
        ok(await page.getAttribute('.personagem-opcao[data-personagem="gamer"]', 'aria-checked') === 'true', 'Meu personagem: escolher Gamer funciona');
      }
      if (arq === 'som') {
        const antes = await page.getAttribute('#somMenu', 'aria-pressed'); await page.click('#somMenu');
        ok(await page.getAttribute('#somMenu', 'aria-pressed') !== antes, 'Som e locutor: botão do som liga/desliga'); await page.click('#somMenu');
      }
      await page.screenshot({ path: OUT + 'pc-' + arq + '.png' });
      await page.focus('.v4-back'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);   // Voltar pelo teclado
      ok(await page.evaluate(() => !!document.querySelector('.v4-nav').offsetParent), nome + ': Voltar (Enter) volta à tela inicial');
    }
    await botao(page, 'Como jogar').click();
    ok(await page.evaluate(() => !!document.querySelector('.v4-help').offsetParent), 'Como jogar: texto de ajuda');
    await page.click('.v4-back');
    console.log('Partida contra bots pelo menu V4');
    await page.fill('#name', 'Ana');
    await botao(page, 'Jogar contra bots').click(); await page.selectOption('#count', '3'); await page.click('#start');
    await page.waitForFunction(() => window.__jogo && window.__jogo.estado(), null, { timeout: 30000 });
    const s = await page.evaluate(() => ({ n: window.__jogo.estado().players.length, p: window.__jogo.estado().players[0].personagem, menu: document.getElementById('menu').classList.contains('hidden') }));
    ok(s.n === 3 && s.menu, 'partida começou com 3 jogadores');
    ok(s.p === 'gamer', 'personagem escolhido na tela "Meu personagem" foi para a partida');
    await page.click('#abrirMenu'); await page.waitForTimeout(300); await page.click('#toMenu');
    await page.waitForFunction(() => !document.getElementById('menu').classList.contains('hidden'), null, { timeout: 10000 });
    await page.waitForTimeout(300);
    v = await visiveis(page, ['resume', 'start']);
    ok(await page.evaluate(() => !!document.querySelector('.v4-nav').offsetParent) && !v.start, 'saiu da partida: volta à tela inicial do menu');
    ok(v.resume, '"Continuar partida salva" à vista na tela inicial');
    await page.screenshot({ path: OUT + 'pc-volta.png' });
    await ctx.close();
  }
  console.log('Convite');
  {
    const { ctx, page } = await nova(browser, { viewport: { width: 1920, height: 1080 } }, '?semvitrine&menuv4&sala=ABCDE');
    const v = await visiveis(page, ['convite', 'codigoSala', 'entrarSala', 'start']);
    ok(v.convite && v.codigoSala && v.entrarSala && !v.start, 'convite abre direto em "Jogar online" com o Entrar à vista');
    ok(await page.inputValue('#codigoSala') === 'ABCDE', 'código da sala preenchido');
    await page.screenshot({ path: OUT + 'pc-convite.png' });
    await ctx.close();
  }
  console.log('Celular');
  {
    const { ctx, page } = await nova(browser, { ...devices['iPhone 13'] }, '?menuv4');
    ok(await page.evaluate(() => document.documentElement.dataset.v4Menu) === 'ready', 'celular: menu V4 ligado');
    const caixa = await page.evaluate(() => [...document.querySelectorAll('#menu .v4-nav button')].every(b => { const r = b.getBoundingClientRect(); return r.height >= 44 && r.right <= innerWidth + 1; }));
    ok(caixa, 'celular: botões com 44 px ou mais, dentro da tela');
    await page.screenshot({ path: OUT + 'cel-inicio.png' });
    await botao(page, 'Jogar contra bots').click(); await page.screenshot({ path: OUT + 'cel-bots.png' });
    await ctx.close();
  }
  await browser.close();
  console.log('\nFALHAS: ' + (falhas.length ? falhas.length : 'nenhuma')); console.log('ERROS: ' + (erros.length ? erros.join(' | ') : 'nenhum'));
  console.log('Capturas em ' + OUT + '*.png');
  process.exit(falhas.length || erros.length ? 1 : 0);
})();
