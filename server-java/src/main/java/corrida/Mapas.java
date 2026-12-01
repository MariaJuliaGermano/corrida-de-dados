package corrida;

import java.util.LinkedHashMap;
import java.util.Map;

/** Mapas de resposta. Aceita null, na mesma ordem em que os campos são escritos. */
public final class Mapas {
  private Mapas() {}

  public static Map<String, Object> de(Object... pares) {
    if (pares.length % 2 != 0) {
      throw new IllegalArgumentException("Mapas.de espera pares chave/valor.");
    }
    Map<String, Object> mapa = new LinkedHashMap<>();
    for (int i = 0; i < pares.length; i += 2) {
      mapa.put((String) pares[i], pares[i + 1]);
    }
    return mapa;
  }
}
