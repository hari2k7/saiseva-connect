#!/usr/bin/env bash
set -euo pipefail

if [ -z "${DATABASE_URL:-}" ]; then
  echo "::error::DATABASE_URL secret is not set!"
  exit 1
fi
if [ -z "${BACKUP_PASSPHRASE:-}" ]; then
  echo "::error::BACKUP_PASSPHRASE secret is not set!"
  exit 1
fi

mkdir -p "$BACKUP_DIR"
BACKUP_DATE=$(TZ='Asia/Kolkata' date +%Y-%m-%d)
DUMP_FILE="${BACKUP_DIR}/saiseva-backup-${BACKUP_DATE}.sql.gz"
ENCRYPTED_FILE="${BACKUP_DIR}/saiseva-backup-${BACKUP_DATE}.sql.gz.gpg"

PG_DUMP="/usr/lib/postgresql/${PG_MAJOR_VERSION}/bin/pg_dump"
"$PG_DUMP" --version
echo "Running pg_dump for public schema..."
"$PG_DUMP" "$DATABASE_URL" --schema=public --no-owner --no-privileges | gzip > "$DUMP_FILE"

FILESIZE=$(stat -c%s "$DUMP_FILE")
echo "Compressed dump size: $FILESIZE bytes"
MIN_BYTES=2048
if [ "$FILESIZE" -le "$MIN_BYTES" ]; then
  echo "::error::Database dump is too small ($FILESIZE bytes; must be > 2 KB)."
  exit 1
fi

echo "Validating decompressed dump contents..."
if ! zcat "$DUMP_FILE" | grep "CREATE TABLE public.activities" > /dev/null; then
  echo "::error::Dump validation failed: missing CREATE TABLE public.activities."
  exit 1
fi
if ! zcat "$DUMP_FILE" | grep "^COPY public.samithis" > /dev/null; then
  echo "::error::Dump validation failed: missing data for public.samithis."
  exit 1
fi

echo "Validation succeeded. Encrypting with GPG (AES-256)..."
printf '%s' "$BACKUP_PASSPHRASE" | gpg \
  --batch --yes --pinentry-mode loopback --passphrase-fd 0 \
  --symmetric --cipher-algo AES256 \
  -o "$ENCRYPTED_FILE" "$DUMP_FILE"

rm -f "$DUMP_FILE"
echo "BACKUP_FILE=${ENCRYPTED_FILE}" >> "$GITHUB_ENV"
echo "BACKUP_DATE=${BACKUP_DATE}" >> "$GITHUB_ENV"
