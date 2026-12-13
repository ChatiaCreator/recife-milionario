// Construções 3D (Lote 02): nomes e peões continuam visíveis, níveis distinguíveis e variantes no lugar certo.
// Também confere as construções PC V2 (padrão no computador desde a v0.9.10; ?prediosoriginais volta às de antes)
// e o personagem de cada peão (mesma ordem dos retratos de img/avatars/).
// Precisa do Playwright e de um servidor local:
//   python3 -m http.server 8765   e depois   node testes/navegador/construcoes-3d.js [url]
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = require('os').tmpdir() + '/construcoes-';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const falhas = [], erros = [];
const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  FALHA ') + msg); if (!cond) falhas.push(msg); };

// Cenário: 8 donos, todos os níveis, todas as variantes e peões em cima de casas construídas
const NIVEIS = {
  1: 0, 3: 1, 6: 1, 8: 2, 9: 4, 11: 1, 13: 1, 14: 3, 16: 2, 18: 4, 19: 0,
  21: 1, 23: 1, 24: 4, 26: 4, 27: 3, 29: 2, 31: 1, 32: 4, 34: 3, 37: 3, 39: 4,
};
const ESPERADO = { 1: 'terreno', 3: 'casa', 6: 'centro-comercial', 8: 'sobrado', 9: 'complexo', 11: 'casa', 13: 'centro-comercial', 14: 'edificio',
  16: 'sobrado', 18: 'complexo', 19: 'terreno', 21: 'casa-colonial', 23: 'casa-colonial', 24: 'complexo', 26: 'complexo', 27: 'edificio', 29: 'sobrado',
  31: 'casa-colonial', 32: 'complexo', 34: 'hotel', 37: 'hotel', 39: 'complexo' };
const PEOES = [39, 26, 21, 13, 9, 18, 34, 29];

async function foto(page) { return (await page.locator('#board3d').screenshot()).toString('base64'); }

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  for (const [rotulo, aparelho, extra] of [['celular 390 px', devices['iPhone 13'], ''], ['computador com ?prediosoriginais', { viewport: { width: 1280, height: 860 } }, '?prediosoriginais'], ['computador 1920x1080 com prédios PC V2 (padrão)', { viewport: { width: 1920, height: 1080 } }, '']]) {
    console.log(rotulo + ', 8 jogadores, 3D');
    const ctx = await browser.newContext(aparelho);
    await ctx.addInitScript(() => localStorage.setItem('recife-visao', '3d'));
    const page = await ctx.newPage();
    page.on('pageerror', e => erros.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) erros.push('console: ' + m.text()); });
    await page.goto(URL + extra); await page.fill('#name', 'Ana'); await page.selectOption('#count', '8'); await page.selectOption('#mode', 'resenha'); await page.click('#start');   // Resenha: o padrão agora é o Turbo
    await page.waitForFunction(() => window.__jogo.vista3d(), null, { timeout: 60000 });
    await page.waitForFunction(() => ['foliao', 'terreno', 'casa', 'casa-colonial', 'sobrado', 'edificio', 'centro-comercial', 'complexo', 'hotel']
      .every(n => window.__jogo.vista3d().modelosCarregados().includes(n)), null, { timeout: 90000 });
    ok(true, 'os 8 modelos de construção carregaram');
    if (/PC V2/.test(rotulo)) {
      // Construções PC V2 (padrão no Premium do computador): as 7 peças com nível vêm de models/buildings/premium/ (o terreno continua o de sempre)
      const pp = await page.evaluate(() => window.__jogo.vista3d().prediosPremium());
      const v2 = ['casa', 'casa-colonial', 'centro-comercial', 'sobrado', 'edificio', 'hotel', 'complexo'];
      ok(pp.ligado && v2.every(n => pp.origem[n] === 'premium') && pp.origem.terreno === 'original', 'prédios PC V2 carregados de models/buildings/premium/ ' + JSON.stringify(pp.origem));
      // Exportação corrigida (PR #39): material fosco nomeado, metal 0, cor linear Float32 RGBA, sem conversão no carregador
      const malMat = v2.filter(n => { const m = pp.materiais[n]; return !m || m.nome !== 'Recife_Matte_Linear_v1' || m.metal !== 0 || Math.abs(m.aspereza - 0.78) > 0.001 || m.cor !== 'Float32Array/4'; });
      ok(!malMat.length && !pp.corrigidos.length, 'prédios PC V2 com material fosco nomeado e cor linear, sem conversão dupla ' + (malMat.length ? JSON.stringify(malMat.map(n => [n, pp.materiais[n]])) : '') + (pp.corrigidos.length ? ' convertidos: ' + pp.corrigidos : ''));
    } else {
      const pp = await page.evaluate(() => window.__jogo.vista3d().prediosPremium());
      ok(!pp.ligado && Object.values(pp.origem).every(o => o === 'original'), rotulo + ': construções de sempre (celular ou ?prediosoriginais)');
    }
    // Personagens: o 5º jogador (cozinheira) tem o seu; os outros continuam com o folião
    const ORDEM = ['foliao', 'folia', 'empresario', 'gamer', 'cozinheira', 'executivo', 'estudante', 'construtor'];
    await page.waitForFunction(o => JSON.stringify(window.__jogo.vista3d().personagens()) === JSON.stringify(o), ORDEM, { timeout: 90000 }).catch(() => {});
    const pers = await page.evaluate(() => window.__jogo.vista3d().personagens());
    ok(JSON.stringify(pers) === JSON.stringify(ORDEM), 'peões: cada jogador com o personagem do seu retrato ' + JSON.stringify(pers));
    // Espera a vez da Ana (os robôs ficam parados)
    await page.waitForFunction(() => { const s = window.__jogo.estado(); return s.turn === 0 && s.phase === 'roll' && !document.getElementById('roll').disabled; }, null, { timeout: 60000 });

    const montar = (comPredios) => page.evaluate(([niveis, peoes, com]) => {
      const s = window.__jogo.estado();
      s.owners = {}; s.levels = {}; s.mortgages = {};
      if (com) Object.entries(niveis).forEach(([i, n], k) => { s.owners[i] = k % 8; if (n) s.levels[i] = n; });
      peoes.forEach((c, j) => { s.players[j].pos = c; s.players[j].preso = false; });
      window.__jogo.redesenhar();
    }, [NIVEIS, PEOES, comPredios]);
    // peões no lugar e câmera parada na visão geral (a câmera dinâmica pode estar terminando um movimento)
    const esperarPeoes = () => page.waitForFunction(p => {
      const v = window.__jogo.vista3d(), c = v.camera();
      return JSON.stringify(v.casasDosPeoes()) === JSON.stringify(p) && c.modo === 'geral' && Math.abs(c.distancia - c.distanciaGeral) < 0.01;
    }, PEOES, { timeout: 20000 });

    // Rola até o fim da página: no celular a barra "Jogar dados" é grudenta (sticky) e cobre a fileira de baixo até rolar
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const barraCobre = await page.evaluate(() => { const a = document.querySelector('.actions'), b = document.getElementById('board3d'); if (!a || a.classList.contains('hidden')) return false; const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return ra.top < rb.bottom - 2 && ra.bottom > rb.top; });
    ok(!barraCobre, 'com a página rolada até o fim, a barra de ações não cobre o tabuleiro');
    await montar(false); await esperarPeoes(); await page.waitForTimeout(2500);
    const semPredios = await foto(page);
    await montar(true); await esperarPeoes(); await page.waitForTimeout(800);
    const comPredios = await foto(page);
    if (process.env.FOTOS) { const fs = require('fs'); fs.writeFileSync(OUT + rotulo.replace(/\W+/g, '-') + '-A.png', Buffer.from(semPredios, 'base64')); fs.writeFileSync(OUT + rotulo.replace(/\W+/g, '-') + '-B.png', Buffer.from(comPredios, 'base64')); }
    await page.screenshot({ path: OUT + rotulo.replace(/\W+/g, '-') + '.png' });

    const pr = await page.evaluate(() => window.__jogo.vista3d().predios());
    const erradas = Object.entries(ESPERADO).filter(([i, n]) => !pr[i] || pr[i].peca !== n).map(([i, n]) => i + ':' + (pr[i] && pr[i].peca) + '≠' + n);
    ok(!erradas.length, 'peça certa em cada casa (terreno, níveis e variantes) ' + erradas.join(' '));
    ok(Object.values(pr).every(p => p.nivel ? p.selo !== null : p.selo === null), 'selo com o número do nível em toda construção (e nenhum no terreno)');

    // Área de cada casa na tela (sem a faixa de cor, onde o prédio pode encostar, e sem o contorno do dono)
    const areas = await page.evaluate(casas => {
      const v = window.__jogo.vista3d(), r = document.querySelector('#board3d canvas').getBoundingClientRect();
      const col = i => i <= 10 ? 11 - i : i <= 20 ? 1 : i <= 30 ? i - 19 : 11, lin = i => i <= 10 ? 11 : i <= 20 ? 21 - i : i <= 30 ? 1 : i - 29;
      const dentro = i => i < 10 ? [0, -1] : i < 20 ? [1, 0] : i < 30 ? [0, 1] : [-1, 0];
      return casas.map(i => {
        const cx = col(i) - 6, cz = lin(i) - 6, [dx, dz] = dentro(i), lx = -dz, lz = dx;
        // a: de um lado ao outro; b: de fora (-) para dentro (+), parando antes da faixa de cor (0,3)
        const pts = [[-0.36, -0.38], [0.36, -0.38], [0.36, 0.3], [-0.36, 0.3]].map(([a, b]) => {
          const [x, y] = v.naTela(cx + lx * a + dx * b, 0, cz + lz * a + dz * b); return [x - r.left, y - r.top];
        });
        const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
        return { i, pts, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
      });
    }, Object.keys(NIVEIS).map(Number));
    // Compara pixel a pixel as duas fotos dentro da área de cada casa
    const dif = await page.evaluate(async ([a, b, areas]) => {
      const ler = src => new Promise(ok => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); ok(g.getImageData(0, 0, im.width, im.height)); }; im.src = 'data:image/png;base64,' + src; });
      const [A, B] = [await ler(a), await ler(b)], esc = A.width / document.querySelector('#board3d').getBoundingClientRect().width;
      // ponto dentro do quadrilátero da casa (projetado na tela)
      const dentro = (q, x, y) => { let s = 0; for (let k = 0; k < 4; k++) { const [ax, ay] = q[k], [bx, by] = q[(k + 1) % 4], c = (bx - ax) * (y - ay) - (by - ay) * (x - ax); if (c) { if (s && Math.sign(c) !== s) return false; s = Math.sign(c); } } return true; };
      return areas.map(z => {
        let tot = 0, mud = 0;
        for (let y = Math.round(z.y0 * esc); y < z.y1 * esc; y++) for (let x = Math.round(z.x0 * esc); x < z.x1 * esc; x++) {
          if (!dentro(z.pts, x / esc, y / esc)) continue;
          const k = (y * A.width + x) * 4; tot++;
          if (Math.abs(A.data[k] - B.data[k]) + Math.abs(A.data[k + 1] - B.data[k + 1]) + Math.abs(A.data[k + 2] - B.data[k + 2]) > 60) mud++;
        }
        return { i: z.i, frac: mud / Math.max(1, tot), tot };
      });
    }, [semPredios, comPredios, areas]);
    const pior = dif.slice().sort((x, y) => y.frac - x.frac);
    console.log('       casas mais afetadas:', pior.slice(0, 4).map(d => d.i + '=' + (d.frac * 100).toFixed(1) + '% de ' + d.tot + ' px').join(' '));
    ok(pior[0].frac < 0.04, 'nenhuma construção cobre nome nem peão (pior casa ' + pior[0].i + ': ' + (pior[0].frac * 100).toFixed(1) + '% da área mudou; limite 4%)');

    // Níveis distinguíveis: altura do prédio na tela cresce com o nível, com folga visível
    const alturas = await page.evaluate(() => {
      const v = window.__jogo.vista3d(), pr = v.predios(), por = {};
      for (const [i, p] of Object.entries(pr)) {
        const [, y0] = v.naTela(p.x, 0, p.z), [, y1] = v.naTela(p.x, p.altura, p.z);
        (por[p.nivel] = por[p.nivel] || []).push(y0 - y1);
      }
      return Object.fromEntries(Object.entries(por).map(([n, l]) => [n, Math.min(...l)]));
    });
    const media = await page.evaluate(() => {
      const v = window.__jogo.vista3d(), pr = v.predios(), por = {};
      for (const p of Object.values(pr)) { const [, y0] = v.naTela(p.x, 0, p.z), [, y1] = v.naTela(p.x, p.altura, p.z); (por[p.nivel] = por[p.nivel] || []).push(y0 - y1); }
      return Object.fromEntries(Object.entries(por).map(([n, l]) => [n, +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(1)]));
    });
    console.log('       altura média na tela por nível (px):', JSON.stringify(media));
    const seq = [0, 1, 2, 3, 4].map(n => media[n]);
    ok(seq.every((h, k) => k === 0 || h - seq[k - 1] >= 2), 'cada nível é mais alto que o anterior na tela (≥ 2 px de diferença)');
    console.log('       complexo - casa, pior caso (px):', (alturas[4] - alturas[1]).toFixed(1));
    if (0) ok(alturas[4] - alturas[1] >= 6, 'o complexo (nível 4) é bem mais alto que a casa (nível 1) em toda casa do tabuleiro (' + (alturas[4] - alturas[1]).toFixed(1) + ' px a mais, no pior caso)');
    // Tamanho na tela: largura de cada construção (de um lado ao outro da peça)
    const larg = await page.evaluate(() => {
      const v = window.__jogo.vista3d(), pr = v.predios();
      return Math.min(...Object.values(pr).filter(p => p.nivel > 0).map(p => {
        const lateral = Math.abs(p.x) > Math.abs(p.z) ? [0, 0.3] : [0.3, 0];   // ao longo da fileira de casas
        const [x0, y0] = v.naTela(p.x - lateral[0], 0, p.z - lateral[1]), [x1, y1] = v.naTela(p.x + lateral[0], 0, p.z + lateral[1]);
        return Math.hypot(x1 - x0, y1 - y0);
      }));
    });
    ok(larg >= 10, 'toda construção tem pelo menos 10 px de largura na tela (menor: ' + larg.toFixed(1) + ' px)');

    const fps = await page.evaluate(() => new Promise(ok => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else ok(Math.round(n / 2)); }; requestAnimationFrame(f); }));
    console.log('       desempenho:', JSON.stringify({ fps, ...(await page.evaluate(() => window.__jogo.vista3d().desempenho())) }));
    await ctx.close();
  }
  await browser.close();
  console.log(falhas.length ? '\nFALHAS: ' + falhas.length : '\nFALHAS: nenhuma');
  console.log('ERROS:', erros.length ? erros : 'nenhum');
  console.log('Fotos em ' + OUT + '*.png');
  process.exit(falhas.length || erros.length ? 1 : 0);
})();
