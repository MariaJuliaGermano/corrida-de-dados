import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarConfig, ErroConfig } from '../src/config.js';

test('usa os padrões do contrato de deploy quando o ambiente está vazio', () => {
  const config = carregarConfig({});
  assert.equal(config.nodeEnv, 'development');
  assert.equal(config.producao, false);
  assert.equal(config.port, 3000);
  assert.equal(config.host, '0.0.0.0');
  assert.deepEqual(config.corsOrigin, []);
  assert.equal(config.logLevel, 'info');
  assert.equal(config.tempoDesconexaoMs, 20000);
  assert.equal(config.tempoLimpezaSalaMs, 300000);
  assert.equal(config.maxSalas, 100);
  assert.equal(config.appVersion, 'dev');
});

test('lê valores válidos do ambiente', () => {
  const config = carregarConfig({
    NODE_ENV: 'production',
    PORT: '8080',
    HOST: '127.0.0.1',
    CORS_ORIGIN: 'https://jogo.exemplo.com, http://localhost:5173/',
    LOG_LEVEL: 'DEBUG',
    TEMPO_DESCONEXAO_MS: '5000',
    TEMPO_LIMPEZA_SALA_MS: '60000',
    MAX_SALAS: '10',
    APP_VERSION: 'abc123',
  });
  assert.equal(config.producao, true);
  assert.equal(config.port, 8080);
  assert.equal(config.host, '127.0.0.1');
  assert.deepEqual(config.corsOrigin, ['https://jogo.exemplo.com', 'http://localhost:5173']);
  assert.equal(config.logLevel, 'debug');
  assert.equal(config.tempoDesconexaoMs, 5000);
  assert.equal(config.tempoLimpezaSalaMs, 60000);
  assert.equal(config.maxSalas, 10);
  assert.equal(config.appVersion, 'abc123');
});

test('valores vazios caem no padrão', () => {
  const config = carregarConfig({ PORT: '', CORS_ORIGIN: '  ', APP_VERSION: '' });
  assert.equal(config.port, 3000);
  assert.deepEqual(config.corsOrigin, []);
  assert.equal(config.appVersion, 'dev');
});

test('recusa valores inválidos com mensagem clara', () => {
  const casos = [
    { PORT: 'abc' },
    { PORT: '70000' },
    { PORT: '-1' },
    { NODE_ENV: 'staging' },
    { LOG_LEVEL: 'verbose' },
    { TEMPO_DESCONEXAO_MS: '10' },
    { MAX_SALAS: '0' },
    { CORS_ORIGIN: 'nao-e-url' },
    { CORS_ORIGIN: 'https://jogo.exemplo.com/caminho' },
    { CORS_ORIGIN: 'ftp://jogo.exemplo.com' },
  ];
  for (const env of casos) {
    assert.throws(() => carregarConfig(env), ErroConfig, `deveria recusar ${JSON.stringify(env)}`);
  }
});

test('a configuração é imutável', () => {
  const config = carregarConfig({});
  // Módulos ES rodam em modo estrito: atribuir em objeto congelado lança TypeError.
  assert.throws(() => {
    config.port = 1;
  }, TypeError);
});
