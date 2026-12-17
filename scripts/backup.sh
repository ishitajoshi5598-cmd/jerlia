#!/usr/bin/env bash
# Back up the production PostgreSQL database and uploaded images into backups/<UTC timestamp>/.
# Usage: bash scripts/backup.sh
set -euo pipefail

# Prevent Git Bash on Windows from rewriting container paths like /app/uploads.
export MSYS_NO_PATHCONV=1
export MSYS2_ARG_CONV_EXCL='*'

cd "$(dirname "$0")/.."

COMPOSE=(docker compose -f docker-compose.prod.yml)

running_services() {
  "${COMPOSE[@]}" ps --status running --services 2>/dev/null | tr -d '\r' || true
}

if ! running_services | grep -qx "db"; then
  echo "The production database container is not running. Start the production stack first." >&2
  exit 1
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "docker is required." >&2
  exit 1
fi

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
backup_dir="backups/${timestamp}"
mkdir -p "$backup_dir"

# Custom-format dump: compact, restorable with pg_restore, includes schema + data.
"${COMPOSE[@]}" exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "${backup_dir}/db.dump"

if running_services | grep -qx "backend"; then
  "${COMPOSE[@]}" exec -T backend tar -czf - -C /app/uploads . > "${backup_dir}/uploads.tar.gz"
else
  echo "Warning: backend container is not running; skipped the uploads archive." >&2
fi

if [ ! -s "${backup_dir}/db.dump" ]; then
  echo "Database backup is empty; aborting." >&2
  exit 1
fi

files=(db.dump)
if [ -f "${backup_dir}/uploads.tar.gz" ]; then
  if [ ! -s "${backup_dir}/uploads.tar.gz" ]; then
    echo "Uploads backup is empty; aborting." >&2
    exit 1
  fi
  files+=(uploads.tar.gz)
fi

if command -v sha256sum >/dev/null 2>&1; then
  ( cd "$backup_dir" && sha256sum "${files[@]}" > SHA256SUMS )
else
  ( cd "$backup_dir" && shasum -a 256 "${files[@]}" > SHA256SUMS )
fi

echo "Backup written to ${backup_dir}/"
ls -lh "$backup_dir"
