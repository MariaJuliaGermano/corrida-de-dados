'use strict';

/* ==========================================================
   Corrida de Dados - interface da página do jogo
   Lê os nomes da URL, cria o objeto Jogo (modelo.js) e liga
   o modelo ao DOM: animações, placar, tabela, listas e eventos.
   ========================================================== */

const parametrosUrl = new URLSearchParams(window.location.search);
const nomesRecebidos = parametrosUrl
  .getAll('jogador')
  .map((nome) => nome.trim())
  .filter((nome) => nome.length > 0)
  .slice(0, 4);

if (nomesRecebidos.length < 2) {
  // Sem nomes válidos não há corrida: volta para a configuração.
  window.location.replace('index.html');
} else {
  iniciarInterface(nomesRecebidos);
}

function iniciarInterface(nomes) {
  const jogo = new Jogo(nomes);

  const movimentoReduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TEMPO_PASSO = movimentoReduzido ? 0 : 170;
  const TEMPO_DADO = movimentoReduzido ? 0 : 600;
  const TEMPO_EFEITO = movimentoReduzido ? 0 : 400;
  const MAX_LINHAS_HISTORICO = 12;
  const MAX_EVENTOS = 6;

  // Posição dos pontos do dado na grade 3x3 (índices 0 a 8).
  const FACES_DADO = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8]
  };

  const el = {
    pista: document.getElementById('pista'),
    infoCorrida: document.getElementById('info-corrida'),
    vez: document.getElementById('vez'),
    dado: document.getElementById('dado'),
    btnRolar: document.getElementById('btn-rolar'),
    mensagem: document.getElementById('mensagem'),
    eventos: document.getElementById('eventos'),
    placar: document.getElementById('placar'),
    classificacao: document.getElementById('classificacao'),
    corpoHistorico: document.getElementById('corpo-historico'),
    btnLimparHistorico: document.getElementById('btn-limpar-historico'),
    btnNovaCorrida: document.getElementById('btn-nova-corrida'),
    linkTrocar: document.getElementById('link-trocar'),
    dialogo: document.getElementById('dialogo-vitoria'),
    tituloVitoria: document.getElementById('titulo-vitoria'),
    textoVitoria: document.getElementById('texto-vitoria'),
    btnRevanche: document.getElementById('btn-revanche'),
    btnFecharDialogo: document.getElementById('btn-fechar-dialogo')
  };

  const pips = Array.from(el.dado.querySelectorAll('.pip'));
  const carros = new Map();
  const faixas = new Map();
  const cartoes = new Map();
  let ocupado = false;

  const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

  function criar(tag, classes, texto) {
    const elemento = document.createElement(tag);
    if (classes) {
      elemento.className = classes;
    }
    if (texto !== undefined) {
      elemento.textContent = texto;
    }
    return elemento;
  }

  /* ---------- Pista e carros ---------- */

  function criarFiguraCarro(cor) {
    const figura = criar('div', 'carro-figura');
    figura.style.setProperty('--cor-carro', cor);
    ['cabine', 'lataria', 'roda roda-tras', 'roda roda-frente'].forEach((parte) => {
      figura.appendChild(criar('span', parte));
    });
    return figura;
  }

  function rotuloCasa(indice) {
    if (indice === 0) {
      return 'L';
    }
    if (indice === jogo.pista.chegada) {
      return '';
    }
    const especial = jogo.pista.efeitoEm(indice);
    if (especial) {
      return especial.passos > 0 ? `+${especial.passos}` : `−${Math.abs(especial.passos)}`;
    }
    return String(indice);
  }

  function montarPista() {
    const totalCasas = jogo.pista.chegada + 1;
    el.pista.style.setProperty('--total', totalCasas);
    el.pista.replaceChildren();

    jogo.jogadores.forEach((jogador) => {
      const faixa = criar('div', 'faixa');
      faixa.style.setProperty('--cor-carro', jogador.cor);

      const nome = criar('span', 'faixa-nome', jogador.nome);
      nome.title = jogador.nome;

      const trilho = criar('div', 'trilho');
      const casas = criar('div', 'casas');

      for (let i = 0; i < totalCasas; i++) {
        const casa = criar('div', 'casa', rotuloCasa(i));
        const especial = jogo.pista.efeitoEm(i);
        if (i === 0) {
          casa.classList.add('largada');
        } else if (i === jogo.pista.chegada) {
          casa.classList.add('chegada');
        } else if (especial) {
          casa.classList.add(especial.tipo);
        }
        casas.appendChild(casa);
      }

      const carro = criar('div', 'carro');
      carro.appendChild(criarFiguraCarro(jogador.cor));

      trilho.append(casas, carro);
      faixa.append(nome, trilho);
      el.pista.appendChild(faixa);

      carros.set(jogador.id, carro);
      faixas.set(jogador.id, faixa);
      posicionarCarro(jogador.id, jogador.casa);
    });
  }

  // Atualiza a propriedade left do carro para o centro da casa indicada.
  function posicionarCarro(id, casa) {
    const totalCasas = jogo.pista.chegada + 1;
    carros.get(id).style.left = `${((casa + 0.5) / totalCasas) * 100}%`;
  }

  async function animarCarro(id, de, ate) {
    const carro = carros.get(id);
    const sentido = ate > de ? 1 : -1;
    carro.classList.add('em-movimento');
    for (let casa = de + sentido; sentido > 0 ? casa <= ate : casa >= ate; casa += sentido) {
      posicionarCarro(id, casa);
      await esperar(TEMPO_PASSO);
    }
    carro.classList.remove('em-movimento');
  }

  /* ---------- Dado ---------- */

  function mostrarFace(valor) {
    pips.forEach((pip, indice) => {
      pip.classList.toggle('visivel', FACES_DADO[valor].includes(indice));
    });
    el.dado.setAttribute('aria-label', `Dado mostrando ${valor}`);
  }

  async function animarDado(valorFinal) {
    el.dado.classList.add('rolando');
    const fim = Date.now() + TEMPO_DADO;
    while (Date.now() < fim) {
      mostrarFace(Math.floor(Math.random() * 6) + 1);
      await esperar(70);
    }
    el.dado.classList.remove('rolando');
    mostrarFace(valorFinal);
  }

  /* ---------- Vez do jogador (estilos dinâmicos) ---------- */

  function atualizarVez() {
    const daVez = jogo.jogadorDaVez;
    document.documentElement.style.setProperty('--cor-vez', jogo.encerrada ? 'var(--asfalto)' : daVez.cor);

    el.vez.textContent = jogo.encerrada ? 'Bandeirada!' : `Vez de ${daVez.nome}`;
    el.infoCorrida.textContent = `Corrida ${jogo.numeroCorrida}, rodada ${jogo.rodada}`;
    el.btnRolar.disabled = ocupado || jogo.encerrada;

    cartoes.forEach((cartao, id) => {
      cartao.classList.toggle('vez', !jogo.encerrada && id === daVez.id);
    });
    faixas.forEach((faixa, id) => {
      faixa.classList.toggle('vez', !jogo.encerrada && id === daVez.id);
    });
  }

  /* ---------- Placar ---------- */

  function montarPlacar() {
    el.placar.replaceChildren();
    jogo.jogadores.forEach((jogador) => {
      const cartao = criar('div', 'cartao-jogador');
      cartao.style.setProperty('--cor-carro', jogador.cor);

      const info = criar('div', 'cartao-info');
      info.append(criar('span', 'nome', jogador.nome), criar('span', 'detalhe'));

      cartao.append(info, criar('span', 'pontos'));
      el.placar.appendChild(cartao);
      cartoes.set(jogador.id, cartao);
    });
    atualizarPlacar();
  }

  function descricaoPosicao(casa) {
    if (casa === 0) {
      return 'Na largada';
    }
    if (casa >= jogo.pista.chegada) {
      return 'Cruzou a chegada';
    }
    return `Casa ${casa} de ${jogo.pista.chegada}`;
  }

  function atualizarPlacar() {
    jogo.jogadores.forEach((jogador) => {
      const cartao = cartoes.get(jogador.id);
      cartao.querySelector('.detalhe').textContent = descricaoPosicao(jogador.casa);
      cartao.querySelector('.pontos').replaceChildren(
        document.createTextNode(String(jogador.vitorias)),
        criar('small', null, jogador.vitorias === 1 ? 'vitória' : 'vitórias')
      );
    });
  }

  /* ---------- Classificação (OL dinâmica) ---------- */

  function atualizarClassificacao() {
    el.classificacao.replaceChildren();
    jogo.classificacao().forEach((jogador) => {
      const item = criar('li');
      item.style.setProperty('--cor-carro', jogador.cor);
      item.append(
        criar('span', 'marcador'),
        criar('span', 'nome', jogador.nome),
        criar('span', 'casa-info', `casa ${jogador.casa}`)
      );
      el.classificacao.appendChild(item);
    });
  }

  /* ---------- Últimos lances (UL dinâmica) ---------- */

  function registrarEvento(texto, tipo, cor) {
    const item = criar('li', tipo ? `evento-${tipo}` : '', texto);
    item.style.setProperty('--cor-evento', cor);
    el.eventos.prepend(item);
    while (el.eventos.children.length > MAX_EVENTOS) {
      el.eventos.lastElementChild.remove();
    }
  }

  function textoDoEvento(jogada) {
    const { nome } = jogada.jogador;
    if (jogada.venceu) {
      return `${nome} tirou ${jogada.valor} e recebeu a bandeirada!`;
    }
    if (jogada.efeito && jogada.efeito.tipo === 'turbo') {
      return `${nome} tirou ${jogada.valor}, pegou turbo e foi para a casa ${jogada.casaFinal}.`;
    }
    if (jogada.efeito && jogada.efeito.tipo === 'oleo') {
      return `${nome} tirou ${jogada.valor}, derrapou no óleo e voltou para a casa ${jogada.casaFinal}.`;
    }
    if (jogada.jogaDeNovo) {
      return `${nome} tirou 6, foi para a casa ${jogada.casaFinal} e joga de novo.`;
    }
    return `${nome} tirou ${jogada.valor} e foi para a casa ${jogada.casaFinal}.`;
  }

  function tipoDoEvento(jogada) {
    if (jogada.venceu) {
      return 'vitoria';
    }
    return jogada.efeito ? jogada.efeito.tipo : '';
  }

  /* ---------- Histórico (TABLE dinâmica) ---------- */

  function descricaoEfeito(jogada) {
    const partes = [];
    if (jogada.efeito) {
      const sinal = jogada.efeito.passos > 0 ? '+' : '−';
      partes.push(`${jogada.efeito.rotulo} ${sinal}${Math.abs(jogada.efeito.passos)}`);
    }
    if (jogada.jogaDeNovo) {
      partes.push('Joga de novo');
    }
    if (jogada.venceu) {
      partes.push('Bandeirada');
    }
    return partes.length > 0 ? partes.join(', ') : '—';
  }

  function mostrarHistoricoVazioSeNecessario() {
    if (el.corpoHistorico.rows.length > 0) {
      return;
    }
    const linha = el.corpoHistorico.insertRow();
    linha.className = 'linha-vazia';
    const celula = linha.insertCell();
    celula.colSpan = 7;
    celula.textContent = 'Nenhuma jogada ainda. Role o dado para começar.';
  }

  function removerLinhaVazia() {
    const vazia = el.corpoHistorico.querySelector('.linha-vazia');
    if (vazia) {
      vazia.remove();
    }
  }

  function registrarHistorico(jogada) {
    removerLinhaVazia();

    const linha = el.corpoHistorico.insertRow(0);
    linha.className = 'linha-nova';

    linha.insertCell().textContent = jogada.numero;
    linha.insertCell().textContent = jogada.rodada;

    const celulaPiloto = linha.insertCell();
    celulaPiloto.className = 'celula-piloto';
    celulaPiloto.style.setProperty('--cor-carro', jogada.jogador.cor);
    celulaPiloto.append(criar('span', 'marcador'), document.createTextNode(jogada.jogador.nome));

    linha.insertCell().textContent = jogada.valor;
    linha.insertCell().textContent = `${jogada.casaInicial} → ${jogada.casaFinal}`;
    linha.insertCell().textContent = descricaoEfeito(jogada);

    const celulaAcao = linha.insertCell();
    celulaAcao.className = 'celula-acao';
    const botaoRemover = criar('button', 'botao-remover', 'Remover');
    botaoRemover.type = 'button';
    botaoRemover.dataset.acao = 'remover';
    botaoRemover.setAttribute('aria-label', `Remover lance ${jogada.numero} do histórico`);
    celulaAcao.appendChild(botaoRemover);

    while (el.corpoHistorico.rows.length > MAX_LINHAS_HISTORICO) {
      el.corpoHistorico.deleteRow(-1);
    }
  }

  function limparHistorico() {
    el.corpoHistorico.replaceChildren();
    mostrarHistoricoVazioSeNecessario();
  }

  /* ---------- Jogada ---------- */

  async function rolarDado() {
    if (ocupado || jogo.encerrada) {
      return;
    }

    ocupado = true;
    el.btnRolar.disabled = true;

    let jogada;
    try {
      jogada = jogo.jogar(jogo.jogadorDaVez.id);
    } catch (erro) {
      el.mensagem.textContent = erro.message;
      ocupado = false;
      atualizarVez();
      return;
    }

    const { id, nome, cor } = jogada.jogador;

    el.mensagem.textContent = `${nome} está rolando o dado…`;
    await animarDado(jogada.valor);
    el.mensagem.textContent = `${nome} tirou ${jogada.valor}.`;

    await animarCarro(id, jogada.casaInicial, jogada.casaAposDado);

    if (jogada.efeito) {
      const carro = carros.get(id);
      const classe = jogada.efeito.tipo === 'turbo' ? 'turbinando' : 'derrapando';
      const passos = Math.abs(jogada.efeito.passos);
      el.mensagem.textContent = jogada.efeito.tipo === 'turbo'
        ? `Turbo! ${nome} avança mais ${passos} casas.`
        : `Óleo na pista! ${nome} derrapa e volta ${passos} casas.`;

      carro.classList.add(classe);
      await esperar(TEMPO_EFEITO);
      await animarCarro(id, jogada.casaAposDado, jogada.casaFinal);
      carro.classList.remove(classe);
    }

    registrarHistorico(jogada);
    registrarEvento(textoDoEvento(jogada), tipoDoEvento(jogada), cor);
    atualizarPlacar();
    atualizarClassificacao();

    if (jogada.jogaDeNovo) {
      el.mensagem.textContent = `${nome} tirou 6 e joga de novo!`;
    }
    if (jogada.venceu) {
      el.mensagem.textContent = `${nome} venceu a corrida ${jogada.corrida}!`;
    }

    ocupado = false;
    atualizarVez();

    if (jogada.venceu) {
      mostrarVitoria(id, jogada.rodada);
    }
  }

  function mostrarVitoria(idVencedor, rodada) {
    const vencedor = jogo.jogadores[idVencedor];
    el.dialogo.style.setProperty('--cor-vencedor', vencedor.cor);
    el.tituloVitoria.textContent = `${vencedor.nome} venceu!`;
    const plural = vencedor.vitorias === 1 ? 'vitória' : 'vitórias';
    el.textoVitoria.textContent =
      `Cruzou a linha de chegada na rodada ${rodada} e agora soma ${vencedor.vitorias} ${plural} no placar.`;
    el.dialogo.showModal();
  }

  function comecarNovaCorrida() {
    jogo.novaCorrida();
    jogo.jogadores.forEach((jogador) => posicionarCarro(jogador.id, jogador.casa));

    limparHistorico();
    el.eventos.replaceChildren();
    registrarEvento(
      `Corrida ${jogo.numeroCorrida} começou. ${jogo.jogadorDaVez.nome} larga primeiro.`,
      '',
      jogo.jogadorDaVez.cor
    );

    mostrarFace(1);
    el.mensagem.textContent = '';
    atualizarPlacar();
    atualizarClassificacao();
    atualizarVez();
  }

  /* ---------- Eventos de tela ---------- */

  el.btnRolar.addEventListener('click', rolarDado);

  document.addEventListener('keydown', (evento) => {
    if (evento.code !== 'Space' || evento.repeat || el.dialogo.open) {
      return;
    }
    // Em botões, links e campos a barra de espaço já tem função própria.
    if (evento.target.closest('button, a, input, select, textarea')) {
      return;
    }
    evento.preventDefault();
    rolarDado();
  });

  el.corpoHistorico.addEventListener('click', (evento) => {
    const botao = evento.target.closest('button[data-acao="remover"]');
    if (!botao) {
      return;
    }
    botao.closest('tr').remove();
    mostrarHistoricoVazioSeNecessario();
  });

  el.btnLimparHistorico.addEventListener('click', limparHistorico);

  el.btnNovaCorrida.addEventListener('click', () => {
    if (ocupado) {
      return;
    }
    const emAndamento = jogo.lances > 0 && !jogo.encerrada;
    if (emAndamento && !window.confirm('A corrida atual será abandonada. Começar uma nova?')) {
      return;
    }
    comecarNovaCorrida();
  });

  el.btnRevanche.addEventListener('click', () => {
    el.dialogo.close();
    comecarNovaCorrida();
  });

  el.btnFecharDialogo.addEventListener('click', () => {
    el.dialogo.close();
  });

  /* ---------- Início ---------- */

  const parametrosTroca = new URLSearchParams();
  nomes.forEach((nome) => parametrosTroca.append('jogador', nome));
  el.linkTrocar.href = `index.html?${parametrosTroca.toString()}`;

  document.title = `${nomes.join(' x ')} | Corrida de Dados`;

  montarPista();
  montarPlacar();
  atualizarClassificacao();
  mostrarFace(1);
  mostrarHistoricoVazioSeNecessario();
  registrarEvento(`Corrida 1 começou. ${jogo.jogadorDaVez.nome} larga primeiro.`, '', jogo.jogadorDaVez.cor);
  atualizarVez();
}
