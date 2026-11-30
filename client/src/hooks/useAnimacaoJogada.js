/* ==========================================================
   useAnimacaoJogada
   ----------------------------------------------------------
   Recebe o que o servidor manda e decide o que aparece na tela:
     - jogo:estado → aplica direto (início, reconexão, nova corrida);
     - jogo:jogada → anima o dado e o carro casa a casa e só depois
       aplica o estado que veio junto (decisão D8 do plano).
   Os eventos entram numa fila: uma jogada nunca atropela outra.
   Tudo é estado do React (sem DOM e sem refs). As faces
   aleatórias do dado durante a animação são só visuais.
   ========================================================== */

import { useCallback, useEffect, useState } from 'react';

const TEMPOS_PADRAO = { dadoMs: 600, passoMs: 170, efeitoMs: 400 };
const INTERVALO_FACE_MS = 70;

const VISUAL_INICIAL = {
  dadoFace: 1,
  dadoRolando: false,
  posicoes: {}, // jogadorId → casa exibida durante a animação
  emMovimento: null, // jogadorId do carro andando
  efeitos: {}, // jogadorId → 'turbinando' | 'derrapando'
  mensagem: '',
  animando: false,
};

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));
const faceAleatoria = () => Math.floor(Math.random() * 6) + 1;

function mensagemFinal(jogada) {
  const { nome } = jogada.jogador;
  if (jogada.venceu) {
    return `${nome} venceu a corrida ${jogada.corrida}!`;
  }
  if (jogada.jogaDeNovo) {
    return `${nome} tirou 6 e joga de novo!`;
  }
  return null;
}

export function useAnimacaoJogada() {
  const [estado, setEstado] = useState(null);
  const [visual, setVisual] = useState(VISUAL_INICIAL);
  const [vitoria, setVitoria] = useState(null);
  // Controle da fila. É um objeto guardado no estado (não aponta para elemento).
  const [controle] = useState(() => ({ fila: [], processando: false, ativo: true, corrida: null }));

  useEffect(() => {
    controle.ativo = true;
    return () => {
      controle.ativo = false;
      controle.fila = [];
    };
  }, [controle]);

  const aplicarEstado = useCallback(
    (novo, mensagem) => {
      if (controle.corrida !== novo.corrida) {
        // Corrida nova (ou primeira carga): limpa a mensagem e mostra o último dado da corrida.
        controle.corrida = novo.corrida;
        setVitoria(null);
        setVisual({ ...VISUAL_INICIAL, dadoFace: novo.historico.at(-1)?.valor ?? 1, mensagem: mensagem ?? '' });
      } else {
        setVisual((v) => ({
          ...v,
          posicoes: {},
          efeitos: {},
          emMovimento: null,
          dadoRolando: false,
          animando: false,
          mensagem: mensagem ?? v.mensagem,
        }));
      }
      setEstado(novo);
    },
    [controle],
  );

  const animarJogada = useCallback(
    async (jogada, novoEstado) => {
      const { id, nome } = jogada.jogador;
      const tempos = { ...TEMPOS_PADRAO, ...jogada.animacao };
      const vivo = () => controle.ativo;

      // 1. Dado chacoalhando com faces aleatórias.
      setVisual((v) => ({ ...v, animando: true, dadoRolando: true, mensagem: `${nome} está rolando o dado…` }));
      const fim = Date.now() + tempos.dadoMs;
      while (Date.now() < fim) {
        setVisual((v) => ({ ...v, dadoFace: faceAleatoria() }));
        await esperar(INTERVALO_FACE_MS);
        if (!vivo()) {
          return;
        }
      }
      setVisual((v) => ({ ...v, dadoRolando: false, dadoFace: jogada.valor, mensagem: `${nome} tirou ${jogada.valor}.` }));

      // 2. Carro andando casa a casa.
      async function mover(de, ate) {
        const sentido = ate > de ? 1 : -1;
        for (let casa = de + sentido; sentido > 0 ? casa <= ate : casa >= ate; casa += sentido) {
          setVisual((v) => ({ ...v, emMovimento: id, posicoes: { ...v.posicoes, [id]: casa } }));
          await esperar(tempos.passoMs);
          if (!vivo()) {
            return;
          }
        }
        setVisual((v) => ({ ...v, emMovimento: null }));
      }

      await mover(jogada.casaInicial, jogada.casaAposDado);

      // 3. Turbo ou óleo.
      if (jogada.efeito && vivo()) {
        const turbo = jogada.efeito.tipo === 'turbo';
        const passos = Math.abs(jogada.efeito.passos);
        setVisual((v) => ({
          ...v,
          efeitos: { [id]: turbo ? 'turbinando' : 'derrapando' },
          mensagem: turbo
            ? `Turbo! ${nome} avança mais ${passos} casas.`
            : `Óleo na pista! ${nome} derrapa e volta ${passos} casas.`,
        }));
        await esperar(tempos.efeitoMs);
        await mover(jogada.casaAposDado, jogada.casaFinal);
      }

      if (!vivo()) {
        return;
      }

      // 4. Agora sim: placar, tabela e listas com o estado do servidor.
      aplicarEstado(novoEstado, mensagemFinal(jogada));
      if (jogada.venceu) {
        const vencedor = novoEstado.jogadores.find((j) => j.id === id);
        setVitoria({ nome, cor: jogada.jogador.cor, rodada: jogada.rodada, vitorias: vencedor?.vitorias ?? 1 });
      }
    },
    [controle, aplicarEstado],
  );

  const processar = useCallback(async () => {
    if (controle.processando) {
      return;
    }
    controle.processando = true;
    while (controle.ativo && controle.fila.length > 0) {
      const item = controle.fila.shift();
      // Se chegou mais coisa enquanto esta esperava (aba em segundo plano, por
      // exemplo), pula a animação para alcançar o servidor.
      if (item.tipo === 'estado' || controle.fila.length > 0) {
        aplicarEstado(item.estado, item.tipo === 'jogada' ? textoCurto(item.jogada) : undefined);
      } else {
        await animarJogada(item.jogada, item.estado);
      }
    }
    controle.processando = false;
  }, [controle, aplicarEstado, animarJogada]);

  const receberEstado = useCallback(
    (novo) => {
      controle.fila.push({ tipo: 'estado', estado: novo });
      processar();
    },
    [controle, processar],
  );

  const receberJogada = useCallback(
    ({ jogada, estado: novo }) => {
      controle.fila.push({ tipo: 'jogada', jogada, estado: novo });
      processar();
    },
    [controle, processar],
  );

  const fecharVitoria = useCallback(() => setVitoria(null), []);

  return { estado, visual, vitoria, fecharVitoria, receberEstado, receberJogada };
}

function textoCurto(jogada) {
  return mensagemFinal(jogada) ?? `${jogada.jogador.nome} tirou ${jogada.valor}.`;
}
