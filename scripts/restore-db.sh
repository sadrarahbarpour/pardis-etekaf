#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: $0 <path-to-backup.sql.gz>"
  exit 1
fi

BACKUP_FILE="$1"
echo "[restore] Restoring $BACKUP_FILE into pardis_etekaf_db..."
gunzip -c "$BACKUP_FILE" | docker exec -i pardis_etekaf_db psql -U pardis_user -d pardis_etekaf
echo "[restore] Completed."
