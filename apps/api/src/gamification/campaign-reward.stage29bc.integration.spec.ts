/** Stage 29B/C: real CampaignRewardService on one explicitly allowlisted disposable PG DB. */
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../common/prisma/prisma.service';
import { CampaignRewardService } from './campaign-reward.service';

const url = process.env.STAGE27_DISPOSABLE_DATABASE_URL;
const allowed = (() => {
  if (process.env.STAGE27_ALLOW_DISPOSABLE_TEST !== 'YES' || !url) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'postgresql:' && ['localhost', '127.0.0.1'].includes(u.hostname)
      && u.port === '55427' && u.pathname === '/history_stage27_test' && u.username === 'stage27';
  } catch { return false; }
})();
if (!allowed) throw new Error('BLOCKED: Stage29B/C requires explicitly enabled stage27 disposable PostgreSQL on localhost:55427');

const token = `s29bc_${process.pid}_${Date.now().toString(36)}`;
const id = (s: string) => `${token}_${s}`;
let db: PrismaService;
let service: CampaignRewardService;
const levelId = id('level');
const gradeId = id('grade');
const cardId = id('card');

async function fixture(suffix: string, expAmount = 13, withCard = false) {
  const userId = id(`${suffix}_user`);
  const campaignId = id(`${suffix}_campaign`);
  const releaseId = id(`${suffix}_release`);
  const policyId = id(`${suffix}_policy`);
  await db.user.create({data: {id: userId, email: `${userId}@example.invalid`, passwordHash: 'test-only', fullName: 'Stage29 disposable'}});
  await db.campaign.create({data: {id: campaignId, gradeId, slug: id(`${suffix}_slug`)}});
  await db.campaignRelease.create({data: {id: releaseId, campaignId, version: 1, title: 'Stage29 disposable'}});
  await db.campaignEnrollment.create({data: {id: id(`${suffix}_enroll`), userId, campaignId, releaseId, status: 'COMPLETED', completedAt: new Date()}});
  await db.rewardPolicy.create({data: {id: policyId, releaseId, scope: 'CAMPAIGN', expAmount, ...(withCard ? {cardId} : {})}});
  return {userId, campaignId, releaseId, policyId};
}
async function snapshot(userId: string) {
  const [user, grants, exps, cards] = await Promise.all([
    db.user.findUniqueOrThrow({where: {id: userId}}),
    db.rewardGrant.findMany({where: {userId}}),
    db.expTransaction.findMany({where: {userId}}),
    db.userCard.findMany({where: {userId}}),
  ]);
  return {totalExp: user.totalExp, grants, exps, cards};
}

beforeAll(async () => {
  db = new PrismaService({getOrThrow: (key: string) => {
    if (key !== 'DATABASE_URL') throw new Error(`Unexpected config ${key}`);
    return url!;
  }} as any);
  await db.$connect();
  const identity = await db.$queryRaw<Array<{db: string; usr: string; port: number}>>`
    SELECT current_database() AS db, current_user AS usr, inet_server_port() AS port`;
  if (identity[0]?.db !== 'history_stage27_test' || identity[0]?.usr !== 'stage27' || identity[0]?.port !== 5432) {
    throw new Error('BLOCKED: PostgreSQL identity mismatch');
  }
  service = new CampaignRewardService(db);
  await db.educationLevel.create({data: {id: levelId, code: id('levelcode'), name: 'Stage29 disposable'}});
  await db.grade.create({data: {id: gradeId, educationLevelId: levelId, code: id('gradecode'), name: 'Stage29 disposable'}});
  await db.historyCard.create({data: {id: cardId, slug: id('cardslug'), name: 'Stage29 disposable', type: 'ARTIFACT'}});
}, 30000);

afterAll(async () => { if (db) await db.$disconnect(); }, 30000);

describe.sequential('Stage 29B/C reward ledger on disposable PostgreSQL', () => {
  it('one claim gives EXP, card, and linked ledger; repeat is side-effect free', async () => {
    const f = await fixture('single', 13, true);
    const first = await service.claim({userId: f.userId, scope: 'CAMPAIGN', releaseId: f.releaseId});
    expect(first.alreadyClaimed).toBe(false);
    expect(first.expGained).toBe(13);
    expect(first.cardGranted).toBe(true);
    const after = await snapshot(f.userId);
    expect(after.totalExp).toBe(13);
    expect(after.grants).toHaveLength(1);
    expect(after.exps).toHaveLength(1);
    expect(after.cards).toHaveLength(1);
    expect(after.grants[0].expTransactionId).toBe(after.exps[0].id);
    const retry = await service.claim({userId: f.userId, scope: 'CAMPAIGN', releaseId: f.releaseId});
    expect(retry.alreadyClaimed).toBe(true);
    expect(await snapshot(f.userId)).toEqual(after);
  }, 30000);

  it('concurrent claims cannot double-credit the same campaign', async () => {
    const f = await fixture('race', 17);
    const results = await Promise.allSettled([
      service.claim({userId: f.userId, scope: 'CAMPAIGN', releaseId: f.releaseId}),
      service.claim({userId: f.userId, scope: 'CAMPAIGN', releaseId: f.releaseId}),
    ]);
    const fulfilled = results.filter(r => r.status === 'fulfilled');
    // A driver may abort a concurrent transaction. The invariant is exactly one committed credit.
    expect(fulfilled.length).toBeGreaterThanOrEqual(1);
    expect(fulfilled.filter(r => r.status === 'fulfilled' && !r.value.alreadyClaimed)).toHaveLength(1);
    const after = await snapshot(f.userId);
    expect(after.totalExp).toBe(17);
    expect(after.grants).toHaveLength(1);
    expect(after.exps).toHaveLength(1);
  }, 30000);

  it('unique EXP ledger conflict rolls back grant and user balance', async () => {
    const f = await fixture('rollback', 19);
    // Inject an ordinary, user-scoped unique conflict. No triggers or schema changes.
    const injected = await db.expTransaction.create({data: {
      userId: f.userId, type: 'CAMPAIGN_COMPLETION', referenceId: f.campaignId,
      amount: 19, description: 'Stage29 injected conflict',
    }});
    try {
      const before = await snapshot(f.userId);
      await expect(service.claim({userId: f.userId, scope: 'CAMPAIGN', releaseId: f.releaseId})).rejects.toThrow();
      expect(await snapshot(f.userId)).toEqual(before);
    } finally {
      // Remove only the synthetic conflict ledger, even if an assertion fails.
      await db.expTransaction.delete({where: {id: injected.id}});
    }

    const afterCleanup = await snapshot(f.userId);
    expect(afterCleanup.totalExp).toBe(0);
    expect(afterCleanup.grants).toHaveLength(0);
    expect(afterCleanup.exps).toHaveLength(0);
    expect(afterCleanup.cards).toHaveLength(0);
  }, 30000);
});
