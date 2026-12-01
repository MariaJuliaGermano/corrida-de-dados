package corrida.salas;

import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;

public final class TemporizadorReal implements Temporizador {
  private final ScheduledExecutorService agenda = Executors.newSingleThreadScheduledExecutor(tarefa -> {
    Thread fio = new Thread(tarefa, "corrida-tempo");
    fio.setDaemon(true);
    return fio;
  });

  @Override
  public Object agendar(Runnable acao, long atrasoMs) {
    return agenda.schedule(acao, Math.max(0, atrasoMs), TimeUnit.MILLISECONDS);
  }

  @Override
  public void cancelar(Object timer) {
    if (timer instanceof ScheduledFuture<?> futuro) {
      futuro.cancel(false);
    }
  }

  @Override
  public void encerrar() {
    agenda.shutdownNow();
  }
}
