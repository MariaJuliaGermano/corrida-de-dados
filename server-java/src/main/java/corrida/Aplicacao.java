package corrida;

import corrida.config.ErroConfig;
import corrida.config.Propriedades;
import corrida.log.Registrador;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import java.util.LinkedHashMap;
import java.util.Map;

@SpringBootApplication
public class Aplicacao {
  public static void main(String[] args) {
    Propriedades propriedades;
    try {
      propriedades = Propriedades.carregar();
    } catch (ErroConfig erro) {
      Registrador.criar("error").error("config_invalida", Mapas.de("erro", erro));
      System.exit(1);
      return;
    }

    System.setProperty("server.port", Integer.toString(propriedades.porta()));
    System.setProperty("server.address", propriedades.host());

    SpringApplication aplicacao = new SpringApplication(Aplicacao.class);
    Map<String, Object> padroes = new LinkedHashMap<>();
    padroes.put("server.port", propriedades.porta());
    padroes.put("server.address", propriedades.host());
    aplicacao.setDefaultProperties(padroes);
    aplicacao.addInitializers(contexto ->
        contexto.getBeanFactory().registerSingleton("propriedades", propriedades));

    // O Spring (Tomcat) mantém o processo vivo; o encerramento limpo fica com o
    // shutdown hook do Spring e com o ServidorSocket ao receber SIGTERM.
    aplicacao.run(args);
  }
}
