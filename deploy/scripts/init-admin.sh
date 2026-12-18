#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
COMPOSE_FILE="${COMPOSE_FILE:-$ROOT_DIR/docker-compose.prod.yml}"

compose() {
  docker compose -f "$COMPOSE_FILE" --project-directory "$ROOT_DIR" "$@"
}

if [ $# -lt 2 ]; then
  echo "Usage: $0 <email> <password> [name]" >&2
  exit 1
fi

compose exec web pnpm --filter @qingjian/web init-admin -- "$@"
