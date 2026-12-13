// Escolha de personagem no menu (#escolhaPersonagem): 8 cartões com o retrato, guardada no aparelho
// ('recife-personagem'), teclado (setas), retrato do cartão do jogador e peão 3D seguindo a escolha, bots com
// os que sobram, e na sala: anfitrião e convidado escolhem o mesmo -> quem chegou depois fica com o primeiro livre.
// Uso: python3 -m http.server 8765   e depois   node testes/navegador/escolha-personagem.js [url]
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const falhas = [], erros = [];
const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FALHA ') + msg); if (!c) falhas.push(msg); };

async function pagina(browser, visao = '2d') {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await ctx.addInitScript(v => localStorage.setItem('recife-visao', v), visao);
  const page = await ctx.newPage();
  page.on('pageerror', e => erros.push(e.message));
  return { ctx, page };
}
const escolhido = page => page.evaluate(() => (document.querySelector('#escolhaPersonagem [aria-checked="true"]') || {}).dataset?.personagem);

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  console.log('1) Menu e partida contra os bots (3D)');
  {
    const { ctx, page } = await pagina(browser, '3d');
    await page.goto(URL + '?semvitrine');
    const n = await page.evaluate(() => [...document.querySelectorAll('#escolhaPersonagem .personagem-opcao')].map(b => b.dataset.personagem + ':' + b.querySelector('img').complete));
    ok(n.length === 8, '8 personagens para escolher: ' + n.map(x => x.split(':')[0]).join(', '));
    ok(await escolhido(page) === 'foliao', 'sem escolha guardada, vem o folião marcado');
    await page.click('.personagem-opcao[data-personagem="cozinheira"]');
    ok(await escolhido(page) === 'cozinheira' && await page.evaluate(() => localStorage.getItem('recife-personagem')) === 'cozinheira', 'clicar escolhe e guarda no aparelho');
    await page.keyboard.press('ArrowRight');
    ok(await escolhido(page) === 'executivo', 'seta para a direita passa para o próximo');
    await page.keyboard.press('ArrowLeft');
    ok(await escolhido(page) === 'cozinheira', 'seta para a esquerda volta');
    await page.reload();
    ok(await escolhido(page) === 'cozinheira', 'a escolha continua depois de recarregar a página');
    await page.fill('#name', 'Ana'); await page.selectOption('#count', '4'); await page.click('#start');
    await page.waitForFunction(() => window.__jogo && window.__jogo.estado(), null, { timeout: 30000 });
    const pers = await page.evaluate(() => window.__jogo.estado().players.map(p => p.personagem));
    ok(JSON.stringify(pers) === JSON.stringify(['cozinheira', 'foliao', 'folia', 'empresario']), 'Ana com a cozinheira, bots com os primeiros livres: ' + pers);
    const cartao = await page.evaluate(() => { const e = document.querySelector('#players .player[data-jogador="0"]'); return { p: e.dataset.personagem, img: getComputedStyle(e.querySelector('.avatar')).backgroundImage }; });
    ok(cartao.p === 'cozinheira' && /05-cozinheira/.test(cartao.img), 'retrato do cartão da Ana é o da cozinheira');
    const bot = await page.evaluate(() => getComputedStyle(document.querySelector('#players .player[data-jogador="3"] .avatar')).backgroundImage);
    ok(/03-empresario/.test(bot), 'retrato do 4º jogador segue o personagem dele (empresário)');
    await page.waitForFunction(() => window.__jogo.vista3d() && JSON.stringify(window.__jogo.vista3d().personagens()) === '["cozinheira","foliao","folia","empresario"]', null, { timeout: 90000 }).catch(() => {});
    const p3 = await page.evaluate(() => window.__jogo.vista3d().personagens());
    ok(JSON.stringify(p3) === '["cozinheira","foliao","folia","empresario"]', 'peões 3D seguem a escolha: ' + JSON.stringify(p3));
    await ctx.close();
  }
  console.log('2) Partida salva antiga (sem personagem): ordem dos lugares, como antes');
  {
    const { ctx, page } = await pagina(browser);
    await page.goto(URL + '?semvitrine'); await page.fill('#name', 'Ana'); await page.selectOption('#count', '3'); await page.click('#start');
    await page.waitForFunction(() => window.__jogo && window.__jogo.estado(), null, { timeout: 30000 });
    await page.evaluate(() => { window.__jogo.estado().players.forEach(p => delete p.personagem); window.__jogo.redesenhar(); });
    const r = await page.evaluate(() => [...document.querySelectorAll('#players .player')].map(e => e.dataset.personagem));
    ok(JSON.stringify(r) === '["foliao","folia","empresario"]', 'sem escolha no estado: ' + r);
    await ctx.close();
  }
  console.log('3) Sala: anfitrião e convidado escolhem o mesmo personagem');
  {
    const A = await pagina(browser), B = await pagina(browser);
    for (const X of [A, B]) await X.ctx.addInitScript(() => localStorage.setItem('recife-personagem', 'gamer'));
    await A.page.goto(URL + '?semvitrine'); await A.page.fill('#name', 'Ana'); await A.page.click('#criarSala');
    await A.page.waitForSelector('.codigo-sala', { timeout: 30000 });
    const codigo = await A.page.textContent('.codigo-sala');
    await B.page.goto(URL + '?semvitrine&sala=' + codigo); await B.page.fill('#name', 'Beto'); await B.page.click('#entrarSala');
    await A.page.waitForFunction(() => document.querySelectorAll('.lobby-jogador').length === 2, null, { timeout: 30000 });
    await B.page.waitForFunction(() => document.querySelectorAll('.lobby-jogador').length === 2, null, { timeout: 30000 });
    const la = await A.page.evaluate(() => [...document.querySelectorAll('.lobby-jogador')].map(e => e.dataset.personagem));
    const lb = await B.page.evaluate(() => [...document.querySelectorAll('.lobby-jogador')].map(e => e.dataset.personagem));
    ok(JSON.stringify(la) === '["gamer","foliao"]' && JSON.stringify(lb) === JSON.stringify(la), 'na sala, o anfitrião fica com o gamer e o convidado com o primeiro livre (anfitrião ' + la + ', convidado ' + lb + ')');
    await A.page.selectOption('#lobbyBots', '1');
    await A.page.click('#lobbyOpcoes button.gold');
    await B.page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
    await B.page.waitForTimeout(800);
    const pa = await A.page.evaluate(() => window.__jogo.estado().players.map(p => p.personagem));
    const pb = await B.page.evaluate(() => [...document.querySelectorAll('#players .player')].map(e => e.dataset.personagem));
    ok(JSON.stringify(pa) === '["gamer","foliao","folia"]' && JSON.stringify(pb) === JSON.stringify(pa), 'na partida, os dois aparelhos mostram os mesmos personagens: ' + pa);
    await A.ctx.close(); await B.ctx.close();
  }
  await browser.close();
  console.log('\nFALHAS: ' + (falhas.length ? falhas.length : 'nenhuma')); console.log('ERROS: ' + (erros.length ? erros.join(' | ') : 'nenhum'));
  process.exit(falhas.length || erros.length ? 1 : 0);
})();
