/* ==========================================================
   SalaContext: tudo o que a página da sala precisa saber.
   - escuta o servidor (sala:atualizada, jogo:estado, jogo:jogada,
     jogo:aviso, sala:substituida);
   - (re)conecta com o token guardado ao abrir a página e sempre
     que a conexão volta;
   - expõe as intenções: entrar, iniciar, rolar, nova corrida, sair.
   O cliente nunca decide nada do jogo: só pede e desenha.
   ========================================================== */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { socket } from '../socket.js';
import { emitir } from '../emitir.js';
import { apagarSessao, lerSessao, salvarSessao } from '../sessao.js';
import { useConexao } from '../hooks/useConexao.js';
import { useAnimacaoJogada } from '../hooks/useAnimacaoJogada.js';

const SalaContexto = createContext(null);
const TEMPO_AVISO_MS = 6000;
let proximoIdAviso = 1;

export function SalaProvider({ codigo, children }) {
  const conexao = useConexao();
  const [sessao, setSessao] = useState(() => lerSessao(codigo));
  // 'identificar' (precisa de nome) | 'conectando' | 'pronto' | 'perdida' | 'substituida'
  const [fase, setFase] = useState(() => (lerSessao(codigo) ? 'conectando' : 'identificar'));
  const [erroFase, setErroFase] = useState('');
  const [resumo, setResumo] = useState(null);
  const [avisos, setAvisos] = useState([]);
  const animacao = useAnimacaoJogada();
  const { receberEstado, receberJogada } = animacao;

  const removerAviso = useCallback((id) => {
    setAvisos((lista) => lista.filter((aviso) => aviso.id !== id));
  }, []);

  const avisar = useCallback(
    (mensagem, tipo = 'info') => {
      const id = proximoIdAviso++;
      setAvisos((lista) => [...lista.slice(-3), { id, mensagem, tipo }]);
      setTimeout(() => removerAviso(id), TEMPO_AVISO_MS);
    },
    [removerAviso],
  );

  // Eventos que o servidor manda para todos da sala.
  useEffect(() => {
    const aoAtualizar = (novo) => {
      if (novo.codigo === codigo) {
        setResumo(novo);
      }
    };
    const aoAviso = ({ mensagem }) => avisar(mensagem);
    const aoSubstituida = () => setFase('substituida');

    socket.on('sala:atualizada', aoAtualizar);
    socket.on('jogo:estado', receberEstado);
    socket.on('jogo:jogada', receberJogada);
    socket.on('jogo:aviso', aoAviso);
    socket.on('sala:substituida', aoSubstituida);
    return () => {
      socket.off('sala:atualizada', aoAtualizar);
      socket.off('jogo:estado', receberEstado);
      socket.off('jogo:jogada', receberJogada);
      socket.off('jogo:aviso', aoAviso);
      socket.off('sala:substituida', aoSubstituida);
    };
  }, [codigo, avisar, receberEstado, receberJogada]);

  // (Re)conexão com o token: ao abrir a página e toda vez que o socket reconecta.
  useEffect(() => {
    if (!sessao) {
      return undefined;
    }
    let ativo = true;

    async function reconectar() {
      const resposta = await emitir('sala:reconectar', { codigo, token: sessao.token });
      if (!ativo) {
        return;
      }
      if (resposta.ok) {
        setFase('pronto');
      } else if (socket.connected) {
        apagarSessao(codigo);
        setSessao(null);
        setErroFase(resposta.erro);
        setFase('perdida');
      }
    }

    if (socket.connected) {
      reconectar();
    }
    socket.on('connect', reconectar);
    return () => {
      ativo = false;
      socket.off('connect', reconectar);
    };
  }, [codigo, sessao]);

  const entrar = useCallback(
    async (nome) => {
      const resposta = await emitir('sala:entrar', { codigo, nome });
      if (resposta.ok) {
        const nova = { jogadorId: resposta.jogadorId, token: resposta.token };
        salvarSessao(codigo, nova);
        setFase('conectando');
        setSessao(nova);
      }
      return resposta;
    },
    [codigo],
  );

  const pedir = useCallback(
    async (evento) => {
      const resposta = await emitir(evento);
      if (!resposta.ok) {
        avisar(resposta.erro, 'erro');
      }
      return resposta;
    },
    [avisar],
  );

  const sair = useCallback(async () => {
    await emitir('sala:sair');
    apagarSessao(codigo);
  }, [codigo]);

  const valor = useMemo(() => {
    const eu = sessao?.jogadorId ?? null;
    return {
      codigo,
      conexao,
      fase,
      erroFase,
      resumo,
      eu,
      souAnfitriao: Boolean(resumo && eu && resumo.anfitriao === eu),
      avisos,
      removerAviso,
      ...animacao,
      entrar,
      iniciar: () => pedir('sala:iniciar'),
      rolar: () => pedir('jogo:rolar'),
      novaCorrida: () => pedir('jogo:novaCorrida'),
      sair,
    };
  }, [codigo, conexao, fase, erroFase, resumo, sessao, avisos, removerAviso, animacao, entrar, pedir, sair]);

  return <SalaContexto.Provider value={valor}>{children}</SalaContexto.Provider>;
}

export function useSala() {
  const contexto = useContext(SalaContexto);
  if (!contexto) {
    throw new Error('useSala precisa estar dentro de <SalaProvider>.');
  }
  return contexto;
}
