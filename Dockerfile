FROM node:24-alpine AS client
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY public ./public
COPY scripts/build-client.mjs ./scripts/
RUN npm run build:client

FROM node:24-alpine
WORKDIR /app
RUN apk add --no-cache poppler-utils poppler-data
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY --chown=node:node . .
COPY --from=client --chown=node:node /app/.build/ ./public/
RUN mkdir -p /app/.data && chown node:node /app/.data
USER node
ENV HOST=0.0.0.0 PORT=3210 DATA_DIR=/app/.data NODE_ENV=production PDF_PARSER=cloud
EXPOSE 3210
CMD ["node", "server.mjs"]
