import { io } from 'socket.io-client';

// Sem VITE_URL_BACKEND, conecta na mesma origem (proxy do Vite em desenvolvimento).
// Com a variável, o mesmo front fala com o Node ou com o Java.
export const socket = io(import.meta.env.VITE_URL_BACKEND || undefined, {
  transports: ['websocket', 'polling'],
});
