// MAP EXPERIENCE · M1: mesa com o tabuleiro grande, HUD compacto, barra de ações embaixo e gavetas.
// Celular em pé (360, 390 e 430 px), celular deitado, computador (1024, 1280x720/800, 1920 e 2560x1440); 2, 4, 6 e 8 jogadores; 2D e 3D.
// Confere: a página não rola, o tabuleiro ocupa a maior parte da tela, "Jogar dados" aparece sem rolar,
// textos com pelo menos 11 px (fora das casas do mapa), gavetas abrem e fecham (botão, X, fundo e Esc),
// ficha da casa ao tocar no mapa, e a janela de decisão não cobre a casa onde o peão parou.
// Precisa do Playwright e de um servidor local:
//   python3 -m http.server 8765   e depois   node testes/navegador/mapa-experiencia.js [url]
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = require('os').tmpdir() + '/mapa-';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const falhas = [], erros = [];
const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  FALHA ') + msg); if (!cond) falhas.push(msg); };

const celular = (w, h) => ({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const CASOS = [
  { nome: '360 px em pé, 2 jogadores, 2D', ap: celular(360, 640), n: 2, visao: '2d', retrato: true },
  { nome: '390 px em pé, 4 jogadores, 2D', ap: devices['iPhone 13'], n: 4, visao: '2d', retrato: true },
  { nome: '430 px em pé, 8 jogadores, 3D', ap: celular(430, 932), n: 8, visao: '3d', retrato: true },
  { nome: '360 px em pé, 6 jogadores, 3D', ap: celular(360, 640), n: 6, visao: '3d', retrato: true },
  { nome: 'celular deitado 844x390, 4 jogadores, 2D', ap: celular(844, 390), n: 4, visao: '2d' },
  { nome: 'computador 1280x800, 6 jogadores, 2D', ap: { viewport: { width: 1280, height: 800 } }, n: 6, visao: '2d' },
  { nome: 'computador 1024x600, 4 jogadores, 2D', ap: { viewport: { width: 1024, height: 600 } }, n: 4, visao: '2d' },
  { nome: 'computador 1920x1080, 8 jogadores, 3D', ap: { viewport: { width: 1920, height: 1080 } }, n: 8, visao: '3d' },
  { nome: 'computador 2560x1440, 4 jogadores, 3D', ap: { viewport: { width: 2560, height: 1440 } }, n: 4, visao: '3d' },
  { nome: 'computador 1280x720, 2 jogadores, 3D', ap: { viewport: { width: 1280, height: 720 } }, n: 2, visao: '3d' },
];

async function abrir(browser, c) {
  const ctx = await browser.newContext(c.ap);
  await ctx.addInitScript(v => localStorage.setItem('recife-visao', v), c.visao);
  const page = await ctx.newPage();
  page.on('pageerror', e => erros.push(c.nome + ': ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) erros.push(c.nome + ' console: ' + m.text()); });
  await page.goto(URL); await page.fill('#name', 'Ana'); await page.selectOption('#count', String(c.n)); await page.selectOption('#mode', 'turbo'); await page.click('#start');
  await page.waitForFunction(() => window.__jogo && window.__jogo.estado(), null, { timeout: 30000 });
  if (c.visao === '3d') await page.waitForFunction(() => window.__jogo.vista3d() && window.__jogo.vista3d().modelosCarregados().includes('foliao'), null, { timeout: 90000 });
  await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.turn === 0 && s.phase === 'roll' && !document.getElementById('roll').disabled; }, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  return { ctx, page };
}

const medir = page => page.evaluate(() => {
  const caixa = q => { const e = document.querySelector(q); if (!e || !e.offsetParent) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom }; };
  const na = r => r && r.l >= -1 && r.t >= -1 && r.r <= innerWidth + 1 && r.b <= innerHeight + 1;
  const tab = caixa('#board3d:not(.hidden)') || caixa('#board');
  // textos fora do mapa (as casas do tabuleiro são desenho, não interface)
  const pequenos = [];
  document.querySelectorAll('#game *').forEach(e => {
    if (!e.offsetParent || e.closest('.board, #board3d, .hidden')) return;
    const temTexto = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    const fs = parseFloat(getComputedStyle(e).fontSize); // 0 = botão só com ícone (o nome fica no aria-label)
    if (temTexto && fs > 0 && fs < 11) pequenos.push((e.id || e.className || e.tagName) + ' ' + getComputedStyle(e).fontSize);
  });
  return {
    tela: [innerWidth, innerHeight], rola: Math.max(document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth),
    tab, rollNaTela: na(caixa('#roll')), barraNaTela: na(caixa('#barraAcoes')), hudNaTela: na(caixa('#hudTopo')),
    jogadores: document.querySelectorAll('#players .player').length, pequenos: [...new Set(pequenos)].slice(0, 6),
    arranjo: document.getElementById('players').dataset.arranjo,
    lugares: [...document.querySelectorAll('#players .player')].map(e => e.dataset.lugar || ''),
    cartoesSobreMapa: (() => { const t = document.querySelector('.mesa-tabuleiro').getBoundingClientRect(); return [...document.querySelectorAll('#players .player')].filter(e => { const r = e.getBoundingClientRect(); return r.left < t.right - 1 && r.right > t.left + 1 && r.top < t.bottom - 1 && r.bottom > t.top + 1; }).length; })(),
    cortados: [...document.querySelectorAll('#players .player > :not(.saldo-delta)')].filter(e => e.clientWidth && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent).slice(0, 4),
    antigos: ['.layout', '.right', 'header', '.legend'].filter(q => document.querySelector('#game ' + q) || document.querySelector(q + ':not(#menu *):not(#lobby *)') && document.querySelector(q).offsetParent),
  };
});

const aberta = (page, id) => page.evaluate(i => !document.getElementById(i).classList.contains('hidden'), id);

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  for (const c of CASOS) {
    console.log(c.nome);
    const { ctx, page } = await abrir(browser, c);
    const m = await medir(page);
    ok(m.rola <= 1, 'a página não rola (sobra ' + m.rola + ' px)');
    const lado = m.tab ? Math.min(m.tab.w, m.tab.h) : 0;
    const minimo = c.retrato ? 0.75 * m.tela[0] : 0.6 * m.tela[1];
    ok(lado >= minimo, 'tabuleiro grande: ' + Math.round(lado) + ' px (mínimo ' + Math.round(minimo) + ')');
    ok(m.rollNaTela && m.barraNaTela && m.hudNaTela, '"Jogar dados", barra e HUD na tela sem rolar');
    ok(m.jogadores === c.n, m.jogadores + ' cartões de jogador');
    ok(!m.pequenos.length, 'textos da interface com 11 px ou mais' + (m.pequenos.length ? ': ' + m.pequenos.join(', ') : ''));
    // M2: no computador os jogadores ficam em volta do mapa (cantos até 4, laterais de 5 a 8); no celular, faixa
    const pc = m.tela[0] >= 1024 && m.tela[1] >= 550, esperado = !pc ? 'faixa' : c.n <= 4 ? 'cantos' : 'laterais';
    ok(m.arranjo === esperado, 'jogadores em "' + m.arranjo + '" (esperado ' + esperado + ')');
    if (pc) {
      ok(m.lugares.every(l => l) && new Set(m.lugares).size === c.n, 'cada cartão tem o seu lugar: ' + m.lugares.join(' '));
      ok(!m.cartoesSobreMapa, 'cartões dos jogadores fora do mapa' + (m.cartoesSobreMapa ? ' (' + m.cartoesSobreMapa + ' por cima)' : ''));
    }
    // M4 (computador, 3D): visão geral com o tabuleiro centrado na altura e ocupando bem a área
    if (pc && c.visao === '3d') {
      const e = await page.evaluate(() => { const v = window.__jogo.vista3d(), r = document.getElementById('board3d').getBoundingClientRect(); const pts = [...Array(40)].map((_, i) => v.casaNaTela(i)); const ys = pts.map(p => p[1]); return { cima: Math.min(...ys) - r.top, baixo: r.bottom - Math.max(...ys), alt: (Math.max(...ys) - Math.min(...ys)) / r.height }; });
      ok(Math.abs(e.cima - e.baixo) <= 0.06 * (e.cima + e.baixo + 400) && e.alt >= 0.74, 'visão geral centrada: sobra ' + Math.round(e.cima) + ' px em cima e ' + Math.round(e.baixo) + ' px embaixo; casas ocupam ' + Math.round(e.alt * 100) + '% da altura');
    }
    ok(!m.cortados.length, 'nome e dinheiro dos jogadores sem corte' + (m.cortados.length ? ': ' + m.cortados.join(' | ') : ''));
    ok(!m.antigos.length, 'colunas antigas removidas' + (m.antigos.length ? ': ' + m.antigos : ''));
    await page.screenshot({ path: OUT + c.nome.replace(/\W+/g, '-') + '.png' });

    // Gavetas: abre pelo botão, troca para outra, fecha pelo X, pelo fundo e pelo Esc
    const gavetas = [['abrirImoveis', 'gavetaImoveis'], ['abrirCartas', 'gavetaCartas'], ['abrirNegociar', 'gavetaNegociar'], ['abrirHistorico', 'gavetaHistorico'], ['abrirMenu', 'gavetaMenu']];
    let todas = true;
    for (const [botao, gaveta] of gavetas) {
      await page.click('#' + botao); await page.waitForTimeout(80);
      const g = await page.evaluate(([b, id]) => {
        const e = document.getElementById(id), r = e.getBoundingClientRect();
        return { aberta: !e.classList.contains('hidden'), expandido: document.getElementById(b).getAttribute('aria-expanded'), outras: [...document.querySelectorAll('.gaveta:not(.hidden)')].length, naTela: r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1 };
      }, [botao, gaveta]);
      if (!(g.aberta && g.expandido === 'true' && g.outras === 1 && g.naTela)) { todas = false; console.log('       ' + gaveta, JSON.stringify(g)); }
      // no celular a gaveta sobe por cima da barra: fecha pelo X antes de abrir a próxima
      await page.click('#' + gaveta + ' .gaveta-fechar'); await page.waitForTimeout(80);
      if (await aberta(page, gaveta) || await aberta(page, 'fundoGaveta')) { todas = false; console.log('       o X não fechou ' + gaveta); }
    }
    ok(todas, 'cada botão abre a sua gaveta (uma por vez, dentro da tela) e o X fecha');
    await page.click('#abrirHistorico'); await page.waitForTimeout(80);
    ok(await page.evaluate(() => document.querySelectorAll('#log p').length > 0), 'histórico mostra as jogadas');
    await page.click('#gavetaHistorico .gaveta-fechar'); await page.waitForTimeout(80);
    await page.click('#abrirCartas'); await page.waitForTimeout(80);
    await page.keyboard.press('Escape'); await page.waitForTimeout(80);
    ok(!(await aberta(page, 'gavetaCartas')), 'Esc fecha a gaveta');
    await page.click('#abrirImoveis'); await page.waitForTimeout(80);
    await page.mouse.click(5, Math.round(m.tela[1] / 2)); await page.waitForTimeout(80);
    ok(!(await aberta(page, 'gavetaImoveis')), 'tocar fora (no fundo) fecha a gaveta');

    // Ficha da casa: tocar numa casa do mapa (2D) abre a ficha; o X fecha
    if (c.visao === '2d') {
      await page.click('#board .tile[data-i="1"], #board .tile:nth-child(2)', { force: true }); await page.waitForTimeout(120);
      const f = await page.evaluate(() => { const e = document.getElementById('fichaCasa'), r = e.getBoundingClientRect(); return { aberta: !e.classList.contains('hidden'), casa: e.dataset.casa, texto: document.getElementById('detail').textContent.length, naTela: r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1 }; });
      ok(f.aberta && f.casa !== undefined && f.texto > 10 && f.naTela, 'tocar numa casa abre a ficha (casa ' + f.casa + ')');
      await page.click('#fecharFicha'); await page.waitForTimeout(80);
      ok(!(await aberta(page, 'fichaCasa')), 'o X fecha a ficha');
    }

    // Decisão: espera a vez da Ana (recusando propostas e leilões dos robôs) e cai numa casa livre
    await page.waitForFunction(() => {
      const s = window.__jogo.estado();
      if (s.offer && s.offer.to === 0) window.__jogo.enviar({ type: 'respond', player: 0, accept: false });
      else if (s.auction && s.auction.next === 0) window.__jogo.enviar({ type: 'fold', player: 0 });
      else if (s.turn === 0 && s.phase === 'end') window.__jogo.enviar({ type: 'endTurn', player: 0 });
      return s.turn === 0 && s.phase === 'roll' && !document.getElementById('roll').disabled;
    }, null, { timeout: 120000, polling: 200 });
    // Decisão: cai numa casa livre; a janela abre sem cobrir a casa e com os botões à vista
    const alturas = () => page.evaluate(() => ['#hudTopo', '#players', '.mesa-tabuleiro', '#barraAcoes', '#guide'].map(q => q + ' ' + Math.round(document.querySelector(q).getBoundingClientRect().height)).join(', '));
    const antes = await alturas();
    const altura = await page.evaluate(() => document.querySelector('.mesa-tabuleiro').getBoundingClientRect().height);
    // Arruma o estado e joga no mesmo instante: o cronômetro do Turbo (20 s) pode jogar sozinho se houver intervalo
    await page.waitForFunction(() => {
      const s = window.__jogo.estado();
      if (s.offer && s.offer.to === 0) window.__jogo.enviar({ type: 'respond', player: 0, accept: false });
      else if (s.auction && s.auction.next === 0) window.__jogo.enviar({ type: 'fold', player: 0 });
      else if (s.turn === 0 && s.phase === 'end') window.__jogo.enviar({ type: 'endTurn', player: 0 });
      if (!(s.turn === 0 && s.phase === 'roll' && !s.offer && !document.getElementById('roll').disabled && !['movendo', 'rolando'].includes(document.getElementById('destino').dataset.estado))) return false;
      s.owners = {}; s.players.forEach(p => { p.preso = false; p.skip = 0; p.tentativas = 0; }); s.players[0].pos = 0; s.doubles = 0;
      window.__jogo.redesenhar();
      return window.__jogo.enviar({ type: 'roll', player: 0, dice: [1, 2] });   // recusado durante uma animação: tenta de novo
    }, null, { timeout: 120000, polling: 200 });
    await page.waitForFunction(() => { const s = window.__jogo.estado(); if (s.offer && s.offer.to === 0) window.__jogo.enviar({ type: 'respond', player: 0, accept: false }); return s.turn === 0 && s.phase === 'buy' && !document.getElementById('janelaDecisao').classList.contains('hidden') && !['movendo', 'rolando'].includes(document.getElementById('destino').dataset.estado); }, null, { timeout: 20000 });
    await page.waitForTimeout(400);
    const d = await page.evaluate(() => {
      const j = document.getElementById('janelaDecisao').getBoundingClientRect(), b = document.getElementById('buy').getBoundingClientRect();
      const pos = window.__jogo.estado().players[0].pos;
      let x, y;
      if (window.__jogo.vista3d()) [x, y] = window.__jogo.vista3d().casaNaTela(pos);
      else { const t = document.querySelectorAll('#board .tile')[0] && [...document.querySelectorAll('#board .tile')].find(e => +e.dataset.i === pos); const r = t ? t.getBoundingClientRect() : null; if (r) { x = r.left + r.width / 2; y = r.top + r.height / 2; } }
      return { lado: document.getElementById('janelaDecisao').dataset.lado, cobre: x !== undefined && x >= j.left && x <= j.right && y >= j.top && y <= j.bottom, botao: b.top >= j.top - 1 && b.bottom <= j.bottom + 1 && b.bottom <= innerHeight, espera: document.getElementById('esperaVez').textContent, altura: document.querySelector('.mesa-tabuleiro').getBoundingClientRect().height };
    });
    ok(!d.cobre, 'janela de decisão (' + d.lado + ') não cobre a casa do peão');
    ok(d.botao, '"Comprar" visível dentro da janela, sem rolar');
    ok(/Decida/.test(d.espera), 'barra avisa "' + d.espera + '" no lugar dos botões');
    const depois = await alturas();
    ok(Math.abs(d.altura - altura) < 1, 'o tabuleiro não muda de tamanho durante a jogada (' + Math.round(altura) + ' → ' + Math.round(d.altura) + ' px)' + (antes === depois ? '' : ' [' + antes + ' → ' + depois + ']'));
    await page.screenshot({ path: OUT + c.nome.replace(/\W+/g, '-') + '-decisao.png' });
    await ctx.close();
  }
  await browser.close();
  console.log(falhas.length ? '\nFALHAS: ' + falhas.length : '\nFALHAS: nenhuma');
  console.log('ERROS:', erros.length ? erros : 'nenhum');
  console.log('Fotos em ' + OUT + '*.png');
  process.exit(falhas.length || erros.length ? 1 : 0);
})();
