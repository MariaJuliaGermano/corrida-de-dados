package corrida.salas;

import java.util.ArrayList;
import java.util.List;

/** Relógio e temporizador falsos. O tempo só anda quando o teste pede. */
public final class RelogioFalso {
  private long agora;
  private final List<Timer> timers = new ArrayList<>();
  private final Temporizador temporizador = new Temporizador() {
    @Override
    public Object agendar(Runnable acao, long atrasoMs) {
      Timer timer = new Timer(agora + atrasoMs, acao);
      timers.add(timer);
      return timer;
    }

    @Override
    public void cancelar(Object timer) {
      timers.remove(timer);
    }

    @Override
    public void encerrar() {
      timers.clear();
    }
  };

  public RelogioFalso() {
    this(1_000_000L);
  }

  public RelogioFalso(long inicio) {
    this.agora = inicio;
  }

  public long agora() {
    return agora;
  }

  public Temporizador temporizador() {
    return temporizador;
  }

  public void avancar(long ms) {
    long alvo = agora + ms;
    while (true) {
      Timer proximo = null;
      for (Timer timer : timers) {
        if (timer.quando <= alvo && (proximo == null || timer.quando < proximo.quando)) {
          proximo = timer;
        }
      }
      if (proximo == null) {
        break;
      }
      timers.remove(proximo);
      agora = proximo.quando;
      proximo.acao.run();
    }
    agora = alvo;
  }

  public int pendentes() {
    return timers.size();
  }

  private static final class Timer {
    private final long quando;
    private final Runnable acao;

    private Timer(long quando, Runnable acao) {
      this.quando = quando;
      this.acao = acao;
    }
  }
}
