// Efeitos sonoros do Recife Milionário.
// Todos os sons são sintetizados na hora (Web Audio): nenhum arquivo, nenhuma licença.
// O navegador só deixa tocar som depois do primeiro toque/clique/tecla; antes disso tocar() não faz barulho.
// Preferência guardada em localStorage 'recife-som': { ligado, volume (0 a 1) }.
(function () {
  'use strict';
  const CHAVE = 'recife-som';
  const PADRAO = { ligado: true, volume: 0.6 };
  let cfg = Object.assign({}, PADRAO);
  try { const s = JSON.parse(localStorage.getItem(CHAVE) || 'null'); if (s && typeof s === 'object') cfg = { ligado: s.ligado !== false, volume: limitar(+s.volume) }; } catch (e) { /* preferência corrompida: usa o padrão */ }

  function limitar(v) { return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : PADRAO.volume; }
  function guardar() { try { localStorage.setItem(CHAVE, JSON.stringify(cfg)); } catch (e) { /* modo privado */ } }

  let ctx = null, mestre = null;
  const historico = [];      // últimos sons pedidos (para os testes; não guarda nada fora da página)
  const ultimo = {};         // nome → hora do último toque (evita amontoar o mesmo som)

  function contexto() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
      mestre = ctx.createGain();
      mestre.connect(ctx.destination);
      aplicarVolume();
    }
    return ctx;
  }
  function aplicarVolume() { if (mestre) mestre.gain.value = cfg.ligado ? cfg.volume * cfg.volume : 0; }   // curva quadrada: o meio do controle soa como "meio"

  // Primeiro gesto do jogador destrava o áudio
  function destravar() {
    const c = contexto();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, destravar, { capture: true, passive: true }));

  // ---------- Peças básicas ----------
  // Nota com envelope curto (ataque rápido, queda exponencial)
  function nota(freq, ini, dur, op) {
    op = op || {};
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + ini;
    o.type = op.tipo || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (op.ate) o.frequency.exponentialRampToValueAtTime(op.ate, t + dur);
    const vol = op.vol || 0.25;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.012, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(mestre);
    o.start(t); o.stop(t + dur + 0.02);
  }
  // Ruído filtrado (dados batendo, poeira de obra, papel da carta)
  let buf = null;
  function ruido(ini, dur, op) {
    op = op || {};
    if (!buf) {
      buf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + ini;
    s.buffer = buf;
    f.type = op.filtro || 'bandpass'; f.frequency.value = op.freq || 1800; f.Q.value = op.q || 1;
    g.gain.setValueAtTime(op.vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(mestre);
    s.start(t, Math.random() * 0.3); s.stop(t + dur + 0.02);
  }

  // ---------- Catálogo ----------
  const SONS = {
    // Dados chacoalhando e batendo na mesa
    dado() {
      for (let k = 0; k < 6; k++) ruido(k * 0.07 + Math.random() * 0.02, 0.05, { freq: 2500 + Math.random() * 1500, q: 3, vol: 0.18 });
      ruido(0.48, 0.09, { freq: 900, q: 2, vol: 0.28 });
      ruido(0.62, 0.06, { freq: 1200, q: 2, vol: 0.16 });
    },
    // Um passo do peão: toque curto de madeira
    passo() { nota(520 + Math.random() * 60, 0, 0.06, { tipo: 'triangle', vol: 0.12 }); },
    // Dinheiro entrando (para você ou para alguém)
    moeda() { nota(1318, 0, 0.09, { tipo: 'square', vol: 0.06 }); nota(1976, 0.07, 0.22, { tipo: 'square', vol: 0.06 }); },
    // Pagar aluguel/taxa: duas notas descendo
    pagar() { nota(660, 0, 0.12, { tipo: 'triangle', vol: 0.16 }); nota(440, 0.1, 0.2, { tipo: 'triangle', vol: 0.16 }); },
    // Compra ou arremate: acorde subindo
    compra() { [523, 659, 784].forEach((f, k) => nota(f, k * 0.07, 0.28, { tipo: 'triangle', vol: 0.15 })); nota(1047, 0.21, 0.35, { vol: 0.12 }); },
    // Obra: marteladas e poeira
    obra() {
      [0, 0.13, 0.26].forEach(t => { nota(180, t, 0.08, { tipo: 'square', vol: 0.09, ate: 90 }); ruido(t, 0.07, { freq: 3000, q: 1.5, vol: 0.12 }); });
      nota(880, 0.4, 0.3, { vol: 0.1 });
    },
    // Hipoteca: nota grave e seca
    hipoteca() { nota(330, 0, 0.18, { tipo: 'triangle', vol: 0.15 }); nota(247, 0.12, 0.3, { tipo: 'triangle', vol: 0.15 }); },
    // Sua vez: duas notas claras
    vez() { nota(784, 0, 0.16, { vol: 0.2 }); nota(1175, 0.12, 0.3, { vol: 0.2 }); },
    // Carta Deu Bom: papel + arpejo alegre
    carta() { ruido(0, 0.12, { filtro: 'highpass', freq: 4000, vol: 0.1 }); [659, 831, 988, 1319].forEach((f, k) => nota(f, 0.08 + k * 0.06, 0.2, { vol: 0.12 })); },
    // Carta Deu Aperreio: papel + notas caindo
    reves() { ruido(0, 0.12, { filtro: 'highpass', freq: 4000, vol: 0.1 }); [494, 415, 349].forEach((f, k) => nota(f, 0.08 + k * 0.1, 0.22, { tipo: 'triangle', vol: 0.14 })); },
    // Delegacia: sirene curta
    preso() { nota(700, 0, 0.25, { tipo: 'sawtooth', vol: 0.05, ate: 1000 }); nota(1000, 0.25, 0.25, { tipo: 'sawtooth', vol: 0.05, ate: 700 }); nota(700, 0.5, 0.25, { tipo: 'sawtooth', vol: 0.05, ate: 1000 }); },
    // Vitória: fanfarra
    vitoria() {
      const m = [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36], [784, 0.54], [1047, 0.66]];
      m.forEach(([f, t]) => { nota(f, t, 0.3, { tipo: 'triangle', vol: 0.16 }); nota(f / 2, t, 0.3, { vol: 0.08 }); });
      nota(1319, 0.8, 0.8, { vol: 0.14 });
    },
    // Faltou dinheiro / falência
    alerta() { nota(220, 0, 0.18, { tipo: 'square', vol: 0.07 }); nota(220, 0.24, 0.3, { tipo: 'square', vol: 0.07 }); }
  };
  const INTERVALO = { passo: 40, moeda: 120 };   // ms mínimos entre dois toques iguais

  function tocar(nome) {
    if (!SONS[nome]) return false;
    const agora = performance.now();
    if (ultimo[nome] && agora - ultimo[nome] < (INTERVALO[nome] || 60)) return false;
    ultimo[nome] = agora;
    historico.push(nome); if (historico.length > 80) historico.shift();
    if (!cfg.ligado || cfg.volume <= 0) return false;
    const c = contexto();
    if (!c || c.state !== 'running') return false;
    try { SONS[nome](); return true; } catch (e) { return false; }
  }

  window.Sons = {
    tocar,
    nomes: () => Object.keys(SONS),
    ligado: () => cfg.ligado,
    volume: () => cfg.volume,
    ligar(v) { cfg.ligado = !!v; aplicarVolume(); guardar(); if (cfg.ligado) destravar(); },
    definirVolume(v) { cfg.volume = limitar(+v); aplicarVolume(); guardar(); },
    historico: () => historico.slice(),
    limparHistorico() { historico.length = 0; Object.keys(ultimo).forEach(k => delete ultimo[k]); },
    estado: () => (ctx ? ctx.state : 'sem-contexto')
  };
})();
