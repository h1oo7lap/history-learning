import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Controller, INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { APP_GUARD } from '@nestjs/core';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AdminLessonRevisionsController } from '../lessons/revisions/admin-lesson-revisions.controller';
import { AdminLessonRevisionsService } from '../lessons/revisions/admin-lesson-revisions.service';
import { AdminQuizRevisionsController } from '../quizzes/revisions/admin-quiz-revisions.controller';
import { AdminQuizRevisionsService } from '../quizzes/revisions/admin-quiz-revisions.service';

const SECRET = 'stage28e-disposable-http-only-secret';
// This local strategy intentionally stubs user lookup. It tests the real
// Nest guards/controllers and JWT verification, not production DB lookup.
class FixtureJwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({ jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), secretOrKey: SECRET, ignoreExpiration: false });
  }
  validate(payload: { sub: string; role: string }) {
    return { id: payload.sub, role: payload.role, status: 'ACTIVE' };
  }
}
const lessonService = { createDraft: vi.fn(async () => ({ id: 'ld1' })), publish: vi.fn(async () => ({ id: 'ld1', status: 'PUBLISHED' })) };
const quizService = { createDraft: vi.fn(async () => ({ id: 'qd1' })), publish: vi.fn(async () => ({ id: 'qd1', status: 'PUBLISHED' })) };
@Module({
  imports: [PassportModule],
  controllers: [AdminLessonRevisionsController, AdminQuizRevisionsController],
  providers: [
    FixtureJwtStrategy,
    { provide: AdminLessonRevisionsService, useValue: lessonService },
    { provide: AdminQuizRevisionsService, useValue: quizService },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
class Stage28EHttpModule {}

const paths = [
  '/admin/lessons/lesson1/revisions/draft',
  '/admin/lessons/lesson1/revisions/rev1/publish',
  '/admin/quizzes/quiz1/revisions/draft',
  '/admin/quizzes/quiz1/revisions/rev1/publish',
];
describe('Stage 28E HTTP/JWT guard contract (isolated Nest module)', () => {
  let app: INestApplication;
  const jwt = new JwtService({ secret: SECRET });
  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [Stage28EHttpModule] }).compile();
    app = mod.createNestApplication();
    await app.init();
  });
  afterAll(async () => { if (app) await app.close(); });

  it.each(paths)('rejects missing JWT: %s', async (path) => {
    await request(app.getHttpServer()).post(path).expect(401);
  });
  it.each(paths)('rejects USER JWT: %s', async (path) => {
    await request(app.getHttpServer()).post(path)
      .set('Authorization', `Bearer ${jwt.sign({ sub: 'user1', role: 'USER' })}`).expect(403);
  });
  it.each(paths)('accepts ADMIN JWT: %s', async (path) => {
    await request(app.getHttpServer()).post(path)
      .set('Authorization', `Bearer ${jwt.sign({ sub: 'admin1', role: 'ADMIN' })}`).expect(201);
  });
  it.each(paths)('rejects expired JWT: %s', async (path) => {
    await request(app.getHttpServer()).post(path)
      .set('Authorization', `Bearer ${jwt.sign({ sub: 'admin1', role: 'ADMIN', exp: Math.floor(Date.now() / 1000) - 30 })}`).expect(401);
  });
  it.each(paths)('rejects invalid signature: %s', async (path) => {
    const bad = new JwtService({ secret: 'wrong-signature-key' }).sign({ sub: 'admin1', role: 'ADMIN' });
    await request(app.getHttpServer()).post(path).set('Authorization', `Bearer ${bad}`).expect(401);
  });
});
