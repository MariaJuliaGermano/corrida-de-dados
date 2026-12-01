package corrida.socket;

import com.corundumstudio.socketio.AckMode;
import com.corundumstudio.socketio.AckRequest;
import com.corundumstudio.socketio.AuthorizationResult;
import com.corundumstudio.socketio.Configuration;
import com.corundumstudio.socketio.SocketIOClient;
import com.corundumstudio.socketio.SocketIOServer;
import com.corundumstudio.socketio.Transport;
import corrida.Mapas;
import corrida.Trava;
import corrida.config.Propriedades;
import corrida.log.Registrador;
import corrida.modelo.Jogada;
import corrida.salas.GerenciadorSalas;
import corrida.salas.Participante;
import corrida.salas.Sala;
import corrida.validacao.ErroJogo;
import corrida.validacao.Validacao;
import org.springframework.context.SmartLifecycle;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.UUID;

/**
 * Contrato da seção 6 do plano. O jogador é o socket, nunca um id vindo do cliente.
 * A netty-socketio escuta em PORT_SOCKET, no caminho /socket.io.
 */
@Component
public class ServidorSocket implements SmartLifecycle {
  private static final String CODIGO = "codigo";
  private static final String JOGADOR = "jogadorId";
  private static final long ESPERA_AVISO_MS = 300;
  private static final long LIMITE_ENCERRAMENTO_MS = 8_000;

  private final Propriedades propriedades;
  private final GerenciadorSalas gerenciador;
  private final Registrador registrador;
  private SocketIOServer servidor;
  private volatile boolean rodando;
  private volatile boolean encerrando;

  public ServidorSocket(Propriedades propriedades, GerenciadorSalas gerenciador, Registrador registrador) {
    this.propriedades = propriedades;
    this.gerenciador = gerenciador;
    this.registrador = registrador;
  }

  @Override
  public void start() {
    if (rodando) {
      return;
    }
    try {
      Configuration config = new Configuration();
      config.setHostname(propriedades.host());
      config.setPort(propriedades.portaSocket());
      config.setAckMode(AckMode.MANUAL);
      config.setTransports(new Transport[] { Transport.WEBSOCKET, Transport.POLLING });
      // Origin nula: a biblioteca devolve o Origin do pedido. A lista, se houver, é checada aqui.
      config.setAuthorizationListener(dados -> {
        if (propriedades.origensCors().isEmpty()) {
          return AuthorizationResult.SUCCESSFUL_AUTHORIZATION;
        }
        String origem = dados.getHttpHeaders() == null ? null : dados.getHttpHeaders().get("Origin");
        if (origem == null || origem.isBlank()) {
          return AuthorizationResult.SUCCESSFUL_AUTHORIZATION;
        }
        String normalizada = origem.endsWith("/") ? origem.substring(0, origem.length() - 1) : origem;
        if (propriedades.origensCors().contains(normalizada)) {
          return AuthorizationResult.SUCCESSFUL_AUTHORIZATION;
        }
        registrador.debug("origem_recusada", Mapas.de("origem", origem));
        return AuthorizationResult.FAILED_AUTHORIZATION;
      });
      servidor = new SocketIOServer(config);
      registrar();
      servidor.start();
      rodando = true;
      registrador.info("servidor_iniciado", Mapas.de(
          "host", propriedades.host(),
          "porta", propriedades.porta(),
          "portaSocket", propriedades.portaSocket(),
          "versao", propriedades.versao()
      ));
    } catch (RuntimeException erro) {
      registrador.error("falha_ao_iniciar", Mapas.de("erro", erro, "portaSocket", propriedades.portaSocket()));
      throw erro;
    }
  }

  @Override
  public void stop() {
    stop(() -> {});
  }

  @Override
  public void stop(Runnable callback) {
    if (encerrando) {
      callback.run();
      return;
    }
    encerrando = true;
    Thread vigia = new Thread(() -> {
      try {
        Thread.sleep(LIMITE_ENCERRAMENTO_MS);
        registrador.warn("encerramento_forcado", Mapas.de("aposMs", LIMITE_ENCERRAMENTO_MS));
        System.exit(0);
      } catch (InterruptedException ignorado) {
        Thread.currentThread().interrupt();
      }
    }, "corrida-encerramento");
    vigia.setDaemon(true);
    vigia.start();
    registrador.info("encerrando", Mapas.de("sinal", "SIGTERM"));
    try {
      if (servidor != null) {
        servidor.getBroadcastOperations().sendEvent("jogo:aviso", Mapas.de(
            "mensagem", "O servidor está reiniciando. Reconectando em instantes..."
        ));
      }
      Thread.sleep(ESPERA_AVISO_MS);
      gerenciador.encerrar();
      if (servidor != null) {
        servidor.stop();
      }
    } catch (InterruptedException erro) {
      Thread.currentThread().interrupt();
    } finally {
      rodando = false;
      registrador.info("encerrado", Mapas.de("sinal", "SIGTERM"));
      callback.run();
    }
  }

  @Override
  public boolean isRunning() {
    return rodando;
  }

  @Override
  public int getPhase() {
    return Integer.MAX_VALUE;
  }

  private void registrar() {
    gerenciador.on("criada", dados -> {
      Sala sala = (Sala) dados;
      sala.on("atualizada", resumo -> enviarSala(sala, "sala:atualizada", resumo));
      sala.on("estado", estado -> enviarSala(sala, "jogo:estado", estado));
      sala.on("jogada", jogada -> enviarSala(sala, "jogo:jogada", jogada));
      sala.on("aviso", mensagem -> enviarSala(sala, "jogo:aviso", Mapas.de("mensagem", mensagem)));
      sala.on("substituido", socketId -> substituir(sala, String.valueOf(socketId)));
      registrador.info("sala_criada", Mapas.de("codigo", sala.getCodigo(), "salas", gerenciador.contar()));
    });
    gerenciador.on("removida", codigo ->
        registrador.info("sala_removida", Mapas.de("codigo", codigo, "salas", gerenciador.contar())));

    servidor.addConnectListener(cliente -> registrador.debug("socket_conectado", Mapas.de(
        "socketId", idDe(cliente),
        "transporte", cliente.getTransport() == null ? "desconhecido" : cliente.getTransport().getValue()
    )));

    tratar("sala:criar", (cliente, dados) -> {
      String nome = Validacao.validarNome(dados.get("nome"));
      largarSalaAnterior(cliente);
      Sala sala = gerenciador.criar();
      Participante participante = sala.adicionar(nome, idDe(cliente));
      vincular(cliente, sala, participante);
      registrador.info("sala_entrou", Mapas.de(
          "codigo", sala.getCodigo(), "jogadorId", participante.getId(), "anfitriao", true));
      return Mapas.de("codigo", sala.getCodigo(), "jogadorId", participante.getId(), "token", participante.getToken());
    });

    tratar("sala:entrar", (cliente, dados) -> {
      Sala sala = exigirSala(Validacao.validarCodigo(dados.get("codigo")));
      String nome = Validacao.validarNome(dados.get("nome"));
      largarSalaAnterior(cliente);
      Participante participante = sala.adicionar(nome, idDe(cliente));
      vincular(cliente, sala, participante);
      registrador.info("sala_entrou", Mapas.de("codigo", sala.getCodigo(), "jogadorId", participante.getId()));
      return Mapas.de("codigo", sala.getCodigo(), "jogadorId", participante.getId(), "token", participante.getToken());
    });

    tratar("sala:reconectar", (cliente, dados) -> {
      Sala sala = exigirSala(Validacao.validarCodigo(dados.get("codigo")));
      String token = Validacao.validarToken(dados.get("token"));
      String codigoAtual = texto(cliente, CODIGO);
      if (codigoAtual != null && !codigoAtual.equals(sala.getCodigo())) {
        largarSalaAnterior(cliente);
      }
      Participante participante = sala.reconectar(token, idDe(cliente));
      vincular(cliente, sala, participante);
      cliente.sendEvent("sala:atualizada", sala.resumo());
      if (sala.getJogo() != null) {
        cliente.sendEvent("jogo:estado", sala.estado());
      }
      registrador.info("sala_reconectou", Mapas.de("codigo", sala.getCodigo(), "jogadorId", participante.getId()));
      return Mapas.de(
          "codigo", sala.getCodigo(),
          "jogadorId", participante.getId(),
          "nome", participante.getNome()
      );
    });

    tratar("sala:iniciar", (cliente, dados) -> {
      Sessao sessao = salaAtual(cliente);
      sessao.sala().iniciar(sessao.jogadorId());
      registrador.info("corrida_iniciada", Mapas.de(
          "codigo", sessao.sala().getCodigo(), "jogadores", sessao.sala().getParticipantes().size()));
      return Map.of();
    });

    tratar("jogo:rolar", (cliente, dados) -> {
      Sessao sessao = salaAtual(cliente);
      Jogada jogada = sessao.sala().rolar(sessao.jogadorId());
      registrador.debug("jogada", Mapas.de(
          "codigo", sessao.sala().getCodigo(),
          "jogadorId", sessao.jogadorId(),
          "valor", jogada.getValor(),
          "casa", jogada.getCasaFinal()
      ));
      if (jogada.isVenceu()) {
        registrador.info("corrida_vencida", Mapas.de(
            "codigo", sessao.sala().getCodigo(),
            "jogadorId", sessao.jogadorId(),
            "corrida", jogada.mapa().get("corrida")
        ));
      }
      return Map.of();
    });

    tratar("jogo:novaCorrida", (cliente, dados) -> {
      Sessao sessao = salaAtual(cliente);
      sessao.sala().novaCorrida(sessao.jogadorId());
      registrador.info("nova_corrida", Mapas.de(
          "codigo", sessao.sala().getCodigo(),
          "corrida", sessao.sala().getJogo().getNumeroCorrida()
      ));
      return Map.of();
    });

    tratar("sala:sair", (cliente, dados) -> {
      Sessao sessao = salaAtual(cliente);
      String codigo = sessao.sala().getCodigo();
      sessao.sala().sair(sessao.jogadorId());
      cliente.leaveRoom(codigo);
      limpar(cliente);
      registrador.info("sala_saiu", Mapas.de("codigo", codigo, "jogadorId", sessao.jogadorId()));
      return Map.of();
    });

    servidor.addDisconnectListener(cliente -> {
      String codigo = texto(cliente, CODIGO);
      if (codigo != null) {
        Sala sala = gerenciador.obter(codigo);
        if (sala != null) {
          sala.desconectar(idDe(cliente));
        }
      }
      registrador.debug("socket_desconectado", Mapas.de("socketId", idDe(cliente)));
    });
  }

  private void tratar(String evento, Acao acao) {
    servidor.addEventListener(evento, Object.class, (cliente, dados, ack) -> {
      Map<String, Object> extra;
      try {
        synchronized (Trava.JOGO) {
          extra = acao.executar(cliente, Validacao.validarDados(dados));
        }
      } catch (ErroJogo erro) {
        registrador.debug("jogada_recusada", Mapas.de(
            "evento", evento, "socketId", idDe(cliente), "motivo", erro.getMessage()));
        responder(ack, Mapas.de("ok", false, "erro", erro.getMessage()));
        return;
      } catch (RuntimeException erro) {
        registrador.error("erro_no_evento", Mapas.de(
            "evento", evento, "socketId", idDe(cliente), "erro", erro));
        responder(ack, Mapas.de("ok", false, "erro", "Erro interno do servidor."));
        return;
      }
      Map<String, Object> resposta = Mapas.de("ok", true);
      if (extra != null) {
        resposta.putAll(extra);
      }
      responder(ack, resposta);
    });
  }

  private static void responder(AckRequest ack, Map<String, Object> corpo) {
    if (ack.isAckRequested()) {
      ack.sendAckData(corpo);
    }
  }

  private void enviarSala(Sala sala, String evento, Object corpo) {
    if (servidor != null && corpo != null) {
      servidor.getRoomOperations(sala.getCodigo()).sendEvent(evento, corpo);
    }
  }

  private void substituir(Sala sala, String socketId) {
    UUID id;
    try {
      id = UUID.fromString(socketId);
    } catch (IllegalArgumentException erro) {
      return;
    }
    SocketIOClient antigo = servidor.getClient(id);
    if (antigo == null) {
      return;
    }
    antigo.leaveRoom(sala.getCodigo());
    limpar(antigo);
    antigo.sendEvent("sala:substituida", Mapas.de(
        "mensagem", "Esta vaga foi aberta em outra aba ou computador."
    ));
  }

  private Sessao salaAtual(SocketIOClient cliente) {
    String codigo = texto(cliente, CODIGO);
    String jogadorId = texto(cliente, JOGADOR);
    Sala sala = codigo == null ? null : gerenciador.obter(codigo);
    if (sala == null || jogadorId == null) {
      throw new ErroJogo("Você não está em nenhuma sala.");
    }
    return new Sessao(sala, jogadorId);
  }

  private Sala exigirSala(String codigo) {
    Sala sala = gerenciador.obter(codigo);
    if (sala == null) {
      throw new ErroJogo("A sala " + codigo + " não existe ou já foi encerrada.");
    }
    return sala;
  }

  private void largarSalaAnterior(SocketIOClient cliente) {
    String codigo = texto(cliente, CODIGO);
    if (codigo != null) {
      Sala sala = gerenciador.obter(codigo);
      if (sala != null) {
        sala.desconectar(idDe(cliente));
      }
      cliente.leaveRoom(codigo);
      limpar(cliente);
    }
  }

  private static void vincular(SocketIOClient cliente, Sala sala, Participante participante) {
    cliente.joinRoom(sala.getCodigo());
    cliente.set(CODIGO, sala.getCodigo());
    cliente.set(JOGADOR, participante.getId());
  }

  private static void limpar(SocketIOClient cliente) {
    cliente.set(CODIGO, "");
    cliente.set(JOGADOR, "");
  }

  private static String texto(SocketIOClient cliente, String chave) {
    Object valor = cliente.get(chave);
    if (valor instanceof String texto && !texto.isEmpty()) {
      return texto;
    }
    return null;
  }

  private static String idDe(SocketIOClient cliente) {
    return cliente.getSessionId().toString();
  }

  @FunctionalInterface
  private interface Acao {
    Map<String, Object> executar(SocketIOClient cliente, Map<String, Object> dados);
  }

  private record Sessao(Sala sala, String jogadorId) {}
}
