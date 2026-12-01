package corrida.modelo;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ModeloTest {
  private static final List<Jogo.ParticipanteJogo> DOIS = List.of(
      new Jogo.ParticipanteJogo("a", "Ana"),
      new Jogo.ParticipanteJogo("b", "Bruno")
  );
  private static final List<Jogo.ParticipanteJogo> TRES = List.of(
      new Jogo.ParticipanteJogo("a", "Ana"),
      new Jogo.ParticipanteJogo("b", "Bruno"),
      new Jogo.ParticipanteJogo("c", "Carla")
  );

  private static Jogo jogoCom(int[] valores) {
    return jogoCom(valores, DOIS);
  }

  private static Jogo jogoCom(int[] valores, List<Jogo.ParticipanteJogo> participantes) {
    return new Jogo(participantes, 24, new Dado(6, Dado.sequencia(valores)));
  }

  @Test
  void dadoSorteiaDe1A6EAceitaAleatoriedadeInjetada() {
    assertEquals(1, new Dado(6, () -> 0).rolar());
    assertEquals(6, new Dado(6, () -> 0.9999).rolar());
    Dado dado = new Dado(6, Dado.sequencia(new int[] {3, 5}));
    assertEquals(List.of(3, 5, 3), List.of(dado.rolar(), dado.rolar(), dado.rolar()));
    Dado real = new Dado();
    for (int i = 0; i < 200; i++) {
      int valor = real.rolar();
      assertTrue(valor >= 1 && valor <= 6);
    }
  }

  @Test
  void carroNuncaSaiDaPista() {
    Carro carro = new Carro("#000");
    assertEquals(0, carro.mover(-3, 24));
    assertEquals(24, carro.mover(30, 24));
  }

  @Test
  void pistaTemTurboEOleo() {
    Pista pista = new Pista();
    assertEquals(24, pista.getChegada());
    for (int casa : List.of(4, 11, 17)) {
      assertEquals(3, pista.efeitoEm(casa).passos());
    }
    for (int casa : List.of(8, 15, 21)) {
      assertEquals(-3, pista.efeitoEm(casa).passos());
    }
    assertNull(pista.efeitoEm(5));
    assertEquals(6, ((List<?>) pista.mapa().get("especiais")).size());
  }

  @Test
  void precisaDe2A4Pilotos() {
    assertThrows(IllegalStateException.class, () -> new Jogo(List.of(new Jogo.ParticipanteJogo("a", "A"))));
    assertThrows(IllegalStateException.class, () -> new Jogo(List.of(
        new Jogo.ParticipanteJogo("1", "1"),
        new Jogo.ParticipanteJogo("2", "2"),
        new Jogo.ParticipanteJogo("3", "3"),
        new Jogo.ParticipanteJogo("4", "4"),
        new Jogo.ParticipanteJogo("5", "5")
    )));
  }

  @Test
  void jogadaSimplesAndaEPassaAVez() {
    Jogo jogo = jogoCom(new int[] {2});
    Jogada jogada = jogo.jogar("a");
    assertEquals(2, jogada.getValor());
    assertEquals(2, jogada.getCasaFinal());
    assertEquals(false, jogada.isJogaDeNovo());
    assertEquals("b", jogo.getJogadorDaVez().getId());
  }

  @Test
  void turboAvancaEOleoVolta() {
    Jogo jogo = jogoCom(new int[] {4, 2, 4});
    Jogada turbo = jogo.jogar("a");
    assertEquals("turbo", turbo.getEfeito().tipo());
    assertEquals(4, turbo.getCasaAposDado());
    assertEquals(7, turbo.getCasaFinal());
    jogo.jogar("b");
    Jogada outroTurbo = jogo.jogar("a");
    assertEquals(14, outroTurbo.getCasaFinal());

    Jogo jogo2 = jogoCom(new int[] {5, 1, 3});
    jogo2.jogar("a");
    jogo2.jogar("b");
    Jogada derrapou = jogo2.jogar("a");
    assertEquals("oleo", derrapou.getEfeito().tipo());
    assertEquals(5, derrapou.getCasaFinal());
  }

  @Test
  void tirou6JogaDeNovo() {
    Jogo jogo = jogoCom(new int[] {6, 1});
    Jogada jogada = jogo.jogar("a");
    assertTrue(jogada.isJogaDeNovo());
    assertEquals("a", jogo.getJogadorDaVez().getId());
    jogo.jogar("a");
    assertEquals("b", jogo.getJogadorDaVez().getId());
  }

  @Test
  void recusaJogadaForaDaVez() {
    Jogo jogo = jogoCom(new int[] {1});
    IllegalStateException erro = assertThrows(IllegalStateException.class, () -> jogo.jogar("b"));
    assertTrue(erro.getMessage().contains("vez de Ana"));
  }

  @Test
  void chegadaEncerraSomaVitoriaEBloqueia() {
    Jogo jogo = jogoCom(new int[] {6, 6, 6, 6});
    jogo.jogar("a");
    jogo.jogar("a");
    jogo.jogar("a");
    Jogada finalDaCorrida = jogo.jogar("a");
    assertTrue(finalDaCorrida.isVenceu());
    assertEquals(false, finalDaCorrida.isJogaDeNovo());
    assertTrue(jogo.isEncerrada());
    assertEquals("a", jogo.estado().get("vencedor"));
    assertEquals(1, jogo.buscar("a").getVitorias());
    IllegalStateException erro = assertThrows(IllegalStateException.class, () -> jogo.jogar("a"));
    assertTrue(erro.getMessage().contains("terminou"));
  }

  @Test
  void rodadaAumentaQuandoAVezVoltaParaQuemLargou() {
    Jogo jogo = jogoCom(new int[] {1}, TRES);
    assertEquals(1, jogo.getRodada());
    jogo.jogar("a");
    jogo.jogar("b");
    assertEquals(1, jogo.getRodada());
    jogo.jogar("c");
    assertEquals(2, jogo.getRodada());
  }

  @Test
  void novaCorridaZeraAPistaMantemVitoriasEGiraQuemLarga() {
    Jogo jogo = jogoCom(new int[] {6, 6, 6, 6, 1});
    for (int i = 0; i < 4; i++) {
      jogo.jogar("a");
    }
    jogo.novaCorrida();
    var estado = jogo.estado();
    assertEquals(2, estado.get("corrida"));
    assertEquals("b", estado.get("vez"));
    assertEquals("b", estado.get("largou"));
    assertEquals(false, estado.get("encerrada"));
    assertEquals(0, ((List<?>) estado.get("historico")).size());
    assertTrue(((List<?>) estado.get("jogadores")).stream().allMatch(item -> ((java.util.Map<?, ?>) item).get("casa").equals(0)));
    assertEquals(1, jogo.buscar("a").getVitorias());
    jogo.novaCorrida();
    assertEquals("a", jogo.estado().get("vez"));
  }

  @Test
  void ausentesSaoPulados() {
    Jogo jogo = jogoCom(new int[] {1}, TRES);
    jogo.definirAusente("b", true);
    jogo.jogar("a");
    assertEquals("c", jogo.getJogadorDaVez().getId());
    jogo.jogar("c");
    assertEquals("a", jogo.getJogadorDaVez().getId());
    assertEquals(2, jogo.getRodada());
    jogo.definirAusente("b", false);
    jogo.jogar("a");
    assertEquals("b", jogo.getJogadorDaVez().getId());
  }

  @Test
  void historicoGuardaSoOsUltimos12() {
    Jogo jogo = jogoCom(new int[] {1});
    for (int i = 0; i < 20; i++) {
      jogo.jogar(jogo.getJogadorDaVez().getId());
    }
    var estado = jogo.estado();
    @SuppressWarnings("unchecked")
    List<java.util.Map<String, Object>> historico = (List<java.util.Map<String, Object>>) estado.get("historico");
    assertEquals(20, estado.get("lances"));
    assertEquals(Jogo.MAX_HISTORICO, historico.size());
    assertEquals(20, historico.get(historico.size() - 1).get("numero"));
    assertEquals(9, historico.get(0).get("numero"));
  }

  @Test
  void estadoTrazPistaClassificacaoEJogadores() throws Exception {
    Jogo jogo = jogoCom(new int[] {3, 5});
    jogo.jogar("a");
    jogo.jogar("b");
    var estado = jogo.estado();
    assertEquals(24, ((java.util.Map<?, ?>) estado.get("pista")).get("chegada"));
    assertEquals(List.of("b", "a"), estado.get("classificacao"));
    ObjectMapper json = new ObjectMapper();
    assertEquals(estado, json.readValue(json.writeValueAsString(estado), java.util.Map.class));
  }
}
