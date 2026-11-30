import { useState } from 'react';
import { useNavigate } from 'react-router';
import CarroFigura from '../componentes/CarroFigura.jsx';
import StatusConexao from '../componentes/StatusConexao.jsx';
import { CampoNome } from '../componentes/FormularioNome.jsx';
import { emitir } from '../emitir.js';
import { salvarSessao } from '../sessao.js';
import { useConexao } from '../hooks/useConexao.js';

// Página 1: criar uma sala ou entrar com um código. O código vai como
// parâmetro na rota da página 2 (/sala/:codigo).
export default function Inicio() {
  const navegar = useNavigate();
  const conexao = useConexao();
  const [nome, setNome] = useState('');
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState('');
  const [campoInvalido, setCampoInvalido] = useState(null);
  const [enviando, setEnviando] = useState(false);

  async function pedir(evento, dados) {
    setEnviando(true);
    const resposta = await emitir(evento, dados);
    setEnviando(false);
    if (!resposta.ok) {
      setErro(resposta.erro);
      setCampoInvalido(evento === 'sala:entrar' && /sala|código/i.test(resposta.erro) ? 'codigo' : 'nome');
      return;
    }
    salvarSessao(resposta.codigo, resposta);
    navegar(`/sala/${resposta.codigo}`);
  }

  function validarNome() {
    if (nome.trim() === '') {
      setErro('Digite o seu nome de piloto.');
      setCampoInvalido('nome');
      return false;
    }
    return true;
  }

  function criarSala(evento) {
    evento.preventDefault();
    if (validarNome()) {
      pedir('sala:criar', { nome });
    }
  }

  function entrarNaSala() {
    if (!validarNome()) {
      return;
    }
    if (codigo.trim().length !== 4) {
      setErro('O código da sala tem 4 letras.');
      setCampoInvalido('codigo');
      return;
    }
    pedir('sala:entrar', { codigo, nome });
  }

  const desconectado = conexao !== 'conectado';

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
          <form onSubmit={criarSala} noValidate className="formulario-sala">
            <CampoNome
              id="nome-piloto"
              valor={nome}
              onMudar={(valor) => {
                setNome(valor);
                setErro('');
                setCampoInvalido(null);
              }}
              invalido={campoInvalido === 'nome'}
            />

            <button type="submit" className="botao botao-largada" disabled={enviando || desconectado}>
              Criar sala nova
            </button>

            <p className="separador">
              <span>ou entre com um código</span>
            </p>

            <div className="linha-codigo">
              <div className="campo-piloto">
                <label htmlFor="codigo-sala">Código da sala</label>
                <input
                  type="text"
                  id="codigo-sala"
                  value={codigo}
                  onChange={(evento) => {
                    setCodigo(evento.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4));
                    setErro('');
                    setCampoInvalido(null);
                  }}
                  onKeyDown={(evento) => {
                    if (evento.key === 'Enter') {
                      evento.preventDefault();
                      entrarNaSala();
                    }
                  }}
                  maxLength={4}
                  autoComplete="off"
                  placeholder="KXPT"
                  className={campoInvalido === 'codigo' ? 'campo-codigo invalido' : 'campo-codigo'}
                />
              </div>
              <button
                type="button"
                className="botao"
                onClick={entrarNaSala}
                disabled={enviando || desconectado}
              >
                Entrar
              </button>
            </div>

            <p className="erro" role="alert">
              {erro}
            </p>
          </form>
          <StatusConexao />
        </section>

        <aside className="cartao regras" aria-labelledby="titulo-regras">
          <h2 id="titulo-regras">Como jogar</h2>
          <ul>
            <li>Um piloto cria a sala e manda o código de 4 letras para os outros.</li>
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
