/* ==========================================================
   GerenciadorSalas: cria salas com código de 4 letras,
   procura, remove as vazias depois de TEMPO_LIMPEZA_SALA_MS
   e respeita MAX_SALAS. Tudo em memória (fora do escopo:
   banco de dados e várias instâncias).
   ========================================================== */

import { EventEmitter } from 'node:events';
import { Sala } from './Sala.js';
import { ErroJogo, LETRAS_CODIGO } from '../validacao.js';

const TENTATIVAS_CODIGO = 100;

export class GerenciadorSalas extends EventEmitter {
  /**
   * @param {object} [opcoes]
   * @param {number} [opcoes.maxSalas]
   * @param {number} [opcoes.tempoLimpezaSalaMs]
   * @param {object} [opcoes.opcoesSala]   repassadas para cada Sala
   * @param {() => number} [opcoes.aleatorio]
   * @param {{ setTimeout: Function, clearTimeout: Function }} [opcoes.temporizador]
   */
  constructor({
    maxSalas = 100,
    tempoLimpezaSalaMs = 300000,
    opcoesSala = {},
    aleatorio = Math.random,
    temporizador = { setTimeout, clearTimeout },
  } = {}) {
    super();
    this.maxSalas = maxSalas;
    this.tempoLimpezaSalaMs = tempoLimpezaSalaMs;
    this.opcoesSala = opcoesSala;
    this.aleatorio = aleatorio;
    this.temporizador = temporizador;
    this.salas = new Map();
    this.limpezas = new Map();
  }

  gerarCodigo() {
    for (let tentativa = 0; tentativa < TENTATIVAS_CODIGO; tentativa++) {
      let codigo = '';
      for (let i = 0; i < 4; i++) {
        codigo += LETRAS_CODIGO[Math.floor(this.aleatorio() * LETRAS_CODIGO.length)];
      }
      if (!this.salas.has(codigo)) {
        return codigo;
      }
    }
    throw new ErroJogo('Não foi possível gerar um código de sala. Tente de novo.');
  }

  criar() {
    if (this.salas.size >= this.maxSalas) {
      throw new ErroJogo('O servidor está cheio agora. Tente de novo em alguns minutos.');
    }
    const codigo = this.gerarCodigo();
    const sala = new Sala(codigo, { temporizador: this.temporizador, ...this.opcoesSala });
    sala.on('vazia', () => this.#agendarLimpeza(codigo));
    sala.on('ocupada', () => this.#cancelarLimpeza(codigo));
    this.salas.set(codigo, sala);
    this.emit('criada', sala);
    // Uma sala recém-criada começa vazia até o primeiro piloto entrar.
    this.#agendarLimpeza(codigo);
    return sala;
  }

  obter(codigo) {
    return this.salas.get(codigo) || null;
  }

  remover(codigo) {
    const sala = this.salas.get(codigo);
    if (!sala) {
      return false;
    }
    this.#cancelarLimpeza(codigo);
    sala.encerrar();
    this.salas.delete(codigo);
    this.emit('removida', codigo);
    return true;
  }

  contar() {
    return this.salas.size;
  }

  encerrar() {
    [...this.salas.keys()].forEach((codigo) => this.remover(codigo));
  }

  #agendarLimpeza(codigo) {
    this.#cancelarLimpeza(codigo);
    const timer = this.temporizador.setTimeout(() => {
      this.limpezas.delete(codigo);
      const sala = this.salas.get(codigo);
      if (sala && sala.vazia) {
        this.remover(codigo);
      }
    }, this.tempoLimpezaSalaMs);
    timer.unref?.();
    this.limpezas.set(codigo, timer);
  }

  #cancelarLimpeza(codigo) {
    const timer = this.limpezas.get(codigo);
    if (timer) {
      this.temporizador.clearTimeout(timer);
      this.limpezas.delete(codigo);
    }
  }
}
