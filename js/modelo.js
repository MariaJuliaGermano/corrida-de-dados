'use strict';

/* ==========================================================
   Corrida de Dados - modelo do jogo
   ----------------------------------------------------------
   Estas classes guardam só as REGRAS e o ESTADO da partida.
   Elas não tocam no DOM. Por isso, numa versão online, o mesmo
   modelo pode rodar no servidor: cada cliente envia
   "jogar(idDoJogador)", o servidor valida a vez, calcula a jogada
   e devolve o objeto da jogada (ou o estado()) para todos.
   ========================================================== */

const CORES_JOGADORES = ['#D7263D', '#1B6CA8', '#2A9D4B', '#E07A00'];

class Dado {      /* sorteia um número de 1 a 6; */
  constructor(faces = 6) {
    this.faces = faces;
    this.ultimoValor = 1;
  }

  rolar() {
    this.ultimoValor = Math.floor(Math.random() * this.faces) + 1;
    return this.ultimoValor;
  }
}

class Carro {           /* guarda a casa atual e se move sem sair da pista */
  constructor(cor) {
    this.cor = cor;
    this.casa = 0;
  }

  // Move o carro sem deixar sair da pista (entre a largada e a chegada).
  mover(passos, chegada) {
    this.casa = Math.max(0, Math.min(chegada, this.casa + passos));
    return this.casa;
  }

  voltarLargada() {
    this.casa = 0;
  }
}

class Jogador {    // em nome, um carro e o número de vitórias
  constructor(id, nome, cor) {
    this.id = id;
    this.nome = nome;
    this.carro = new Carro(cor);
    this.vitorias = 0;
  }

  get cor() {
    return this.carro.cor;
  }

  get casa() {
    return this.carro.casa;
  }

  toJSON() {
    return {
      id: this.id,
      nome: this.nome,
      cor: this.cor,
      casa: this.casa,
      vitorias: this.vitorias
    };
  }
}

class Pista {      // que define as 24 casas e onde ficam o turbo e o óleo
  constructor(totalCasas = 24) {
    this.totalCasas = totalCasas;
    this.especiais = new Map([
      [4, { tipo: 'turbo', passos: 3, rotulo: 'Turbo' }],
      [8, { tipo: 'oleo', passos: -3, rotulo: 'Óleo' }],
      [11, { tipo: 'turbo', passos: 3, rotulo: 'Turbo' }],
      [15, { tipo: 'oleo', passos: -3, rotulo: 'Óleo' }],
      [17, { tipo: 'turbo', passos: 3, rotulo: 'Turbo' }],
      [21, { tipo: 'oleo', passos: -3, rotulo: 'Óleo' }]
    ]);
  }

  get chegada() {
    return this.totalCasas;
  }

  efeitoEm(casa) {
    return this.especiais.get(casa) || null;
  }
}

class Jogo {     // controla tudo: os jogadores, de quem é a vez, a rodada e as jogadas
  constructor(nomes, totalCasas = 24) {
    if (!Array.isArray(nomes) || nomes.length < 2 || nomes.length > CORES_JOGADORES.length) {
      throw new Error('A corrida precisa de 2 a 4 pilotos.');
    }

    this.pista = new Pista(totalCasas);
    this.dado = new Dado(6);
    this.jogadores = nomes.map((nome, indice) => new Jogador(indice, nome, CORES_JOGADORES[indice]));

    this.numeroCorrida = 1;
    this.indiceInicial = 0;
    this.indiceDaVez = 0;
    this.rodada = 1;
    this.lances = 0;
    this.encerrada = false;
    this.vencedor = null;
  }

  get jogadorDaVez() {
    return this.jogadores[this.indiceDaVez];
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
      jogaDeNovo
    };

    if (venceu) {
      jogador.vitorias += 1;
      this.encerrada = true;
      this.vencedor = jogador;
    } else if (!jogaDeNovo) {
      this.passarVez();
    }

    return jogada;
  }

  passarVez() {
    this.indiceDaVez = (this.indiceDaVez + 1) % this.jogadores.length;
    if (this.indiceDaVez === this.indiceInicial) {
      this.rodada += 1;
    }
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
    this.jogadores.forEach((jogador) => jogador.carro.voltarLargada());
  }

  classificacao() {
    return [...this.jogadores].sort((a, b) => b.casa - a.casa || a.id - b.id);
  }

  estado() {
    return {
      corrida: this.numeroCorrida,
      rodada: this.rodada,
      vez: this.jogadorDaVez.id,
      encerrada: this.encerrada,
      vencedor: this.vencedor ? this.vencedor.id : null,
      jogadores: this.jogadores.map((jogador) => jogador.toJSON())
    };
  }
}

// Permite testar o modelo no Node.js sem afetar o navegador.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Dado, Carro, Jogador, Pista, Jogo };
}
