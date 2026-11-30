import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Dado, sequencia, Carro, Pista, Jogo, MAX_HISTORICO } from '../src/modelo/index.js';

const DOIS = [
  { id: 'a', nome: 'Ana' },
  { id: 'b', nome: 'Bruno' },
];
const TRES = [...DOIS, { id: 'c', nome: 'Carla' }];

function jogoCom(valores, participantes = DOIS) {
  return new Jogo(participantes, { dado: new Dado(6, sequencia(valores)) });
}

test('Dado sorteia de 1 a 6 e aceita aleatoriedade injetada', () => {
  assert.equal(new Dado(6, () => 0).rolar(), 1);
  assert.equal(new Dado(6, () => 0.9999).rolar(), 6);
  const dado = new Dado(6, sequencia([3, 5]));
  assert.deepEqual([dado.rolar(), dado.rolar(), dado.rolar()], [3, 5, 3]);
  const real = new Dado();
  for (let i = 0; i < 200; i++) {
    const valor = real.rolar();
    assert.ok(valor >= 1 && valor <= 6);
  }
});

test('Carro nunca sai da pista', () => {
  const carro = new Carro('#000');
  assert.equal(carro.mover(-3, 24), 0);
  assert.equal(carro.mover(30, 24), 24);
});

test('Pista tem turbo em 4/11/17 e óleo em 8/15/21, chegada na 24', () => {
  const pista = new Pista();
  assert.equal(pista.chegada, 24);
  for (const casa of [4, 11, 17]) {
    assert.equal(pista.efeitoEm(casa).passos, 3);
  }
  for (const casa of [8, 15, 21]) {
    assert.equal(pista.efeitoEm(casa).passos, -3);
  }
  assert.equal(pista.efeitoEm(5), null);
  assert.equal(pista.toJSON().especiais.length, 6);
});

test('precisa de 2 a 4 pilotos', () => {
  assert.throws(() => new Jogo([{ id: 'a', nome: 'A' }]));
  assert.throws(() => new Jogo([1, 2, 3, 4, 5].map((n) => ({ id: `${n}`, nome: `${n}` }))));
});

test('jogada simples anda o valor do dado e passa a vez', () => {
  const jogo = jogoCom([2]);
  const jogada = jogo.jogar('a');
  assert.equal(jogada.valor, 2);
  assert.equal(jogada.casaFinal, 2);
  assert.equal(jogada.jogaDeNovo, false);
  assert.equal(jogo.jogadorDaVez.id, 'b');
});

test('turbo avança +3 e óleo volta −3', () => {
  const jogo = jogoCom([4, 2, 4]);
  const turbo = jogo.jogar('a'); // 0 → 4 (turbo) → 7
  assert.equal(turbo.efeito.tipo, 'turbo');
  assert.equal(turbo.casaAposDado, 4);
  assert.equal(turbo.casaFinal, 7);
  jogo.jogar('b');
  const outroTurbo = jogo.jogar('a'); // 7 → 11 (turbo) → 14
  assert.equal(outroTurbo.casaFinal, 14);

  const jogo2 = jogoCom([5, 1, 3]);
  jogo2.jogar('a'); // 5
  jogo2.jogar('b');
  const derrapou = jogo2.jogar('a'); // 5 → 8 (óleo) → 5
  assert.equal(derrapou.efeito.tipo, 'oleo');
  assert.equal(derrapou.casaFinal, 5);
});

test('tirou 6 joga de novo', () => {
  const jogo = jogoCom([6, 1]);
  const jogada = jogo.jogar('a');
  assert.equal(jogada.jogaDeNovo, true);
  assert.equal(jogo.jogadorDaVez.id, 'a');
  jogo.jogar('a');
  assert.equal(jogo.jogadorDaVez.id, 'b');
});

test('recusa jogada fora da vez', () => {
  const jogo = jogoCom([1]);
  assert.throws(() => jogo.jogar('b'), /vez de Ana/);
});

test('chegada na 24 encerra, soma vitória e bloqueia novas jogadas', () => {
  // Ana: 6,6,6 = 18, joga de novo, depois 6 → 24.
  const jogo = jogoCom([6, 6, 6, 6]);
  jogo.jogar('a');
  jogo.jogar('a');
  jogo.jogar('a');
  const final = jogo.jogar('a');
  assert.equal(final.venceu, true);
  assert.equal(final.jogaDeNovo, false);
  assert.equal(jogo.encerrada, true);
  assert.equal(jogo.estado().vencedor, 'a');
  assert.equal(jogo.buscar('a').vitorias, 1);
  assert.throws(() => jogo.jogar('a'), /terminou/);
});

test('a rodada aumenta quando a vez volta para quem largou', () => {
  const jogo = jogoCom([1], TRES);
  assert.equal(jogo.rodada, 1);
  jogo.jogar('a');
  jogo.jogar('b');
  assert.equal(jogo.rodada, 1);
  jogo.jogar('c');
  assert.equal(jogo.rodada, 2);
});

test('nova corrida zera a pista, mantém vitórias e gira quem larga', () => {
  const jogo = jogoCom([6, 6, 6, 6, 1]);
  for (let i = 0; i < 4; i++) {
    jogo.jogar('a');
  }
  jogo.novaCorrida();
  const estado = jogo.estado();
  assert.equal(estado.corrida, 2);
  assert.equal(estado.vez, 'b');
  assert.equal(estado.largou, 'b');
  assert.equal(estado.encerrada, false);
  assert.equal(estado.historico.length, 0);
  assert.ok(estado.jogadores.every((j) => j.casa === 0));
  assert.equal(jogo.buscar('a').vitorias, 1);
  jogo.novaCorrida();
  assert.equal(jogo.estado().vez, 'a');
});

test('ausentes são pulados na passagem de vez', () => {
  const jogo = jogoCom([1], TRES);
  jogo.definirAusente('b', true);
  jogo.jogar('a');
  assert.equal(jogo.jogadorDaVez.id, 'c');
  jogo.jogar('c');
  assert.equal(jogo.jogadorDaVez.id, 'a');
  assert.equal(jogo.rodada, 2);
  jogo.definirAusente('b', false);
  jogo.jogar('a');
  assert.equal(jogo.jogadorDaVez.id, 'b');
});

test('histórico guarda só os últimos 12 lances', () => {
  const jogo = jogoCom([1]);
  for (let i = 0; i < 20; i++) {
    jogo.jogar(jogo.jogadorDaVez.id);
  }
  const { historico, lances } = jogo.estado();
  assert.equal(lances, 20);
  assert.equal(historico.length, MAX_HISTORICO);
  assert.equal(historico.at(-1).numero, 20);
  assert.equal(historico[0].numero, 9);
});

test('estado traz pista, classificação e jogadores', () => {
  const jogo = jogoCom([3, 5]);
  jogo.jogar('a');
  jogo.jogar('b');
  const estado = jogo.estado();
  assert.equal(estado.pista.chegada, 24);
  assert.deepEqual(estado.classificacao, ['b', 'a']);
  assert.deepEqual(
    estado.jogadores.map((j) => [j.id, j.casa, j.cor]),
    [
      ['a', 3, '#D7263D'],
      ['b', 5, '#1B6CA8'],
    ],
  );
  // É JSON puro: dá para mandar pelo socket.
  assert.deepEqual(JSON.parse(JSON.stringify(estado)), estado);
});
