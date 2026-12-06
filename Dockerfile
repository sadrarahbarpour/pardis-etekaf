FROM node:22-alpine AS base
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=7860
ENV SMS_PROVIDER=sandbox
ENV COOKIE_SECURE=true
ENV COOKIE_SAMESITE=none
ENV PG_DATA_DIR=/app/storage/pgdata
ENV CHROME_PATH=/usr/bin/chromium-browser

RUN apk add --no-cache chromium nss freetype harfbuzz ca-certificates ttf-freefont && \
    adduser -D -u 1000 user

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/src ./src
COPY --from=builder /app/scripts ./scripts

RUN mkdir -p /app/storage/uploads /app/storage/pgdata && chown -R user:user /app/storage
USER user

EXPOSE 7860
CMD ["node", "scripts/start-prod.mjs"]
