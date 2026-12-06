/** Stage32B-4B-4A: real guards/controller, mocked auth/Prisma, no DB writes. */
import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { APP_GUARD } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { JwtService } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AuthController } from '../auth/auth.controller';
import { AuthService } from '../auth/auth.service';
import { JwtStrategy } from '../auth/jwt.strategy';
import { PrismaService } from '../common/prisma/prisma.service';
import { OriginGuard } from '../common/guards/origin.guard';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter';

const SECRET = 'stage32b4b4a-integration-test-secret';
const ORIGIN = 'http://localhost:3000';
const COOKIE = 'history_session';
const prisma = { user: { findUnique: vi.fn() } };
const authService = {
  register: vi.fn(),
  login: vi.fn(),
  me: vi.fn(),
  forgotPassword: vi.fn(),
  resetPassword: vi.fn(),
};
const config = {
  get: (key: string) => {
    const values: Record<string, string> = {
      COOKIE_NAME: COOKIE,
      WEB_ORIGIN: ORIGIN,
      JWT_SECRET: SECRET,
      NODE_ENV: 'test',
    };
    return values[key];
  },
  getOrThrow: (key: string) => {
    const value = config.get(key);
    if (value === undefined) throw new Error(`Unexpected config key: ${key}`);
    return value;
  },
};

@Module({
  imports: [PassportModule, ThrottlerModule.forRoot([{ name: 'global', ttl: 60000, limit: 100 }])],
  controllers: [AuthController],
  providers: [
    JwtStrategy,
    { provide: ConfigService, useValue: config },
    { provide: PrismaService, useValue: prisma },
    { provide: AuthService, useValue: authService },
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
class AuthOriginTestModule {}

describe('Stage32B-4B-4A Auth + OriginGuard + JWT HTTP integration (no DB)', () => {
  let app: INestApplication;
  const jwt = new JwtService({ secret: SECRET });
  const validCookie = () => `${COOKIE}=${jwt.sign({ sub: 'owner' })}`;
  const loginBody = { email: 'test@example.com', password: 'Password123!' };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AuthOriginTestModule] }).compile();
    app = mod.createNestApplication();
    app.use(cookieParser());
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  beforeEach(() => {
    vi.resetAllMocks();
    authService.login.mockResolvedValue({ token: jwt.sign({ sub: 'owner' }) });
    authService.me.mockResolvedValue({ id: 'owner' });
    authService.forgotPassword.mockResolvedValue(undefined);
    prisma.user.findUnique.mockResolvedValue({ id: 'owner', role: 'USER', status: 'ACTIVE' });
  });

  afterAll(async () => { if (app) await app.close(); });

  it('allows login without cookie', async () => {
    await request(app.getHttpServer()).post('/auth/login').send(loginBody).expect(200);
    expect(authService.login).toHaveBeenCalledOnce();
  });

  it('allows login with existing cookie and matching Origin', async () => {
    await request(app.getHttpServer()).post('/auth/login')
      .set('Cookie', validCookie()).set('Origin', ORIGIN).send(loginBody).expect(200);
    expect(authService.login).toHaveBeenCalledOnce();
  });

  it('rejects login with existing cookie and foreign Origin before AuthService', async () => {
    await request(app.getHttpServer()).post('/auth/login')
      .set('Cookie', validCookie()).set('Origin', 'https://attacker.example')
      .send(loginBody).expect(403);
    expect(authService.login).not.toHaveBeenCalled();
  });

  it('allows logout with cookie and matching Origin', async () => {
    const response = await request(app.getHttpServer()).post('/auth/logout')
      .set('Cookie', validCookie()).set('Origin', ORIGIN).expect(200);
    expect(response.headers['set-cookie']).toBeDefined();
  });

  it('rejects logout with cookie and foreign Origin', async () => {
    await request(app.getHttpServer()).post('/auth/logout')
      .set('Cookie', validCookie()).set('Origin', 'https://attacker.example').expect(403);
  });

  it('allows forgot-password without cookie', async () => {
    await request(app.getHttpServer()).post('/auth/forgot-password')
      .send({ email: 'test@example.com' }).expect(200);
    expect(authService.forgotPassword).toHaveBeenCalledOnce();
  });

  it('rejects private /auth/me without JWT', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);
    expect(authService.me).not.toHaveBeenCalled();
  });

  it('allows private /auth/me with valid cookie JWT', async () => {
    await request(app.getHttpServer()).get('/auth/me').set('Cookie', validCookie()).expect(200);
    expect(authService.me).toHaveBeenCalledWith('owner');
  });

  it('rejects cookie + Bearer POST with foreign Origin', async () => {
    await request(app.getHttpServer()).post('/auth/logout')
      .set('Cookie', validCookie())
      .set('Authorization', `Bearer ${jwt.sign({ sub: 'owner' })}`)
      .set('Origin', 'https://attacker.example').expect(403);
  });

  it('allows public logout with invalid cookie JWT and matching Origin', async () => {
    await request(app.getHttpServer()).post('/auth/logout')
      .set('Cookie', `${COOKIE}=invalid-token`).set('Origin', ORIGIN).expect(200);
  });

  it('returns FORBIDDEN error contract on cross-origin cookie POST', async () => {
    const response = await request(app.getHttpServer()).post('/auth/logout')
      .set('Cookie', validCookie()).set('Origin', 'https://attacker.example').expect(403);
    expect(response.body).toMatchObject({ success: false, errorCode: 'FORBIDDEN' });
  });
});
