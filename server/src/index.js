/* ==========================================================
   Corrida de Dados - bootstrap
   config → logger → servidor → escuta → sinais de encerramento
   ========================================================== */

import { carregarConfig } from './config.js';
import { criarLogger } from './logger.js';
import { criarServidor } from './app.js';

let config;
try {
  config = carregarConfig();
} catch (erro) {
  criarLogger('error').error('config_invalida', { erro });
  process.exit(1);
}

const logger = criarLogger(config.logLevel);
const servidor = criarServidor({ config, logger });

try {
  const endereco = await servidor.iniciar();
  logger.info('servidor_iniciado', {
    host: endereco.address,
    porta: endereco.port,
    ambiente: config.nodeEnv,
    versao: config.appVersion,
  });
} catch (erro) {
  logger.error('falha_ao_iniciar', { erro, porta: config.port });
  process.exit(1);
}

async function aoReceberSinal(sinal) {
  logger.info('encerrando', { sinal });
  await servidor.encerrar();
  logger.info('encerrado', { sinal });
  process.exit(0);
}

process.once('SIGTERM', aoReceberSinal);
process.once('SIGINT', aoReceberSinal);

process.on('unhandledRejection', (erro) => {
  logger.error('promessa_rejeitada', { erro });
});
