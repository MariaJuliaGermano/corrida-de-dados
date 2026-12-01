package corrida.validacao;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ValidacaoTest {
  @Test
  void validarNomeLimpaEspacosEAceitaAcentos() {
    assertEquals("João Pedro", Validacao.validarNome("  João   Pedro "));
    assertEquals("D'Ávila", Validacao.validarNome("D'Ávila"));
  }

  @Test
  void validarNomeRecusaVazioLongoESimbolos() {
    for (Object nome : new Object[] {"", "   ", "a".repeat(16), 42, null, "<script>", "a\nb\u0000"}) {
      assertThrows(ErroJogo.class, () -> Validacao.validarNome(nome), "deveria recusar " + nome);
    }
  }

  @Test
  void validarCodigoNormalizaEExige4Letras() {
    assertEquals("KXPT", Validacao.validarCodigo(" kxpt "));
    for (Object codigo : new Object[] {"ABC", "ABCDE", "AB1D", "ABIO", 12, null}) {
      assertThrows(ErroJogo.class, () -> Validacao.validarCodigo(codigo));
    }
  }

  @Test
  void validarTokenAceitaSoUuid() {
    assertDoesNotThrow(() -> Validacao.validarToken("2f1b6b8e-9a51-4d2a-8c0e-1b2c3d4e5f60"));
    for (Object token : new Object[] {"", "abc", 123, null, "2f1b6b8e-9a51-4d2a-8c0e-1b2c3d4e5f6"}) {
      assertThrows(ErroJogo.class, () -> Validacao.validarToken(token));
    }
  }

  @Test
  void validarDadosAceitaObjetoOuNada() {
    assertEquals(Map.of(), Validacao.validarDados(null));
    assertEquals(Map.of("a", 1), Validacao.validarDados(Map.of("a", 1)));
    assertThrows(ErroJogo.class, () -> Validacao.validarDados("x"));
    assertThrows(ErroJogo.class, () -> Validacao.validarDados(List.of(1)));
  }
}
