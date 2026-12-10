/** Stage32C-1C: Full AppModule, real JWT + user throttler, no DB or Gemini. */
import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { PrismaService } from '../common/prisma/prisma.service';
import { ChatService } from '../ai/chat.service';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter';
import { ResponseEnvelopeInterceptor } from '../common/interceptors/response-envelope.interceptor';

const SECRET = 'stage32c1c-isolated-full-appmodule-secret';
const validBody = { question: 'Chiến thắng Bạch Đằng năm 938 có ý nghĩa gì?', history: [] };
const mockPrisma = {
  user: { findUnique: vi.fn() },
  $connect: vi.fn(async () => undefined),
  $disconnect: vi.fn(async () => undefined),
};
const mockChat = { chat: vi.fn(async () => ({ answer: 'Câu trả lời thử nghiệm.', sources: [] })) };
const jwt = new JwtService({ secret: SECRET });
const bearer = (sub: string) => `Bearer ${jwt.sign({ sub, role: 'USER' })}`;

describe('Stage32C-1C Full AppModule AI rate limiting + real JWT (no DB/Gemini)', () => {
  let app: INestApplication;
  const prior = new Map<string, string | undefined>();

  beforeAll(async () => {
    for (const key of ['NODE_ENV', 'DATABASE_URL', 'JWT_SECRET', 'WEB_ORIGIN']) prior.set(key, process.env[key]);
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = 'postgresql://blocked:blocked@127.0.0.1:1/never_connect';
    process.env.JWT_SECRET = SECRET;
    process.env.WEB_ORIGIN = 'http://localhost:3000';
    try {
      const { AppModule } = await import('../app.module.js');
      const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(PrismaService).useValue(mockPrisma)
        .overrideProvider(ChatService).useValue(mockChat)
        .compile();
      app = moduleRef.createNestApplication();
      app.setGlobalPrefix('api');
      app.useGlobalFilters(new AllExceptionsFilter());
      app.useGlobalInterceptors(new ResponseEnvelopeInterceptor());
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
    mockPrisma.user.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => {
      if (where.id.startsWith('test-user-')) {
        return { id: where.id, role: 'USER', status: 'ACTIVE' };
      }
      return null;
    });
  });
  afterAll(async () => { if (app) await app.close(); });

  const send = (app: INestApplication, userId: string) =>
    request(app.getHttpServer()).post('/api/ai/chat')
      .set('Authorization', bearer(userId)).send(validBody);

  it('accepts a valid JWT and invokes ChatService', async () => {
    await send(app, 'test-user-smoke').expect(200);
    expect(mockChat.chat).toHaveBeenCalledTimes(1);
  });

  it('rejects missing, invalid, and unknown-user JWT before ChatService', async () => {
    await request(app.getHttpServer()).post('/api/ai/chat').send(validBody).expect(401);
    await request(app.getHttpServer()).post('/api/ai/chat')
      .set('Authorization', 'Bearer not-a-jwt').send(validBody).expect(401);
    await send(app, 'unknown-user').expect(401);
    expect(mockChat.chat).not.toHaveBeenCalled();
  });

  it('accepts 10 requests for user A, then blocks request 11 with AI_RATE_LIMITED', async () => {
    for (let i = 0; i < 10; i++) {
      const res = await send(app, 'test-user-limit');
      expect(res.status, `request ${i + 1}: ${JSON.stringify(res.body)}`).toBe(200);
    }
    expect(mockChat.chat).toHaveBeenCalledTimes(10);
    const blocked = await send(app, 'test-user-limit');
    expect(blocked.status).toBe(429);
    expect(JSON.stringify(blocked.body)).toContain('AI_RATE_LIMITED');
    expect(mockChat.chat).toHaveBeenCalledTimes(10);
  });

  it('keeps user B independent after user A exhausts the bucket', async () => {
    for (let i = 0; i < 10; i++) expect((await send(app, 'test-user-independent-a')).status).toBe(200);
    expect((await send(app, 'test-user-independent-a')).status).toBe(429);
    expect((await send(app, 'test-user-independent-b')).status).toBe(200);
    expect(mockChat.chat).toHaveBeenCalledTimes(11);
  });
});
