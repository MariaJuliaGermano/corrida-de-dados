import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Em desenvolvimento o Vite (5173) repassa o tempo real para o servidor (3000).
// Em produção não há proxy: o Express serve o build e o /socket.io na mesma porta.
const SERVIDOR_DEV = 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/socket.io': { target: SERVIDOR_DEV, ws: true, changeOrigin: true },
      '/healthz': { target: SERVIDOR_DEV, changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
