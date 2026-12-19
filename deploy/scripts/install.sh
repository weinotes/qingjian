#!/usr/bin/env bash
# Copyright 2026 Davey Wong <wgwcko@gmail.com>
# SPDX-License-Identifier: Apache-2.0
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
COMPOSE_FILE="${COMPOSE_FILE:-$ROOT_DIR/docker-compose.prod.yml}"

compose() {
  docker compose -f "$COMPOSE_FILE" --project-directory "$ROOT_DIR" "$@"
}

echo "[install] checking environment file..."
if [ ! -f "$ROOT_DIR/.env" ]; then
  echo "Missing $ROOT_DIR/.env. Copy .env.production.example to .env and edit it first." >&2
  exit 1
fi

echo "[install] building image..."
compose build

echo "[install] running database migrations..."
compose run --rm migrate

echo "[install] starting services..."
compose up -d --remove-orphans

echo "[install] done."
echo "Open https://<APP_DOMAIN>/setup to finish first-run setup (organisation type, site profile, admin account)."
