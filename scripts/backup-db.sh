#!/usr/bin/env bash
# Sauvegarde locale de toutes les bases PostgreSQL de la stack (rollback en cas de donnee corrompue).
# Usage : ./scripts/backup-db.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKUP_DIR="$SCRIPT_DIR/../backups"
TIMESTAMP="$(date +%Y-%m-%d_%H%M%S)"

mkdir -p "$BACKUP_DIR"

# container:user:database
DATABASES=(
  "accounts-db:accounts:accounts"
  "auth-db:auth:auth"
  "payments-db:payments:payments"
  "cards-db:cards:cards"
  "loans-db:loans:loans"
)

echo "Sauvegarde des bases vers $BACKUP_DIR ..."

for entry in "${DATABASES[@]}"; do
  IFS=":" read -r container user db <<< "$entry"
  out_file="$BACKUP_DIR/${db}_${TIMESTAMP}.sql"
  if docker exec "$container" pg_dump --clean --if-exists -U "$user" "$db" > "$out_file" 2>/dev/null; then
    size=$(du -h "$out_file" | cut -f1)
    echo "  OK  $db -> $out_file ($size)"
  else
    echo "  ECHEC $db (conteneur $container injoignable ?)" >&2
    rm -f "$out_file"
  fi
done

echo "Termine."
echo "Pour restaurer : docker exec -i <conteneur> psql -U <user> <db> < backups/<fichier>.sql"
