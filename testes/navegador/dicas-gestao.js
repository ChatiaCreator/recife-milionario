// Dicas dos botões da gestão de imóveis (Construir, Vender construção, Hipotecar, Resgatar):
// cada botão tem uma frase do que faz e, quando está desligado, o motivo (vez, bairro, hipoteca, saldo, nível).
// Uso: python3 -m http.server 8765   e depois   node testes/navegador/dicas-gestao.js [url]
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const falhas = [], erros = [];
const ok = (c, msg) => { console.log((c ? '  ok   ' : '  FALHA ') + msg); if (!c) falhas.push(msg); };

(async () => {
  const browser = await chromium.launch();
  for (const modo of ['resenha', 'turbo']) {
    console.log('modo ' + modo);
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(() => localStorage.setItem('recife-visao', '2d'));
    const page = await ctx.newPage();
    page.on('pageerror', e => erros.push(e.message));
    await page.goto(URL + '?semvitrine'); await page.fill('#name', 'Ana'); await page.selectOption('#count', '3'); await page.selectOption('#mode', modo); await page.click('#start');
    await page.waitForFunction(() => window.__jogo && window.__jogo.estado() && window.__jogo.estado().turn === 0 && window.__jogo.estado().phase === 'roll', null, { timeout: 30000 });
    // Ana tem Estância (8); Afogados (6) é do jogador 1 e Imbiribeira (9) é livre
    const ler = () => page.evaluate(() => [...document.querySelectorAll('#manage .acao-gestao')].map(c => ({ acao: c.querySelector('button').dataset.acao, ligado: !c.querySelector('button').disabled, dica: c.querySelector('.dica').textContent, motivo: (c.querySelector('.dica-motivo') || {}).textContent || '' })));
    const montar = (f) => page.evaluate(f);
    await montar(() => { const s = window.__jogo.estado(); s.owners = { 8: 0, 6: 1 }; s.levels = {}; s.mortgages = {}; window.__jogo.redesenhar(); });
    await page.click('[data-gaveta="gavetaImoveis"]');
    await page.selectOption('#portfolio select', '8');
    await page.waitForSelector('#manage .acao-gestao');
    let a = await ler();
    const por = t => a.find(x => x.acao === t) || {};
    ok(a.length === 4 && a.every(x => x.dica.length > 20), 'quatro botões, cada um com a sua dica');
    ok(/aluguel/.test(por('build').dica) && /metade/.test(por('sell').dica) && /não cobra aluguel/.test(por('mortgage').dica) && /\+ 10%/.test(por('redeem').dica), 'as dicas explicam o que cada botão faz');
    if (modo === 'resenha') ok(!por('build').ligado && /falta Afogados e Imbiribeira/.test(por('build').motivo), 'Construir desligado diz o que falta: ' + por('build').motivo);
    else ok(!por('build').ligado && /para no seu imóvel/.test(por('build').motivo), 'Turbo: Construir explica que é ao parar no imóvel: ' + por('build').motivo);
    ok(!por('sell').ligado && /Não há construção/.test(por('sell').motivo), 'Vender desligado: ' + por('sell').motivo);
    ok(por('mortgage').ligado && !por('mortgage').motivo, 'Hipotecar ligado na sua vez, sem motivo');
    ok(!por('redeem').ligado && /Não está hipotecado/.test(por('redeem').motivo), 'Resgatar desligado: ' + por('redeem').motivo);
    // Hipotecado e sem dinheiro para resgatar
    await montar(() => { const s = window.__jogo.estado(); s.mortgages = { 8: true }; s.players[0].cash = 10; /* dinheiro em milhares */ window.__jogo.redesenhar(); });
    a = await ler();
    ok(/Já está hipotecado/.test(por('mortgage').motivo) && /Saldo insuficiente/.test(por('redeem').motivo), 'hipotecado e sem saldo: "' + por('mortgage').motivo + '" / "' + por('redeem').motivo + '"');
    if (modo === 'resenha') {
      // Bairro completo mas por igual: nível 1 em Estância, 0 em Afogados
      await montar(() => { const s = window.__jogo.estado(); s.owners = { 6: 0, 8: 0, 9: 0 }; s.mortgages = {}; s.levels = { 8: 1 }; s.players[0].cash = 2000; window.__jogo.redesenhar(); });
      a = await ler();
      ok(!por('build').ligado && /por igual: primeiro em Afogados e Imbiribeira/.test(por('build').motivo), 'construir por igual: ' + por('build').motivo);
      ok(!por('mortgage').ligado && /Venda antes as construções/.test(por('mortgage').motivo), 'hipotecar com construção no bairro: ' + por('mortgage').motivo);
      ok(por('sell').ligado, 'vender ligado onde tem a construção mais alta');
    }
    // Vez de outro jogador
    await montar(() => { const s = window.__jogo.estado(); s.owners = { 8: 0 }; s.levels = {}; s.mortgages = {}; s.turn = 1; window.__jogo.redesenhar(); });
    a = await ler();
    ok(!por('mortgage').ligado && /Não é a sua vez/.test(por('mortgage').motivo), 'fora da vez: ' + por('mortgage').motivo);
    await ctx.close();
  }
  await browser.close();
  console.log('\nFALHAS: ' + (falhas.length ? falhas.length : 'nenhuma')); console.log('ERROS: ' + (erros.length ? erros.join(' | ') : 'nenhum'));
  process.exit(falhas.length || erros.length ? 1 : 0);
})();
