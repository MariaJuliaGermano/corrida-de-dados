/* Jogador: nome, um carro e o número de vitórias. */

import { Carro } from './Carro.js';

export class Jogador {
  constructor(id, nome, cor, ordem) {
    this.id = id;
    this.nome = nome;
    this.ordem = ordem;
    this.carro = new Carro(cor);
    this.vitorias = 0;
  }

  get cor() {
    return this.carro.cor;
  }

  get casa() {
    return this.carro.casa;
  }

  toJSON() {
    return {
      id: this.id,
      nome: this.nome,
      cor: this.cor,
      casa: this.casa,
      vitorias: this.vitorias,
    };
  }
}
