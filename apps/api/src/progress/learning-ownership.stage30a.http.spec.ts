/** Stage30A: isolated Nest HTTP JWT identity forwarding contract. No DB writes. */
import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ProgressController } from '../progress/progress.controller';
import { ProgressService } from '../progress/progress.service';
import { QuizzesController } from '../quizzes/quizzes.controller';
import { QuizzesService } from '../quizzes/quizzes.service';

const SECRET = 'stage30a-local-test-secret';
class FixtureJwtStrategy extends PassportStrategy(Strategy) {
  constructor() { super({jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), secretOrKey: SECRET, ignoreExpiration: false}); }
  validate(payload: {sub: string; role: string}) { return {id: payload.sub, role: payload.role, status: 'ACTIVE'}; }
}
const progress = {
  startLesson: vi.fn(async (userId: string, lessonId: string) => ({userId, lessonId})),
  completeLesson: vi.fn(async (userId: string, lessonId: string) => ({userId, lessonId})),
  getMyProgress: vi.fn(async (userId: string) => ({userId})),
};
const quizzes = {
  startQuiz: vi.fn(async (userId: string, role: string, quizId: string) => ({userId, role, quizId})),
  getAttemptReview: vi.fn(async (userId: string, attemptId: string) => ({userId, attemptId})),
};
@Module({
  imports: [PassportModule, ThrottlerModule.forRoot([{ name: 'global', ttl: 60000, limit: 100 }])],
  controllers: [ProgressController, QuizzesController],
  providers: [
    FixtureJwtStrategy,
    {provide: ProgressService, useValue: progress},
    {provide: QuizzesService, useValue: quizzes},
    {provide: APP_GUARD, useClass: JwtAuthGuard},
  ],
})
class Stage30AHttpModule {}

describe('Stage30A learning HTTP authenticated ownership contract (isolated module)', () => {
  let app: INestApplication;
  const jwt = new JwtService({secret: SECRET});
  const endpoints = [
    {method: 'post' as const, path: '/lessons/lesson1/start'},
    {method: 'post' as const, path: '/lessons/lesson1/complete'},
    {method: 'get' as const, path: '/progress/me'},
    {method: 'post' as const, path: '/quizzes/quiz1/start'},
    {method: 'get' as const, path: '/quizzes/attempts/attempt1'},
  ];
  beforeAll(async () => {
    const mod = await Test.createTestingModule({imports: [Stage30AHttpModule]}).compile();
    app = mod.createNestApplication();
    await app.init();
  });
  beforeEach(() => { vi.clearAllMocks(); });
  afterAll(async () => { if (app) await app.close(); });
  it.each(endpoints)('rejects missing JWT: $path', async ({method, path}) => {
    await request(app.getHttpServer())[method](path).expect(401);
  });
  it.each(endpoints)('rejects forged signature: $path', async ({method, path}) => {
    const forged = new JwtService({secret: 'wrong-key'}).sign({sub: 'attacker', role: 'USER'});
    await request(app.getHttpServer())[method](path).set('Authorization', `Bearer ${forged}`).expect(401);
  });
  it('lesson start uses JWT subject, not caller-supplied userId', async () => {
    const res = await request(app.getHttpServer()).post('/lessons/lesson1/start')
      .set('Authorization', `Bearer ${jwt.sign({sub: 'owner1', role: 'USER'})}`)
      .send({userId: 'attacker'}).expect(201);
    expect(res.body.userId).toBe('owner1');
    expect(progress.startLesson).toHaveBeenCalledWith('owner1', 'lesson1', expect.objectContaining({ id: 'owner1' }));
  });
  it('lesson complete uses JWT subject', async () => {
    await request(app.getHttpServer()).post('/lessons/lesson1/complete')
      .set('Authorization', `Bearer ${jwt.sign({sub: 'owner2', role: 'USER'})}`)
      .send({userId: 'attacker'}).expect(201);
    expect(progress.completeLesson).toHaveBeenCalledWith('owner2', 'lesson1', expect.objectContaining({ id: 'owner2' }));
  });
  it('progress/me uses JWT subject', async () => {
    await request(app.getHttpServer()).get('/progress/me')
      .set('Authorization', `Bearer ${jwt.sign({sub: 'owner3', role: 'USER'})}`)
      .query({userId: 'attacker'}).expect(200);
    expect(progress.getMyProgress).toHaveBeenCalledWith('owner3');
  });
  it('quiz start forwards JWT subject and role', async () => {
    await request(app.getHttpServer()).post('/quizzes/quiz1/start')
      .set('Authorization', `Bearer ${jwt.sign({sub: 'owner4', role: 'USER'})}`)
      .send({userId: 'attacker'}).expect(201);
    expect(quizzes.startQuiz).toHaveBeenCalledWith('owner4', 'USER', 'quiz1');
  });
  it('attempt review forwards JWT subject to service', async () => {
    await request(app.getHttpServer()).get('/quizzes/attempts/attempt1')
      .set('Authorization', `Bearer ${jwt.sign({sub: 'owner5', role: 'USER'})}`)
      .query({userId: 'attacker'}).expect(200);
    expect(quizzes.getAttemptReview).toHaveBeenCalledWith('owner5', 'attempt1');
  });
});
