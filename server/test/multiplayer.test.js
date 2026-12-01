/* Teste de integração: dois clientes Socket.IO reais jogando uma corrida
   inteira contra o servidor, como dois computadores diferentes. */

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { io as conectar } from 'socket.io-client';
import { carregarConfig } from '../src/config.js';
import { criarServidor } from '../src/app.js';
import { Dado, sequencia } from '../src/modelo/index.js';
import { loggerMudo, TEMPOS_ZERO } from './auxiliares.js';

// Sem URL_BACKEND, a suíte sobe o Node como antes.
// Com URL_BACKEND, fala com um servidor já no ar (Node :3000 ou Java :9092).
// eslint-disable-next-line no-restricted-properties
const urlExterna = (process.env.URL_BACKEND || '').replace(/\/$/, '');
// eslint-disable-next-line no-restricted-properties
const urlHealthz = (process.env.URL_HEALTHZ || '').replace(/\/$/, '');
const externo = urlExterna !== '';

let servidor;
let base;
const clientes = [];

before(async () => {
  if (externo) {
    base = urlExterna;
    return;
  }
  const config = carregarConfig({ PORT: '0', HOST: '127.0.0.1', TEMPO_DESCONEXAO_MS: '1000' });
  servidor = criarServidor({
    config,
    logger: loggerMudo,
    pastaDist: '/caminho/que/nao/existe',
    // Dado previsível: 5, 3, 6, 2, 4... e animação instantânea.
    opcoesSala: { tempos: TEMPOS_ZERO, criarDado: () => new Dado(6, sequencia([5, 3, 6, 2, 4, 1])) },
  });
  const { port } = await servidor.iniciar();
  base = `http://127.0.0.1:${port}`;
});

after(async () => {
  clientes.forEach((cliente) => cliente.close());
  if (servidor) {
    await servidor.encerrar();
  }
});

async function novoCliente() {
  const cliente = conectar(base, { transports: ['websocket'], reconnection: false, forceNew: true });
  clientes.push(cliente);
  await new Promise((resolve, reject) => {
    cliente.once('connect', resolve);
    cliente.once('connect_error', reject);
  });
  // Guarda tudo o que chega, para os testes consultarem.
  cliente.recebidos = [];
  cliente.onAny((evento, dados) => cliente.recebidos.push({ evento, dados }));
  return cliente;
}

const pedir = (cliente, evento, dados) => cliente.timeout(externo ? 5000 : 2000).emitWithAck(evento, dados);

function msAnimacao(jogada) {
  const anim = jogada.animacao ?? {};
  const dadoMs = anim.dadoMs ?? 600;
  const passoMs = anim.passoMs ?? 170;
  const efeitoMs = anim.efeitoMs ?? 400;
  // A folga (250 ms) entra no bloqueadoAte e não vem na jogada.
  // Tempos zerados no teste interno também zeram a folga.
  const folgaMs = dadoMs === 0 && passoMs === 0 && efeitoMs === 0 ? 0 : 250;
  const passosDado = Math.abs(jogada.casaAposDado - jogada.casaInicial);
  const passosEfeito = Math.abs(jogada.casaFinal - jogada.casaAposDado);
  const efeito = jogada.efeito ? efeitoMs + passosEfeito * passoMs : 0;
  return dadoMs + passosDado * passoMs + efeito + folgaMs;
}

function esperarFimDaAnimacao(jogada) {
  const ms = msAnimacao(jogada);
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve) => setTimeout(resolve, ms + 50));
}

function esperarEvento(cliente, evento, filtro = () => true) {
  const timeoutMs = externo ? 30000 : 2000;
  return new Promise((resolve, reject) => {
    const limite = setTimeout(() => reject(new Error(`timeout esperando ${evento}`)), timeoutMs);
    const ouvir = (dados) => {
      if (filtro(dados)) {
        clearTimeout(limite);
        cliente.off(evento, ouvir);
        resolve(dados);
      }
    };
    cliente.on(evento, ouvir);
  });
}

async function montarSala() {
  const ana = await novoCliente();
  const bruno = await novoCliente();
  const criada = await pedir(ana, 'sala:criar', { nome: 'Ana' });
  assert.equal(criada.ok, true, criada.erro);
  const entrou = await pedir(bruno, 'sala:entrar', { codigo: criada.codigo.toLowerCase(), nome: 'Bruno' });
  assert.equal(entrou.ok, true, entrou.erro);
  return { ana, bruno, codigo: criada.codigo, sessaoAna: criada, sessaoBruno: entrou };
}

test('dois clientes criam/entram na sala e jogam uma corrida completa', { timeout: 180_000 }, async () => {
  const { ana, bruno, codigo, sessaoAna, sessaoBruno } = await montarSala();
  assert.match(codigo, /^[A-Z]{4}$/);

  // O lobby chega para os dois.
  const lobbyNoBruno = await pedir(bruno, 'sala:reconectar', { codigo, token: sessaoBruno.token });
  assert.equal(lobbyNoBruno.ok, true);
  const resumo = bruno.recebidos.filter((r) => r.evento === 'sala:atualizada').at(-1).dados;
  assert.deepEqual(
    resumo.jogadores.map((j) => j.nome),
    ['Ana', 'Bruno'],
  );
  assert.equal(resumo.anfitriao, sessaoAna.jogadorId);

  // Só o anfitrião larga.
  assert.equal((await pedir(bruno, 'sala:iniciar')).ok, false);
  const estadoInicial = esperarEvento(bruno, 'jogo:estado');
  assert.equal((await pedir(ana, 'sala:iniciar')).ok, true);
  assert.equal((await estadoInicial).vez, sessaoAna.jogadorId);

  // Joga até alguém vencer, sempre pelo cliente da vez.
  const porId = { [sessaoAna.jogadorId]: ana, [sessaoBruno.jogadorId]: bruno };
  let estado = await estadoInicial;
  let ultima = null;
  for (let lance = 0; lance < 100 && !estado.encerrada; lance++) {
    const daVez = porId[estado.vez];
    const outro = daVez === ana ? bruno : ana;

    // Quem não é da vez é recusado pelo servidor. Contra um backend externo, a trava
    // da animação anterior pode ainda estar ativa por alguns ms: espera ela acabar.
    let recusada = await pedir(outro, 'jogo:rolar');
    for (let tentativa = 0; tentativa < 50 && /Aguarde a jogada anterior/.test(recusada.erro ?? ''); tentativa++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      recusada = await pedir(outro, 'jogo:rolar');
    }
    assert.equal(recusada.ok, false);
    assert.match(recusada.erro, /Não é a sua vez/);

    const chegouNoOutro = esperarEvento(outro, 'jogo:jogada');
    const resposta = await pedir(daVez, 'jogo:rolar');
    assert.equal(resposta.ok, true, resposta.erro);
    ({ jogada: ultima, estado } = await chegouNoOutro);
    await esperarFimDaAnimacao(ultima);
  }

  assert.equal(estado.encerrada, true);
  assert.equal(ultima.venceu, true);
  assert.equal(estado.vencedor, ultima.jogador.id);
  assert.equal(estado.jogadores.find((j) => j.id === ultima.jogador.id).vitorias, 1);

  // Ninguém joga depois da bandeirada; nova corrida só pelo anfitrião e gira quem larga.
  assert.equal((await pedir(ana, 'jogo:rolar')).ok, false);
  assert.equal((await pedir(bruno, 'jogo:novaCorrida')).ok, false);
  const novaCorrida = esperarEvento(bruno, 'jogo:estado', (e) => e.corrida === 2);
  assert.equal((await pedir(ana, 'jogo:novaCorrida')).ok, true);
  const estado2 = await novaCorrida;
  assert.equal(estado2.vez, sessaoBruno.jogadorId);
  assert.ok(estado2.jogadores.every((j) => j.casa === 0));
});

test('reconexão com token devolve o estado completo; token falso é recusado', async () => {
  const { ana, bruno, codigo, sessaoAna } = await montarSala();
  await pedir(ana, 'sala:iniciar');
  await pedir(ana, 'jogo:rolar');

  // Ana "recarrega a página": socket novo, mesmo token.
  ana.close();
  await esperarEvento(bruno, 'jogo:aviso', (a) => /desconectou/.test(a.mensagem));

  const anaDeNovo = await novoCliente();
  const estado = esperarEvento(anaDeNovo, 'jogo:estado');
  const resposta = await pedir(anaDeNovo, 'sala:reconectar', { codigo, token: sessaoAna.token });
  assert.equal(resposta.ok, true, resposta.erro);
  assert.equal(resposta.jogadorId, sessaoAna.jogadorId);
  assert.equal((await estado).lances, 1);

  const intruso = await novoCliente();
  const falso = await pedir(intruso, 'sala:reconectar', { codigo, token: '00000000-0000-4000-8000-000000000000' });
  assert.equal(falso.ok, false);
  const lixo = await pedir(intruso, 'sala:reconectar', { codigo, token: { $ne: null } });
  assert.equal(lixo.ok, false);
});

test('quem cai na sua vez é pulado depois do tempo de espera', { timeout: 45_000 }, async () => {
  const ana = await novoCliente();
  const bruno = await novoCliente();
  const carla = await novoCliente();
  const { codigo, jogadorId: idAna } = await pedir(ana, 'sala:criar', { nome: 'Ana' });
  const { jogadorId: idBruno } = await pedir(bruno, 'sala:entrar', { codigo, nome: 'Bruno' });
  await pedir(carla, 'sala:entrar', { codigo, nome: 'Carla' });
  await pedir(ana, 'sala:iniciar');

  const pulou = esperarEvento(bruno, 'jogo:estado', (e) => e.vez === idBruno);
  ana.close(); // Ana é a da vez e cai.
  const estado = await pulou;
  assert.equal(estado.jogadores.find((j) => j.id === idAna).ausente, true);
  const aviso = bruno.recebidos.find((r) => r.evento === 'jogo:aviso' && /Vez pulada/.test(r.dados.mensagem));
  assert.ok(aviso, 'avisa que a vez foi pulada');
});

test('validações: código inexistente, nome repetido, dados malformados, evento sem sala', async () => {
  const { codigo } = await montarSala();
  const carla = await novoCliente();

  assert.match((await pedir(carla, 'sala:entrar', { codigo: 'ZZZZ', nome: 'Carla' })).erro, /não existe/);
  assert.match((await pedir(carla, 'sala:entrar', { codigo, nome: 'ana' })).erro, /Já existe/);
  assert.equal((await pedir(carla, 'sala:entrar', 'texto')).ok, false);
  assert.equal((await pedir(carla, 'sala:criar', { nome: '' })).ok, false);
  assert.match((await pedir(carla, 'jogo:rolar')).erro, /nenhuma sala/);
});

test('sair da sala no lobby libera a vaga e passa o anfitrião', async () => {
  const { ana, bruno, sessaoBruno } = await montarSala();
  const atualizada = esperarEvento(bruno, 'sala:atualizada', (r) => r.jogadores.length === 1);
  assert.equal((await pedir(ana, 'sala:sair')).ok, true);
  const resumo = await atualizada;
  assert.equal(resumo.anfitriao, sessaoBruno.jogadorId);
});

async function lerHealthz() {
  const candidatos = [];
  if (urlHealthz) {
    candidatos.push(urlHealthz);
  }
  candidatos.push(base);
  try {
    const url = new URL(base);
    if (url.port === '9092') {
      url.port = '8080';
      candidatos.push(url.origin);
    }
  } catch {
    // base inválida: o fetch abaixo explica o erro
  }
  const vistos = [...new Set(candidatos.map((origem) => origem.replace(/\/$/, '')))];
  let ultimoErro = new Error('não foi possível ler /healthz');
  for (const origem of vistos) {
    try {
      const resposta = await fetch(`${origem}/healthz`, { signal: AbortSignal.timeout(3000) });
      if (resposta.ok) {
        return resposta;
      }
      ultimoErro = new Error(`healthz ${origem} respondeu ${resposta.status}`);
    } catch (erro) {
      ultimoErro = erro;
    }
  }
  throw ultimoErro;
}

test('/healthz conta as salas abertas', async () => {
  const resposta = await lerHealthz();
  const corpo = await resposta.json();
  assert.ok(corpo.salas >= 1);
});
