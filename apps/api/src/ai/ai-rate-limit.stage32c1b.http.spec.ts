import 'reflect-metadata';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Test, type TestingModule } from '@nestjs/testing';
import { INestApplication, Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { ConfigModule } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AiController } from '../ai/ai.controller';
import { ChatService } from '../ai/chat.service';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter';

const validBody = { question: 'Chiến thắng Bạch Đằng năm 938 có ý nghĩa gì?', history: [] };

// Isolated auth stub: establishes req.user before method-level UserThrottlerGuard.
// No JWT cryptography is exercised in this suite; real JWT is covered separately.
@Injectable()
class TestAuthenticationGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const authorization = req.headers.authorization as string | undefined;
    if (!authorization?.startsWith('Bearer test-user-')) {
      // Return a plain Nest UnauthorizedException to preserve the application's error filter.
      throw new UnauthorizedException('Authentication required');
    }
    const userId = authorization.slice('Bearer test-user-'.length);
    if (!userId) {
      throw new UnauthorizedException('Authentication required');
    }
    req.user = { id: userId };
    return true;
  }
}

describe('Stage32C-1B AI user rate limit HTTP (no DB / no Gemini)', () => {
  let app: INestApplication;
  const chat = vi.fn(async () => ({ answer: 'Đây là câu trả lời thử nghiệm.', sources: [] }));

  beforeEach(async () => {
    chat.mockClear();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        ThrottlerModule.forRoot([{ name: 'global', ttl: 60000, limit: 100 }]),
      ],
      controllers: [AiController],
      providers: [
        { provide: APP_GUARD, useClass: TestAuthenticationGuard },
        { provide: ChatService, useValue: { chat } },
      ],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.useGlobalFilters(new AllExceptionsFilter());
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterEach(async () => { await app?.close(); });

  const send = (app: INestApplication, userId: string) =>
    request(app.getHttpServer())
      .post('/api/ai/chat')
      .set('Authorization', `Bearer test-user-${userId}`)
      .send(validBody);

  it('permits the first 10 requests by user A and rejects the 11th with 429', async () => {
    for (let i = 0; i < 10; i++) {
      const response = await send(app, 'a');
      expect(response.status, `request ${i + 1}: ${JSON.stringify(response.body)}`).toBe(200);
    }
    expect(chat).toHaveBeenCalledTimes(10);
    const blocked = await send(app, 'a');
    expect(blocked.status).toBe(429);
    expect(JSON.stringify(blocked.body)).toContain('AI_RATE_LIMITED');
    expect(chat).toHaveBeenCalledTimes(10);
  });

  it('maintains separate request buckets for different users', async () => {
    for (let i = 0; i < 10; i++) expect((await send(app, 'a')).status).toBe(200);
    expect((await send(app, 'a')).status).toBe(429);
    expect((await send(app, 'b')).status).toBe(200);
    expect(chat).toHaveBeenCalledTimes(11);
  });

  it('rejects missing or invalid test authentication before ChatService', async () => {
    const noAuth = await request(app.getHttpServer()).post('/api/ai/chat').send(validBody);
    expect(noAuth.status).toBe(401);
    const badAuth = await request(app.getHttpServer())
      .post('/api/ai/chat').set('Authorization', 'Bearer invalid').send(validBody);
    expect(badAuth.status).toBe(401);
    expect(chat).not.toHaveBeenCalled();
  });
});
