/* ==========================================================
   Corrida de Dados - montagem do servidor
   ----------------------------------------------------------
   Uma porta só atende:
     GET /healthz   saúde da instância (contrato de deploy)
     /socket.io     tempo real (websocket + polling)
     /*             build do React (client/dist) com fallback de SPA
   ========================================================== */

import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import { GerenciadorSalas } from './salas/GerenciadorSalas.js';
import { registrarEventos } from './socket/eventos.js';

const PASTA_ATUAL = path.dirname(fileURLToPath(import.meta.url));
export const PASTA_DIST_PADRAO = path.resolve(PASTA_ATUAL, '../../client/dist');

const TEMPO_MAXIMO_ENCERRAMENTO_MS = 8000;
const TEMPO_ENTREGA_AVISO_MS = 300;

// Caminhos que nunca caem no fallback de SPA.
function ehRotaDoServidor(caminho) {
  return caminho === '/healthz' || caminho.startsWith('/socket.io');
}

/**
 * Cria o servidor sem começar a escutar.
 * @param {object} opcoes
 * @param {object} opcoes.config      resultado de carregarConfig()
 * @param {object} opcoes.logger      resultado de criarLogger()
 * @param {string} [opcoes.pastaDist] onde está o build do cliente
 * @param {() => number} [opcoes.contarSalas] usado pelo /healthz (padrão: salas do gerenciador)
 * @param {object} [opcoes.opcoesSala] repassadas para cada Sala (os testes injetam dado e tempos)
 */
export function criarServidor({ config, logger, pastaDist = PASTA_DIST_PADRAO, contarSalas, opcoesSala = {} }) {
  const gerenciador = new GerenciadorSalas({
    maxSalas: config.maxSalas,
    tempoLimpezaSalaMs: config.tempoLimpezaSalaMs,
    opcoesSala: { tempoDesconexaoMs: config.tempoDesconexaoMs, ...opcoesSala },
  });
  const contar = contarSalas ?? (() => gerenciador.contar());

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.get('/healthz', (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.status(200).json({
      status: 'ok',
      versao: config.appVersion,
      uptime: Math.round(process.uptime()),
      salas: contar(),
    });
  });

  const indexHtml = path.join(pastaDist, 'index.html');
  const temBuild = existsSync(indexHtml);

  if (temBuild) {
    // Arquivos com hash no nome (assets/) podem ficar em cache por muito tempo.
    app.use(
      '/assets',
      express.static(path.join(pastaDist, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }),
    );
    app.use(express.static(pastaDist, { index: false }));
  } else {
    logger.warn('cliente_sem_build', { pastaDist, dica: 'rode "npm run build" ou use "npm run dev"' });
  }

  // Fallback de SPA: abrir /sala/ABCD direto devolve o index.html.
  app.use((req, res, next) => {
    if (!['GET', 'HEAD'].includes(req.method) || ehRotaDoServidor(req.path) || path.extname(req.path) !== '') {
      return next();
    }
    if (!temBuild) {
      return res
        .status(503)
        .type('text/plain; charset=utf-8')
        .send('Cliente não compilado. Rode "npm run build" ou use "npm run dev".');
    }
    res.set('Cache-Control', 'no-cache');
    return res.sendFile(indexHtml);
  });

  app.use((_req, res) => {
    res.status(404).json({ erro: 'Não encontrado.' });
  });

  // O Express reconhece o tratador de erro pelos 4 parâmetros, por isso o _next.
  app.use((erro, req, res, _next) => {
    const status = erro.status ?? erro.statusCode ?? 500;
    if (status >= 500) {
      logger.error('erro_http', { metodo: req.method, caminho: req.path, erro });
    }
    res.status(status).json({ erro: status === 404 ? 'Não encontrado.' : 'Erro interno.' });
  });

  const httpServer = createServer(app);

  const io = new Server(httpServer, {
    transports: ['websocket', 'polling'],
    cors: config.corsOrigin.length > 0 ? { origin: config.corsOrigin } : undefined,
  });

  registrarEventos({ io, gerenciador, logger });

  function iniciar() {
    return new Promise((resolve, reject) => {
      httpServer.once('error', reject);
      httpServer.listen(config.port, config.host, () => {
        httpServer.off('error', reject);
        resolve(httpServer.address());
      });
    });
  }

  let encerramento = null;

  /** Avisa os clientes, fecha o Socket.IO e o HTTP. Idempotente. */
  function encerrar() {
    if (encerramento) {
      return encerramento;
    }
    encerramento = new Promise((resolve) => {
      io.emit('jogo:aviso', { mensagem: 'O servidor está reiniciando. Reconectando em instantes...' });

      const limite = setTimeout(() => {
        logger.warn('encerramento_forcado', { aposMs: TEMPO_MAXIMO_ENCERRAMENTO_MS });
        httpServer.closeAllConnections();
        resolve();
      }, TEMPO_MAXIMO_ENCERRAMENTO_MS);
      limite.unref();

      // Dá um instante para o aviso chegar. Depois, io.close() desconecta
      // os sockets e fecha o servidor HTTP junto.
      setTimeout(() => {
        gerenciador.encerrar();
        io.close(() => {
          clearTimeout(limite);
          resolve();
        });
        httpServer.closeIdleConnections();
      }, TEMPO_ENTREGA_AVISO_MS);
    });
    return encerramento;
  }

  return { app, httpServer, io, gerenciador, iniciar, encerrar };
}
