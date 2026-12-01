import { Link } from 'react-router';

export default function NaoEncontrada() {
  return (
    <div className="pagina-inicio">
      <title>Corrida de Dados | Página não encontrada</title>
      <main className="conteudo conteudo-unico">
        <section className="cartao">
          <h2>Saímos da pista</h2>
          <p>Essa página não existe.</p>
          <Link to="/" className="botao">
            Voltar ao início
          </Link>
        </section>
      </main>
    </div>
  );
}
