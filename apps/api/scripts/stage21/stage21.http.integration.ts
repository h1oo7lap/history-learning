/** Real HTTP + Passport JWT + Prisma/PostgreSQL; isolated test database only. */
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { Inject, Module } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';
import { PrismaService } from '../../src/common/prisma/prisma.service';
import { JwtStrategy } from '../../src/auth/jwt.strategy';
import { JwtAuthGuard } from '../../src/common/guards/jwt-auth.guard';
import { RolesGuard } from '../../src/common/guards/roles.guard';
import { ResponseEnvelopeInterceptor } from '../../src/common/interceptors/response-envelope.interceptor';
import { AllExceptionsFilter } from '../../src/common/filters/all-exceptions.filter';
import { CampaignRewardService } from '../../src/gamification/campaign-reward.service';
import { CampaignRewardController } from '../../src/gamification/campaign-reward.controller';

const url = process.env.STAGE21_DATABASE_URL;
if (!url || !/^postgresql:\/\/postgres:stage21_only@127\.0\.0\.1:\d+\/stage21_test$/.test(url)) {
  throw new Error('Refusing to run without disposable STAGE21_DATABASE_URL');
}
const secret = 'stage21-isolated-jwt-secret-not-production';
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const config = { getOrThrow: (key: string) => {
  if (key === 'JWT_SECRET') return secret;
  if (key === 'DATABASE_URL') return url;
  throw new Error(`Unexpected config key: ${key}`);
}};

@Module({
  imports: [PassportModule.register({ defaultStrategy: 'jwt' })],
  controllers: [CampaignRewardController],
  providers: [
    { provide: CampaignRewardService, useFactory: (db: PrismaService) => new CampaignRewardService(db), inject: [PrismaService] },
    { provide: JwtStrategy, useFactory: (db: PrismaService, cfg: ConfigService) => new JwtStrategy(db, cfg), inject: [PrismaService, ConfigService] },
    { provide: PrismaService, useValue: prisma },
    { provide: ConfigService, useValue: config },
    { provide: APP_GUARD, useFactory: (reflector: Reflector) => new JwtAuthGuard(reflector), inject: [Reflector] },
    { provide: APP_GUARD, useFactory: (reflector: Reflector) => new RolesGuard(reflector), inject: [Reflector] },
  ],
})
class Stage21TestModule {}

// The standalone tsx runner does not reliably emit TypeScript constructor
// design:paramtypes metadata. Register this constructor dependency explicitly
// in test-only code, without modifying the production controller.
Inject(CampaignRewardService)(CampaignRewardController, undefined, 0);

async function main() {
  await prisma.$connect();
  const moduleRef = await Test.createTestingModule({ imports: [Stage21TestModule] }).compile();
  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  app.useGlobalInterceptors(new ResponseEnvelopeInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.listen(0, '127.0.0.1');
  const address = app.getHttpServer().address();
  if (!address || typeof address === 'string') throw new Error('Missing ephemeral HTTP port');
  const base = `http://127.0.0.1:${address.port}/api/campaigns`;
  const jwt = new JwtService({ secret });
  const token = jwt.sign({ sub: 's16_user' }, { expiresIn: '5m' });
  const missingUserToken = jwt.sign({ sub: 'stage21_nonexistent_user' }, { expiresIn: '5m' });
  const nodeUrl = `${base}/nodes/s16_node1/rewards/claim`;
  const request = async (endpoint: string, auth?: string, body?: object) => {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(auth ? { authorization: `Bearer ${auth}` } : {}) },
      body: JSON.stringify(body ?? {}),
    });
    return { status: response.status, json: await response.json() as any };
  };
  const snapshot = async () => {
    const [user, grants, exps, cards] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: 's16_user' } }),
      prisma.rewardGrant.findMany({ where: { userId: 's16_user' } }),
      prisma.expTransaction.findMany({ where: { userId: 's16_user' } }),
      prisma.userCard.findMany({ where: { userId: 's16_user' } }),
    ]);
    return { totalExp: user.totalExp, grants, exps, cards };
  };
  try {
    const before = await snapshot();
    assert.equal(before.totalExp, 0);
    assert.equal(before.grants.length, 0);
    for (const [label, auth] of [['missing', undefined], ['invalid', 'not-a-jwt'], ['unknown-user', missingUserToken]] as const) {
      const result = await request(nodeUrl, auth);
      assert.equal(result.status, 401, `${label} token should be rejected`);
      assert.equal(result.json.success, false);
      assert.deepEqual(await snapshot(), before);
      console.log(`PASS: ${label} JWT rejected with HTTP 401, no reward side effects.`);
    }
    const first = await request(nodeUrl, token, { userId: 'stage21_nonexistent_user' });
    assert.equal(first.status, 200);
    assert.equal(first.json.success, true);
    assert.equal(first.json.data.alreadyClaimed, false);
    assert.equal(first.json.data.expGained, 10);
    assert.equal(first.json.data.grant.userId, 's16_user');
    const afterFirst = await snapshot();
    assert.equal(afterFirst.totalExp, 10);
    assert.equal(afterFirst.grants.length, 1);
    assert.equal(afterFirst.exps.length, 1);
    assert.equal(afterFirst.cards.length, 1);
    console.log('PASS: authenticated HTTP NODE claim uses JWT identity, ignores spoofed body userId, grants 10 EXP and Card.');
    const duplicate = await request(nodeUrl, token);
    assert.equal(duplicate.status, 200);
    assert.equal(duplicate.json.data.alreadyClaimed, true);
    assert.deepEqual(await snapshot(), afterFirst);
    console.log('PASS: duplicate HTTP NODE claim has no additional effects.');
    const incomplete = await request(`${base}/nodes/s16_node2/rewards/claim`, token);
    assert.equal(incomplete.status, 400);
    assert.equal(incomplete.json.success, false);
    assert.deepEqual(await snapshot(), afterFirst);
    console.log('PASS: incomplete NODE returns HTTP 400 with no reward side effects.');
    const campaign = await request(`${base}/releases/s16_release1/rewards/claim`, token);
    assert.equal(campaign.status, 200);
    assert.equal(campaign.json.data.expGained, 50);
    assert.equal((await snapshot()).totalExp, 60);
    console.log('PASS: authenticated HTTP CAMPAIGN claim grants 50 EXP.');
    console.log('PASS: Stage 21 HTTP/JWT/Prisma integration checks.');
  } finally {
    await app.close();
    await prisma.$disconnect();
  }
}
main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
