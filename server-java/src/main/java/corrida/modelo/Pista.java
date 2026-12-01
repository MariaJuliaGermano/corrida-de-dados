package corrida.modelo;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** As 24 casas e onde ficam o turbo e o óleo, iguais à U1. */
public final class Pista {
  private final int totalCasas;
  private final Map<Integer, Efeito> especiais = new LinkedHashMap<>();

  public Pista() {
    this(24);
  }

  public Pista(int totalCasas) {
    this.totalCasas = totalCasas;
    especiais.put(4, new Efeito("turbo", 3, "Turbo"));
    especiais.put(8, new Efeito("oleo", -3, "Óleo"));
    especiais.put(11, new Efeito("turbo", 3, "Turbo"));
    especiais.put(15, new Efeito("oleo", -3, "Óleo"));
    especiais.put(17, new Efeito("turbo", 3, "Turbo"));
    especiais.put(21, new Efeito("oleo", -3, "Óleo"));
  }

  public int getChegada() {
    return totalCasas;
  }

  public Efeito efeitoEm(int casa) {
    return especiais.get(casa);
  }

  public Map<String, Object> mapa() {
    List<Map<String, Object>> lista = new ArrayList<>();
    for (Map.Entry<Integer, Efeito> entrada : especiais.entrySet()) {
      Map<String, Object> item = new LinkedHashMap<>();
      item.put("casa", entrada.getKey());
      item.putAll(entrada.getValue().mapa());
      lista.add(item);
    }
    Map<String, Object> mapa = new LinkedHashMap<>();
    mapa.put("chegada", getChegada());
    mapa.put("especiais", lista);
    return mapa;
  }
}
