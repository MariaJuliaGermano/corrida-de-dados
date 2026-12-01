package corrida.salas;

import corrida.Mapas;
import corrida.Trava;
import corrida.modelo.Dado;
import corrida.modelo.Jogada;
import corrida.modelo.Jogo;
import corrida.validacao.ErroJogo;
import corrida.validacao.Validacao;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.function.LongSupplier;
import java.util.function.Supplier;

/**
 * Envolve um Jogo e cuida do que é online: código, anfitrião, lobby,
 * tokens, desconexão, pausa e bloqueio durante a animação.
 * Não conhece o Socket.IO: só emite o que mudou.
 */
public final class Sala {
  private final String codigo;
  private final long tempoDesconexaoMs;
  private final TemposAnimacao tempos;
  private final Supplier<Dado> criarDado;
  private final LongSupplier agora;
  private final Temporizador temporizador;
  private final Emissor emissor = new Emissor();
  private final List<Participante> participantes = new ArrayList<>();

  private String anfitriao;
  private String status = "lobby";
  private Jogo jogo;
  private long bloqueadoAte;

  public Sala(String codigo, long tempoDesconexaoMs, TemposAnimacao tempos, Supplier<Dado> criarDado,
              LongSupplier agora, Temporizador temporizador) {
    this.codigo = codigo;
    this.tempoDesconexaoMs = tempoDesconexaoMs;
    this.tempos = tempos == null ? TemposAnimacao.PADRAO : tempos;
    this.criarDado = criarDado;
    this.agora = agora == null ? System::currentTimeMillis : agora;
    this.temporizador = temporizador;
  }

  public static long duracaoAnimacao(Jogada jogada, TemposAnimacao tempos) {
    TemposAnimacao usados = tempos == null ? TemposAnimacao.PADRAO : tempos;
    int passosDado = Math.abs(jogada.getCasaAposDado() - jogada.getCasaInicial());
    int passosEfeito = Math.abs(jogada.getCasaFinal() - jogada.getCasaAposDado());
    long efeito = jogada.getEfeito() != null
        ? usados.efeitoMs() + (long) passosEfeito * usados.passoMs()
        : 0;
    return usados.dadoMs() + (long) passosDado * usados.passoMs() + efeito + usados.folgaMs();
  }

  public void on(String nome, Consumer<Object> ouvinte) {
    emissor.on(nome, ouvinte);
  }

  public String getCodigo() {
    return codigo;
  }

  public String getAnfitriao() {
    return anfitriao;
  }

  public String getStatus() {
    return status;
  }

  public Jogo getJogo() {
    return jogo;
  }

  public List<Participante> getParticipantes() {
    synchronized (Trava.JOGO) {
      return List.copyOf(participantes);
    }
  }

  public List<Participante> conectados() {
    List<Participante> online = new ArrayList<>();
    for (Participante participante : participantes) {
      if (participante.isOnline()) {
        online.add(participante);
      }
    }
    return online;
  }

  public boolean isVazia() {
    return conectados().isEmpty();
  }

  public boolean isPausada() {
    return "jogando".equals(status) && conectados().size() < Jogo.MIN_JOGADORES;
  }

  public Participante buscar(String jogadorId) {
    for (Participante participante : participantes) {
      if (participante.getId().equals(jogadorId)) {
        return participante;
      }
    }
    return null;
  }

  public Participante buscarPorSocket(String socketId) {
    if (socketId == null) {
      return null;
    }
    for (Participante participante : participantes) {
      if (socketId.equals(participante.getSocketId())) {
        return participante;
      }
    }
    return null;
  }

  public Participante exigirParticipante(String jogadorId) {
    Participante participante = buscar(jogadorId);
    if (participante == null || participante.isSaiu()) {
      throw new ErroJogo("Você não está nesta sala.");
    }
    return participante;
  }

  public Participante adicionar(String nomeBruto, String socketId) {
    synchronized (Trava.JOGO) {
      String nome = Validacao.validarNome(nomeBruto);
      if (!"lobby".equals(status)) {
        throw new ErroJogo("A corrida desta sala já começou. Não dá para entrar agora.");
      }
      if (participantes.size() >= Jogo.MAX_JOGADORES) {
        throw new ErroJogo("A sala está cheia (máximo de " + Jogo.MAX_JOGADORES + " pilotos).");
      }
      for (Participante participante : participantes) {
        if (Validacao.mesmoNome(participante.getNome(), nome)) {
          throw new ErroJogo("Já existe um piloto chamado " + nome + " nesta sala.");
        }
      }
      Participante participante = new Participante(UUID.randomUUID().toString().substring(0, 8), nome, UUID.randomUUID().toString());
      participantes.add(participante);
      if (anfitriao == null) {
        anfitriao = participante.getId();
      }
      conectar(participante, socketId);
      emitirSala();
      return participante;
    }
  }

  public Participante reconectar(String token, String socketId) {
    synchronized (Trava.JOGO) {
      Participante participante = null;
      for (Participante atual : participantes) {
        if (atual.getToken().equals(token)) {
          participante = atual;
          break;
        }
      }
      if (participante == null || participante.isSaiu()) {
        throw new ErroJogo("Não encontramos a sua vaga nesta sala. Entre de novo.");
      }
      String anterior = participante.getSocketId();
      if (anterior != null && !anterior.equals(socketId)) {
        emissor.emitir("substituido", anterior);
      }
      boolean voltou = !participante.isOnline();
      conectar(participante, socketId);
      if (jogo != null) {
        jogo.definirAusente(participante.getId(), false);
        if (ajustarVez()) {
          emissor.emitir("estado", estado());
        }
      }
      garantirAnfitriao();
      if (voltou) {
        avisar(participante.getNome() + " voltou.");
      }
      emitirSala();
      return participante;
    }
  }

  public void desconectar(String socketId) {
    synchronized (Trava.JOGO) {
      Participante participante = buscarPorSocket(socketId);
      if (participante == null) {
        return;
      }
      participante.setSocketId(null);
      participante.setOnline(false);
      limparTimer(participante);
      Participante alvo = participante;
      participante.setTimer(temporizador.agendar(() -> expirar(alvo), tempoDesconexaoMs));
      avisar(participante.getNome() + " desconectou.");
      emitirSala();
      if (isVazia()) {
        emissor.emitir("vazia", null);
      }
    }
  }

  public String sair(String jogadorId) {
    synchronized (Trava.JOGO) {
      Participante participante = exigirParticipante(jogadorId);
      limparTimer(participante);
      String socketId = participante.getSocketId();
      if ("lobby".equals(status)) {
        participantes.remove(participante);
      } else {
        participante.setSaiu(true);
        participante.setOnline(false);
        participante.setSocketId(null);
        marcarAusente(participante);
      }
      avisar(participante.getNome() + " saiu da sala.");
      garantirAnfitriao();
      emitirSala();
      if (isVazia()) {
        emissor.emitir("vazia", null);
      }
      return socketId;
    }
  }

  public void iniciar(String jogadorId) {
    synchronized (Trava.JOGO) {
      exigirParticipante(jogadorId);
      Validacao.exigirAnfitriao(anfitriao, jogadorId);
      if (!"lobby".equals(status)) {
        throw new ErroJogo("A corrida já começou.");
      }
      if (participantes.size() < Jogo.MIN_JOGADORES) {
        throw new ErroJogo("São precisos pelo menos " + Jogo.MIN_JOGADORES + " pilotos para largar.");
      }
      if (conectados().size() < participantes.size()) {
        throw new ErroJogo("Espere todos os pilotos do lobby estarem conectados.");
      }
      List<Jogo.ParticipanteJogo> pessoas = new ArrayList<>();
      for (Participante participante : participantes) {
        pessoas.add(new Jogo.ParticipanteJogo(participante.getId(), participante.getNome()));
      }
      Dado dado = criarDado == null ? new Dado() : criarDado.get();
      jogo = new Jogo(pessoas, 24, dado);
      status = "jogando";
      bloqueadoAte = 0;
      emitirSala();
      emissor.emitir("estado", estado());
    }
  }

  public Jogada rolar(String jogadorId) {
    synchronized (Trava.JOGO) {
      exigirParticipante(jogadorId);
      if (!"jogando".equals(status) || jogo == null) {
        throw new ErroJogo("A corrida ainda não começou.");
      }
      if (jogo.isEncerrada()) {
        throw new ErroJogo("A corrida terminou. Aguarde o anfitrião começar uma nova.");
      }
      if (isPausada()) {
        throw new ErroJogo("Partida pausada: aguardando outro piloto se conectar.");
      }
      Validacao.exigirForaDoBloqueio(bloqueadoAte, agora.getAsLong());
      Validacao.exigirVez(jogo, jogadorId);
      Jogada jogada = jogo.jogar(jogadorId);
      jogada.definirAnimacao(tempos.dadoMs(), tempos.passoMs(), tempos.efeitoMs());
      bloqueadoAte = agora.getAsLong() + duracaoAnimacao(jogada, tempos);
      ajustarVez();
      emissor.emitir("jogada", Mapas.de("jogada", jogada.mapa(), "estado", estado()));
      return jogada;
    }
  }

  public void novaCorrida(String jogadorId) {
    synchronized (Trava.JOGO) {
      exigirParticipante(jogadorId);
      Validacao.exigirAnfitriao(anfitriao, jogadorId);
      if (!"jogando".equals(status) || jogo == null) {
        throw new ErroJogo("A corrida ainda não começou.");
      }
      Validacao.exigirForaDoBloqueio(bloqueadoAte, agora.getAsLong());
      jogo.novaCorrida();
      ajustarVez();
      bloqueadoAte = 0;
      emissor.emitir("estado", estado());
    }
  }

  public Map<String, Object> resumo() {
    synchronized (Trava.JOGO) {
      List<Map<String, Object>> pessoas = new ArrayList<>();
      for (int i = 0; i < participantes.size(); i++) {
        Participante participante = participantes.get(i);
        pessoas.add(Mapas.de(
            "id", participante.getId(),
            "nome", participante.getNome(),
            "cor", Jogo.CORES.get(i),
            "online", participante.isOnline(),
            "saiu", participante.isSaiu()
        ));
      }
      return Mapas.de(
          "codigo", codigo,
          "status", status,
          "anfitriao", anfitriao,
          "pausada", isPausada(),
          "jogadores", pessoas
      );
    }
  }

  public Map<String, Object> estado() {
    synchronized (Trava.JOGO) {
      if (jogo == null) {
        return null;
      }
      Map<String, Object> mapa = new LinkedHashMap<>(jogo.estado());
      @SuppressWarnings("unchecked")
      List<Map<String, Object>> pessoas = (List<Map<String, Object>>) mapa.get("jogadores");
      List<Map<String, Object>> comOnline = new ArrayList<>();
      for (Map<String, Object> pessoa : pessoas) {
        Map<String, Object> copia = new LinkedHashMap<>(pessoa);
        Participante participante = buscar(String.valueOf(pessoa.get("id")));
        copia.put("online", participante != null && participante.isOnline());
        comOnline.add(copia);
      }
      mapa.put("jogadores", comOnline);
      mapa.put("pausada", isPausada());
      return mapa;
    }
  }

  public void encerrar() {
    synchronized (Trava.JOGO) {
      for (Participante participante : List.copyOf(participantes)) {
        limparTimer(participante);
      }
      emissor.removerTodos();
    }
  }

  private void conectar(Participante participante, String socketId) {
    boolean estavaVazia = isVazia();
    limparTimer(participante);
    participante.setSocketId(socketId);
    participante.setOnline(true);
    if (estavaVazia) {
      emissor.emitir("ocupada", null);
    }
  }

  private void expirar(Participante participante) {
    synchronized (Trava.JOGO) {
      participante.setTimer(null);
      if (participante.isOnline() || participante.isSaiu()) {
        return;
      }
      if ("lobby".equals(status)) {
        participantes.remove(participante);
        avisar(participante.getNome() + " não voltou e saiu do lobby.");
      } else {
        marcarAusente(participante);
      }
      garantirAnfitriao();
      emitirSala();
    }
  }

  private void marcarAusente(Participante participante) {
    if (jogo == null) {
      return;
    }
    boolean eraAVez = !jogo.isEncerrada() && jogo.getJogadorDaVez().getId().equals(participante.getId());
    jogo.definirAusente(participante.getId(), true);
    if (eraAVez && ajustarVez()) {
      avisar(participante.getNome() + " está fora. Vez pulada.");
    }
    emissor.emitir("estado", estado());
  }

  private boolean ajustarVez() {
    if (jogo == null || jogo.isEncerrada() || !jogo.getAusentes().contains(jogo.getJogadorDaVez().getId()) || !jogo.temPresentes()) {
      return false;
    }
    jogo.passarVez();
    return true;
  }

  private void garantirAnfitriao() {
    Participante atual = buscar(anfitriao);
    if (atual != null && atual.isOnline() && !atual.isSaiu()) {
      return;
    }
    Participante proximo = null;
    for (Participante participante : conectados()) {
      if (!participante.isSaiu()) {
        proximo = participante;
        break;
      }
    }
    if (proximo != null) {
      anfitriao = proximo.getId();
      if (atual == null || !atual.getId().equals(proximo.getId())) {
        avisar(proximo.getNome() + " agora é o anfitrião da sala.");
      }
      return;
    }
    if (atual == null || atual.isSaiu()) {
      anfitriao = null;
      for (Participante participante : participantes) {
        if (!participante.isSaiu()) {
          anfitriao = participante.getId();
          break;
        }
      }
    }
  }

  private void limparTimer(Participante participante) {
    if (participante.getTimer() != null) {
      temporizador.cancelar(participante.getTimer());
      participante.setTimer(null);
    }
  }

  private void avisar(String mensagem) {
    emissor.emitir("aviso", mensagem);
  }

  private void emitirSala() {
    emissor.emitir("atualizada", resumo());
  }
}
