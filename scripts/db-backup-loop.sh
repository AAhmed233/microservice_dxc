#!/bin/sh
# Sauvegarde automatique et periodique de toutes les bases PostgreSQL.
# Lance en boucle par le service "db-backup" declare dans docker-compose.yml.
set -e

BACKUP_DIR=/backups
INTERVAL_SECONDS=${BACKUP_INTERVAL_SECONDS:-21600}   # 6h par defaut
RETENTION_DAYS=${BACKUP_RETENTION_DAYS:-7}

mkdir -p "$BACKUP_DIR"

while true; do
  ts=$(date +%Y-%m-%d_%H%M%S)
  for entry in accounts-db:accounts:accounts auth-db:auth:auth payments-db:payments:payments cards-db:cards:cards loans-db:loans:loans; do
    host=$(echo "$entry" | cut -d: -f1)
    user=$(echo "$entry" | cut -d: -f2)
    db=$(echo "$entry" | cut -d: -f3)
    out_file="$BACKUP_DIR/${db}_${ts}.sql"
    if PGPASSWORD="$user" pg_dump --clean --if-exists -h "$host" -U "$user" "$db" > "$out_file" 2>/dev/null; then
      echo "[db-backup] $db OK -> ${db}_${ts}.sql"
    else
      echo "[db-backup] $db ECHEC (base injoignable ?)"
      rm -f "$out_file"
    fi
  done
  find "$BACKUP_DIR" -name '*.sql' -mtime +"$RETENTION_DAYS" -delete
  echo "[db-backup] prochaine sauvegarde dans ${INTERVAL_SECONDS}s"
  sleep "$INTERVAL_SECONDS"
done
