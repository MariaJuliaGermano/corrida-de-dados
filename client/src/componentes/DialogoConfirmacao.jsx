// Substitui a caixa de confirmação nativa do navegador usada na U1.
export default function DialogoConfirmacao({ titulo, texto, rotuloConfirmar = 'Confirmar', onConfirmar, onCancelar }) {
  function aoTeclar(evento) {
    if (evento.key === 'Escape') {
      onCancelar();
    }
  }

  return (
    <div className="dialogo-fundo" onKeyDown={aoTeclar}>
      <div className="dialogo-vitoria" role="alertdialog" aria-modal="true" aria-labelledby="titulo-confirmacao">
        <div className="dialogo-corpo">
          <h2 id="titulo-confirmacao" className="titulo-confirmacao">
            {titulo}
          </h2>
          <p>{texto}</p>
          <div className="dialogo-acoes">
            <button type="button" className="botao" onClick={onConfirmar}>
              {rotuloConfirmar}
            </button>
            <button type="button" className="botao botao-contorno" onClick={onCancelar} autoFocus>
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
