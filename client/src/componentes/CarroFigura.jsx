// Carro desenhado só com CSS (mesma figura da U1, em .carro-figura no base.css).
export default function CarroFigura({ className = '', cor }) {
  return (
    <div
      className={`carro-figura ${className}`.trim()}
      style={cor ? { '--cor-carro': cor } : undefined}
      aria-hidden="true"
    >
      <span className="cabine" />
      <span className="lataria" />
      <span className="roda roda-tras" />
      <span className="roda roda-frente" />
    </div>
  );
}
