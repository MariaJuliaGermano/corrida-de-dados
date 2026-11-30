import CarroFigura from './CarroFigura.jsx';

// O carro fica no centro da casa: "left" vem do estado, e a transição do CSS faz o movimento.
export default function Carro({ cor, casa, totalCasas, emMovimento, efeito }) {
  const classes = ['carro', emMovimento && 'em-movimento', efeito].filter(Boolean).join(' ');
  return (
    <div className={classes} style={{ left: `${((casa + 0.5) / totalCasas) * 100}%` }}>
      <CarroFigura cor={cor} />
    </div>
  );
}
