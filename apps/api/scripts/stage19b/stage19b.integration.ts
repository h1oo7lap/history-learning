/** Stage 19B: executes the actual CampaignRewardService against a disposable PostgreSQL DB. */
import assert from 'node:assert/strict';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';
import { CampaignRewardService } from '../../src/gamification/campaign-reward.service';
import type { PrismaService } from '../../src/common/prisma/prisma.service';

const url = process.env.STAGE19B_DATABASE_URL;
if (!url || !/^postgresql:\/\/postgres:stage19b_only@127\.0\.0\.1:\d+\/stage19b_test$/.test(url)) {
  throw new Error('Refusing to run: expected disposable STAGE19B_DATABASE_URL on localhost');
}
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const service = new CampaignRewardService(prisma as unknown as PrismaService);
const userId = 's16_user';

async function snapshot() {
  const [user, grants, exps, cards] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    prisma.rewardGrant.findMany({ where: { userId } }),
    prisma.expTransaction.findMany({ where: { userId } }),
    prisma.userCard.findMany({ where: { userId } }),
  ]);
  return { totalExp: user.totalExp, grants, exps, cards };
}

async function main() {
  await prisma.$connect();
  const before = await snapshot();
  assert.equal(before.totalExp, 0);
  assert.equal(before.grants.length, 0);
  assert.equal(before.exps.length, 0);
  assert.equal(before.cards.length, 0);

  // Force the real database to reject card insertion AFTER grant and EXP writes.
  await prisma.$executeRawUnsafe(`CREATE FUNCTION stage19b_reject_card() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'stage19b injected card failure'; END; $$`);
  await prisma.$executeRawUnsafe(`CREATE TRIGGER stage19b_reject_card BEFORE INSERT ON "user_cards" FOR EACH ROW EXECUTE FUNCTION stage19b_reject_card()`);
  try {
    await assert.rejects(
      () => service.claim({ userId, scope: 'NODE', nodeId: 's16_node1' }),
      /stage19b injected card failure/,
    );
    const afterFailure = await snapshot();
    assert.deepEqual(afterFailure, before, 'Rollback must restore grant, EXP, cards and cached totalExp');
    console.log('PASS: injected Card failure rolled back RewardGrant, ExpTransaction, User.totalExp and UserCard.');
  } finally {
    await prisma.$executeRawUnsafe(`DROP TRIGGER IF EXISTS stage19b_reject_card ON "user_cards"`);
    await prisma.$executeRawUnsafe(`DROP FUNCTION IF EXISTS stage19b_reject_card()`);
  }

  const first = await service.claim({ userId, scope: 'NODE', nodeId: 's16_node1' });
  assert.equal(first.alreadyClaimed, false);
  assert.equal(first.expGained, 10);
  assert.equal(first.cardGranted, true);
  const afterFirst = await snapshot();
  assert.equal(afterFirst.totalExp, 10);
  assert.equal(afterFirst.grants.length, 1);
  assert.equal(afterFirst.exps.length, 1);
  assert.equal(afterFirst.cards.length, 1);
  assert.equal(afterFirst.grants[0]?.expTransactionId, afterFirst.exps[0]?.id);
  console.log('PASS: completed NODE granted exactly 10 EXP and one Card with linked ledger entry.');

  const duplicate = await service.claim({ userId, scope: 'NODE', nodeId: 's16_node1' });
  assert.equal(duplicate.alreadyClaimed, true);
  assert.deepEqual(await snapshot(), afterFirst);
  console.log('PASS: repeated NODE claim produced no side effects.');

  await assert.rejects(() => service.claim({ userId, scope: 'NODE', nodeId: 's16_node2' }));
  assert.deepEqual(await snapshot(), afterFirst);
  console.log('PASS: incomplete NODE rejected without side effects.');

  const race = await Promise.allSettled([
    service.claim({ userId, scope: 'CAMPAIGN', releaseId: 's16_release1' }),
    service.claim({ userId, scope: 'CAMPAIGN', releaseId: 's16_release1' }),
  ]);
  const rejected = race.filter((r) => r.status === 'rejected');
  if (rejected.length) throw new Error(`Concurrent claim failed: ${rejected.map((r) => String(r.reason)).join('; ')}`);
  const results = race.map((r) => (r as PromiseFulfilledResult<Awaited<ReturnType<typeof service.claim>>>).value);
  assert.equal(results.filter((r) => r.alreadyClaimed === false).length, 1);
  assert.equal(results.filter((r) => r.alreadyClaimed === true).length, 1);
  const afterRace = await snapshot();
  assert.equal(afterRace.totalExp, 60);
  assert.equal(afterRace.grants.length, 2);
  assert.equal(afterRace.exps.length, 2);
  assert.equal(afterRace.cards.length, 1);
  console.log('PASS: concurrent CAMPAIGN claims created one additional grant and 50 EXP only.');
  console.log('PASS: Stage 19B real Prisma/PostgreSQL integration checks.');
}

main().catch((err: unknown) => { console.error(err); process.exitCode = 1; })
  .finally(async () => { await prisma.$disconnect(); });
