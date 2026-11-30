import { test } from 'node:test';
import assert from 'node:assert/strict';
import { io as conectar } from 'socket.io-client';
import { carregarConfig } from '../src/config.js';
import { criarServidor } from '../src/app.js';

const loggerMudo = { debug() {}, info() {}, warn() {}, error() {} };

test('encerrar() avisa os clientes, fecha tudo e é idempotente', async () => {
  const config = carregarConfig({ PORT: '0', HOST: '127.0.0.1' });
  const servidor = criarServidor({ config, logger: loggerMudo, pastaDist: '/caminho/que/nao/existe' });
  const { port } = await servidor.iniciar();

  const cliente = conectar(`http://127.0.0.1:${port}`, { transports: ['websocket'], reconnection: false });
  await new Promise((resolve, reject) => {
    cliente.once('connect', resolve);
    cliente.once('connect_error', reject);
  });

  const aviso = new Promise((resolve) => cliente.once('jogo:aviso', resolve));

  const inicio = Date.now();
  const primeira = servidor.encerrar();
  const segunda = servidor.encerrar();
  assert.equal(primeira, segunda);

  const recebido = await aviso;
  assert.match(recebido.mensagem, /reiniciando/);

  await primeira;
  assert.ok(Date.now() - inicio < 10000, 'precisa encerrar em menos de 10 s');
  assert.equal(servidor.httpServer.listening, false);
  cliente.close();
});

test('sem build do cliente, rotas de página respondem 503 explicando o motivo', async () => {
  const config = carregarConfig({ PORT: '0', HOST: '127.0.0.1' });
  const servidor = criarServidor({ config, logger: loggerMudo, pastaDist: '/caminho/que/nao/existe' });
  const { port } = await servidor.iniciar();
  try {
    const resposta = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(resposta.status, 503);
    assert.match(await resposta.text(), /npm run build/);
    const saude = await fetch(`http://127.0.0.1:${port}/healthz`);
    assert.equal(saude.status, 200);
  } finally {
    await servidor.encerrar();
  }
});

test('criarLogger nunca escreve tokens', async () => {
  const { criarLogger } = await import('../src/logger.js');
  const linhas = [];
  const saida = { write: (texto) => linhas.push(texto) };
  const logger = criarLogger('debug', { out: saida, err: saida });

  logger.info('sala_entrou', { jogadorId: 'j1', token: 'segredo-123', dados: { tokenSala: 'x' } });

  assert.equal(linhas.length, 1);
  assert.ok(linhas[0].endsWith('\n'));
  assert.doesNotMatch(linhas[0], /segredo-123/);
  const json = JSON.parse(linhas[0]);
  assert.equal(json.evento, 'sala_entrou');
  assert.equal(json.token, '[oculto]');
  assert.equal(json.dados.tokenSala, '[oculto]');
  assert.equal(json.jogadorId, 'j1');
});

test('criarLogger respeita o LOG_LEVEL', async () => {
  const { criarLogger } = await import('../src/logger.js');
  const linhas = [];
  const saida = { write: (texto) => linhas.push(texto) };
  const logger = criarLogger('warn', { out: saida, err: saida });
  logger.debug('a');
  logger.info('b');
  logger.warn('c');
  logger.error('d');
  assert.deepEqual(linhas.map((l) => JSON.parse(l).evento), ['c', 'd']);
});
