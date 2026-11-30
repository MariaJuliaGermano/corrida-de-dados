import { textoDoEvento, tipoDoEvento } from '../textos.js';

const MAX_EVENTOS = 6;

// UL dinâmica: os últimos lances (mais recente em cima) + o aviso de largada.
export default function ListaEventos({ estado }) {
  const largou = estado.jogadores.find((j) => j.id === estado.largou);
  const lances = [...estado.historico].reverse().slice(0, MAX_EVENTOS);

  return (
    <div className="cartao painel-eventos">
      <h2>Últimos lances</h2>
      <ul className="lista-eventos">
        {lances.map((jogada) => {
          const tipo = tipoDoEvento(jogada);
          return (
            <li
              key={`${jogada.corrida}-${jogada.numero}`}
              className={tipo ? `evento-${tipo}` : undefined}
              style={{ '--cor-evento': jogada.jogador.cor }}
            >
              {textoDoEvento(jogada)}
            </li>
          );
        })}
        {lances.length < MAX_EVENTOS && largou && (
          <li key={`inicio-${estado.corrida}`} style={{ '--cor-evento': largou.cor }}>
            Corrida {estado.corrida} começou. {largou.nome} larga primeiro.
          </li>
        )}
      </ul>
    </div>
  );
}
