package corrida.salas;

import corrida.modelo.Dado;
import corrida.modelo.Efeito;
import corrida.modelo.Jogada;
import corrida.modelo.Jogador;
import corrida.validacao.ErroJogo;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class SalaTest {
  private static final class Evento {
    private final String nome;
    private final Object dados;

    private Evento(String nome, Object dados) {
      this.nome = nome;
      this.dados = dados;
    }
  }

  private static final class Contexto {
    private final Sala sala;
    private final RelogioFalso relogio;
    private final List<Evento> eventos;

    private Contexto(Sala sala, RelogioFalso relogio, List<Evento> eventos) {
      this.sala = sala;
      this.relogio = relogio;
      this.eventos = eventos;
    }
  }

  private static Contexto criarSala(int[] valores, TemposAnimacao tempos, long tempoDesconexaoMs) {
    RelogioFalso relogio = new RelogioFalso();
    Sala sala = new Sala(
        "ABCD",
        tempoDesconexaoMs,
        tempos,
        () -> new Dado(6, Dado.sequencia(valores)),
        relogio::agora,
        relogio.temporizador()
    );
    List<Evento> eventos = new ArrayList<>();
    for (String nome : List.of("atualizada", "estado", "jogada", "aviso", "substituido", "vazia", "ocupada")) {
      sala.on(nome, dados -> eventos.add(new Evento(nome, dados)));
    }
    return new Contexto(sala, relogio, eventos);
  }

  private static Contexto criarSala() {
    return criarSala(new int[] {1}, null, 20_000);
  }

  private static final class Partida {
    private final Contexto contexto;
    private final Participante ana;
    private final Participante bruno;

    private Partida(Contexto contexto, Participante ana, Participante bruno) {
      this.contexto = contexto;
      this.ana = ana;
      this.bruno = bruno;
    }
  }

  private static Partida salaJogando(int[] valores) {
    Contexto contexto = criarSala(valores, null, 20_000);
    Participante ana = contexto.sala.adicionar("Ana", "s-ana");
    Participante bruno = contexto.sala.adicionar("Bruno", "s-bruno");
    contexto.sala.iniciar(ana.getId());
    return new Partida(contexto, ana, bruno);
  }

  @Test
  void oPrimeiroAEntrarViraAnfitriao() {
    Sala sala = criarSala().sala;
    Participante ana = sala.adicionar("  Ana  ", "s1");
    assertEquals("Ana", ana.getNome());
    assertTrue(ana.getToken().matches("[0-9a-f-]{36}"));
    assertEquals(ana.getId(), sala.getAnfitriao());
    Participante bruno = sala.adicionar("Bruno", "s2");
    assertEquals(ana.getId(), sala.getAnfitriao());
    assertFalse(ana.getId().equals(bruno.getId()));
  }

  @Test
  void recusaNomeRepetidoESalaCheia() {
    Sala sala = criarSala().sala;
    sala.adicionar("Ana", "s1");
    assertThrows(ErroJogo.class, () -> sala.adicionar("ana", "s2"));
    assertThrows(ErroJogo.class, () -> sala.adicionar("Ãna", "s2"));
    sala.adicionar("B", "s2");
    sala.adicionar("C", "s3");
    sala.adicionar("D", "s4");
    ErroJogo erro = assertThrows(ErroJogo.class, () -> sala.adicionar("E", "s5"));
    assertTrue(erro.getMessage().contains("cheia"));
  }

  @Test
  void oResumoNaoExpoeTokens() throws Exception {
    Sala sala = criarSala().sala;
    sala.adicionar("Ana", "s1");
    String json = new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(sala.resumo());
    assertFalse(json.contains("token"));
    assertEquals("#D7263D", ((Map<?, ?>) ((List<?>) sala.resumo().get("jogadores")).get(0)).get("cor"));
  }

  @Test
  void soOAnfitriaoInicia() {
    Contexto contexto = criarSala();
    Participante ana = contexto.sala.adicionar("Ana", "s1");
    ErroJogo poucos = assertThrows(ErroJogo.class, () -> contexto.sala.iniciar(ana.getId()));
    assertTrue(poucos.getMessage().contains("pelo menos 2"));
    Participante bruno = contexto.sala.adicionar("Bruno", "s2");
    ErroJogo naoAnfitriao = assertThrows(ErroJogo.class, () -> contexto.sala.iniciar(bruno.getId()));
    assertTrue(naoAnfitriao.getMessage().contains("anfitrião"));
    contexto.sala.iniciar(ana.getId());
    assertEquals("jogando", contexto.sala.getStatus());
    assertTrue(contexto.eventos.stream().anyMatch(evento -> evento.nome.equals("estado")));
    ErroJogo tarde = assertThrows(ErroJogo.class, () -> contexto.sala.adicionar("Carla", "s3"));
    assertTrue(tarde.getMessage().contains("já começou"));
    ErroJogo deNovo = assertThrows(ErroJogo.class, () -> contexto.sala.iniciar(ana.getId()));
    assertTrue(deNovo.getMessage().contains("já começou"));
  }

  @Test
  void rolarValidaAVezEEmiteAJogada() {
    Partida partida = salaJogando(new int[] {3});
    ErroJogo cedo = assertThrows(ErroJogo.class, () -> partida.contexto.sala.rolar(partida.bruno.getId()));
    assertTrue(cedo.getMessage().contains("vez de Ana"));
    Jogada jogada = partida.contexto.sala.rolar(partida.ana.getId());
    assertEquals(3, jogada.getValor());
    assertEquals(Map.of("dadoMs", 600, "passoMs", 170, "efeitoMs", 400), jogada.mapa().get("animacao"));
    Evento evento = partida.contexto.eventos.stream().filter(item -> item.nome.equals("jogada")).findFirst().orElseThrow();
    @SuppressWarnings("unchecked")
    Map<String, Object> estado = (Map<String, Object>) ((Map<?, ?>) evento.dados).get("estado");
    assertEquals(partida.bruno.getId(), estado.get("vez"));
  }

  @Test
  void bloqueiaNovasJogadasAteAAnimacaoTerminar() {
    Partida partida = salaJogando(new int[] {3, 1});
    Jogada jogada = partida.contexto.sala.rolar(partida.ana.getId());
    long duracao = Sala.duracaoAnimacao(jogada, TemposAnimacao.PADRAO);
    assertEquals(600 + 3 * 170 + 250, duracao);
    assertThrows(ErroJogo.class, () -> partida.contexto.sala.rolar(partida.bruno.getId()));
    partida.contexto.relogio.avancar(duracao - 1);
    ErroJogo ainda = assertThrows(ErroJogo.class, () -> partida.contexto.sala.rolar(partida.bruno.getId()));
    assertTrue(ainda.getMessage().contains("Aguarde"));
    partida.contexto.relogio.avancar(1);
    assertDoesNotThrow(() -> partida.contexto.sala.rolar(partida.bruno.getId()));
  }

  @Test
  void aDuracaoIncluiOEfeito() {
    Jogada jogada = new Jogada(
        1, 1, 1, new Jogador("a", "Ana", "#000", 0),
        4, 0, 4, 7, new Efeito("turbo", 3, "Turbo"), false, false
    );
    TemposAnimacao tempos = TemposAnimacao.PADRAO;
    assertEquals(
        tempos.dadoMs() + 4L * tempos.passoMs() + tempos.efeitoMs() + 3L * tempos.passoMs() + tempos.folgaMs(),
        Sala.duracaoAnimacao(jogada, tempos)
    );
  }

  @Test
  void jogadorDaVezQueCaiTemAVezPulada() {
    TemposAnimacao zero = new TemposAnimacao(0, 0, 0, 0);
    Contexto contexto = criarSala(new int[] {1}, zero, 20_000);
    Participante ana = contexto.sala.adicionar("Ana", "s1");
    Participante bruno = contexto.sala.adicionar("Bruno", "s2");
    Participante carla = contexto.sala.adicionar("Carla", "s3");
    contexto.sala.iniciar(ana.getId());
    contexto.sala.desconectar("s1");
    assertEquals(ana.getId(), contexto.sala.getJogo().getJogadorDaVez().getId());
    contexto.relogio.avancar(19_999);
    assertEquals(ana.getId(), contexto.sala.getJogo().getJogadorDaVez().getId());
    contexto.relogio.avancar(1);
    assertEquals(bruno.getId(), contexto.sala.getJogo().getJogadorDaVez().getId());
    assertTrue(contexto.eventos.stream().anyMatch(evento ->
        evento.nome.equals("aviso") && String.valueOf(evento.dados).contains("Vez pulada")));
    contexto.sala.rolar(bruno.getId());
    contexto.sala.rolar(carla.getId());
    assertEquals(bruno.getId(), contexto.sala.getJogo().getJogadorDaVez().getId());
    contexto.sala.reconectar(ana.getToken(), "s1-novo");
    contexto.sala.rolar(bruno.getId());
    contexto.sala.rolar(carla.getId());
    assertEquals(ana.getId(), contexto.sala.getJogo().getJogadorDaVez().getId());
  }

  @Test
  void quemVoltaAntesDoTempoNaoPerdeAVez() {
    Partida partida = salaJogando(new int[] {1});
    partida.contexto.sala.desconectar("s-ana");
    partida.contexto.relogio.avancar(5_000);
    partida.contexto.sala.reconectar(partida.ana.getToken(), "s-ana-2");
    partida.contexto.relogio.avancar(60_000);
    assertEquals(partida.ana.getId(), partida.contexto.sala.getJogo().getJogadorDaVez().getId());
  }

  @Test
  void comSoUmPilotoOnlineAPartidaPausa() {
    Partida partida = salaJogando(new int[] {1});
    partida.contexto.sala.desconectar("s-bruno");
    assertTrue(partida.contexto.sala.isPausada());
    ErroJogo pausa = assertThrows(ErroJogo.class, () -> partida.contexto.sala.rolar(partida.ana.getId()));
    assertTrue(pausa.getMessage().contains("pausada"));
    partida.contexto.sala.reconectar(partida.bruno.getToken(), "s-bruno-2");
    assertFalse(partida.contexto.sala.isPausada());
    assertDoesNotThrow(() -> partida.contexto.sala.rolar(partida.ana.getId()));
    assertTrue(partida.contexto.eventos.stream().anyMatch(evento ->
        evento.nome.equals("aviso") && String.valueOf(evento.dados).contains("Bruno voltou")));
  }

  @Test
  void reconectarSubstituiAAbaAnterior() {
    Contexto contexto = criarSala();
    Participante ana = contexto.sala.adicionar("Ana", "s1");
    assertThrows(ErroJogo.class, () -> contexto.sala.reconectar("00000000-0000-0000-0000-000000000000", "s9"));
    contexto.sala.reconectar(ana.getToken(), "s2");
    assertEquals(List.of("s1"), contexto.eventos.stream()
        .filter(evento -> evento.nome.equals("substituido"))
        .map(evento -> evento.dados)
        .toList());
    assertEquals(ana.getId(), contexto.sala.buscarPorSocket("s2").getId());
    contexto.sala.desconectar("s1");
    assertTrue(contexto.sala.buscar(ana.getId()).isOnline());
  }

  @Test
  void anfitriaoQueSaiPassaOPosto() {
    Contexto contexto = criarSala();
    Participante ana = contexto.sala.adicionar("Ana", "s1");
    Participante bruno = contexto.sala.adicionar("Bruno", "s2");
    contexto.sala.sair(ana.getId());
    assertEquals(bruno.getId(), contexto.sala.getAnfitriao());
    assertEquals(1, contexto.sala.getParticipantes().size());
  }

  @Test
  void anfitriaoQueCaiENaoVoltaPerdeOPosto() {
    Partida partida = salaJogando(new int[] {1});
    partida.contexto.sala.desconectar("s-ana");
    assertEquals(partida.ana.getId(), partida.contexto.sala.getAnfitriao());
    partida.contexto.relogio.avancar(20_000);
    assertEquals(partida.bruno.getId(), partida.contexto.sala.getAnfitriao());
  }

  @Test
  void noLobbyQuemCaiENaoVoltaPerdeAVaga() {
    Contexto contexto = criarSala();
    contexto.sala.adicionar("Ana", "s1");
    contexto.sala.adicionar("Bruno", "s2");
    contexto.sala.desconectar("s2");
    contexto.relogio.avancar(20_000);
    assertEquals(List.of("Ana"), contexto.sala.getParticipantes().stream().map(Participante::getNome).toList());
  }

  @Test
  void sairDuranteACorridaMantemOCarroMasPulaOPiloto() {
    TemposAnimacao zero = new TemposAnimacao(0, 0, 0, 0);
    Contexto contexto = criarSala(new int[] {1}, zero, 20_000);
    Participante ana = contexto.sala.adicionar("Ana", "s1");
    Participante bruno = contexto.sala.adicionar("Bruno", "s2");
    Participante carla = contexto.sala.adicionar("Carla", "s3");
    contexto.sala.iniciar(ana.getId());
    contexto.sala.sair(ana.getId());
    assertEquals(bruno.getId(), contexto.sala.getJogo().getJogadorDaVez().getId());
    assertEquals(bruno.getId(), contexto.sala.getAnfitriao());
    assertEquals(3, ((List<?>) contexto.sala.estado().get("jogadores")).size());
    assertThrows(ErroJogo.class, () -> contexto.sala.reconectar(ana.getToken(), "s1b"));
    ErroJogo fora = assertThrows(ErroJogo.class, () -> contexto.sala.rolar(ana.getId()));
    assertTrue(fora.getMessage().contains("não está nesta sala"));
    contexto.sala.rolar(bruno.getId());
    contexto.sala.rolar(carla.getId());
    assertEquals(bruno.getId(), contexto.sala.getJogo().getJogadorDaVez().getId());
  }

  @Test
  void novaCorridaSoOAnfitriaoEGiraQuemLarga() {
    Partida partida = salaJogando(new int[] {2});
    ErroJogo erro = assertThrows(ErroJogo.class, () -> partida.contexto.sala.novaCorrida(partida.bruno.getId()));
    assertTrue(erro.getMessage().contains("anfitrião"));
    partida.contexto.sala.novaCorrida(partida.ana.getId());
    Evento estado = partida.contexto.eventos.stream()
        .filter(evento -> evento.nome.equals("estado"))
        .reduce((primeiro, segundo) -> segundo)
        .orElseThrow();
    assertEquals(2, ((Map<?, ?>) estado.dados).get("corrida"));
    assertEquals(partida.bruno.getId(), ((Map<?, ?>) estado.dados).get("vez"));
  }

  @Test
  void avisaQuandoASalaFicaVazia() {
    Contexto contexto = criarSala();
    Participante ana = contexto.sala.adicionar("Ana", "s1");
    contexto.sala.desconectar("s1");
    contexto.sala.reconectar(ana.getToken(), "s2");
    assertEquals(
        List.of("ocupada", "vazia", "ocupada"),
        contexto.eventos.stream()
            .filter(evento -> evento.nome.equals("vazia") || evento.nome.equals("ocupada"))
            .map(evento -> evento.nome)
            .toList()
    );
  }

  @Test
  void estadoIncluiOnlineEPausada() {
    Partida partida = salaJogando(new int[] {1});
    partida.contexto.sala.desconectar("s-bruno");
    Map<String, Object> estado = partida.contexto.sala.estado();
    assertEquals(true, estado.get("pausada"));
    @SuppressWarnings("unchecked")
    List<Map<String, Object>> jogadores = (List<Map<String, Object>>) estado.get("jogadores");
    Map<String, Object> bruno = jogadores.stream()
        .filter(jogador -> jogador.get("id").equals(partida.bruno.getId()))
        .findFirst()
        .orElseThrow();
    assertEquals(false, bruno.get("online"));
  }
}
