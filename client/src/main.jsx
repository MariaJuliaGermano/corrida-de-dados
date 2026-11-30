import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App.jsx';

import './estilos/base.css';
import './estilos/inicio.css';
import './estilos/jogo.css';
import './estilos/app.css';

// Único acesso ao DOM permitido no cliente: o ponto de montagem do React.
// Daqui para dentro, tudo é JSX, estado e props (regra "sem DOM", seção 3 do plano).
// eslint-disable-next-line no-restricted-globals, no-restricted-syntax, no-undef -- montagem do React
const raiz = document.getElementById('raiz');

createRoot(raiz).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
