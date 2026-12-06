import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { ConfigService } from '@nestjs/config';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

/** Isolated HTTP guard test: invalid bodies ensure no AuthService or DB/email calls. */
describe('Stage32B-4A Auth HTTP throttling (no DB, no email)', () => {
  let app: INestApplication;
  const auth = {
    register: vi.fn(), login: vi.fn(), forgotPassword: vi.fn(),
    resetPassword: vi.fn(), me: vi.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ name: 'global', ttl: 60_000, limit: 100 }])],
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: ConfigService, useValue: { get: (key: string) => ({
          COOKIE_NAME: 'access_token', NODE_ENV: 'test',
        })[key] } },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => { await app?.close(); });

  async function assertLimit(path: string, limit: number) {
    for (let i = 0; i < limit; i++) {
      const response = await request(app.getHttpServer()).post(path).send({});
      expect(response.status, `${path} request ${i + 1}`).not.toBe(429);
    }
    const blocked = await request(app.getHttpServer()).post(path).send({});
    expect(blocked.status, `${path} request ${limit + 1}`).toBe(429);
  }

  it('limits login to 10 requests per minute', async () => {
    await assertLimit('/api/auth/login', 10);
  });

  it('limits register independently to 10 requests per minute', async () => {
    await assertLimit('/api/auth/register', 10);
  });

  it('limits forgot-password to 3 requests per hour', async () => {
    await assertLimit('/api/auth/forgot-password', 3);
  });

  it('limits reset-password independently to 10 requests per minute', async () => {
    await assertLimit('/api/auth/reset-password', 10);
  });

  it('never invokes the mocked auth service for invalid request bodies', () => {
    expect(auth.register).not.toHaveBeenCalled();
    expect(auth.login).not.toHaveBeenCalled();
    expect(auth.forgotPassword).not.toHaveBeenCalled();
    expect(auth.resetPassword).not.toHaveBeenCalled();
  });
});
