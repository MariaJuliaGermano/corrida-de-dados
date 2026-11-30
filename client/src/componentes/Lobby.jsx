import StatusConexao from './StatusConexao.jsx';

const MAX_PILOTOS = 4;

export default function Lobby({ resumo, eu, souAnfitriao, onIniciar }) {
  const { jogadores } = resumo;
  const todosOnline = jogadores.every((j) => j.online);
  const podeLargar = souAnfitriao && jogadores.length >= 2 && todosOnline;
  const anfitriao = jogadores.find((j) => j.id === resumo.anfitriao);

  let dica;
  if (jogadores.length < 2) {
    dica = 'Mande o código para pelo menos mais 1 piloto.';
  } else if (!todosOnline) {
    dica = 'Esperando todos os pilotos estarem conectados.';
  } else if (!souAnfitriao) {
    dica = `Esperando ${anfitriao?.nome ?? 'o anfitrião'} largar a corrida.`;
  } else {
    dica = 'Tudo pronto. Pode largar quando quiser.';
  }

  return (
    <main className="conteudo-sala lobby">
      <section className="cartao" aria-labelledby="titulo-lobby">
        <h2 id="titulo-lobby">Grid de largada</h2>
        <p>
          Mande o código abaixo para os outros pilotos. Eles abrem o jogo no computador deles, digitam o nome e
          entram com o código (ou abrem o endereço desta sala).
        </p>
        <p className="codigo-grande" aria-label={`Código da sala: ${resumo.codigo.split('').join(' ')}`}>
          {resumo.codigo}
        </p>

        <ol className="lista-lobby">
          {Array.from({ length: MAX_PILOTOS }, (_, indice) => {
            const jogador = jogadores[indice];
            if (!jogador) {
              return (
                <li key={`vaga-${indice}`} className="vaga-livre">
                  Vaga livre
                </li>
              );
            }
            return (
              <li key={jogador.id} className={jogador.online ? '' : 'offline'} style={{ '--cor-carro': jogador.cor }}>
                <span className="marcador" />
                <span className="nome">
                  {jogador.nome}
                  {jogador.id === eu && ' (você)'}
                </span>
                {jogador.id === resumo.anfitriao && <span className="etiqueta">anfitrião</span>}
                {!jogador.online && <span className="etiqueta etiqueta-offline">reconectando…</span>}
              </li>
            );
          })}
        </ol>

        <p className="dica-lobby">{dica}</p>
        {souAnfitriao && (
          <button type="button" className="botao botao-largada" disabled={!podeLargar} onClick={onIniciar}>
            Largar corrida
          </button>
        )}
        <StatusConexao />
      </section>
    </main>
  );
}
