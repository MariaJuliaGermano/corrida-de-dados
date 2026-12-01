package corrida.salas;

import corrida.validacao.ErroJogo;
import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.Set;
import java.util.function.DoubleSupplier;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class GerenciadorSalasTest {
  private static final class Contexto {
    private final GerenciadorSalas gerenciador;
    private final RelogioFalso relogio;

    private Contexto(GerenciadorSalas gerenciador, RelogioFalso relogio) {
      this.gerenciador = gerenciador;
      this.relogio = relogio;
    }
  }

  private static Contexto criar(int maxSalas, DoubleSupplier aleatorio) {
    RelogioFalso relogio = new RelogioFalso();
    GerenciadorSalas gerenciador = new GerenciadorSalas(
        maxSalas,
        300_000,
        20_000,
        null,
        null,
        relogio::agora,
        aleatorio,
        relogio.temporizador()
    );
    return new Contexto(gerenciador, relogio);
  }

  private static Contexto criar() {
    return criar(100, null);
  }

  @Test
  void criaSalasComCodigoDe4LetrasSemINemO() {
    GerenciadorSalas gerenciador = criar().gerenciador;
    Set<String> codigos = new HashSet<>();
    for (int i = 0; i < 50; i++) {
      Sala sala = gerenciador.criar();
      assertTrue(sala.getCodigo().matches("[A-HJ-NP-Z]{4}"));
      codigos.add(sala.getCodigo());
    }
    assertEquals(50, codigos.size());
    assertEquals(50, gerenciador.contar());
  }

  @Test
  void geraOutroCodigoQuandoOSorteadoJaExiste() {
    double[] valores = {0, 0, 0, 0, 0, 0, 0, 0.05};
    int[] indice = {0};
    GerenciadorSalas gerenciador = criar(100, () -> valores[indice[0]++ % valores.length]).gerenciador;
    assertEquals("AAAA", gerenciador.criar().getCodigo());
    assertEquals("AAAB", gerenciador.criar().getCodigo());
  }

  @Test
  void respeitaMaxSalas() {
    GerenciadorSalas gerenciador = criar(2, null).gerenciador;
    gerenciador.criar();
    gerenciador.criar();
    assertThrows(ErroJogo.class, gerenciador::criar);
  }

  @Test
  void obterDevolveASalaOuNull() {
    GerenciadorSalas gerenciador = criar().gerenciador;
    Sala sala = gerenciador.criar();
    assertEquals(sala, gerenciador.obter(sala.getCodigo()));
    assertNull(gerenciador.obter("ZZZZ"));
  }

  @Test
  void removeASalaVaziaDepoisDoTempoDeLimpeza() {
    Contexto contexto = criar();
    Sala sala = contexto.gerenciador.criar();
    Participante ana = sala.adicionar("Ana", "s1");
    sala.desconectar("s1");
    contexto.relogio.avancar(299_999);
    assertEquals(1, contexto.gerenciador.contar());
    contexto.relogio.avancar(1);
    assertEquals(0, contexto.gerenciador.contar());
    assertNull(ana.getTimer());
  }

  @Test
  void naoRemoveASalaSeAlguemVoltarAntesDaLimpeza() {
    Contexto contexto = criar();
    Sala sala = contexto.gerenciador.criar();
    Participante ana = sala.adicionar("Ana", "s1");
    sala.desconectar("s1");
    contexto.relogio.avancar(10_000);
    sala.reconectar(ana.getToken(), "s2");
    contexto.relogio.avancar(400_000);
    assertEquals(1, contexto.gerenciador.contar());
  }

  @Test
  void salaCriadaENuncaOcupadaTambemELimpa() {
    Contexto contexto = criar();
    contexto.gerenciador.criar();
    contexto.relogio.avancar(300_000);
    assertEquals(0, contexto.gerenciador.contar());
  }

  @Test
  void encerrarRemoveTudoECancelaOsTimers() {
    Contexto contexto = criar();
    Sala sala = contexto.gerenciador.criar();
    sala.adicionar("Ana", "s1");
    sala.desconectar("s1");
    contexto.gerenciador.encerrar();
    assertEquals(0, contexto.gerenciador.contar());
    assertEquals(0, contexto.relogio.pendentes());
  }
}
