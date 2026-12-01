package corrida.modelo;

import corrida.Mapas;

import java.util.Map;

public record Efeito(String tipo, int passos, String rotulo) {
  public Map<String, Object> mapa() {
    return Mapas.de("tipo", tipo, "passos", passos, "rotulo", rotulo);
  }
}
