import { plural } from '../textos.js';

// Renderizado de forma condicional, só com estado e JSX (sem abrir um <dialog> nativo).
export default function DialogoVitoria({ vitoria, souAnfitriao, onRevanche, onFechar }) {
  function aoTeclar(evento) {
    if (evento.key === 'Escape') {
      onFechar();
    }
  }

  return (
    <div className="dialogo-fundo" onKeyDown={aoTeclar}>
      <div
        className="dialogo-vitoria"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-vitoria"
        style={{ '--cor-vencedor': vitoria.cor }}
      >
        <div className="dialogo-bandeira" />
        <div className="dialogo-corpo">
          <h2 id="titulo-vitoria">{vitoria.nome} venceu!</h2>
          <p>
            Cruzou a linha de chegada na rodada {vitoria.rodada} e agora soma {vitoria.vitorias}{' '}
            {plural(vitoria.vitorias, 'vitória', 'vitórias')} no placar.
          </p>
          {!souAnfitriao && <p className="dica">O anfitrião da sala decide quando largar a próxima corrida.</p>}
          <div className="dialogo-acoes">
            {souAnfitriao && (
              <button type="button" className="botao" onClick={onRevanche} autoFocus>
                Correr de novo
              </button>
            )}
            <button type="button" className="botao botao-contorno" onClick={onFechar} autoFocus={!souAnfitriao}>
              Ver a pista
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
