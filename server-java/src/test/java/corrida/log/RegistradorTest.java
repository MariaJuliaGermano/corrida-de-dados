package corrida.log;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

class RegistradorTest {
  private final ObjectMapper json = new ObjectMapper();

  @Test
  void nuncaEscreveTokens() throws Exception {
    ByteArrayOutputStream buffer = new ByteArrayOutputStream();
    PrintStream saida = new PrintStream(buffer, true, StandardCharsets.UTF_8);
    Registrador registrador = Registrador.criar("debug", saida, saida);
    registrador.info("sala_entrou", Map.of(
        "jogadorId", "j1",
        "token", "segredo-123",
        "dados", Map.of("tokenSala", "x")
    ));
    saida.flush();
    String linha = buffer.toString(StandardCharsets.UTF_8).trim();
    assertFalse(linha.contains("segredo-123"));
    JsonNode no = json.readTree(linha);
    assertEquals("sala_entrou", no.get("evento").asText());
    assertEquals("[oculto]", no.get("token").asText());
    assertEquals("[oculto]", no.get("dados").get("tokenSala").asText());
    assertEquals("j1", no.get("jogadorId").asText());
  }

  @Test
  void respeitaONivel() throws Exception {
    ByteArrayOutputStream buffer = new ByteArrayOutputStream();
    PrintStream saida = new PrintStream(buffer, true, StandardCharsets.UTF_8);
    Registrador registrador = Registrador.criar("warn", saida, saida);
    registrador.debug("a", Map.of());
    registrador.info("b", Map.of());
    registrador.warn("c", Map.of());
    registrador.error("d", Map.of());
    saida.flush();
    String[] linhas = buffer.toString(StandardCharsets.UTF_8).trim().split("\\R");
    assertEquals(2, linhas.length);
    assertEquals("c", json.readTree(linhas[0]).get("evento").asText());
    assertEquals("d", json.readTree(linhas[1]).get("evento").asText());
  }
}
