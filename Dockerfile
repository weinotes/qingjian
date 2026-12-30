# Copyright 2026 Davey Wong <wgwcko@gmail.com>
# SPDX-License-Identifier: Apache-2.0

# syntax=docker/dockerfile:1
FROM node:24-alpine AS base
ENV PNPM_HOME="/pnpm" \
    PATH="/pnpm:$PATH" \
    NEXT_TELEMETRY_DISABLED=1
RUN apk add --no-cache libc6-compat openssl \
    && corepack enable \
    && corepack prepare pnpm@12.16.1 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/config/package.json packages/config/package.json
COPY packages/core/package.json packages/core/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/tokens/package.json packages/tokens/package.json
COPY packages/ui/package.json packages/ui/package.json
RUN pnpm install --frozen-lockfile

FROM base AS builder
ENV NODE_OPTIONS="--max-old-space-size=4096" \
    DATABASE_URL="postgres://qingjian:qingjian@localhost:5432/qingjian" \
    BETTER_AUTH_SECRET="build-time-placeholder-secret-please-override-at-runtime" \
    BETTER_AUTH_URL="http://localhost:3000" \
    PUBLIC_BASE_URL="http://localhost:3000" \
    APP_DOMAIN="localhost"
COPY --from=deps /app ./
COPY . .
RUN pnpm --filter @qingjian/web build

FROM base AS runner
ENV NODE_ENV="production" \
    PORT="3000" \
    HOSTNAME="0.0.0.0" \
    UPLOAD_DIR="/data/uploads" \
    STORAGE_DRIVER="local"
RUN addgroup -S qingjian && adduser -S nextjs -G qingjian \
    && mkdir -p /data/uploads \
    && chown -R nextjs:qingjian /data
COPY --from=builder --chown=nextjs:qingjian /app ./
USER nextjs
EXPOSE 3000
CMD ["pnpm", "--filter", "@qingjian/web", "start"]
