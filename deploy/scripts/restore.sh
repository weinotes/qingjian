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

if [ $# -lt 1 ]; then
  echo "Usage: $0 <db-dump-file> [uploads-tar-gz]"
  echo "Example: $0 backups/db-20261218-020000.dump backups/uploads-20261218-020000.tar.gz"
  exit 1
fi

DUMP_FILE="$1"
UPLOADS_FILE="${2:-}"

if [ ! -f "$DUMP_FILE" ]; then
  echo "Database dump not found: $DUMP_FILE" >&2
  exit 1
fi
if [ -n "$UPLOADS_FILE" ] && [ ! -f "$UPLOADS_FILE" ]; then
  echo "Uploads archive not found: $UPLOADS_FILE" >&2
  exit 1
fi

if [ "${FORCE:-}" != "1" ]; then
  echo "This will overwrite the current database${UPLOADS_FILE:+ and uploaded files}."
  read -r -p "Type 'yes' to continue: " answer
  if [ "$answer" != "yes" ]; then
    echo "Aborted."
    exit 1
  fi
fi

echo "[restore] restoring database..."
compose exec -T postgres sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner' < "$DUMP_FILE"

if [ -n "$UPLOADS_FILE" ]; then
  echo "[restore] restoring uploads..."
  compose exec -T web sh -c 'mkdir -p /data/uploads && find /data/uploads -mindepth 1 -delete && tar xzf - -C /data/uploads' < "$UPLOADS_FILE"
fi

echo "[restore] done. Check https://your-domain/healthz and sign in to verify."
