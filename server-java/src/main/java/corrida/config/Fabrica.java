package corrida.config;

import corrida.log.Registrador;
import corrida.salas.GerenciadorSalas;
import corrida.salas.TemporizadorReal;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class Fabrica {
  @Bean
  Registrador registrador(Propriedades propriedades) {
    return Registrador.criar(propriedades.nivelLog());
  }

  @Bean
  GerenciadorSalas gerenciador(Propriedades propriedades) {
    return new GerenciadorSalas(
        propriedades.maxSalas(),
        propriedades.tempoLimpezaSalaMs(),
        propriedades.tempoDesconexaoMs(),
        null,
        null,
        null,
        null,
        new TemporizadorReal()
    );
  }
}
