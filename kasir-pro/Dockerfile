FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

FROM base AS builder
# VPS build (16 GB, tanpa swap) sempat membunuh proses `next build` di tengah
# "Creating an optimized production build" tanpa satu pun pesan galat. Batas
# heap membuat V8 melakukan GC lebih awal, bukan meminta memori sampai kernel
# menghentikan prosesnya. Telemetri dimatikan karena build tidak boleh
# bergantung pada jaringan keluar.
ENV NODE_OPTIONS="--max-old-space-size=3072"
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build
RUN npm prune --omit=dev

FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/package-lock.json ./package-lock.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/docker ./docker
COPY --from=builder /app/scripts/create-superadmin.js ./scripts/create-superadmin.js
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/src ./src
COPY --from=builder /app/tsconfig.json ./tsconfig.json

RUN chmod +x ./docker/start.sh
RUN chmod +x ./docker/start-worker.sh
RUN addgroup -S -g 1001 kadai && adduser -S -u 1001 -G kadai kadai \
    && mkdir -p /app/public/uploads /app/.next/cache \
    && chown -R kadai:kadai /app/public/uploads /app/.next
USER kadai

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=10 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["./docker/start.sh"]
