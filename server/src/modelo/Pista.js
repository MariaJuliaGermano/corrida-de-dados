/* Pista: define as 24 casas e onde ficam o turbo e o óleo (iguais à U1). */

export class Pista {
  constructor(totalCasas = 24) {
    this.totalCasas = totalCasas;
    this.especiais = new Map([
      [4, { tipo: 'turbo', passos: 3, rotulo: 'Turbo' }],
      [8, { tipo: 'oleo', passos: -3, rotulo: 'Óleo' }],
      [11, { tipo: 'turbo', passos: 3, rotulo: 'Turbo' }],
      [15, { tipo: 'oleo', passos: -3, rotulo: 'Óleo' }],
      [17, { tipo: 'turbo', passos: 3, rotulo: 'Turbo' }],
      [21, { tipo: 'oleo', passos: -3, rotulo: 'Óleo' }],
    ]);
  }

  get chegada() {
    return this.totalCasas;
  }

  efeitoEm(casa) {
    return this.especiais.get(casa) || null;
  }

  // O cliente desenha a pista a partir disto: ele não conhece as regras.
  toJSON() {
    return {
      chegada: this.chegada,
      especiais: [...this.especiais].map(([casa, efeito]) => ({ casa, ...efeito })),
    };
  }
}
