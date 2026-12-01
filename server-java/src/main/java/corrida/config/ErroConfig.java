package corrida.config;

public class ErroConfig extends RuntimeException {
  public ErroConfig(String mensagem) {
    super(mensagem);
  }
}
