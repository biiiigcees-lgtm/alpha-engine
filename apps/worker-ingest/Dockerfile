FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
COPY packages/ ./packages/
COPY apps/worker-ingest/ ./apps/worker-ingest/

RUN npm ci --only=production

WORKDIR /app/apps/worker-ingest

EXPOSE 8080

CMD ["node", "dist/index.js"]
