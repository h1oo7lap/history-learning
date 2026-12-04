/** Stage32B-4B-2: isolated OriginGuard HTTP contract, no DB, no mail. */
import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Controller, Get, INestApplication, Post, UseGuards } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { OriginGuard } from './origin.guard';
import { AllExceptionsFilter } from '../filters/all-exceptions.filter';

@Controller('stage32b4b2')
@UseGuards(OriginGuard)
class ProbeController {
  @Get() read() { return { ok: true }; }
  @Post() mutate() { return { ok: true }; }
}

describe('Stage32B-4B-2 OriginGuard HTTP contract (isolated)', () => {
  let app: INestApplication;
  const path = '/stage32b4b2';
  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProbeController],
      providers: [
        OriginGuard,
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: (key: string) => {
              if (key === 'WEB_ORIGIN') return 'https://history.example';
              throw new Error(`Unexpected required key: ${key}`);
            },
            get: (key: string) => key === 'COOKIE_NAME' ? 'history_session' : undefined,
          },
        },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new AllExceptionsFilter());
    app.use(cookieParser());
    await app.init();
  });
  afterAll(async () => { await app?.close(); });

  it('allows cookie POST with matching Origin', async () => {
    await request(app.getHttpServer()).post(path)
      .set('Cookie', 'history_session=token')
      .set('Origin', 'https://history.example').expect(201);
  });

  it('rejects cookie POST with foreign Origin (403)', async () => {
    await request(app.getHttpServer()).post(path)
      .set('Cookie', 'history_session=token')
      .set('Origin', 'https://attacker.example').expect(403);
  });

  it('rejects cookie POST without Origin or Referer (403)', async () => {
    await request(app.getHttpServer()).post(path)
      .set('Cookie', 'history_session=token').expect(403);
  });

  it('rejects cookie POST with malformed Referer as 403 (not 500)', async () => {
    await request(app.getHttpServer()).post(path)
      .set('Cookie', 'history_session=token')
      .set('Referer', 'not-a-valid-url').expect(403);
  });

  it('allows cookie POST with matching Referer when Origin is absent', async () => {
    await request(app.getHttpServer()).post(path)
      .set('Cookie', 'history_session=token')
      .set('Referer', 'https://history.example/some/page').expect(201);
  });

  it('allows Bearer-only POST without Origin', async () => {
    await request(app.getHttpServer()).post(path)
      .set('Authorization', 'Bearer test-token').expect(201);
  });

  it('allows GET with cookie without Origin', async () => {
    await request(app.getHttpServer()).get(path)
      .set('Cookie', 'history_session=token').expect(200);
  });

  it('treats cookie plus Bearer as cookie-auth candidate (requires Origin)', async () => {
    await request(app.getHttpServer()).post(path)
      .set('Cookie', 'history_session=token')
      .set('Authorization', 'Bearer test-token').expect(403);
  });

  it('ignores an unrelated cookie name', async () => {
    await request(app.getHttpServer()).post(path)
      .set('Cookie', 'access_token=other-token').expect(201);
  });
});
