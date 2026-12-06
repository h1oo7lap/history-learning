/** Stage30C: isolated Nest HTTP JWT contract, mock reward service; no database access. */
import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { APP_GUARD } from '@nestjs/core';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RewardClaimsController } from '../gamification/reward-claims.controller';
import { CampaignRewardService } from '../gamification/campaign-reward.service';

const SECRET = 'stage30c-disposable-only-secret';
class FixtureJwtStrategy extends PassportStrategy(Strategy) {
  constructor() { super({ jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), secretOrKey: SECRET, ignoreExpiration: false }); }
  validate(payload: { sub: string; role: string }) { return { id: payload.sub, role: payload.role, status: 'ACTIVE' }; }
}
const reward = { claim: vi.fn(async (args: unknown) => ({ args, alreadyClaimed: false })) };
@Module({
  imports: [PassportModule],
  controllers: [RewardClaimsController],
  providers: [FixtureJwtStrategy, { provide: CampaignRewardService, useValue: reward }, { provide: APP_GUARD, useClass: JwtAuthGuard }],
})
class Stage30CModule {}

describe('Stage30C reward claim HTTP/JWT contract (isolated Nest module)', () => {
  let app: INestApplication;
  const jwt = new JwtService({ secret: SECRET });
  const paths = ['/rewards/nodes/node1/claim', '/rewards/campaigns/release1/claim'];
  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [Stage30CModule] }).compile();
    app = mod.createNestApplication();
    await app.init();
  });
  beforeEach(() => vi.clearAllMocks());
  afterAll(async () => { if (app) await app.close(); });

  it.each(paths)('rejects missing JWT: %s', async path => {
    await request(app.getHttpServer()).post(path).expect(401);
    expect(reward.claim).not.toHaveBeenCalled();
  });
  it.each(paths)('rejects forged JWT: %s', async path => {
    const forged = new JwtService({ secret: 'incorrect-secret' }).sign({ sub: 'attacker', role: 'USER' });
    await request(app.getHttpServer()).post(path).set('Authorization', `Bearer ${forged}`).expect(401);
    expect(reward.claim).not.toHaveBeenCalled();
  });
  it.each(paths)('rejects expired JWT: %s', async path => {
    const expired = jwt.sign({ sub: 'owner', role: 'USER', exp: Math.floor(Date.now() / 1000) - 60 });
    await request(app.getHttpServer()).post(path).set('Authorization', `Bearer ${expired}`).expect(401);
    expect(reward.claim).not.toHaveBeenCalled();
  });
  it('node claim takes userId from verified JWT, not body', async () => {
    const response = await request(app.getHttpServer()).post(paths[0])
      .set('Authorization', `Bearer ${jwt.sign({ sub: 'owner1', role: 'USER' })}`)
      .send({ userId: 'attacker', scope: 'CAMPAIGN', releaseId: 'other' }).expect(201);
    expect(reward.claim).toHaveBeenCalledExactlyOnceWith({ userId: 'owner1', scope: 'NODE', nodeId: 'node1' });
    expect(response.body.args.userId).toBe('owner1');
  });
  it('campaign claim takes userId from verified JWT, not body', async () => {
    const response = await request(app.getHttpServer()).post(paths[1])
      .set('Authorization', `Bearer ${jwt.sign({ sub: 'owner2', role: 'USER' })}`)
      .send({ userId: 'attacker', scope: 'NODE', nodeId: 'other' }).expect(201);
    expect(reward.claim).toHaveBeenCalledExactlyOnceWith({ userId: 'owner2', scope: 'CAMPAIGN', releaseId: 'release1' });
    expect(response.body.args.userId).toBe('owner2');
  });
});
