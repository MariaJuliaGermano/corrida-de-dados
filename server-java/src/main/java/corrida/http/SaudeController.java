package corrida.http;

import corrida.config.Propriedades;
import corrida.salas.GerenciadorSalas;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.lang.management.ManagementFactory;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
public class SaudeController {
  private final Propriedades propriedades;
  private final GerenciadorSalas gerenciador;

  public SaudeController(Propriedades propriedades, GerenciadorSalas gerenciador) {
    this.propriedades = propriedades;
    this.gerenciador = gerenciador;
  }

  @GetMapping("/healthz")
  public ResponseEntity<Map<String, Object>> saude() {
    Map<String, Object> corpo = new LinkedHashMap<>();
    corpo.put("status", "ok");
    corpo.put("versao", propriedades.versao());
    corpo.put("uptime", Math.round(ManagementFactory.getRuntimeMXBean().getUptime() / 1000.0));
    corpo.put("salas", gerenciador.contar());
    return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(corpo);
  }
}
