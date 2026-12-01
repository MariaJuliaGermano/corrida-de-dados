import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { io as conectar } from 'socket.io-client';
import { carregarConfig } from '../src/config.js';
import { criarServidor } from '../src/app.js';

const loggerMudo = { debug() {}, info() {}, warn() {}, error() {} };

function criarDistFalso() {
  const pasta = mkdtempSync(path.join(tmpdir(), 'corrida-dist-'));
  mkdirSync(path.join(pasta, 'assets'));
  writeFileSync(path.join(pasta, 'index.html'), '<!doctype html><title>Corrida de Dados</title><div id="raiz"></div>');
  writeFileSync(path.join(pasta, 'assets', 'app-123.js'), 'console.log("ok")');
  return pasta;
}

let pastaDist;
let servidor;
let base;

before(async () => {
  pastaDist = criarDistFalso();
  const config = carregarConfig({ PORT: '0', HOST: '127.0.0.1', APP_VERSION: 'teste' });
  servidor = criarServidor({ config, logger: loggerMudo, pastaDist, contarSalas: () => 2 });
  const endereco = await servidor.iniciar();
  base = `http://127.0.0.1:${endereco.port}`;
});

after(async () => {
  await servidor.encerrar();
  rmSync(pastaDist, { recursive: true, force: true });
});

test('GET /healthz responde 200 com status, versão, uptime e salas', async () => {
  const resposta = await fetch(`${base}/healthz`);
  assert.equal(resposta.status, 200);
  assert.match(resposta.headers.get('content-type'), /application\/json/);
  const corpo = await resposta.json();
  assert.equal(corpo.status, 'ok');
  assert.equal(corpo.versao, 'teste');
  assert.equal(typeof corpo.uptime, 'number');
  assert.equal(corpo.salas, 2);
});

test('a raiz devolve o index.html do build', async () => {
  const resposta = await fetch(`${base}/`);
  assert.equal(resposta.status, 200);
  assert.match(await resposta.text(), /Corrida de Dados/);
});

test('fallback de SPA: rota desconhecida (ex.: /sala/ABCD) devolve o index.html', async () => {
  const resposta = await fetch(`${base}/sala/ABCD`);
  assert.equal(resposta.status, 200);
  assert.match(resposta.headers.get('content-type'), /text\/html/);
  assert.match(await resposta.text(), /id="raiz"/);
});

test('serve os arquivos estáticos do build', async () => {
  const resposta = await fetch(`${base}/assets/app-123.js`);
  assert.equal(resposta.status, 200);
  assert.match(resposta.headers.get('cache-control'), /immutable/);
});

test('arquivo inexistente responde 404 em vez do index.html', async () => {
  const resposta = await fetch(`${base}/assets/nao-existe.js`);
  assert.equal(resposta.status, 404);
  const outro = await fetch(`${base}/favicon-inexistente.ico`);
  assert.equal(outro.status, 404);
});

test('POST em rota desconhecida não cai no fallback', async () => {
  const resposta = await fetch(`${base}/qualquer`, { method: 'POST' });
  assert.equal(resposta.status, 404);
});

test('não expõe o cabeçalho x-powered-by', async () => {
  const resposta = await fetch(`${base}/healthz`);
  assert.equal(resposta.headers.get('x-powered-by'), null);
});

for (const transporte of ['websocket', 'polling']) {
  test(`Socket.IO conecta na mesma porta via ${transporte}`, async () => {
    const cliente = conectar(base, { transports: [transporte], reconnection: false, forceNew: true });
    try {
      await new Promise((resolve, reject) => {
        cliente.once('connect', resolve);
        cliente.once('connect_error', reject);
      });
      assert.equal(cliente.connected, true);
    } finally {
      cliente.close();
    }
  });
}
