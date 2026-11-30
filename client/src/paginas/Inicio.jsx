import CarroFigura from '../componentes/CarroFigura.jsx';
import StatusConexao from '../componentes/StatusConexao.jsx';

// Etapa 1: só a casca da página inicial, com o visual da U1.
// O formulário de criar/entrar em sala chega na etapa 4/5 (seção 12 do plano).
export default function Inicio() {
  return (
    <div className="pagina-inicio">
      <title>Corrida de Dados</title>

      <header className="capa">
        <div className="capa-conteudo">
          <h1>Corrida de Dados</h1>
          <p>
            De 2 a 4 pilotos, cada um no seu computador. Cada um rola o dado na sua vez, e o primeiro carro a
            cruzar a casa 24 vence a corrida.
          </p>
        </div>
        <div className="capa-asfalto" aria-hidden="true">
          <div className="linha-central" />
          <CarroFigura className="carro-capa" />
        </div>
        <div className="zebra" />
      </header>

      <main className="conteudo">
        <section className="cartao configuracao" aria-labelledby="titulo-sala">
          <h2 id="titulo-sala">Monte o grid de largada</h2>
          <p>Em breve: crie uma sala e mande o código para os amigos, ou entre com um código recebido.</p>
          <StatusConexao />
        </section>

        <aside className="cartao regras" aria-labelledby="titulo-regras">
          <h2 id="titulo-regras">Como jogar</h2>
          <ul>
            <li>
              Na sua vez, clique em <strong>Rolar dado</strong> ou aperte a barra de espaço.
            </li>
            <li>O carro anda o número de casas tirado no dado.</li>
            <li>
              <span className="marca marca-turbo">+3</span> Casa de turbo: avança mais 3 casas.
            </li>
            <li>
              <span className="marca marca-oleo">−3</span> Mancha de óleo: volta 3 casas.
            </li>
            <li>Tirou 6? Joga de novo.</li>
            <li>
              Quem cruzar a chegada primeiro ganha 1 vitória no placar. A corrida seguinte começa com outro
              piloto.
            </li>
          </ul>
        </aside>
      </main>

      <footer className="rodape">
        <p>Projeto da Unidade 2. Multiplayer online, com as regras no servidor.</p>
      </footer>
    </div>
  );
}
