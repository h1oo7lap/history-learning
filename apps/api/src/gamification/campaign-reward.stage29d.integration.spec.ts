/** Stage 29D: real CampaignRewardService on one explicitly allowlisted disposable PG DB. */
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
if (!allowed) throw new Error('BLOCKED: Stage29D requires explicitly enabled stage27 disposable PostgreSQL on localhost:55427');

const token = `s29d_${process.pid}_${Date.now().toString(36)}`;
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


async function nodeFixture(suffix: string, releaseCount = 1, card = false) {
  const userId = id(`${suffix}_user`);
  const campaignId = id(`${suffix}_campaign`);
  const identityId = id(`${suffix}_identity`);
  await db.user.create({data: {id:userId, email:`${userId}@example.invalid`, passwordHash:'test-only', fullName:'Stage29D disposable'}});
  await db.campaign.create({data:{id:campaignId, gradeId, slug:id(`${suffix}_slug`)}});
  await db.campaignNodeIdentity.create({data:{id:identityId,campaignId,stableKey:id(`${suffix}_stable`)}});
  const nodes: Array<{nodeId:string;releaseId:string;enrollmentId:string}> = [];
  for (let n=1; n<=releaseCount; n++) {
    const releaseId=id(`${suffix}_release_${n}`);
    const enrollmentId=id(`${suffix}_enrollment_${n}`);
    const nodeId=id(`${suffix}_node_${n}`);
    await db.campaignRelease.create({data:{id:releaseId,campaignId,version:n,title:'Stage29D disposable'}});
    await db.campaignNode.create({data:{id:nodeId,campaignId,releaseId,identityId,title:'Stage29D node',displayOrder:1}});
    if (n === 1) {
      await db.campaignEnrollment.create({data:{id:enrollmentId,userId,campaignId,releaseId,status:'IN_PROGRESS'}});
    } // Later release enrollment is created after prior enrollment is no longer active.
    await db.rewardPolicy.create({data:{id:id(`${suffix}_policy_${n}`),releaseId,nodeId,scope:'NODE',expAmount:11,...(card?{cardId}:{})}});
    nodes.push({nodeId,releaseId,enrollmentId});
  }
  return {userId,campaignId,identityId,nodes};
}
async function completeNode(f:Awaited<ReturnType<typeof nodeFixture>>, index:number) {
  const n=f.nodes[index];
  await db.nodeProgress.create({data:{id:id(`progress_${f.userId}_${index}`),userId:f.userId,releaseId:n.releaseId,enrollmentId:n.enrollmentId,nodeId:n.nodeId,status:'COMPLETED',completedAt:new Date()}});
}

describe.sequential('Stage 29D node and cross-release reward regression on disposable PostgreSQL', () => {
  it('rejects an incomplete node without ledger side effects', async () => {
    const f=await nodeFixture('incomplete');
    await expect(service.claim({userId:f.userId,scope:'NODE',nodeId:f.nodes[0].nodeId})).rejects.toThrow();
    const after=await snapshot(f.userId);
    expect(after.totalExp).toBe(0);
    expect(after.grants).toHaveLength(0);
    expect(after.exps).toHaveLength(0);
  },30000);

  it('completed node grants EXP once and retry does not mutate ledger', async () => {
    const f=await nodeFixture('completed');
    await completeNode(f,0);
    const first=await service.claim({userId:f.userId,scope:'NODE',nodeId:f.nodes[0].nodeId});
    expect(first.alreadyClaimed).toBe(false);
    expect(first.expGained).toBe(11);
    const after=await snapshot(f.userId);
    expect(after.totalExp).toBe(11);
    expect(after.grants).toHaveLength(1);
    expect(after.grants[0].nodeIdentityId).toBe(f.identityId);
    expect(after.exps).toHaveLength(1);
    expect(after.grants[0].expTransactionId).toBe(after.exps[0].id);
    const second=await service.claim({userId:f.userId,scope:'NODE',nodeId:f.nodes[0].nodeId});
    expect(second.alreadyClaimed).toBe(true);
    expect(await snapshot(f.userId)).toEqual(after);
  },30000);

  it('same stable node identity across releases cannot double-credit', async () => {
    const f=await nodeFixture('crossrelease',2);
    await completeNode(f,0);
    const first=await service.claim({userId:f.userId,scope:'NODE',nodeId:f.nodes[0].nodeId});
    // End Release 1 enrollment before enrolling in Release 2.
    await db.campaignEnrollment.update({
      where:{id:f.nodes[0].enrollmentId}, data:{status:'ABANDONED'},
    });
    await db.campaignEnrollment.create({
      data:{id:f.nodes[1].enrollmentId,userId:f.userId,campaignId:f.campaignId,releaseId:f.nodes[1].releaseId,status:'IN_PROGRESS'},
    });
    await completeNode(f,1);
    const second=await service.claim({userId:f.userId,scope:'NODE',nodeId:f.nodes[1].nodeId});
    expect(first.alreadyClaimed).toBe(false);
    expect(second.alreadyClaimed).toBe(true);
    const after=await snapshot(f.userId);
    expect(after.totalExp).toBe(11);
    expect(after.grants).toHaveLength(1);
    expect(after.exps).toHaveLength(1);
  },30000);

  it('already owned card is not duplicated when node reward is claimed', async () => {
    const f=await nodeFixture('ownedcard',1,true);
    await completeNode(f,0);
    await db.userCard.create({data:{userId:f.userId,cardId}});
    const first=await service.claim({userId:f.userId,scope:'NODE',nodeId:f.nodes[0].nodeId});
    expect(first.alreadyClaimed).toBe(false);
    expect(first.cardGranted).toBe(false);
    const after=await snapshot(f.userId);
    expect(after.cards).toHaveLength(1);
    expect(after.grants).toHaveLength(1);
    expect(after.grants[0].cardGranted).toBe(false);
    expect(after.totalExp).toBe(11);
  },30000);

  it('node and campaign rewards use separate EXP reference identities', async () => {
    const f=await nodeFixture('mixed');
    await completeNode(f,0);
    await db.campaignEnrollment.update({where:{id:f.nodes[0].enrollmentId},data:{status:'COMPLETED',completedAt:new Date()}});
    await db.rewardPolicy.create({data:{id:id('mixed_campaign_policy'),releaseId:f.nodes[0].releaseId,scope:'CAMPAIGN',expAmount:23}});
    await service.claim({userId:f.userId,scope:'NODE',nodeId:f.nodes[0].nodeId});
    await service.claim({userId:f.userId,scope:'CAMPAIGN',releaseId:f.nodes[0].releaseId});
    const after=await snapshot(f.userId);
    expect(after.totalExp).toBe(34);
    expect(after.grants).toHaveLength(2);
    expect(after.exps).toHaveLength(2);
    expect(new Set(after.exps.map(x=>`${x.type}:${x.referenceId}`)).size).toBe(2);
  },30000);
});
