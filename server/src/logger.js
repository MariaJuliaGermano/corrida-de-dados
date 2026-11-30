/* ==========================================================
   Corrida de Dados - logs
   ----------------------------------------------------------
   Uma linha JSON por evento em stdout (info/debug) ou stderr
   (warn/error). Nada vai para arquivo. Campos com nome de
   segredo (token, senha...) são mascarados antes de escrever.
   ========================================================== */

const PESOS = { debug: 10, info: 20, warn: 30, error: 40 };
const CAMPOS_SECRETOS = /token|senha|password|secret|segredo|authorization|cookie/i;

function limpar(valor, profundidade = 0) {
  if (valor instanceof Error) {
    return { nome: valor.name, mensagem: valor.message };
  }
  if (valor === null || typeof valor !== 'object' || profundidade > 4) {
    return valor;
  }
  if (Array.isArray(valor)) {
    return valor.map((item) => limpar(item, profundidade + 1));
  }
  const saida = {};
  for (const [chave, item] of Object.entries(valor)) {
    saida[chave] = CAMPOS_SECRETOS.test(chave) ? '[oculto]' : limpar(item, profundidade + 1);
  }
  return saida;
}

export function criarLogger(nivel = 'info', saidas = { out: process.stdout, err: process.stderr }) {
  const minimo = PESOS[nivel] ?? PESOS.info;

  function escrever(nivelLinha, evento, dados = {}) {
    if (PESOS[nivelLinha] < minimo) {
      return;
    }
    const linha = JSON.stringify({
      hora: new Date().toISOString(),
      nivel: nivelLinha,
      evento,
      ...limpar(dados),
    });
    const destino = PESOS[nivelLinha] >= PESOS.warn ? saidas.err : saidas.out;
    destino.write(`${linha}\n`);
  }

  return {
    debug: (evento, dados) => escrever('debug', evento, dados),
    info: (evento, dados) => escrever('info', evento, dados),
    warn: (evento, dados) => escrever('warn', evento, dados),
    error: (evento, dados) => escrever('error', evento, dados),
  };
}
