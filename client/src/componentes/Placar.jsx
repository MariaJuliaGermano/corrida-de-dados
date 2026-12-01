import { descricaoPosicao, plural } from '../textos.js';

export default function Placar({ estado, eu }) {
  return (
    <section className="cartao" aria-labelledby="titulo-placar">
      <h2 id="titulo-placar">Placar</h2>
      <div className="placar">
        {estado.jogadores.map((jogador) => {
          const classes = [
            'cartao-jogador',
            !estado.encerrada && estado.vez === jogador.id && 'vez',
            !jogador.online && 'offline',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <div key={jogador.id} className={classes} style={{ '--cor-carro': jogador.cor }}>
              <div className="cartao-info">
                <span className="nome">
                  {jogador.nome}
                  {jogador.id === eu && <span className="etiqueta-eu"> (você)</span>}
                </span>
                <span className="detalhe">
                  {jogador.online ? descricaoPosicao(jogador.casa, estado.pista.chegada) : 'Desconectado'}
                </span>
              </div>
              <span className="pontos">
                {jogador.vitorias}
                <small>{plural(jogador.vitorias, 'vitória', 'vitórias')}</small>
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
