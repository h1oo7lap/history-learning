
import { INestApplication } from '@nestjs/common';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import request from './web-request';
import { createTestApp } from './setup';
import { PrismaService } from '../src/common/prisma/prisma.service';

const token = `rc_${process.pid}_${Date.now().toString(36)}`;
const id = (suffix: string) => `${token}_${suffix}`;

describe.sequential('Campaign Reward & Collection HTTP E2E', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let userId: string;
  let otherUserId: string;
  let cookie: string;
  let otherCookie: string;

  const gradeId = id('grade');
  const campaignId = id('campaign');
  const releaseId = id('release');
  const enrollmentId = id('enrollment');

  const cardId = id('card');
  const inactiveCardId = id('inactive_card');

  const nodeId = id('node');
  const inactiveNodeId = id('inactive_node');
  const expNodeId = id('exp_node');

  const characterId = id('character');
  const eventId = id('event');

  async function registerUser(suffix: string) {
    const email = `${id(suffix)}@example.com`;
    const password = 'Password1!';

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email,
        password,
        fullName: 'Reward E2E Student',
      })
      .expect(201);

    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password })
      .expect(200);

    const header = login.headers['set-cookie'];

    const authCookie = Array.isArray(header)
      ? header[0] ?? ''
      : String(header ?? '');

    expect(authCookie).not.toBe('');

    const user = await prisma.user.findUniqueOrThrow({
      where: { email },
    });

    return {
      userId: user.id,
      cookie: authCookie,
    };
  }

  async function createNode(
    targetNodeId: string,
    order: number,
    expAmount: number,
    rewardCardId: string | null,
  ) {
    const identityId = `${targetNodeId}_identity`;

    await prisma.campaignNodeIdentity.create({
      data: {
        id: identityId,
        campaignId,
        stableKey: identityId,
      },
    });

    await prisma.campaignNode.create({
      data: {
        id: targetNodeId,
        campaignId,
        releaseId,
        identityId,
        title: `Reward test node ${order}`,
        displayOrder: order,
      },
    });

    await prisma.rewardPolicy.create({
      data: {
        releaseId,
        nodeId: targetNodeId,
        scope: 'NODE',
        expAmount,
        cardId: rewardCardId,
      },
    });
  }

  async function completeNode(targetNodeId: string) {
    await prisma.nodeProgress.create({
      data: {
        userId,
        releaseId,
        enrollmentId,
        nodeId: targetNodeId,
        status: 'COMPLETED',
        completedAt: new Date(),
      },
    });
  }

  async function snapshot(targetUserId: string) {
    const [user, grants, exps, cards] = await Promise.all([
      prisma.user.findUniqueOrThrow({
        where: { id: targetUserId },
      }),
      prisma.rewardGrant.findMany({
        where: { userId: targetUserId },
        orderBy: { id: 'asc' },
      }),
      prisma.expTransaction.findMany({
        where: { userId: targetUserId },
        orderBy: { id: 'asc' },
      }),
      prisma.userCard.findMany({
        where: { userId: targetUserId },
        orderBy: { id: 'asc' },
      }),
    ]);

    return {
      totalExp: user.totalExp,
      grants,
      exps,
      cards,
    };
  }

  function claimNode(targetNodeId: string, authCookie: string) {
    return request(app.getHttpServer())
      .post(`/api/rewards/nodes/${targetNodeId}/claim`)
      .set('Cookie', authCookie);
  }

  function collection(authCookie: string) {
    return request(app.getHttpServer())
      .get('/api/users/me/collection')
      .set('Cookie', authCookie);
  }

  beforeAll(async () => {
    const url = process.env.TEST_DATABASE_URL;

    if (!url) {
      throw new Error('Missing TEST_DATABASE_URL');
    }

    const parsed = new URL(url);

    if (
      !['postgres:', 'postgresql:'].includes(parsed.protocol) ||
      !['localhost', '127.0.0.1'].includes(parsed.hostname) ||
      parsed.port !== '5432' ||
      parsed.username !== 'history' ||
      parsed.pathname !== '/history_learning_test'
    ) {
      throw new Error('Unsafe E2E database target');
    }

    ({ app, prisma } = await createTestApp());

    const first = await registerUser('student');
    const second = await registerUser('other');

    userId = first.userId;
    cookie = first.cookie;

    otherUserId = second.userId;
    otherCookie = second.cookie;

    const level = await prisma.educationLevel.create({
      data: {
        code: id('level'),
        name: 'Reward E2E level',
      },
    });

    await prisma.grade.create({
      data: {
        id: gradeId,
        educationLevelId: level.id,
        code: id('grade_code'),
        name: 'Reward E2E grade',
      },
    });

    await prisma.historyCard.create({
      data: {
        id: cardId,
        slug: id('card_slug'),
        name: 'Reward E2E active card',
        type: 'CHARACTER',
        rarity: 'EPIC',
        status: 'ACTIVE',
      },
    });

    await prisma.historyCard.create({
      data: {
        id: inactiveCardId,
        slug: id('inactive_card_slug'),
        name: 'Reward E2E inactive card',
        type: 'ARTIFACT',
        rarity: 'RARE',
        status: 'INACTIVE',
      },
    });

    await prisma.campaign.create({
      data: {
        id: campaignId,
        gradeId,
        slug: id('campaign_slug'),
      },
    });

    await prisma.campaignRelease.create({
      data: {
        id: releaseId,
        campaignId,
        version: 1,
        status: 'PUBLISHED',
        title: 'Reward HTTP E2E',
      },
    });

    await prisma.campaignEnrollment.create({
      data: {
        id: enrollmentId,
        userId,
        campaignId,
        releaseId,
        status: 'IN_PROGRESS',
      },
    });

    await createNode(nodeId, 1, 10, cardId);
    await createNode(inactiveNodeId, 2, 20, inactiveCardId);
    await createNode(expNodeId, 3, 30, null);

    await prisma.rewardPolicy.create({
      data: {
        releaseId,
        scope: 'CAMPAIGN',
        expAmount: 50,
      },
    });

    await prisma.historicalCharacter.create({
      data: {
        id: characterId,
        slug: id('character_slug'),
        name: 'Reward E2E character',
      },
    });

    await prisma.historicalEvent.create({
      data: {
        id: eventId,
        slug: id('event_slug'),
        name: 'Reward E2E event',
      },
    });

    await prisma.userCharacter.create({
      data: { userId, characterId },
    });

    await prisma.userEvent.create({
      data: { userId, eventId },
    });
  }, 30000);

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  }, 30000);

  async function rewardProgress(authCookie = cookie, target = enrollmentId) {
    return (await request(app.getHttpServer())
      .get(`/api/campaigns/enrollments/${target}/progress`)
      .set('Cookie', authCookie).expect(200)).body.data;
  }

  it('RP01: previews active, inactive and EXP-only policies', async () => {
    const before = await snapshot(userId);
    const p = await rewardProgress();
    expect(p).toMatchObject({ releaseId, campaignRewardClaimed: false,
      campaignReward: { expAmount: 50, card: null } });
    expect(p.nodes).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: nodeId, rewardClaimed: false, reward: { expAmount: 10, card: expect.objectContaining({ id: cardId, status: 'ACTIVE', rarity: 'EPIC' }) } }),
      expect.objectContaining({ id: inactiveNodeId, reward: { expAmount: 20, card: expect.objectContaining({ id: inactiveCardId, status: 'INACTIVE' }) } }),
      expect.objectContaining({ id: expNodeId, reward: { expAmount: 30, card: null } }),
    ]));
    expect(await snapshot(userId)).toEqual(before);
  });

  it('RP02: preview stays pinned to enrollment release', async () => {
    const newer = await prisma.campaignRelease.create({ data: {
      campaignId, version: 2, title: 'Newer reward release', status: 'PUBLISHED',
    } });
    await prisma.rewardPolicy.create({ data: { releaseId: newer.id, scope: 'CAMPAIGN', expAmount: 999 } });
    expect(await rewardProgress()).toMatchObject({ releaseId, campaignReward: { expAmount: 50, card: null } });
  });

  it('RC01: rejects unauthenticated reward claims', async () => {
    const before = await snapshot(userId);

    await request(app.getHttpServer())
      .post(`/api/rewards/nodes/${nodeId}/claim`)
      .expect(401);

    await request(app.getHttpServer())
      .post(`/api/rewards/campaigns/${releaseId}/claim`)
      .expect(401);

    await request(app.getHttpServer())
      .get('/api/users/me/collection')
      .expect(401);

    expect(await snapshot(userId)).toEqual(before);
  });

  it('RC02: rejects incomplete node', async () => {
    const before = await snapshot(userId);

    await claimNode(nodeId, cookie).expect(400);

    expect(await snapshot(userId)).toEqual(before);
  });

  it('RC03: completed node grants EXP and card', async () => {
    await completeNode(nodeId);

    const before = await snapshot(userId);

    const res = await claimNode(nodeId, cookie).expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      alreadyClaimed: false,
      expGained: 10,
      cardGranted: true,
    });

    const after = await snapshot(userId);

    expect(after.totalExp).toBe(before.totalExp + 10);
    expect(after.grants).toHaveLength(before.grants.length + 1);
    expect(after.exps).toHaveLength(before.exps.length + 1);
    expect(after.cards).toHaveLength(before.cards.length + 1);

    const grant = after.grants.find(
      (item) => item.id === res.body.data.grant.id,
    );

    expect(grant).toMatchObject({
      scope: 'NODE',
      grantedExp: 10,
      cardId,
      cardGranted: true,
    });

    expect(after.exps).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: grant?.expTransactionId,
          amount: 10,
          type: 'NODE_COMPLETION',
        }),
      ]),
    );

    expect(after.cards).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ userId, cardId }),
      ]),
    );
  });

  it('RC04: owned card appears in collection', async () => {
    const res = await collection(cookie).expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.totalHistoryCards).toBe(1);

    expect(res.body.data.historyCards).toEqual([
      expect.objectContaining({
        id: cardId,
        type: 'CHARACTER',
        rarity: 'EPIC',
        status: 'ACTIVE',
        obtainedAt: expect.any(String),
      }),
    ]);
  });

  it('RC05: repeated claim does not duplicate reward', async () => {
    const before = await snapshot(userId);

    const res = await claimNode(nodeId, cookie).expect(201);

    expect(res.body.data).toMatchObject({
      alreadyClaimed: true,
      expGained: 0,
      cardGranted: false,
    });

    expect(await snapshot(userId)).toEqual(before);
  });

  it('RC06: another user cannot claim on behalf of owner', async () => {
    const beforeOwner = await snapshot(userId);
    const beforeOther = await snapshot(otherUserId);

    await claimNode(nodeId, otherCookie)
      .send({ userId })
      .expect(400);

    expect(await snapshot(userId)).toEqual(beforeOwner);
    expect(await snapshot(otherUserId)).toEqual(beforeOther);
  });

  it('RC07: collection is isolated by authenticated user', async () => {
    const res = await collection(otherCookie).expect(200);

    expect(res.body.data.historyCards).toEqual([]);
    expect(res.body.data.totalHistoryCards).toBe(0);
    expect(res.body.data.totalCollectionItems).toBe(0);
  });

  it('RC08: inactive card blocks the entire reward', async () => {
    await completeNode(inactiveNodeId);

    const before = await snapshot(userId);

    await claimNode(inactiveNodeId, cookie).expect(400);

    expect(await snapshot(userId)).toEqual(before);
  });

  it('RC09: reactivated card can be claimed', async () => {
    await prisma.historyCard.update({
      where: { id: inactiveCardId },
      data: { status: 'ACTIVE' },
    });

    const before = await snapshot(userId);

    const res = await claimNode(inactiveNodeId, cookie).expect(201);

    expect(res.body.data).toMatchObject({
      alreadyClaimed: false,
      expGained: 20,
      cardGranted: true,
    });

    const after = await snapshot(userId);

    expect(after.totalExp).toBe(before.totalExp + 20);
    expect(after.grants).toHaveLength(before.grants.length + 1);
    expect(after.exps).toHaveLength(before.exps.length + 1);
    expect(after.cards).toHaveLength(before.cards.length + 1);

    const result = await collection(cookie).expect(200);

    expect(result.body.data.totalHistoryCards).toBe(2);

    expect(result.body.data.historyCards).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: inactiveCardId }),
      ]),
    );
  });

  it('RC10: EXP-only policy does not create UserCard', async () => {
    await completeNode(expNodeId);

    const before = await snapshot(userId);

    const res = await claimNode(expNodeId, cookie).expect(201);

    expect(res.body.data).toMatchObject({
      alreadyClaimed: false,
      expGained: 30,
      cardGranted: false,
    });

    const after = await snapshot(userId);

    expect(after.totalExp).toBe(before.totalExp + 30);
    expect(after.grants).toHaveLength(before.grants.length + 1);
    expect(after.exps).toHaveLength(before.exps.length + 1);
    expect(after.cards).toEqual(before.cards);
  });

  it('RC11: completed campaign grants EXP exactly once', async () => {
    const before = await snapshot(userId);

    await request(app.getHttpServer())
      .post(`/api/rewards/campaigns/${releaseId}/claim`)
      .set('Cookie', cookie)
      .expect(400);

    expect(await snapshot(userId)).toEqual(before);

    await prisma.campaignEnrollment.update({
      where: { id: enrollmentId },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
      },
    });

    const res = await request(app.getHttpServer())
      .post(`/api/rewards/campaigns/${releaseId}/claim`)
      .set('Cookie', cookie)
      .expect(201);

    expect(res.body.data).toMatchObject({
      alreadyClaimed: false,
      expGained: 50,
      cardGranted: false,
    });

    const after = await snapshot(userId);

    expect(after.totalExp).toBe(before.totalExp + 50);
    expect(after.grants).toHaveLength(before.grants.length + 1);
    expect(after.exps).toHaveLength(before.exps.length + 1);
    expect(after.cards).toEqual(before.cards);

    const repeat = await request(app.getHttpServer())
      .post(`/api/rewards/campaigns/${releaseId}/claim`)
      .set('Cookie', cookie)
      .expect(201);

    expect(repeat.body.data).toMatchObject({
      alreadyClaimed: true,
      expGained: 0,
      cardGranted: false,
    });

    expect(await snapshot(userId)).toEqual(after);
  });

  it('RC12: preserves legacy collection and correct totals', async () => {
    const res = await collection(cookie).expect(200);

    expect(res.body.data).toMatchObject({
      totalCharacters: 1,
      totalEvents: 1,
      totalCards: 2,
      totalHistoryCards: 2,
      totalCollectionItems: 4,
    });

    expect(res.body.data.characters).toEqual([
      expect.objectContaining({ id: characterId }),
    ]);

    expect(res.body.data.events).toEqual([
      expect.objectContaining({ id: eventId }),
    ]);

    const after = await snapshot(userId);

    expect(after.totalExp).toBe(110);
    expect(after.grants).toHaveLength(4);
    expect(after.exps).toHaveLength(4);
    expect(after.cards).toHaveLength(2);
  });
  it('RP03: claimed flags persist and remain user-specific', async () => {
    const p = await rewardProgress();
    expect(p.campaignRewardClaimed).toBe(true);
    expect(p.nodes).toHaveLength(3);
    expect(p.nodes.every((n: { rewardClaimed: boolean }) => n.rewardClaimed)).toBe(true);
    await request(app.getHttpServer()).get(`/api/campaigns/enrollments/${enrollmentId}/progress`).set('Cookie', otherCookie).expect(404);
    const other = await prisma.campaignEnrollment.create({ data: { userId: otherUserId, campaignId, releaseId, status: 'IN_PROGRESS' } });
    const q = await rewardProgress(otherCookie, other.id);
    expect(q.campaignRewardClaimed).toBe(false);
    expect(q.nodes).toHaveLength(3);
    expect(q.nodes.every((n: { rewardClaimed: boolean }) => n.rewardClaimed === false)).toBe(true);
  });

});
