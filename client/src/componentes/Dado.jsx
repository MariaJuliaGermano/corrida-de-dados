// Posição dos pontos do dado na grade 3x3 (índices 0 a 8), igual à U1.
const FACES_DADO = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

export default function Dado({ valor, rolando }) {
  const visiveis = FACES_DADO[valor] ?? FACES_DADO[1];
  return (
    <div className={rolando ? 'dado rolando' : 'dado'} role="img" aria-label={`Dado mostrando ${valor}`}>
      {Array.from({ length: 9 }, (_, indice) => (
        <span key={indice} className={visiveis.includes(indice) ? 'pip visivel' : 'pip'} />
      ))}
    </div>
  );
}
