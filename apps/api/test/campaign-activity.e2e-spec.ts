import { publishDraftRelease } from '../src/campaign/campaign-release-publish';
import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from './web-request';
import { createTestApp } from './setup';
import { PrismaService } from '../src/common/prisma/prisma.service';

describe('Interactive activity (e2e)', () => {
  let app: INestApplication;
  let db: PrismaService;
  beforeAll(async () => { ({ app, prisma: db } = await createTestApp()); }, 30000);
  afterAll(async () => { if (app) await app.close(); });

  it('Decision access, submission, evidence, concurrency and completion', async () => {
    const tag = `a2634-${randomUUID()}`;
    const level = await db.educationLevel.create({ data: { code: tag, name: tag } });
    const grade = await db.grade.create({ data: { code: tag, name: tag, educationLevelId: level.id } });
    await db.level.upsert({ where: { requiredExp: 0 }, update: {}, create: { name: 'Test level', requiredExp: 0, displayOrder: 1 } });
    async function login(suffix: string) {
      const email = `${tag}-${suffix}@example.com`;
      await request(app.getHttpServer()).post('/api/auth/register').send({ email, password: 'Password1!', fullName: 'Campaign Test' }).expect(201);
      const user = await db.user.update({ where: { email }, data: { gradeId: grade.id } });
      const res = await request(app.getHttpServer()).post('/api/auth/login').send({ email, password: 'Password1!' }).expect(200);
      const cookies = res.headers['set-cookie'];
      const cookie = Array.isArray(cookies) ? cookies[0] : cookies;
      expect(cookie).toBeTruthy();
      return { user, cookie: String(cookie) };
    }
    const student = await login('student');
    const other = await login('other');
    const get = (path: string, cookie = student.cookie) => request(app.getHttpServer()).get(`/api${path}`).set('Cookie', cookie);
    const post = (path: string, cookie = student.cookie) => request(app.getHttpServer()).post(`/api${path}`).set('Cookie', cookie);
    const campaign = await db.campaign.create({ data: { slug: tag, gradeId: grade.id } });
    const release = await db.campaignRelease.create({ data: { campaignId: campaign.id, version: 1, title: tag } });
    const config = { schemaVersion: 1, kind: 'decision', instructions: 'Choose', payload: { question: 'Fixture question', options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] }, validation: { correctOptionId: 'a', explanation: 'Private fixture' } };
    async function node(order: number) {
      const identity = await db.campaignNodeIdentity.create({ data: { campaignId: campaign.id, stableKey: `node-${order}` } });
      const n = await db.campaignNode.create({ data: { campaignId: campaign.id, releaseId: release.id, identityId: identity.id, title: `Node ${order}`, displayOrder: order } });
      const activity = await db.nodeActivity.create({ data: { nodeId: n.id, stableKey: 'decision', title: 'Decision', type: 'MINIGAME', displayOrder: 1, config } });
      return { n, activity, path: `/campaigns/nodes/${n.id}/activities/${activity.id}`, root: `/campaigns/nodes/${n.id}` };
    }
    const a = await node(1), b = await node(2);
    await db.nodePrerequisite.create({ data: { releaseId: release.id, nodeId: b.n.id, prerequisiteNodeId: a.n.id } });
    const root = `/campaigns/${campaign.id}`;
    await post(`${root}/enroll`).expect(404);
    await db.nodeActivity.update({ where: { id: a.activity.id }, data: { config: { ...config, validation: { correctOptionId: 'missing' } } } });
    await expect(db.$transaction(tx => publishDraftRelease(tx, release.id))).rejects.toThrow('Invalid release');
    expect((await db.campaignRelease.findUniqueOrThrow({ where: { id: release.id } })).status).toBe('DRAFT');
    await db.nodeActivity.update({ where: { id: a.activity.id }, data: { config } });
    await db.$transaction(tx => publishDraftRelease(tx, release.id));
    await expect(db.$transaction(tx => publishDraftRelease(tx, release.id))).rejects.toThrow('Expected DRAFT release');
    // Database guards: reject writes to published activities, even through Prisma.
    await expect(db.nodeActivity.update({ where: { id: a.activity.id }, data: { title: 'Changed' } })).rejects.toThrow();
    await expect(db.nodeActivity.update({ where: { id: a.activity.id }, data: { config: { ...config, validation: { correctOptionId: 'b' } } } })).rejects.toThrow();
    await expect(db.nodeActivity.create({ data: { nodeId: a.n.id, stableKey: 'extra', title: 'Extra', type: 'MINIGAME', displayOrder: 2, config } })).rejects.toThrow();
    await expect(db.nodeActivity.delete({ where: { id: a.activity.id } })).rejects.toThrow();
    await expect(db.campaignRelease.update({ where: { id: release.id }, data: { status: 'DRAFT' } })).rejects.toThrow();
    const draft = await db.campaignRelease.create({ data: { campaignId: campaign.id, version: 2, title: 'Draft fixture' } });
    const draftNode = await db.campaignNode.create({ data: { campaignId: campaign.id, releaseId: draft.id, identityId: a.n.identityId, title: 'Draft node', displayOrder: 1 } });
    const draftActivity = await db.nodeActivity.create({ data: { nodeId: draftNode.id, stableKey: 'draft', title: 'Draft', type: 'MINIGAME', displayOrder: 1, config } });
    await db.nodeActivity.update({ where: { id: draftActivity.id }, data: { title: 'Edited draft' } });
    await expect(db.nodeActivity.update({ where: { id: draftActivity.id }, data: { nodeId: b.n.id, displayOrder: 2 } })).rejects.toThrow();
    await expect(db.nodeActivity.update({ where: { id: a.activity.id }, data: { nodeId: draftNode.id, displayOrder: 2 } })).rejects.toThrow();
    await db.nodeActivity.delete({ where: { id: draftActivity.id } });
    const enrollment = (await post(`${root}/enroll`).expect(201)).body.data;
    await get(a.path, other.cookie).expect(404);
    await get(a.path).expect(409);
    await post(`${a.root}/start`).expect(201);
    await post(`${b.root}/start`).expect(409);
    await get(`${a.root}/activities/${b.activity.id}`).expect(404);
    const publicData = (await get(a.path).expect(200)).body.data;
    expect(publicData).toMatchObject({ completed: false, canSubmit: true });
    expect(publicData.config).not.toHaveProperty('validation');
    for (const path of [root, `/campaigns/enrollments/${enrollment.id}/progress`]) {
      const response = await get(path).expect(200);
      expect(JSON.stringify(response.body)).not.toContain('correctOptionId');
      expect(JSON.stringify(response.body)).not.toContain('Private fixture');
    }
    const submit = (body: object, cookie = student.cookie) => post(`${a.path}/submit`, cookie).send(body);
    const wrong = { requestKey: randomUUID(), optionId: 'b' };
    await submit({ ...wrong, score: 100 }).expect(400);
    await submit({ ...wrong, optionId: 'missing' }).expect(400);
    const failed = (await submit(wrong).expect(201)).body.data;
    expect(failed).toMatchObject({ score: 0, passed: false });
    expect((await submit(wrong).expect(201)).body.data.attemptId).toBe(failed.attemptId);
    await submit({ ...wrong, optionId: 'a' }).expect(409);
    expect((await post(`${a.root}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
    await post(`${b.root}/start`).expect(409);
    const correct = { requestKey: randomUUID(), optionId: 'a' };
    const responses = await Promise.all([submit(correct).expect(201), submit(correct).expect(201)]);
    const passed = responses[0].body.data;
    expect(passed).toMatchObject({ score: 100, passed: true });
    expect(responses[1].body.data.attemptId).toBe(passed.attemptId);
    expect(await db.activityAttempt.count({ where: { userId: student.user.id, activityId: a.activity.id } })).toBe(2);
    const evidence = await db.nodeActivityProgress.findFirstOrThrow({ where: { userId: student.user.id, activityId: a.activity.id } });
    expect(evidence).toMatchObject({ status: 'COMPLETED', activityAttemptId: passed.attemptId, lessonCompletionId: null, quizAttemptId: null });
    // Deliberately corrupt TEST evidence, then restore it before completing the node.
    await db.nodeActivityProgress.update({ where: { id: evidence.id }, data: { activityAttemptId: failed.attemptId } });
    expect((await post(`${a.root}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
    await db.nodeActivityProgress.update({ where: { id: evidence.id }, data: { activityAttemptId: passed.attemptId } });
    const saved = await db.activityAttempt.findUniqueOrThrow({ where: { id: passed.attemptId } });
    await db.activityAttempt.update({ where: { id: saved.id }, data: { configHash: 'invalid' } });
    expect((await post(`${a.root}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
    await db.activityAttempt.update({ where: { id: saved.id }, data: { configHash: saved.configHash } });
    await get(`/campaigns/activities/attempts/${passed.attemptId}`, other.cookie).expect(404);
    expect((await get(`/campaigns/activities/attempts/${passed.attemptId}`).expect(200)).body.data).toMatchObject({ attemptId: passed.attemptId, passed: true });
    await submit({ requestKey: randomUUID(), optionId: 'a' }).expect(409);
    expect((await post(`${a.root}/sync`).expect(201)).body.data).toMatchObject({ nodeCompleted: true, campaignCompleted: false });
    await post(`${b.root}/start`).expect(201);
    await post(`${b.path}/submit`).send({ requestKey: randomUUID(), optionId: 'a' }).expect(201);
    expect((await post(`${b.root}/sync`).expect(201)).body.data).toMatchObject({ nodeCompleted: true, campaignCompleted: true });
    expect((await get(a.path).expect(200)).body.data).toMatchObject({ completed: true, canSubmit: false, reviewAttemptId: passed.attemptId });
    expect((await submit(correct).expect(201)).body.data.attemptId).toBe(passed.attemptId);
    expect(await db.expTransaction.count({ where: { userId: student.user.id } })).toBe(0);
    await db.campaignRelease.update({ where: { id: release.id }, data: { status: 'RETIRED' } });
    await expect(db.nodeActivity.update({ where: { id: a.activity.id }, data: { title: 'Retired edit' } })).rejects.toThrow();
    await expect(db.campaignRelease.update({ where: { id: release.id }, data: { status: 'DRAFT' } })).rejects.toThrow();
  }, 60000);
});
