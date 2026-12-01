package corrida.modelo;

/** Guarda a casa atual e se move sem sair da pista. */
public final class Carro {
  private final String cor;
  private int casa;

  public Carro(String cor) {
    this.cor = cor;
  }

  public String getCor() {
    return cor;
  }

  public int getCasa() {
    return casa;
  }

  public int mover(int passos, int chegada) {
    casa = Math.max(0, Math.min(chegada, casa + passos));
    return casa;
  }

  public void voltarLargada() {
    casa = 0;
  }
}
