import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ErroJogo, validarNome, validarCodigo, validarToken, validarDados } from '../src/validacao.js';

test('validarNome limpa espaços e aceita acentos', () => {
  assert.equal(validarNome('  João   Pedro '), 'João Pedro');
  assert.equal(validarNome("D'Ávila"), "D'Ávila");
});

test('validarNome recusa vazio, longo, não-texto e símbolos estranhos', () => {
  for (const nome of ['', '   ', 'a'.repeat(16), 42, null, undefined, '<script>', 'a\nb\u0000']) {
    assert.throws(() => validarNome(nome), ErroJogo, `deveria recusar ${JSON.stringify(nome)}`);
  }
});

test('validarCodigo normaliza para maiúsculas e exige 4 letras válidas', () => {
  assert.equal(validarCodigo(' kxpt '), 'KXPT');
  for (const codigo of ['ABC', 'ABCDE', 'AB1D', 'ABIO', 12, null]) {
    assert.throws(() => validarCodigo(codigo), ErroJogo);
  }
});

test('validarToken aceita só UUID', () => {
  assert.doesNotThrow(() => validarToken('2f1b6b8e-9a51-4d2a-8c0e-1b2c3d4e5f60'));
  for (const token of ['', 'abc', 123, null, '2f1b6b8e-9a51-4d2a-8c0e-1b2c3d4e5f6']) {
    assert.throws(() => validarToken(token), ErroJogo);
  }
});

test('validarDados aceita objeto ou nada', () => {
  assert.deepEqual(validarDados(undefined), {});
  assert.deepEqual(validarDados({ a: 1 }), { a: 1 });
  assert.throws(() => validarDados('x'), ErroJogo);
  assert.throws(() => validarDados([1]), ErroJogo);
});
