import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GerenciadorSalas } from '../src/salas/GerenciadorSalas.js';
import { ErroJogo } from '../src/validacao.js';
import { criarRelogio } from './auxiliares.js';

function criarGerenciador(opcoes = {}) {
  const relogio = criarRelogio();
  const gerenciador = new GerenciadorSalas({
    tempoLimpezaSalaMs: 300000,
    temporizador: relogio.temporizador,
    opcoesSala: { agora: relogio.agora },
    ...opcoes,
  });
  return { gerenciador, relogio };
}

test('cria salas com código de 4 letras, sem I nem O, e sem repetir', () => {
  const { gerenciador } = criarGerenciador();
  const codigos = new Set();
  for (let i = 0; i < 50; i++) {
    const sala = gerenciador.criar();
    assert.match(sala.codigo, /^[A-HJ-NP-Z]{4}$/);
    codigos.add(sala.codigo);
  }
  assert.equal(codigos.size, 50);
  assert.equal(gerenciador.contar(), 50);
});

test('gera outro código quando o sorteado já existe', () => {
  const valores = [0, 0, 0, 0, 0, 0, 0, 0.05];
  let i = 0;
  const { gerenciador } = criarGerenciador({ aleatorio: () => valores[i++ % valores.length] });
  assert.equal(gerenciador.criar().codigo, 'AAAA');
  assert.equal(gerenciador.criar().codigo, 'AAAB');
});

test('respeita MAX_SALAS', () => {
  const { gerenciador } = criarGerenciador({ maxSalas: 2 });
  gerenciador.criar();
  gerenciador.criar();
  assert.throws(() => gerenciador.criar(), ErroJogo);
});

test('obter devolve a sala ou null', () => {
  const { gerenciador } = criarGerenciador();
  const sala = gerenciador.criar();
  assert.equal(gerenciador.obter(sala.codigo), sala);
  assert.equal(gerenciador.obter('ZZZZ'), null);
});

test('remove a sala que ficou vazia depois do tempo de limpeza', () => {
  const { gerenciador, relogio } = criarGerenciador();
  const sala = gerenciador.criar();
  const ana = sala.adicionar('Ana', 's1');
  sala.desconectar('s1');
  relogio.avancar(299999);
  assert.equal(gerenciador.contar(), 1);
  relogio.avancar(1);
  assert.equal(gerenciador.contar(), 0);
  assert.equal(ana.timer, null);
});

test('não remove a sala se alguém voltar antes da limpeza', () => {
  const { gerenciador, relogio } = criarGerenciador();
  const sala = gerenciador.criar();
  const ana = sala.adicionar('Ana', 's1');
  sala.desconectar('s1');
  relogio.avancar(10000); // antes de perder a vaga do lobby (20 s)
  sala.reconectar(ana.token, 's2');
  relogio.avancar(400000);
  assert.equal(gerenciador.contar(), 1);
});

test('sala criada e nunca ocupada também é limpa', () => {
  const { gerenciador, relogio } = criarGerenciador();
  gerenciador.criar();
  relogio.avancar(300000);
  assert.equal(gerenciador.contar(), 0);
});

test('encerrar remove tudo e cancela os timers', () => {
  const { gerenciador, relogio } = criarGerenciador();
  const sala = gerenciador.criar();
  sala.adicionar('Ana', 's1');
  sala.desconectar('s1');
  gerenciador.encerrar();
  assert.equal(gerenciador.contar(), 0);
  assert.equal(relogio.pendentes(), 0);
});
