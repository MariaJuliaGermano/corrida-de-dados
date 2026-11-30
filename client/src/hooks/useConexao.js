import { useEffect, useState } from 'react';
import { socket } from '../socket.js';

/**
 * Estado da conexão com o servidor: 'conectado', 'conectando' ou 'desconectado'.
 * Só escuta eventos do Socket.IO; não toca no DOM.
 */
export function useConexao() {
  const [status, setStatus] = useState(socket.connected ? 'conectado' : 'conectando');

  useEffect(() => {
    const aoConectar = () => setStatus('conectado');
    const aoDesconectar = () => setStatus('desconectado');
    const aoTentar = () => setStatus('conectando');

    socket.on('connect', aoConectar);
    socket.on('disconnect', aoDesconectar);
    socket.on('connect_error', aoDesconectar);
    socket.io.on('reconnect_attempt', aoTentar);

    return () => {
      socket.off('connect', aoConectar);
      socket.off('disconnect', aoDesconectar);
      socket.off('connect_error', aoDesconectar);
      socket.io.off('reconnect_attempt', aoTentar);
    };
  }, []);

  return status;
}
