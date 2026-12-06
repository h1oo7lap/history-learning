/** Stage32C-3B: Full AppModule cookie/JWT/CSRF HTTP integration; no real DB or SMTP. */
import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuthService } from '../auth/auth.service';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter';

const SECRET = 'stage32c3b-full-appmodule-cookie-secret';
const ORIGIN = 'http://localhost:3000';
const LOGIN_BODY = { email: 'cookie-csrf@example.com', password: 'TestPassword123!' };
const jwt = new JwtService({ secret: SECRET, signOptions: { expiresIn: '1d' } });
const token = () => jwt.sign({ sub: 'test-user-cookie', role: 'USER' });
const mockPrisma = {
  user: { findUnique: vi.fn() },
  $connect: vi.fn(async () => undefined),
  $disconnect: vi.fn(async () => undefined),
};
const mockAuth = {
  login: vi.fn(async () => ({ token: token() })),
  me: vi.fn(async (id: string) => ({ id })),
  register: vi.fn(),
  forgotPassword: vi.fn(),
  resetPassword: vi.fn(),
};

function getCookie(res: request.Response): string {
  const header = res.headers['set-cookie'];
  expect(header).toBeDefined();
  const raw = Array.isArray(header) ? header[0] : header;
  expect(raw).toBeTruthy();
  return raw as string;
}

function cookiePair(res: request.Response): string {
  return getCookie(res).split(';', 1)[0];
}

describe('Stage32C-3B Full AppModule Cookie + OriginGuard + JWT (no DB/SMTP)', () => {
  let app: INestApplication;
  const prior = new Map<string, string | undefined>();

  beforeAll(async () => {
    for (const key of ['NODE_ENV', 'DATABASE_URL', 'JWT_SECRET', 'JWT_EXPIRES_IN', 'WEB_ORIGIN', 'COOKIE_NAME', 'COOKIE_DOMAIN']) {
      prior.set(key, process.env[key]);
    }
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = 'postgresql://blocked:blocked@127.0.0.1:1/never_connect';
    process.env.JWT_SECRET = SECRET;
    process.env.JWT_EXPIRES_IN = '1d';
    process.env.WEB_ORIGIN = ORIGIN;
    process.env.COOKIE_NAME = 'access_token';
    delete process.env.COOKIE_DOMAIN;
    try {
      const { AppModule } = await import('../app.module.js');
      const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(PrismaService).useValue(mockPrisma)
        .overrideProvider(AuthService).useValue(mockAuth)
        .compile();
      app = moduleRef.createNestApplication();
      app.setGlobalPrefix('api');
      app.use(cookieParser());
      app.useGlobalFilters(new AllExceptionsFilter());
      await app.init();
    } finally {
      for (const [key, value] of prior) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.user.findUnique.mockImplementation(async ({ where }: { where: { id?: string } }) =>
      where.id === 'test-user-cookie' ? { id: where.id, role: 'USER', status: 'ACTIVE' } : null,
    );
  });
  afterAll(async () => { if (app) await app.close(); });

  it('login sets a secure-scope development cookie with configured 1d duration', async () => {
    const res = await request(app.getHttpServer()).post('/api/auth/login').send(LOGIN_BODY);
    expect(res.status).toBe(200);
    expect(mockAuth.login).toHaveBeenCalledTimes(1);
    const header = getCookie(res);
    expect(header).toMatch(/^access_token=/);
    expect(header).toContain('HttpOnly');
    expect(header).toContain('SameSite=Lax');
    expect(header).toContain('Path=/');
    expect(header).toContain('Max-Age=86400');
    expect(header).not.toMatch(/(?:^|; )Secure(?:;|$)/);
  });

  it('accepts the login cookie for a protected GET /auth/me with real JWT', async () => {
    const login = await request(app.getHttpServer()).post('/api/auth/login').send(LOGIN_BODY);
    expect(login.status).toBe(200);
    const res = await request(app.getHttpServer()).get('/api/auth/me').set('Cookie', cookiePair(login));
    expect(res.status).toBe(200);
    expect(mockAuth.me).toHaveBeenCalledWith('test-user-cookie');
  });

  it('blocks cookie logout with foreign Origin, without calling logout handler', async () => {
    const res = await request(app.getHttpServer()).post('/api/auth/logout')
      .set('Cookie', `access_token=${token()}`)
      .set('Origin', 'https://attacker.example');
    expect(res.status).toBe(403);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('blocks cookie logout with missing Origin and Referer', async () => {
    const res = await request(app.getHttpServer()).post('/api/auth/logout')
      .set('Cookie', `access_token=${token()}`);
    expect(res.status).toBe(403);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('allows cookie logout with matching Origin and clears cookie scope', async () => {
    const res = await request(app.getHttpServer()).post('/api/auth/logout')
      .set('Cookie', `access_token=${token()}`)
      .set('Origin', ORIGIN);
    expect(res.status).toBe(200);
    const header = getCookie(res);
    expect(header).toMatch(/^access_token=;/);
    expect(header).toContain('Path=/');
    expect(header).toContain('HttpOnly');
    expect(header).toContain('SameSite=Lax');
    expect(header).toContain('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  });

  it('allows public logout without cookie or Origin', async () => {
    const res = await request(app.getHttpServer()).post('/api/auth/logout');
    expect(res.status).toBe(200);
    expect(getCookie(res)).toMatch(/^access_token=;/);
  });
});
