/* ==========================================================
   Sala: envolve um Jogo e cuida de tudo o que é "online":
   código, anfitrião, lobby/jogando, tokens, conexões,
   desconexão com espera, pausa e bloqueio durante a animação.

   A Sala não conhece o Socket.IO. Ela avisa o que mudou
   emitindo eventos, e o socket/eventos.js repassa para os
   clientes:
     'atualizada' (resumo)          jogadores, anfitrião, status
     'estado'     (estado)          estado completo do jogo
     'jogada'     ({ jogada, estado })
     'aviso'      (mensagem)
     'substituido'(socketId)        a vaga abriu em outra aba
     'vazia' / 'ocupada'            para a limpeza de salas
   ========================================================== */

import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import { Jogo, CORES_JOGADORES, MAX_JOGADORES, MIN_JOGADORES } from '../modelo/index.js';
import {
  ErroJogo,
  validarNome,
  exigirAnfitriao,
  exigirVez,
  exigirForaDoBloqueio,
} from '../validacao.js';

// Mesmos tempos da animação da U1. O cliente usa os valores que
// vêm na jogada, e o servidor bloqueia novas jogadas até o fim.
export const TEMPOS_ANIMACAO_PADRAO = Object.freeze({ dadoMs: 600, passoMs: 170, efeitoMs: 400, folgaMs: 250 });

export function duracaoAnimacao(jogada, tempos = TEMPOS_ANIMACAO_PADRAO) {
  const passosDado = Math.abs(jogada.casaAposDado - jogada.casaInicial);
  const passosEfeito = Math.abs(jogada.casaFinal - jogada.casaAposDado);
  const efeito = jogada.efeito ? tempos.efeitoMs + passosEfeito * tempos.passoMs : 0;
  return tempos.dadoMs + passosDado * tempos.passoMs + efeito + tempos.folgaMs;
}

const mesmoNome = (a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }) === 0;

export class Sala extends EventEmitter {
  /**
   * @param {string} codigo
   * @param {object} [opcoes]
   * @param {number} [opcoes.tempoDesconexaoMs] espera antes de pular quem caiu
   * @param {object} [opcoes.tempos]            tempos da animação (testes usam zero)
   * @param {() => object} [opcoes.criarDado]   fábrica de Dado (testes injetam)
   * @param {() => number} [opcoes.agora]       relógio (testes injetam)
   * @param {{ setTimeout: Function, clearTimeout: Function }} [opcoes.temporizador]
   */
  constructor(codigo, opcoes = {}) {
    super();
    this.codigo = codigo;
    this.tempoDesconexaoMs = opcoes.tempoDesconexaoMs ?? 20000;
    this.tempos = { ...TEMPOS_ANIMACAO_PADRAO, ...opcoes.tempos };
    this.criarDado = opcoes.criarDado ?? null;
    this.agora = opcoes.agora ?? Date.now;
    this.temporizador = opcoes.temporizador ?? { setTimeout, clearTimeout };

    this.participantes = [];
    this.anfitriao = null;
    this.status = 'lobby';
    this.jogo = null;
    this.bloqueadoAte = 0;
  }

  /* ---------- Consultas ---------- */

  get conectados() {
    return this.participantes.filter((p) => p.online);
  }

  get vazia() {
    return this.conectados.length === 0;
  }

  get pausada() {
    return this.status === 'jogando' && this.conectados.length < MIN_JOGADORES;
  }

  buscar(jogadorId) {
    return this.participantes.find((p) => p.id === jogadorId) || null;
  }

  buscarPorSocket(socketId) {
    return this.participantes.find((p) => p.socketId === socketId) || null;
  }

  exigirParticipante(jogadorId) {
    const participante = this.buscar(jogadorId);
    if (!participante || participante.saiu) {
      throw new ErroJogo('Você não está nesta sala.');
    }
    return participante;
  }

  /* ---------- Entrada, reconexão, saída ---------- */

  adicionar(nomeBruto, socketId) {
    const nome = validarNome(nomeBruto);
    if (this.status !== 'lobby') {
      throw new ErroJogo('A corrida desta sala já começou. Não dá para entrar agora.');
    }
    if (this.participantes.length >= MAX_JOGADORES) {
      throw new ErroJogo(`A sala está cheia (máximo de ${MAX_JOGADORES} pilotos).`);
    }
    if (this.participantes.some((p) => mesmoNome(p.nome, nome))) {
      throw new ErroJogo(`Já existe um piloto chamado ${nome} nesta sala.`);
    }

    const participante = {
      id: randomUUID().slice(0, 8),
      nome,
      token: randomUUID(),
      socketId: null,
      online: false,
      saiu: false,
      timer: null,
    };
    this.participantes.push(participante);
    if (!this.anfitriao) {
      this.anfitriao = participante.id;
    }
    this.#conectar(participante, socketId);
    this.#emitirSala();
    return participante;
  }

  reconectar(token, socketId) {
    const participante = this.participantes.find((p) => p.token === token);
    if (!participante || participante.saiu) {
      throw new ErroJogo('Não encontramos a sua vaga nesta sala. Entre de novo.');
    }

    const anterior = participante.socketId;
    if (anterior && anterior !== socketId) {
      this.emit('substituido', anterior);
    }

    const voltou = !participante.online;
    this.#conectar(participante, socketId);
    if (this.jogo) {
      this.jogo.definirAusente(participante.id, false);
      if (this.#ajustarVez()) {
        this.emit('estado', this.estado());
      }
    }
    this.#garantirAnfitriao();
    if (voltou) {
      this.#avisar(`${participante.nome} voltou.`);
    }
    this.#emitirSala();
    return participante;
  }

  /** O socket caiu. A vaga fica guardada por tempoDesconexaoMs. */
  desconectar(socketId) {
    const participante = this.buscarPorSocket(socketId);
    if (!participante) {
      return;
    }
    participante.socketId = null;
    participante.online = false;
    this.#limparTimer(participante);
    participante.timer = this.temporizador.setTimeout(() => this.#expirar(participante), this.tempoDesconexaoMs);
    participante.timer.unref?.();

    this.#avisar(`${participante.nome} desconectou.`);
    this.#emitirSala();
    if (this.vazia) {
      this.emit('vazia');
    }
  }

  /** Saída voluntária. No lobby libera a vaga; na corrida o piloto passa a ser pulado. */
  sair(jogadorId) {
    const participante = this.exigirParticipante(jogadorId);
    this.#limparTimer(participante);
    const socketId = participante.socketId;

    if (this.status === 'lobby') {
      this.participantes = this.participantes.filter((p) => p !== participante);
    } else {
      participante.saiu = true;
      participante.online = false;
      participante.socketId = null;
      this.#marcarAusente(participante);
    }

    this.#avisar(`${participante.nome} saiu da sala.`);
    this.#garantirAnfitriao();
    this.#emitirSala();
    if (this.vazia) {
      this.emit('vazia');
    }
    return socketId;
  }

  /* ---------- Partida ---------- */

  iniciar(jogadorId) {
    this.exigirParticipante(jogadorId);
    exigirAnfitriao(this, jogadorId);
    if (this.status !== 'lobby') {
      throw new ErroJogo('A corrida já começou.');
    }
    if (this.participantes.length < MIN_JOGADORES) {
      throw new ErroJogo(`São precisos pelo menos ${MIN_JOGADORES} pilotos para largar.`);
    }
    if (this.conectados.length < this.participantes.length) {
      throw new ErroJogo('Espere todos os pilotos do lobby estarem conectados.');
    }

    this.jogo = new Jogo(
      this.participantes.map(({ id, nome }) => ({ id, nome })),
      this.criarDado ? { dado: this.criarDado() } : {},
    );
    this.status = 'jogando';
    this.bloqueadoAte = 0;
    this.#emitirSala();
    this.emit('estado', this.estado());
  }

  rolar(jogadorId) {
    this.exigirParticipante(jogadorId);
    if (this.status !== 'jogando' || !this.jogo) {
      throw new ErroJogo('A corrida ainda não começou.');
    }
    if (this.jogo.encerrada) {
      throw new ErroJogo('A corrida terminou. Aguarde o anfitrião começar uma nova.');
    }
    if (this.pausada) {
      throw new ErroJogo('Partida pausada: aguardando outro piloto se conectar.');
    }
    exigirForaDoBloqueio(this.bloqueadoAte, this.agora());
    exigirVez(this.jogo, jogadorId);

    const jogada = this.jogo.jogar(jogadorId);
    const { dadoMs, passoMs, efeitoMs } = this.tempos;
    jogada.animacao = { dadoMs, passoMs, efeitoMs };
    this.bloqueadoAte = this.agora() + duracaoAnimacao(jogada, this.tempos);
    this.#ajustarVez();

    this.emit('jogada', { jogada, estado: this.estado() });
    return jogada;
  }

  novaCorrida(jogadorId) {
    this.exigirParticipante(jogadorId);
    exigirAnfitriao(this, jogadorId);
    if (this.status !== 'jogando' || !this.jogo) {
      throw new ErroJogo('A corrida ainda não começou.');
    }
    exigirForaDoBloqueio(this.bloqueadoAte, this.agora());

    this.jogo.novaCorrida();
    this.#ajustarVez();
    this.bloqueadoAte = 0;
    this.emit('estado', this.estado());
  }

  /* ---------- O que vai para os clientes ---------- */

  resumo() {
    return {
      codigo: this.codigo,
      status: this.status,
      anfitriao: this.anfitriao,
      pausada: this.pausada,
      jogadores: this.participantes.map((p, indice) => ({
        id: p.id,
        nome: p.nome,
        cor: CORES_JOGADORES[indice],
        online: p.online,
        saiu: p.saiu,
      })),
    };
  }

  estado() {
    if (!this.jogo) {
      return null;
    }
    const estado = this.jogo.estado();
    return {
      ...estado,
      pausada: this.pausada,
      jogadores: estado.jogadores.map((jogador) => ({
        ...jogador,
        online: this.buscar(jogador.id)?.online ?? false,
      })),
    };
  }

  encerrar() {
    this.participantes.forEach((p) => this.#limparTimer(p));
    this.removeAllListeners();
  }

  /* ---------- Internos ---------- */

  #conectar(participante, socketId) {
    const estavaVazia = this.vazia;
    this.#limparTimer(participante);
    participante.socketId = socketId;
    participante.online = true;
    if (estavaVazia) {
      this.emit('ocupada');
    }
  }

  // O tempo de espera acabou e o piloto não voltou.
  #expirar(participante) {
    participante.timer = null;
    if (participante.online || participante.saiu) {
      return;
    }
    if (this.status === 'lobby') {
      this.participantes = this.participantes.filter((p) => p !== participante);
      this.#avisar(`${participante.nome} não voltou e saiu do lobby.`);
    } else {
      this.#marcarAusente(participante);
    }
    this.#garantirAnfitriao();
    this.#emitirSala();
  }

  #marcarAusente(participante) {
    if (!this.jogo) {
      return;
    }
    const eraAVez = !this.jogo.encerrada && this.jogo.jogadorDaVez.id === participante.id;
    this.jogo.definirAusente(participante.id, true);
    if (eraAVez && this.#ajustarVez()) {
      this.#avisar(`${participante.nome} está fora. Vez pulada.`);
    }
    this.emit('estado', this.estado());
  }

  // Se a vez está com alguém ausente e há outro presente, passa a vez.
  #ajustarVez() {
    const jogo = this.jogo;
    if (!jogo || jogo.encerrada || !jogo.ausentes.has(jogo.jogadorDaVez.id) || !jogo.temPresentes()) {
      return false;
    }
    jogo.passarVez();
    return true;
  }

  #garantirAnfitriao() {
    const atual = this.buscar(this.anfitriao);
    if (atual && atual.online && !atual.saiu) {
      return;
    }
    const proximo = this.conectados.find((p) => !p.saiu);
    if (proximo) {
      this.anfitriao = proximo.id;
      if (atual?.id !== proximo.id) {
        this.#avisar(`${proximo.nome} agora é o anfitrião da sala.`);
      }
      return;
    }
    // Ninguém online: mantém o atual se ele ainda tem vaga.
    if (!atual || atual.saiu) {
      this.anfitriao = this.participantes.find((p) => !p.saiu)?.id ?? null;
    }
  }

  #limparTimer(participante) {
    if (participante.timer) {
      this.temporizador.clearTimeout(participante.timer);
      participante.timer = null;
    }
  }

  #avisar(mensagem) {
    this.emit('aviso', mensagem);
  }

  #emitirSala() {
    this.emit('atualizada', this.resumo());
  }
}
