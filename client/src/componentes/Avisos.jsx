// Avisos do servidor ("Bruno desconectou", "vez pulada") e erros das jogadas.
export default function Avisos({ avisos, onFechar }) {
  return (
    <div className="avisos" role="status" aria-live="polite">
      {avisos.map((aviso) => (
        <div key={aviso.id} className={`aviso aviso-${aviso.tipo}`}>
          <span>{aviso.mensagem}</span>
          <button type="button" className="aviso-fechar" aria-label="Fechar aviso" onClick={() => onFechar(aviso.id)}>
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
