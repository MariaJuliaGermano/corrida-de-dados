package corrida.config;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Único lugar que lê o ambiente. Cada variável tem padrão e validação.
 * Os nomes são os do Node; PORT_SOCKET só existe no Java.
 */
public record Propriedades(
    int porta,
    int portaSocket,
    String host,
    List<String> origensCors,
    String nivelLog,
    long tempoDesconexaoMs,
    long tempoLimpezaSalaMs,
    int maxSalas,
    String versao
) {
  private static final List<String> NIVEIS_LOG = List.of("debug", "info", "warn", "error");

  public static Propriedades carregar() {
    return carregar(System.getenv());
  }

  public static Propriedades carregar(Map<String, String> env) {
    return new Propriedades(
        inteiro(env, "PORT", 8080, 0, 65535),
        inteiro(env, "PORT_SOCKET", 9092, 0, 65535),
        texto(env, "HOST", "0.0.0.0"),
        origensCors(env),
        umDe(env, "LOG_LEVEL", "info", NIVEIS_LOG),
        inteiro(env, "TEMPO_DESCONEXAO_MS", 20_000, 1_000, 600_000),
        inteiro(env, "TEMPO_LIMPEZA_SALA_MS", 300_000, 1_000, 86_400_000),
        inteiro(env, "MAX_SALAS", 100, 1, 10_000),
        texto(env, "APP_VERSION", "dev")
    );
  }

  private static String texto(Map<String, String> env, String nome, String padrao) {
    String valor = env.get(nome);
    if (valor == null || valor.trim().isEmpty()) {
      return padrao;
    }
    return valor.trim();
  }

  private static int inteiro(Map<String, String> env, String nome, int padrao, int min, int max) {
    String bruto = texto(env, nome, Integer.toString(padrao));
    if (!bruto.matches("\\d+")) {
      throw new ErroConfig(nome + " precisa ser um número inteiro (recebido: \"" + bruto + "\").");
    }
    long valor = Long.parseLong(bruto);
    if (valor < min || valor > max) {
      throw new ErroConfig(nome + " precisa estar entre " + min + " e " + max + " (recebido: " + valor + ").");
    }
    return (int) valor;
  }

  private static String umDe(Map<String, String> env, String nome, String padrao, List<String> opcoes) {
    String valor = texto(env, nome, padrao).toLowerCase(Locale.ROOT);
    if (!opcoes.contains(valor)) {
      throw new ErroConfig(nome + " precisa ser um de: " + String.join(", ", opcoes) + " (recebido: \"" + valor + "\").");
    }
    return valor;
  }

  private static List<String> origensCors(Map<String, String> env) {
    String bruto = texto(env, "CORS_ORIGIN", "");
    if (bruto.isEmpty()) {
      return List.of();
    }
    List<String> origens = new ArrayList<>();
    for (String parte : bruto.split(",")) {
      String origem = parte.trim();
      if (!origem.isEmpty()) {
        origens.add(validarOrigem(origem));
      }
    }
    return List.copyOf(origens);
  }

  private static String validarOrigem(String bruto) {
    URI uri;
    try {
      uri = new URI(bruto);
    } catch (URISyntaxException e) {
      throw new ErroConfig("CORS_ORIGIN tem uma origem inválida: \"" + bruto + "\".");
    }
    String esquema = uri.getScheme();
    if (esquema == null || uri.getHost() == null) {
      throw new ErroConfig("CORS_ORIGIN tem uma origem inválida: \"" + bruto + "\".");
    }
    int porta = uri.getPort();
    boolean portaPadrao = porta == -1
        || ("http".equals(esquema) && porta == 80)
        || ("https".equals(esquema) && porta == 443);
    String origem = esquema + "://" + uri.getHost() + (portaPadrao ? "" : ":" + porta);
    String semBarra = bruto.endsWith("/") ? bruto.substring(0, bruto.length() - 1) : bruto;
    if (!("http".equals(esquema) || "https".equals(esquema)) || !origem.equals(semBarra)) {
      throw new ErroConfig("CORS_ORIGIN deve ter só protocolo, host e porta (recebido: \"" + bruto + "\").");
    }
    return semBarra;
  }
}
