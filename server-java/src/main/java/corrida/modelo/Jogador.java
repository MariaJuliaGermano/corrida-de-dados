package corrida.modelo;

import corrida.Mapas;

import java.util.Map;

/** Nome, um carro e o número de vitórias. */
public final class Jogador {
  private final String id;
  private final String nome;
  private final int ordem;
  private final Carro carro;
  private int vitorias;

  public Jogador(String id, String nome, String cor, int ordem) {
    this.id = id;
    this.nome = nome;
    this.ordem = ordem;
    this.carro = new Carro(cor);
  }

  public String getId() {
    return id;
  }

  public String getNome() {
    return nome;
  }

  public int getOrdem() {
    return ordem;
  }

  public Carro getCarro() {
    return carro;
  }

  public String getCor() {
    return carro.getCor();
  }

  public int getCasa() {
    return carro.getCasa();
  }

  public int getVitorias() {
    return vitorias;
  }

  public void somarVitoria() {
    vitorias += 1;
  }

  public Map<String, Object> mapa() {
    return Mapas.de(
        "id", id,
        "nome", nome,
        "cor", getCor(),
        "casa", getCasa(),
        "vitorias", vitorias
    );
  }
}
