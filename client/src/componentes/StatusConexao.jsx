import { useConexao } from '../hooks/useConexao.js';

const TEXTOS = {
  conectado: 'Conectado ao servidor',
  conectando: 'Conectando ao servidor...',
  desconectado: 'Sem conexão com o servidor',
};

export default function StatusConexao() {
  const status = useConexao();
  return (
    <p className={`status-conexao status-${status}`} role="status">
      <span className="status-luz" aria-hidden="true" />
      {TEXTOS[status]}
    </p>
  );
}
