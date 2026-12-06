/** Stage31C: full AppModule wiring smoke, real JWT strategy/guards, mocked Prisma and reward side effects. */
import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { PrismaService } from '../common/prisma/prisma.service';
import { CampaignRewardService } from '../gamification/campaign-reward.service';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter';
import { ResponseEnvelopeInterceptor } from '../common/interceptors/response-envelope.interceptor';

const SECRET = 'stage32b4b4c-full-appmodule-secret';
const ORIGIN = 'http://localhost:3000';
const COOKIE = 'history_session';
const mockPrisma = {
  user: { findUnique: vi.fn() },
  $connect: vi.fn(async () => undefined),
  $disconnect: vi.fn(async () => undefined),
};
const mockReward = { claim: vi.fn(async () => ({ alreadyClaimed: false })) };
const jwt = new JwtService({ secret: SECRET });
const bearer = (sub: string) => `Bearer ${jwt.sign({ sub, role: 'ADMIN' })}`;

describe('Stage32B-4B-4C full AppModule CSRF activation (no database writes)', () => {
  let app: INestApplication;
  const prior = new Map<string, string | undefined>();
  beforeAll(async () => {
    for (const key of ['NODE_ENV', 'DATABASE_URL', 'JWT_SECRET', 'WEB_ORIGIN', 'COOKIE_NAME']) prior.set(key, process.env[key]);
    process.env.NODE_ENV = 'test';
    // Intentionally non-routable: PrismaService is overridden; no DB should be contacted.
    process.env.DATABASE_URL = 'postgresql://blocked:blocked@127.0.0.1:1/never_connect';
    process.env.JWT_SECRET = SECRET;
    process.env.WEB_ORIGIN = ORIGIN;
    process.env.COOKIE_NAME = COOKIE;
    try {
      // Import only after configuring env, because AppModule evaluates ConfigModule.forRoot at import time.
      const { AppModule } = await import('../app.module.js');
      const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(PrismaService).useValue(mockPrisma)
        .overrideProvider(CampaignRewardService).useValue(mockReward)
        .compile();
      app = moduleRef.createNestApplication();
      app.setGlobalPrefix('api');
      app.use(cookieParser());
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

  const path = '/api/rewards/campaigns/release1/claim';

  it('serves public health endpoint (200)', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200);
  });

  it('blocks cookie POST with foreign Origin (403) before reward service', async () => {
    const res = await request(app.getHttpServer()).post(path)
      .set('Cookie', `${COOKIE}=stale-token`)
      .set('Origin', 'https://attacker.example').expect(403);
    expect(res.body).toMatchObject({ success: false, errorCode: 'FORBIDDEN' });
    expect(mockReward.claim).not.toHaveBeenCalled();
    expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('blocks cookie POST without Origin or Referer (403)', async () => {
    await request(app.getHttpServer()).post(path)
      .set('Cookie', `${COOKIE}=stale-token`).expect(403);
    expect(mockReward.claim).not.toHaveBeenCalled();
  });

  it('allows Bearer-only POST without Origin and calls reward (201)', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ id: 'owner', role: 'USER', status: 'ACTIVE' });
    await request(app.getHttpServer()).post(path)
      .set('Authorization', bearer('owner'))
      .send({ userId: 'attacker' }).expect(201);
    expect(mockReward.claim).toHaveBeenCalledExactlyOnceWith({
      userId: 'owner', scope: 'CAMPAIGN', releaseId: 'release1',
    });
  });

  it('allows valid cookie JWT with matching Origin (201)', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ id: 'owner', role: 'USER', status: 'ACTIVE' });
    await request(app.getHttpServer()).post(path)
      .set('Cookie', `${COOKIE}=${jwt.sign({ sub: 'owner' })}`)
      .set('Origin', ORIGIN).expect(201);
    expect(mockReward.claim).toHaveBeenCalledExactlyOnceWith({
      userId: 'owner', scope: 'CAMPAIGN', releaseId: 'release1',
    });
  });
});
