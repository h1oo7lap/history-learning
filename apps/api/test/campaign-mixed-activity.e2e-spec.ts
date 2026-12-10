import { publishDraftRelease } from '../src/campaign/campaign-release-publish';
import { INestApplication } from '@nestjs/common';
import { randomUUID, createHash } from 'node:crypto';
import request from './web-request';
import { createTestApp } from './setup';
import { PrismaService } from '../src/common/prisma/prisma.service';

describe('Mixed activity hardening (e2e)', () => {
  let app: INestApplication;
  let db: PrismaService;
  beforeAll(async () => { ({ app, prisma: db } = await createTestApp()); }, 30000);
  afterAll(async () => { if (app) await app.close(); });

  it('BH05–BH07: mixed completion, rewards and abandoned enrollment', async () => {
    const tag = `a2634c2-${randomUUID()}`;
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
    const lesson = await db.lesson.create({ data: { gradeId: grade.id, slug: tag, title: 'Current V2', content: '<p>V2</p>', status: 'PUBLISHED' } });
    async function lessonRevision(version: number) {
      const fields = { title: `Lesson V${version}`, summary: null, content: `<p>V${version}</p>`, contentJson: null, thumbnail: null, difficulty: 'EASY' as const, estimatedTime: 10 };
      const contentHash = createHash('sha256').update('history.lesson-revision.content.v1\n' + JSON.stringify(fields)).digest('hex');
      const { contentJson, ...data } = fields;
      void contentJson;
      const rev = await db.lessonRevision.create({ data: { ...data, lessonId: lesson.id, version, contentHash } });
      return db.lessonRevision.update({ where: { id: rev.id }, data: { status: 'PUBLISHED', publishedAt: new Date() } });
    }
    const l1 = await lessonRevision(1), l2 = await lessonRevision(2);
    await db.lesson.update({ where: { id: lesson.id }, data: { currentRevisionId: l2.id } });
    const quiz = await db.quiz.create({ data: { gradeId: grade.id, title: 'Current quiz', status: 'PUBLISHED', lessons: { create: [{ lessonId: lesson.id }] } } });
    async function quizRevision(version: number) {
      const rev = await db.quizRevision.create({ data: { quizId: quiz.id, version, title: `Quiz V${version}`, passScore: 60 } });
      const question = await db.revisionQuestion.create({ data: { quizRevisionId: rev.id, content: `Question V${version}`, type: 'SINGLE_CHOICE', points: version * 2, answers: { create: [{ content: 'Correct', isCorrect: true, displayOrder: 0 }, { content: 'Wrong', isCorrect: false, displayOrder: 1 }] } }, include: { answers: true } });
      await db.quizRevision.update({ where: { id: rev.id }, data: { status: 'PUBLISHED', publishedAt: new Date() } });
      return { rev, question, answer: question.answers.find(a => a.isCorrect)! };
    }
    const q1 = await quizRevision(1), q2 = await quizRevision(2);
    await db.quiz.update({ where: { id: quiz.id }, data: { currentRevisionId: q2.rev.id } });
    const campaign = await db.campaign.create({ data: { slug: tag, gradeId: grade.id } });
    const release = await db.campaignRelease.create({ data: { campaignId: campaign.id, version: 1, title: tag } });
    async function node(order: number, lessonRevisionId: string) {
      const identity = await db.campaignNodeIdentity.create({ data: { campaignId: campaign.id, stableKey: `node-${order}` } });
      const n = await db.campaignNode.create({ data: { campaignId: campaign.id, releaseId: release.id, identityId: identity.id, title: `Node ${order}`, displayOrder: order } });
      await db.nodeActivity.create({ data: { nodeId: n.id, stableKey: 'lesson', title: 'Lesson', type: 'LESSON', displayOrder: 1, lessonRevisionId } });
      return n;
    }
    const n1 = await node(1, l1.id), n2 = await node(2, l2.id);
    await db.nodeActivity.create({ data: { nodeId: n1.id, stableKey: 'quiz', title: 'Quiz', type: 'QUIZ', displayOrder: 2, quizRevisionId: q1.rev.id } });
    await db.nodePrerequisite.create({ data: { releaseId: release.id, nodeId: n2.id, prerequisiteNodeId: n1.id } });
    const root = `/campaigns/${campaign.id}`, p1 = `/campaigns/nodes/${n1.id}`, p2 = `/campaigns/nodes/${n2.id}`;
    const decision = await db.nodeActivity.create({ data: {
      nodeId: n1.id, stableKey: 'decision', title: 'Decision', type: 'MINIGAME', displayOrder: 3,
      config: { schemaVersion: 1, kind: 'decision', instructions: 'Choose', payload: { question: 'Fixture question', options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] }, validation: { correctOptionId: 'a', explanation: 'Option A is the correct fixture answer.' } },
    } });
    await db.rewardPolicy.create({ data: { releaseId: release.id, nodeId: n1.id, scope: 'NODE', expAmount: 25 } });
    await db.rewardPolicy.create({ data: { releaseId: release.id, scope: 'CAMPAIGN', expAmount: 50 } });
    await db.$transaction(tx => publishDraftRelease(tx, release.id));
    const enrollment = (await post(`${root}/enroll`).expect(201)).body.data;
    const abandoned = (await post(`${root}/enroll`, other.cookie).expect(201)).body.data;
    const path = `${p1}/activities/${decision.id}`;
    const claim = `/rewards/nodes/${n1.id}/claim`;
    const campaignClaim = `/rewards/campaigns/${release.id}/claim`;
    await post(`${p1}/start`, other.cookie).expect(201);
    await db.campaignEnrollment.update({ where: { id: abandoned.id }, data: { status: 'ABANDONED' } });
    await get(path, other.cookie).expect(409);
    await post(`${path}/submit`, other.cookie).send({ requestKey: randomUUID(), optionId: 'a' }).expect(409);
    await post(`${p1}/sync`, other.cookie).expect(409);
    await post(claim, other.cookie).expect(400);
    expect(await db.activityAttempt.count({ where: { userId: other.user.id } })).toBe(0);
    expect(await db.rewardGrant.count({ where: { userId: other.user.id } })).toBe(0);
    await post(`${p1}/start`).expect(201);
    await post(claim).expect(400);
    await post(campaignClaim).expect(400);
    await post(`${p1}/lesson/complete`).expect(201);
    expect((await post(`${p1}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
    const start = (await post(`${p1}/quiz/start`).expect(201)).body.data;
    await post(`/quizzes/${quiz.id}/submit`).send({ attemptId: start.attemptId, answers: [{ questionId: q1.question.id, answerIds: [q1.answer.id] }] }).expect(200);
    expect((await post(`${p1}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
    await post(claim).expect(400);
    await post(`${p2}/start`).expect(409);
    const failed = (await post(`${path}/submit`).send({ requestKey: randomUUID(), optionId: 'b' }).expect(201)).body.data;
    expect(failed.passed).toBe(false);
    expect((await post(`${p1}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
    const passed = (await post(`${path}/submit`).send({ requestKey: randomUUID(), optionId: 'a' }).expect(201)).body.data;
    expect(passed.passed).toBe(true);
    await post(claim).expect(400);
    expect((await post(`${p1}/sync`).expect(201)).body.data).toMatchObject({ nodeCompleted: true, campaignCompleted: false });
    const evidence = await db.nodeActivityProgress.findMany({ where: { nodeId: n1.id, userId: student.user.id } });
    expect(evidence).toHaveLength(3);
    expect(evidence.every(e => e.status === 'COMPLETED')).toBe(true);
    expect(evidence.find(e => e.activityId === decision.id)?.activityAttemptId).toBe(passed.attemptId);
    const before = await db.user.findUniqueOrThrow({ where: { id: student.user.id } });
    expect((await post(claim).expect(201)).body.data).toMatchObject({ alreadyClaimed: false, expGained: 25 });
    expect((await post(claim).expect(201)).body.data).toMatchObject({ alreadyClaimed: true, expGained: 0 });
    expect((await db.user.findUniqueOrThrow({ where: { id: student.user.id } })).totalExp).toBe(before.totalExp + 25);
    await post(campaignClaim).expect(400);
    await post(`${p2}/start`).expect(201);
    await post(`${p2}/lesson/complete`).expect(201);
    expect((await post(`${p2}/sync`).expect(201)).body.data.campaignCompleted).toBe(true);
    expect((await db.campaignEnrollment.findUniqueOrThrow({ where: { id: enrollment.id } })).status).toBe('COMPLETED');
    expect((await post(campaignClaim).expect(201)).body.data).toMatchObject({ alreadyClaimed: false, expGained: 50 });
    expect((await post(campaignClaim).expect(201)).body.data).toMatchObject({ alreadyClaimed: true, expGained: 0 });
    expect(await db.rewardGrant.count({ where: { userId: student.user.id, campaignId: campaign.id } })).toBe(2);
  }, 60000);
});
