/* ==========================================================
   Dado: sorteia um número de 1 a 6.
   A aleatoriedade é injetável para os testes serem previsíveis
   (ex.: new Dado(6, sequencia([6, 2, 3]))).
   ========================================================== */

export class Dado {
  constructor(faces = 6, aleatorio = Math.random) {
    this.faces = faces;
    this.aleatorio = aleatorio;
    this.ultimoValor = 1;
  }

  rolar() {
    this.ultimoValor = Math.floor(this.aleatorio() * this.faces) + 1;
    return this.ultimoValor;
  }
}

/**
 * Cria uma função de aleatoriedade que faz o dado sair exatamente
 * nos valores pedidos, em ordem (e repete a lista quando acaba).
 */
export function sequencia(valores, faces = 6) {
  let indice = 0;
  return () => {
    const valor = valores[indice % valores.length];
    indice += 1;
    return (valor - 1) / faces;
  };
}
