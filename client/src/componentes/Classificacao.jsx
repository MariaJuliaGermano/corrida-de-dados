// OL dinâmica: a ordem vem pronta do servidor (estado.classificacao).
export default function Classificacao({ estado }) {
  const porId = new Map(estado.jogadores.map((jogador) => [jogador.id, jogador]));
  return (
    <section className="cartao" aria-labelledby="titulo-posicoes">
      <h2 id="titulo-posicoes">Posições</h2>
      <ol className="classificacao">
        {estado.classificacao.map((id) => {
          const jogador = porId.get(id);
          return (
            <li key={id} style={{ '--cor-carro': jogador.cor }}>
              <span className="marcador" />
              <span className="nome">{jogador.nome}</span>
              <span className="casa-info">casa {jogador.casa}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
