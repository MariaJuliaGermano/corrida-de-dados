/* ==========================================================
   Textos da interface montados a partir do que o servidor
   mandou. Só apresentação: nenhuma regra do jogo aqui.
   ========================================================== */

export function textoDoEvento(jogada) {
  const { nome } = jogada.jogador;
  if (jogada.venceu) {
    return `${nome} tirou ${jogada.valor} e recebeu a bandeirada!`;
  }
  if (jogada.efeito?.tipo === 'turbo') {
    return `${nome} tirou ${jogada.valor}, pegou turbo e foi para a casa ${jogada.casaFinal}.`;
  }
  if (jogada.efeito?.tipo === 'oleo') {
    return `${nome} tirou ${jogada.valor}, derrapou no óleo e voltou para a casa ${jogada.casaFinal}.`;
  }
  if (jogada.jogaDeNovo) {
    return `${nome} tirou 6, foi para a casa ${jogada.casaFinal} e joga de novo.`;
  }
  return `${nome} tirou ${jogada.valor} e foi para a casa ${jogada.casaFinal}.`;
}

export function tipoDoEvento(jogada) {
  if (jogada.venceu) {
    return 'vitoria';
  }
  return jogada.efeito ? jogada.efeito.tipo : '';
}

export function descricaoEfeito(jogada) {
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

export function descricaoPosicao(casa, chegada) {
  if (casa === 0) {
    return 'Na largada';
  }
  if (casa >= chegada) {
    return 'Cruzou a chegada';
  }
  return `Casa ${casa} de ${chegada}`;
}

export function rotuloCasa(indice, pista) {
  if (indice === 0) {
    return 'L';
  }
  if (indice === pista.chegada) {
    return '';
  }
  const especial = pista.especiais.find((e) => e.casa === indice);
  if (especial) {
    return especial.passos > 0 ? `+${especial.passos}` : `−${Math.abs(especial.passos)}`;
  }
  return String(indice);
}

export const plural = (n, um, varios) => (n === 1 ? um : varios);
