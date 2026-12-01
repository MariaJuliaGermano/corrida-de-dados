package corrida.salas;

/** setTimeout/clearTimeout. Os testes injetam um relógio; a produção usa o agendador real. */
public interface Temporizador {
  Object agendar(Runnable acao, long atrasoMs);

  void cancelar(Object timer);

  default void encerrar() {}
}
