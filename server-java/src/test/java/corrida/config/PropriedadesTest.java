package corrida.config;

import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PropriedadesTest {
  @Test
  void usaOsPadroesQuandoOAmbienteEstaVazio() {
    Propriedades config = Propriedades.carregar(Map.of());
    assertEquals(8080, config.porta());
    assertEquals(9092, config.portaSocket());
    assertEquals("0.0.0.0", config.host());
    assertTrue(config.origensCors().isEmpty());
    assertEquals("info", config.nivelLog());
    assertEquals(20_000, config.tempoDesconexaoMs());
    assertEquals(300_000, config.tempoLimpezaSalaMs());
    assertEquals(100, config.maxSalas());
    assertEquals("dev", config.versao());
  }

  @Test
  void leValoresValidos() {
    Propriedades config = Propriedades.carregar(Map.of(
        "PORT", "8080",
        "PORT_SOCKET", "9092",
        "HOST", "127.0.0.1",
        "CORS_ORIGIN", "https://jogo.exemplo.com, http://localhost:5173/",
        "LOG_LEVEL", "DEBUG",
        "TEMPO_DESCONEXAO_MS", "5000",
        "TEMPO_LIMPEZA_SALA_MS", "60000",
        "MAX_SALAS", "10",
        "APP_VERSION", "abc123"
    ));
    assertEquals(8080, config.porta());
    assertEquals(9092, config.portaSocket());
    assertEquals("127.0.0.1", config.host());
    assertEquals(java.util.List.of("https://jogo.exemplo.com", "http://localhost:5173"), config.origensCors());
    assertEquals("debug", config.nivelLog());
    assertEquals(5_000, config.tempoDesconexaoMs());
    assertEquals(60_000, config.tempoLimpezaSalaMs());
    assertEquals(10, config.maxSalas());
    assertEquals("abc123", config.versao());
  }

  @Test
  void valoresVaziosCaemNoPadrao() {
    Propriedades config = Propriedades.carregar(Map.of("PORT", "", "CORS_ORIGIN", "  ", "APP_VERSION", ""));
    assertEquals(8080, config.porta());
    assertTrue(config.origensCors().isEmpty());
    assertEquals("dev", config.versao());
  }

  @Test
  void recusaValoresInvalidos() {
    for (Map<String, String> env : java.util.List.of(
        Map.of("PORT", "abc"),
        Map.of("PORT", "70000"),
        Map.of("PORT_SOCKET", "-1"),
        Map.of("LOG_LEVEL", "verbose"),
        Map.of("TEMPO_DESCONEXAO_MS", "10"),
        Map.of("MAX_SALAS", "0"),
        Map.of("CORS_ORIGIN", "nao-e-url"),
        Map.of("CORS_ORIGIN", "https://jogo.exemplo.com/caminho"),
        Map.of("CORS_ORIGIN", "ftp://jogo.exemplo.com")
    )) {
      assertThrows(ErroConfig.class, () -> Propriedades.carregar(env), env.toString());
    }
  }
}
