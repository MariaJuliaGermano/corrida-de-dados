package corrida.salas;

import corrida.Trava;
import corrida.modelo.Dado;
import corrida.validacao.ErroJogo;
import corrida.validacao.Validacao;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import java.util.function.DoubleSupplier;
import java.util.function.LongSupplier;
import java.util.function.Supplier;

/**
 * Cria salas com código de 4 letras, remove as vazias depois de
 * TEMPO_LIMPEZA_SALA_MS e respeita MAX_SALAS. Tudo em memória.
 */
public final class GerenciadorSalas {
  private static final int TENTATIVAS_CODIGO = 100;

  private final int maxSalas;
  private final long tempoLimpezaSalaMs;
  private final long tempoDesconexaoMs;
  private final TemposAnimacao tempos;
  private final Supplier<Dado> criarDado;
  private final LongSupplier agora;
  private final DoubleSupplier aleatorio;
  private final Temporizador temporizador;
  private final Map<String, Sala> salas = new LinkedHashMap<>();
  private final Map<String, Object> limpezas = new LinkedHashMap<>();
  private final Emissor emissor = new Emissor();

  public GerenciadorSalas(int maxSalas, long tempoLimpezaSalaMs, long tempoDesconexaoMs, TemposAnimacao tempos,
                          Supplier<Dado> criarDado, LongSupplier agora, DoubleSupplier aleatorio,
                          Temporizador temporizador) {
    this.maxSalas = maxSalas;
    this.tempoLimpezaSalaMs = tempoLimpezaSalaMs;
    this.tempoDesconexaoMs = tempoDesconexaoMs;
    this.tempos = tempos;
    this.criarDado = criarDado;
    this.agora = agora;
    this.aleatorio = aleatorio == null ? Math::random : aleatorio;
    this.temporizador = temporizador == null ? new TemporizadorReal() : temporizador;
  }

  public void on(String nome, Consumer<Object> ouvinte) {
    emissor.on(nome, ouvinte);
  }

  public String gerarCodigo() {
    synchronized (Trava.JOGO) {
      for (int tentativa = 0; tentativa < TENTATIVAS_CODIGO; tentativa++) {
        StringBuilder codigo = new StringBuilder(4);
        for (int i = 0; i < 4; i++) {
          int indice = (int) Math.floor(aleatorio.getAsDouble() * Validacao.LETRAS_CODIGO.length());
          codigo.append(Validacao.LETRAS_CODIGO.charAt(indice));
        }
        if (!salas.containsKey(codigo.toString())) {
          return codigo.toString();
        }
      }
      throw new ErroJogo("Não foi possível gerar um código de sala. Tente de novo.");
    }
  }

  public Sala criar() {
    synchronized (Trava.JOGO) {
      if (salas.size() >= maxSalas) {
        throw new ErroJogo("O servidor está cheio agora. Tente de novo em alguns minutos.");
      }
      String codigo = gerarCodigo();
      Sala sala = new Sala(codigo, tempoDesconexaoMs, tempos, criarDado, agora, temporizador);
      sala.on("vazia", ignorado -> agendarLimpeza(codigo));
      sala.on("ocupada", ignorado -> cancelarLimpeza(codigo));
      salas.put(codigo, sala);
      emissor.emitir("criada", sala);
      agendarLimpeza(codigo);
      return sala;
    }
  }

  public Sala obter(String codigo) {
    synchronized (Trava.JOGO) {
      return salas.get(codigo);
    }
  }

  public boolean remover(String codigo) {
    synchronized (Trava.JOGO) {
      Sala sala = salas.get(codigo);
      if (sala == null) {
        return false;
      }
      cancelarLimpeza(codigo);
      sala.encerrar();
      salas.remove(codigo);
      emissor.emitir("removida", codigo);
      return true;
    }
  }

  public int contar() {
    synchronized (Trava.JOGO) {
      return salas.size();
    }
  }

  public void encerrar() {
    synchronized (Trava.JOGO) {
      for (String codigo : List.copyOf(salas.keySet())) {
        remover(codigo);
      }
      temporizador.encerrar();
    }
  }

  private void agendarLimpeza(String codigo) {
    cancelarLimpeza(codigo);
    Object timer = temporizador.agendar(() -> {
      synchronized (Trava.JOGO) {
        limpezas.remove(codigo);
        Sala sala = salas.get(codigo);
        if (sala != null && sala.isVazia()) {
          remover(codigo);
        }
      }
    }, tempoLimpezaSalaMs);
    limpezas.put(codigo, timer);
  }

  private void cancelarLimpeza(String codigo) {
    Object timer = limpezas.remove(codigo);
    if (timer != null) {
      temporizador.cancelar(timer);
    }
  }
}
