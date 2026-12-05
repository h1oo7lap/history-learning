import 'dotenv/config';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Client } from 'pg';

const DB = 'history_learning_backfill_test';
const MIGRATION = '20261125_interactive_activity_foundation';
const MIGRATION_SHA = 'dcc216704e4941979a0eff3b533d4b47a5dad49c06bed2068606249c33a6148a';
const FOREIGN_KEY = 'node_activity_progress_interactive_evidence_fkey';
const CHECK = 'node_activity_progress_single_evidence_check';
let phase = 'validate-test-url';

async function main() {
  const raw = process.env.DATABASE_URL;
  const target = new URL(raw ?? '');
  if (!['postgresql:', 'postgres:'].includes(target.protocol) ||
      decodeURIComponent(target.pathname) !== `/${DB}` ||
      (target.searchParams.get('schema') ?? 'public') !== 'public') {
    throw new Error('Requires history_learning_backfill_test in schema public');
  }

  const pg = new Client({ connectionString: raw, connectionTimeoutMillis: 5000 });
  try {
    phase = 'verify-database';
    await pg.connect();
    const identity = await pg.query<{ name: string }>('SELECT current_database() AS name');
    if (identity.rows[0]?.name !== DB) throw new Error('Unexpected connected database');
    console.log(`PROGRESS_REPAIR_DB_VERIFIED ${DB}`);

    phase = 'start-transaction';
    await pg.query('BEGIN');
    await pg.query("SET LOCAL search_path TO public");
    await pg.query("SET LOCAL lock_timeout = '5s'");
    await pg.query("SET LOCAL statement_timeout = '30s'");
    await pg.query("SELECT pg_advisory_xact_lock(hashtextextended('a212c-p07a-progress-schema', 0))");

    phase = 'activity-attempts';
    const objects = await pg.query<{ attempts: boolean; ledger: boolean }>(`
      SELECT to_regclass('public.activity_attempts') IS NOT NULL AS attempts,
             to_regclass('public._prisma_migrations') IS NOT NULL AS ledger
    `);
    const existing = objects.rows[0]!;
    if (!existing.attempts) {
      const sql = readFileSync(`prisma/migrations/${MIGRATION}/migration.sql`, 'utf8')
        .replace(/\r\n/g, '\n').trim();
      if (createHash('sha256').update(sql).digest('hex') !== MIGRATION_SHA) {
        throw new Error('Unexpected local migration');
      }
      const tableSql = sql.slice(sql.indexOf('CREATE TABLE "activity_attempts"'), sql.indexOf('ALTER TABLE "node_activity_progress"'));
      await pg.query(tableSql);
    }

    phase = 'activity-types';
    await pg.query("ALTER TYPE public.\"NodeActivityType\" ADD VALUE IF NOT EXISTS 'MINIGAME'");
    await pg.query("ALTER TYPE public.\"NodeActivityType\" ADD VALUE IF NOT EXISTS 'SIMULATION'");

    phase = 'progress-column';
    await pg.query('ALTER TABLE public.node_activity_progress ADD COLUMN IF NOT EXISTS "activityAttemptId" TEXT');
    const column = await pg.query<{ data_type: string; is_nullable: string }>(`
      SELECT data_type, is_nullable FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'node_activity_progress'
        AND column_name = 'activityAttemptId'
    `);
    if (column.rows[0]?.data_type !== 'text' || column.rows[0].is_nullable !== 'YES') {
      throw new Error('Unexpected activityAttemptId column definition');
    }

    phase = 'progress-constraints';
    const constraints = await pg.query<{ conname: string; convalidated: boolean }>(`
      SELECT conname, convalidated FROM pg_constraint
      WHERE conrelid = 'public.node_activity_progress'::regclass AND conname IN ($1, $2)
    `, [FOREIGN_KEY, CHECK]);
    const found = new Map(constraints.rows.map(row => [row.conname, row.convalidated]));
    if (!found.has(FOREIGN_KEY)) {
      await pg.query(`
        ALTER TABLE public.node_activity_progress
        ADD CONSTRAINT "node_activity_progress_interactive_evidence_fkey"
        FOREIGN KEY ("activityAttemptId", "nodeProgressId", "activityId", "nodeId", "userId")
        REFERENCES public.activity_attempts("id", "nodeProgressId", "activityId", "nodeId", "userId")
        ON DELETE RESTRICT ON UPDATE CASCADE
      `);
    } else if (!found.get(FOREIGN_KEY)) {
      await pg.query('ALTER TABLE public.node_activity_progress VALIDATE CONSTRAINT "node_activity_progress_interactive_evidence_fkey"');
    }
    if (!found.has(CHECK)) {
      await pg.query(`
        ALTER TABLE public.node_activity_progress
        ADD CONSTRAINT "node_activity_progress_single_evidence_check"
        CHECK (num_nonnulls("lessonCompletionId", "quizAttemptId", "activityAttemptId") <= 1)
      `);
    } else if (!found.get(CHECK)) {
      await pg.query('ALTER TABLE public.node_activity_progress VALIDATE CONSTRAINT "node_activity_progress_single_evidence_check"');
    }

    phase = 'inspect-migration-history';
    let history = 'NO_LEDGER';
    if (existing.ledger) {
      const planned = await pg.query<{ finished: boolean; unresolved: boolean }>(`
        SELECT
          COALESCE(bool_or(finished_at IS NOT NULL AND rolled_back_at IS NULL), false) AS finished,
          COALESCE(bool_or(finished_at IS NULL AND rolled_back_at IS NULL), false) AS unresolved
        FROM public._prisma_migrations WHERE migration_name = $1
      `, [MIGRATION]);
      history = planned.rows[0]?.unresolved ? 'UNRESOLVED' : planned.rows[0]?.finished ? 'RECORDED' : 'NOT_RECORDED';
    }

    phase = 'commit';
    await pg.query('COMMIT');
    console.log(`PROGRESS_REPAIR_MIGRATION_HISTORY ${history}`);
    console.log('PROGRESS_REPAIR_OK');
  } catch (error) {
    await pg.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    await pg.end().catch(() => undefined);
  }
}

main().catch((error: unknown) => {
  const info = error as { code?: unknown; message?: unknown } | undefined;
  const code = typeof info?.code === 'string' && /^[A-Z0-9_]+$/.test(info.code) ? info.code : 'ERROR';
  const text = info?.message;
  const known = [
    'Requires history_learning_backfill_test in schema public',
    'Unexpected connected database', 'Unexpected local migration', 'Unexpected activityAttemptId column definition',
  ];
  console.error(`PROGRESS_REPAIR_FAILED phase=${phase} code=${code}${typeof text === 'string' && known.includes(text) ? ` ${text}` : ''}`);
  process.exitCode = 1;
});
