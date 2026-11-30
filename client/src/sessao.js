/* ==========================================================
   Sessão do jogador em cada sala: { jogadorId, token }.
   Fica no sessionStorage (API de armazenamento, não é DOM),
   que é separado por aba: dá para testar 2 jogadores com 2 abas.
   ========================================================== */

const chave = (codigo) => `corrida:sessao:${codigo}`;

export function lerSessao(codigo) {
  try {
    const bruto = sessionStorage.getItem(chave(codigo));
    const sessao = bruto ? JSON.parse(bruto) : null;
    return sessao && typeof sessao.token === 'string' ? sessao : null;
  } catch {
    return null;
  }
}

export function salvarSessao(codigo, { jogadorId, token }) {
  try {
    sessionStorage.setItem(chave(codigo), JSON.stringify({ jogadorId, token }));
  } catch {
    // Sem armazenamento (modo privado restrito): a sessão vale só enquanto a página estiver aberta.
  }
}

export function apagarSessao(codigo) {
  try {
    sessionStorage.removeItem(chave(codigo));
  } catch {
    // nada a fazer
  }
}
