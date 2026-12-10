/** Stage31B: HTTP/JWT -> real reward service -> allowlisted disposable PostgreSQL. */
import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { APP_GUARD } from '@nestjs/core';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { PrismaService } from '../../src/common/prisma/prisma.service';
import { JwtAuthGuard } from '../../src/common/guards/jwt-auth.guard';
import { CampaignRewardService } from '../../src/gamification/campaign-reward.service';
import { RewardClaimsController } from '../../src/gamification/reward-claims.controller';

const url = process.env.STAGE27_DISPOSABLE_DATABASE_URL;
const allowed = (() => {
  if (process.env.STAGE27_ALLOW_DISPOSABLE_TEST !== 'YES' || !url) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'postgresql:' && ['localhost', '127.0.0.1'].includes(u.hostname)
      && u.port === '55427' && u.pathname === '/history_stage27_test'
      && u.username === 'stage27';
  } catch { return false; }
})();
if (!allowed) throw new Error('BLOCKED: Stage31B requires explicitly enabled disposable PostgreSQL on localhost:55427/history_stage27_test');

const SECRET = 'stage31b-disposable-http-test-secret';
class FixtureJwtStrategy extends PassportStrategy(Strategy) {
  constructor() { super({ jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), secretOrKey: SECRET, ignoreExpiration: false }); }
  validate(payload: { sub: string; role: string }) { return { id: payload.sub, role: payload.role, status: 'ACTIVE' }; }
}
const token = `s31b_${process.pid}_${Date.now().toString(36)}`;
const id = (suffix: string) => `${token}_${suffix}`;
const levelId = id('level');
const gradeId = id('grade');
const cardId = id('card');
let db: PrismaService;
let app: INestApplication;
const jwt = new JwtService({ secret: SECRET });

async function fixture(suffix: string, opts: { exp?: number; card?: boolean; completed?: boolean } = {}) {
  const userId = id(`${suffix}_user`);
  const campaignId = id(`${suffix}_campaign`);
  const releaseId = id(`${suffix}_release`);
  const nodeId = id(`${suffix}_node`);
  const identityId = id(`${suffix}_identity`);
  const enrollmentId = id(`${suffix}_enroll`);
  await db.user.create({ data: { id: userId, email: `${userId}@example.invalid`, passwordHash: 'test-only', fullName: 'Stage31B disposable' } });
  await db.campaign.create({ data: { id: campaignId, gradeId, slug: id(`${suffix}_slug`) } });
  await db.campaignRelease.create({ data: { id: releaseId, campaignId, version: 1, title: 'Stage31B disposable' } });
  await db.campaignNodeIdentity.create({ data: { id: identityId, campaignId, stableKey: id(`${suffix}_stable`) } });
  await db.campaignNode.create({ data: { id: nodeId, campaignId, releaseId, identityId, title: 'Stage31B node', displayOrder: 1 } });
  await db.campaignEnrollment.create({ data: { id: enrollmentId, userId, campaignId, releaseId, status: 'IN_PROGRESS' } });
  if (opts.completed !== false) {
    await db.nodeProgress.create({ data: { id: id(`${suffix}_progress`), userId, releaseId, enrollmentId, nodeId, status: 'COMPLETED', completedAt: new Date() } });
  }
  await db.rewardPolicy.create({ data: {
    id: id(`${suffix}_policy`), releaseId, nodeId, scope: 'NODE', expAmount: opts.exp ?? 13,
    ...(opts.card ? { cardId } : {}),
  } });
  return { userId, campaignId, releaseId, nodeId, identityId };
}
async function snapshot(userId: string) {
  const [user, grants, ledger, cards] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: userId } }),
    db.rewardGrant.findMany({ where: { userId } }),
    db.expTransaction.findMany({ where: { userId } }),
    db.userCard.findMany({ where: { userId } }),
  ]);
  return { totalExp: user.totalExp, grants, ledger, cards };
}
function postClaim(userId: string, nodeId: string, forgedUserId?: string) {
  return request(app.getHttpServer())
    .post(`/rewards/nodes/${nodeId}/claim`)
    .set('Authorization', `Bearer ${jwt.sign({ sub: userId, role: 'USER' })}`)
    .send(forgedUserId ? { userId: forgedUserId } : {});
}

beforeAll(async () => {
  db = new PrismaService({ getOrThrow: (key: string) => {
    if (key !== 'DATABASE_URL') throw new Error(`Unexpected config ${key}`);
    return url!;
  } } as any);
  await db.$connect();
  const identity = await db.$queryRaw<Array<{ db: string; usr: string; port: number }>>`
    SELECT current_database() AS db, current_user AS usr, inet_server_port() AS port`;
  if (identity[0]?.db !== 'history_stage27_test' || identity[0]?.usr !== 'stage27' || identity[0]?.port !== 5432) {
    throw new Error('BLOCKED: disposable PostgreSQL identity mismatch');
  }
  await db.educationLevel.create({ data: { id: levelId, code: id('levelcode'), name: 'Stage31B disposable' } });
  await db.grade.create({ data: { id: gradeId, educationLevelId: levelId, code: id('gradecode'), name: 'Stage31B disposable' } });
  await db.historyCard.create({ data: { id: cardId, slug: id('cardslug'), name: 'Stage31B disposable', type: 'ARTIFACT' } });

  @Module({
    imports: [PassportModule],
    controllers: [RewardClaimsController],
    providers: [FixtureJwtStrategy, { provide: PrismaService, useValue: db }, CampaignRewardService,
      { provide: APP_GUARD, useClass: JwtAuthGuard }],
  })
  class Stage31BModule {}
  const module = await Test.createTestingModule({ imports: [Stage31BModule] }).compile();
  app = module.createNestApplication();
  await app.init();
}, 30000);
afterAll(async () => {
  if (app) await app.close();
  if (db) await db.$disconnect();
}, 30000);

describe.sequential('Stage31B real node reward HTTP + disposable PostgreSQL', () => {
  it('verified JWT claims completed node EXP/card once, retry is idempotent', async () => {
    const f = await fixture('single', { exp: 23, card: true });
    const first = await postClaim(f.userId, f.nodeId, 'forged-user').expect(201);
    expect(first.body.alreadyClaimed).toBe(false);
    expect(first.body.expGained).toBe(23);
    expect(first.body.cardGranted).toBe(true);
    const after = await snapshot(f.userId);
    expect(after.totalExp).toBe(23);
    expect(after.grants).toHaveLength(1);
    expect(after.grants[0].nodeIdentityId).toBe(f.identityId);
    expect(after.ledger).toHaveLength(1);
    expect(after.ledger[0].referenceId).toBe(f.identityId);
    expect(after.cards).toHaveLength(1);
    expect(after.grants[0].expTransactionId).toBe(after.ledger[0].id);
    const again = await postClaim(f.userId, f.nodeId).expect(201);
    expect(again.body.alreadyClaimed).toBe(true);
    expect(await snapshot(f.userId)).toEqual(after);
  }, 30000);

  it('cross-user HTTP claim cannot use someone else completed node', async () => {
    const owner = await fixture('owner', { exp: 29 });
    const attacker = await fixture('attacker', { exp: 5, completed: false });
    const beforeOwner = await snapshot(owner.userId);
    const beforeAttacker = await snapshot(attacker.userId);
    await postClaim(attacker.userId, owner.nodeId, owner.userId).expect(400);
    expect(await snapshot(owner.userId)).toEqual(beforeOwner);
    expect(await snapshot(attacker.userId)).toEqual(beforeAttacker);
  }, 30000);

  it('incomplete node cannot claim through HTTP', async () => {
    const f = await fixture('unfinished', { completed: false, exp: 31 });
    const before = await snapshot(f.userId);
    await postClaim(f.userId, f.nodeId).expect(400);
    expect(await snapshot(f.userId)).toEqual(before);
  }, 30000);

  it('parallel node HTTP claims commit at most one grant/EXP ledger', async () => {
    const f = await fixture('race', { exp: 37 });
    const responses = await Promise.all([postClaim(f.userId, f.nodeId), postClaim(f.userId, f.nodeId)]);
    // A PostgreSQL adapter may abort one racing transaction; ledger must remain consistent.
    expect(responses.some(r => r.status === 201 && r.body.alreadyClaimed === false)).toBe(true);
    const after = await snapshot(f.userId);
    expect(after.totalExp).toBe(37);
    expect(after.grants).toHaveLength(1);
    expect(after.ledger).toHaveLength(1);
  }, 30000);
});
