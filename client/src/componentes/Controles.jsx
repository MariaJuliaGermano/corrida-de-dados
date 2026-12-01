import Dado from './Dado.jsx';

export default function Controles({ estado, visual, eu, pausada, conectado, onRolar }) {
  const daVez = estado.jogadores.find((j) => j.id === estado.vez);
  const minhaVez = estado.vez === eu;
  const podeRolar = minhaVez && conectado && !pausada && !estado.encerrada && !visual.animando;

  let indicador;
  if (estado.encerrada) {
    indicador = 'Bandeirada!';
  } else if (pausada) {
    indicador = 'Partida pausada';
  } else if (minhaVez) {
    indicador = 'Sua vez!';
  } else {
    indicador = `Vez de ${daVez?.nome ?? '...'}`;
  }

  let dica = 'Atalho: barra de espaço';
  if (pausada) {
    dica = 'Aguardando outro piloto se conectar.';
  } else if (estado.encerrada) {
    dica = 'Fim da corrida. O anfitrião pode largar outra.';
  } else if (!minhaVez) {
    dica = 'Aguarde a sua vez. Cada piloto joga no próprio computador.';
  }

  return (
    <div className="cartao painel-dado">
      <p className="vez-indicador">{indicador}</p>
      <Dado valor={visual.dadoFace} rolando={visual.dadoRolando} />
      <button type="button" className="botao botao-rolar" disabled={!podeRolar} onClick={onRolar}>
        Rolar dado
      </button>
      <p className="dica">{dica}</p>
      <p className="mensagem" aria-live="polite">
        {visual.mensagem}
      </p>
    </div>
  );
}
