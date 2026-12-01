package corrida.validacao;

/** Erro esperado: a mensagem vai para o jogador no ack. */
public class ErroJogo extends RuntimeException {
  public ErroJogo(String mensagem) {
    super(mensagem);
  }
}
