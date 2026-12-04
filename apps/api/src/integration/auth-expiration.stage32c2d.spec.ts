import 'reflect-metadata';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AuthController } from '../auth/auth.controller';
import { AuthService } from '../auth/auth.service';
import { jwtDurationToMs } from '../common/config/jwt-duration';
import { envSchema } from '../common/config/env.schema';

const SECRET = 'stage32c2d-expiration-test-secret';
const credentials = { email: 'expiration-test@example.com', password: 'ValidPassword123!' };
const jwt = new JwtService({ secret: SECRET });

async function createApp(duration?: string) {
  const login = vi.fn(async () => ({ token: jwt.sign({ sub: 'test-user', role: 'USER' }, {
    expiresIn: (duration ?? '7d') as never,
  }) }));
  const config: Record<string, string> = {
    COOKIE_NAME: 'access_token', NODE_ENV: 'test',
    ...(duration === undefined ? {} : { JWT_EXPIRES_IN: duration }),
  };
  const moduleRef = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot([{ name: 'global', ttl: 60_000, limit: 100 }])],
    controllers: [AuthController],
    providers: [
      { provide: AuthService, useValue: { login } },
      { provide: ConfigService, useValue: { get: (key: string) => config[key] } },
    ],
  }).compile();
  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  await app.init();
  return { app, login };
}

describe('Stage32C-2D JWT and cookie expiration (isolated HTTP, no DB/SMTP)', () => {
  const apps: INestApplication[] = [];
  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  for (const [duration, seconds] of [['1d', 86_400], ['12h', 43_200], ['7d', 604_800]] as const) {
    it(`matches JWT exp-iat and Set-Cookie Max-Age for ${duration}`, async () => {
      const { app, login } = await createApp(duration);
      apps.push(app);
      const response = await request(app.getHttpServer())
        .post('/api/auth/login').send(credentials);
      expect(response.status, JSON.stringify(response.body)).toBe(200);
      expect(login).toHaveBeenCalledTimes(1);
      const cookieHeader = response.headers['set-cookie'];
      const cookies = Array.isArray(cookieHeader) ? cookieHeader : [cookieHeader];
      const sessionCookie = cookies.find((c: string | undefined) => c?.startsWith('access_token='));
      expect(sessionCookie).toBeTruthy();
      expect(sessionCookie).toContain(`Max-Age=${seconds}`);
      expect(sessionCookie).toContain('HttpOnly');
      const encodedToken = sessionCookie!.split(';')[0].slice('access_token='.length);
      const payload = jwt.verify<{ iat: number; exp: number }>(decodeURIComponent(encodedToken));
      expect(payload.exp - payload.iat).toBe(seconds);
    });
  }

  it('keeps the default at 7d when JWT_EXPIRES_IN is absent', async () => {
    const { app } = await createApp();
    apps.push(app);
    const response = await request(app.getHttpServer())
      .post('/api/auth/login').send(credentials);
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    expect(JSON.stringify(response.headers['set-cookie'])).toContain('Max-Age=604800');
  });

  it('rejects invalid durations in the shared converter', () => {
    for (const value of ['abc', '', '0d', '7days', '-1h', '1.5h', '999999999999999999999d']) {
      expect(() => jwtDurationToMs(value), value).toThrow();
    }
    expect(jwtDurationToMs('12h')).toBe(43_200_000);
  });

  it('rejects invalid JWT_EXPIRES_IN during environment validation', () => {
    // Only assert the field-specific issue; other required env values may also fail.
    for (const value of ['abc', '0d', '7days']) {
      const parsed = envSchema.safeParse({
        DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
        JWT_SECRET: SECRET,
        JWT_EXPIRES_IN: value,
      });
      expect(parsed.success, value).toBe(false);
      if (!parsed.success) {
        expect(parsed.error.issues.some((issue) => issue.path.join('.') === 'JWT_EXPIRES_IN')).toBe(true);
      }
    }
  });
});
