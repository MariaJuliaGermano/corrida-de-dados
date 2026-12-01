# Corrida de Dados Online

Jogo de corrida por turnos para 2 a 4 jogadores em **computadores diferentes** (Unidade 2).
O servidor (Node.js + Express + Socket.IO) é a única fonte da verdade: dado, movimento, turbo/óleo, vitória, placar e passagem de vez. O cliente (React + Vite) só envia intenções e desenha o estado recebido, **sem manipular o DOM diretamente**.

- Plano completo e decisões: [`docs/PLANO.md`](docs/PLANO.md)
- Jogo entregue na U1 (intacto, referência de regras e CSS): [`u1/`](u1/)

> **Status:** etapas 1 a 7 da seção 12 do plano concluídas no código. Falta o deploy na AWS (parte da Maria Julia).

## Como jogar

1. Um piloto abre o jogo, digita o nome e clica em **Criar sala nova**. Aparece um código de 4 letras (ex.: `KXPT`).
2. Os outros pilotos abrem o jogo **no computador deles**, digitam o nome e o código e clicam em **Entrar** (ou abrem o endereço `/sala/KXPT` direto).
3. O anfitrião (quem criou a sala) clica em **Largar corrida**.
4. Na sua vez, clique em **Rolar dado** ou aperte a barra de espaço. Os outros veem o dado e o carro andando em tempo real.
5. As regras são as da U1: 6 joga de novo, casas 4/11/17 dão +3 (turbo), casas 8/15/21 dão −3 (óleo), vence quem chega na casa 24. Na corrida seguinte, larga o próximo piloto.

Para testar sozinho, abra duas **abas** (ou uma aba normal e uma anônima): cada aba guarda a sua própria sessão.

## Requisitos

- Node.js 22 (`nvm use` lê o `.nvmrc`)
- Java 21, só para `server-java` (`./mvnw verify`). O Docker do Java já traz o JDK na imagem de build.
- Docker (opcional, para testar as imagens)

## Comandos

```bash
npm install        # na raiz (npm workspaces: server e client)
npm run dev        # servidor (porta 3000, com reload) + Vite (porta 5173, com proxy de /socket.io)
npm test           # testes do servidor (node:test)
npm run test:contrato   # a mesma suíte de dois clientes; sem URL_BACKEND sobe o Node
npm run lint       # ESLint + verificação "sem DOM"
npm run build      # build de produção do cliente (client/dist)
npm start          # servidor em modo produção, servindo o build na porta 3000
```

Em desenvolvimento, abra **http://localhost:5173**. Depois de `npm run build && npm start`, abra **http://localhost:3000**.
Para jogar com outro computador na mesma rede, use o IP da sua máquina (ex.: `http://192.168.0.10:3000`).

## Trocar de backend pela URL

O mesmo front fala com o Node ou com o Java. A única diferença é `VITE_URL_BACKEND`. Sem ela, o socket continua na mesma origem (proxy do Vite para o Node na porta 3000).

| Backend | HTTP `/healthz` | Socket.IO |
|---|---|---|
| Node | `http://localhost:3000/healthz` | mesma origem, porta 3000 |
| Java | `http://localhost:8080/healthz` | `http://localhost:9092` |

O Java está em `server-java/` (Java 21, Spring Boot 3, Socket.IO na biblioteca netty-socketio 2.0.14). Os eventos, os campos e as regras são os do Node. Detalhes na seção 14 de [`docs/PLANO.md`](docs/PLANO.md).

PowerShell, contra o Java local:

```powershell
$env:VITE_URL_BACKEND = "http://localhost:9092"
npm run dev -w client
```

Bash:

```bash
VITE_URL_BACKEND=http://localhost:9092 npm run dev -w client
```

Os dois juntos, em container:

```bash
docker compose up --build
# Node em :3000, Java em :8080 (healthz) e :9092 (socket)
```

Contrato: os dois backends têm de passar na mesma suíte. Primeiro suba os containers (`docker compose up --build`). No PowerShell, troque `VAR=valor` por `$env:VAR="valor";`.

```bash
cd server-java && ./mvnw verify          # precisa de Java 21
curl http://localhost:8080/healthz       # {"status":"ok",...}
curl http://localhost:3000/healthz
URL_BACKEND=http://localhost:3000 npm run test:contrato
URL_BACKEND=http://localhost:9092 npm run test:contrato
docker compose stop java                 # o processo sai em menos de 10 s
```

`URL_HEALTHZ` é opcional. Com o socket na porta 9092 a suíte procura o `/healthz` na 8080. O teste de vez pulada espera o `TEMPO_DESCONEXAO_MS` do servidor (20 s no padrão).

## Docker (critério de pronto do deploy, seção 9.5)

```bash
cp .env.example .env
docker build --build-arg APP_VERSION=teste -t corrida:teste .
docker run --rm -p 3000:3000 --env-file .env -e NODE_ENV=production corrida:teste
curl http://localhost:3000/healthz   # {"status":"ok","versao":"teste","uptime":...,"salas":0}
docker stop <id>                     # encerra em menos de 10 s, com log "encerrado"
```

Ou, para rodar localmente: `docker compose up --build`.

## Como funciona

```
Navegador A ──intenção (jogo:rolar)──▶ Servidor ──valida vez/bloqueio──▶ Jogo.jogar()
Navegador B ◀──jogo:jogada { jogada, estado }── (para todos da sala) ──▶ Navegador A
```

- O cliente **nunca** calcula dado, posição ou vez. Ele recebe a `jogada`, anima o dado e o carro casa a casa e só depois aplica o `estado` (placar, tabela, listas).
- O servidor bloqueia novas jogadas até a animação terminar em todas as telas (`bloqueadoAte`).
- O jogador é identificado pelo **socket**. O `token` (guardado no `sessionStorage` da aba) só serve para voltar à vaga depois de recarregar a página ou cair a conexão.

**Situações de borda tratadas** (seção 7 do plano): quem cai na própria vez é pulado depois de `TEMPO_DESCONEXAO_MS` e continua sendo pulado enquanto estiver fora; quem volta com o token recebe o estado completo; se o anfitrião sai, o próximo online assume; com só 1 piloto online a partida pausa; salas vazias são removidas depois de `TEMPO_LIMPEZA_SALA_MS`; clique duplo e duas abas são recusados pela vez e pelo bloqueio; no `SIGTERM` o servidor avisa os clientes e encerra em menos de 10 s.

## Estrutura

```
server/
  src/config.js            único lugar que lê process.env (padrões + validação)
  src/logger.js            uma linha JSON por evento em stdout/stderr, tokens mascarados
  src/app.js               Express + Socket.IO na mesma porta, /healthz, estáticos e fallback de SPA
  src/index.js             bootstrap e encerramento limpo (SIGTERM/SIGINT)
  src/modelo/              Dado, Carro, Jogador, Pista, Jogo (regras da U1, só no servidor)
  src/salas/Sala.js        lobby, anfitrião, tokens, desconexão, pausa, bloqueio da animação
  src/salas/GerenciadorSalas.js   códigos de 4 letras, MAX_SALAS, limpeza de salas vazias
  src/socket/eventos.js    contrato de eventos (seção 6 do plano) com ack { ok, erro? }
  src/validacao.js         nome, código, token, vez, bloqueio e anfitrião
  test/                    node:test: modelo, sala, gerenciador, validação e 2 clientes reais
client/src/
  main.jsx, App.jsx        montagem do React e rotas / e /sala/:codigo
  socket.js, emitir.js     io() na mesma origem; emissão com ack e timeout
  sessao.js                { jogadorId, token } por sala no sessionStorage
  contexto/SalaContext.jsx escuta o servidor, reconecta, expõe as intenções
  hooks/useAnimacaoJogada.js  fila de jogadas: anima e depois aplica o estado
  paginas/                 Inicio, Sala, NaoEncontrada
  componentes/             Lobby, Pista, Faixa, Carro, Dado, Controles, ListaEventos, Placar,
                           Classificacao, TabelaHistorico, DialogoVitoria, DialogoConfirmacao, Avisos
  estilos/                 CSS da U1 reaproveitado + app.css com os ajustes do React
scripts/verificar-sem-dom.sh   grep da regra "sem DOM" (usado no lint e na CI)
```

## Regra "sem DOM"

Garantida em duas camadas (seção 3 do plano):

1. **ESLint** (`eslint.config.js`): no cliente, `document`, `window`, `location`, `confirm` etc. são globais proibidos; `querySelector`, `classList`, `addEventListener`, `showModal`, `element.style`, `innerHTML` e `ref` em JSX são sintaxe proibida; importar o modelo do servidor também é proibido.
2. **grep** (`scripts/verificar-sem-dom.sh`), que roda junto com o lint e na CI.

A única exceção é a linha `document.getElementById('raiz')` em `client/src/main.jsx`, que o React precisa para montar a aplicação. O `sessionStorage` é liberado no lint porque é a API de armazenamento, não o DOM (decisão D6).

## Mapa de requisitos

| Requisito | Onde está |
|---|---|
| React sem DOM direto | Todo o cliente é JSX + estado + props. ESLint + `scripts/verificar-sem-dom.sh` na CI |
| Multiplayer em computadores diferentes | Salas com código (`GerenciadorSalas`), Socket.IO na mesma origem, sessão por aba |
| Controle central no backend | `server/src/modelo` só roda no servidor; o cliente envia só `jogo:rolar`, `sala:iniciar`, `jogo:novaCorrida` |
| Regras, pontuação e "passar a vez" no servidor | `Jogo.jogar()`, `Jogo.passarVez()`, `Sala.rolar()` + `validacao.js` (vez, bloqueio, anfitrião) |
| Interação constante backend ↔ front | `sala:atualizada`, `jogo:estado`, `jogo:jogada`, `jogo:aviso` para todos da sala |
| Animação com figuras | `Carro` com `left` vindo do estado + transição CSS; `Dado` chacoalhando com faces só visuais (`useAnimacaoJogada`) |
| Tabela dinâmica | `TabelaHistorico`: linhas inseridas pelo estado, limite de 12, remover linha e limpar (só visual) |
| Listas UL/OL | `ListaEventos` (UL) e `Classificacao` (OL, ordem vinda do servidor) |
| Estilos mudando com o estado | `--cor-vez` no `style` da raiz da página, classes `vez`, `offline`, `em-movimento`, `turbinando`, `derrapando` |
| Placar | `Placar`, com vitórias vindas do servidor |
| Duas páginas e parâmetros | Rotas `/` e `/sala/:codigo` (o código vai na URL) |
| Classes JS | `Dado`, `Carro`, `Jogador`, `Pista`, `Jogo`, `Sala`, `GerenciadorSalas` |
| Eventos de teclado e mouse | `onClick` nos botões e `onKeyDown` (barra de espaço) na raiz da página |
