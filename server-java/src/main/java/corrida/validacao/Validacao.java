package corrida.validacao;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import corrida.modelo.Jogo;

import java.text.Collator;
import java.text.Normalizer;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/** O servidor não confia no cliente. Nome, código, token, vez, bloqueio e anfitrião passam por aqui. */
public final class Validacao {
  public static final int TAMANHO_MAX_NOME = 15;
  public static final String LETRAS_CODIGO = "ABCDEFGHJKLMNPQRSTUVWXYZ";

  private static final Pattern PADRAO_CODIGO = Pattern.compile("^[" + LETRAS_CODIGO + "]{4}$");
  private static final Pattern PADRAO_TOKEN = Pattern.compile(
      "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
      Pattern.CASE_INSENSITIVE
  );
  private static final Pattern PADRAO_NOME = Pattern.compile("^[\\p{L}\\p{N} .'_-]+$");
  private static final Pattern ESPACOS = Pattern.compile("\\s+", Pattern.UNICODE_CHARACTER_CLASS);
  private static final ObjectMapper JSON = new ObjectMapper();

  private Validacao() {}

  public static Map<String, Object> validarDados(Object dados) {
    if (dados == null) {
      return new LinkedHashMap<>();
    }
    if (dados instanceof JsonNode no) {
      if (no.isNull() || no.isMissingNode()) {
        return new LinkedHashMap<>();
      }
      if (!no.isObject()) {
        throw new ErroJogo("Dados inválidos.");
      }
      return JSON.convertValue(no, JSON.getTypeFactory().constructMapType(LinkedHashMap.class, String.class, Object.class));
    }
    if (!(dados instanceof Map<?, ?> mapa)) {
      throw new ErroJogo("Dados inválidos.");
    }
    Map<String, Object> saida = new LinkedHashMap<>();
    for (Map.Entry<?, ?> entrada : mapa.entrySet()) {
      saida.put(String.valueOf(entrada.getKey()), entrada.getValue());
    }
    return saida;
  }

  public static String validarNome(Object bruto) {
    if (!(bruto instanceof String texto)) {
      throw new ErroJogo("Digite o nome do piloto.");
    }
    String nome = ESPACOS.matcher(Normalizer.normalize(texto, Normalizer.Form.NFC)).replaceAll(" ").trim();
    if (nome.isEmpty()) {
      throw new ErroJogo("Digite o nome do piloto.");
    }
    if (nome.length() > TAMANHO_MAX_NOME) {
      throw new ErroJogo("O nome pode ter no máximo " + TAMANHO_MAX_NOME + " caracteres.");
    }
    if (!PADRAO_NOME.matcher(nome).matches()) {
      throw new ErroJogo("Use só letras, números e espaços no nome.");
    }
    return nome;
  }

  public static String validarCodigo(Object bruto) {
    String codigo = bruto instanceof String texto ? texto.trim().toUpperCase(Locale.ROOT) : "";
    if (!PADRAO_CODIGO.matcher(codigo).matches()) {
      throw new ErroJogo("Código de sala inválido. Ele tem 4 letras, ex.: KXPT.");
    }
    return codigo;
  }

  public static String validarToken(Object bruto) {
    if (!(bruto instanceof String texto) || !PADRAO_TOKEN.matcher(texto).matches()) {
      throw new ErroJogo("Sessão inválida. Entre na sala de novo.");
    }
    return texto;
  }

  public static void exigirAnfitriao(String anfitriao, String jogadorId) {
    if (anfitriao == null || !anfitriao.equals(jogadorId)) {
      throw new ErroJogo("Só o anfitrião da sala pode fazer isso.");
    }
  }

  public static void exigirVez(Jogo jogo, String jogadorId) {
    var daVez = jogo.getJogadorDaVez();
    if (!daVez.getId().equals(jogadorId)) {
      throw new ErroJogo("Não é a sua vez. Agora é a vez de " + daVez.getNome() + ".");
    }
  }

  public static void exigirForaDoBloqueio(long bloqueadoAte, long agora) {
    if (agora < bloqueadoAte) {
      throw new ErroJogo("Aguarde a jogada anterior terminar.");
    }
  }

  public static boolean mesmoNome(String a, String b) {
    Collator colator = Collator.getInstance(Locale.of("pt", "BR"));
    colator.setStrength(Collator.PRIMARY);
    return colator.compare(a, b) == 0;
  }
}
