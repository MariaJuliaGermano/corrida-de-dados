# Corrida de Dados Online

Jogo de corrida por turnos para 2 a 4 jogadores em **computadores diferentes** (Unidade 2).
O servidor (Node.js + Express + Socket.IO) é a única fonte da verdade: dado, movimento, turbo/óleo, vitória, placar e passagem de vez. O cliente (React + Vite) só envia intenções e desenha o estado recebido, **sem manipular o DOM diretamente**.

- Plano completo e decisões: [`docs/PLANO.md`](docs/PLANO.md)
- Jogo entregue na U1 (intacto, referência de regras e CSS): [`u1/`](u1/)

> **Status:** etapa 1 da seção 12 (repositório base). Ainda não há salas nem partida: a página inicial mostra a capa da U1 e se o navegador conectou ao servidor pelo Socket.IO.

## Requisitos

- Node.js 22 (`nvm use` lê o `.nvmrc`)
- Docker (opcional, para testar a imagem do deploy)

## Comandos

```bash
npm install        # na raiz (npm workspaces: server e client)
npm run dev        # servidor (porta 3000, com reload) + Vite (porta 5173, com proxy de /socket.io)
npm test           # testes do servidor (node:test)
npm run lint       # ESLint + verificação "sem DOM"
npm run build      # build de produção do cliente (client/dist)
npm start          # servidor em modo produção, servindo o build na porta 3000
```

Em desenvolvimento, abra **http://localhost:5173**. Depois de `npm run build && npm start`, abra **http://localhost:3000**.

## Docker (critério de pronto do deploy, seção 9.5)

```bash
cp .env.example .env
docker build --build-arg APP_VERSION=teste -t corrida:teste .
docker run --rm -p 3000:3000 --env-file .env -e NODE_ENV=production corrida:teste
curl http://localhost:3000/healthz   # {"status":"ok","versao":"teste","uptime":...,"salas":0}
docker stop <id>                     # encerra em menos de 10 s, com log "encerrado"
```

Ou, para rodar localmente: `docker compose up --build`.

## Estrutura

```
server/
  src/config.js      único lugar que lê process.env (padrões + validação)
  src/logger.js      uma linha JSON por evento em stdout/stderr, tokens mascarados
  src/app.js         Express + Socket.IO na mesma porta, /healthz, estáticos e fallback de SPA
  src/index.js       bootstrap e encerramento limpo (SIGTERM/SIGINT)
  test/              testes com node:test
client/
  vite.config.js     proxy de /socket.io e /healthz para :3000 em desenvolvimento
  src/main.jsx       ponto de montagem do React (único acesso ao DOM permitido)
  src/App.jsx        rotas / e /sala/:codigo
  src/socket.js      io() na mesma origem, sem URL fixa
  src/estilos/       CSS da U1 reaproveitado + app.css com os ajustes do React
scripts/verificar-sem-dom.sh   grep da regra "sem DOM" (usado no lint e na CI)
Dockerfile, .dockerignore, docker-compose.yml, .env.example, .github/workflows/ci.yml
```

## Regra "sem DOM"

Garantida em duas camadas (seção 3 do plano):

1. **ESLint** (`eslint.config.js`): no cliente, `document`, `window`, `location`, `confirm` etc. são globais proibidos; `querySelector`, `classList`, `addEventListener`, `showModal`, `element.style`, `innerHTML` e `ref` em JSX são sintaxe proibida; importar o modelo do servidor também é proibido.
2. **grep** (`scripts/verificar-sem-dom.sh`), que roda junto com o lint e na CI.

A única exceção é a linha `document.getElementById('raiz')` em `client/src/main.jsx`, que o React precisa para montar a aplicação.

## Mapa de requisitos

O mapa completo está na seção 11 do plano e será detalhado aqui na etapa 7.
