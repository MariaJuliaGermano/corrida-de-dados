import { Routes, Route } from 'react-router';
import Inicio from './paginas/Inicio.jsx';
import Sala from './paginas/Sala.jsx';
import NaoEncontrada from './paginas/NaoEncontrada.jsx';

// Duas páginas com passagem de parâmetro (requisito da U1):
//   /               criar ou entrar em uma sala
//   /sala/:codigo   lobby e corrida da sala
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Inicio />} />
      <Route path="/sala/:codigo" element={<Sala />} />
      <Route path="*" element={<NaoEncontrada />} />
    </Routes>
  );
}
