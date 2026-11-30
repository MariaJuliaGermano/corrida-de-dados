import { io } from 'socket.io-client';

// Conecta na MESMA origem da página, sem URL fixa (contrato de deploy, seção 9.1).
// Em desenvolvimento, o proxy do Vite repassa /socket.io para o servidor.
export const socket = io({
  transports: ['websocket', 'polling'],
});
