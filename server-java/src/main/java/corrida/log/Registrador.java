package corrida.log;

import com.fasterxml.jackson.databind.ObjectMapper;
import corrida.Mapas;

import java.io.PrintStream;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Uma linha JSON por evento em stdout (info/debug) ou stderr (warn/error).
 * Campos com nome de segredo são mascarados. Nada de arquivo e nada de token.
 */
public final class Registrador {
  private static final Map<String, Integer> PESOS = Map.of(
      "debug", 10,
      "info", 20,
      "warn", 30,
      "error", 40
  );
  private static final Pattern SEGREDOS = Pattern.compile(
      "token|senha|password|secret|segredo|authorization|cookie",
      Pattern.CASE_INSENSITIVE
  );
  private static final DateTimeFormatter HORA = DateTimeFormatter
      .ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSSX")
      .withZone(ZoneOffset.UTC);
  private static final ObjectMapper JSON = new ObjectMapper();

  private final int minimo;
  private final PrintStream saida;
  private final PrintStream erro;

  private Registrador(int minimo, PrintStream saida, PrintStream erro) {
    this.minimo = minimo;
    this.saida = saida;
    this.erro = erro;
  }

  public static Registrador criar(String nivel) {
    return criar(nivel, System.out, System.err);
  }

  public static Registrador criar(String nivel, PrintStream saida, PrintStream erro) {
    return new Registrador(PESOS.getOrDefault(nivel, PESOS.get("info")), saida, erro);
  }

  public void debug(String evento, Map<String, Object> dados) {
    escrever("debug", evento, dados);
  }

  public void info(String evento, Map<String, Object> dados) {
    escrever("info", evento, dados);
  }

  public void warn(String evento, Map<String, Object> dados) {
    escrever("warn", evento, dados);
  }

  public void error(String evento, Map<String, Object> dados) {
    escrever("error", evento, dados);
  }

  public void info(String evento) {
    info(evento, Map.of());
  }

  private void escrever(String nivel, String evento, Map<String, Object> dados) {
    if (PESOS.getOrDefault(nivel, 20) < minimo) {
      return;
    }
    Map<String, Object> linha = new LinkedHashMap<>();
    linha.put("hora", HORA.format(Instant.now()));
    linha.put("nivel", nivel);
    linha.put("evento", evento);
    if (dados != null) {
      linha.putAll(limparMapa(dados, 0));
    }
    String texto;
    try {
      texto = JSON.writeValueAsString(linha);
    } catch (Exception falha) {
      texto = String.valueOf(Mapas.de("nivel", nivel, "evento", evento, "erro", "falha ao serializar o log"));
    }
    PrintStream destino = PESOS.getOrDefault(nivel, 20) >= PESOS.get("warn") ? erro : saida;
    destino.println(texto);
  }

  @SuppressWarnings("unchecked")
  private static Map<String, Object> limparMapa(Map<String, Object> dados, int profundidade) {
    Map<String, Object> saida = new LinkedHashMap<>();
    for (Map.Entry<String, Object> entrada : dados.entrySet()) {
      String chave = entrada.getKey();
      saida.put(chave, SEGREDOS.matcher(chave).find() ? "[oculto]" : limpar(entrada.getValue(), profundidade + 1));
    }
    return saida;
  }

  private static Object limpar(Object valor, int profundidade) {
    if (valor instanceof Throwable erro) {
      return Mapas.de("nome", erro.getClass().getSimpleName(), "mensagem", erro.getMessage());
    }
    if (valor == null || profundidade > 4 || !(valor instanceof Map<?, ?> || valor instanceof List<?>)) {
      return valor;
    }
    if (valor instanceof List<?> lista) {
      List<Object> saida = new ArrayList<>();
      for (Object item : lista) {
        saida.add(limpar(item, profundidade + 1));
      }
      return saida;
    }
    Map<String, Object> mapa = new LinkedHashMap<>();
    for (Map.Entry<?, ?> entrada : ((Map<?, ?>) valor).entrySet()) {
      String chave = String.valueOf(entrada.getKey());
      mapa.put(chave, SEGREDOS.matcher(chave).find() ? "[oculto]" : limpar(entrada.getValue(), profundidade + 1));
    }
    return mapa;
  }
}
