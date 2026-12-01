/* Carro: guarda a casa atual e se move sem sair da pista. */

export class Carro {
  constructor(cor) {
    this.cor = cor;
    this.casa = 0;
  }

  // Move o carro sem deixar sair da pista (entre a largada e a chegada).
  mover(passos, chegada) {
    this.casa = Math.max(0, Math.min(chegada, this.casa + passos));
    return this.casa;
  }

  voltarLargada() {
    this.casa = 0;
  }
}
