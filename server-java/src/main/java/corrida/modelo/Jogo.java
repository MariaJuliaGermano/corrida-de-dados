package corrida.modelo;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Regras da U1: 6 joga de novo, turbo +3, óleo −3, chegada na 24,
 * e quem larga gira a cada corrida. Quem está ausente é pulado.
 */
public final class Jogo {
  public static final List<String> CORES = List.of("#D7263D", "#1B6CA8", "#2A9D4B", "#E07A00");
  public static final int MIN_JOGADORES = 2;
  public static final int MAX_JOGADORES = CORES.size();
  public static final int MAX_HISTORICO = 12;

  private final Pista pista;
  private final Dado dado;
  private final List<Jogador> jogadores;
  private final Set<String> ausentes = new HashSet<>();
  private int numeroCorrida = 1;
  private int indiceInicial;
  private int indiceDaVez;
  private int rodada = 1;
  private int lances;
  private boolean encerrada;
  private Jogador vencedor;
  private final List<Jogada> historico = new ArrayList<>();

  public Jogo(List<ParticipanteJogo> participantes) {
    this(participantes, 24, new Dado());
  }

  public Jogo(List<ParticipanteJogo> participantes, int totalCasas, Dado dado) {
    if (participantes == null || participantes.size() < MIN_JOGADORES || participantes.size() > MAX_JOGADORES) {
      throw new IllegalStateException("A corrida precisa de 2 a 4 pilotos.");
    }
    this.pista = new Pista(totalCasas);
    this.dado = dado;
    List<Jogador> lista = new ArrayList<>();
    for (int i = 0; i < participantes.size(); i++) {
      ParticipanteJogo pessoa = participantes.get(i);
      lista.add(new Jogador(pessoa.id(), pessoa.nome(), CORES.get(i), i));
    }
    this.jogadores = List.copyOf(lista);
  }

  public Jogador getJogadorDaVez() {
    return jogadores.get(indiceDaVez);
  }

  public boolean isEncerrada() {
    return encerrada;
  }

  public int getNumeroCorrida() {
    return numeroCorrida;
  }

  public int getRodada() {
    return rodada;
  }

  public Set<String> getAusentes() {
    return ausentes;
  }

  public Jogador buscar(String id) {
    for (Jogador jogador : jogadores) {
      if (jogador.getId().equals(id)) {
        return jogador;
      }
    }
    return null;
  }

  public Jogada jogar(String idJogador) {
    if (encerrada) {
      throw new IllegalStateException("A corrida terminou. Comece uma nova corrida.");
    }
    Jogador jogador = getJogadorDaVez();
    if (!idJogador.equals(jogador.getId())) {
      throw new IllegalStateException("Não é a vez deste piloto. Agora é a vez de " + jogador.getNome() + ".");
    }

    int chegada = pista.getChegada();
    int valor = dado.rolar();
    int casaInicial = jogador.getCasa();
    int casaAposDado = jogador.getCarro().mover(valor, chegada);
    Efeito efeito = casaAposDado < chegada ? pista.efeitoEm(casaAposDado) : null;
    int casaFinal = efeito == null ? casaAposDado : jogador.getCarro().mover(efeito.passos(), chegada);
    boolean venceu = casaFinal >= chegada;
    boolean jogaDeNovo = !venceu && valor == 6;
    lances += 1;

    Jogada jogada = new Jogada(
        lances,
        numeroCorrida,
        rodada,
        jogador,
        valor,
        casaInicial,
        casaAposDado,
        casaFinal,
        efeito,
        venceu,
        jogaDeNovo
    );
    historico.add(jogada);
    if (historico.size() > MAX_HISTORICO) {
      historico.remove(0);
    }
    if (venceu) {
      jogador.somarVitoria();
      encerrada = true;
      vencedor = jogador;
    } else if (!jogaDeNovo) {
      passarVez();
    }
    return jogada;
  }

  public Jogador passarVez() {
    int total = jogadores.size();
    for (int passo = 0; passo < total; passo++) {
      indiceDaVez = (indiceDaVez + 1) % total;
      if (indiceDaVez == indiceInicial) {
        rodada += 1;
      }
      if (!ausentes.contains(getJogadorDaVez().getId())) {
        return getJogadorDaVez();
      }
    }
    return getJogadorDaVez();
  }

  public void definirAusente(String id, boolean ausente) {
    if (ausente) {
      ausentes.add(id);
    } else {
      ausentes.remove(id);
    }
  }

  public boolean temPresentes() {
    for (Jogador jogador : jogadores) {
      if (!ausentes.contains(jogador.getId())) {
        return true;
      }
    }
    return false;
  }

  public void novaCorrida() {
    numeroCorrida += 1;
    indiceInicial = (indiceInicial + 1) % jogadores.size();
    indiceDaVez = indiceInicial;
    rodada = 1;
    lances = 0;
    encerrada = false;
    vencedor = null;
    historico.clear();
    for (Jogador jogador : jogadores) {
      jogador.getCarro().voltarLargada();
    }
  }

  public List<Jogador> classificacao() {
    List<Jogador> ordem = new ArrayList<>(jogadores);
    ordem.sort(Comparator.comparingInt(Jogador::getCasa).reversed().thenComparingInt(Jogador::getOrdem));
    return ordem;
  }

  public Map<String, Object> estado() {
    List<Map<String, Object>> pessoas = new ArrayList<>();
    for (Jogador jogador : jogadores) {
      Map<String, Object> pessoa = new LinkedHashMap<>(jogador.mapa());
      pessoa.put("ausente", ausentes.contains(jogador.getId()));
      pessoas.add(pessoa);
    }
    List<String> ordem = new ArrayList<>();
    for (Jogador jogador : classificacao()) {
      ordem.add(jogador.getId());
    }
    List<Map<String, Object>> lancesAnteriores = new ArrayList<>();
    for (Jogada jogada : historico) {
      lancesAnteriores.add(jogada.mapa());
    }
    Map<String, Object> mapa = new LinkedHashMap<>();
    mapa.put("corrida", numeroCorrida);
    mapa.put("rodada", rodada);
    mapa.put("lances", lances);
    mapa.put("vez", getJogadorDaVez().getId());
    mapa.put("largou", jogadores.get(indiceInicial).getId());
    mapa.put("encerrada", encerrada);
    mapa.put("vencedor", vencedor == null ? null : vencedor.getId());
    mapa.put("pista", pista.mapa());
    mapa.put("jogadores", pessoas);
    mapa.put("classificacao", ordem);
    mapa.put("historico", lancesAnteriores);
    return mapa;
  }

  public record ParticipanteJogo(String id, String nome) {}
}
