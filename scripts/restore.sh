#!/usr/bin/env bash
# Restore backups safely.
#
# Safe modes (never touch the existing production database or uploads volume):
#   bash scripts/restore.sh db <db.dump> <new-database-name> [--replace]
#   bash scripts/restore.sh uploads <uploads.tar.gz> <new-empty-directory>
#
# Production restore (destructive, explicit confirmation required):
#   ALLOW_PRODUCTION_RESTORE=YES_RESTORE_PRODUCTION \
#     bash scripts/restore.sh db <db.dump> <production-db-name> --replace --production
#   ALLOW_PRODUCTION_RESTORE=YES_RESTORE_PRODUCTION \
#     bash scripts/restore.sh uploads-to-volume <uploads.tar.gz>
set -euo pipefail

# Prevent Git Bash on Windows from rewriting container paths like /app/uploads.
export MSYS_NO_PATHCONV=1
export MSYS2_ARG_CONV_EXCL='*'

cd "$(dirname "$0")/.."

COMPOSE=(docker compose -f docker-compose.prod.yml)
PROD_CONFIRMATION="YES_RESTORE_PRODUCTION"

usage() {
  cat <<'EOF'
Usage:
  scripts/restore.sh db <db.dump> <target-db> [--replace] [--production]
      Restore a database dump into <target-db>. In safe mode <target-db> must
      be a new temporary database name that is not the production database.
      "db" target: use --production and ALLOW_PRODUCTION_RESTORE=YES_RESTORE_PRODUCTION
      to restore into the production database (also requires --replace).

  scripts/restore.sh uploads <uploads.tar.gz> <target-directory>
      Extract an uploads archive into a new, empty directory for verification
      or migration. Never modifies the production uploads volume.

  scripts/restore.sh uploads-to-volume <uploads.tar.gz>
      Replace the contents of the production uploads volume. Requires the
      backend container to be stopped and ALLOW_PRODUCTION_RESTORE=YES_RESTORE_PRODUCTION.
EOF
}

require_file() {
  local file="$1"
  if [ ! -f "$file" ] || [ ! -s "$file" ]; then
    echo "Backup file not found or empty: ${file}" >&2
    exit 1
  fi
}

running_services() {
  "${COMPOSE[@]}" ps --status running --services 2>/dev/null | tr -d '\r' || true
}

prod_env_value() {
  # Read a single non-secret identifier from the database container itself.
  "${COMPOSE[@]}" exec -T db sh -c "printf %s \"\$$1\"" | tr -d '\r\n'
}

restore_db() {
  local dump_file="${1:-}"
  local target_db="${2:-}"
  local replace_flag="false"
  local production_flag="false"

  if [ -z "$dump_file" ] || [ -z "$target_db" ]; then
    usage >&2
    exit 1
  fi
  shift 2
  for arg in "$@"; do
    case "$arg" in
      --replace) replace_flag="true" ;;
      --production) production_flag="true" ;;
      *) echo "Unknown option: ${arg}" >&2; usage >&2; exit 1 ;;
    esac
  done

  require_file "$dump_file"

  if ! [[ "$target_db" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]]; then
    echo "Database name may only contain letters, digits, and underscores: ${target_db}" >&2
    exit 1
  fi

  if ! running_services | grep -qx "db"; then
    echo "The production database container is not running. Start the stack first." >&2
    exit 1
  fi

  local prod_db
  prod_db="$(prod_env_value POSTGRES_DB)"
  if [ -z "$prod_db" ]; then
    echo "Could not read POSTGRES_DB from the database container." >&2
    exit 1
  fi

  local is_prod="false"
  if [ "$target_db" = "$prod_db" ]; then
    is_prod="true"
  fi

  if [ "$is_prod" = "true" ] || [ "$production_flag" = "true" ]; then
    if [ "${ALLOW_PRODUCTION_RESTORE:-}" != "$PROD_CONFIRMATION" ]; then
      echo "Refusing to restore into the production database (${target_db})." >&2
      echo "Use a new temporary database name, e.g.: bash scripts/restore.sh db ${dump_file} jerlia_restore_test" >&2
      echo "For a deliberate production restore set ALLOW_PRODUCTION_RESTORE=${PROD_CONFIRMATION} and pass --production --replace." >&2
      exit 1
    fi
    if [ "$replace_flag" != "true" ]; then
      echo "Production restore requires --replace." >&2
      exit 1
    fi
    if [ "$production_flag" != "true" ] || [ "$is_prod" != "true" ]; then
      echo "The --production flag and target database ${prod_db} must be used together." >&2
      exit 1
    fi
    if running_services | grep -qx "backend"; then
      echo "Stop the backend before restoring production: docker compose -f docker-compose.prod.yml stop backend" >&2
      exit 1
    fi
  fi

  local exists
  exists="$("${COMPOSE[@]}" exec -T db sh -c 'psql -U "$POSTGRES_USER" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '\''$1'\''"' _ "$target_db" | tr -d '\r\n ')" || true
  if [ "$exists" = "1" ] && [ "$replace_flag" != "true" ]; then
    echo "Database \"${target_db}\" already exists. Choose a new name, or pass --replace to overwrite only that target database." >&2
    exit 1
  fi

  if [ "$exists" = "1" ]; then
    echo "Dropping existing target database \"${target_db}\"..."
    "${COMPOSE[@]}" exec -T db sh -c 'dropdb -U "$POSTGRES_USER" --force "$1"' _ "$target_db"
  fi

  echo "Creating database \"${target_db}\"..."
  "${COMPOSE[@]}" exec -T db sh -c 'createdb -U "$POSTGRES_USER" "$1"' _ "$target_db"

  echo "Restoring ${dump_file} into \"${target_db}\"..."
  if ! "${COMPOSE[@]}" exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$1" --no-owner --no-privileges --exit-on-error' _ "$target_db" < "$dump_file"; then
    if [ "$is_prod" != "true" ]; then
      echo "Restore failed; removing the temporary database \"${target_db}\"." >&2
      "${COMPOSE[@]}" exec -T db sh -c 'dropdb -U "$POSTGRES_USER" --if-exists "$1"' _ "$target_db" || true
    fi
    exit 1
  fi

  echo "Database restore complete: \"${target_db}\"."
  if [ "$is_prod" = "true" ]; then
    echo "Start the backend again: docker compose -f docker-compose.prod.yml start backend"
  fi
}

restore_uploads_dir() {
  local tar_file="${1:-}"
  local target_dir="${2:-}"
  if [ -z "$tar_file" ] || [ -z "$target_dir" ]; then
    usage >&2
    exit 1
  fi
  require_file "$tar_file"
  if [ -e "$target_dir" ] && [ -n "$(ls -A "$target_dir" 2>/dev/null)" ]; then
    echo "Target directory already exists and is not empty: ${target_dir}" >&2
    exit 1
  fi
  mkdir -p "$target_dir"
  tar -xzf "$tar_file" -C "$target_dir"
  local count
  count="$(find "$target_dir" -type f | wc -l | tr -d ' ')"
  echo "Extracted ${count} file(s) into ${target_dir} (production uploads volume untouched)."
}

restore_uploads_volume() {
  local tar_file="${1:-}"
  if [ -z "$tar_file" ]; then
    usage >&2
    exit 1
  fi
  require_file "$tar_file"
  if [ "${ALLOW_PRODUCTION_RESTORE:-}" != "$PROD_CONFIRMATION" ]; then
    echo "Refusing to replace production uploads without ALLOW_PRODUCTION_RESTORE=${PROD_CONFIRMATION}." >&2
    exit 1
  fi
  if running_services | grep -qx "backend"; then
    echo "Stop the backend before restoring uploads: docker compose -f docker-compose.prod.yml stop backend" >&2
    exit 1
  fi
  echo "Replacing production uploads volume contents from ${tar_file}..."
  # The backend image runs as the non-root node user, which owns /app/uploads.
  "${COMPOSE[@]}" run --rm --no-deps -T --entrypoint sh backend -c \
    'set -eu; find /app/uploads -mindepth 1 -delete; tar -xzf - -C /app/uploads' < "$tar_file"
  echo "Uploads restore complete. Start the backend again: docker compose -f docker-compose.prod.yml start backend"
}

command="${1:-}"
case "$command" in
  db)
    shift
    restore_db "$@"
    ;;
  uploads)
    shift
    restore_uploads_dir "$@"
    ;;
  uploads-to-volume)
    shift
    restore_uploads_volume "$@"
    ;;
  *)
    usage >&2
    exit 1
    ;;
esac
