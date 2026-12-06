/** Stage31A: real JwtStrategy + JwtAuthGuard + RewardClaimsController, mocked Prisma/reward; no DB writes. */
import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { APP_GUARD } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { PrismaService } from '../common/prisma/prisma.service';
import { JwtStrategy } from '../auth/jwt.strategy';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RewardClaimsController } from '../gamification/reward-claims.controller';
import { CampaignRewardService } from '../gamification/campaign-reward.service';

const SECRET = 'stage31a-real-strategy-only-secret';
const prisma = { user: { findUnique: vi.fn() } };
const reward = { claim: vi.fn(async (args: unknown) => ({ args, alreadyClaimed: false })) };
@Module({
  imports: [PassportModule],
  controllers: [RewardClaimsController],
  providers: [
    JwtStrategy,
    {
      provide: ConfigService,
      useValue: {
        get: (key: string) => {
          if (key === 'COOKIE_NAME') return 'access_token';
          return undefined;
        },

        getOrThrow: (key: string) => {
          if (key === 'JWT_SECRET') return SECRET;
          throw new Error(`Unexpected config key: ${key}`);
        },
      },
    },
    { provide: PrismaService, useValue: prisma },
    { provide: CampaignRewardService, useValue: reward },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
class Stage31AModule {}

describe('Stage31A real JWT strategy + reward HTTP contract (mocked Prisma)', () => {
  let app: INestApplication;
  const jwt = new JwtService({ secret: SECRET });
  const path = '/rewards/campaigns/release1/claim';
  const auth = (sub: string) => `Bearer ${jwt.sign({ sub, role: 'ADMIN' })}`;
  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [Stage31AModule] }).compile();
    app = mod.createNestApplication();
    // Mirror the global error filter registered by src/main.ts in production.
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });
  beforeEach(() => vi.resetAllMocks());
  afterAll(async () => { if (app) await app.close(); });

  it('rejects valid JWT whose subject does not exist in database', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await request(app.getHttpServer()).post(path).set('Authorization', auth('missing')).expect(401);
    expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { id: 'missing' } });
    expect(reward.claim).not.toHaveBeenCalled();
  });
  it.each(['BANNED', 'INACTIVE'])('rejects %s user even with valid JWT', async status => {
    prisma.user.findUnique.mockResolvedValue({ id: 'owner', role: 'USER', status });
    const response = await request(app.getHttpServer()).post(path).set('Authorization', auth('owner')).expect(401);
    expect(response.body).toMatchObject({
      success: false,
      errorCode: status === 'BANNED' ? 'ACCOUNT_BANNED' : 'ACCOUNT_INACTIVE',
    });
    expect(reward.claim).not.toHaveBeenCalled();
  });
  it('uses DB user identity and role, never JWT role or request body', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'owner', role: 'USER', status: 'ACTIVE' });
    reward.claim.mockResolvedValue({ alreadyClaimed: false } as never);
    await request(app.getHttpServer()).post(path)
      .set('Authorization', auth('owner'))
      .send({ userId: 'attacker', scope: 'NODE', nodeId: 'fake' }).expect(201);
    expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { id: 'owner' } });
    expect(reward.claim).toHaveBeenCalledExactlyOnceWith({ userId: 'owner', scope: 'CAMPAIGN', releaseId: 'release1' });
  });
  it('rejects forged JWT without querying DB or reward service', async () => {
    const forged = new JwtService({ secret: 'incorrect-secret' }).sign({ sub: 'owner' });
    await request(app.getHttpServer()).post(path).set('Authorization', `Bearer ${forged}`).expect(401);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(reward.claim).not.toHaveBeenCalled();
  });
});
