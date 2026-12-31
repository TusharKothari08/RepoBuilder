FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json tsconfig.json ./
RUN npm ci

COPY src ./src
RUN npm run build

FROM node:20-alpine AS runner

WORKDIR /app

RUN addgroup -S repopilot && adduser -S repopilot -G repopilot

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
RUN mkdir -p /app/uploads/repos && chown -R repopilot:repopilot /app

USER repopilot

EXPOSE 5000

ENV NODE_ENV=production

CMD ["node", "dist/index.js"]
