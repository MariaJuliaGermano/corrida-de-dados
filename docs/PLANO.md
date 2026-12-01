# Corrida de Dados Online: plano de implementação

> Unidade 2: reimplementar o jogo da Unidade 1 em React, **sem manipular o DOM diretamente**, com **multiplayer em computadores diferentes** e com o controle central do jogo (regras, pontuação e passagem de vez) no **backend**.

**Dupla e responsabilidades**

| Pessoa | Responsável por |
|---|---|
| **Heitor** (com o Claude dele) | Todo o código da aplicação: servidor, cliente React, testes, Dockerfile e `docker-compose.yml` de desenvolvimento. Tudo pelo repositório, com commits e PRs. |
| **Maria Julia** | Infraestrutura e deploy na AWS: servidor, domínio, HTTPS, pipeline de deploy, custos e monitoramento básico. Também revisa os PRs que mexem no "contrato de deploy" (seção 9). |

---

## 1. Objetivo, escopo e premissas

**Objetivo:** ter 2 a 4 jogadores, cada um no seu computador, jogando a mesma corrida em tempo real. O servidor é a única fonte da verdade.

**Dentro do escopo:**
- Salas com código.
- Lobby.
- Partida em tempo real.
- Reconexão.
- Revanche ("nova corrida").
- Todos os requisitos da U1 mantidos.
- Deploy público na AWS.

**Fora do escopo:**
- Login e contas.
- Banco de dados (as salas ficam em memória).
- Espectadores.
- Chat.
- Sons.
- Escalar para várias instâncias.

**Premissas:**
- A AV1 exige um segundo backend, com o mesmo comportamento do primeiro. O professor não fixou a linguagem desse segundo backend; a escolha desta dupla é **Java 21 + Spring Boot 3** com Socket.IO (seção 14). O primeiro backend continua em Node.js.
- A troca de "nomes na URL" (U1) por "criar ou entrar em sala com código" é aceitável.
- Uma única instância do servidor é suficiente. Os dados de partida podem se perder em caso de reinício.

---

## 2. Decisões de arquitetura

| # | Decisão | Escolha | Por quê |
|---|---|---|---|
| D1 | Backend | **Node.js 22 LTS + Express + Socket.IO** | Reaproveita o `modelo.js` da U1 sem reescrever as regras. |
| D2 | Comunicação | **WebSocket via Socket.IO**, servidor autoritativo | O enunciado pede "interação constante". O Socket.IO já tem salas, reconexão e *ack*. |
| D3 | Frontend | **React + Vite + React Router** | Duas rotas mantêm o requisito "duas páginas e passagem de parâmetros". |
| D4 | Linguagem | **JavaScript** (sem TypeScript) | Reaproveita o modelo e reduz o escopo. |
| D5 | Onde ficam as regras | **Só no servidor.** O cliente não importa o modelo | O cliente envia intenções ("quero rolar") e desenha o estado recebido. Até a pista vem do servidor. |
| D6 | Identidade | O servidor gera `jogadorId` + `token`. O cliente guarda no `sessionStorage` | O servidor nunca confia em um id enviado pelo cliente: ele mapeia `socket → jogador`. O `sessionStorage` é separado por aba, o que permite testar com 2 abas. |
| D7 | Sincronizar a animação | O servidor calcula a duração da animação e bloqueia jogadas até `bloqueadoAte` | Ninguém rola o dado antes de todos verem o carro andar. |
| D8 | Mensagem de jogada | Um evento `jogo:jogada` leva `{ jogada, estado }` | O cliente anima a partir da `jogada` e só depois aplica o `estado`. |
| D9 | Empacotamento | **Uma imagem Docker**: o Express serve o build do React e o Socket.IO na mesma porta | Uma URL só, sem CORS em produção e com o deploy mais simples possível. |
| D10 | Histórico | O servidor guarda os últimos 12 lances. "Remover" e "Limpar" são só visuais, por jogador | Quem reconecta vê o histórico. Apagar uma linha da tela não é regra de jogo. |
| D11 | Repositório | **GitHub**, com a branch `master` protegida e trabalho via PR | Veja a seção 8. |
| D12 | Hospedagem | **Uma VM na AWS (Lightsail) com Docker + Caddy** | É a opção mais simples e barata que suporta WebSocket. Veja a seção 10. |

---

## 3. Regra "sem usar o DOM do JS"

| Na U1 (DOM) | No React |
|---|---|
| `getElementById`, `querySelector`, `createElement`, `insertRow`, `deleteRow` | JSX + `.map()` sobre o estado |
| `classList.toggle('vez')` | `className={vez ? 'faixa vez' : 'faixa'}` |
| `style.left`, `style.setProperty('--cor-vez')` | `style={{ left: '42%', '--cor-vez': cor }}` |
| `addEventListener('click')` | `onClick` |
| `keydown` no `document` (barra de espaço) | `onKeyDown` no elemento raiz da página, com `tabIndex` |
| `<dialog>.showModal()` | Componente `DialogoVitoria` renderizado de forma condicional (sem `ref`) |
| `window.confirm` | Componente `DialogoConfirmacao` |
| `matchMedia('prefers-reduced-motion')` | Só no CSS (`@media`) |
| `document.title` | Tag `<title>` dentro do componente (React 19) |
| `window.location.href` | `useNavigate()` |

**Regra de ouro:** zero `document.*` e zero `useRef` apontando para elemento. Isso é garantido por uma regra no ESLint (`no-restricted-globals: document`) e por um `grep` na CI.

---

## 4. Estrutura do repositório e dono de cada pasta

```
corrida-de-dados/   (github.com/MariaJuliaGermano/corrida-de-dados)
├── u1/                     Jogo entregue na U1, intacto (referência de regras e CSS; tag u1-entrega)
├── docs/PLANO.md           Este plano
├── CLAUDE.md                 Instruções para o Claude do Heitor            (Heitor)
├── README.md                 Como rodar, mapa de requisitos                (Heitor)
├── package.json              npm workspaces: server, client                (Heitor)
├── .nvmrc                    22                                            (Heitor)
├── .env.example              TODAS as variáveis, com valores padrão        (Heitor, revisado por MJ)
├── Dockerfile                multi-stage, imagem final só com o necessário (Heitor, revisado por MJ)
├── .dockerignore                                                           (Heitor)
├── docker-compose.yml        só para rodar localmente                      (Heitor)
├── .github/workflows/ci.yml  lint + testes + build da imagem (sem push)    (Heitor)
├── .github/workflows/deploy.yml  publica a imagem e faz o deploy           (Maria Julia)
├── infra/                    Caddyfile, compose de produção, scripts AWS   (Maria Julia)
├── server/
│   ├── src/
│   │   ├── index.js          bootstrap: config, Express, Socket.IO, /healthz, sinais
│   │   ├── config.js         lê e valida as variáveis de ambiente (único lugar com process.env)
│   │   ├── modelo/           Dado, Carro, Jogador, Pista, Jogo
│   │   ├── salas/            Sala.js, GerenciadorSalas.js
│   │   ├── socket/eventos.js handlers
│   │   └── validacao.js
│   └── test/
├── server-java/            Segundo backend, Java 21 + Spring Boot 3 (seção 14)
└── client/
    ├── vite.config.js        proxy de /socket.io para o servidor em desenvolvimento
    └── src/
        ├── main.jsx, App.jsx
        ├── contexto/SalaContext.jsx
        ├── hooks/useAnimacaoJogada.js
        ├── paginas/Inicio.jsx, paginas/Sala.jsx
        ├── componentes/  Lobby, Pista, Faixa, Carro, Dado, Controles, ListaEventos (UL),
        │                 Placar, Classificacao (OL), TabelaHistorico, DialogoVitoria, DialogoConfirmacao
        └── estilos/      CSS da U1 reaproveitado
```

> **Fronteira:** o Claude do Heitor **não altera** `infra/` nem `.github/workflows/deploy.yml`. Maria Julia não altera `server/` nem `client/`. Mudanças no `Dockerfile`, no `.env.example` ou no `config.js` precisam de revisão das duas pessoas.

---

## 5. Mudanças no modelo (servidor)

- Exportar como módulo do Node.
- `Dado` aceita uma função de aleatoriedade injetada (para testes previsíveis).
- `estado()` passa a incluir `pista` (chegada + casas especiais), `historico` (últimos 12 lances), `lances` e o status `online` de cada jogador.
- Nova classe `Sala`, que envolve o `Jogo`: código, anfitrião, status (`lobby`/`jogando`), tokens, `bloqueadoAte` e conexões.
- Nova classe `GerenciadorSalas`: cria salas com código de 4 letras, procura, remove as vazias e respeita `MAX_SALAS`.
- As regras da U1 **não mudam**: 6 joga de novo, turbo +3 e óleo −3, chegada na casa 24 e quem larga gira a cada corrida.

---

## 6. Contrato de eventos (Socket.IO)

**Cliente → servidor** (todos com *ack* `{ ok, erro? }`)

| Evento | Dados | Quem pode |
|---|---|---|
| `sala:criar` | `{ nome }` → devolve `{ codigo, jogadorId, token }` | qualquer pessoa |
| `sala:entrar` | `{ codigo, nome }` → devolve `{ codigo, jogadorId, token }` | sala em lobby, com menos de 4 jogadores, nome único |
| `sala:reconectar` | `{ codigo, token }` → devolve `{ codigo, jogadorId, nome }` e, só para esse socket, `sala:atualizada` + `jogo:estado` | dono do token (usado ao abrir `/sala/:codigo`, ao recarregar e quando a conexão volta) |
| `sala:iniciar` | — | anfitrião, com 2 ou mais jogadores |
| `jogo:rolar` | — (o servidor identifica pelo socket) | jogador da vez, fora do bloqueio |
| `jogo:novaCorrida` | — | anfitrião |
| `sala:sair` | — | qualquer jogador |

**Servidor → clientes da sala**

| Evento | Dados |
|---|---|
| `sala:atualizada` | `{ codigo, status, anfitriao, pausada, jogadores: [{ id, nome, cor, online, saiu }] }` (nunca inclui tokens) |
| `jogo:estado` | estado completo (início, reconexão, nova corrida, vez pulada): `corrida, rodada, lances, vez, largou, encerrada, vencedor, pausada, pista, jogadores, classificacao, historico` |
| `jogo:jogada` | `{ jogada, estado }`. A `jogada` traz `animacao: { dadoMs, passoMs, efeitoMs }`, os mesmos tempos que o servidor usa no `bloqueadoAte` |
| `jogo:aviso` | `{ mensagem }`, como "Bruno desconectou" ou "Bruno está fora. Vez pulada." |
| `sala:substituida` | `{ mensagem }`, só para o socket antigo quando o mesmo token reconecta em outra aba ou computador |

---

## 7. Situações de borda

- **Jogador da vez desconecta:** o servidor espera `TEMPO_DESCONEXAO_MS`. Se ele não voltar, chama `passarVez()`. A vaga continua dele, e ele é pulado enquanto estiver offline.
- **Reconexão com token:** ele recebe o `jogo:estado` completo, sem animação.
- **Anfitrião sai:** o próximo jogador online assume.
- **Só 1 jogador online:** a partida pausa.
- **Sala vazia:** é removida após `TEMPO_LIMPEZA_SALA_MS`.
- **Clique duplo ou duas abas:** o servidor recusa pela vez e pelo `bloqueadoAte`.
- **Encerramento (`SIGTERM`, que acontece em todo deploy):** o servidor avisa os clientes, fecha o Socket.IO e encerra em até 10 s.

---

## 8. Repositório no GitHub

**Sim, é necessário.** Com duas pessoas e dois Claudes, o repositório é o ponto de encontro: o Heitor entrega por ele e o deploy sai dele.

- **Repositório:** o mesmo da U1, `MariaJuliaGermano/corrida-de-dados`. O Heitor entra como colaborador (e o professor também, se for pedido).
- **Entrega da U1 preservada:** a tag `u1-entrega` marca o código entregue, e os arquivos ficam em `u1/` (movidos com `git mv`, então o histórico continua).
- **Fim de linha:** um `.gitattributes` com `* text=auto eol=lf` evita diffs falsos entre Windows e Linux.
- **`master` protegida:** só entra código via Pull Request com a CI verde.
- **Branches:** `feat/...`, `fix/...`, `infra/...`.
- **Commits:** em português, no padrão *Conventional Commits* (`feat: lobby com código de sala`).
- **CI (`ci.yml`, do Heitor):** lint, testes, build do cliente, `docker build` e verificação "sem DOM".
- **Deploy (`deploy.yml`, da Maria Julia):** num push para `master` (ou numa tag `v*`), gera a imagem, publica no GitHub Container Registry (GHCR) e atualiza o servidor.
- **Segredos do deploy** (chave SSH, host): ficam em *GitHub Actions Secrets*, **nunca no código**.

---

## 9. Contrato de deploy (o que o código precisa entregar)

Esta é a lista que o Heitor (e o Claude dele) precisa cumprir para a Maria Julia conseguir fazer o deploy sem mexer no código.

### 9.1 Variáveis de ambiente

Todas são lidas **apenas** em `server/src/config.js`, com valor padrão e validação. O `.env.example` lista todas. O arquivo `.env` real **não** vai para o Git.

| Variável | Padrão | Descrição |
|---|---|---|
| `NODE_ENV` | `development` | `production` no deploy |
| `PORT` | `3000` | Porta HTTP e WebSocket |
| `HOST` | `0.0.0.0` | Interface de escuta (precisa ser `0.0.0.0` dentro do container) |
| `CORS_ORIGIN` | *(vazio)* | Só é usada se o front estiver em outro domínio. Em produção fica vazia (mesma origem) |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn` ou `error` |
| `TEMPO_DESCONEXAO_MS` | `20000` | Espera antes de pular a vez de quem caiu |
| `TEMPO_LIMPEZA_SALA_MS` | `300000` | Tempo para remover uma sala vazia |
| `MAX_SALAS` | `100` | Limite de salas simultâneas (proteção da instância) |
| `APP_VERSION` | `dev` | Versão ou SHA do commit, injetado no build e exibido em `/healthz` |

- **O cliente, no deploy do Node, não precisa de variável de ambiente:** ele conecta o Socket.IO na mesma origem (`io()` sem URL). Em desenvolvimento, o proxy do Vite repassa `/socket.io` para `localhost:3000`. Para apontar o mesmo build ao segundo backend, a única variável é `VITE_URL_BACKEND` (seção 14). Vazia, o comportamento continua o de mesma origem.
- **`PORT_SOCKET`** não é lida pelo Node. Ela existe só no backend Java (seção 14).
- **A aplicação não tem nenhum segredo.** Se algum dia tiver, ele entra só por variável de ambiente e é registrado no `.env.example` com um placeholder (`<SEGREDO>`).

### 9.2 Requisitos da aplicação

1. **`GET /healthz`** responde `200` com `{ "status": "ok", "versao": "...", "uptime": 123, "salas": 2 }`.
2. **Uma porta só** (`PORT`) atende o front (arquivos estáticos do build), a API e o `/socket.io`.
3. **Rotas do React:** qualquer rota desconhecida que não seja `/socket.io` nem `/healthz` devolve o `index.html` (fallback de SPA). Assim, abrir direto `/sala/ABCD` funciona.
4. **Logs em stdout/stderr**, uma linha por evento, sem gravar em arquivo e **sem logar tokens**.
5. **Encerramento limpo** com `SIGTERM`/`SIGINT` (seção 7).
6. **Nada de `localhost` fixo** no código. Tudo vem da config.
7. **Atrás de proxy reverso:** `app.set('trust proxy', 1)`. O Socket.IO aceita `websocket` e `polling`.

### 9.3 Dockerfile

- **Multi-stage:**
  - estágio `build`: `npm ci` + build do cliente;
  - estágio final: `node:22-alpine` com dependências de produção + `server/` + `client/dist`.
- Roda como **usuário não root** (`USER node`).
- `EXPOSE 3000` e `HEALTHCHECK` chamando `/healthz`.
- `ARG APP_VERSION` repassado para `ENV APP_VERSION`.
- Imagem final com menos de 200 MB.
- `.dockerignore` excluindo `node_modules`, `.git`, `.env`, `dist` e testes.

### 9.4 Scripts npm (na raiz)

| Script | Faz |
|---|---|
| `npm run dev` | servidor (com reload) + Vite juntos |
| `npm run build` | build de produção do cliente |
| `npm start` | sobe o servidor em modo produção (serve o build) |
| `npm test` | testes do servidor |
| `npm run lint` | ESLint (inclui a regra "sem DOM") |

### 9.5 Critério de pronto (o que a Maria Julia valida antes do deploy)

```bash
cp .env.example .env
docker build --build-arg APP_VERSION=teste -t corrida:teste .
docker run --rm -p 3000:3000 --env-file .env -e NODE_ENV=production corrida:teste
curl http://localhost:3000/healthz            # 200 com status ok
# abrir http://localhost:3000 em 2 navegadores, criar sala, entrar e jogar uma corrida completa
docker stop <id>                              # o servidor encerra em menos de 10 s, com log de shutdown
```

---

## 10. Deploy na AWS (Maria Julia)

### 10.1 Opções avaliadas

> Os valores são estimativas em USD, região us-east-1, sem impostos. **Confirmar na AWS Pricing Calculator** antes de criar os recursos.

| Opção | WebSocket | Complexidade | Custo estimado/mês |
|---|---|---|---|
| **Lightsail (VM) + Docker + Caddy** | Sim | Baixa | **~US$ 5 a 7** (plano de 512 MB a 1 GB, IPv4 incluso) |
| EC2 t3.micro + Docker + Caddy | Sim | Baixa/média (VPC, Security Group, IP) | ~US$ 10 a 12 (instância + IPv4 público + disco) |
| ECS Fargate + Application Load Balancer | Sim | Alta | ~US$ 30 ou mais (o ALB sozinho já custa ~US$ 16) |
| App Runner | Não suporta WebSocket | — | Descartada |

**Escolha: Lightsail.** O preço é fixo, IP e disco estão inclusos, e para uma demonstração acadêmica não há diferença prática em relação ao EC2. Contas AWS novas costumam receber créditos promocionais que provavelmente cobrem o período inteiro (confirmar as condições atuais na hora de criar a conta).

**Custo do semestre:** de US$ 0 (com créditos) a ~US$ 7 por mês de uso, ou seja, algo como **R$ 30 a 40 por mês** sem créditos. **Desligar e excluir a instância depois da avaliação.**

### 10.2 Arquitetura do deploy

```
Navegadores ──HTTPS/WSS──▶ Lightsail (Ubuntu + Docker)
                             ├─ Caddy :80/:443  (HTTPS automático via Let's Encrypt, repassa WebSocket)
                             └─ app :3000       (imagem do GHCR, não exposta na internet)
GitHub Actions ──push da imagem──▶ GHCR ◀──docker compose pull── Lightsail
```

### 10.3 Passos

1. **Conta e custos:** criar um **AWS Budget com alerta em US$ 10** e ativar MFA no usuário root.
2. **Instância:** Lightsail Ubuntu LTS, plano de 512 MB a 1 GB, com IP estático anexado.
3. **Firewall:** abrir 80 e 443 para todos e 22 só para o seu IP. A porta 3000 fica fechada.
4. **Software:** instalar Docker e o plugin Compose.
5. **Domínio:** criar um registro A `jogo.<seu-dominio>` apontando para o IP estático. Sem domínio, usar `<ip>.sslip.io`, que também recebe certificado.
6. **Em `infra/`:**
   - `Caddyfile` (com `reverse_proxy app:3000`);
   - `docker-compose.prod.yml` (serviços `app` e `caddy`, com `restart: unless-stopped`);
   - `.env` de produção (fica só no servidor).
7. **`deploy.yml`:** build da imagem com `APP_VERSION=${{ github.sha }}`, push no GHCR e SSH na instância para rodar `docker compose pull && docker compose up -d`. Os segredos (`DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`) ficam no GitHub.
8. **Validação:**
   - `https://jogo.<dominio>/healthz` responde;
   - 2 computadores em redes diferentes (por exemplo, um no 4G) jogam uma corrida completa;
   - um deploy no meio da partida reconecta os clientes.

> **Por que só uma instância:** as salas ficam em memória. Com várias instâncias, seriam necessários *sticky sessions* e o adapter Redis do Socket.IO, o que está fora do escopo.

---

## 11. Mapa de requisitos

| Requisito | Como será atendido |
|---|---|
| React sem DOM direto | Seção 3 + ESLint + grep na CI |
| Multiplayer em computadores diferentes | Socket.IO, salas por código, deploy público na AWS |
| Controle central no backend | `Jogo` roda só no servidor. O cliente só envia `jogo:rolar` |
| Interação constante backend ↔ front | Eventos em tempo real para todos da sala |
| Animação com figuras | `Carro` com `left` controlado por estado + transição CSS. O dado gira com faces só visuais |
| Tabela dinâmica | `TabelaHistorico` (inserir, remover e limitar a 12 via estado) |
| Listas UL/OL | `ListaEventos` e `Classificacao` |
| Estilos mudando com o estado | `--cor-vez` e classe `vez` via props |
| Placar | `Placar`, alimentado pelo `estado` do servidor |
| Duas páginas e parâmetros | Rotas `/` e `/sala/:codigo` |
| Classes JS | `Dado`, `Carro`, `Jogador`, `Pista`, `Jogo`, `Sala`, `GerenciadorSalas` |

---

## 12. Ordem de execução

| Etapa | Heitor (código) | Maria Julia (deploy) |
|---|---|---|
| 1 | Repositório base: workspaces, Vite + Express, CSS migrado, `config.js`, `/healthz`, `.env.example`, `Dockerfile`, CI | Reorganizar o repositório (`u1/`, tag, docs), proteger a `master` e adicionar o Heitor. Conta AWS + Budget |
| 2 | Modelo adaptado + `Sala` + `GerenciadorSalas` + testes | Instância Lightsail, firewall, Docker, domínio |
| 3 | Eventos Socket.IO + validações + teste de integração com 2 clientes | `infra/` (Caddy + compose de produção). Primeiro deploy com a imagem da etapa 1 (só `/healthz`) |
| 4 | Componentes React com estado de exemplo | `deploy.yml` automático a partir da `master` |
| 5 | Ligação com o socket: lobby, rolar dado, animações | Validação contínua a cada merge |
| 6 | Reconexão, desconexão, anfitrião, nova corrida, encerramento limpo | Teste em redes diferentes, teste de deploy no meio da partida |
| 7 | README final com o mapa de requisitos | Desligar e excluir os recursos depois da avaliação |

> Fazer o deploy já na etapa 3, só com `/healthz`, adianta os problemas de infraestrutura (HTTPS, WebSocket atrás do proxy) enquanto o jogo ainda está sendo construído.

---

## 13. Próximos passos

1. Reorganizar o repositório existente: marcar a tag `u1-entrega`, mover o jogo para `u1/`, adicionar `docs/PLANO.md`, `CLAUDE.md` e `.gitattributes`.
2. Proteger a `master` e adicionar o Heitor como colaborador.
3. O Heitor começa pela etapa 1. A Maria Julia revisa o PR do `Dockerfile` e do `.env.example`.
4. Confirmar os preços atuais na AWS Pricing Calculator antes de criar a instância.

---

## 14. Segundo backend (AV1)

O primeiro backend continua sendo o da seção 2: **Node.js 22 + Express + Socket.IO**, uma porta, mesma origem. Esta seção não muda regra de jogo, nome de evento nem o comportamento do Node. Ela acrescenta um segundo processo, em outra linguagem, que responde o mesmo contrato. O front é publicado duas vezes a partir do mesmo commit; a única diferença entre os builds é `VITE_URL_BACKEND`.

### 14.1 Decisões

| # | Decisão | Escolha |
|---|---|---|
| J1 | Pasta | `server-java/` |
| J2 | Linguagem e framework | **Java 21 + Spring Boot 3** |
| J3 | Tempo real | **Socket.IO**, biblioteca `com.corundumstudio.socketio:netty-socketio` **2.0.14** (testada com o `socket.io-client` 4.8.1 do front) |
| J4 | Build | Maven, com o Maven Wrapper (`server-java/mvnw`) commitado |
| J5 | Portas | Spring (Tomcat) em `PORT` (padrão **8080**) só com `GET /healthz`. netty-socketio em `PORT_SOCKET` (padrão **9092**), caminho `/socket.io` |
| J6 | Front | `client/src/socket.js` usa `io(import.meta.env.VITE_URL_BACKEND \|\| undefined, { transports })`. Variável vazia = mesma origem, como hoje |
| J7 | Prova | A suíte `server/test/multiplayer.test.js` roda contra o Node e contra o Java (`npm run test:contrato`) |
| J8 | Imagem | `server-java/Dockerfile`, usuário não root, `EXPOSE 8080 9092`, `HEALTHCHECK` em `/healthz`, menos de 350 MB |

O que esta seção **não** muda no Node: regras, eventos, campos, textos de erro, `bloqueadoAte`, tempos de desconexão e de limpeza, código de sala, limites de 2 a 4 pilotos e `MAX_SALAS`. O jogador continua sendo a sessão do socket, nunca um id enviado pelo cliente.

### 14.2 Variáveis

Lidas só em `server-java/src/main/java/corrida/config/Propriedades.java`, com padrão e validação. Nomes iguais aos do Node, mais `PORT_SOCKET`.

| Variável | Padrão Java | Papel |
|---|---|---|
| `PORT` | `8080` | HTTP, só `/healthz` |
| `PORT_SOCKET` | `9092` | Socket.IO. **Não existe no Node.** |
| `HOST` | `0.0.0.0` | As duas portas |
| `CORS_ORIGIN` | *(vazio)* | Lista separada por vírgula. Vazia = qualquer origem (desenvolvimento) |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn` ou `error` |
| `TEMPO_DESCONEXAO_MS` | `20000` | Igual ao Node |
| `TEMPO_LIMPEZA_SALA_MS` | `300000` | Igual ao Node |
| `MAX_SALAS` | `100` | Igual ao Node |
| `APP_VERSION` | `dev` | Vai no `/healthz` |

`GET /healthz` responde `200` com o mesmo JSON do Node: `{ "status": "ok", "versao", "uptime", "salas" }`. Logs em stdout, uma linha JSON por evento, sem token. No `SIGTERM`, avisa os clientes, para o Socket.IO e o Spring e sai em até 10 s.

### 14.3 Deploy (para a Maria Julia)

O front estático sai duas vezes do mesmo commit:

- `jogo-node.<dominio>` com `VITE_URL_BACKEND=https://api-node.<dominio>`
- `jogo-java.<dominio>` com `VITE_URL_BACKEND=https://api-java.<dominio>`

Não há host fixo no código. O caminho do Socket.IO é sempre `/socket.io`.

Nos containers, atrás do Caddy:

- `api-node.<dominio>` → container Node na porta `3000` (imagem do `Dockerfile` da raiz)
- `api-java.<dominio>` → `/socket.io/*` na porta `9092` e `/healthz` na porta `8080` (imagem de `server-java/Dockerfile`)

`infra/` e `.github/workflows/deploy.yml` continuam com a Maria Julia. O `ci.yml` ganhou um job que roda `./mvnw verify`, faz o `docker build` do Java e executa o contrato contra essa imagem.
