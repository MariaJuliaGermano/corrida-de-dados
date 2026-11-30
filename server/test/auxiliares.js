// Ferramentas dos testes: relógio e temporizador falsos (tempo controlado pelo teste).

export function criarRelogio(inicio = 1_000_000) {
  let agora = inicio;
  const timers = new Set();

  const temporizador = {
    setTimeout(funcao, ms) {
      const timer = { quando: agora + ms, funcao };
      timers.add(timer);
      return timer;
    },
    clearTimeout(timer) {
      timers.delete(timer);
    },
  };

  function avancar(ms) {
    const alvo = agora + ms;
    for (;;) {
      const proximo = [...timers].filter((t) => t.quando <= alvo).sort((a, b) => a.quando - b.quando)[0];
      if (!proximo) {
        break;
      }
      timers.delete(proximo);
      agora = proximo.quando;
      proximo.funcao();
    }
    agora = alvo;
  }

  return { agora: () => agora, temporizador, avancar, pendentes: () => timers.size };
}

export const loggerMudo = { debug() {}, info() {}, warn() {}, error() {} };

export const TEMPOS_ZERO = Object.freeze({ dadoMs: 0, passoMs: 0, efeitoMs: 0, folgaMs: 0 });
