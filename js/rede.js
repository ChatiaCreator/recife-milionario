/*
 * Recife Milionário — conexão entre celulares (V0.5)
 *
 * Usa PeerJS (js/vendor/peerjs.min.js): os aparelhos se conectam direto um no outro.
 * O servidor público do PeerJS só serve para eles se encontrarem pelo código da sala.
 *
 * Quem cria a sala é o ANFITRIÃO: o celular dele roda as regras (regras.js), sorteia
 * os dados e manda o estado da partida para todos. Os CONVIDADOS só enviam ações.
 *
 * Este arquivo não sabe nada do jogo: só abre salas, conecta e entrega mensagens.
 */
(function (root) {
  'use strict';
  const PREFIXO = 'recife-milionario-v05-';
  const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem 0/O e 1/I para não confundir
  // Sinal de vida: o aviso de "conexão fechada" do navegador nem sempre chega quando
  // o outro aparelho some de repente (app fechado, sinal caiu). Então cada lado manda
  // um ping a cada PING ms e considera o outro desconectado após SILENCIO ms calado.
  const PING = 3000, SILENCIO = 10000;

  function gerarCodigo() {
    let c = '';
    const n = new Uint32Array(5);
    (root.crypto || {}).getRandomValues ? root.crypto.getRandomValues(n) : n.forEach((_, i) => { n[i] = Math.random() * 1e9; });
    n.forEach(v => { c += LETRAS[v % LETRAS.length]; });
    return c;
  }
  const limparCodigo = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

  // ---------- Anfitrião ----------
  // eventos: pronto(codigo), conectou(conn), mensagem(conn, msg), saiu(conn), erro(tipo)
  function criarSala(codigo, eventos) {
    const peer = new root.Peer(PREFIXO + codigo, { debug: 0 });
    let fechado = false;
    peer.on('open', () => eventos.pronto(codigo));
    const conexoes = new Set();
    peer.on('connection', conn => {
      let avisouSaida = false;
      const saiu = () => {
        if (avisouSaida) return;
        avisouSaida = true; conexoes.delete(conn);
        try { conn.close(); } catch (e) { }
        eventos.saiu(conn);
      };
      conn.saiu = saiu; conn.ultimo = Date.now();
      conn.on('open', () => { conn.ultimo = Date.now(); conexoes.add(conn); eventos.conectou(conn); });
      conn.on('data', msg => { conn.ultimo = Date.now(); if (msg && msg.t === 'ping') return; eventos.mensagem(conn, msg); });
      conn.on('close', saiu);
      conn.on('error', saiu);
    });
    const vigia = setInterval(() => {
      const agora = Date.now();
      conexoes.forEach(conn => {
        if (agora - conn.ultimo > SILENCIO) conn.saiu();
        else if (conn.open) { try { conn.send({ t: 'ping' }); } catch (e) { } }
      });
    }, PING);
    // Perdeu o servidor de encontro: as conexões abertas continuam; tenta voltar para aceitar novas.
    peer.on('disconnected', () => { setTimeout(() => { if (!fechado && !peer.destroyed) peer.reconnect(); }, 2000); });
    peer.on('error', e => {
      if (e.type === 'unavailable-id') eventos.erro('codigo-em-uso');
      else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) eventos.erro('rede');
    });
    return {
      enviar(conn, msg) { if (conn && conn.open) { try { conn.send(msg); } catch (e) { } } },
      fechar() { fechado = true; clearInterval(vigia); peer.destroy(); }
    };
  }

  // ---------- Convidado ----------
  // eventos: abriu(), mensagem(msg), caiu(), erro(tipo)
  // Tenta reconectar sozinho a cada 3 s se a conexão cair.
  function entrarSala(codigo, eventos) {
    let peer = null, conn = null, parado = false, jaConectou = false, timer = null, limite = null, ultimo = 0;

    function tentarDeNovo() {
      clearTimeout(timer);
      if (!parado) timer = setTimeout(conectar, 3000);
    }

    function falhou(tipo) {
      if (jaConectou) { tentarDeNovo(); return; }
      parado = true; clearTimeout(limite);
      eventos.erro(tipo);
    }

    function abrirConexao() {
      if (parado) return;
      conn = peer.connect(PREFIXO + codigo, { reliable: true, serialization: 'json' });
      clearTimeout(limite);
      // Se em 20 s não abrir, provavelmente a rede de um dos aparelhos bloqueia conexão direta
      limite = setTimeout(() => { if (!conn.open) { try { conn.close(); } catch (e) { } falhou('sem-conexao'); } }, 20000);
      const esta = conn;
      let caiu = false;
      esta.derrubar = () => {
        if (caiu || esta !== conn) return;
        caiu = true;
        try { esta.close(); } catch (e) { }
        if (!parado) { eventos.caiu(); tentarDeNovo(); }
      };
      esta.on('open', () => { clearTimeout(limite); jaConectou = true; ultimo = Date.now(); eventos.abriu(); });
      esta.on('data', msg => { ultimo = Date.now(); if (msg && msg.t === 'ping') return; eventos.mensagem(msg); });
      esta.on('close', esta.derrubar);
      esta.on('error', () => { });
    }

    function conectar() {
      if (parado) return;
      if (peer && !peer.destroyed && peer.open) { abrirConexao(); return; }
      if (peer) { try { peer.destroy(); } catch (e) { } }
      peer = new root.Peer({ debug: 0 });
      peer.on('open', abrirConexao);
      peer.on('disconnected', () => { if (!parado && !peer.destroyed) peer.reconnect(); });
      peer.on('error', e => {
        if (e.type === 'peer-unavailable') falhou('sala-nao-encontrada');
        else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) falhou('rede');
      });
    }

    const vigia = setInterval(() => {
      if (parado || !conn || !conn.open) return;
      if (Date.now() - ultimo > SILENCIO) conn.derrubar();
      else { try { conn.send({ t: 'ping' }); } catch (e) { } }
    }, PING);
    // Ao fechar a aba, avisa o anfitrião na hora em vez de esperar o silêncio
    root.addEventListener('pagehide', () => { if (conn && conn.open) { try { conn.close(); } catch (e) { } } });

    conectar();
    return {
      enviar(msg) { if (conn && conn.open) { try { conn.send(msg); return true; } catch (e) { } } return false; },
      fechar() { parado = true; clearInterval(vigia); clearTimeout(timer); clearTimeout(limite); if (peer) peer.destroy(); }
    };
  }

  root.Rede = { gerarCodigo, limparCodigo, criarSala, entrarSala };
})(window);
