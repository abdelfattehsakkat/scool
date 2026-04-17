#!/usr/bin/env bash
# =============================================================================
# Scool — VPS Deploy Script
# Usage: ./scripts/deploy.sh [IMAGE_TAG]
#
# Run on your VPS after cloning the repo:
#   git clone https://github.com/YOUR_ORG/scool.git /opt/scool
#   cd /opt/scool
#   cp .env.prod.example .env.prod   # fill in your values
#   ./scripts/deploy.sh
#
# To deploy a specific image tag:
#   ./scripts/deploy.sh abc1234
# =============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
COMPOSE_FILE="$PROJECT_DIR/docker-compose.prod.yml"
ENV_FILE="$PROJECT_DIR/.env.prod"
IMAGE_TAG="${1:-latest}"

cd "$PROJECT_DIR"

# ── Validate environment ─────────────────────────────────────────────────────
if [[ ! -f "$ENV_FILE" ]]; then
  echo "ERROR: $ENV_FILE not found."
  echo "Copy .env.prod.example to .env.prod and fill in the values."
  exit 1
fi

# Export vars from .env.prod so docker compose picks them up
set -o allexport
# shellcheck source=/dev/null
source "$ENV_FILE"
set +o allexport

export IMAGE_TAG

# ── Login to GHCR ────────────────────────────────────────────────────────────
if [[ -n "${GHCR_TOKEN:-}" ]]; then
  echo "$GHCR_TOKEN" | docker login ghcr.io -u "${GHCR_USER:-github}" --password-stdin
  echo "Logged in to GHCR."
fi

# ── Pull latest images ───────────────────────────────────────────────────────
echo "Pulling images (tag: $IMAGE_TAG)..."
docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" pull api web

# ── Rolling restart ──────────────────────────────────────────────────────────
echo "Starting services..."
docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" up -d --remove-orphans

# ── Run Prisma migrations ────────────────────────────────────────────────────
echo "Running database migrations..."
docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" exec -T api \
  npx prisma migrate deploy \
  --schema=/app/packages/shared/prisma/schema.prisma

# ── Health check ─────────────────────────────────────────────────────────────
echo "Waiting for API health check..."
for i in {1..15}; do
  if curl -sf http://localhost:3001/health > /dev/null 2>&1; then
    echo "API is up."
    break
  fi
  if [[ $i -eq 15 ]]; then
    echo "ERROR: API did not become healthy in time."
    docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" logs --tail=50 api
    exit 1
  fi
  sleep 2
done

# ── Cleanup ───────────────────────────────────────────────────────────────────
echo "Cleaning up old images..."
docker image prune -f

echo ""
echo "Deploy complete! Image tag: $IMAGE_TAG"
