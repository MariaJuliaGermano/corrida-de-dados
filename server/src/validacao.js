/* ==========================================================
   Corrida de Dados - validações do servidor
   ----------------------------------------------------------
   O servidor não confia no cliente. Tudo o que chega pelo
   socket passa por aqui: nome, código, token, vez, bloqueio
   da animação e permissão de anfitrião.
   ErroJogo é um erro "esperado": a mensagem vai para o jogador.
   ========================================================== */

export const TAMANHO_MAX_NOME = 15;
export const LETRAS_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sem I e O, que confundem com 1 e 0
const PADRAO_CODIGO = new RegExp(`^[${LETRAS_CODIGO}]{4}$`);
const PADRAO_TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Letras (com acento), números, espaço e alguns sinais simples.
const PADRAO_NOME = /^[\p{L}\p{N} .'_-]+$/u;

export class ErroJogo extends Error {
  constructor(mensagem) {
    super(mensagem);
    this.name = 'ErroJogo';
  }
}

export function validarDados(dados) {
  if (dados === undefined || dados === null) {
    return {};
  }
  if (typeof dados !== 'object' || Array.isArray(dados)) {
    throw new ErroJogo('Dados inválidos.');
  }
  return dados;
}

export function validarNome(bruto) {
  if (typeof bruto !== 'string') {
    throw new ErroJogo('Digite o nome do piloto.');
  }
  const nome = bruto.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (nome.length === 0) {
    throw new ErroJogo('Digite o nome do piloto.');
  }
  if (nome.length > TAMANHO_MAX_NOME) {
    throw new ErroJogo(`O nome pode ter no máximo ${TAMANHO_MAX_NOME} caracteres.`);
  }
  if (!PADRAO_NOME.test(nome)) {
    throw new ErroJogo('Use só letras, números e espaços no nome.');
  }
  return nome;
}

export function validarCodigo(bruto) {
  const codigo = typeof bruto === 'string' ? bruto.trim().toUpperCase() : '';
  if (!PADRAO_CODIGO.test(codigo)) {
    throw new ErroJogo('Código de sala inválido. Ele tem 4 letras, ex.: KXPT.');
  }
  return codigo;
}

export function validarToken(bruto) {
  if (typeof bruto !== 'string' || !PADRAO_TOKEN.test(bruto)) {
    throw new ErroJogo('Sessão inválida. Entre na sala de novo.');
  }
  return bruto;
}

export function exigirAnfitriao(sala, jogadorId) {
  if (sala.anfitriao !== jogadorId) {
    throw new ErroJogo('Só o anfitrião da sala pode fazer isso.');
  }
}

export function exigirVez(jogo, jogadorId) {
  const daVez = jogo.jogadorDaVez;
  if (daVez.id !== jogadorId) {
    throw new ErroJogo(`Não é a sua vez. Agora é a vez de ${daVez.nome}.`);
  }
}

export function exigirForaDoBloqueio(bloqueadoAte, agora) {
  if (agora < bloqueadoAte) {
    throw new ErroJogo('Aguarde a jogada anterior terminar.');
  }
}
