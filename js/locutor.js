// Locutor do Recife Milionário: falas gravadas com a voz do ElevenLabs (audio/locutor/*.mp3, roteiro em
// studio/locutor/LISTA.md). Uma fala por vez; a mais importante passa na frente e as velhas são descartadas.
// Frases têm 2 versões (nome-1, nome-2) e o jogo sorteia. Volume = o dos efeitos (Sons.volume()).
// Preferência em localStorage 'recife-locutor': { ligado }.
(function () {
  'use strict';
  const CHAVE = 'recife-locutor';
  let ligado = true;
  try { const s = JSON.parse(localStorage.getItem(CHAVE) || 'null'); if (s && s.ligado === false) ligado = false; } catch (e) { /* padrão */ }

  const versao = ((document.currentScript && document.currentScript.src.match(/\?v=([^&]+)/)) || [])[1] || '';
  const PASTA = 'audio/locutor/';
  const FRASES = ['inicio', 'vez', 'dupla', 'partida', 'compra', 'leilao', 'arremate', 'aluguel', 'recebeu', 'obra', 'complexo',
    'hipoteca', 'deubom', 'aperreio', 'preso', 'solto', 'faltou', 'faliu', 'tempo', 'ultima', 'vitoria', 'fim'];
  const PERSONAGENS = ['foliao', 'folia', 'empresario', 'gamer', 'cozinheira', 'executivo', 'estudante', 'construtor'];
  // Nome de cada casa, na ordem do tabuleiro (null = a carta ou a delegacia já têm fala própria)
  const CASAS = ['partida', 'ibura', null, 'jordao', 'iptu', 'metro', 'afogados', null, 'estancia', 'imbiribeira',
    'delegacia', 'arruda', 'energia', 'encruzilhada', 'casaamarela', 'terminal', 'varzea', null, 'torre', 'madalena',
    'folga', 'carmo', null, 'altodase', 'olinda', 'aeroporto', 'aflitos', 'gracas', 'agua', 'jaqueira',
    null, 'recifeantigo', 'portodigital', null, 'marcozero', 'porto', null, 'pina', 'taxaluxo', 'boaviagem'];
  // Importância: a maior interrompe a menor
  const PESO = { vitoria: 5, fim: 5, preso: 4, faliu: 4, faltou: 4, compra: 3, arremate: 3, obra: 3, complexo: 3, deubom: 3, aperreio: 3,
    aluguel: 3, recebeu: 3, vez: 2, dupla: 2, partida: 2, leilao: 2, ultima: 2, solto: 2, hipoteca: 2, tempo: 2, inicio: 1 };
  const VALIDADE = 2500;   // fala esperando na fila há mais que isso já perdeu a hora

  const cache = {}, historico = [];
  let tocando = null, fila = [], ultimaVersao = {};
  const CORTA = 4;          // só vitória, fim, delegacia, falência e faltou dinheiro cortam a fala atual

  function arquivo(nome) {
    if (FRASES.includes(nome)) {   // sorteia a versão, sem repetir a anterior quando der
      const v = ultimaVersao[nome] === 1 ? 2 : ultimaVersao[nome] === 2 ? 1 : 1 + Math.floor(Math.random() * 2);
      ultimaVersao[nome] = v;
      return nome + '-' + v;
    }
    return nome;
  }
  function audio(arq) {
    if (!cache[arq]) { const a = new Audio(PASTA + arq + '.mp3' + (versao ? '?v=' + versao : '')); a.preload = 'auto'; cache[arq] = a; }
    return cache[arq];
  }
  const volume = () => (window.Sons ? window.Sons.volume() : 0.6);

  function tocar(item) {
    const a = audio(item.arq);
    tocando = item;
    a.currentTime = 0;
    a.volume = Math.min(1, Math.max(0, volume()));
    a.onended = a.onerror = () => { if (tocando === item) { tocando = null; proxima(); } };
    const p = a.play();
    if (p && p.catch) p.catch(() => { if (tocando === item) { tocando = null; proxima(); } });   // sem gesto ainda / arquivo ausente
  }
  function proxima() {
    while (fila.length) {
      const f = fila.shift();
      if (performance.now() - f.quando < VALIDADE) { tocar(f); return; }
    }
  }

  // nome: frase ('vez'), 'casa-N' (número da casa), 'vez-<personagem>' ou um arquivo exato
  function falar(nome) {
    let arq = nome, peso = PESO[nome] || 1;
    if (/^casa-\d+$/.test(nome)) { const c = CASAS[+nome.slice(5)]; if (!c) return false; arq = 'casa-' + c; peso = 1; }
    else if (/^vez-/.test(nome)) { if (!PERSONAGENS.includes(nome.slice(4))) return false; peso = 1; }
    else if (!FRASES.includes(nome)) return false;
    else arq = arquivo(nome);
    historico.push(arq); if (historico.length > 80) historico.shift();
    if (!ligado || volume() <= 0) return false;
    const item = { arq, peso, quando: performance.now() };
    if (!tocando) { tocar(item); return true; }
    if (peso >= CORTA && peso > tocando.peso) {   // muito importante: corta a fala atual
      const a = cache[tocando.arq]; tocando = null; if (a) a.pause();
      tocar(item); return true;
    }
    fila.push(item);   // espera a vez; com mais de duas, sai a menos importante (a mais antiga, no empate)
    if (fila.length > 2) { let k = 0; fila.forEach((f, j) => { if (f.peso < fila[k].peso) k = j; }); fila.splice(k, 1); }
    return true;
  }
  // Baixa as frases antes de precisar (as casas e os personagens vêm na hora)
  function preparar() { if (ligado) FRASES.forEach(f => { audio(f + '-1'); audio(f + '-2'); }); }

  window.Locutor = {
    falar, preparar,
    ligado: () => ligado,
    ligar(v) { ligado = !!v; try { localStorage.setItem(CHAVE, JSON.stringify({ ligado })); } catch (e) { /* modo privado */ } if (!ligado) { if (tocando && cache[tocando.arq]) cache[tocando.arq].pause(); tocando = null; fila = []; } },
    historico: () => historico.slice(),
    limparHistorico() { historico.length = 0; },
    arquivos: () => [...FRASES.flatMap(f => [f + '-1', f + '-2']), ...PERSONAGENS.map(p => 'vez-' + p), ...CASAS.filter(Boolean).map(c => 'casa-' + c)],
    falando: () => (tocando ? tocando.arq : null)
  };
})();
