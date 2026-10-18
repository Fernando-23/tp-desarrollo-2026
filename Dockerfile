FROM node:24-alpine

WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/backend/package.json ./packages/backend/package.json
RUN npm ci --omit=dev

COPY packages/backend/index.js ./packages/backend/index.js
COPY packages/backend/src ./packages/backend/src

ENTRYPOINT [ "node", "packages/backend/index.js" ]