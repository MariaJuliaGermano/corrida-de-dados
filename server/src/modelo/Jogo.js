/* ==========================================================
   Jogo: controla os jogadores, de quem é a vez, a rodada e as
   jogadas. Mesmas regras do u1/js/modelo.js; o que mudou:
   - ids dos jogadores vêm de fora (a Sala gera);
   - Dado injetável (testes previsíveis);
   - jogadores ausentes (desconectados) são pulados na vez;
   - estado() inclui pista, histórico, lances e classificação.
   ========================================================== */

import { Dado } from './Dado.js';
import { Jogador } from './Jogador.js';
import { Pista } from './Pista.js';

export const CORES_JOGADORES = Object.freeze(['#D7263D', '#1B6CA8', '#2A9D4B', '#E07A00']);
export const MIN_JOGADORES = 2;
export const MAX_JOGADORES = CORES_JOGADORES.length;
export const MAX_HISTORICO = 12;

export class Jogo {
  /**
   * @param {{ id: string, nome: string }[]} participantes na ordem de largada
   * @param {{ totalCasas?: number, dado?: Dado }} [opcoes]
   */
  constructor(participantes, { totalCasas = 24, dado = new Dado(6) } = {}) {
    if (
      !Array.isArray(participantes) ||
      participantes.length < MIN_JOGADORES ||
      participantes.length > MAX_JOGADORES
    ) {
      throw new Error('A corrida precisa de 2 a 4 pilotos.');
    }

    this.pista = new Pista(totalCasas);
    this.dado = dado;
    this.jogadores = participantes.map(
      ({ id, nome }, indice) => new Jogador(id, nome, CORES_JOGADORES[indice], indice),
    );
    this.ausentes = new Set();

    this.numeroCorrida = 1;
    this.indiceInicial = 0;
    this.indiceDaVez = 0;
    this.rodada = 1;
    this.lances = 0;
    this.encerrada = false;
    this.vencedor = null;
    this.historico = [];
  }

  get jogadorDaVez() {
    return this.jogadores[this.indiceDaVez];
  }

  buscar(id) {
    return this.jogadores.find((jogador) => jogador.id === id) || null;
  }

  /**
   * Executa a jogada de um piloto e devolve um objeto simples
   * (serializável em JSON) descrevendo tudo o que aconteceu.
   */
  jogar(idJogador) {
    if (this.encerrada) {
      throw new Error('A corrida terminou. Comece uma nova corrida.');
    }

    const jogador = this.jogadorDaVez;
    if (idJogador !== jogador.id) {
      throw new Error(`Não é a vez deste piloto. Agora é a vez de ${jogador.nome}.`);
    }

    const chegada = this.pista.chegada;
    const valor = this.dado.rolar();
    const casaInicial = jogador.casa;
    const casaAposDado = jogador.carro.mover(valor, chegada);

    const efeito = casaAposDado < chegada ? this.pista.efeitoEm(casaAposDado) : null;
    const casaFinal = efeito ? jogador.carro.mover(efeito.passos, chegada) : casaAposDado;

    const venceu = casaFinal >= chegada;
    const jogaDeNovo = !venceu && valor === 6;

    this.lances += 1;

    const jogada = {
      numero: this.lances,
      corrida: this.numeroCorrida,
      rodada: this.rodada,
      jogador: { id: jogador.id, nome: jogador.nome, cor: jogador.cor },
      valor,
      casaInicial,
      casaAposDado,
      casaFinal,
      efeito,
      venceu,
      jogaDeNovo,
    };

    this.historico.push(jogada);
    if (this.historico.length > MAX_HISTORICO) {
      this.historico.shift();
    }

    if (venceu) {
      jogador.vitorias += 1;
      this.encerrada = true;
      this.vencedor = jogador;
    } else if (!jogaDeNovo) {
      this.passarVez();
    }

    return jogada;
  }

  /**
   * Passa a vez para o próximo piloto presente. Quem está ausente
   * (desconectado) é pulado. A rodada conta quando a vez passa pelo
   * piloto que largou primeiro, como na U1.
   */
  passarVez() {
    const total = this.jogadores.length;
    for (let passo = 0; passo < total; passo++) {
      this.indiceDaVez = (this.indiceDaVez + 1) % total;
      if (this.indiceDaVez === this.indiceInicial) {
        this.rodada += 1;
      }
      if (!this.ausentes.has(this.jogadorDaVez.id)) {
        return this.jogadorDaVez;
      }
    }
    return this.jogadorDaVez;
  }

  definirAusente(id, ausente) {
    if (ausente) {
      this.ausentes.add(id);
    } else {
      this.ausentes.delete(id);
    }
  }

  temPresentes() {
    return this.jogadores.some((jogador) => !this.ausentes.has(jogador.id));
  }

  // Nova corrida: os carros voltam para a largada, as vitórias continuam
  // e quem larga primeiro passa a ser o próximo piloto da lista.
  novaCorrida() {
    this.numeroCorrida += 1;
    this.indiceInicial = (this.indiceInicial + 1) % this.jogadores.length;
    this.indiceDaVez = this.indiceInicial;
    this.rodada = 1;
    this.lances = 0;
    this.encerrada = false;
    this.vencedor = null;
    this.historico = [];
    this.jogadores.forEach((jogador) => jogador.carro.voltarLargada());
  }

  classificacao() {
    return [...this.jogadores].sort((a, b) => b.casa - a.casa || a.ordem - b.ordem);
  }

  estado() {
    return {
      corrida: this.numeroCorrida,
      rodada: this.rodada,
      lances: this.lances,
      vez: this.jogadorDaVez.id,
      largou: this.jogadores[this.indiceInicial].id,
      encerrada: this.encerrada,
      vencedor: this.vencedor ? this.vencedor.id : null,
      pista: this.pista.toJSON(),
      jogadores: this.jogadores.map((jogador) => ({
        ...jogador.toJSON(),
        ausente: this.ausentes.has(jogador.id),
      })),
      classificacao: this.classificacao().map((jogador) => jogador.id),
      historico: this.historico.map((jogada) => ({ ...jogada })),
    };
  }
}
