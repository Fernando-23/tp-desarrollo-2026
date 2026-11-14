# Imagen única para el deploy: Express sirve la API en /api y el build del front en el resto.

# Etapa 1: build del front. La API queda en el mismo origen, por eso la URL es relativa.
FROM node:24-alpine AS frontend

WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/backend/package.json ./packages/backend/package.json
COPY packages/frontend/package.json ./packages/frontend/package.json
RUN npm ci --workspace=frontend --include-workspace-root=false --no-audit --no-fund

COPY packages/frontend ./packages/frontend
ENV REACT_APP_API_URL=/api
RUN npm run build --workspace=frontend

# Etapa 2: backend con el build del front ya compilado.
FROM node:24-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY packages/backend/package.json ./packages/backend/package.json
RUN npm ci --omit=dev

COPY packages/backend/index.js ./packages/backend/index.js
COPY packages/backend/src ./packages/backend/src
COPY --from=frontend /app/packages/frontend/build ./packages/frontend/build

ENTRYPOINT [ "node", "packages/backend/index.js" ]
