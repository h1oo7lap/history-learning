import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Prisma } from '../../src/generated/prisma/client';

const TIMED = '20261127_timed_activity_sessions';
const REQUESTS = '20261127_timed_start_request_mapping';
const hashes = {
  [TIMED]: 'd133b2698471cc619a180670551c30de6eae30e8f755243d4a63b8dc6b0a673e',
  [REQUESTS]: '95ca69dd4ccd58e005f7ae42cddd221ae82455a9124f5d21853a0e3dad476675',
};

function migration(name: keyof typeof hashes) {
  const sql = readFileSync(join(__dirname, '..', 'migrations', name, 'migration.sql'), 'utf8').replace(/\r\n/g, '\n').trim();
  if (createHash('sha256').update(sql).digest('hex') !== hashes[name]) throw new Error(`REVIEW_LOCAL_MIGRATION ${name}`);
  // These two verified files contain only simple SQL statements.
  return sql.split(';').map(part => part.trim()).filter(part => part && part !== 'BEGIN' && part !== 'COMMIT');
}

type Table = {
  sessions: boolean; events: boolean; requests: boolean; attempts: boolean;
  initialIndexes: boolean; mappingIndex: boolean; timedEnum: boolean; evidence: boolean;
};
async function schema(tx: Prisma.TransactionClient) {
  const [row] = await tx.$queryRaw<Table[]>`
    SELECT
      to_regclass('public.timed_activity_sessions') IS NOT NULL AS sessions,
      to_regclass('public.timed_activity_events') IS NOT NULL AS events,
      to_regclass('public.timed_activity_start_requests') IS NOT NULL AS requests,
      to_regclass('public.activity_attempts') IS NOT NULL AS attempts,
      to_regclass('public.timed_sessions_one_active_key') IS NOT NULL
        AND to_regclass('public.timed_events_request_key') IS NOT NULL AS "initialIndexes",
      to_regclass('public.timed_sessions_mapping_scope_key') IS NOT NULL AS "mappingIndex",
      to_regtype('public."TimedActivitySessionStatus"') IS NOT NULL AS "timedEnum",
      EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
        AND table_name='node_activity_progress' AND column_name='activityAttemptId') AS evidence
  `;
  if (!row?.attempts || !row.evidence) throw new Error('INTERACTIVE_SCHEMA_MISSING run the P07A TEST schema repair');
  if (row.sessions !== row.events || row.sessions !== row.timedEnum || row.sessions !== row.initialIndexes ||
      row.requests !== row.mappingIndex || (row.requests && !row.sessions)) {
    throw new Error('PARTIAL_TIMED_SCHEMA inspect timed migrations before publishing');
  }
  if (row.sessions) {
    await tx.timedActivitySession.findFirst();
    await tx.timedActivityEvent.findFirst();
  }
  if (row.requests) await tx.timedActivityStartRequest.findFirst();
  return row;
}

export async function prepareTimed(tx: Prisma.TransactionClient, mode: string) {
  const current = await schema(tx);
  const pending = [
    ...(!current.sessions ? [TIMED] as const : []),
    ...(!current.requests ? [REQUESTS] as const : []),
  ];
  if (!pending.length) return ['TIMED_SCHEMA_READY'];
  if (mode === '--verify-test') throw new Error('TIMED_SCHEMA_NOT_READY');
  const steps = pending.map(name => ({ name, sql: migration(name) }));
  if (mode !== '--apply-test') return steps.map(({ name }) => `TIMED_SCHEMA_PENDING ${name}`);
  for (const step of steps) {
    for (const statement of step.sql) await tx.$executeRawUnsafe(statement);
  }
  const result = await schema(tx);
  if (!result.sessions || !result.requests) throw new Error('TIMED_SCHEMA_READBACK_FAILED');
  return steps.map(({ name }) => `TIMED_SCHEMA_APPLIED ${name}`);
}
