import { Link, useParams } from 'react-router';
import StatusConexao from '../componentes/StatusConexao.jsx';

// Etapa 1: a rota existe para provar o parâmetro na URL e o fallback de SPA
// (abrir /sala/ABCD direto). Lobby e pista chegam nas etapas 4 e 5.
export default function Sala() {
  const { codigo = '' } = useParams();
  const codigoExibido = codigo.toUpperCase();

  return (
    <div className="pagina-jogo">
      <title>{`Corrida de Dados | Sala ${codigoExibido}`}</title>

      <header className="topo">
        <div className="topo-conteudo">
          <h1>Sala {codigoExibido}</h1>
          <div className="topo-acoes">
            <Link to="/" className="botao botao-claro botao-pequeno">
              Voltar ao início
            </Link>
          </div>
        </div>
        <div className="zebra" />
      </header>

      <main className="conteudo-sala">
        <section className="cartao">
          <h2>Lobby</h2>
          <p>O lobby e a pista desta sala chegam nas próximas etapas.</p>
          <StatusConexao />
        </section>
      </main>
    </div>
  );
}
