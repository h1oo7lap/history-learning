# Stage 14 — Disposable PostgreSQL smoke test

This is an **optional local test** for Windows PowerShell with Docker Desktop. It does not connect to any configured project database, publish ports, mount local database volumes, or invoke Prisma migrate. It creates a fresh container `history-stage14-isolated`, replays baseline migrations in sorted directory order, applies Stage 12 draft and Stage 13 guards, checks trigger count, and destroys the container in `finally`.

## Setup
Copy `run-stage14.ps1`, `stage12_migration.REVIEW_ONLY.sql`, and `stage13_guards.REVIEW_ONLY.sql` into `api/scripts/stage14/`. The script expects `api/prisma/migrations` and is written to be run from its own directory via `./run-stage14.ps1`.

**Important:** This package's script must be located in `api/scripts/stage14/` and the baseline path is derived relative to the script; adjust if your folder differs. No need for `pnpm install`.

## Known limitations
- Compiles SQL only; no positive/negative business-rule fixture tests or concurrency tests yet.
- Uses a disposable empty database. Does not verify existing data or live migration history.
- Docker image `pgvector/pgvector:pg16` may need to be downloaded.
- Some Prisma migrations may depend on extension permissions; the image includes pgvector.
- Never execute review SQL against the existing database.
