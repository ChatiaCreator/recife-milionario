// Pacote do Premium Game Studio (GPT): avatares, cartas, efeitos, tela de vitória e cenário de teste do 3D.
// Confere a integração, não a beleza (isso é a avaliação visual do GPT):
// - avatares dos 8 jogadores carregam (sem 404) e cada cartão usa o seu;
// - Deu Bom / Deu Aperreio aparecem na carta do estúdio com título e texto vindos das regras;
// - cartas estratégicas na gaveta com o botão fora do texto;
// - moeda voando usa o símbolo SVG (sem emoji);
// - fim de jogo: classificação igual à do motor, foco no título, Esc fecha, "Jogar de novo" recomeça;
// - 3D: sem ?prototipos não há cenário; com ?prototipos as 11 maquetes e as texturas carregam no miolo,
//   fora das 40 casas e da área dos dados.
// Precisa do Playwright e de um servidor local:
//   python3 -m http.server 8765   e depois   node testes/navegador/estudio-visual.js [url]
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = require('os').tmpdir() + '/estudio-';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const falhas = [], erros = [];
const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  FALHA ') + msg); if (!cond) falhas.push(msg); };

async function abrir(browser, { ap = devices['iPhone 13'], n = 4, modo = 'resenha', visao = '2d', busca = '' } = {}) {
  const ctx = await browser.newContext(ap);
  await ctx.addInitScript(v => localStorage.setItem('recife-visao', v), visao);
  const page = await ctx.newPage(), faltando = [];
  page.on('pageerror', e => erros.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) erros.push('console: ' + m.text()); });
  page.on('response', r => { if (r.status() >= 400 && /img\/(avatars|cards|effects|textures)|models\/cenario|premium-studio/.test(r.url())) faltando.push(r.status() + ' ' + r.url()); });
  await page.goto(URL + busca); await page.fill('#name', 'Ana'); await page.selectOption('#count', String(n)); await page.selectOption('#mode', modo); await page.click('#start');
  await page.waitForFunction(() => window.__jogo && window.__jogo.estado().turn === 0 && window.__jogo.estado().phase === 'roll', null, { timeout: 60000 });
  return { ctx, page, faltando };
}

(async () => {
  const browser = await chromium.launch({ args: ARGS });

  console.log('1) Avatares, cartas, moeda e fim de jogo (celular 390 px, 8 jogadores, Resenha)');
  {
    const { ctx, page, faltando } = await abrir(browser, { n: 8 });
    const av = await page.evaluate(() => [...document.querySelectorAll('#players .player .avatar')].map(a => getComputedStyle(a).backgroundImage));
    ok(av.length === 8 && av.every((b, j) => b.includes('img/avatars/0' + (j + 1) + '-')), 'cada um dos 8 cartões usa o seu avatar');
    const carregados = await page.evaluate(() => Promise.all([...Array(8)].map((_, j) => new Promise(r => {
      const nomes = ['01-foliao', '02-folia', '03-empresario', '04-gamer', '05-cozinheira', '06-executivo', '07-estudante', '08-construtor'];
      const im = new Image(); im.onload = () => r(im.naturalWidth); im.onerror = () => r(0); im.src = 'img/avatars/' + nomes[j] + '.webp';
    }))));
    ok(carregados.every(w => w > 0), 'os 8 avatares carregam (' + carregados.join(', ') + ' px)');

    // Deu Bom: Ana na casa 37 tira 2 + 3 e para na casa 2
    await page.evaluate(() => { const s = window.__jogo.estado(); s.players[0].pos = 37; s.players.forEach(q => { q.preso = false; q.skip = 0; }); window.__jogo.redesenhar();
      window.__moedas = []; new MutationObserver(l => l.forEach(r => r.addedNodes.forEach(n => n.classList && n.classList.contains('moeda-voando') && window.__moedas.push(n.innerHTML)))).observe(document.getElementById('efeitos'), { childList: true });
      window.__jogo.enviar({ type: 'roll', player: 0, dice: [2, 3] }); });
    await page.waitForFunction(() => document.querySelector('#resumoCasa .studio-card'), null, { timeout: 20000 }).catch(() => {});
    const c = await page.evaluate(() => { const e = document.querySelector('#resumoCasa .studio-card'); if (!e) return null; const s = window.__jogo.estado(); return { tipo: e.dataset.tipo, titulo: e.querySelector('.studio-card-title').textContent, corpo: e.querySelector('.studio-card-body').textContent, nome: s.pagamento && s.pagamento.nome, valor: s.pagamento && s.pagamento.valor, fundo: getComputedStyle(e).backgroundImage + ' ' + getComputedStyle(e, '::before').backgroundImage, largura: e.getBoundingClientRect().width }; });
    ok(c && c.tipo === 'sorte' && c.titulo === 'Deu Bom' && /deu-bom\.svg|selo-sorte\.svg/.test(c.fundo), 'Deu Bom aparece na carta do estúdio (' + (c && c.titulo) + ', ' + (c && Math.round(c.largura)) + ' px)');
    ok(c && c.corpo.startsWith(c.nome) && c.corpo.includes((c.valor * 1000).toLocaleString('pt-BR')), 'texto da carta vem das regras: "' + (c && c.corpo) + '"');
    const moedas = await page.evaluate(() => window.__moedas);
    ok(moedas.length >= 1 && moedas.every(h => h.includes('data-efeito="moeda"') && !h.includes('🪙')), 'moeda voando usa o símbolo do estúdio, sem emoji');
    await page.screenshot({ path: OUT + 'carta.png' });

    // Cartas estratégicas na gaveta: cada uma na moldura, botão "Usar" fora do texto
    await page.click('#abrirCartas'); await page.waitForTimeout(150);
    const mao = await page.evaluate(() => {
      const s = window.__jogo.estado();
      return { n: s.players[0].hand.length, cartas: [...document.querySelectorAll('#strategy .carta-mao')].map(m => {
        const card = m.querySelector('.studio-card'), b = m.querySelector('button'), rc = card.getBoundingClientRect(), rb = b.getBoundingClientRect();
        return { tipo: card.dataset.tipo, titulo: card.querySelector('.studio-card-title').textContent, fora: rb.top >= rc.bottom - 1, nome: b.getAttribute('aria-label') };
      }) };
    });
    ok(mao.cartas.length === mao.n && mao.n > 0 && mao.cartas.every(k => k.tipo === 'estrategica' && k.titulo && k.fora && /^Usar /.test(k.nome)), mao.n + ' carta(s) estratégica(s) na moldura, botão fora do texto');
    await page.screenshot({ path: OUT + 'mao.png' });
    await page.click('#gavetaCartas .gaveta-fechar');

    // Fim de jogo: o motor decide quem venceu; a tela só mostra
    await page.evaluate(() => { const s = window.__jogo.estado(); s.players[2].dead = true; s.players[5].cash = 9000; s.limit = s.round; });
    await page.evaluate(() => {   // encerra pelo motor: acaba a última rodada
      const s = window.__jogo.estado(); s.round = s.limit; s.turn = s.players.length - 1; s.phase = 'end'; window.__jogo.redesenhar();
      window.__jogo.enviar({ type: 'endTurn', player: s.players.length - 1 });
    });
    await page.waitForFunction(() => window.__jogo.estado().phase === 'over' && !document.getElementById('fimDeJogo').classList.contains('hidden'), null, { timeout: 20000 }).catch(() => {});
    const f = await page.evaluate(() => {
      const s = window.__jogo.estado();
      return { over: s.phase === 'over', vencedor: s.winner, titulo: document.getElementById('fimTitulo').textContent, foco: document.activeElement.id,
        lista: [...document.querySelectorAll('#fimRanking li')].map(l => +l.dataset.jogador), primeiro: (document.querySelector('#fimRanking li[data-vencedor]') || {}).dataset?.jogador,
        falidoUltimo: s.players[+[...document.querySelectorAll('#fimRanking li')].pop().dataset.jogador].dead };
    });
    ok(f.over && f.lista.length === 8 && f.lista[0] === f.vencedor && +f.primeiro === f.vencedor, 'tela de vitória: 1º lugar é o vencedor do motor (' + f.titulo + ')');
    ok(f.falidoUltimo, 'quem faliu fica no fim da classificação');
    ok(f.foco === 'fimTitulo', 'foco vai para o título da tela de vitória');
    await page.screenshot({ path: OUT + 'fim.png' });
    await page.keyboard.press('Escape'); await page.waitForTimeout(100);
    ok(await page.evaluate(() => document.getElementById('fimDeJogo').classList.contains('hidden')), 'Esc fecha a tela de vitória');
    await page.evaluate(() => window.__jogo.redesenhar()); await page.waitForTimeout(100);
    ok(await page.evaluate(() => document.getElementById('fimDeJogo').classList.contains('hidden')), 'depois de fechada, não reabre sozinha');
    // reabre para testar "Jogar de novo"
    await page.evaluate(() => document.getElementById('fimDeJogo').classList.remove('hidden'));
    await page.click('#revanche');
    await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.phase !== 'over' && s.round === 1; }, null, { timeout: 10000 }).catch(() => {});
    const nova = await page.evaluate(() => { const s = window.__jogo.estado(); return { fase: s.phase, rodada: s.round, n: s.players.length, modo: s.mode, oculto: document.getElementById('fimDeJogo').classList.contains('hidden') }; });
    ok(nova.rodada === 1 && nova.n === 8 && nova.modo === 'resenha' && nova.oculto, '"Jogar de novo" recomeça com os mesmos jogadores e modo');
    ok(!faltando.length, 'nenhum arquivo do estúdio faltando' + (faltando.length ? ': ' + faltando.join(', ') : ''));
    await ctx.close();
  }

  console.log('2) Movimento reduzido: sem moedas nem confete');
  {
    const ctx0 = await browser.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
    await ctx0.addInitScript(() => localStorage.setItem('recife-visao', '2d'));
    const page = await ctx0.newPage(); page.on('pageerror', e => erros.push(e.message));
    await page.goto(URL); await page.fill('#name', 'Ana'); await page.selectOption('#count', '2'); await page.click('#start');
    await page.waitForFunction(() => window.__jogo && window.__jogo.estado().turn === 0 && window.__jogo.estado().phase === 'roll');
    await page.evaluate(() => { window.__efeitos = 0; new MutationObserver(l => l.forEach(r => window.__efeitos += r.addedNodes.length)).observe(document.getElementById('efeitos'), { childList: true });
      const s = window.__jogo.estado(); s.phase = 'over'; s.winner = 0; window.__jogo.redesenhar(); });
    await page.waitForTimeout(500);
    ok(await page.evaluate(() => !document.getElementById('fimDeJogo').classList.contains('hidden') && window.__efeitos === 0), 'tela de vitória abre sem confete nem estrelas voando');
    await ctx0.close();
  }

  console.log('3) Cenário de teste no 3D');
  for (const [nome, ap] of [['computador 1280', { viewport: { width: 1280, height: 800 } }], ['celular 390', devices['iPhone 13']]]) {
    {
      const { ctx, page } = await abrir(browser, { ap, visao: '3d', modo: 'turbo' });
      await page.waitForFunction(() => window.__jogo.vista3d() && window.__jogo.vista3d().modelosCarregados().includes('foliao'), null, { timeout: 90000 });
      const c = await page.evaluate(() => window.__jogo.vista3d().cenario());
      ok(!c.ativo && !c.pecas.length, nome + ': sem ?prototipos, nenhuma maquete (arte provisória não vai para todo mundo)');
      await ctx.close();
    }
    const { ctx, page, faltando } = await abrir(browser, { ap, visao: '3d', modo: 'turbo', busca: '?prototipos' });
    await page.waitForFunction(() => { const v = window.__jogo.vista3d(); if (!v || !v.cenario) return false; const c = v.cenario(); return c.pecas.length + c.falhas.length >= 23 && c.texturas >= 18 && c.logo; }, null, { timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(800);
    const c = await page.evaluate(() => window.__jogo.vista3d().cenario());
    ok(c.ativo && c.pecas.length === 23 && !c.falhas.length, nome + ': 23 peças de 11 maquetes no miolo' + (c.falhas.length ? ' (faltou: ' + c.falhas + ')' : ''));
    ok(c.texturas >= 18, nome + ': texturas do chão carregadas (' + c.texturas + ' mapas)');
    ok(c.logo && !c.sobreLogo.length, nome + ': logo em área própria, sem peça por cima' + (c.sobreLogo.length ? ' (invadem: ' + c.sobreLogo + ')' : ''));
    // Juntar por material + instanciar repetidas: antes eram 115 malhas (uma por pedaço de cada peça)
    ok(c.malhas <= 45, nome + ': cenário com poucas chamadas de desenho (' + c.malhas + ' malhas para 23 peças)');
    const tela = await page.evaluate(() => {
      const v = window.__jogo.vista3d(), r = document.getElementById('board3d').getBoundingClientRect();
      const casas = [...Array(40)].map((_, i) => v.casaNaTela(i)).every(([x, y]) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
      return { casas, dados: v.dadosNaTela().every(([x, y]) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom), cantos: v.cantosNaTela() };
    });
    ok(tela.casas && tela.cantos && tela.dados, nome + ': as 40 casas, os cantos e os dados continuam na tela');
    // Joga uma rodada com o cenário: o peão anda e para na casa certa
    await page.evaluate(() => { const s = window.__jogo.estado(); s.players.forEach(q => { q.preso = false; q.skip = 0; }); window.__jogo.enviar({ type: 'roll', player: 0, dice: [1, 2] }); });
    await page.waitForFunction(() => window.__jogo.estado().phase !== 'roll' && !['movendo', 'rolando'].includes(document.getElementById('destino').dataset.estado), null, { timeout: 30000 });
    await page.waitForTimeout(1200);
    const casa = await page.evaluate(() => ({ jogo: window.__jogo.estado().players[0].pos, peao: window.__jogo.vista3d().casasDosPeoes()[0] }));
    ok(casa.jogo === casa.peao, nome + ': com o cenário, o peão para na casa do jogo (' + casa.peao + ')');
    const fps = await page.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(Math.round(n / 2)); }; requestAnimationFrame(f); }));
    console.log('       desempenho:', JSON.stringify({ fps, ...(await page.evaluate(() => window.__jogo.vista3d().desempenho())) }), '(swiftshader, sem placa de vídeo)');
    ok(!faltando.length, nome + ': nenhum arquivo faltando' + (faltando.length ? ': ' + faltando.join(', ') : ''));
    await page.screenshot({ path: OUT + 'cenario-' + nome.replace(/\W+/g, '-') + '.png' });
    await ctx.close();
  }

  await browser.close();
  console.log(falhas.length ? '\nFALHAS: ' + falhas.length : '\nFALHAS: nenhuma');
  console.log('ERROS:', erros.length ? erros : 'nenhum');
  console.log('Fotos em ' + OUT + '*.png');
  process.exit(falhas.length || erros.length ? 1 : 0);
})();
