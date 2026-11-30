import Carro from './Carro.jsx';
import { rotuloCasa } from '../textos.js';

function classeDaCasa(indice, pista) {
  if (indice === 0) {
    return 'casa largada';
  }
  if (indice === pista.chegada) {
    return 'casa chegada';
  }
  const especial = pista.especiais.find((e) => e.casa === indice);
  return especial ? `casa ${especial.tipo}` : 'casa';
}

export default function Faixa({ jogador, pista, daVez, casa, emMovimento, efeito }) {
  const totalCasas = pista.chegada + 1;
  const classes = ['faixa', daVez && 'vez', !jogador.online && 'offline'].filter(Boolean).join(' ');

  return (
    <div className={classes} style={{ '--cor-carro': jogador.cor }}>
      <span className="faixa-nome" title={jogador.nome}>
        {jogador.nome}
      </span>
      <div className="trilho">
        <div className="casas">
          {Array.from({ length: totalCasas }, (_, indice) => (
            <div key={indice} className={classeDaCasa(indice, pista)}>
              {rotuloCasa(indice, pista)}
            </div>
          ))}
        </div>
        <Carro cor={jogador.cor} casa={casa} totalCasas={totalCasas} emMovimento={emMovimento} efeito={efeito} />
      </div>
    </div>
  );
}
