package corrida.modelo;

import java.util.function.DoubleSupplier;

/** Sorteia um número de 1 a 6. A aleatoriedade é injetável para os testes. */
public final class Dado {
  private final int faces;
  private final DoubleSupplier aleatorio;
  private int ultimoValor = 1;

  public Dado() {
    this(6, Math::random);
  }

  public Dado(int faces, DoubleSupplier aleatorio) {
    this.faces = faces;
    this.aleatorio = aleatorio;
  }

  public int rolar() {
    ultimoValor = (int) Math.floor(aleatorio.getAsDouble() * faces) + 1;
    return ultimoValor;
  }

  public int getUltimoValor() {
    return ultimoValor;
  }

  /**
   * Faz o dado sair exatamente nos valores pedidos, em ordem,
   * e repete a lista quando ela acaba.
   */
  public static DoubleSupplier sequencia(int[] valores) {
    return sequencia(valores, 6);
  }

  public static DoubleSupplier sequencia(int[] valores, int faces) {
    int[] indice = {0};
    return () -> {
      int valor = valores[indice[0] % valores.length];
      indice[0] += 1;
      double unidade = (valor - 1) / (double) faces;
      if ((int) Math.floor(unidade * faces) + 1 != valor) {
        unidade = Math.nextUp(unidade);
      }
      return unidade;
    };
  }
}
