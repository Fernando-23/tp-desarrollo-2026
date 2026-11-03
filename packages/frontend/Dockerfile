FROM node:24-alpine

WORKDIR /app
RUN chown node:node /app
USER node

COPY --chown=node:node package.json package-lock.json ./
COPY --chown=node:node packages/backend/package.json ./packages/backend/package.json
COPY --chown=node:node packages/frontend/package.json ./packages/frontend/package.json
RUN npm ci --workspace=frontend --include-workspace-root=false --no-audit --no-fund

COPY --chown=node:node packages/frontend ./packages/frontend

EXPOSE 3000
CMD ["npm", "run", "start", "--workspace=frontend"]
