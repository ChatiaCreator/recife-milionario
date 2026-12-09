import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { FACES, orientarDado } from '../js/dados3d.js';
import { Vector3 } from '../js/vendor/three-0.187.min.js';

const require = createRequire(import.meta.url);
const { criarPartida, aplicarAcao, DELEGACIA } = require('../js/regras.js');
const partida = () => criarPartida({ jogadores: [{ name: 'Ana' }, { name: 'Beto' }], mode: 'classic', seed: 23 });
const rolar = (estado, dice) => {
  const jogada = aplicarAcao(estado, { type: 'roll', player: estado.turn, dice });
  assert.equal(jogada.ok, true, jogada.erro);
  return jogada.estado;
};

// Normais das faces na ordem do BoxGeometry.
const normais = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
function faceSuperior(valor, giro) {
  const orientacao = orientarDado(valor, giro);
  const face = normais.findIndex(normal => new Vector3(...normal).applyQuaternion(orientacao).y > 0.99999);
  return FACES[face];
}

assert.deepEqual([...FACES].sort(), [1, 2, 3, 4, 5, 6]);
for (let face = 0; face < FACES.length; face += 2) assert.equal(FACES[face] + FACES[face + 1], 7);

for (let a = 1; a <= 6; a++) {
  for (let b = 1; b <= 6; b++) {
    const anterior = partida();
    const novo = rolar(anterior, [a, b]);
    assert.deepEqual(novo.dice, [a, b]);
    assert.equal(novo.last, a + b);
    assert.deepEqual(novo.lastMove, { player: 0, from: 0, steps: a + b });
    assert.deepEqual([faceSuperior(novo.dice[0], -0.29), faceSuperior(novo.dice[1], 0.29)], [a, b]);
    assert.equal(anterior.players[0].pos, 0);
  }
}

const terceiroPar = partida();
terceiroPar.players[0].pos = 14;
terceiroPar.doubles = 2;
terceiroPar.lastMove = { player: 0, from: 8, steps: 6 };
const preso = rolar(terceiroPar, [3, 3]);
assert.equal(preso.players[0].pos, DELEGACIA);
assert.equal(preso.lastMove, null);

const volta = partida();
volta.players[0].pos = 39;
const cruzouPartida = rolar(volta, [1, 2]);
assert.equal(cruzouPartida.players[0].pos, 2);
assert.deepEqual(cruzouPartida.lastMove, { player: 0, from: 39, steps: 3 });

console.log('36 combinações, faces opostas, volta na Partida e terceira dupla.');
