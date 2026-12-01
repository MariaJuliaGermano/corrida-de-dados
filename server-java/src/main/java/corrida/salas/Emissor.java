package corrida.salas;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

final class Emissor {
  private final Map<String, List<Consumer<Object>>> ouvintes = new LinkedHashMap<>();

  void on(String nome, Consumer<Object> ouvinte) {
    ouvintes.computeIfAbsent(nome, chave -> new ArrayList<>()).add(ouvinte);
  }

  void emitir(String nome, Object dados) {
    List<Consumer<Object>> lista = ouvintes.get(nome);
    if (lista == null) {
      return;
    }
    for (Consumer<Object> ouvinte : List.copyOf(lista)) {
      ouvinte.accept(dados);
    }
  }

  void removerTodos() {
    ouvintes.clear();
  }
}
