import Faixa from './Faixa.jsx';

// A pista vem do servidor (chegada + casas especiais); aqui só desenhamos.
export default function Pista({ estado, visual }) {
  const totalCasas = estado.pista.chegada + 1;
  return (
    <div className="pista-rolagem">
      <div className="pista" style={{ '--total': totalCasas }}>
        {estado.jogadores.map((jogador) => (
          <Faixa
            key={jogador.id}
            jogador={jogador}
            pista={estado.pista}
            daVez={!estado.encerrada && estado.vez === jogador.id}
            casa={visual.posicoes[jogador.id] ?? jogador.casa}
            emMovimento={visual.emMovimento === jogador.id}
            efeito={visual.efeitos[jogador.id]}
          />
        ))}
      </div>
    </div>
  );
}
