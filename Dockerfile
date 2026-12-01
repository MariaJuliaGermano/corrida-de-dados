# syntax=docker/dockerfile:1
# ==========================================================
# Corrida de Dados - imagem única (Express + Socket.IO + build do React)
# Contrato de deploy: seção 9.3 do docs/PLANO.md
# ==========================================================

# ---------- Estágio 1: instala tudo e gera o build do cliente ----------
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --no-audit --no-fund

COPY client/ client/
RUN npm run build -w client

# ---------- Estágio 2: só dependências de produção do servidor ----------
FROM node:22-alpine AS deps
WORKDIR /app

COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --omit=dev --workspace=server --no-audit --no-fund \
  && npm cache clean --force

# ---------- Estágio final ----------
FROM node:22-alpine
WORKDIR /app

ARG APP_VERSION=dev
ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    APP_VERSION=${APP_VERSION}

LABEL org.opencontainers.image.title="corrida-de-dados" \
      org.opencontainers.image.source="https://github.com/MariaJuliaGermano/corrida-de-dados" \
      org.opencontainers.image.version="${APP_VERSION}"

COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node server/package.json server/
COPY --chown=node:node server/src server/src
COPY --from=build --chown=node:node /app/client/dist client/dist

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/healthz" || exit 1

# node direto (sem npm) para o SIGTERM chegar ao processo e o encerramento ser limpo
CMD ["node", "server/src/index.js"]
