/*
 * Recife Milionário — tabuleiro 3D (V0.6)
 *
 * Só DESENHA o estado; não conhece as regras. A interface (interface.js) chama:
 *   const vista = await criar(container, opcoes)
 *   vista.desenhar(info)      // sempre que o estado ou a animação mudar
 *   vista.destruir()
 *
 * Peças provisórias são feitas em código. Se existirem os arquivos de MODELOS
 * (feitos no Meshy), eles substituem as peças provisórias automaticamente.
 */
import * as THREE from './vendor/three-0.187-r2.min.js';

// Modelos 3D (.glb) — carregados aos poucos, depois que o tabuleiro já apareceu.
// Arquivo ausente = peça provisória feita em código. `altura` em "casas" (1 = largura de uma casa).
// Construções (Lote 02): cada peça é ajustada à ALTURA do seu nível, para o nível ser lido pela altura
// mesmo nas variantes. Sem passar de LARGURA × FUNDO (em casas), para caber na borda de dentro.
const ALTURA_DO_NIVEL = [0.16, 0.48, 0.7, 0.92, 1.2];   // terreno, casa, sobrado, edifício, complexo
const LARGURA_PREDIO = 0.8, FUNDO_PREDIO = 0.62;
// Personagens dos peões, na ordem dos retratos (img/avatars/01..08). PRONTOS = com GLB em models/tokens/personagens/.
const PERSONAGENS = ['foliao', 'folia', 'empresario', 'gamer', 'cozinheira', 'executivo', 'estudante', 'construtor'];
const PERSONAGENS_PRONTOS = ['folia', 'empresario', 'gamer', 'cozinheira', 'executivo', 'estudante', 'construtor'];
const MODELOS = {
  foliao: { arquivo: 'models/tokens/foliao.glb', altura: 0.56 },          // mascote dos peões (Meshy)
  terreno: { arquivo: 'models/buildings/terreno.glb', nivel: 0 },                   // Terreno comprado
  casa: { arquivo: 'models/buildings/casa.glb', nivel: 1 },                         // Casa
  'casa-colonial': { arquivo: 'models/buildings/casa-colonial.glb', nivel: 1 },     // variante da Casa
  'centro-comercial': { arquivo: 'models/buildings/centro-comercial.glb', nivel: 1 }, // variante da Casa
  sobrado: { arquivo: 'models/buildings/sobrado.glb', nivel: 2 },                   // Sobrado
  edificio: { arquivo: 'models/buildings/edificio.glb', nivel: 3 },                 // Edifício
  hotel: { arquivo: 'models/buildings/hotel.glb', nivel: 3 },                       // variante do Edifício
  complexo: { arquivo: 'models/buildings/complexo.glb', nivel: 4 },                 // Complexo
};
const PECA_DO_NIVEL = ['terreno', 'casa', 'sobrado', 'edificio', 'complexo'];
// Variantes só de aparência: o nível (e portanto preço e aluguel) continua o mesmo.
// Escolha fixa por bairro, igual em todos os aparelhos. nível -> { casa do tabuleiro: peça }
const VARIANTES = {
  1: {
    21: 'casa-colonial', 23: 'casa-colonial', 24: 'casa-colonial', 31: 'casa-colonial',   // Carmo, Alto da Sé, Olinda, Recife Antigo
    6: 'centro-comercial', 13: 'centro-comercial', 14: 'centro-comercial',                // Afogados, Encruzilhada, Casa Amarela (mercados)
  },
  3: { 34: 'hotel', 37: 'hotel', 39: 'hotel' },                                           // Marco Zero, Pina, Boa Viagem
};
const pecaDaCasa = (nivel, i) => (VARIANTES[nivel] && VARIANTES[nivel][i]) || PECA_DO_NIVEL[nivel];

const LADO = 11.4;             // tabuleiro de 11 casas + moldura
// O desenho das casas é feito numa "escala de referência" (PPU) e ampliado para cada faixa do tabuleiro
const TEX = 2048;              // tamanho de referência do tampo inteiro
const PPU = TEX / LADO;        // pixels por unidade na escala de referência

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

export async function criar(container, op) {
  const { NOMES, PROPS, CORES_GRUPO, ARTE, EMOJI, SIMBOLO, rotulo, aoTocarCasa } = op;
  const ESPECIAL = op.ESPECIAL || {};   // ícones SVG das casas especiais (v0.9.23); sem arquivo = emoji do SIMBOLO
  let assinaturaTex = '', ultimo = null, vivo = true;
  const movimentoReduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Cena ----------
  // `leve` = celular (câmera mais de cima). A qualidade gráfica é separada: três perfis, escolhidos no menu
  // (op.qualidade) ou automático (celular = equilibrado, computador = premium, como sempre foi).
  const leve = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
  const PERFIS = {
    // menos pixels, sem serrilhado suave, sem sombra projetada, água parada, piso 1024
    economico: { pixel: 1, antialias: false, sombras: false, mapaSombra: 0, aniso: 2, piso: 1024, aguaAnimada: false },
    // o que o celular sempre usou
    equilibrado: { pixel: 1.5, antialias: true, sombras: false, mapaSombra: 0, aniso: 4, piso: 1024, aguaAnimada: true },
    // computador (Desktop First): sombra 2048 mais nítida, filtro de textura no máximo da placa (até 16)
    premium: { pixel: 2, antialias: true, sombras: true, mapaSombra: 2048, aniso: 16, piso: 2048, aguaAnimada: true },
  };
  const qualidade = PERFIS[op.qualidade] ? op.qualidade : leve ? 'equilibrado' : 'premium';
  const Q = PERFIS[qualidade];
  const renderer = new THREE.WebGLRenderer({ antialias: Q.antialias, alpha: true, powerPreference: qualidade === 'premium' ? 'high-performance' : 'default' });
  // Sem sombra projetada ficam as sombras de contato (redondas, leves)
  // Desktop First: no computador, o Premium desenha com o dobro de pixels mesmo em tela de densidade 1
  // (bordas e texturas mais nítidas). Se o FPS cair, a resolução interna desce sozinha (ver `resolucaoAdaptavel`).
  const DENS = devicePixelRatio || 1;
  const pixelBase = Math.min(DENS, Q.pixel);
  let pixelAtual = qualidade === 'premium' && !leve ? Math.max(pixelBase, Q.pixel) : pixelBase;
  renderer.setPixelRatio(pixelAtual);
  renderer.shadowMap.enabled = Q.sombras;
  renderer.shadowMap.type = THREE.PCFShadowMap;   // r187: o PCFSoft foi removido (já caía neste)
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'board3d-canvas';
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
  container.append(renderer.domElement);

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  // Celular: câmera mais de cima (tabuleiro menos "deitado", casas maiores na tela)
  camera.position.set(0, 12.2, leve ? 5.4 : 8.4);

  // MAP PREMIUM V2 (?mapapremium): luz, tom e câmera para comparação A/B (proposta do GPT em
  // studio/map-premium-v2/INTEGRACAO.md). Sem o modo, nada disso muda.
  const PREMIUM = op.cenario === 'premium';
  const AJ = PREMIUM ? { luz: op.luz === 'atual' ? 'atual' : 'quente', tom: ['aces', 'neutro'].includes(op.tom) ? op.tom : 'nenhum', exposicao: op.exposicao > 0 ? Math.min(op.exposicao, 3) : 1, camera: op.camera >= 10 && op.camera <= 60 ? op.camera : null } : null;
  if (PREMIUM && AJ.tom !== 'nenhum') {
    renderer.toneMapping = AJ.tom === 'aces' ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping;
    renderer.toneMappingExposure = AJ.exposicao;
  }
  // Câmera da visão geral: ângulo a partir da vertical (hoje ~33° no computador e ~22° no celular)
  if (PREMIUM && AJ.camera) camera.position.set(0, 12.2, 0.45 + 12.2 * Math.tan(AJ.camera * Math.PI / 180));
  // Materiais V4 acetinados (GPT), padrão desde a v0.9.23, só no Premium do computador (?materiaisv4=0 desliga). Moldura nogueira, friso bronze
  // fosco, peões e dados com pouco verniz, luz difusa. No celular e nos perfis leves, tudo como antes.
  const acetinado = !!op.materiaisV4 && !leve && qualidade === 'premium';
  const quente = PREMIUM && AJ.luz === 'quente';
  cena.add(acetinado ? new THREE.HemisphereLight(0xe8edf1, 0x667078, 1.25) : quente ? new THREE.HemisphereLight(0xd9efff, 0x526775, 1.15) : new THREE.HemisphereLight(0xfff6e0, 0x284860, 1.6));
  const sol = new THREE.DirectionalLight(acetinado ? 0xffefd9 : quente ? 0xfff1dc : 0xffffff, acetinado ? 1.65 : quente ? 2.4 : 2.2);
  sol.position.set(-6, 14, 8); sol.castShadow = true;
  sol.shadow.mapSize.set(Q.mapaSombra || 1024, Q.mapaSombra || 1024);
  Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 });
  sol.shadow.bias = -0.0008; sol.shadow.normalBias = Q.mapaSombra >= 2048 ? 0.02 : 0;
  cena.add(sol);

  const { OrbitControls } = THREE;
  const controles = new OrbitControls(camera, renderer.domElement);
  Object.assign(controles, { enableDamping: true, enablePan: false, minDistance: 6, maxDistance: 24, maxPolarAngle: 1.2, minPolarAngle: 0.15 });
  controles.target.set(0, 0, 0.45); controles.update();

  // ---------- Tampo do tabuleiro ----------
  // Nítido no celular: as casas ficam em 4 faixas com textura própria (cerca de 360 px por casa,
  // o dobro de antes) e a ilustração do centro tem a sua, sem ser reduzida junto com as casas.
  const maxAniso = Math.min(Q.aniso, renderer.capabilities.getMaxAnisotropy());
  const madeira = new THREE.MeshStandardMaterial({ color: acetinado ? 0x594333 : 0x9b6525, roughness: acetinado ? 0.82 : 0.7, metalness: 0 });
  const tampo = new THREE.Mesh(new THREE.BoxGeometry(LADO, 0.3, LADO),
    [madeira, madeira, new THREE.MeshStandardMaterial({ color: acetinado ? 0xa68a58 : 0xc99a45, roughness: 0.8 }), madeira, madeira, madeira]);
  tampo.position.y = -0.15; tampo.receiveShadow = true;
  cena.add(tampo);

  function superficie(x0, x1, z0, z1, ppu) {
    const tela = document.createElement('canvas');
    tela.width = Math.round((x1 - x0) * ppu); tela.height = Math.round((z1 - z0) * ppu);
    const tex = new THREE.CanvasTexture(tela);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = maxAniso;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
    m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.002, (z0 + z1) / 2); m.receiveShadow = true;
    cena.add(m);
    return { tela, ctx: tela.getContext('2d'), tex, x0, z0, ppu, malha: m };
  }
  const PPU_FAIXA = Math.min(360, Math.floor(renderer.capabilities.maxTextureSize / LADO));
  const B = LADO / 2, I = 4.5;   // borda externa e borda interna da fileira de casas
  const faixas = [
    superficie(-B, B, I, B, PPU_FAIXA),    // embaixo (Partida → Delegacia)
    superficie(-B, B, -B, -I, PPU_FAIXA),  // em cima
    superficie(-B, -I, -I, I, PPU_FAIXA),  // esquerda
    superficie(I, B, -I, I, PPU_FAIXA),    // direita
  ];
  const centro = superficie(-I, I, -I, I, 2048 / 9);
  // Fundo acetinado V4, padrão desde a v0.9.23 (op.texturaPremium = arquivo; ?texturav4=original desliga): img/cidade-v4-acetinado.webp (2048×2048) no miolo de 2048×2048 (1 pixel da imagem
  // por pixel da textura, sem esticar). Mipmaps + filtro trilinear + sRGB e anisotropia do perfil (até 16× no Premium), limitada pela
  // placa de vídeo. Se o arquivo faltar, volta ao img/cidade.webp.
  const FUNDO_PREMIUM = !!op.texturaPremium;
  const fundoInfo = { arquivo: FUNDO_PREMIUM ? op.texturaPremium : 'img/cidade.webp', premium: FUNDO_PREMIUM, largura: 0, altura: 0, ms: null, tela: centro.tela.width };
  if (FUNDO_PREMIUM) {
    const t = centro.tex;
    t.anisotropy = maxAniso;   // segue o perfil (econômico 2, equilibrado 4, premium até 16)
    t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.colorSpace = THREE.SRGBColorSpace;
  }
  let ctx = faixas[0].ctx;

  const imagens = {};
  const pendentes = [['cidade', fundoInfo.arquivo], ['logo', 'img/logo.webp'], ...Object.entries(ARTE), ...Object.entries(ESPECIAL).map(([i, src]) => ['s' + i, src])];
  const t0Fundo = performance.now();
  Promise.all(pendentes.map(async ([k, src]) => {
    imagens[k] = await carregarImagem(src);
    if (k === 'cidade') {
      if (!imagens.cidade && FUNDO_PREMIUM) { fundoInfo.arquivo = 'img/cidade.webp'; fundoInfo.falhou = true; imagens.cidade = await carregarImagem('img/cidade.webp'); }
      if (imagens.cidade) { fundoInfo.largura = imagens.cidade.width; fundoInfo.altura = imagens.cidade.height; fundoInfo.ms = Math.round(performance.now() - t0Fundo); }
    }
  }))
    .then(() => { fundoInfo.logo = !!imagens.logo; pintarCentro(); if (ultimo) { assinaturaTex = ''; desenhar(ultimo); } });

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

  function pintarCentro() {
    const g = centro.ctx, cl = centro.tela.width;
    if (imagens.cidade) {
      const im = imagens.cidade, esc = Math.max(cl / im.width, cl / im.height);
      g.imageSmoothingQuality = 'high';
      g.drawImage(im, (cl - im.width * esc) / 2, (cl - im.height * esc) / 2, im.width * esc, im.height * esc);
      g.fillStyle = '#052c4340'; g.fillRect(0, 0, cl, cl);
    } else { g.fillStyle = '#1c5a7a'; g.fillRect(0, 0, cl, cl); }
    if (imagens.logo) {
      const im = imagens.logo, w = cl * 0.55, h = w * im.height / im.width;
      g.drawImage(im, (cl - w) / 2, cl * 0.08, w, h);
    }
    centro.tex.needsUpdate = true;
  }
  pintarCentro();

  function pintarTampo(info) {
    for (const f of faixas) {
      ctx = f.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = acetinado ? '#a68a58' : '#c99a45'; ctx.fillRect(0, 0, f.tela.width, f.tela.height);
      const k = f.ppu / PPU;   // desenha na escala de referência, ampliado para esta faixa
      ctx.setTransform(k, 0, 0, k, -(f.x0 + B) * f.ppu, -(f.z0 + B) * f.ppu);
      pintarCasas(info, i => { const c = centroCasa(i); return c.x > f.x0 && c.x < f.x0 + f.tela.width / f.ppu && c.z > f.z0 && c.z < f.z0 + f.tela.height / f.ppu; });
      f.tex.needsUpdate = true;
    }
  }

  function pintarCasas(info, nesta) {
    const s = PPU;
    // Casas
    NOMES.forEach((nome, i) => {
      if (!nesta(i)) return;
      const cx = (coluna(i) - 0.5 + 0.2) * s, cy = (linha(i) - 0.5 + 0.2) * s, m = s * 0.48;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(giroTexto(i));
      // Casa com relevo: cantos arredondados, degradê e borda (como no tabuleiro 2D)
      const contorno = () => { ctx.beginPath(); ctx.roundRect(-m, -m, 2 * m, 2 * m, 9); };
      contorno(); ctx.clip();
      const fundo = ctx.createLinearGradient(-m, -m, m, m); fundo.addColorStop(0, '#fff8e6'); fundo.addColorStop(1, '#e8d3ac');
      ctx.fillStyle = fundo; ctx.fillRect(-m, -m, 2 * m, 2 * m);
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
      let fonte = 29; ctx.font = '800 ' + fonte + 'px system-ui,sans-serif';
      let linhas = quebrar(rotulo(i), 2 * m - 10);
      while ((linhas.length > 2 || linhas.some(l => ctx.measureText(l).width > 2 * m - 6)) && fonte > 15) {
        fonte--; ctx.font = '800 ' + fonte + 'px system-ui,sans-serif'; linhas = quebrar(rotulo(i), 2 * m - 10);
      }
      linhas.forEach((l, k) => ctx.fillText(l, 0, topo + k * fonte * 1.05));
      let y = topo + linhas.length * fonte * 1.05 + 4;
      // Ilustração, emoji ou símbolo
      const im = imagens[i];
      const fim = p ? m - 36 : m - 6;
      if (im) {
        const h = Math.max(20, fim - y - 4), w = 2 * m - 12, esc = Math.max(w / im.width, h / im.height);
        ctx.save(); ctx.beginPath(); ctx.rect(-w / 2, y, w, h); ctx.clip();
        ctx.drawImage(im, -im.width * esc / 2, y + (h - im.height * esc) / 2, im.width * esc, im.height * esc); ctx.restore();
      } else if (imagens['s' + i]) {
        const tam = Math.min(64, Math.max(28, fim - y - 4));
        ctx.drawImage(imagens['s' + i], -tam / 2, (y + fim) / 2 - tam / 2, tam, tam);
      } else if (EMOJI[i] || SIMBOLO[i]) {
        const tam = Math.min(52, Math.max(24, fim - y - 4));
        ctx.font = tam + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
        ctx.textBaseline = 'middle'; ctx.fillText(EMOJI[i] || SIMBOLO[i], 0, (y + fim) / 2); ctx.textBaseline = 'top';
      }
      // Preço / situação
      if (p) {
        ctx.font = '800 25px system-ui,sans-serif'; ctx.fillStyle = '#3d3a2c';
        ctx.fillText(info.mortgages[i] ? 'Hipoteca' : p.price + ' mil', 0, m - 32);
      }
      if (info.mortgages[i]) { ctx.fillStyle = '#33333366'; ctx.fillRect(-m, -m, 2 * m, 2 * m); }
      const dono = info.owners[i];
      contorno(); ctx.lineWidth = 5; ctx.strokeStyle = '#9c7a4266'; ctx.stroke();   // borda em relevo
      if (dono !== undefined) { contorno(); ctx.strokeStyle = info.cores[dono]; ctx.lineWidth = 16; ctx.stroke(); }
      ctx.restore();
    });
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

  const destaqueDestino = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); g.strokeStyle = '#ffd34e'; g.lineWidth = 10; g.strokeRect(5, 5, 54, 54);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.visible = false; cena.add(m); return m;
  })();

  // Textura redonda e esfumada: sombra de contato (preta) e brilho do jogador da vez (dourado)
  function texturaRedonda(cor, miolo) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, cor + 'ff'); gr.addColorStop(miolo, cor + 'aa'); gr.addColorStop(1, cor + '00');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  const matSombra = new THREE.MeshBasicMaterial({ map: texturaRedonda('#000000', 0.45), transparent: true, opacity: 0.45, depthWrite: false });
  const geoSombra = new THREE.PlaneGeometry(1, 1);
  function sombraContato(tam) {
    const m = new THREE.Mesh(geoSombra, matSombra); m.rotation.x = -Math.PI / 2; m.scale.setScalar(tam); m.renderOrder = 1; return m;
  }

  // ---------- Modelos 3D (Meshy) ou peças provisórias ----------
  const modelos = {};
  const sombra = o => { o.traverse(x => { if (x.isMesh) { x.castShadow = true; } }); return o; };

  // Base dos peões: a mesma geometria para todos; só o material (cor) muda
  const R_BASE = 0.19, A_BASE = 0.07;
  const geoBase = new THREE.LatheGeometry([[0, 0], [0.165, 0], [0.183, 0.006], [0.19, 0.02], [0.19, 0.046], [0.184, 0.06], [0.17, 0.068], [0.15, A_BASE], [0, A_BASE]].map(([x, y]) => new THREE.Vector2(x, y)), 40);
  const geoFriso = new THREE.TorusGeometry(0.188, 0.008, 8, 48); // friso dourado na borda
  const matFriso = new THREE.MeshStandardMaterial({ color: acetinado ? 0xbfa064 : 0xf4c24a, metalness: acetinado ? 0.25 : 0.8, roughness: acetinado ? 0.75 : 0.3 });
  const matBases = {};
  const matBase = cor => matBases[cor] || (matBases[cor] = new THREE.MeshPhysicalMaterial({ color: cor, roughness: acetinado ? 0.78 : 0.28, clearcoat: acetinado ? 0.08 : 1, clearcoatRoughness: acetinado ? 0.7 : 0.12 }));
  const matBrilho = new THREE.MeshBasicMaterial({ map: texturaRedonda(acetinado ? '#bfa064' : '#ffcf40', acetinado ? 0.20 : 0.35), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const brilho = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.78), matBrilho);
  brilho.rotation.x = -Math.PI / 2; brilho.position.y = 0.004; brilho.visible = false;

  // Figura provisória (enquanto o foliao.glb não existe ou não carregou)
  const perfilProvisorio = [[0, 0], [0.12, 0], [0.11, 0.04], [0.06, 0.2], [0.09, 0.23], [0.09, 0.25], [0.045, 0.27], [0, 0.27]].map(([x, y]) => new THREE.Vector2(x, y));
  const geoCorpo = new THREE.LatheGeometry(perfilProvisorio, 24), geoCabeca = new THREE.SphereGeometry(0.085, 20, 14);
  function figuraProvisoria(cor) {
    const mat = new THREE.MeshStandardMaterial({ color: cor, roughness: acetinado ? 0.78 : 0.35, metalness: acetinado ? 0 : 0.1 });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geoCorpo, mat));
    const cabeca = new THREE.Mesh(geoCabeca, mat); cabeca.position.y = 0.34; g.add(cabeca);
    return sombra(g);
  }
  // Personagens (Meshy): o peão de cada jogador usa o personagem escolhido (info.personagens[j]; sem
  // escolha, a ordem dos retratos de img/avatars/). Só os nomes em PERSONAGENS_PRONTOS têm arquivo; os
  // outros usam o folião. Cada personagem só é baixado quando um jogador com ele entra na partida.
  const figura = (cor, nome) => {
    const m = nome && modelos['personagem-' + nome];
    if (m) return m.clone(true);
    return modelos.foliao ? modelos.foliao.clone(true) : figuraProvisoria(cor);
  };
  const pedidosPersonagem = {};
  function pedirPersonagem(nome) {
    if (!nome || !PERSONAGENS_PRONTOS.includes(nome) || pedidosPersonagem[nome]) return;
    pedidosPersonagem[nome] = carregador.loadAsync('models/tokens/personagens/' + nome + '.glb').then(gltf => {
      if (!vivo) return;
      const obj = gltf.scene, caixa = new THREE.Box3().setFromObject(obj), tam = caixa.getSize(new THREE.Vector3());
      const esc = MODELOS.foliao.altura / (tam.y || 1), c = caixa.getCenter(new THREE.Vector3());
      obj.scale.setScalar(esc); obj.position.set(-c.x * esc, -caixa.min.y * esc, -c.z * esc);
      obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      modelos['personagem-' + nome] = new THREE.Group().add(obj);
      peoes.forEach(pe => pe && pe.personagem === nome && trocarFigura(pe));
    }).catch(() => { /* sem o arquivo: continua o folião */ });
  }

  const paredes = new THREE.MeshStandardMaterial({ color: 0xfff4dc, roughness: 0.8 });
  const vidro = new THREE.MeshStandardMaterial({ color: acetinado ? 0x88a6b3 : 0x8fc8e8, roughness: acetinado ? 0.6 : 0.2, metalness: acetinado ? 0 : 0.3 });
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
  // Selo do nível: bolinha na cor do dono com o número (1 a 4), sempre do mesmo tamanho na tela,
  // para ler o nível no celular mesmo quando o prédio fica pequeno. Tamanho em pixels: TAM_SELO.
  const TAM_SELO = 14;
  const texSelo = {};
  function selo(nivel, cor) {
    const k = nivel + cor;
    if (!texSelo[k]) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d');
      g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fillStyle = cor; g.fill();
      g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke();
      g.font = '900 38px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 5; g.strokeStyle = '#142e40'; g.strokeText(nivel, 32, 35); g.fillStyle = '#fff'; g.fillText(nivel, 32, 35);
      texSelo[k] = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), sizeAttenuation: false, depthTest: false, transparent: true });
      texSelo[k].map.colorSpace = THREE.SRGBColorSpace;
    }
    const sp = new THREE.Sprite(texSelo[k]);
    sp.renderOrder = 5; sp.scale.setScalar(escalaSelo); sp.userData.selo = nivel;
    return sp;
  }
  let escalaSelo = 0.05;
  const ajustarSelos = () => {
    escalaSelo = 2 * TAM_SELO / (camera.projectionMatrix.elements[5] * (renderer.domElement.clientHeight || 300));
    for (const i in predios) if (predios[i].peca) predios[i].peca.traverse(o => { if (o.userData.selo) o.scale.setScalar(escalaSelo); });
  };

  // Lote com a cor do dono embaixo de cada construção (liga a peça ao dono e à casa)
  const geoLote = new THREE.BoxGeometry(1, 0.03, 1);
  const matLote = {};
  function pecaNivel(nivel, cor, i) {
    const nome = pecaDaCasa(nivel, i), modelo = modelos[nome] || modelos[PECA_DO_NIVEL[nivel]];
    let g;
    if (modelo) {
      g = new THREE.Group();
      const peca = modelo.clone(true), tam = modelo.userData.tam;
      peca.position.y = 0.03;
      const lote = new THREE.Mesh(geoLote, matLote[cor] || (matLote[cor] = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.7 })));
      lote.scale.set(tam.x + 0.08, 1, tam.z + 0.08); lote.position.y = 0.015; lote.receiveShadow = true; lote.userData.lote = true;
      g.add(lote, peca);
      g.userData = { nome: modelos[nome] ? nome : PECA_DO_NIVEL[nivel], altura: tam.y + 0.03, fundo: tam.z + 0.08 };
      if (nivel) g.add(selo(nivel, cor));
      return g;
    }
    if (nivel === 0) return null;   // terreno sem arquivo: só o contorno da casa mostra o dono
    g = new THREE.Group();
    g.userData = { nome: 'provisoria', altura: [0, 0.27, 0.27, 0.55, 0.75][nivel], fundo: 0.3 };
    g.add(selo(nivel, cor));
    if (nivel === 1) g.add(casinha(cor));
    else if (nivel === 2) { const a = casinha(cor), b = casinha(cor); a.position.x = -0.15; b.position.x = 0.15; g.add(a, b); }
    else if (nivel === 3) g.add(torre(cor, 0.5));
    else if (nivel === 4) { const t = torre(cor, 0.7), a = casinha(cor, 0.16), b = casinha(cor, 0.16); a.position.x = -0.27; b.position.x = 0.27; g.add(t, a, b); }
    return sombra(g);
  }

  // Carregamento progressivo: o tabuleiro aparece na hora; cada modelo entra quando termina de baixar
  const carregador = new THREE.GLTFLoader();
  // Construções PC V2 (teste, ?prediospremium): só no Premium do computador. Cada peça tenta
  // models/buildings/premium/<nome>.glb e, se faltar, volta ao modelo de sempre.
  const PREDIOS_V2 = !!op.prediosPremium && qualidade === 'premium' && !leve;
  const origemPredio = {};
  // Os GLBs V2 vêm sem material (o padrão glTF é metal puro: fica cinza/preto sem reflexo) e com a cor
  // de vértice gravada em sRGB. Aqui: material fosco e cor convertida para linear. Só nas peças sem material.
  const linear = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const predioLegado = {};   // peças V2 que precisaram da correção (arquivos antigos, sem material)
  function acertarPredioV2(obj, nome) {
    obj.traverse(o => {
      if (!o.isMesh || o.material.name || o.material.map) return;   // exportação corrigida (PR #39): nada a fazer
      predioLegado[nome] = true;
      o.material.metalness = 0; o.material.roughness = 0.78;
      const cor = o.geometry.getAttribute('color');
      if (cor && cor.normalized) {
        const v = new Float32Array(cor.count * 3);
        for (let k = 0; k < cor.count; k++) { v[k * 3] = linear(cor.getX(k)); v[k * 3 + 1] = linear(cor.getY(k)); v[k * 3 + 2] = linear(cor.getZ(k)); }
        o.geometry.setAttribute('color', new THREE.BufferAttribute(v, 3));
      }
    });
  }
  const baixar = (nome, cfg) => {
    const v2 = PREDIOS_V2 && cfg.nivel > 0 ? 'models/buildings/premium/' + cfg.arquivo.split('/').pop() : null;
    if (!v2) return carregador.loadAsync(cfg.arquivo).then(g => { if (cfg.nivel !== undefined) origemPredio[nome] = 'original'; return g; });
    return carregador.loadAsync(v2).then(g => { origemPredio[nome] = 'premium'; acertarPredioV2(g.scene, nome); return g; },
      () => carregador.loadAsync(cfg.arquivo).then(g => { origemPredio[nome] = 'original'; return g; }));
  };
  for (const [nome, cfg] of Object.entries(MODELOS)) {
    baixar(nome, cfg).then(gltf => {
      if (!vivo) return;
      const obj = gltf.scene, caixa = new THREE.Box3().setFromObject(obj), tam = caixa.getSize(new THREE.Vector3());
      const esc = cfg.nivel === undefined ? cfg.altura / (tam.y || 1)
        : Math.min(ALTURA_DO_NIVEL[cfg.nivel] / (tam.y || 1), LARGURA_PREDIO / (tam.x || 1), FUNDO_PREDIO / (tam.z || 1));
      const c = caixa.getCenter(new THREE.Vector3());
      obj.scale.setScalar(esc);
      obj.position.set(-c.x * esc, -caixa.min.y * esc, -c.z * esc);
      obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      modelos[nome] = new THREE.Group().add(obj);
      modelos[nome].userData.tam = tam.clone().multiplyScalar(esc);   // largura, altura e fundo já na escala do tabuleiro
      if (nome === 'foliao') peoes.forEach(pe => pe && trocarFigura(pe));
      else for (const i in predios) { cena.remove(predios[i].peca); delete predios[i]; }
      if (ultimo) desenhar(ultimo);
    }).catch(() => { /* sem o arquivo: continua a peça provisória */ });
  }

  // ---------- Cenário de teste do miolo (Premium Game Studio · maquetes provisórias) ----------
  // Só com op.cenario === 'prototipo' (endereço com ?prototipos). Serve para o GPT avaliar composição,
  // enquadramento e materiais; NÃO é a arte final. As 40 casas ficam livres: tudo fica no miolo 9×9,
  // até 1,2 casa de altura, e a área dos dados (à direita, embaixo do rio) fica vazia.
  // Junta as malhas de um modelo por material: a cor do material vira cor de vértice, então peças que
  // só diferem na cor (o caso das maquetes) caem no mesmo grupo. Serve também para os GLBs definitivos.
  const CIMA_Y = new THREE.Vector3(0, 1, 0);
  function juntarPorMaterial(raiz) {
    raiz.updateMatrixWorld(true);
    const baldes = new Map(), nm = new THREE.Matrix3(), v = new THREE.Vector3(), cor = new THREE.Color();
    const chaveMat = m => [m.type, m.map && m.map.uuid, m.normalMap && m.normalMap.uuid, m.roughnessMap && m.roughnessMap.uuid, m.metalnessMap && m.metalnessMap.uuid,
      m.emissiveMap && m.emissiveMap.uuid, m.aoMap && m.aoMap.uuid, m.alphaMap && m.alphaMap.uuid, (m.roughness ?? 1).toFixed(2), (m.metalness ?? 0).toFixed(2),
      m.emissive ? m.emissive.getHexString() : '', m.transparent, m.opacity, m.alphaTest, m.side, m.flatShading].join('|');
    raiz.traverse(o => {
      if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh) return;
      const g = o.geometry, mats = Array.isArray(o.material) ? o.material : [o.material];
      const faixas = Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count: Infinity, materialIndex: 0 }];
      for (const f of faixas) {
        const m = mats[f.materialIndex]; if (!m) continue;
        const k = chaveMat(m);
        if (!baldes.has(k)) baldes.set(k, { mat: m, pedacos: [] });
        baldes.get(k).pedacos.push({ g, m, mw: o.matrixWorld, f });
      }
    });
    const partes = [];
    baldes.forEach(({ mat, pedacos }) => {
      const comNormal = pedacos.every(p => p.g.attributes.normal), comUV = pedacos.every(p => p.g.attributes.uv);
      let nv = 0, ni = 0;
      for (const p of pedacos) {
        const total = p.g.index ? p.g.index.count : p.g.attributes.position.count;
        p.ini = Math.min(p.f.start, total); p.qtd = Math.min(p.f.count, total - p.ini); nv += p.g.attributes.position.count; ni += p.qtd;
      }
      const pos = new Float32Array(nv * 3), nor = comNormal ? new Float32Array(nv * 3) : null, uv = comUV ? new Float32Array(nv * 2) : null;
      const col = new Float32Array(nv * 3), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
      let bv = 0, bi = 0;
      for (const p of pedacos) {
        const a = p.g.attributes, n = a.position.count;
        nm.getNormalMatrix(p.mw);
        cor.copy(p.m.color || cor.setRGB(1, 1, 1));
        for (let i = 0; i < n; i++) {
          v.fromBufferAttribute(a.position, i).applyMatrix4(p.mw); v.toArray(pos, (bv + i) * 3);
          if (nor) { v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); v.toArray(nor, (bv + i) * 3); }
          if (uv) { uv[(bv + i) * 2] = a.uv.getX(i); uv[(bv + i) * 2 + 1] = a.uv.getY(i); }
          let r = cor.r, gg = cor.g, b = cor.b;
          if (a.color) { r *= a.color.getX(i); gg *= a.color.getY(i); b *= a.color.getZ(i); }
          col[(bv + i) * 3] = r; col[(bv + i) * 3 + 1] = gg; col[(bv + i) * 3 + 2] = b;
        }
        const espelho = p.mw.determinant() < 0;   // escala negativa vira as faces: inverte a ordem
        for (let i = 0; i < p.qtd; i += 3) for (let t = 0; t < 3; t++) {
          const j = p.ini + i + (espelho ? 2 - t : t);
          idx[bi++] = bv + (p.g.index ? p.g.index.getX(j) : j);
        }
        bv += n;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      if (nor) geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      if (!nor && !mat.flatShading) geo.computeVertexNormals();
      const m = mat.clone(); m.vertexColors = true; if (m.color) m.color.setRGB(1, 1, 1);
      partes.push({ geo, mat: m });
    });
    return partes;
  }

  // Peças do miolo: carrega cada modelo uma vez (o primeiro arquivo que existir da lista), junta por
  // material e desenha as repetições como instâncias. lugar = {id, x, z, giro (número ou null = deitar o
  // lado comprido na direção da maior medida), alt, larg, fundo (opcional), sombra}.
  // Com `contato`, uma sombra redonda sob cada peça, todas numa malha só (celular, sem sombra projetada).
  function colocarPecas(grupo, lugares, arquivos, contato) {
    const porId = new Map();
    lugares.forEach((l, k) => { l.k = k; if (!porId.has(l.id)) porId.set(l.id, []); porId.get(l.id).push(l); });
    let sombras = null;
    if (contato) {
      sombras = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), matSombra, lugares.length);
      const zero = new THREE.Matrix4().makeScale(0, 0, 0);
      for (let k = 0; k < lugares.length; k++) sombras.setMatrixAt(k, zero);
      sombras.frustumCulled = false; sombras.name = 'sombras-contato'; grupo.add(sombras);
    }
    const primeiro = async urls => { for (const u of urls) { try { return { cena: (await carregador.loadAsync(u)).scene, url: u }; } catch (e) { } } return null; };
    porId.forEach((ls, id) => primeiro(arquivos(id)).then(achou => {
      if (!vivo) return;
      const partes = achou ? juntarPorMaterial(achou.cena) : [];
      if (!partes.length) { cenarioInfo.falhas.push(id); return; }
      const caixa = new THREE.Box3();
      partes.forEach(pt => { pt.geo.computeBoundingBox(); caixa.union(pt.geo.boundingBox); });
      const tam = caixa.getSize(new THREE.Vector3()), c = caixa.getCenter(new THREE.Vector3());
      const ajuste = new THREE.Matrix4().makeTranslation(-c.x, -caixa.min.y, -c.z);
      const matrizes = ls.map(l => {
        const giro = typeof l.giro === 'number' ? l.giro : ((tam.x >= tam.z) === (l.larg >= (l.fundo || l.larg)) ? 0 : Math.PI / 2);
        const co = Math.abs(Math.cos(giro)), si = Math.abs(Math.sin(giro));
        const w = co * tam.x + si * tam.z, d = si * tam.x + co * tam.z;
        const esc = l.fundo ? Math.min(l.alt / (tam.y || 1), l.larg / (w || 1), l.fundo / (d || 1)) : Math.min(l.alt / (tam.y || 1), l.larg / (Math.max(tam.x, tam.z) || 1));
        const q = new THREE.Quaternion().setFromAxisAngle(CIMA_Y, giro);
        if (sombras) sombras.setMatrixAt(l.k, new THREE.Matrix4().compose(new THREE.Vector3(l.x, 0.014, l.z), q, new THREE.Vector3(tam.x * esc * 1.35, 1, tam.z * esc * 1.35)));
        cenarioInfo.caixas.push({ id, x0: l.x - w * esc / 2, x1: l.x + w * esc / 2, z0: l.z - d * esc / 2, z1: l.z + d * esc / 2, altura: tam.y * esc });
        return new THREE.Matrix4().compose(new THREE.Vector3(l.x, 0.006, l.z), q, new THREE.Vector3(esc, esc, esc)).multiply(ajuste);
      });
      if (sombras) sombras.instanceMatrix.needsUpdate = true;
      const sombra = ls.some(l => l.sombra);
      for (const pt of partes) {
        const im = new THREE.InstancedMesh(pt.geo, pt.mat, matrizes.length);
        matrizes.forEach((m, k) => im.setMatrixAt(k, m));
        im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
        im.castShadow = sombra; im.receiveShadow = true; im.userData.peca = id;
        grupo.add(im);
      }
      if (!/prototipos\//.test(achou.url)) cenarioInfo.definitivos.push(id);
      ls.forEach(() => cenarioInfo.pecas.push(id));
    }));
  }
  function mosaicoDoLogo(logo, W, D) {
    const LADO_P = 0.032, nx = Math.round(W / LADO_P), nz = Math.round(D / LADO_P), P = 12;
    const peq = document.createElement('canvas'); peq.width = nx; peq.height = nz;
    const g = peq.getContext('2d');
    g.fillStyle = '#1d5f7a'; g.fillRect(0, 0, nx, nz);              // moldura azul
    g.fillStyle = '#d4a43e'; g.fillRect(1, 1, nx - 2, nz - 2);      // filete dourado
    g.fillStyle = '#efe3c8'; g.fillRect(2, 2, nx - 4, nz - 4);      // fundo marfim
    const m = 4, esc = Math.min((nx - 2 * m) / logo.width, (nz - 2 * m) / logo.height), lw = logo.width * esc, lh = logo.height * esc;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(logo, (nx - lw) / 2, (nz - lh) / 2, lw, lh);
    const px = g.getImageData(0, 0, nx, nz).data;
    const grande = document.createElement('canvas'); grande.width = nx * P; grande.height = nz * P;
    const G = grande.getContext('2d');
    G.fillStyle = '#9a8868'; G.fillRect(0, 0, grande.width, grande.height);   // rejunte
    for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
      const k = (z * nx + x) * 4, v = (((x * 73856093) ^ (z * 19349663)) >>> 0) % 17 - 8;   // variação fixa por pastilha
      G.fillStyle = 'rgb(' + Math.max(0, Math.min(255, px[k] + v)) + ',' + Math.max(0, Math.min(255, px[k + 1] + v)) + ',' + Math.max(0, Math.min(255, px[k + 2] + v)) + ')';
      G.fillRect(x * P + 1, z * P + 1, P - 1.6, P - 1.6);
    }
    return grande;
  }
  // Logo oficial deitado num plano próprio, com a proporção real, centrado em (cx, cz) e cabendo em W × D.
  // Recorta a margem transparente da imagem para usar a área toda.
  // Com `mosaico`, vira um painel de pastilhas no piso (W × D inteiro): o logo é reduzido a uma grade de
  // pastilhas de ~3 cm, cada uma com a cor média do pedaço, leve variação de tom e rejunte.
  function placaLogo(grupo, cx, cz, W, D, y, mosaico) {
    carregarImagem('img/logo.webp').then(im => {
      if (!vivo || !im) return;
      const t = document.createElement('canvas'); t.width = im.width; t.height = im.height;
      const g = t.getContext('2d'); g.drawImage(im, 0, 0);
      const px = g.getImageData(0, 0, t.width, t.height).data;
      let x0 = t.width, y0 = t.height, x1 = 0, y1 = 0;
      for (let yy = 0; yy < t.height; yy += 2) for (let x = 0; x < t.width; x += 2) if (px[(yy * t.width + x) * 4 + 3] > 24) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, yy); y1 = Math.max(y1, yy); }
      if (x1 <= x0) { x0 = y0 = 0; x1 = t.width; y1 = t.height; }
      const lw = x1 - x0 + 2, lh = y1 - y0 + 2, c = document.createElement('canvas');
      c.width = lw; c.height = lh; c.getContext('2d').drawImage(t, x0, y0, lw, lh, 0, 0, lw, lh);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = maxAniso;
      if (mosaico) tex.image = mosaicoDoLogo(c, W, D), tex.needsUpdate = true;
      const esc = mosaico ? 1 : Math.min(W / lw, D / lh), pw = mosaico ? W : lw * esc, pd = mosaico ? D : lh * esc;
      const placa = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), mosaico
        ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0 })
        : new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
      placa.receiveShadow = !!mosaico;
      if (mosaico) placa.userData.pastilhas = Math.round(W / 0.032) * Math.round(D / 0.032);
      placa.rotation.x = -Math.PI / 2; placa.position.set(cx, y, cz);
      placa.name = 'logo-cenario'; grupo.add(placa); cenarioInfo.logo = true;
    });
  }

  // Arquivo que falta ou falha é só pulado. Texturas: basecolor sRGB, normal/roughness sem espaço de cor.
  const cenarioInfo = { ativo: false, modo: null, pecas: [], falhas: [], definitivos: [], caixas: [], texturas: 0, logo: false, piso: false, agua: false, reservaDados: null, ajuste: AJ };
  let aguaNormal = null;
  if (op.cenario === 'prototipo') montarCenario();
  if (PREMIUM) montarPremium();
  function montarCenario() {
    cenarioInfo.ativo = true; cenarioInfo.modo = 'prototipo';
    const grupo = new THREE.Group(); grupo.name = 'cenario-miolo'; cena.add(grupo);
    const texLoader = new THREE.TextureLoader();
    const anis = maxAniso;
    const carregarTex = (arq, cor) => {
      const t = texLoader.load('img/textures/' + arq + '.webp', () => { cenarioInfo.texturas++; });
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anis;
      t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      return t;
    };
    const materiais = {};
    // Um material por textura, compartilhado; a repetição vem das UVs (1 repetição = `tam` casas)
    const material = (nome, extra = {}) => materiais[nome] || (materiais[nome] = new THREE.MeshStandardMaterial({
      map: carregarTex(nome + '-basecolor', true), normalMap: carregarTex(nome + '-normal'), roughnessMap: carregarTex(nome + '-roughness'),
      normalScale: new THREE.Vector2(0.45, 0.45), metalness: 0, roughness: 1, ...extra }));
    function chao(nome, x0, x1, z0, z1, y, tam, altura = 0, extra) {
      const w = x1 - x0, d = z1 - z0;
      const geo = altura ? new THREE.BoxGeometry(w, altura, d) : new THREE.PlaneGeometry(w, d);
      const uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w / tam, uv.getY(k) * d / tam);
      const m = new THREE.Mesh(geo, material(nome, extra));
      if (!altura) m.rotation.x = -Math.PI / 2;
      m.position.set((x0 + x1) / 2, y + altura / 2, (z0 + z1) / 2); m.receiveShadow = true;
      grupo.add(m); return m;
    }
    // Chão: grama no miolo, rua na margem de cima, rio Capibaribe atravessando, margens de pedra e praça
    const M = 4.48;
    chao('grama-tropical', -M, M, -M, M, 0.006, 1.6);
    chao('rua', -M, M, -1.72, -1.06, 0.008, 0.9, 0.02);
    const agua = chao('agua-capibaribe', -M, M, -0.86, 0.36, 0.01, 1.8, 0, { roughness: 0.25, color: 0xd8f4ff });
    aguaNormal = agua.material.normalMap;
    chao('pedra-ponte', -M, M, -1.06, -0.86, 0.006, 0.6, 0.07);
    chao('pedra-ponte', -M, M, 0.36, 0.56, 0.006, 0.6, 0.07);
    chao('calcada-portuguesa', -4.3, -0.7, 0.75, 4.3, 0.008, 1.2, 0.02);
    // Maquetes: [arquivo, x, z, giro, altura máx. (casas), largura máx. (casas), sombra]
    const PECAS = [
      ['igreja', -3.05, -3.05, 0, 1.15, 1.5, true],
      ['casario', -0.75, -2.45, 0, 0.9, 2.1, true],
      ['casario', 1.75, -2.45, 0, 0.85, 2.0, true],
      ['ponte-mauricio', -1.6, -0.25, Math.PI / 2, 0.55, 2.15, true],
      ['barco', 1.7, -0.25, Math.PI / 2, 0.45, 1.0, false],
      ['marco-zero', -2.5, 2.55, 0, 0.5, 2.3, true],
      ['galo', -0.15, 3.35, 0, 1.0, 0.9, true],
      ['coqueiro', 3.85, -3.65, 0, 1.15, 1.0, false], ['coqueiro', 3.9, -2.05, 0.8, 1.0, 1.0, false],
      ['coqueiro', -4.0, -1.95, 1.6, 1.05, 1.0, false], ['coqueiro', 4.0, 0.95, 2.4, 1.1, 1.0, false],
      ['coqueiro', -4.0, 4.0, 0.3, 1.0, 1.0, false], ['coqueiro', 4.05, 1.6, 1.2, 0.95, 1.0, false],
      ['arvore-tropical', 0.4, -3.85, 0, 1.0, 1.0, false], ['arvore-tropical', -1.85, -3.85, 0.7, 0.95, 1.0, false],
      ['poste', -3.6, 0.78, 0, 0.85, 0.5, false], ['poste', -0.85, 0.78, 0, 0.85, 0.5, false], ['poste', 0.35, -1.2, Math.PI, 0.85, 0.5, false],
      ['banco', -1.75, 1.05, 0, 0.42, 0.75, false], ['banco', -2.95, 1.05, 0, 0.42, 0.75, false],
      ['vaso', -4.05, 1.0, 0, 0.5, 0.45, false], ['vaso', -0.8, 1.05, 0, 0.5, 0.45, false], ['vaso', 4.05, 3.95, 0, 0.45, 0.4, false],
    ];
    colocarPecas(grupo, PECAS.map(([id, x, z, giro, alt, larg, sombra]) => ({ id, x, z, giro, alt, larg, sombra })), id => ['models/cenario/prototipos/' + id + '.glb']);
    // Logo em mosaico no piso (canto de baixo à direita, fora do repouso dos dados), rente ao chão:
    // a grama não cobre o logo.
    const LOGO = { x0: 0.45, x1: 3.6, z0: 2.2, z1: 4.3 };
    placaLogo(grupo, (LOGO.x0 + LOGO.x1) / 2, (LOGO.z0 + LOGO.z1) / 2, LOGO.x1 - LOGO.x0, LOGO.z1 - LOGO.z0, 0.009, true);
    // Moldura do tabuleiro com a madeira do estúdio
    const mad = material('madeira', { color: acetinado ? 0x92785e : 0xe0b07a, ...(acetinado ? { roughness: 0.85 } : {}) });
    tampo.material = [mad, mad, tampo.material[2], mad, mad, mad];
  }

  // ---------- MAP PREMIUM V2 (experimental, só com ?mapapremium) ----------
  // Piso urbano único do GPT (img/map-premium-v2/miolo.svg, sem repetição) + água curva seguindo o
  // caminho "water" do próprio SVG + logo na placa reservada + peças nas posições de
  // studio/map-premium-v2/composicao.json. Modelo definitivo só quando o manifesto disser que existe;
  // senão, a maquete provisória (não é a arte final).
  function montarPremium() {
    cenarioInfo.ativo = true; cenarioInfo.modo = 'premium';
    const grupo = new THREE.Group(); grupo.name = 'cenario-miolo'; cena.add(grupo);
    const ver = new URL(import.meta.url).search;
    const json = u => fetch(u + ver).then(r => r.ok ? r.json() : null).catch(() => null);
    Promise.all([json('studio/map-premium-v2/composicao.json'), json('studio/asset-manifest.json')]).then(async ([comp, man]) => {
      if (!vivo) return;
      if (!comp) { cenarioInfo.falhas.push('composicao.json'); return; }
      cenarioInfo.reservaDados = comp.dice && comp.dice.reserve || null;
      const f = comp.floor, lado = f.size || 8.96, y = f.y ?? 0.006;
      // Piso: SVG vetorial desenhado num canvas (1024 no celular, 2048 no computador), sem repetição
      const svg = await fetch(f.file + ver).then(r => r.ok ? r.text() : null).catch(() => null);
      if (!vivo) return;
      if (svg) {
        const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        const im = await carregarImagem(url); URL.revokeObjectURL(url);
        if (!vivo) return;
        if (im) {
          const res = Q.piso, c = document.createElement('canvas'); c.width = c.height = res;
          c.getContext('2d').drawImage(im, 0, 0, res, res);
          const tex = new THREE.CanvasTexture(c);
          tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.anisotropy = maxAniso;
          const piso = new THREE.Mesh(new THREE.PlaneGeometry(lado, lado), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, metalness: 0 }));
          piso.rotation.x = -Math.PI / 2; piso.position.set(f.center ? f.center[0] : 0, y, f.center ? f.center[1] : 0);
          piso.receiveShadow = true; piso.name = 'piso-premium'; grupo.add(piso);
          centro.malha.visible = false;   // o miolo antigo (cidade pintada) fica escondido embaixo
          cenarioInfo.piso = true;
        }
        aguaCurva(svg, lado, y, grupo);
      } else cenarioInfo.falhas.push('piso');
      // Logo na placa reservada (um pouco acima do piso, sem cobrir água nem dados)
      if (comp.logo) placaLogo(grupo, comp.logo.center[0], comp.logo.center[1], comp.logo.width, comp.logo.depth, y + 0.016);
      // Peças: definitivo (models/cenario/<id>.glb) se o manifesto marcar como pronto; senão, a maquete
      const ativos = new Map(((man && man.assets) || []).map(a => [a.id, a]));
      const arquivos = id => {
        const a = ativos.get(id), l = [];
        if (a && a.planned_glb && a.glb_status && a.glb_status !== 'pendente') l.push(a.planned_glb);
        l.push((a && a.prototype_glb) || 'models/cenario/prototipos/' + id + '.glb');
        return l;
      };
      colocarPecas(grupo, (comp.pieces || []).map(p => ({ id: p.id, x: p.x, z: p.z, giro: typeof p.rotation === 'number' ? p.rotation : null,
        alt: p.maxHeight, larg: p.maxWidth, fundo: p.maxDepth, sombra: p.maxHeight >= 0.5 })), arquivos, !Q.sombras);
    });
    // Moldura de madeira acetinada; as casas (nomes e preços) não passam pelo ajuste de tom
    const tl = new THREE.TextureLoader();
    const tx = (n, cor) => { const t = tl.load('img/textures/madeira-' + n + '.webp'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = maxAniso; return t; };
    const mad = new THREE.MeshStandardMaterial({ map: tx('basecolor', true), normalMap: tx('normal'), roughnessMap: tx('roughness'), roughness: acetinado ? 0.85 : 0.7, metalness: 0, color: acetinado ? 0x92785e : 0xe0b07a, normalScale: new THREE.Vector2(0.35, 0.35) });
    tampo.material = [mad, mad, tampo.material[2], mad, mad, mad];
    if (renderer.toneMapping !== THREE.NoToneMapping) for (const fx of faixas) fx.malha.material.toneMapped = false;
  }
  // Água: o rio já vem pintado no piso; por cima vai uma lâmina curva (mesmo contorno do SVG) só com o
  // brilho e a correnteza (normal animada). Uma malha, sem reflexo planar.
  function aguaCurva(svg, lado, y, grupo) {
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    const caminho = doc.getElementById('water'), raiz = doc.documentElement;
    if (!caminho) return;
    const vb = (raiz.getAttribute('viewBox') || '0 0 900 900').split(/[\s,]+/).map(Number);
    const ns = 'http://www.w3.org/2000/svg', tmp = document.createElementNS(ns, 'svg'), pth = document.createElementNS(ns, 'path');
    tmp.setAttribute('style', 'position:absolute;width:0;height:0;visibility:hidden'); pth.setAttribute('d', caminho.getAttribute('d'));
    tmp.append(pth); document.body.append(tmp);
    const total = pth.getTotalLength(), N = 220, forma = new THREE.Shape();
    for (let k = 0; k < N; k++) {
      const pt = pth.getPointAtLength(total * k / N);
      const u = Math.min(Math.max(pt.x, vb[0]), vb[0] + vb[2]), v = Math.min(Math.max(pt.y, vb[1]), vb[1] + vb[3]);
      const x = (u - vb[0]) / vb[2] * lado - lado / 2, z = (v - vb[1]) / vb[3] * lado - lado / 2;
      if (k) forma.lineTo(x, -z); else forma.moveTo(x, -z);
    }
    tmp.remove();
    const geo = new THREE.ShapeGeometry(forma, 1); geo.rotateX(-Math.PI / 2);
    const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / 1.8, uv.getY(k) / 1.8);
    const normal = new THREE.TextureLoader().load('img/textures/agua-capibaribe-normal.webp');
    normal.wrapS = normal.wrapT = THREE.RepeatWrapping; normal.colorSpace = THREE.NoColorSpace;
    const agua = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x2a9cbb, transparent: true, opacity: 0.32, roughness: 0.3, metalness: 0,
      normalMap: normal, normalScale: new THREE.Vector2(0.22, 0.22), depthWrite: false }));
    agua.position.y = y + 0.003; agua.receiveShadow = true; agua.name = 'agua-premium'; grupo.add(agua);
    aguaNormal = normal; cenarioInfo.agua = true;
  }

  // ---------- Dados (feitos em código) ----------
  // Faces do cubo: +x, -x, +y, -y, +z, -z. Opostas somam 7: 1/6, 2/5, 3/4.
  const FACES = [1, 6, 2, 5, 3, 4];
  const NORMAIS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(v => new THREE.Vector3(...v));
  const PONTOS = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };
  const LADO_DADO = 0.74, CIMA = new THREE.Vector3(0, 1, 0);
  const matFaces = FACES.map(n => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = acetinado ? '#eee6d6' : '#fbf4e2'; g.fillRect(0, 0, 256, 256);              // marfim
    for (const [x, y] of PONTOS[n]) {
      const cx = 64 + x * 64, cy = 64 + y * 64, r = n === 1 ? 30 : 22;
      g.fillStyle = '#e6dcc4'; g.beginPath(); g.arc(cx, cy + 2, r + 3, 0, 7); g.fill();   // borda rebaixada
      const gr = g.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 1, cx, cy, r);
      gr.addColorStop(0, '#3a3a3a'); gr.addColorStop(1, '#0d0d0d');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return new THREE.MeshPhysicalMaterial({ map: t, roughness: acetinado ? 0.8 : 0.32, clearcoat: acetinado ? 0.05 : 0.8, clearcoatRoughness: acetinado ? 0.75 : 0.18 });
  });
  const geoDado = new THREE.RoundedBoxGeometry(LADO_DADO, LADO_DADO, LADO_DADO, 5, 0.1);
  // À direita do centro: a ilustração da cidade já tem dois dados desenhados à esquerda
  const REPOUSO = [new THREE.Vector3(1.4, LADO_DADO / 2, 1.6), new THREE.Vector3(2.65, LADO_DADO / 2, 1.35)];
  const dados = [0, 1].map(k => {
    const d = new THREE.Mesh(geoDado, matFaces); d.castShadow = true;
    d.position.copy(REPOUSO[k]); cena.add(d);
    const sb = sombraContato(0.9); cena.add(sb);
    return { malha: d, sombra: sb, valor: 0, final: new THREE.Quaternion(), de: new THREE.Vector3(), ate: REPOUSO[k].clone(), eixos: [], giros: [] };
  });
  // Rotação que deixa a face `valor` virada para cima (mais um giro qualquer em torno do eixo vertical)
  function rotacaoFinal(valor, giro) {
    const q = new THREE.Quaternion().setFromUnitVectors(NORMAIS[FACES.indexOf(valor)], CIMA);
    return new THREE.Quaternion().setFromAxisAngle(CIMA, giro).multiply(q);
  }
  // Placa com o total, que aparece sobre os dados quando eles param
  const telaTotal = document.createElement('canvas'); telaTotal.width = 256; telaTotal.height = 128;
  const texTotal = new THREE.CanvasTexture(telaTotal); texTotal.colorSpace = THREE.SRGBColorSpace;
  const placaTotal = new THREE.Sprite(new THREE.SpriteMaterial({ map: texTotal, depthTest: false, transparent: true }));
  placaTotal.renderOrder = 5; placaTotal.visible = false; cena.add(placaTotal);
  function mostrarTotal(total) {
    const g = telaTotal.getContext('2d'); g.clearRect(0, 0, 256, 128);
    g.fillStyle = '#082b43e6'; g.strokeStyle = '#f4c24a'; g.lineWidth = 8;
    g.beginPath(); g.roundRect(8, 8, 240, 112, 40); g.fill(); g.stroke();
    g.fillStyle = '#ffdb78'; g.font = '900 78px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('= ' + total, 128, 68); texTotal.needsUpdate = true;
    placaTotal.position.set((dados[0].ate.x + dados[1].ate.x) / 2, 1.25, (dados[0].ate.z + dados[1].ate.z) / 2);
    placaTotal.visible = true; placaTotal.userData.t0 = performance.now();
  }

  let lancamento = null;   // {t0, dur, fim}
  // Lança os dois dados e faz cada um parar exatamente na face sorteada pelo jogo.
  // A "física" é só aparência: o resultado já vem decidido (valores) e nunca muda.
  function lancar(valores, dur) {
    placaTotal.visible = false;
    const sorte = () => Math.random() - 0.5;
    dados.forEach((d, k) => {
      d.valor = valores[k];
      d.final.copy(rotacaoFinal(valores[k], sorte() * 1.2));
      d.ate.set(REPOUSO[k].x + sorte() * 0.3, LADO_DADO / 2, REPOUSO[k].z + sorte() * 0.3);
      d.de.set(3.3 + k * 0.5 + sorte() * 0.3, 0, 3.7 - k * 0.3);               // entram pelo canto, perto da câmera
      d.eixos = [0, 1].map(() => new THREE.Vector3(sorte(), sorte(), sorte()).normalize());
      d.giros = [(4 + Math.random() * 2) * Math.PI * (Math.random() < 0.5 ? -1 : 1), (2 + Math.random() * 2) * Math.PI];
    });
    return new Promise(ok => {
      if (dur <= 0 || movimentoReduzido) {
        dados.forEach(d => { d.malha.quaternion.copy(d.final); d.malha.position.copy(d.ate); });
        lancamento = null; mostrarTotal(valores[0] + valores[1]); ok(); return;
      }
      lancamento = { t0: performance.now(), dur, fim: ok, total: valores[0] + valores[1] };
      setTimeout(() => { if (lancamento && lancamento.fim === ok) terminarLancamento(); }, dur + 40);
    });
  }
  function terminarLancamento() {
    const l = lancamento; if (!l) return;
    lancamento = null;
    dados.forEach(d => { d.malha.quaternion.copy(d.final); d.malha.position.copy(d.ate); });
    mostrarTotal(l.total); l.fim();
  }
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  function animarDados(agora) {
    if (lancamento) {
      const t = Math.min(1, Math.max(0, (agora - lancamento.t0) / lancamento.dur));
      const e = 1 - Math.pow(1 - t, 3), giro = Math.pow(1 - t, 2);
      for (const d of dados) {
        // 3 quiques que diminuem; o último termina exatamente no chão
        const salto = 1.1 * Math.pow(1 - t, 2) * Math.abs(Math.cos(Math.PI * 2.5 * t));
        d.malha.position.lerpVectors(d.de, d.ate, e);
        d.malha.position.y = LADO_DADO / 2 + salto;
        // gira em dois eixos, desacelerando, até cair na rotação final
        qa.setFromAxisAngle(d.eixos[0], d.giros[0] * giro); qb.setFromAxisAngle(d.eixos[1], d.giros[1] * giro);
        d.malha.quaternion.copy(qa).multiply(qb).multiply(d.final);
      }
      // batidinha: perto do 1º quique os dados se empurram para os lados
      if (t > 0.18 && t < 0.3) { const k = Math.sin((t - 0.18) / 0.12 * Math.PI) * 0.06; dados[0].malha.position.x -= k; dados[1].malha.position.x += k; }
      if (t >= 1) terminarLancamento();
    }
    for (const d of dados) {
      const h = d.malha.position.y - LADO_DADO / 2;
      d.sombra.position.set(d.malha.position.x, 0.003, d.malha.position.z);
      d.sombra.scale.setScalar(0.95 + h * 0.4); d.sombra.material.opacity = 0.45;
    }
    if (placaTotal.visible) {
      const k = Math.min(1, (agora - placaTotal.userData.t0) / 220);
      placaTotal.scale.set(0.95 * (0.6 + 0.4 * k), 0.475 * (0.6 + 0.4 * k), 1);
    }
  }
  // Quais faces estão para cima agora (usado pelos testes)
  function facesParaCima() {
    return dados.map(d => {
      let melhor = -2, face = 0;
      NORMAIS.forEach((n, k) => { const y = n.clone().applyQuaternion(d.malha.quaternion).y; if (y > melhor) { melhor = y; face = FACES[k]; } });
      return face;
    });
  }

  // ---------- Estado visual ----------
  const peoes = [];          // {g, fig, base, sombra, de, para, t0, dur, salto, yaw}
  const predios = {};        // casa -> {nivel, dono, peca}
  const vistos = {};         // casa -> {nivel, dono} da última vez que desenhou (para saber se a obra é nova)
  let primeiroDesenho = true;
  // Obra subindo: o corpo da construção cresce do chão em ~0,55 s, com um pequeno exagero no fim (o lote e o selo não)
  const obrasSubindo = new Set(), DURACAO_OBRA = 550;
  const crescer = (peca, k) => peca.children.forEach(o => { if (!o.userData.lote && !o.userData.selo) o.scale.y = k; });
  function animarObras(agora) {
    for (const peca of obrasSubindo) {
      const t = Math.min(1, Math.max(0, (agora - peca.userData.nasce) / DURACAO_OBRA));
      const c = 1.7, e = 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);   // sobe e assenta
      crescer(peca, Math.max(0.02, e));
      if (t >= 1 || !peca.parent) { crescer(peca, 1); obrasSubindo.delete(peca); }
    }
  }

  // Poeira e brilho da obra: nuvem clara que se abre no chão e faíscas douradas que sobem (~0,8 s).
  // Só quando a construção é nova (não no primeiro desenho) e sem movimento reduzido.
  const texPoeira = texturaRedonda('#fff4e0', 0.35), texBrilho = texturaRedonda('#ffd76a', 0.2);
  const efeitos = new Set(), DURACAO_EFEITO = 700;
  function poeiraDeObra(peca, nivel) {
    const tam = (peca.userData.fundo || 0.4), base = peca.position;
    const n = 7 + nivel * 2;
    for (let k = 0; k < n; k++) {
      const brilho = k % 3 === 2, a = k / n * Math.PI * 2 + Math.random() * 0.4;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: brilho ? texBrilho : texPoeira, transparent: true, depthWrite: false, opacity: 0 }));
      sp.position.set(base.x, 0.05, base.z); sp.renderOrder = 4;
      sp.userData = { brilho, nasce: performance.now() + k * 8, dx: Math.cos(a) * (0.25 + tam * 0.6), dz: Math.sin(a) * (0.25 + tam * 0.6),
        sobe: brilho ? 0.45 + 0.15 * nivel + Math.random() * 0.2 : 0.08 + Math.random() * 0.06, tam: brilho ? 0.07 : 0.18 + Math.random() * 0.08, x0: base.x, z0: base.z };
      cena.add(sp); efeitos.add(sp);
    }
  }
  function animarEfeitos(agora) {
    for (const sp of efeitos) {
      const u = sp.userData, t = (agora - u.nasce) / DURACAO_EFEITO;
      if (t < 0) continue;
      if (t >= 1) { cena.remove(sp); sp.material.dispose(); efeitos.delete(sp); continue; }
      const sai = 1 - Math.pow(1 - t, 3);
      sp.position.set(u.x0 + u.dx * sai, 0.05 + u.sobe * sai, u.z0 + u.dz * sai);
      sp.scale.setScalar(u.tam * (u.brilho ? 1 - 0.5 * t : 0.6 + 1.2 * sai));
      sp.material.opacity = (u.brilho ? 1 : 0.75) * Math.min(1, t * 6) * (1 - t);
    }
  }
  function trocarFigura(pe) {
    if (pe.fig) pe.g.remove(pe.fig);
    pe.fig = figura(pe.cor, pe.personagem); pe.fig.position.y = A_BASE; pe.g.add(pe.fig);
    pe.fig.userData.personagem = modelos['personagem-' + pe.personagem] ? pe.personagem : 'foliao';
  }
  const personagemDoPeao = (info, j) => (info.personagens && PERSONAGENS.includes(info.personagens[j]) && info.personagens[j]) || PERSONAGENS[j];
  function criarPeao(cor, j, personagem) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(geoBase, matBase(cor)); base.castShadow = true;
    const friso = new THREE.Mesh(geoFriso, matFriso); friso.rotation.x = Math.PI / 2; friso.position.y = A_BASE - 0.012;
    g.add(base, friso);
    const pe = { g, cor, personagem, fig: null, sombra: sombraContato(0.5), de: new THREE.Vector3(), para: new THREE.Vector3(), t0: 0, dur: 1, salto: 0, yaw: 0, parado: 0 };
    trocarFigura(pe); pedirPersonagem(personagem);
    cena.add(g, pe.sombra);
    return pe;
  }

  function posicaoPeao(info, j) {
    const i = info.jogadores[j].pos;
    const juntos = info.jogadores.map((p, k) => k).filter(k => !info.jogadores[k].dead && info.jogadores[k].pos === i);
    const n = juntos.length, k = juntos.indexOf(j);
    const dentro = paraDentro(i), lado = new THREE.Vector3(-dentro.z, 0, dentro.x);
    // Sozinho, o peão fica na parte de fora da casa (em cima do preço), para não cobrir o nome
    const base = centroCasa(i).addScaledVector(dentro, i % 10 ? (n === 1 ? -0.26 : -0.1) : 0);
    if (n > 1) {
      // até 4 lado a lado; de 5 a 8, duas fileiras. Peões menores quando há muitos.
      const colunas = n <= 2 ? 2 : n <= 4 ? 2 : 4, lin = Math.floor(k / colunas), col = k % colunas;
      const passo = n <= 4 ? 0.4 : 0.23;
      base.addScaledVector(lado, (col - (Math.min(n, colunas) - 1) / 2) * passo).addScaledVector(dentro, (lin - (Math.ceil(n / colunas) - 1) / 2) * (n <= 4 ? 0.4 : 0.3));
    }
    return base;
  }

  // Última casa de cada adversário (Etapa 3): anel fino no chão, na cor do jogador; vários na mesma casa ficam um dentro do outro
  const aneis = new Map();   // "casa:jogador" -> mesh
  function marcarAneis(info) {
    const quer = new Set();
    const porCasa = {};
    (info.marcas || []).forEach(m => { (porCasa[m.casa] = porCasa[m.casa] || []).push(m.jogador); });
    Object.entries(porCasa).forEach(([casa, js]) => js.forEach((j, k) => {
      const chave = casa + ':' + j; quer.add(chave);
      if (aneis.has(chave)) return;
      const r = 0.42 - k * 0.05;
      const anel = new THREE.Mesh(new THREE.RingGeometry(r - 0.035, r, 40), new THREE.MeshBasicMaterial({ color: (info.cores || [])[j] || '#fff', transparent: true, opacity: 0.9, depthWrite: false }));
      anel.rotation.x = -Math.PI / 2; anel.position.copy(centroCasa(+casa)); anel.position.y = 0.035; anel.renderOrder = 2;
      anel.userData.marca = { casa: +casa, jogador: j };
      cena.add(anel); aneis.set(chave, anel);
    }));
    for (const [chave, anel] of aneis) if (!quer.has(chave)) { cena.remove(anel); anel.geometry.dispose(); anel.material.dispose(); aneis.delete(chave); }
  }

  function desenhar(info) {
    ultimo = info;
    marcarAneis(info);
    mirar(info.camera || { modo: 'geral' });
    const ass = JSON.stringify([info.owners, info.mortgages, info.eventoGrupo, info.cores]);
    if (ass !== assinaturaTex) { assinaturaTex = ass; pintarTampo(info); }

    // Peões
    const juntos = {};
    info.jogadores.forEach(p => { if (!p.dead) juntos[p.pos] = (juntos[p.pos] || 0) + 1; });
    const agora = performance.now();
    info.jogadores.forEach((p, j) => {
      const quem = personagemDoPeao(info, j);
      if (peoes[j] && peoes[j].personagem !== quem) { peoes[j].personagem = quem; trocarFigura(peoes[j]); pedirPersonagem(quem); }
      if (!peoes[j]) { peoes[j] = criarPeao(info.cores[j], j, quem); const pos = posicaoPeao(info, j); peoes[j].g.position.copy(pos); peoes[j].de.copy(pos); peoes[j].para.copy(pos); }
      const pe = peoes[j];
      pe.g.visible = pe.sombra.visible = !p.dead;
      if (j === info.vez && !p.dead) pe.g.add(brilho); else if (brilho.parent === pe.g) pe.g.remove(brilho);
      if (p.dead) return;
      pe.g.scale.setScalar(juntos[p.pos] === 1 ? 1.35 : juntos[p.pos] <= 4 ? 1.05 : 0.68);   // sozinho: maior; muitos juntos: menor
      const alvo = posicaoPeao(info, j);
      if (alvo.distanceTo(pe.para) < 1e-4) return;
      const dist = alvo.distanceTo(pe.g.position);
      pe.de.copy(pe.g.position); pe.de.y = 0; pe.para.copy(alvo); pe.t0 = agora;
      if (dist > 1.6 && info.voando === j) {                                       // levado direto (delegacia, viagem): voo em arco
        pe.dur = info.vooMs || 700; pe.salto = Math.min(2.4, 1.1 + dist * 0.12);
        pe.yawAlvo = Math.atan2(alvo.x - pe.de.x, alvo.z - pe.de.z);
      }
      else if (dist > 1.6) { pe.dur = 1; pe.salto = 0; pe.g.position.copy(alvo); }  // reconexão ou estado antigo: vai direto
      else {
        pe.dur = Math.max(60, (info.passoMs || 145) * 0.9);
        pe.salto = dist > 0.5 ? 0.3 : 0;                                           // de casa em casa: pulinho
        pe.yawAlvo = Math.atan2(alvo.x - pe.de.x, alvo.z - pe.de.z);
      }
    });

    // Prédios: na borda de dentro do tabuleiro, fora da casa, para não cobrir o nome nem o peão
    for (let i = 0; i < 40; i++) {
      const construivel = PROPS[i] && PROPS[i].group < 8;
      const nivel = info.levels[i] || 0, dono = construivel ? info.owners[i] : undefined, atual = predios[i];
      // Obra nova (comprou ou subiu de nível): a peça "sobe" do chão. Não anima ao abrir o 3D nem quando um modelo termina de baixar.
      const antes = vistos[i];
      const cresce = !primeiroDesenho && dono !== undefined && (!antes || antes.dono !== dono || antes.nivel < nivel);
      vistos[i] = dono === undefined ? undefined : { nivel, dono };
      if (atual && atual.nivel === nivel && atual.dono === dono) continue;
      if (atual) { if (atual.peca) cena.remove(atual.peca); delete predios[i]; }
      if (dono === undefined) continue;
      const peca = pecaNivel(nivel, info.cores[dono], i);
      predios[i] = { nivel, dono, peca };
      if (!peca) continue;
      posicionarPredio(i, peca);
      cena.add(peca);
      if (cresce && !movimentoReduzido) { peca.userData.nasce = performance.now(); obrasSubindo.add(peca); crescer(peca, 0.02); poeiraDeObra(peca, nivel); }
    }
    primeiroDesenho = false;

    // Destaques
    const pos = (m, i) => { m.position.copy(centroCasa(i)); m.position.y = 0.004; m.visible = true; };
    pos(destaqueAtual, info.atual);
    trilhaPlacas.forEach((m, k) => { const i = info.trilha[info.trilha.length - 1 - k]; if (i === undefined || i === info.atual) m.visible = false; else pos(m, i); });
    pos(moldura, info.selecionado); moldura.position.y = 0.006;
    if (info.destino !== null && info.destino !== undefined) { pos(destaqueDestino, info.destino); destaqueDestino.position.y = 0.008; } else destaqueDestino.visible = false;

    // Dados: fora de um lançamento, só mostram o último resultado (ex.: ao reconectar)
    if (!lancamento) info.dados.forEach((v, k) => {
      if (dados[k].valor !== v) { dados[k].valor = v; dados[k].final.copy(rotacaoFinal(v, 0)); dados[k].malha.quaternion.copy(dados[k].final); }
    });
  }

  const anguloPerto = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };
  function animarPeoes(agora, dt) {
    for (const pe of peoes) {
      if (!pe || !pe.g.visible) continue;
      // o quadro pode começar um pouco antes do instante em que o alvo mudou: t nunca fica negativo
      const t = Math.min(1, Math.max(0, (agora - pe.t0) / pe.dur));
      if (t < 1 || pe.g.position.distanceTo(pe.para) > 1e-4) {
        pe.g.position.lerpVectors(pe.de, pe.para, t);
        pe.g.position.y = movimentoReduzido ? 0 : Math.sin(t * Math.PI) * pe.salto;
        pe.parado = agora;
      }
      // andando: olha para onde vai; parado: vira devagar para a câmera
      const alvo = agora - pe.parado < 350 && pe.yawAlvo !== undefined ? pe.yawAlvo : Math.atan2(camera.position.x - pe.g.position.x, camera.position.z - pe.g.position.z);
      pe.yaw = anguloPerto(pe.yaw, alvo, Math.min(1, dt * 10));
      if (pe.fig) pe.fig.rotation.y = pe.yaw;
      const h = pe.g.position.y;
      pe.sombra.position.set(pe.g.position.x, 0.002, pe.g.position.z);
      pe.sombra.scale.setScalar((0.55 - h * 0.4) * pe.g.scale.x);
    }
    if (brilho.parent) { const k = 0.5 + 0.5 * Math.sin(agora / 260); brilho.material.opacity = 0.55 + 0.45 * k; brilho.scale.setScalar(0.92 + 0.12 * k); }
    if (destaqueDestino.visible) destaqueDestino.material.opacity = 0.55 + 0.45 * Math.sin(agora / 140);
  }

  // Afasta a construção da fileira de casas o bastante para que, vista da câmera inicial,
  // o topo dela não cubra o nome da casa (só pode encostar na faixa de cor, até FOLGA).
  const FOLGA = 0.08, VAO = 0.05, AFASTA_ESQUINA = 0.2, AFASTA_SELO = 0.12, VAO_SELO = 0.03;
  const camInicial = camera.position.clone();
  function posicionarPredio(i, peca) {
    const dentro = paraDentro(i), { fundo, altura } = peca.userData;
    const borda = centroCasa(i).addScaledVector(dentro, 0.5);   // borda de dentro da casa
    // Casas vizinhas de uma esquina: tudo se afasta um pouco da esquina para não se amontoar com o outro lado
    const lado = new THREE.Vector3();
    if (i % 10 === 1 || i % 10 === 9) lado.copy(centroCasa(i).sub(centroCasa(i % 10 === 1 ? i - 1 : (i + 1) % 40)).setY(0).normalize());
    // Selo: no chão, colado à borda de dentro da casa (como uma etiqueta da casa). Tamanho fixo na tela,
    // então o tamanho no mundo depende da distância até a câmera.
    const sp = peca.children.find(o => o.userData.selo);
    const diam = sp ? escalaSelo * borda.distanceTo(camInicial) : 0;
    // Quanto o topo do prédio "avança" para trás, sobre a casa, visto da câmera inicial
    const topo = borda.clone(); topo.y = altura;
    const desvio = topo.clone().sub(camInicial).multiplyScalar(altura / Math.max(1, camInicial.y - altura));
    const invade = Math.max(0, -desvio.dot(dentro));
    const recuo = Math.max(VAO + (sp ? diam * 1.05 : 0), invade - FOLGA);
    peca.position.copy(borda).addScaledVector(dentro, recuo + fundo / 2).addScaledVector(lado, AFASTA_ESQUINA);
    peca.rotation.y = Math.atan2(-dentro.x, -dentro.z);   // fachada (+Z do modelo) virada para a própria casa
    if (sp) {
      // ponto de apoio do selo do lado da casa; o selo cresce na tela para o lado de dentro do tabuleiro
      const apoio = borda.clone().addScaledVector(dentro, VAO_SELO).addScaledVector(lado, AFASTA_SELO); apoio.y = 0.04;
      sp.userData.apoio = apoio; sp.userData.dentro = dentro;
      orientarSelo(sp);
      peca.updateMatrixWorld(true);
      sp.position.copy(peca.worldToLocal(apoio));
    }
  }
  // O selo cresce na tela para o lado de dentro do tabuleiro; com a câmera dinâmica esse lado muda, então é refeito
  const ta = new THREE.Vector3(), tb = new THREE.Vector3(), td = new THREE.Vector2();
  function orientarSelo(sp) {
    const { apoio, dentro } = sp.userData;
    ta.copy(apoio).project(camera); tb.copy(apoio).add(dentro).project(camera);
    td.set(tb.x - ta.x, (tb.y - ta.y) / camera.aspect).normalize();   // sentido "para dentro" na tela, em pixels
    const m = Math.max(Math.abs(td.x), Math.abs(td.y)) || 1;
    sp.center.set(0.5 - 0.5 * td.x / m, 0.5 - 0.5 * td.y / m);
  }
  const reposicionarPredios = () => { for (const i in predios) if (predios[i].peca) posicionarPredio(+i, predios[i].peca); };
  const orientarSelos = () => { for (const i in predios) { const p = predios[i].peca, sp = p && p.children.find(o => o.userData.selo); if (sp) orientarSelo(sp); } };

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

  // ---------- Tamanho e laço de desenho ----------
  const ajustar = () => {
    const w = container.clientWidth || 300, h = container.clientHeight || w;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    enquadrar();
    ajustarSelos();
  };

  // ---------- Câmera dinâmica (Gameplay V2 · Etapa 1) ----------
  // A câmera conta a jogada: visão geral → dados rolando → segue o peão → casa de chegada → visão geral.
  // Ao seguir o peão, ela olha de fora para dentro do lado em que ele está, para os nomes daquele lado
  // ficarem de pé na tela; nas esquinas gira suave. Tudo é descrito por {mira, giro, inclinação, distância}
  // e amortecido a cada quadro (sem cortes nem tremidas).
  // Se a pessoa girar ou der zoom com o dedo, a câmera automática pausa até a próxima rolagem de dados.
  // Com "movimento reduzido" no aparelho, a câmera fica parada na visão geral.
  const MIRA_BASE = controles.target.clone(), MIRA_GERAL = MIRA_BASE.clone();   // MIRA_GERAL é recentrada em enquadrar()
  const DIR_GERAL = camera.position.clone().sub(MIRA_BASE).normalize();
  const INCL_GERAL = Math.acos(DIR_GERAL.y);       // ângulo a partir da vertical
  const INCL_PERTO = 0.52;                         // ~30° da vertical: efeito maquete sem o peão cobrir o nome da casa
  const MIRA_DENTRO = 1.5;                         // a mira entra no tabuleiro: a casa fica embaixo e a tela não sobra vazia
  const RAPIDEZ_CAMERA = 3.2;                      // aproximação e inclinação: quanto maior, mais rápido chega (1/s)
  const RAPIDEZ_MIRA = 10;                         // a mira acompanha o peão mais depressa, para ele não sair da tela
  const GIRO_MAX = 2.1;                            // giro em volta do tabuleiro: no máximo ~120° por segundo
  let distGeral = 14, foco = { modo: 'geral' }, manual = false, pronta = false;
  const cam = { mira: MIRA_GERAL.clone(), giro: Math.atan2(DIR_GERAL.x, DIR_GERAL.z), incl: INCL_GERAL, dist: distGeral };
  const desejo = { mira: new THREE.Vector3(), giro: 0, incl: 0, dist: 0 };
  const centroDados = () => dados[0].ate.clone().add(dados[1].ate).multiplyScalar(0.5).setY(0);
  // Lado do tabuleiro de uma casa (esquina conta como o começo do lado seguinte)
  const giroDoLado = i => [0, -Math.PI / 2, Math.PI, Math.PI / 2][Math.floor(i / 10) % 4];

  function posicaoDaCamera(c, alvo) {
    return alvo.set(Math.sin(c.giro) * Math.sin(c.incl), Math.cos(c.incl), Math.cos(c.giro) * Math.sin(c.incl)).multiplyScalar(c.dist).add(c.mira);
  }
  // Distância da visão geral: afasta ou aproxima até os 4 cantos do tabuleiro caberem na tela.
  // Refeita ao girar o celular (retrato/paisagem).
  const camTeste = camera.clone();
  function enquadrar() {
    camTeste.aspect = camera.aspect; camTeste.updateProjectionMatrix();
    // os 4 cantos do tampo + a fileira de trás na altura de um prédio/peão (não pode cortar em cima)
    const cantos = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => new THREE.Vector3(x * LADO / 2, 0, z * LADO / 2))
      .concat([-1, 1].map(x => new THREE.Vector3(x * (LADO / 2 - 0.55), 0.9, -LADO / 2 + 0.55)));
    const v = new THREE.Vector3(), mira = new THREE.Vector3();
    const distancia = mz => {
      mira.set(MIRA_BASE.x, 0, mz);
      let lo = 5, hi = 40;
      for (let k = 0; k < 22; k++) {
        const d = (lo + hi) / 2;
        camTeste.position.copy(mira).addScaledVector(DIR_GERAL, d); camTeste.lookAt(mira); camTeste.updateMatrixWorld();
        const cabe = cantos.every(c => { v.copy(c).project(camTeste); return Math.abs(v.x) <= 0.96 && Math.abs(v.y) <= 0.94; });
        if (cabe) hi = d; else lo = d;
      }
      return hi;
    };
    // M4: a mira da visão geral desliza para a frente/para trás até o tabuleiro ficar centrado na altura:
    // a menor distância em que tudo cabe = o tabuleiro maior possível, sem sobra só em cima ou só embaixo
    let melhorZ = MIRA_BASE.z, hi = distancia(melhorZ);
    for (let mz = MIRA_BASE.z - 1.6; mz <= MIRA_BASE.z + 1.6 + 1e-6; mz += 0.08) { const d = distancia(mz); if (d < hi - 1e-4) { hi = d; melhorZ = mz; } }
    for (let mz = melhorZ - 0.08; mz <= melhorZ + 0.08 + 1e-6; mz += 0.01) { const d = distancia(mz); if (d < hi - 1e-4) { hi = d; melhorZ = mz; } }
    MIRA_GERAL.set(MIRA_BASE.x, 0, melhorZ);
    distGeral = hi;
    camInicial.copy(MIRA_GERAL).addScaledVector(DIR_GERAL, hi);   // as construções se afastam dos nomes vistos daqui
    // tela mudou de tamanho (girar o celular, rolar a página): na visão geral, a câmera se ajusta na hora, sem animação
    if (!pronta || (!manual && (foco.modo === 'geral' || movimentoReduzido))) {
      pronta = true; cam.dist = hi; cam.mira.copy(MIRA_GERAL); cam.giro = Math.atan2(DIR_GERAL.x, DIR_GERAL.z); cam.incl = INCL_GERAL; aplicarCamera();
    }
    ajustarSelos(); reposicionarPredios();
  }
  function aplicarCamera() {
    posicaoDaCamera(cam, camera.position); camera.lookAt(cam.mira); camera.updateMatrixWorld();
    controles.target.copy(cam.mira);   // se a pessoa pegar a câmera, ela gira em volta do que estava vendo
  }
  function calcularDesejo() {
    const f = movimentoReduzido ? { modo: 'geral' } : foco;
    const perto = Math.min(9, Math.max(6.5, distGeral * 0.52));
    if (f.modo === 'dados') {
      // dados rolando e, no mesmo quadro, o peão de quem jogou (a caminhada começa já com ele na tela)
      const pe = peoes[f.jogador], cd = centroDados();
      const p = pe && pe.g.visible ? pe.g.position.clone().setY(0) : cd;
      desejo.mira.copy(cd).lerp(p, 0.5); desejo.giro = Math.atan2(DIR_GERAL.x, DIR_GERAL.z); desejo.incl = INCL_GERAL;
      desejo.dist = Math.min(distGeral, Math.max(7, distGeral * 0.62, 4 + 1.45 * cd.distanceTo(p)));
    } else if ((f.modo === 'peao' && peoes[f.jogador] && peoes[f.jogador].g.visible) || f.modo === 'casa') {
      const casa = f.modo === 'casa' ? f.casa : casaMaisPerto(peoes[f.jogador].g.position);
      // andando: mira já na próxima casa (pe.para), para a câmera não ficar para trás
      const base = f.modo === 'casa' ? centroCasa(casa) : peoes[f.jogador].para.clone().setY(0);
      // mira um pouco para dentro do tabuleiro: aparecem a casa inteira, a faixa de cor e a construção
      desejo.mira.copy(base).addScaledVector(paraDentro(casa), MIRA_DENTRO);
      desejo.giro = giroDoLado(casa); desejo.incl = INCL_PERTO; desejo.dist = perto;
    } else {
      desejo.mira.copy(MIRA_GERAL); desejo.giro = Math.atan2(DIR_GERAL.x, DIR_GERAL.z); desejo.incl = INCL_GERAL; desejo.dist = distGeral;
    }
  }
  function casaMaisPerto(p) {
    let melhor = 0, dist = 1e9;
    for (let i = 0; i < 40; i++) { const c = centroCasa(i), d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2; if (d < dist) { dist = d; melhor = i; } }
    return melhor;
  }
  let selosEm = '';
  function moverCamera(dt) {
    calcularDesejo();
    const k = movimentoReduzido ? 1 : 1 - Math.exp(-dt * RAPIDEZ_CAMERA);
    cam.mira.lerp(desejo.mira, movimentoReduzido ? 1 : 1 - Math.exp(-dt * RAPIDEZ_MIRA));
    const falta = anguloPerto(cam.giro, desejo.giro, 1) - cam.giro;   // caminho mais curto até o giro desejado
    cam.giro += movimentoReduzido ? falta : Math.max(-GIRO_MAX * dt, Math.min(GIRO_MAX * dt, falta * k));
    cam.incl += (desejo.incl - cam.incl) * k;
    cam.dist += (desejo.dist - cam.dist) * k;
    aplicarCamera();
    // Trava: se o peão que anda chegar perto da borda da tela (aparelho lento, câmera ainda girando),
    // a mira vai na direção dele no mesmo quadro
    const pe = foco.modo === 'peao' && !movimentoReduzido && peoes[foco.jogador];
    if (pe && pe.g.visible) {
      ta.copy(pe.g.position).setY(0.35).project(camera);
      const m = Math.max(Math.abs(ta.x), Math.abs(ta.y));
      if (m > 0.8) { cam.mira.lerp(tb.copy(pe.g.position).setY(0), Math.min(1, (m - 0.8) / m + 0.15)); aplicarCamera(); }
    }
  }
  // A câmera vira "manual" só quando a pessoa arrasta (mais de 8 px) ou usa a rodinha: um toque simples
  // numa casa continua só selecionando a casa.
  const pegou = () => {
    if (manual) return;
    manual = true;
    controles.target.copy(cam.mira); controles.update();
  };
  const aoMover = e => { if (e.buttons && inicioToque && Math.hypot(e.clientX - inicioToque[0], e.clientY - inicioToque[1]) > 8) pegou(); };
  renderer.domElement.addEventListener('pointermove', aoMover);
  renderer.domElement.addEventListener('wheel', pegou, { passive: true });
  // Vitrine da tela inicial (op.vitrine): sem toque, a câmera gira devagar em volta do tabuleiro
  // (parada com movimento reduzido). O jogo não usa este modo.
  const VITRINE = !!op.vitrine;
  if (VITRINE) {
    manual = true;
    controles.enabled = false;
    controles.target.set(0, 0, 0.45);
    camera.position.sub(controles.target).multiplyScalar(1.24).add(controles.target);   // folga para os cantos no balanço
    controles.update();
  }
  // balanço de ±15° em volta do centro, um vaivém a cada ~24 s (o texto das casas nunca fica de cabeça para baixo)
  const baseVitrine = camera.position.clone().sub(controles.target);
  function balancarVitrine(agora) {
    if (movimentoReduzido) return;
    const a = Math.sin(agora / 24000 * Math.PI * 2) * 0.26;
    camera.position.copy(baseVitrine).applyAxisAngle(CIMA_Y, a).add(controles.target);
    camera.lookAt(controles.target);
  }
  function soltarManual() {
    // volta ao automático a partir de onde a pessoa deixou a câmera (sem pulo)
    manual = false;
    const off = camera.position.clone().sub(controles.target);
    cam.mira.copy(controles.target); cam.dist = off.length();
    cam.incl = Math.acos(Math.min(1, Math.max(-1, off.y / cam.dist))); cam.giro = Math.atan2(off.x, off.z);
  }
  function mirar(f) {
    if (f.modo === 'dados' && foco.modo !== 'dados' && manual) soltarManual();   // nova rolagem: a câmera automática volta
    foco = f;
  }

  const observador = new ResizeObserver(ajustar); observador.observe(container); ajustar();

  // Resolução interna adaptável (só quando o Premium do computador desenha acima da densidade da tela):
  // a cada 2 s mede o FPS; abaixo de 50 desce 0,25; abaixo de 30 volta direto à densidade da tela. Nunca sobe de novo.
  const resolucaoAdaptavel = { quadros: 0, inicio: performance.now() + 3000 };
  function medirResolucao(agora) {
    if (pixelAtual <= pixelBase) return;
    const r = resolucaoAdaptavel;
    if (agora < r.inicio) return;
    r.quadros++;
    const passou = agora - r.inicio;
    if (passou < 2000) return;
    const fps = r.quadros * 1000 / passou;
    r.quadros = 0; r.inicio = agora;
    if (fps >= 50) return;
    pixelAtual = fps < 30 ? pixelBase : Math.max(pixelBase, pixelAtual - 0.25);
    renderer.setPixelRatio(pixelAtual); ajustar();
  }

  let quadro = 0, antes = performance.now();
  function laco(agora) {
    if (!vivo) return;
    quadro = requestAnimationFrame(laco);
    const dt = Math.min(0.05, (agora - antes) / 1000); antes = agora;
    if (document.hidden) return;
    if (VITRINE) balancarVitrine(agora); else if (manual) controles.update(); else moverCamera(dt);
    const chave = camera.position.toArray().map(v => v.toFixed(2)).join() + controles.target.toArray().map(v => v.toFixed(2)).join();
    if (chave !== selosEm) { selosEm = chave; orientarSelos(); }
    animarPeoes(agora, dt);
    animarDados(agora);
    animarObras(agora); animarEfeitos(agora);
    if (aguaNormal && Q.aguaAnimada && !movimentoReduzido) aguaNormal.offset.x = (aguaNormal.offset.x + dt * 0.03) % 1;   // correnteza leve do rio
    renderer.render(cena, camera);
    medirResolucao(agora);
  }
  quadro = requestAnimationFrame(laco);

  return {
    desenhar,
    lancar,
    facesParaCima,
    modelosCarregados: () => Object.keys(modelos),
    materiaisV4: () => acetinado,
    // Fundo do tabuleiro (?texturav4): arquivo, tamanho da imagem, tempo de carga e filtros da textura do miolo
    fundo: () => { const t = centro.tex; return { ...fundoInfo, aniso: t.anisotropy, anisoGpu: renderer.capabilities.getMaxAnisotropy(), mipmaps: t.generateMipmaps,
      trilinear: t.minFilter === THREE.LinearMipmapLinearFilter && t.magFilter === THREE.LinearFilter, srgb: t.colorSpace === THREE.SRGBColorSpace }; },
    prediosPremium: () => ({ ligado: PREDIOS_V2, origem: { ...origemPredio }, corrigidos: Object.keys(predioLegado),
      materiais: Object.fromEntries(Object.keys(origemPredio).filter(n => modelos[n]).map(n => { let m = null; modelos[n].traverse(o => { if (o.isMesh && !m) { const c = o.geometry.getAttribute('color'); m = { nome: o.material.name, metal: o.material.metalness, aspereza: o.material.roughness, cor: c ? c.array.constructor.name + '/' + c.itemSize : null }; } }); return [n, m]; })) }),
    // Para os testes: posição de cada peão no tabuleiro (casa mais próxima) e números do desenho
    casasDosPeoes: () => peoes.map(pe => {
      if (!pe || !pe.g.visible) return null;
      let melhor = 0, dist = 1e9;
      for (let i = 0; i < 40; i++) { const d = centroCasa(i).distanceTo(new THREE.Vector3(pe.para.x, 0, pe.para.z)); if (d < dist) { dist = d; melhor = i; } }
      return melhor;
    }),
    depurar: { camera, controles, peao: j => peoes[j] && peoes[j].g.position.toArray().map(n => +n.toFixed(2)), desejo: () => ({ mira: desejo.mira.toArray().map(n => +n.toFixed(2)), giro: +desejo.giro.toFixed(2), incl: +cam.incl.toFixed(2) }) },
    // Para os testes: o que a câmera está fazendo e onde estão peões, dados e casas na tela
    camera: () => ({ modo: movimentoReduzido ? 'geral' : foco.modo, manual, giro: cam.giro, inclinacao: cam.incl, distancia: cam.dist, distanciaGeral: distGeral }),
    peaoNaTela: j => { const pe = peoes[j]; if (!pe || !pe.g.visible) return null; const v = pe.g.position.clone().setY(0.35).project(camera), r = renderer.domElement.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; },
    casaNaTela: i => { const v = centroCasa(i).project(camera), r = renderer.domElement.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; },
    dadosNaTela: () => dados.map(d => { const v = d.malha.position.clone().project(camera), r = renderer.domElement.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }),
    // Para os testes: os 4 cantos do tabuleiro aparecem na tela?
    cantosNaTela: () => [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([x, z]) => { const p = new THREE.Vector3(x * LADO / 2, 0, z * LADO / 2).project(camera); return Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1; }),
    // Para os testes: construção desenhada em cada casa (nome da peça, nível, posição e altura)
    predios: () => Object.fromEntries(Object.entries(predios).filter(([, p]) => p.peca).map(([i, p]) => [i, { peca: p.peca.userData.nome, nivel: p.nivel, x: p.peca.position.x, z: p.peca.position.z, altura: p.peca.userData.altura, selo: (p.peca.children.find(o => o.userData.selo) || {}).position?.y ?? null }])),
    // Para os testes: ponto do tabuleiro (x, y, z) em pixels da área 3D
    naTela: (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera), r = renderer.domElement.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; },
    marcas: () => [...aneis.values()].map(a => a.userData.marca),
    personagens: () => peoes.map(pe => pe && pe.fig ? pe.fig.userData.personagem : null),
    efeitosObra: () => efeitos.size,
    obrasSubindo: () => [...obrasSubindo].map(p => +((p.children.find(o => !o.userData.lote && !o.userData.selo) || { scale: { y: 1 } }).scale.y.toFixed(3))),
    // Para os testes: cenário de teste (maquetes carregadas, faltando e texturas prontas)
    cenario: () => {
      // malhas = chamadas de desenho do cenário; sobreLogo = peças cuja caixa invade a placa do logo
      const g = cena.getObjectByName('cenario-miolo'), r = { ...cenarioInfo, pecas: [...cenarioInfo.pecas], falhas: [...cenarioInfo.falhas], malhas: 0, sobreLogo: [] };
      if (!g) return r;
      const logo = g.getObjectByName('logo-cenario'), zona = logo && new THREE.Box3().setFromObject(logo).expandByScalar(0.02);
      const rd = cenarioInfo.reservaDados;
      r.sobreDados = rd ? [...new Set(cenarioInfo.caixas.filter(c => c.x0 < rd.xmax && c.x1 > rd.xmin && c.z0 < rd.zmax && c.z1 > rd.zmin).map(c => c.id))] : [];
      r.caixas = cenarioInfo.caixas.map(c => ({ ...c })); r.definitivos = [...cenarioInfo.definitivos];
      g.traverse(o => {
        if (!o.isMesh) return; r.malhas++;
        if (!zona || !o.isInstancedMesh || !o.userData.peca) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        for (let k = 0; k < o.count; k++) {
          const b = o.geometry.boundingBox.clone().applyMatrix4(o.getMatrixAt(k, new THREE.Matrix4()));
          b.min.y = zona.min.y; b.max.y = zona.max.y;   // só a área no chão conta
          if (b.intersectsBox(zona) && !r.sobreLogo.includes(o.userData.peca)) r.sobreLogo.push(o.userData.peca);
        }
      });
      return r;
    },
    qualidade: () => qualidade,
    logoMosaico: () => { const g = cena.getObjectByName('logo-cenario'); return g && g.userData.pastilhas ? { pastilhas: g.userData.pastilhas, altura: +g.position.y.toFixed(3) } : null; },
    desempenho: () => ({ pixel: renderer.getPixelRatio(), sombras: renderer.shadowMap.enabled, triangulos: renderer.info.render.triangles, chamadas: renderer.info.render.calls, geometrias: renderer.info.memory.geometries, texturas: renderer.info.memory.textures }),
    destruir() {
      vivo = false; cancelAnimationFrame(quadro); observador.disconnect(); controles.dispose();
      renderer.domElement.removeEventListener('pointerdown', aoBaixar);
      renderer.domElement.removeEventListener('pointerup', aoSoltar);
      renderer.domElement.removeEventListener('pointermove', aoMover);
      renderer.domElement.removeEventListener('wheel', pegou);
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}
