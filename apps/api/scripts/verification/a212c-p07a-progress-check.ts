import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';
import type { PrismaService } from '../../src/common/prisma/prisma.service';
import { CampaignService } from '../../src/campaign/campaign.service';

const TEST = 'history_learning_backfill_test';
const args = process.argv.slice(2);
const id = args[0];
let stage = 'validate';
const requiredColumns = [
  ['campaign_enrollments', 'releaseId'],
  ['campaign_releases', 'status'],
  ['campaign_nodes', 'identityId'],
  ['node_progress', 'nodeId'],
  ['node_activity_progress', 'quizAttemptId'],
  ['node_activity_progress', 'activityAttemptId'],
  ['node_activities', 'lessonRevisionId'],
  ['node_activities', 'quizRevisionId'],
  ['quiz_attempts', 'quizRevisionId'],
  ['reward_grants', 'nodeIdentityId'],
  ['reward_policies', 'cardId'],
] as const;

async function main() {
  if (args.length !== 1 || !id || !/^[a-z0-9]{1,64}$/.test(id)) throw new Error('INVALID_ENROLLMENT_ID');
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('DATABASE_URL_REQUIRED');
  const url = new URL(raw);
  if (!['postgresql:', 'postgres:'].includes(url.protocol) || decodeURIComponent(url.pathname) !== `/${TEST}`) {
    throw new Error('DATABASE_URL_MUST_TARGET_TEST');
  }
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: raw }) });
  try {
    stage = 'verify-database';
    const verified = await db.$queryRaw<{ name: string }[]>`SELECT current_database()::text AS name`;
    if (verified[0]?.name !== TEST) throw new Error('ACTUAL_DATABASE_MISMATCH');
    console.log(`PROGRESS_DB_VERIFIED ${TEST}`);

    await db.$transaction(async tx => {
      stage = 'inspect-schema';
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      const columns = await tx.$queryRaw<{ table_name: string; column_name: string }[]>`
        SELECT table_name, column_name
        FROM information_schema.columns
        WHERE table_schema = current_schema()
      `;
      const present = new Set(columns.map(col => `${col.table_name}.${col.column_name}`));
      const absent = requiredColumns.map(([table, column]) => `${table}.${column}`).filter(key => !present.has(key));
      if (absent.length) for (const key of absent) console.log(`PROGRESS_SCHEMA_MISSING ${key}`);
      else console.log('PROGRESS_SCHEMA_CHECK OK');

      stage = 'find-enrollment';
      const enrollment = await tx.campaignEnrollment.findUnique({ where: { id }, select: { userId: true } });
      if (!enrollment) throw new Error('ENROLLMENT_NOT_FOUND_IN_TEST');
      console.log('PROGRESS_ENROLLMENT_FOUND');

      const traced = {
        campaignEnrollment: {
          findFirst: async (args: Parameters<typeof tx.campaignEnrollment.findFirst>[0]) => {
            stage = 'campaignEnrollment.findFirst';
            return tx.campaignEnrollment.findFirst(args);
          },
        },
        rewardGrant: {
          findMany: async (args: Parameters<typeof tx.rewardGrant.findMany>[0]) => {
            stage = 'rewardGrant.findMany';
            return tx.rewardGrant.findMany(args);
          },
        },
        rewardPolicy: {
          findMany: async (args: Parameters<typeof tx.rewardPolicy.findMany>[0]) => {
            stage = 'rewardPolicy.findMany';
            const rows = await tx.rewardPolicy.findMany(args);
            stage = 'map-response';
            return rows;
          },
        },
      };
      const service = new CampaignService(traced as unknown as PrismaService);
      const result = await service.progress(enrollment.userId, id);
      console.log(`PROGRESS_OK nodes=${result.nodes.length} unlocks=${result.nodes.map(node => Number(node.unlocked)).join(',')}`);
    }, { timeout: 20000 });
  } finally {
    await db.$disconnect();
  }
}

const safeToken = (value: unknown) => typeof value === 'string' && /^[\w.:-]+$/.test(value) ? value : undefined;

main().catch((error: unknown) => {
  const failure = error as { name?: unknown; message?: unknown; code?: unknown; meta?: {
    modelName?: unknown; table?: unknown; column?: unknown; field?: unknown;
    driverAdapterError?: { cause?: { kind?: unknown; column?: unknown; table?: unknown; originalCode?: unknown } };
  } } | null;
  const meta = failure?.meta;
  const cause = meta?.driverAdapterError?.cause;
  const detail = [
    failure?.name, failure?.code, meta?.modelName, meta?.table, meta?.column, meta?.field,
    cause?.kind, cause?.originalCode, cause?.table, cause?.column,
  ].map(safeToken).filter(Boolean);
  // Only emit allowlisted local errors and validated names, never a raw exception or connection string.
  const known = [
    'INVALID_ENROLLMENT_ID', 'DATABASE_URL_REQUIRED', 'DATABASE_URL_MUST_TARGET_TEST',
    'ACTUAL_DATABASE_MISMATCH', 'ENROLLMENT_NOT_FOUND_IN_TEST',
  ];
  const message = safeToken(failure?.message);
  if (message && known.includes(message)) detail.push(message);
  console.error(`PROGRESS_FAILED stage=${stage} ${detail.join(' ')}`);
  process.exitCode = 1;
});
