import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sala, duracaoAnimacao, TEMPOS_ANIMACAO_PADRAO } from '../src/salas/Sala.js';
import { Dado, sequencia } from '../src/modelo/index.js';
import { ErroJogo } from '../src/validacao.js';
import { criarRelogio } from './auxiliares.js';

function criarSala({ valores = [1], tempos, tempoDesconexaoMs = 20000 } = {}) {
  const relogio = criarRelogio();
  const sala = new Sala('ABCD', {
    tempoDesconexaoMs,
    tempos,
    agora: relogio.agora,
    temporizador: relogio.temporizador,
    criarDado: () => new Dado(6, sequencia(valores)),
  });
  const eventos = [];
  for (const nome of ['atualizada', 'estado', 'jogada', 'aviso', 'substituido', 'vazia', 'ocupada']) {
    sala.on(nome, (dados) => eventos.push({ nome, dados }));
  }
  return { sala, relogio, eventos };
}

function salaJogando(opcoes) {
  const contexto = criarSala(opcoes);
  const ana = contexto.sala.adicionar('Ana', 's-ana');
  const bruno = contexto.sala.adicionar('Bruno', 's-bruno');
  contexto.sala.iniciar(ana.id);
  return { ...contexto, ana, bruno };
}

test('o primeiro a entrar vira anfitrião e recebe id e token', () => {
  const { sala } = criarSala();
  const ana = sala.adicionar('  Ana  ', 's1');
  assert.equal(ana.nome, 'Ana');
  assert.match(ana.token, /^[0-9a-f-]{36}$/);
  assert.equal(sala.anfitriao, ana.id);
  const bruno = sala.adicionar('Bruno', 's2');
  assert.equal(sala.anfitriao, ana.id);
  assert.notEqual(ana.id, bruno.id);
});

test('recusa nome repetido (sem diferenciar maiúsculas/acentos) e sala cheia', () => {
  const { sala } = criarSala();
  sala.adicionar('Ana', 's1');
  assert.throws(() => sala.adicionar('ana', 's2'), ErroJogo);
  assert.throws(() => sala.adicionar('Ãna', 's2'), ErroJogo);
  sala.adicionar('B', 's2');
  sala.adicionar('C', 's3');
  sala.adicionar('D', 's4');
  assert.throws(() => sala.adicionar('E', 's5'), /cheia/);
});

test('o resumo não expõe tokens', () => {
  const { sala } = criarSala();
  sala.adicionar('Ana', 's1');
  assert.doesNotMatch(JSON.stringify(sala.resumo()), /token/);
  assert.equal(sala.resumo().jogadores[0].cor, '#D7263D');
});

test('só o anfitrião inicia, e com 2 ou mais pilotos', () => {
  const { sala, eventos } = criarSala();
  const ana = sala.adicionar('Ana', 's1');
  assert.throws(() => sala.iniciar(ana.id), /pelo menos 2/);
  const bruno = sala.adicionar('Bruno', 's2');
  assert.throws(() => sala.iniciar(bruno.id), /anfitrião/);
  sala.iniciar(ana.id);
  assert.equal(sala.status, 'jogando');
  assert.ok(eventos.some((e) => e.nome === 'estado'));
  assert.throws(() => sala.adicionar('Carla', 's3'), /já começou/);
  assert.throws(() => sala.iniciar(ana.id), /já começou/);
});

test('rolar valida a vez e emite a jogada com o estado', () => {
  const { sala, ana, bruno, eventos } = salaJogando({ valores: [3] });
  assert.throws(() => sala.rolar(bruno.id), /vez de Ana/);
  const jogada = sala.rolar(ana.id);
  assert.equal(jogada.valor, 3);
  assert.deepEqual(jogada.animacao, { dadoMs: 600, passoMs: 170, efeitoMs: 400 });
  const evento = eventos.find((e) => e.nome === 'jogada');
  assert.equal(evento.dados.estado.vez, bruno.id);
});

test('bloqueia novas jogadas até a animação terminar', () => {
  const { sala, ana, bruno, relogio } = salaJogando({ valores: [3] });
  const jogada = sala.rolar(ana.id);
  const duracao = duracaoAnimacao(jogada);
  assert.equal(duracao, 600 + 3 * 170 + 250);
  assert.throws(() => sala.rolar(bruno.id), /Aguarde/);
  relogio.avancar(duracao - 1);
  assert.throws(() => sala.rolar(bruno.id), /Aguarde/);
  relogio.avancar(1);
  assert.doesNotThrow(() => sala.rolar(bruno.id));
});

test('a duração inclui o efeito de turbo/óleo', () => {
  const jogada = { casaInicial: 0, casaAposDado: 4, casaFinal: 7, efeito: { passos: 3 } };
  const t = TEMPOS_ANIMACAO_PADRAO;
  assert.equal(duracaoAnimacao(jogada), t.dadoMs + 4 * t.passoMs + t.efeitoMs + 3 * t.passoMs + t.folgaMs);
});

test('jogador da vez que cai tem a vez pulada depois do tempo de espera', () => {
  const contexto = criarSala({ valores: [1], tempos: { dadoMs: 0, passoMs: 0, efeitoMs: 0, folgaMs: 0 } });
  const { sala, relogio, eventos } = contexto;
  const ana = sala.adicionar('Ana', 's1');
  const bruno = sala.adicionar('Bruno', 's2');
  const carla = sala.adicionar('Carla', 's3');
  sala.iniciar(ana.id);

  sala.desconectar('s1');
  assert.equal(sala.jogo.jogadorDaVez.id, ana.id, 'ainda espera a Ana');
  relogio.avancar(19999);
  assert.equal(sala.jogo.jogadorDaVez.id, ana.id);
  relogio.avancar(1);
  assert.equal(sala.jogo.jogadorDaVez.id, bruno.id);
  assert.ok(eventos.some((e) => e.nome === 'aviso' && /Vez pulada/.test(e.dados)));

  // Ana continua sendo pulada enquanto estiver fora.
  sala.rolar(bruno.id);
  sala.rolar(carla.id);
  assert.equal(sala.jogo.jogadorDaVez.id, bruno.id);

  // Ela volta com o token e entra de novo na rotação.
  sala.reconectar(ana.token, 's1-novo');
  sala.rolar(bruno.id);
  sala.rolar(carla.id);
  assert.equal(sala.jogo.jogadorDaVez.id, ana.id);
});

test('quem volta antes do tempo não perde a vez', () => {
  const { sala, ana, relogio } = salaJogando();
  sala.desconectar('s-ana');
  relogio.avancar(5000);
  sala.reconectar(ana.token, 's-ana-2');
  relogio.avancar(60000);
  assert.equal(sala.jogo.jogadorDaVez.id, ana.id);
});

test('com só 1 piloto online a partida pausa', () => {
  const { sala, ana, bruno, eventos } = salaJogando();
  sala.desconectar('s-bruno');
  assert.equal(sala.pausada, true);
  assert.throws(() => sala.rolar(ana.id), /pausada/);
  sala.reconectar(bruno.token, 's-bruno-2');
  assert.equal(sala.pausada, false);
  assert.doesNotThrow(() => sala.rolar(ana.id));
  assert.ok(eventos.some((e) => e.nome === 'aviso' && /Bruno voltou/.test(e.dados)));
});

test('reconectar com token desconhecido falha; abrir em outra aba substitui a anterior', () => {
  const { sala, eventos } = criarSala();
  const ana = sala.adicionar('Ana', 's1');
  assert.throws(() => sala.reconectar('00000000-0000-0000-0000-000000000000', 's9'), ErroJogo);
  sala.reconectar(ana.token, 's2');
  assert.deepEqual(
    eventos.filter((e) => e.nome === 'substituido').map((e) => e.dados),
    ['s1'],
  );
  assert.equal(sala.buscarPorSocket('s2').id, ana.id);
  // O socket antigo caindo não derruba a vaga.
  sala.desconectar('s1');
  assert.equal(sala.buscar(ana.id).online, true);
});

test('anfitrião que sai passa o posto para o próximo online', () => {
  const { sala } = criarSala();
  const ana = sala.adicionar('Ana', 's1');
  const bruno = sala.adicionar('Bruno', 's2');
  sala.sair(ana.id);
  assert.equal(sala.anfitriao, bruno.id);
  assert.equal(sala.participantes.length, 1, 'no lobby a vaga é liberada');
});

test('anfitrião que cai e não volta perde o posto', () => {
  const { sala, ana, bruno, relogio } = salaJogando();
  sala.desconectar('s-ana');
  assert.equal(sala.anfitriao, ana.id);
  relogio.avancar(20000);
  assert.equal(sala.anfitriao, bruno.id);
});

test('no lobby, quem cai e não volta perde a vaga', () => {
  const { sala, relogio } = criarSala();
  sala.adicionar('Ana', 's1');
  sala.adicionar('Bruno', 's2');
  sala.desconectar('s2');
  relogio.avancar(20000);
  assert.deepEqual(
    sala.participantes.map((p) => p.nome),
    ['Ana'],
  );
});

test('sair durante a corrida mantém o carro na pista, mas o piloto é pulado e não volta', () => {
  const contexto = criarSala({ valores: [1], tempos: { dadoMs: 0, passoMs: 0, efeitoMs: 0, folgaMs: 0 } });
  const { sala } = contexto;
  const ana = sala.adicionar('Ana', 's1');
  const bruno = sala.adicionar('Bruno', 's2');
  const carla = sala.adicionar('Carla', 's3');
  sala.iniciar(ana.id);
  sala.sair(ana.id);
  assert.equal(sala.jogo.jogadorDaVez.id, bruno.id);
  assert.equal(sala.anfitriao, bruno.id);
  assert.equal(sala.estado().jogadores.length, 3);
  assert.throws(() => sala.reconectar(ana.token, 's1b'), ErroJogo);
  assert.throws(() => sala.rolar(ana.id), /não está nesta sala/);
  sala.rolar(bruno.id);
  sala.rolar(carla.id);
  assert.equal(sala.jogo.jogadorDaVez.id, bruno.id);
});

test('nova corrida: só o anfitrião, e gira quem larga', () => {
  const { sala, ana, bruno, eventos } = salaJogando({ valores: [2] });
  assert.throws(() => sala.novaCorrida(bruno.id), /anfitrião/);
  sala.novaCorrida(ana.id);
  const estado = eventos.filter((e) => e.nome === 'estado').at(-1).dados;
  assert.equal(estado.corrida, 2);
  assert.equal(estado.vez, bruno.id);
});

test('avisa quando a sala fica vazia e quando volta a ter gente', () => {
  const { sala, eventos } = criarSala();
  const ana = sala.adicionar('Ana', 's1');
  sala.desconectar('s1');
  sala.reconectar(ana.token, 's2');
  assert.deepEqual(
    eventos.filter((e) => e.nome === 'vazia' || e.nome === 'ocupada').map((e) => e.nome),
    ['ocupada', 'vazia', 'ocupada'],
  );
});

test('estado inclui online e pausada de cada jogador', () => {
  const { sala, bruno } = salaJogando();
  sala.desconectar('s-bruno');
  const estado = sala.estado();
  assert.equal(estado.pausada, true);
  assert.equal(estado.jogadores.find((j) => j.id === bruno.id).online, false);
});
