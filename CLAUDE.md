# CLAUDE.md: Corrida de Dados Online

Leia `docs/PLANO.md` antes de qualquer tarefa. Ele é a fonte das decisões. Se algo aqui ou lá parecer conflitar, pare e pergunte antes de seguir.

O jogo entregue na U1 está em `u1/` (HTML/CSS/JS puros). Use `u1/js/modelo.js` como referência das regras (ele é a base do `server/src/modelo`) e reaproveite o CSS de `u1/css/`. **Não altere nada dentro de `u1/`.**

## O projeto

É um jogo de corrida por turnos para 2 a 4 jogadores em **computadores diferentes**.
- **Backend:** Node.js 22 + Express + Socket.IO. É **autoritativo**: decide dado, movimento, turbo/óleo, vitória, placar e passagem de vez.
- **Frontend:** React + Vite + React Router. Só envia intenções e desenha o estado recebido.

## Regras inegociáveis

1. **Sem DOM direto no cliente.**
   - Proibido: `document.*`, `window.location`, `querySelector`, `classList`, `element.style`, `addEventListener` em `document`/`window`, `useRef` apontando para elemento, `<dialog>.showModal()` e `window.confirm`.
   - Use JSX, estado, props, `className`, `style={{}}` e handlers `on*`.
   - O `npm run lint` precisa passar.
2. **Regras de jogo só no servidor** (`server/src/modelo`). O cliente nunca importa o modelo nem calcula dado, posição ou vez. As faces aleatórias do dado durante a animação são só visuais.
3. **O servidor não confia no cliente.** O jogador é identificado pelo socket. Valide tudo em `validacao.js`: nome, vez, `bloqueadoAte` e anfitrião.
4. **As regras da U1 não mudam:** 6 joga de novo, casas 4/11/17 = +3, casas 8/15/21 = −3, chegada na casa 24, e quem larga gira a cada corrida.
5. **O contrato de eventos** está na seção 6 do plano. Mudou um evento? Atualize o plano no mesmo PR.

## Contrato de deploy (não quebrar: a Maria Julia depende disso)

- `process.env` é lido **somente** em `server/src/config.js`, com padrão e validação. Toda variável nova entra no `.env.example` no mesmo commit.
- As variáveis atuais são `NODE_ENV`, `PORT`, `HOST`, `CORS_ORIGIN`, `LOG_LEVEL`, `TEMPO_DESCONEXAO_MS`, `TEMPO_LIMPEZA_SALA_MS`, `MAX_SALAS` e `APP_VERSION`.
- **Uma porta** (`PORT`, padrão 3000, `HOST` 0.0.0.0) serve os estáticos do `client/dist`, o `/socket.io` e o `GET /healthz` → `200 {status, versao, uptime, salas}`.
- **Fallback de SPA:** rotas desconhecidas devolvem o `index.html`.
- O cliente conecta com `io()` na mesma origem, **sem URL fixa**. Em desenvolvimento, o proxy do Vite repassa `/socket.io`.
- **Logs** em stdout, uma linha por evento, nunca com tokens.
- **`SIGTERM`/`SIGINT`:** fechar o Socket.IO e o HTTP e sair em até 10 s.
- `app.set('trust proxy', 1)`.
- **Dockerfile** multi-stage, `node:22-alpine`, `USER node`, `EXPOSE 3000`, `HEALTHCHECK` em `/healthz` e `ARG APP_VERSION`.
- **Nunca** commitar `.env`, credenciais ou tokens.

## Fronteiras do repositório

- **Não altere** `infra/` nem `.github/workflows/deploy.yml`: são da Maria Julia (deploy).
- Mudanças em `Dockerfile`, `.env.example` ou `server/src/config.js` precisam de PR com revisão da Maria Julia.

## Comandos

```bash
npm install        # na raiz (workspaces)
npm run dev        # servidor + Vite
npm test           # testes do servidor
npm run lint       # ESLint, incluindo a regra "sem DOM"
npm run build      # build do cliente
npm start          # produção local (serve o build)
docker build --build-arg APP_VERSION=teste -t corrida:teste .
```

## Como trabalhar

- Branch por tarefa (`feat/...`, `fix/...`) e PR para a `master`. A CI precisa estar verde.
- Commits em português, no padrão Conventional Commits (`feat: entrar em sala por código`).
- Código, nomes e mensagens de interface em português, seguindo o estilo do `modelo.js` da U1.
- Toda regra nova no servidor ganha um teste. Use `Dado` com aleatoriedade injetada para testes previsíveis.
- Siga a ordem de etapas da seção 12 do plano.

## Pronto significa

`npm run lint` e `npm test` verdes, `docker build` funcionando, `/healthz` respondendo no container, e uma corrida completa jogada em 2 navegadores com `docker run`.
