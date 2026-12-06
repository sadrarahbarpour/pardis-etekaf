#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
mkdir -p "$BACKUP_DIR"

STAMP="$(date +%Y%m%d_%H%M%S)"
OUT_FILE="$BACKUP_DIR/pardis_etekaf_${STAMP}.sql.gz"

echo "[backup] Creating PostgreSQL backup: $OUT_FILE"
docker exec pardis_etekaf_db pg_dump -U pardis_user pardis_etekaf | gzip > "$OUT_FILE"

# حذف نسخه‌های پشتیبان قدیمی‌تر از ۳۰ روز
find "$BACKUP_DIR" -name "pardis_etekaf_*.sql.gz" -type f -mtime +30 -delete
echo "[backup] Completed successfully."
