#!/usr/bin/env bash
set -euo pipefail

# Respaldo lógico diario de PostgreSQL con retención de 14 días (CES03N2 / CES02N2)
# Programar en cron del VPS: 0 2 * * * /ruta/agromarket-mantaro/infra/backup-db.sh

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"
source .env 2>/dev/null || true

BACKUP_DIR="$ROOT_DIR/infra/backups"
mkdir -p "$BACKUP_DIR"

TIMESTAMP="$(TZ=America/Lima date +%Y%m%d_%H%M%S)"
OUT_FILE="$BACKUP_DIR/agromarket_${TIMESTAMP}.sql.gz"

docker compose exec -T postgres pg_dump \
  -U "${POSTGRES_USER:-agromarket}" \
  -d "${POSTGRES_DB:-agromarket_mantaro}" \
  --clean --if-exists | gzip > "$OUT_FILE"

# Retención de últimos 14 días
find "$BACKUP_DIR" -name "agromarket_*.sql.gz" -mtime +14 -delete
echo "[OK] Respaldo generado: $OUT_FILE"
