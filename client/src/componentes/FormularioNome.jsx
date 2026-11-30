import { useState } from 'react';

export const TAMANHO_MAX_NOME = 15;

// Campo de nome do piloto reaproveitado na página inicial e ao abrir o link de uma sala.
export function CampoNome({ id, valor, onMudar, invalido }) {
  return (
    <div className="campo-piloto">
      <label htmlFor={id}>Seu nome de piloto</label>
      <input
        type="text"
        id={id}
        value={valor}
        onChange={(evento) => onMudar(evento.target.value)}
        maxLength={TAMANHO_MAX_NOME}
        autoComplete="nickname"
        placeholder="Ex.: Ana"
        className={invalido ? 'invalido' : undefined}
        aria-invalid={invalido || undefined}
        autoFocus
      />
    </div>
  );
}

// Formulário curto para quem abriu /sala/ABCD direto pelo link.
export default function FormularioNome({ codigo, onEntrar }) {
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento) {
    evento.preventDefault();
    if (nome.trim() === '') {
      setErro('Digite o seu nome para entrar.');
      return;
    }
    setEnviando(true);
    const resposta = await onEntrar(nome);
    setEnviando(false);
    if (!resposta.ok) {
      setErro(resposta.erro);
    }
  }

  return (
    <main className="conteudo conteudo-unico">
      <section className="cartao configuracao" aria-labelledby="titulo-entrar">
        <h2 id="titulo-entrar">Entrar na sala {codigo}</h2>
        <form onSubmit={enviar} noValidate>
          <CampoNome id="nome-sala" valor={nome} onMudar={setNome} invalido={Boolean(erro)} />
          <p className="erro" role="alert">
            {erro}
          </p>
          <button type="submit" className="botao botao-largada" disabled={enviando}>
            Entrar no grid
          </button>
        </form>
      </section>
    </main>
  );
}
