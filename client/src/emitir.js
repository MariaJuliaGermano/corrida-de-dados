import { socket } from './socket.js';

const TEMPO_RESPOSTA_MS = 5000;

/**
 * Manda uma intenção para o servidor e espera o ack { ok, erro? }.
 * Nunca lança: se o servidor não responder, devolve { ok: false, erro }.
 */
export async function emitir(evento, dados = {}) {
  try {
    return await socket.timeout(TEMPO_RESPOSTA_MS).emitWithAck(evento, dados);
  } catch {
    return { ok: false, erro: 'O servidor não respondeu. Verifique a conexão e tente de novo.' };
  }
}
