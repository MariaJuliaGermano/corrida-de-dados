/* ==========================================================
   Corrida de Dados - eventos do Socket.IO
   ----------------------------------------------------------
   Contrato: seção 6 do docs/PLANO.md.
   O cliente só manda intenções. O servidor identifica quem é
   o jogador pelo socket (socket.data), nunca por um id vindo
   do cliente, valida e responde com ack { ok, erro? }.
   ========================================================== */

import { ErroJogo, validarCodigo, validarDados, validarNome, validarToken } from '../validacao.js';

/**
 * @param {object} opcoes
 * @param {import('socket.io').Server} opcoes.io
 * @param {import('../salas/GerenciadorSalas.js').GerenciadorSalas} opcoes.gerenciador
 * @param {object} opcoes.logger
 */
export function registrarEventos({ io, gerenciador, logger }) {
  // Cada sala nova tem seus eventos repassados para o canal (room) dela.
  gerenciador.on('criada', (sala) => {
    const canal = () => io.to(sala.codigo);
    sala.on('atualizada', (resumo) => canal().emit('sala:atualizada', resumo));
    sala.on('estado', (estado) => canal().emit('jogo:estado', estado));
    sala.on('jogada', (dados) => canal().emit('jogo:jogada', dados));
    sala.on('aviso', (mensagem) => canal().emit('jogo:aviso', { mensagem }));
    sala.on('substituido', (socketId) => {
      const antigo = io.sockets.sockets.get(socketId);
      if (antigo) {
        antigo.leave(sala.codigo);
        antigo.data = {};
        antigo.emit('sala:substituida', { mensagem: 'Esta vaga foi aberta em outra aba ou computador.' });
      }
    });
    logger.info('sala_criada', { codigo: sala.codigo, salas: gerenciador.contar() });
  });

  gerenciador.on('removida', (codigo) => {
    logger.info('sala_removida', { codigo, salas: gerenciador.contar() });
  });

  io.on('connection', (socket) => {
    socket.data = {};
    logger.debug('socket_conectado', { socketId: socket.id, transporte: socket.conn.transport.name });

    // Envolve cada handler: valida o formato, trata erros e sempre responde o ack.
    function tratar(evento, executar) {
      socket.on(evento, (...argumentos) => {
        const ack = typeof argumentos.at(-1) === 'function' ? argumentos.pop() : () => {};
        try {
          const resposta = executar(validarDados(argumentos[0])) ?? {};
          ack({ ok: true, ...resposta });
        } catch (erro) {
          if (erro instanceof ErroJogo) {
            logger.debug('jogada_recusada', { evento, socketId: socket.id, motivo: erro.message });
            ack({ ok: false, erro: erro.message });
          } else {
            logger.error('erro_no_evento', { evento, socketId: socket.id, erro });
            ack({ ok: false, erro: 'Erro interno do servidor.' });
          }
        }
      });
    }

    function salaAtual() {
      const { codigo, jogadorId } = socket.data;
      const sala = codigo ? gerenciador.obter(codigo) : null;
      if (!sala || !jogadorId) {
        throw new ErroJogo('Você não está em nenhuma sala.');
      }
      return { sala, jogadorId };
    }

    function exigirSala(codigo) {
      const sala = gerenciador.obter(codigo);
      if (!sala) {
        throw new ErroJogo(`A sala ${codigo} não existe ou já foi encerrada.`);
      }
      return sala;
    }

    // Um socket fica em uma sala por vez.
    function largarSalaAnterior() {
      const { codigo } = socket.data;
      if (codigo) {
        gerenciador.obter(codigo)?.desconectar(socket.id);
        socket.leave(codigo);
        socket.data = {};
      }
    }

    function vincular(sala, participante) {
      socket.join(sala.codigo);
      socket.data = { codigo: sala.codigo, jogadorId: participante.id };
    }

    tratar('sala:criar', ({ nome }) => {
      const nomeValido = validarNome(nome);
      largarSalaAnterior();
      const sala = gerenciador.criar();
      const participante = sala.adicionar(nomeValido, socket.id);
      vincular(sala, participante);
      logger.info('sala_entrou', { codigo: sala.codigo, jogadorId: participante.id, anfitriao: true });
      return { codigo: sala.codigo, jogadorId: participante.id, token: participante.token };
    });

    tratar('sala:entrar', ({ codigo, nome }) => {
      const sala = exigirSala(validarCodigo(codigo));
      const nomeValido = validarNome(nome);
      largarSalaAnterior();
      const participante = sala.adicionar(nomeValido, socket.id);
      vincular(sala, participante);
      logger.info('sala_entrou', { codigo: sala.codigo, jogadorId: participante.id });
      return { codigo: sala.codigo, jogadorId: participante.id, token: participante.token };
    });

    // Usado ao abrir /sala/:codigo (inclusive logo depois de criar/entrar),
    // ao recarregar a página e quando a conexão volta.
    tratar('sala:reconectar', ({ codigo, token }) => {
      const sala = exigirSala(validarCodigo(codigo));
      const tokenValido = validarToken(token);
      if (socket.data.codigo && socket.data.codigo !== sala.codigo) {
        largarSalaAnterior();
      }
      const participante = sala.reconectar(tokenValido, socket.id);
      vincular(sala, participante);
      // Quem (re)conecta recebe tudo de uma vez, sem animação.
      socket.emit('sala:atualizada', sala.resumo());
      if (sala.jogo) {
        socket.emit('jogo:estado', sala.estado());
      }
      logger.info('sala_reconectou', { codigo: sala.codigo, jogadorId: participante.id });
      return { codigo: sala.codigo, jogadorId: participante.id, nome: participante.nome };
    });

    tratar('sala:iniciar', () => {
      const { sala, jogadorId } = salaAtual();
      sala.iniciar(jogadorId);
      logger.info('corrida_iniciada', { codigo: sala.codigo, jogadores: sala.participantes.length });
    });

    tratar('jogo:rolar', () => {
      const { sala, jogadorId } = salaAtual();
      const jogada = sala.rolar(jogadorId);
      logger.debug('jogada', { codigo: sala.codigo, jogadorId, valor: jogada.valor, casa: jogada.casaFinal });
      if (jogada.venceu) {
        logger.info('corrida_vencida', { codigo: sala.codigo, jogadorId, corrida: jogada.corrida });
      }
    });

    tratar('jogo:novaCorrida', () => {
      const { sala, jogadorId } = salaAtual();
      sala.novaCorrida(jogadorId);
      logger.info('nova_corrida', { codigo: sala.codigo, corrida: sala.jogo.numeroCorrida });
    });

    tratar('sala:sair', () => {
      const { sala, jogadorId } = salaAtual();
      sala.sair(jogadorId);
      socket.leave(sala.codigo);
      socket.data = {};
      logger.info('sala_saiu', { codigo: sala.codigo, jogadorId });
    });

    socket.on('disconnect', (motivo) => {
      const { codigo } = socket.data ?? {};
      if (codigo) {
        gerenciador.obter(codigo)?.desconectar(socket.id);
      }
      logger.debug('socket_desconectado', { socketId: socket.id, motivo });
    });
  });
}
