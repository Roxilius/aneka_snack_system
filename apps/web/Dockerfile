# syntax=docker/dockerfile:1
# Build context = ROOT monorepo (ci.yml build-image: context: .) karena apps/web bergantung
# pada paket workspace @anekasnack/* + pnpm-lock di root.

# ---- Base: Node 22 + pnpm via corepack ----
FROM node:22-alpine AS base
RUN apk upgrade --no-cache
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /app

# ---- Builder: install seluruh workspace lalu build web ----
FROM base AS builder
ENV NEXT_TELEMETRY_DISABLED=1
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter web build
RUN mkdir -p apps/web/public

# ---- Runner: hanya artefak standalone ----
FROM node:22-alpine AS runner
RUN apk upgrade --no-cache && \
  rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001
WORKDIR /app

# Output standalone monorepo: server.js di apps/web/, node_modules di root standalone.
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public

USER nextjs
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
