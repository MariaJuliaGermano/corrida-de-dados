package corrida.salas;

public final class Participante {
  private final String id;
  private final String nome;
  private final String token;
  private String socketId;
  private boolean online;
  private boolean saiu;
  private Object timer;

  Participante(String id, String nome, String token) {
    this.id = id;
    this.nome = nome;
    this.token = token;
  }

  public String getId() {
    return id;
  }

  public String getNome() {
    return nome;
  }

  public String getToken() {
    return token;
  }

  public String getSocketId() {
    return socketId;
  }

  public boolean isOnline() {
    return online;
  }

  public boolean isSaiu() {
    return saiu;
  }

  public Object getTimer() {
    return timer;
  }

  void setSocketId(String socketId) {
    this.socketId = socketId;
  }

  void setOnline(boolean online) {
    this.online = online;
  }

  void setSaiu(boolean saiu) {
    this.saiu = saiu;
  }

  void setTimer(Object timer) {
    this.timer = timer;
  }
}
