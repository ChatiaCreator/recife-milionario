/*
 * Recife Milionário — tabuleiro 3D (V0.6)
 *
 * Só DESENHA o estado; não conhece as regras. A interface (interface.js) chama:
 *   const vista = await criar(container, opcoes)
 *   vista.desenhar(info)      // sempre que o estado ou a animação mudar
 *   vista.destruir()
 *
 * Peças provisórias são feitas em código. Os arquivos listados em MODELOS
 * substituem as peças provisórias conforme carregam.
 */
import * as THREE from './vendor/three-0.187.min.js';
import { criarDados } from './dados3d.js';

// Modelos 3D opcionais (.glb). Arquivo ausente = peça provisória feita em código.
// Altura de cada peça em "casas" do tabuleiro (1 = largura de uma casa).
const MODELOS = {
  peao: { arquivo: 'models/tokens/mascote.glb', legado: 'modelos/peao.glb', altura: 0.46 },
  casa: { arquivo: 'modelos/casa.glb', altura: 0.28 },       // nível 1 (Casa)
  sobrado: { arquivo: 'modelos/sobrado.glb', altura: 0.36 }, // nível 2 (Sobrado)
  edificio: { arquivo: 'modelos/edificio.glb', altura: 0.55 }, // nível 3 (Edifício)
  complexo: { arquivo: 'modelos/complexo.glb', altura: 0.75 }, // nível 4 (Complexo)
};
const PECA_DO_NIVEL = [null, 'casa', 'sobrado', 'edificio', 'complexo'];

const LADO = 11.4;             // tabuleiro de 11 casas + moldura
const TEX = 2048;              // resolução da textura do tampo
const PPU = TEX / LADO;        // pixels da textura por unidade

// Coluna/linha (1..11) da casa i — mesma conta do tabuleiro 2D
const coluna = i => i <= 10 ? 11 - i : i <= 20 ? 1 : i <= 30 ? i - 19 : 11;
const linha = i => i <= 10 ? 11 : i <= 20 ? 21 - i : i <= 30 ? 1 : i - 29;
const centroCasa = i => new THREE.Vector3(coluna(i) - 6, 0, linha(i) - 6);
// Direção "para dentro" do tabuleiro (lado das faixas de cor e dos prédios)
function paraDentro(i) {
  if (i % 10 === 0) return new THREE.Vector3(-Math.sign(coluna(i) - 6), 0, -Math.sign(linha(i) - 6)).normalize();
  if (i < 10) return new THREE.Vector3(0, 0, -1);
  if (i < 20) return new THREE.Vector3(1, 0, 0);
  if (i < 30) return new THREE.Vector3(0, 0, 1);
  return new THREE.Vector3(-1, 0, 0);
}
// Rotação do texto de cada lado, para ler de fora para dentro
const giroTexto = i => i <= 10 ? 0 : i <= 20 ? Math.PI / 2 : i <= 30 ? Math.PI : -Math.PI / 2;

function carregarImagem(src) {
  return new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });
}

export function criar(container, op) {
  const { NOMES, PROPS, CORES_GRUPO, ARTE, EMOJI, SIMBOLO, rotulo, aoTocarCasa, aoPerderContexto = () => {} } = op;
  let assinaturaTex = '', ultimo = null, vivo = true, precisaRenderizar = true;
  const movimentoReduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Cena ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const dispositivoMovel = matchMedia('(pointer: coarse)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, dispositivoMovel ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'board3d-canvas';
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
  container.append(renderer.domElement);

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 12.2, 8.4);

  cena.add(new THREE.HemisphereLight(0xfff6e0, 0x284860, 1.6));
  const sol = new THREE.DirectionalLight(0xffffff, 2.2);
  sol.position.set(-6, 14, 8); sol.castShadow = true;
  sol.shadow.mapSize.setScalar(dispositivoMovel ? 512 : 1024);
  Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 });
  sol.shadow.bias = -0.0008;
  cena.add(sol);

  const { OrbitControls } = THREE;
  const controles = new OrbitControls(camera, renderer.domElement);
  Object.assign(controles, { enableDamping: true, enablePan: false, minDistance: 6, maxDistance: 24, maxPolarAngle: 1.2, minPolarAngle: 0.15 });
  controles.target.set(0, 0, 0.45); controles.update();

  // ---------- Tampo do tabuleiro (textura desenhada num canvas 2D) ----------
  const tela = document.createElement('canvas'); tela.width = tela.height = TEX;
  const ctx = tela.getContext('2d');
  const textura = new THREE.CanvasTexture(tela);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const madeira = new THREE.MeshStandardMaterial({ color: 0x9b6525, roughness: 0.7 });
  const tampo = new THREE.Mesh(new THREE.BoxGeometry(LADO, 0.3, LADO),
    [madeira, madeira, new THREE.MeshStandardMaterial({ map: textura, roughness: 0.85 }), madeira, madeira, madeira]);
  tampo.position.y = -0.15; tampo.receiveShadow = true;
  cena.add(tampo);

  const imagens = {};
  const pendentes = [['cidade', 'img/cidade.webp'], ['logo', 'img/logo.webp'], ...Object.entries(ARTE)];
  Promise.all(pendentes.map(async ([k, src]) => { imagens[k] = await carregarImagem(src); }))
    .then(() => { if (vivo && ultimo) { assinaturaTex = ''; desenhar(ultimo); } });

  function quebrar(texto, largura) {
    const palavras = texto.replace(/­/g, '').split(' '), linhas = [];
    let atual = '';
    for (const p of palavras) {
      const t = atual ? atual + ' ' + p : p;
      if (ctx.measureText(t).width <= largura || !atual) atual = t; else { linhas.push(atual); atual = p; }
    }
    if (atual) linhas.push(atual);
    return linhas;
  }

  function pintarTampo(info) {
    const s = PPU;
    ctx.fillStyle = '#c99a45'; ctx.fillRect(0, 0, TEX, TEX);
    // Centro: cidade + logo
    const c0 = (0.2 + 1) * s, cl = 9 * s;
    if (imagens.cidade) {
      const im = imagens.cidade, esc = Math.max(cl / im.width, cl / im.height);
      ctx.save(); ctx.beginPath(); ctx.rect(c0, c0, cl, cl); ctx.clip();
      ctx.drawImage(im, c0 + (cl - im.width * esc) / 2, c0 + (cl - im.height * esc) / 2, im.width * esc, im.height * esc);
      ctx.fillStyle = '#052c4340'; ctx.fillRect(c0, c0, cl, cl); ctx.restore();
    } else { ctx.fillStyle = '#1c5a7a'; ctx.fillRect(c0, c0, cl, cl); }
    if (imagens.logo) {
      const im = imagens.logo, w = cl * 0.55, h = w * im.height / im.width;
      ctx.drawImage(im, c0 + (cl - w) / 2, c0 + cl * 0.08, w, h);
    }
    // Casas
    NOMES.forEach((nome, i) => {
      const cx = (coluna(i) - 0.5 + 0.2) * s, cy = (linha(i) - 0.5 + 0.2) * s, m = s * 0.48;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(giroTexto(i));
      ctx.fillStyle = '#fbf0d6'; ctx.fillRect(-m, -m, 2 * m, 2 * m);
      const p = PROPS[i];
      let topo = -m + 6;
      if (p && i % 10) {
        ctx.fillStyle = CORES_GRUPO[p.group]; ctx.fillRect(-m, -m, 2 * m, s * 0.17); topo = -m + s * 0.2;
        if (!ARTE[i] && EMOJI[i]) {
          const g = ctx.createLinearGradient(0, -m, 0, m); g.addColorStop(0.35, '#fbf0d600'); g.addColorStop(1, CORES_GRUPO[p.group] + '66');
          ctx.fillStyle = g; ctx.fillRect(-m, -m + s * 0.17, 2 * m, 2 * m - s * 0.17);
        }
      }
      if (info.eventoGrupo !== null && p && p.group === info.eventoGrupo) { ctx.fillStyle = '#ffd54a55'; ctx.fillRect(-m, -m, 2 * m, 2 * m); }
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = '#142e40';
      // Nome
      let fonte = 21; ctx.font = '800 ' + fonte + 'px system-ui,sans-serif';
      let linhas = quebrar(rotulo(i), 2 * m - 10);
      while ((linhas.length > 3 || linhas.some(l => ctx.measureText(l).width > 2 * m - 6)) && fonte > 13) {
        fonte--; ctx.font = '800 ' + fonte + 'px system-ui,sans-serif'; linhas = quebrar(rotulo(i), 2 * m - 10);
      }
      linhas.forEach((l, k) => ctx.fillText(l, 0, topo + k * fonte * 1.05));
      let y = topo + linhas.length * fonte * 1.05 + 4;
      // Ilustração, emoji ou símbolo
      const im = imagens[i];
      const fim = p ? m - 30 : m - 6;
      if (im) {
        const h = Math.max(20, fim - y - 4), w = 2 * m - 12, esc = Math.max(w / im.width, h / im.height);
        ctx.save(); ctx.beginPath(); ctx.rect(-w / 2, y, w, h); ctx.clip();
        ctx.drawImage(im, -im.width * esc / 2, y + (h - im.height * esc) / 2, im.width * esc, im.height * esc); ctx.restore();
      } else if (EMOJI[i] || SIMBOLO[i]) {
        const tam = Math.min(52, Math.max(24, fim - y - 4));
        ctx.font = tam + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
        ctx.textBaseline = 'middle'; ctx.fillText(EMOJI[i] || SIMBOLO[i], 0, (y + fim) / 2); ctx.textBaseline = 'top';
      }
      // Preço / situação
      if (p) {
        ctx.font = '700 19px system-ui,sans-serif'; ctx.fillStyle = '#4c4a38';
        ctx.fillText(info.mortgages[i] ? 'Hipoteca' : p.price + ' mil', 0, m - 26);
      }
      if (info.mortgages[i]) { ctx.fillStyle = '#33333366'; ctx.fillRect(-m, -m, 2 * m, 2 * m); }
      const dono = info.owners[i];
      if (dono !== undefined) { ctx.strokeStyle = info.cores[dono]; ctx.lineWidth = 9; ctx.strokeRect(-m + 4.5, -m + 4.5, 2 * m - 9, 2 * m - 9); }
      ctx.restore();
    });
    textura.needsUpdate = true;
  }

  // ---------- Destaques sobre as casas ----------
  function placa(cor, opacidade) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.96), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: opacidade, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.visible = false; cena.add(m); return m;
  }
  const destaqueAtual = placa(0xffca28, 0.45);
  const trilhaPlacas = Array.from({ length: 12 }, () => placa(0x7fd99a, 0.35));
  const moldura = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(3, 3, 58, 58);
    const t = new THREE.CanvasTexture(c);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.98), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.visible = false; cena.add(m); return m;
  })();

  // ---------- Modelos 3D (Meshy) ou peças provisórias ----------
  const modelos = {};
  const carregador = new THREE.GLTFLoader();
  const sombra = o => { o.traverse(x => { if (x.isMesh) x.castShadow = true; }); return o; };

  function liberarRecursos(objetos) {
    const geometrias = new Set(), materiais = new Set(), texturas = new Set(), imagens = new Set();
    for (const objeto of objetos) objeto.traverse(o => {
      if (!o.isMesh) return;
      geometrias.add(o.geometry);
      for (const mat of [o.material].flat()) {
        materiais.add(mat);
        for (const valor of Object.values(mat)) if (valor?.isTexture) texturas.add(valor);
      }
    });
    geometrias.forEach(g => g.dispose());
    materiais.forEach(m => m.dispose());
    texturas.forEach(t => {
      t.dispose();
      if (t.image?.close) imagens.add(t.image);
    });
    imagens.forEach(imagem => imagem.close());
  }

  async function carregarModelo(nome, cfg) {
    for (const arquivo of [cfg.arquivo, cfg.legado].filter(Boolean)) {
      if (!vivo) return;
      let gltf;
      try { gltf = await carregador.loadAsync(arquivo); }
      catch (e) { continue; }
      const obj = gltf.scene;
      if (!vivo) { liberarRecursos(gltf.scenes); return; }
      const caixa = new THREE.Box3().setFromObject(obj), tam = caixa.getSize(new THREE.Vector3());
      if (!(tam.y > 0)) { liberarRecursos(gltf.scenes); continue; }
      const escala = nome === 'peao'
        ? Math.min(cfg.altura / tam.y, 0.19 / Math.max(tam.x, tam.z))
        : cfg.altura / tam.y;
      const c = caixa.getCenter(new THREE.Vector3());
      const suporte = new THREE.Group().add(obj);
      suporte.position.set(-c.x * escala, -caixa.min.y * escala, -c.z * escala);
      suporte.scale.setScalar(escala);
      modelos[nome] = { modelo: sombra(new THREE.Group().add(suporte)), cenas: gltf.scenes };
      if (nome === 'peao') {
        for (const pe of peoes) pe.corpo.clear().add(criarCorpoPeao());
      } else {
        for (const [i, predio] of Object.entries(predios)) {
          if (PECA_DO_NIVEL[predio.nivel] !== nome) continue;
          cena.remove(predio.peca);
          delete predios[i];
        }
      }
      if (ultimo) desenhar(ultimo);
      return;
    }
  }

  const perfilPeao = [[0, 0], [0.08, 0], [0.08, 0.025], [0.05, 0.06], [0.035, 0.18],
    [0.06, 0.22], [0.06, 0.24], [0, 0.25]].map(([x, y]) => new THREE.Vector2(x, y));
  const geoCorpo = new THREE.LatheGeometry(perfilPeao, 16);
  const geoCabeca = new THREE.SphereGeometry(0.065, 16, 12);
  const matPeao = new THREE.MeshStandardMaterial({ color: 0xffebc7, roughness: 0.35 });
  const provisoria = new THREE.Group();
  const cabeca = new THREE.Mesh(geoCabeca, matPeao);
  cabeca.position.y = 0.30;
  provisoria.add(new THREE.Mesh(geoCorpo, matPeao), cabeca);
  sombra(provisoria);
  const criarCorpoPeao = () => (modelos.peao?.modelo || provisoria).clone(true);
  const geoBase = new THREE.CylinderGeometry(0.092, 0.103, 0.045, 24);
  const geoAnel = new THREE.RingGeometry(0.105, 0.127, 32);
  const matAnel = new THREE.MeshBasicMaterial({ color: 0xffd34e, side: THREE.DoubleSide });

  const paredes = new THREE.MeshStandardMaterial({ color: 0xfff4dc, roughness: 0.8 });
  const vidro = new THREE.MeshStandardMaterial({ color: 0x8fc8e8, roughness: 0.2, metalness: 0.3 });
  function casinha(cor, l = 0.2) {
    const g = new THREE.Group();
    const corpo = new THREE.Mesh(new THREE.BoxGeometry(l, l * 0.8, l), paredes); corpo.position.y = l * 0.4; g.add(corpo);
    const telhado = new THREE.Mesh(new THREE.ConeGeometry(l * 0.78, l * 0.55, 4), new THREE.MeshStandardMaterial({ color: cor, roughness: 0.6 }));
    telhado.position.y = l * 0.8 + l * 0.27; telhado.rotation.y = Math.PI / 4; g.add(telhado);
    return g;
  }
  function torre(cor, a) {
    const g = new THREE.Group();
    const corpo = new THREE.Mesh(new THREE.BoxGeometry(0.26, a, 0.26), vidro); corpo.position.y = a / 2; g.add(corpo);
    const topo = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.3), new THREE.MeshStandardMaterial({ color: cor })); topo.position.y = a + 0.025; g.add(topo);
    return g;
  }
  const prediosProvisorios = new Map();
  function pecaNivel(nivel, cor) {
    const nome = PECA_DO_NIVEL[nivel];
    if (modelos[nome]) return modelos[nome].modelo.clone(true);
    const chave = nivel + ':' + cor;
    if (prediosProvisorios.has(chave)) return prediosProvisorios.get(chave).clone(true);
    const g = new THREE.Group();
    if (nivel === 1) g.add(casinha(cor));
    else if (nivel === 2) { const a = casinha(cor), b = casinha(cor); a.position.x = -0.15; b.position.x = 0.15; g.add(a, b); }
    else if (nivel === 3) g.add(torre(cor, 0.5));
    else if (nivel === 4) { const t = torre(cor, 0.7), a = casinha(cor, 0.16), b = casinha(cor, 0.16); a.position.x = -0.27; b.position.x = 0.27; g.add(t, a, b); }
    prediosProvisorios.set(chave, sombra(g));
    return g.clone(true);
  }

  // ---------- Dados ----------
  const dados = criarDados(cena, movimentoReduzido);

  // ---------- Estado visual ----------
  const peoes = [];
  const predios = {};        // casa -> {nivel, dono, peca}

  function posicaoPeao(info, j) {
    const i = info.jogadores[j].pos;
    const juntos = info.jogadores.map((p, k) => k).filter(k => !info.jogadores[k].dead && info.jogadores[k].pos === i);
    const n = juntos.length, k = juntos.indexOf(j);
    const dentro = paraDentro(i), lado = new THREE.Vector3(-dentro.z, 0, dentro.x);
    const base = centroCasa(i).addScaledVector(dentro, i % 10 ? -0.12 : 0);
    if (n > 1) {
      const colunas = Math.min(n, n > 4 ? 4 : 2), lin = Math.floor(k / colunas), col = k % colunas;
      base.addScaledVector(lado, (col - (colunas - 1) / 2) * 0.24).addScaledVector(dentro, (lin - (Math.ceil(n / colunas) - 1) / 2) * 0.24);
    }
    return base;
  }

  function desenhar(info) {
    ultimo = info;
    const ass = JSON.stringify([info.owners, info.mortgages, info.eventoGrupo, info.cores]);
    if (ass !== assinaturaTex) { assinaturaTex = ass; pintarTampo(info); }

    precisaRenderizar = true;
    const agora = performance.now();

    // Peões
    info.jogadores.forEach((p, j) => {
      if (!peoes[j]) {
        const corpo = new THREE.Group().add(criarCorpoPeao());
        corpo.position.y = 0.045;
        const base = new THREE.Mesh(geoBase, new THREE.MeshStandardMaterial({
          color: info.cores[j], roughness: 0.29, metalness: 0.08,
        }));
        base.castShadow = true;
        base.position.y = 0.0225;
        const anel = new THREE.Mesh(geoAnel, matAnel);
        anel.rotation.x = -Math.PI / 2;
        anel.position.y = 0.006;
        const g = new THREE.Group().add(corpo, base, anel);
        const pos = posicaoPeao(info, j);
        g.position.copy(pos);
        cena.add(g);
        peoes[j] = { g, anel, corpo, casa: p.pos, de: pos.clone(), para: pos.clone(), t0: null, giroDe: 0, giroPara: 0, altura: 0 };
      }
      const pe = peoes[j];
      pe.g.visible = !p.dead;
      pe.anel.visible = j === info.vez;
      if (p.dead) return;
      const alvo = posicaoPeao(info, j);
      if (alvo.equals(pe.para)) return;
      const andou = p.pos !== pe.casa;
      const de = pe.g.position;
      pe.de.copy(de);
      pe.para.copy(alvo);
      pe.giroDe = pe.g.rotation.y;
      if (andou) {
        const direcao = Math.atan2(alvo.x - de.x, alvo.z - de.z);
        const diferenca = direcao - pe.giroDe;
        pe.giroPara = pe.giroDe + Math.atan2(Math.sin(diferenca), Math.cos(diferenca));
      }
      pe.altura = andou ? 0.19 : 0;
      pe.casa = p.pos;
      pe.t0 = agora;
    });

    // Prédios
    for (let i = 0; i < 40; i++) {
      const nivel = info.levels[i] || 0, dono = info.owners[i], atual = predios[i];
      if (atual && atual.nivel === nivel && atual.dono === dono) continue;
      if (atual) { cena.remove(atual.peca); delete predios[i]; }
      if (!nivel || dono === undefined) continue;
      const peca = pecaNivel(nivel, info.cores[dono]);
      const dentro = paraDentro(i);
      peca.position.copy(centroCasa(i)).addScaledVector(dentro, 0.3);
      peca.rotation.y = Math.atan2(dentro.x, dentro.z);
      cena.add(peca); predios[i] = { nivel, dono, peca };
    }

    // Destaques
    const pos = (m, i) => { m.position.copy(centroCasa(i)); m.position.y = 0.004; m.visible = true; };
    pos(destaqueAtual, info.atual);
    trilhaPlacas.forEach((m, k) => { const i = info.trilha[info.trilha.length - 1 - k]; if (i === undefined || i === info.atual) m.visible = false; else pos(m, i); });
    pos(moldura, info.selecionado); moldura.position.y = 0.006;

    dados.sincronizar(info.dados, info.rolando, info.rapido, agora);
  }

  // ---------- Toque numa casa ----------
  const raio = new THREE.Raycaster(), ponteiro = new THREE.Vector2();
  let inicioToque = null;
  const aoBaixar = e => { inicioToque = [e.clientX, e.clientY]; };
  const aoSoltar = e => {
    if (!inicioToque || Math.hypot(e.clientX - inicioToque[0], e.clientY - inicioToque[1]) > 8) return;
    const r = renderer.domElement.getBoundingClientRect();
    ponteiro.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    raio.setFromCamera(ponteiro, camera);
    const hit = raio.intersectObject(tampo)[0];
    if (!hit) return;
    const col = Math.round(hit.point.x + 6), lin = Math.round(hit.point.z + 6);
    const i = NOMES.findIndex((_, k) => coluna(k) === col && linha(k) === lin);
    if (i >= 0) aoTocarCasa(i);
  };
  renderer.domElement.addEventListener('pointerdown', aoBaixar);
  renderer.domElement.addEventListener('pointerup', aoSoltar);
  const perdeuContexto = () => aoPerderContexto();
  renderer.domElement.addEventListener('webglcontextlost', perdeuContexto);
  controles.addEventListener('change', () => { precisaRenderizar = true; });

  // ---------- Tamanho e laço de desenho ----------
  const ajustar = () => {
    const w = container.clientWidth || 300, h = container.clientHeight || w;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (!enquadrado) enquadrar();
    precisaRenderizar = true;
  };
  // Afasta ou aproxima a câmera até os 4 cantos do tabuleiro caberem na tela (só na primeira vez)
  let enquadrado = false;
  function enquadrar() {
    const dir = camera.position.clone().sub(controles.target).normalize();
    const cantos = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => new THREE.Vector3(x * LADO / 2, 0, z * LADO / 2));
    let lo = 5, hi = 40;
    for (let k = 0; k < 24; k++) {
      const d = (lo + hi) / 2;
      camera.position.copy(controles.target).addScaledVector(dir, d); camera.lookAt(controles.target); camera.updateMatrixWorld();
      const cabe = cantos.every(c => { const p = c.clone().project(camera); return Math.abs(p.x) <= 0.96 && Math.abs(p.y) <= 0.94; });
      if (cabe) hi = d; else lo = d;
    }
    controles.maxDistance = Math.max(24, hi);
    camera.position.copy(controles.target).addScaledVector(dir, hi);
    controles.update();
    enquadrado = container.clientWidth > 0;
  }
  const observador = new ResizeObserver(ajustar); observador.observe(container); ajustar();

  let quadro = 0;
  function laco(agora) {
    quadro = requestAnimationFrame(laco);
    if (document.hidden) return;
    controles.update();
    const duracao = movimentoReduzido ? 1 : ultimo?.rapido ? 43 : 134;
    for (const pe of peoes) {
      if (pe.t0 === null || !pe.g.visible) continue;
      const t = Math.max(0, Math.min(1, (agora - pe.t0) / duracao));
      const suave = t * t * (3 - 2 * t);
      pe.g.position.lerpVectors(pe.de, pe.para, suave);
      if (!movimentoReduzido && t < 1) pe.g.position.y += Math.sin(Math.PI * t) * pe.altura;
      pe.g.rotation.y = pe.giroDe + (pe.giroPara - pe.giroDe) * suave;
      if (t === 1) pe.t0 = null;
      precisaRenderizar = true;
    }
    if (dados.animar(agora)) precisaRenderizar = true;
    if (precisaRenderizar) {
      renderer.render(cena, camera);
      precisaRenderizar = false;
    }
  }
  quadro = requestAnimationFrame(laco);

  for (const [nome, cfg] of Object.entries(MODELOS)) carregarModelo(nome, cfg);

  return {
    desenhar,
    modelosCarregados: () => Object.keys(modelos),
    destruir() {
      vivo = false; cancelAnimationFrame(quadro); observador.disconnect(); controles.dispose();
      renderer.domElement.removeEventListener('pointerdown', aoBaixar);
      renderer.domElement.removeEventListener('pointerup', aoSoltar);
      renderer.domElement.removeEventListener('webglcontextlost', perdeuContexto);
      liberarRecursos([cena, provisoria, ...prediosProvisorios.values(),
        ...Object.values(modelos).flatMap(({ cenas }) => cenas)]);
      geoBase.dispose(); geoAnel.dispose(); matAnel.dispose();
      paredes.dispose(); vidro.dispose();
      renderer.dispose();
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
