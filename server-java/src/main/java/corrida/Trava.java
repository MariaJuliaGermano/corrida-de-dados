package corrida;

/** Um cadeado só, como o laço único do Node: sala, gerenciador e socket não se cruzam. */
public final class Trava {
  public static final Object JOGO = new Object();

  private Trava() {}
}
