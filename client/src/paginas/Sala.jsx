import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { SalaProvider, useSala } from '../contexto/SalaContext.jsx';
import Avisos from '../componentes/Avisos.jsx';
import Classificacao from '../componentes/Classificacao.jsx';
import Controles from '../componentes/Controles.jsx';
import DialogoConfirmacao from '../componentes/DialogoConfirmacao.jsx';
import DialogoVitoria from '../componentes/DialogoVitoria.jsx';
import FormularioNome from '../componentes/FormularioNome.jsx';
import ListaEventos from '../componentes/ListaEventos.jsx';
import Lobby from '../componentes/Lobby.jsx';
import Pista from '../componentes/Pista.jsx';
import Placar from '../componentes/Placar.jsx';
import StatusConexao from '../componentes/StatusConexao.jsx';
import TabelaHistorico from '../componentes/TabelaHistorico.jsx';
import NaoEncontrada from './NaoEncontrada.jsx';

// Página 2: /sala/:codigo (o código chega como parâmetro da rota).
export default function Sala() {
  const { codigo = '' } = useParams();
  const codigoNormalizado = codigo.toUpperCase();
  if (!/^[A-Z]{4}$/.test(codigoNormalizado)) {
    return <NaoEncontrada />;
  }
  return (
    <SalaProvider key={codigoNormalizado} codigo={codigoNormalizado}>
      <PaginaSala />
    </SalaProvider>
  );
}

function PaginaSala() {
  const sala = useSala();
  const navegar = useNavigate();
  const [confirmacao, setConfirmacao] = useState(null);
  const { codigo, fase, resumo, estado, avisos, removerAviso } = sala;

  const jogando = fase === 'pronto' && resumo?.status === 'jogando' && estado;
  const corDaVez = jogando && !estado.encerrada ? estado.jogadores.find((j) => j.id === estado.vez)?.cor : null;

  async function sair() {
    setConfirmacao(null);
    await sala.sair();
    navegar('/');
  }

  function pedirSaida() {
    if (fase !== 'pronto') {
      navegar('/');
      return;
    }
    setConfirmacao({
      titulo: 'Sair da sala?',
      texto: jogando
        ? 'Seu carro fica parado na pista e você não volta para esta corrida.'
        : 'Sua vaga no grid fica livre para outro piloto.',
      rotuloConfirmar: 'Sair',
      onConfirmar: sair,
    });
  }

  function pedirNovaCorrida() {
    const emAndamento = estado && estado.lances > 0 && !estado.encerrada;
    if (!emAndamento) {
      sala.novaCorrida();
      return;
    }
    setConfirmacao({
      titulo: 'Nova corrida?',
      texto: 'A corrida atual será abandonada para todos os pilotos.',
      rotuloConfirmar: 'Começar outra',
      onConfirmar: () => {
        setConfirmacao(null);
        sala.novaCorrida();
      },
    });
  }

  // Barra de espaço rola o dado. O evento é do elemento raiz (com tabIndex),
  // sem ouvinte global no documento. Em botões e campos o espaço já tem função.
  function aoTeclar(evento) {
    if (evento.code !== 'Space' || evento.repeat || evento.target !== evento.currentTarget) {
      return;
    }
    if (!jogando || confirmacao || sala.vitoria || estado.vez !== sala.eu || sala.visual.animando) {
      return;
    }
    evento.preventDefault();
    sala.rolar();
  }

  const titulo = jogando
    ? `${estado.jogadores.map((j) => j.nome).join(' x ')} | Corrida de Dados`
    : `Sala ${codigo} | Corrida de Dados`;

  return (
    <div
      className="pagina-jogo"
      style={corDaVez ? { '--cor-vez': corDaVez } : undefined}
      tabIndex={-1}
      onKeyDown={aoTeclar}
      autoFocus
    >
      <title>{titulo}</title>

      <header className="topo">
        <div className="topo-conteudo">
          <h1>Corrida de Dados</h1>
          <nav className="topo-acoes" aria-label="Ações da sala">
            <span className="codigo-topo" title="Código da sala">
              Sala {codigo}
            </span>
            {jogando && sala.souAnfitriao && (
              <button
                type="button"
                className="botao botao-claro"
                onClick={pedirNovaCorrida}
                disabled={sala.visual.animando}
              >
                Nova corrida
              </button>
            )}
            <button type="button" className="botao botao-contorno-claro" onClick={pedirSaida}>
              Sair da sala
            </button>
          </nav>
        </div>
        <div className="zebra" />
      </header>

      <Conteudo />

      <Avisos avisos={avisos} onFechar={removerAviso} />

      {sala.vitoria && !confirmacao && (
        <DialogoVitoria
          vitoria={sala.vitoria}
          souAnfitriao={sala.souAnfitriao}
          onFechar={sala.fecharVitoria}
          onRevanche={() => {
            sala.fecharVitoria();
            sala.novaCorrida();
          }}
        />
      )}

      {confirmacao && <DialogoConfirmacao {...confirmacao} onCancelar={() => setConfirmacao(null)} />}
    </div>
  );
}

function Conteudo() {
  const sala = useSala();
  const { codigo, fase, erroFase, resumo, estado } = sala;

  if (fase === 'identificar') {
    return <FormularioNome codigo={codigo} onEntrar={sala.entrar} />;
  }
  if (fase === 'perdida' || fase === 'substituida') {
    return (
      <main className="conteudo conteudo-unico">
        <section className="cartao">
          <h2>{fase === 'perdida' ? 'Saímos da pista' : 'Sala aberta em outro lugar'}</h2>
          <p>
            {fase === 'perdida'
              ? erroFase || 'Não foi possível voltar para esta sala.'
              : 'Esta vaga foi aberta em outra aba ou computador. Continue jogando por lá.'}
          </p>
          <Link to="/" className="botao">
            Voltar ao início
          </Link>
        </section>
      </main>
    );
  }
  if (fase === 'conectando' || !resumo || (resumo.status === 'jogando' && !estado)) {
    return (
      <main className="conteudo conteudo-unico">
        <section className="cartao">
          <h2>Entrando na sala {codigo}…</h2>
          <StatusConexao />
        </section>
      </main>
    );
  }
  if (resumo.status === 'lobby') {
    return <Lobby resumo={resumo} eu={sala.eu} souAnfitriao={sala.souAnfitriao} onIniciar={sala.iniciar} />;
  }
  return <Mesa />;
}

function Mesa() {
  const sala = useSala();
  const { resumo, estado, visual, eu, conexao } = sala;

  // "online" muda com sala:atualizada; o resto vem do estado do jogo.
  const estadoVisivel = useMemo(() => {
    const online = new Map(resumo.jogadores.map((j) => [j.id, j.online]));
    return { ...estado, jogadores: estado.jogadores.map((j) => ({ ...j, online: online.get(j.id) ?? false })) };
  }, [estado, resumo]);

  const infoCorrida = `Corrida ${estado.corrida}, rodada ${estado.rodada}`;

  return (
    <>
      {resumo.pausada && (
        <p className="faixa-pausa" role="status">
          Partida pausada: só há um piloto conectado. Ela continua quando alguém voltar.
        </p>
      )}
      <MesaConteudo
        estadoVisivel={estadoVisivel}
        estado={estado}
        infoCorrida={infoCorrida}
        visual={visual}
        eu={eu}
        resumo={resumo}
        conexao={conexao}
        onRolar={sala.rolar}
      />
    </>
  );
}

function MesaConteudo({ estadoVisivel, estado, infoCorrida, visual, eu, resumo, conexao, onRolar }) {
  return (
    <main className="mesa">
      <section className="cartao area-pista" aria-labelledby="titulo-pista">
        <div className="cabecalho-secao">
          <h2 id="titulo-pista">Pista</h2>
          <p className="info-corrida">{infoCorrida}</p>
        </div>
        <Pista estado={estadoVisivel} visual={visual} />
        <p className="legenda">
          <span className="marca marca-turbo">+3</span> Turbo: avança 3 casas.
          <span className="marca marca-oleo">−3</span> Óleo: volta 3 casas. Tirou 6? Joga de novo.
        </p>
      </section>

      <section className="controles" aria-label="Controles da jogada">
        <Controles
          estado={estadoVisivel}
          visual={visual}
          eu={eu}
          pausada={resumo.pausada}
          conectado={conexao === 'conectado'}
          onRolar={onRolar}
        />
        <ListaEventos estado={estadoVisivel} />
      </section>

      <aside className="painel">
        <Placar estado={estadoVisivel} eu={eu} />
        <Classificacao estado={estadoVisivel} />
        <section className="cartao">
          <StatusConexao />
        </section>
      </aside>

      <TabelaHistorico key={estado.corrida} estado={estadoVisivel} />
    </main>
  );
}
