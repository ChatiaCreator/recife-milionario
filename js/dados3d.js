import * as THREE from './vendor/three-0.187.min.js';

// Ordem dos materiais do BoxGeometry: +X, -X, +Y, -Y, +Z, -Z.
export const FACES = [1, 6, 2, 5, 3, 4];
const NORMAIS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
  .map(normal => new THREE.Vector3(...normal));
const CIMA = new THREE.Vector3(0, 1, 0);
const SEGMENTOS = 12;
const MEIO = 0.34;
const RAIO = 0.065;
const ALTURA_BANDEJA = 0.07;
const PONTOS = [
  [], [[1, 1]], [[0, 0], [2, 2]], [[0, 0], [1, 1], [2, 2]],
  [[0, 0], [2, 0], [0, 2], [2, 2]], [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
];

export function orientarDado(valor, giro = 0) {
  const faceParaCima = new THREE.Quaternion().setFromUnitVectors(NORMAIS[FACES.indexOf(valor)], CIMA);
  return new THREE.Quaternion().setFromAxisAngle(CIMA, giro).multiply(faceParaCima);
}

function arredondarDado() {
  const lado = MEIO * 2;
  const caixa = new THREE.BoxGeometry(lado, lado, lado, SEGMENTOS, SEGMENTOS, SEGMENTOS);
  const { position, normal } = caixa.attributes;
  const vertice = new THREE.Vector3(), interior = new THREE.Vector3(), direcao = new THREE.Vector3();
  const limite = MEIO - RAIO;
  for (let i = 0; i < position.count; i++) {
    vertice.fromBufferAttribute(position, i);
    interior.copy(vertice).clampScalar(-limite, limite);
    direcao.subVectors(vertice, interior).normalize();
    vertice.copy(interior).addScaledVector(direcao, RAIO);
    position.setXYZ(i, vertice.x, vertice.y, vertice.z);
    normal.setXYZ(i, direcao.x, direcao.y, direcao.z);
  }
  return caixa;
}

export function criarDados(cena, movimentoReduzido) {
  const geometria = arredondarDado();
  // A arte existente já tem dados pintados. A bandeja dá às peças jogáveis
  // um fundo próprio e mantém legível o resultado sobre a ilustração.
  const centro = new THREE.Vector3(-0.35, 0, 2.18);
  const borda = new THREE.Mesh(geometria, new THREE.MeshStandardMaterial({
    color: 0xb98835, metalness: 0.32, roughness: 0.4,
  }));
  borda.scale.set(4.8, 0.1, 3.65);
  borda.position.copy(centro).setY(0.034);
  const feltro = new THREE.Mesh(geometria, new THREE.MeshStandardMaterial({
    color: 0x092944, roughness: 0.85,
  }));
  feltro.scale.set(4.57, 0.055, 3.41);
  feltro.position.copy(centro).setY(ALTURA_BANDEJA - MEIO * feltro.scale.y);
  feltro.receiveShadow = true;
  cena.add(borda, feltro);

  const materiais = FACES.map(valor => {
    const tela = document.createElement('canvas');
    tela.width = tela.height = 128;
    const g = tela.getContext('2d');
    g.fillStyle = '#fff5dc';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#161412';
    for (const [x, y] of PONTOS[valor]) {
      g.beginPath();
      g.arc(31 + x * 33, 31 + y * 33, 9, 0, Math.PI * 2);
      g.fill();
    }
    const textura = new THREE.CanvasTexture(tela);
    textura.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: textura, roughness: 0.37 });
  });
  const dados = [-1, 1].map(lado => {
    const malha = new THREE.Mesh(geometria, materiais);
    malha.castShadow = true;
    const repouso = new THREE.Vector3(centro.x + lado * 0.57, MEIO + ALTURA_BANDEJA, centro.z + lado * 0.13);
    malha.position.copy(repouso);
    cena.add(malha);
    return { malha, repouso, lado, inicio: new THREE.Vector3(), giroInicial: new THREE.Quaternion(), alvo: new THREE.Quaternion() };
  });

  let fase = 'repouso', iniciou = 0, duracao = 1;
  let valores = [0, 0];
  const rotacao = new THREE.Quaternion(), eixos = new THREE.Euler();

  return {
    sincronizar(resultado, rolando, rapido, agora) {
      if (rolando) {
        if (valores[0] === 0) {
          valores = resultado.slice();
          dados.forEach((dado, k) => dado.malha.quaternion.copy(orientarDado(valores[k], dado.lado * 0.29)));
        }
        if (fase !== 'lancamento') {
          fase = 'lancamento';
          iniciou = agora;
          duracao = rapido ? 220 : 765;
        }
        return;
      }
      const caiu = fase === 'lancamento';
      if (!caiu && resultado.every((valor, k) => valor === valores[k])) return;
      valores = resultado.slice();
      fase = caiu && !movimentoReduzido ? 'pouso' : 'repouso';
      iniciou = agora;
      duracao = rapido ? 95 : 280;
      dados.forEach((dado, k) => {
        dado.alvo.copy(orientarDado(valores[k], dado.lado * 0.29));
        dado.inicio.copy(dado.malha.position);
        dado.giroInicial.copy(dado.malha.quaternion);
        if (fase === 'repouso') {
          dado.malha.position.copy(dado.repouso);
          dado.malha.quaternion.copy(dado.alvo);
        }
      });
    },
    animar(agora) {
      if (fase === 'repouso' || (fase === 'lancamento' && movimentoReduzido)) return false;
      const t = Math.max(0, Math.min(1, (agora - iniciou) / duracao));
      for (const dado of dados) {
        const { malha, repouso, lado } = dado;
        if (fase === 'lancamento') {
          malha.position.set(
            centro.x + lado * (0.36 + t * 0.27),
            repouso.y + 0.30 + Math.sin(t * Math.PI) * 0.64,
            repouso.z - 0.75 + t * 0.55,
          );
          eixos.set(t * 16 + lado, t * 9 * lado, t * 12 + lado);
          malha.quaternion.copy(rotacao.setFromEuler(eixos));
        } else {
          const progresso = 1 - (1 - t) ** 2;
          malha.position.lerpVectors(dado.inicio, repouso, progresso);
          malha.position.y += Math.sin(t * Math.PI) * 0.15;
          malha.quaternion.slerpQuaternions(dado.giroInicial, dado.alvo, progresso);
        }
      }
      if (t === 1 && fase === 'pouso') fase = 'repouso';
      return true;
    },
  };
}
