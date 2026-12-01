import { useState } from 'react';
import { descricaoEfeito } from '../textos.js';

// TABLE dinâmica. As linhas vêm do histórico do servidor (últimos 12 lances).
// "Remover" e "Limpar" são só visuais e só para este jogador (decisão D10).
export default function TabelaHistorico({ estado }) {
  const [ocultos, setOcultos] = useState(() => new Set());
  const [limpoAte, setLimpoAte] = useState({ corrida: 0, numero: 0 });

  const chave = (jogada) => `${jogada.corrida}-${jogada.numero}`;
  const linhas = [...estado.historico]
    .reverse()
    .filter((jogada) => !(jogada.corrida === limpoAte.corrida && jogada.numero <= limpoAte.numero))
    .filter((jogada) => !ocultos.has(chave(jogada)));
  const ultimaJogada = estado.historico.at(-1);

  function remover(jogada) {
    setOcultos((anterior) => new Set(anterior).add(chave(jogada)));
  }

  function limpar() {
    setLimpoAte({ corrida: estado.corrida, numero: ultimaJogada?.numero ?? 0 });
  }

  return (
    <section className="cartao historico" aria-labelledby="titulo-historico">
      <div className="cabecalho-secao">
        <h2 id="titulo-historico">Histórico de jogadas</h2>
        <button type="button" className="botao botao-pequeno botao-contorno" onClick={limpar}>
          Limpar histórico
        </button>
      </div>
      <div className="tabela-rolagem">
        <table className="tabela-historico">
          <thead>
            <tr>
              <th scope="col">Lance</th>
              <th scope="col">Rodada</th>
              <th scope="col">Piloto</th>
              <th scope="col">Dado</th>
              <th scope="col">Casas</th>
              <th scope="col">Efeito</th>
              <th scope="col">
                <span className="visualmente-oculto">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {linhas.length === 0 && (
              <tr className="linha-vazia">
                <td colSpan={7}>Nenhuma jogada ainda. Role o dado para começar.</td>
              </tr>
            )}
            {linhas.map((jogada) => (
              <tr key={chave(jogada)} className={jogada === ultimaJogada ? 'linha-nova' : undefined}>
                <td>{jogada.numero}</td>
                <td>{jogada.rodada}</td>
                <td className="celula-piloto" style={{ '--cor-carro': jogada.jogador.cor }}>
                  <span className="marcador" />
                  {jogada.jogador.nome}
                </td>
                <td>{jogada.valor}</td>
                <td>
                  {jogada.casaInicial} → {jogada.casaFinal}
                </td>
                <td>{descricaoEfeito(jogada)}</td>
                <td className="celula-acao">
                  <button
                    type="button"
                    className="botao-remover"
                    aria-label={`Remover lance ${jogada.numero} do histórico`}
                    onClick={() => remover(jogada)}
                  >
                    Remover
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
