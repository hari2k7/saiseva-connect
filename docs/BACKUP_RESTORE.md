# Database Backup & Restore Runbook

This guide covers the procedures for downloading, decrypting, and restoring automated database backups for **SaiSeva Connect**.

---

## 1. Backup Overview & Recovery Limits

Automated database backups are managed via the GitHub Actions workflow in [`.github/workflows/db-backup.yml`](../.github/workflows/db-backup.yml).

- **Backup Schedule**: Runs daily at `20:30 UTC` (~02:00 AM IST) and can also be triggered manually via `workflow_dispatch`.
- **Scope**: Complete schema and data for the `public` schema (`pg_dump --schema=public --no-owner --no-privileges`).
- **Encryption**: AES-256 symmetric encryption via GnuPG using the repository secret `BACKUP_PASSPHRASE`.
- **Storage**: GitHub Actions run artifacts.

### Recovery Limits (RPO & Retention)
> [!IMPORTANT]
> - **Recovery Point Objective (RPO)**: Up to **24 hours** of activity data can be lost between daily automated backups.
> - **Artifact Retention**: Backup artifacts stored on GitHub Actions **expire and are permanently deleted after 30 days**. Download backups periodically if long-term archival is required.

---

## 2. Safety Warnings

> [!CAUTION]
> **NEVER restore a backup directly over the active production database without a deliberate, verified decision.**
> 
> Always restore into a fresh, isolated scratch or staging database first to verify schema and data completeness before making any production changes.

---

## 3. Prerequisites

Ensure you have the following tools installed locally or on your recovery environment:
- **`gpg`** (GnuPG 2.x+)
- **`gzip`** / `gunzip`
- **`psql`** (matching the major version of the source database — **PostgreSQL 17**)
- The symmetric encryption passphrase (`BACKUP_PASSPHRASE`)

---

## 4. Step-by-Step Restoration Procedure

### Step 1: Download the Encrypted Artifact

#### Option A: Via GitHub Web Interface
1. Go to the repository on GitHub.
2. Navigate to the **Actions** tab.
3. In the left sidebar, click **Database Backup**.
4. Select the desired workflow run.
5. Scroll down to the **Artifacts** section and download `db-backup-YYYY-MM-DD`.
6. Unzip the downloaded archive to extract the `.sql.gz.gpg` file.

#### Option B: Via GitHub CLI (`gh`)
```bash
# List recent backup workflow runs
gh run list --workflow=db-backup.yml

# Download the artifact from a specific run
gh run download <RUN_ID> -n db-backup-YYYY-MM-DD -D ./restore-temp
cd ./restore-temp
```

---

### Step 2: Decrypt the Backup

Decrypt the `.sql.gz.gpg` file using `gpg`. You will be prompted interactively to enter the `BACKUP_PASSPHRASE`:

```bash
gpg --decrypt --yes \
  -o saiseva-backup-YYYY-MM-DD.sql.gz \
  saiseva-backup-YYYY-MM-DD.sql.gz.gpg
```

Or pass the passphrase non-interactively via stdin:
```bash
printf '%s' "$BACKUP_PASSPHRASE" | gpg \
  --batch --yes --pinentry-mode loopback --passphrase-fd 0 \
  --decrypt -o saiseva-backup-YYYY-MM-DD.sql.gz \
  saiseva-backup-YYYY-MM-DD.sql.gz.gpg
```

---

### Step 3: Decompress & Inspect (Optional)

You can decompress the file to inspect the raw SQL statements:

```bash
gunzip -k saiseva-backup-YYYY-MM-DD.sql.gz
head -n 40 saiseva-backup-YYYY-MM-DD.sql
```

Confirm that the header shows PostgreSQL 17 and that tables such as `public.activities`, `public.samithis`, and `public.users` are present.

---

### Step 4: Restore into a Fresh Database

> [!IMPORTANT]
> **The target database must be completely empty.**
> Do **NOT** run `database/schema.sql` beforehand; the backup dump contains all `CREATE TABLE`, `CREATE TYPE`, and constraint definitions and creates the schema itself. Running schema initialization first will cause relation already exists conflicts during restore.

Run `psql` with `-v ON_ERROR_STOP=1` so that any unexpected SQL error halts execution immediately instead of continuing with a partially loaded database:

```bash
# Using the decompressed SQL file:
psql -v ON_ERROR_STOP=1 "$TARGET_DATABASE_URL" -f saiseva-backup-YYYY-MM-DD.sql

# Or streaming directly from the gzip archive:
gunzip -c saiseva-backup-YYYY-MM-DD.sql.gz | psql -v ON_ERROR_STOP=1 "$TARGET_DATABASE_URL"
```

> [!NOTE]
> If connecting to a Supabase database instance on restrictive networks (e.g. IPv6-only or cloud firewalls), ensure your `$TARGET_DATABASE_URL` connects through the **Session Pooler** (port `5432`) rather than the direct connection.

---

### Step 5: Post-Restore Verification

Connect to the restored database and verify record counts across critical tables:

```sql
SELECT 'districts' AS table_name, count(*) AS total_rows FROM districts
UNION ALL
SELECT 'samithis', count(*) FROM samithis
UNION ALL
SELECT 'users', count(*) FROM users
UNION ALL
SELECT 'wings', count(*) FROM wings
UNION ALL
SELECT 'categories', count(*) FROM categories
UNION ALL
SELECT 'activity_types', count(*) FROM activity_types
UNION ALL
SELECT 'field_definitions', count(*) FROM field_definitions
UNION ALL
SELECT 'activities', count(*) FROM activities
UNION ALL
SELECT 'audit_log', count(*) FROM audit_log;
```

Verify that key activities and user accounts are intact before switching application connection strings.
