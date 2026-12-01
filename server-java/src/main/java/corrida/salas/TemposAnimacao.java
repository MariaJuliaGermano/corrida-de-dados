package corrida.salas;

public record TemposAnimacao(int dadoMs, int passoMs, int efeitoMs, int folgaMs) {
  public static final TemposAnimacao PADRAO = new TemposAnimacao(600, 170, 400, 250);
}
