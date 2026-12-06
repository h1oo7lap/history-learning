import 'reflect-metadata';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AuthController } from '../auth/auth.controller';
import { AuthService } from '../auth/auth.service';

const TOKEN = 'test.jwt.token';
const BODY = { email: 'cookie-test@example.com', password: 'TestPassword123!' };
const apps: INestApplication[] = [];

async function createApp(config: Record<string, string>) {
  const auth = {
    login: vi.fn().mockResolvedValue({ token: TOKEN }),
  };
  const moduleRef = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot([{ name: 'global', ttl: 60_000, limit: 100 }])],
    controllers: [AuthController],
    providers: [
      { provide: AuthService, useValue: auth },
      { provide: ConfigService, useValue: { get: (key: string) => config[key] } },
    ],
  }).compile();
  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  await app.init();
  apps.push(app);
  return { app, auth };
}

function cookieHeader(res: request.Response): string {
  const headers = res.headers['set-cookie'];
  expect(headers).toBeDefined();
  const values = Array.isArray(headers) ? headers : [headers];
  expect(values.length).toBeGreaterThan(0);
  return values[0];
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

describe('Stage32C-3A Cookie Security HTTP (no DB/SMTP)', () => {
  it('development login sets HttpOnly, SameSite=Lax, Path=/, 1d Max-Age without Secure', async () => {
    const { app, auth } = await createApp({ NODE_ENV: 'development', JWT_EXPIRES_IN: '1d' });
    const res = await request(app.getHttpServer()).post('/api/auth/login').send(BODY);
    expect(res.status).toBe(200);
    expect(auth.login).toHaveBeenCalledOnce();
    const cookie = cookieHeader(res);
    expect(cookie).toMatch(/^access_token=test\.jwt\.token;/);
    expect(cookie).toContain('Max-Age=86400');
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).not.toMatch(/(?:^|; )Secure(?:;|$)/);
    expect(cookie).not.toContain('Domain=');
  });

  it('production login sets Secure and configured cookie name/domain', async () => {
    const { app } = await createApp({
      NODE_ENV: 'production', JWT_EXPIRES_IN: '12h',
      COOKIE_NAME: 'history_session', COOKIE_DOMAIN: 'example.com',
    });
    const res = await request(app.getHttpServer()).post('/api/auth/login').send(BODY);
    expect(res.status).toBe(200);
    const cookie = cookieHeader(res);
    expect(cookie).toMatch(/^history_session=test\.jwt\.token;/);
    expect(cookie).toContain('Max-Age=43200');
    expect(cookie).toContain('Domain=example.com');
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Lax');
  });

  it('logout clears default cookie with matching scope, including when unauthenticated', async () => {
    const { app } = await createApp({ NODE_ENV: 'development', JWT_EXPIRES_IN: '7d' });
    const res = await request(app.getHttpServer()).post('/api/auth/logout');
    expect(res.status).toBe(200);
    const cookie = cookieHeader(res);
    expect(cookie).toMatch(/^access_token=;/);
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970 00:00:00 GMT/);
    expect(cookie).not.toContain('Domain=');
  });

  it('production logout clears configured cookie using matching Secure/Domain/Path', async () => {
    const { app } = await createApp({
      NODE_ENV: 'production', COOKIE_NAME: 'history_session',
      COOKIE_DOMAIN: 'example.com', JWT_EXPIRES_IN: '1d',
    });
    const res = await request(app.getHttpServer()).post('/api/auth/logout');
    expect(res.status).toBe(200);
    const cookie = cookieHeader(res);
    expect(cookie).toMatch(/^history_session=;/);
    expect(cookie).toContain('Domain=example.com');
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970 00:00:00 GMT/);
  });
});
