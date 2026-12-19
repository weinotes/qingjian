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

echo "[upgrade] backing up before upgrading..."
"$SCRIPT_DIR/backup.sh"

echo "[upgrade] building new image..."
compose build

echo "[upgrade] applying database migrations..."
compose run --rm migrate

echo "[upgrade] recreating services..."
compose up -d --remove-orphans

echo "[upgrade] done. Verify https://<APP_DOMAIN>/healthz and the admin console."
