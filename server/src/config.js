/* ==========================================================
   Corrida de Dados - configuração
   ----------------------------------------------------------
   ÚNICO lugar do projeto que lê process.env (contrato de deploy,
   seção 9.1 do docs/PLANO.md). Cada variável tem padrão e
   validação. Toda variável nova entra também no .env.example.
   ========================================================== */

const NIVEIS_LOG = ['debug', 'info', 'warn', 'error'];
const AMBIENTES = ['development', 'production', 'test'];

class ErroConfig extends Error {
  constructor(mensagem) {
    super(mensagem);
    this.name = 'ErroConfig';
  }
}

function texto(env, nome, padrao) {
  const valor = env[nome];
  if (valor === undefined || valor.trim() === '') {
    return padrao;
  }
  return valor.trim();
}

function inteiro(env, nome, padrao, { min, max }) {
  const bruto = texto(env, nome, String(padrao));
  if (!/^\d+$/.test(bruto)) {
    throw new ErroConfig(`${nome} precisa ser um número inteiro (recebido: "${bruto}").`);
  }
  const valor = Number(bruto);
  if (valor < min || valor > max) {
    throw new ErroConfig(`${nome} precisa estar entre ${min} e ${max} (recebido: ${valor}).`);
  }
  return valor;
}

function umDe(env, nome, padrao, opcoes) {
  const valor = texto(env, nome, padrao).toLowerCase();
  if (!opcoes.includes(valor)) {
    throw new ErroConfig(`${nome} precisa ser um de: ${opcoes.join(', ')} (recebido: "${valor}").`);
  }
  return valor;
}

// CORS_ORIGIN vazio = mesma origem (produção). Aceita uma lista separada por vírgulas.
function origensCors(env) {
  const bruto = texto(env, 'CORS_ORIGIN', '');
  if (bruto === '') {
    return [];
  }
  const origens = bruto.split(',').map((origem) => origem.trim()).filter(Boolean);
  for (const origem of origens) {
    let url;
    try {
      url = new URL(origem);
    } catch {
      throw new ErroConfig(`CORS_ORIGIN tem uma origem inválida: "${origem}".`);
    }
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origem.replace(/\/$/, '')) {
      throw new ErroConfig(`CORS_ORIGIN deve ter só protocolo, host e porta (recebido: "${origem}").`);
    }
  }
  return origens.map((origem) => origem.replace(/\/$/, ''));
}

/**
 * Lê e valida a configuração. Recebe o ambiente por parâmetro para
 * que os testes possam montar configurações sem mexer no processo.
 */
export function carregarConfig(env = process.env) {
  const nodeEnv = umDe(env, 'NODE_ENV', 'development', AMBIENTES);

  return Object.freeze({
    nodeEnv,
    producao: nodeEnv === 'production',
    port: inteiro(env, 'PORT', 3000, { min: 0, max: 65535 }),
    host: texto(env, 'HOST', '0.0.0.0'),
    corsOrigin: Object.freeze(origensCors(env)),
    logLevel: umDe(env, 'LOG_LEVEL', 'info', NIVEIS_LOG),
    tempoDesconexaoMs: inteiro(env, 'TEMPO_DESCONEXAO_MS', 20000, { min: 1000, max: 600000 }),
    tempoLimpezaSalaMs: inteiro(env, 'TEMPO_LIMPEZA_SALA_MS', 300000, { min: 1000, max: 86400000 }),
    maxSalas: inteiro(env, 'MAX_SALAS', 100, { min: 1, max: 10000 }),
    appVersion: texto(env, 'APP_VERSION', 'dev'),
  });
}

export { ErroConfig, NIVEIS_LOG };
