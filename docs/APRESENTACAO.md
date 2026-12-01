# Corrida de Dados Online: roteiro de apresentação (AV2)

## Antes de começar (checklist)

1. Os dois computadores estão na **mesma rede**. Plano B: roteador do celular.
2. Confira o IP do notebook com `ipconfig` (IPv4). Nos comandos abaixo: `192.168.82.4`.
3. Suba os dois backends, na raiz do repositório:
   ```powershell
   $env:CORS_ORIGIN="http://192.168.82.4:5173,http://localhost:5173"
   docker compose up -d
   docker compose ps            # app e java "healthy"
   ```
4. O front lê a URL do backend em `client/.env.local`:
   ```
   VITE_URL_BACKEND=http://192.168.82.4:3000     # Node  (Java: :9092)
   ```
5. Suba o front num terminal **sem** a variável definida:
   ```powershell
   Remove-Item Env:VITE_URL_BACKEND -ErrorAction SilentlyContinue
   npm run dev -w client -- --host
   ```
6. No computador 2, abra `http://192.168.82.4:3000/healthz` e `http://192.168.82.4:8080/healthz`. Os dois precisam responder `ok`.
7. Deixe dois terminais de log lado a lado:
   ```powershell
   docker compose logs -f app     # Node
   docker compose logs -f java    # Java
   ```
8. Deixe abertos na IDE os arquivos da seção "Onde está cada coisa".

## Roteiro da demonstração (5 a 7 min)

| # | O que fazer | O que mostrar / falar |
|---|---|---|
| 1 | Os dois computadores abrem `http://192.168.82.4:5173` | Página 1: nomes / criar ou entrar em sala |
| 2 | O computador 1 cria a sala; o computador 2 entra com o código de 4 letras | Lobby: o anfitrião larga a corrida |
| 3 | Jogar alguns lances | Carro anda (animação), dado, placar, tabela "Histórico" e listas atualizando **nos dois** computadores; a cor muda conforme a vez |
| 4 | Tentar rolar fora da vez | O servidor recusa: **as regras estão no backend** |
| 5 | Apontar o log da esquerda | Só o **Node** registra os eventos |
| 6 | Em `client/.env.local`, trocar `:3000` por `:9092` e salvar | "Só a URL muda; o código do front é o mesmo" |
| 7 | F5 nos dois computadores, criar sala nova e jogar | Agora só o log do **Java** se mexe |
| 8 | (Opcional) `docker compose stop app` | O jogo continua: quem atende é o Java. Depois, `docker compose start app` |
| 9 | Mostrar `npm run test:contrato` (já rodado: 6/6 nos dois) | A **mesma suíte** passa contra Node e Java |

## Onde está cada coisa (para "mostra no código")

| Requisito | Arquivo |
|---|---|
| A **única** linha que liga o front ao backend | `client/src/socket.js` (`io(import.meta.env.VITE_URL_BACKEND ...)`) |
| URL do backend (troca na demo) | `client/.env.local` |
| Duas páginas (nomes + jogo) | `client/src/App.jsx` (rotas `/` e `/sala/:codigo`), `paginas/Inicio.jsx`, `paginas/Sala.jsx` |
| Sem DOM: estado e hooks | `client/src/contexto/SalaContext.jsx`, `hooks/useAnimacaoJogada.js`; regra no `eslint.config.js` + `scripts/verificar-sem-dom.sh` |
| Animação | `componentes/Carro.jsx` (`left` vem do estado; CSS faz a transição), `componentes/Dado.jsx` |
| Tabela dinâmica | `componentes/TabelaHistorico.jsx` (inserir, Remover, Limpar) |
| Listas dinâmicas | `componentes/ListaEventos.jsx` (UL), `componentes/Classificacao.jsx` (OL) |
| Placar | `componentes/Placar.jsx` |
| Estilo muda com o estado | `className` condicional e `style={{ '--cor-vez': ... }}` em `Faixa.jsx`, `Dado.jsx`, `Sala.jsx` |
| Classes JS (regras) | `server/src/modelo/` (Dado, Carro, Jogador, Pista, Jogo) |
| Backend Node: eventos | `server/src/socket/eventos.js` |
| Backend Node: vez, trava, rolar | `server/src/salas/Sala.js` (`rolar()`, `bloqueadoAte`) e `server/src/modelo/Jogo.js` (`jogar()`) |
| Backend Java: eventos | `server-java/src/main/java/corrida/socket/ServidorSocket.java` (`tratar("jogo:rolar", ...)`) |
| Backend Java: vez, trava, rolar | `server-java/.../salas/Sala.java` (`rolar()`), `server-java/.../modelo/Jogo.java` (`jogar()`) |
| Prova de equivalência | `server/test/multiplayer.test.js` (`URL_BACKEND=... npm run test:contrato`) |

## Perguntas prováveis

**Onde está a regra do jogo? O front decide algo?**
Não. O front só envia intenções (`sala:criar`, `jogo:rolar`...) e desenha o que recebe. Dado, movimento, turbo/óleo, vez, vitória e placar são calculados no backend (`Jogo.jogar()`). O dado girando na tela é só animação: o valor que vale vem do servidor.

**Como é a comunicação?**
WebSocket com Socket.IO. O cliente emite eventos com resposta (ack `{ ok, erro? }`). O servidor transmite `jogo:jogada` e `jogo:estado` para todos da sala ao mesmo tempo.

**Como o Java fala o mesmo protocolo?**
Com a biblioteca netty-socketio 2.0.14, que implementa o protocolo do Socket.IO. Ela roda dentro do Spring Boot: Spring na porta 8080 (`/healthz`) e Socket.IO na 9092. Os eventos, campos e mensagens de erro são os mesmos do Node.

**Como provam que os dois fazem exatamente a mesma coisa?**
A mesma suíte de testes (`multiplayer.test.js`) roda contra uma URL qualquer e passou 6/6 nos dois. Ela cobre corrida completa, reconexão, vez pulada por desconexão, validações, saída do lobby e `/healthz`.

**Por que, ao trocar de backend, a sala sumiu?**
O estado da partida vive na memória de cada servidor. São dois servidores independentes, e trocar a URL é trocar de servidor. A mensagem "A sala ... não existe" é a mesma nos dois, o que mostra o comportamento igual. Compartilhar a partida exigiria Redis com pub/sub, travas e temporizadores coordenados: outra arquitetura, fora do pedido.

**Tem banco de dados?**
Não. O banco é exigência do site. No jogo, o estado da partida é temporário e fica em memória.

**Não usaram DOM mesmo?**
Na interface, nada: só JSX, estado, props, `className`, `style` e `onClick`/`onKeyDown`. O ESLint bloqueia `document`, `window`, `querySelector`, `classList`, `useRef` e `showModal`. A única linha com `document` é em `main.jsx`, `document.getElementById('raiz')`: é o ponto de montagem obrigatório do React (`createRoot` precisa de um elemento) e está liberada explicitamente no lint.

**E se alguém tentar trapacear (rolar fora da vez, mandar outro id)?**
O servidor identifica o jogador pela conexão (socket), nunca por um id vindo do navegador, e recusa jogadas fora da vez ou durante a animação anterior.

**Se um jogador cair?**
Ele reconecta com o token salvo na sessão e recebe o estado completo. Se cair na própria vez e não voltar em 20 s, a vez passa para o próximo.

## Se algo der errado

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| Computador 2 não abre a página | Firewall ou rede | Rede **Privada** no Windows; permitir Node/Docker; ou roteador do celular |
| "O servidor não respondeu" | URL do `.env.local` errada, IP mudou ou CORS | Conferir IP; atualizar `.env.local` e `$env:CORS_ORIGIN`; `docker compose up -d` |
| Troquei o `.env.local` e nada mudou | Variável definida no terminal | `Remove-Item Env:VITE_URL_BACKEND` e subir o Vite de novo |
| Java não sobe | Porta 8080 ocupada | `docker stop nginx-server`; `docker compose up -d --force-recreate java` |
| Mudou de rede | IP novo | Atualizar IP no `.env.local` e no `CORS_ORIGIN`, e rodar `docker compose up -d` |
