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

if [ -n "${QINGJIAN_IMAGE:-}" ]; then
  echo "[upgrade] pulling image ${QINGJIAN_IMAGE}..."
  compose pull
else
  echo "[upgrade] building new image..."
  compose build
fi

echo "[upgrade] applying database migrations..."
compose run --rm migrate

echo "[upgrade] recreating services..."
compose up -d --remove-orphans

echo "[upgrade] waiting for health check..."
healthy=0
for attempt in $(seq 1 30); do
  if compose exec -T web sh -c 'wget -qO- http://127.0.0.1:3000/healthz >/dev/null 2>&1'; then
    healthy=1
    break
  fi
  sleep 2
done
if [ "$healthy" != "1" ]; then
  echo "[upgrade] health check failed after 60s." >&2
  echo "[upgrade] inspect logs: docker compose -f $COMPOSE_FILE --project-directory $ROOT_DIR logs web worker" >&2
  echo "[upgrade] if needed, restore the pre-upgrade backup with deploy/scripts/restore.sh." >&2
  exit 1
fi

echo "[upgrade] done. Verify https://<APP_DOMAIN>/healthz and the admin console."
