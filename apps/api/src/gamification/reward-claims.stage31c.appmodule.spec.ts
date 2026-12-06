/** Stage31C: full AppModule wiring smoke, real JWT strategy/guards, mocked Prisma and reward side effects. */
import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { PrismaService } from '../common/prisma/prisma.service';
import { CampaignRewardService } from '../gamification/campaign-reward.service';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter';
import { ResponseEnvelopeInterceptor } from '../common/interceptors/response-envelope.interceptor';

const SECRET = 'stage31c-isolated-full-appmodule-secret';
const mockPrisma = {
  user: { findUnique: vi.fn() },
  $connect: vi.fn(async () => undefined),
  $disconnect: vi.fn(async () => undefined),
};
const mockReward = { claim: vi.fn(async () => ({ alreadyClaimed: false })) };
const jwt = new JwtService({ secret: SECRET });
const bearer = (sub: string) => `Bearer ${jwt.sign({ sub, role: 'ADMIN' })}`;

describe('Stage31C full AppModule route/JWT wiring (no database writes)', () => {
  let app: INestApplication;
  const prior = new Map<string, string | undefined>();
  beforeAll(async () => {
    for (const key of ['NODE_ENV', 'DATABASE_URL', 'JWT_SECRET']) prior.set(key, process.env[key]);
    process.env.NODE_ENV = 'test';
    // Intentionally non-routable: PrismaService is overridden; no DB should be contacted.
    process.env.DATABASE_URL = 'postgresql://blocked:blocked@127.0.0.1:1/never_connect';
    process.env.JWT_SECRET = SECRET;
    try {
      // Import only after configuring env, because AppModule evaluates ConfigModule.forRoot at import time.
      const { AppModule } = await import('../app.module.js');
      const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(PrismaService).useValue(mockPrisma)
        .overrideProvider(CampaignRewardService).useValue(mockReward)
        .compile();
      app = moduleRef.createNestApplication();
      app.setGlobalPrefix('api');
      app.useGlobalFilters(new AllExceptionsFilter());
      app.useGlobalInterceptors(new ResponseEnvelopeInterceptor());
      await app.init();
    } finally {
      for (const [key, value] of prior) {
        if (value === undefined) delete process.env[key]; else process.env[key] = value;
      }
    }
  });
  beforeEach(() => { vi.clearAllMocks(); });
  afterAll(async () => { if (app) await app.close(); });

  it('boots full AppModule and serves public /api/health', async () => {
    const res = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(JSON.stringify(res.body)).toContain('ok');
  });
  it.each(['/api/rewards/nodes/node1/claim', '/api/rewards/campaigns/release1/claim'])(
    'requires JWT on %s', async path => {
      await request(app.getHttpServer()).post(path).expect(401);
      expect(mockReward.claim).not.toHaveBeenCalled();
    },
  );
  it.each([
    ['/api/rewards/nodes/node1/claim', { userId: 'owner', scope: 'NODE', nodeId: 'node1' }],
    ['/api/rewards/campaigns/release1/claim', { userId: 'owner', scope: 'CAMPAIGN', releaseId: 'release1' }],
  ] as const)('wires real JWT and correct claim args on %s', async (path, expected) => {
    mockPrisma.user.findUnique.mockResolvedValue({ id: 'owner', role: 'USER', status: 'ACTIVE' });
    await request(app.getHttpServer()).post(path)
      .set('Authorization', bearer('owner'))
      .send({ userId: 'attacker' }).expect(201);
    expect(mockReward.claim).toHaveBeenCalledExactlyOnceWith(expected);
  });
  it('rejects BANNED user with 401 in full AppModule', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ id: 'owner', role: 'USER', status: 'BANNED' });
    const res = await request(app.getHttpServer()).post('/api/rewards/nodes/node1/claim')
      .set('Authorization', bearer('owner')).expect(401);
    expect(res.body.errorCode).toBe('ACCOUNT_BANNED');
    expect(mockReward.claim).not.toHaveBeenCalled();
  });
});
