package corrida.modelo;

import corrida.Mapas;

import java.util.Map;

/** Descrição serializável de um lance. A animação é preenchida pela Sala, no mesmo objeto. */
public final class Jogada {
  private final int numero;
  private final int corrida;
  private final int rodada;
  private final String jogadorId;
  private final String jogadorNome;
  private final String jogadorCor;
  private final int valor;
  private final int casaInicial;
  private final int casaAposDado;
  private final int casaFinal;
  private final Efeito efeito;
  private final boolean venceu;
  private final boolean jogaDeNovo;
  private Map<String, Object> animacao;

  public Jogada(
      int numero,
      int corrida,
      int rodada,
      Jogador jogador,
      int valor,
      int casaInicial,
      int casaAposDado,
      int casaFinal,
      Efeito efeito,
      boolean venceu,
      boolean jogaDeNovo
  ) {
    this.numero = numero;
    this.corrida = corrida;
    this.rodada = rodada;
    this.jogadorId = jogador.getId();
    this.jogadorNome = jogador.getNome();
    this.jogadorCor = jogador.getCor();
    this.valor = valor;
    this.casaInicial = casaInicial;
    this.casaAposDado = casaAposDado;
    this.casaFinal = casaFinal;
    this.efeito = efeito;
    this.venceu = venceu;
    this.jogaDeNovo = jogaDeNovo;
  }

  public int getNumero() {
    return numero;
  }

  public int getValor() {
    return valor;
  }

  public int getCasaInicial() {
    return casaInicial;
  }

  public int getCasaAposDado() {
    return casaAposDado;
  }

  public int getCasaFinal() {
    return casaFinal;
  }

  public Efeito getEfeito() {
    return efeito;
  }

  public boolean isVenceu() {
    return venceu;
  }

  public boolean isJogaDeNovo() {
    return jogaDeNovo;
  }

  public String getJogadorId() {
    return jogadorId;
  }

  public void definirAnimacao(int dadoMs, int passoMs, int efeitoMs) {
    animacao = Mapas.de("dadoMs", dadoMs, "passoMs", passoMs, "efeitoMs", efeitoMs);
  }

  public Map<String, Object> mapa() {
    Map<String, Object> mapa = Mapas.de(
        "numero", numero,
        "corrida", corrida,
        "rodada", rodada,
        "jogador", Mapas.de("id", jogadorId, "nome", jogadorNome, "cor", jogadorCor),
        "valor", valor,
        "casaInicial", casaInicial,
        "casaAposDado", casaAposDado,
        "casaFinal", casaFinal,
        "efeito", efeito == null ? null : efeito.mapa(),
        "venceu", venceu,
        "jogaDeNovo", jogaDeNovo
    );
    if (animacao != null) {
      mapa.put("animacao", animacao);
    }
    return mapa;
  }
}
