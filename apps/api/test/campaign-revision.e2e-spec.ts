import { INestApplication } from '@nestjs/common';
import { randomUUID, createHash } from 'node:crypto';
import request from './web-request';
import { createTestApp } from './setup';
import { PrismaService } from '../src/common/prisma/prisma.service';

describe('Campaign revision (e2e)', () => {
  let app: INestApplication;
  let db: PrismaService;
  beforeAll(async () => { ({ app, prisma: db } = await createTestApp()); }, 30000);
  afterAll(async () => { if (app) await app.close(); });

  it('IT01–IT14: pinned revision journey, access, evidence and reward idempotency', async () => {
    const tag = `a2435-${randomUUID()}`;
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
    // IT01
    await get(root).expect(404);
    await post(`${root}/enroll`).expect(404);
    await db.campaignRelease.update({ where: { id: release.id }, data: { status: 'PUBLISHED', publishedAt: new Date() } });
    // IT02–04, IT13
    const enrollment = (await post(`${root}/enroll`).expect(201)).body.data;
    expect(enrollment.releaseId).toBe(release.id);
    await get(`/campaigns/enrollments/${enrollment.id}/progress`, other.cookie).expect(404);
    await get(`${p1}/lesson`, other.cookie).expect(404);
    await get(`${p1}/lesson`).expect(409);
    await post(`${p1}/start`).expect(201);
    await post(`${p2}/start`).expect(409);
    // IT05–06: ordinary V2 completion cannot satisfy V1.
    await post(`/lessons/${lesson.id}/complete`).expect(201);
    expect((await get(`${p1}/lesson`).expect(200)).body.data).toMatchObject({ revisionId: l1.id, title: l1.title, content: l1.content, revisionCompleted: false });
    await post(`${p1}/quiz/start`).expect(403);
    const beforeQuizProgress = (
        await get(
            `/campaigns/enrollments/${enrollment.id}/progress`
        ).expect(200)
    ).body.data;

    const beforeQuizActivity = beforeQuizProgress.nodes
        .find((n: { id: string }) => n.id === n1.id)
        .activities.find(
            (a: { type: string }) => a.type === 'QUIZ'
        );

    expect(beforeQuizActivity.reviewAttemptId).toBeNull();
    expect((await post(`${p1}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
    await post(`${p1}/lesson/complete`).expect(201);
    expect(await db.lessonRevisionCompletion.count({ where: { userId: student.user.id, lessonRevisionId: l1.id } })).toBe(1);
    expect((await get(`${p1}/lesson`).expect(200)).body.data.revisionCompleted).toBe(true);
    // IT07–08: create ordinary V2 attempt before starting pinned V1.
    const ordinary = (await post(`/quizzes/${quiz.id}/start`).expect(201)).body.data;
    expect((await db.quizAttempt.findUniqueOrThrow({ where: { id: ordinary.attemptId } })).quizRevisionId).toBe(q2.rev.id);
    const start = (await post(`${p1}/quiz/start`).expect(201)).body.data;
    expect(start.attemptId).not.toBe(ordinary.attemptId);
    expect(start.questions.map((q: { id: string }) => q.id)).toEqual([q1.question.id]);
    expect(start.questions[0].answers[0]).not.toHaveProperty('isCorrect');
    expect((await db.quizAttempt.findUniqueOrThrow({ where: { id: start.attemptId } })).quizRevisionId).toBe(q1.rev.id);
    // IT09: V1 score differs from V2.
    const payload = { attemptId: start.attemptId, answers: [{ questionId: q1.question.id, answerIds: [q1.answer.id] }] };
    await post(`/quizzes/${quiz.id}/submit`, other.cookie).send(payload).expect(404);
    const result = (await post(`/quizzes/${quiz.id}/submit`).send(payload).expect(200)).body.data;
    expect(result).toMatchObject({ score: 2, totalScore: 2, passed: true });
    expect(await db.revisionAttemptAnswer.findMany({ where: { attemptId: start.attemptId } })).toMatchObject([{ quizRevisionId: q1.rev.id, revisionAnswerId: q1.answer.id, isCorrect: true }]);
    // IT10–11: repeat sync while enrollment is still active.
    expect((await post(`${p1}/sync`).expect(201)).body.data).toMatchObject({ nodeCompleted: true, campaignCompleted: false });
    expect((await post(`${p1}/sync`).expect(201)).body.data.alreadyCompleted).toBe(true);
    const progress = (await get(`/campaigns/enrollments/${enrollment.id}/progress`).expect(200)).body.data;
    expect(progress.nodes.find((n: { id: string }) => n.id === n2.id).unlocked).toBe(true);
    expect(progress.campaignReward).toBeNull();
    expect(progress.nodes).toHaveLength(2);
    const completedQuizActivity = progress.nodes
        .find((n: { id: string }) => n.id === n1.id)
        .activities.find(
            (a: { type: string }) => a.type === 'QUIZ'
        );

    expect(completedQuizActivity).toMatchObject({
        status: 'COMPLETED',
        reviewAttemptId: start.attemptId,
    });

    expect(completedQuizActivity.reviewAttemptId)
        .not.toBe(ordinary.attemptId);
    expect(progress.nodes.every((n: { reward: unknown }) => n.reward === null)).toBe(true);
    // IT14: existing lesson/quiz EXP only, not future Campaign RewardPolicy.
    const rewardCount = await db.expTransaction.count({ where: { userId: student.user.id } });
    expect(rewardCount).toBe(3);
    await post(`${p1}/lesson/complete`).expect(201);
    await post(`/quizzes/${quiz.id}/submit`).send(payload).expect(200);
    expect(await db.expTransaction.count({ where: { userId: student.user.id } })).toBe(rewardCount);
    // IT12: V2 evidence already exists; node 2 can now complete.
    await post(`${p2}/start`).expect(201);
    expect((await post(`${p2}/sync`).expect(201)).body.data).toMatchObject({ nodeCompleted: true, campaignCompleted: true });
    expect((await db.campaignEnrollment.findUniqueOrThrow({ where: { id: enrollment.id } })).status).toBe('COMPLETED');
    // Completed enrollment: review pinned lesson, reject mutations, repeat sync safely.
    expect((await get(`${p1}/lesson`).expect(200)).body.data).toMatchObject({ revisionId: l1.id, revisionCompleted: true });
    await post(`${p1}/lesson/complete`).expect(409);
    await post(`${p1}/quiz/start`).expect(409);
    expect((await post(`${p2}/sync`).expect(201)).body.data).toMatchObject({ alreadyCompleted: true, campaignCompleted: true });
    expect(await db.expTransaction.count({ where: { userId: student.user.id } })).toBe(rewardCount);
    // EH: Completed campaign preserves the correct review attempt.
    const attemptsBeforeReview = await db.quizAttempt.count({
        where: { userId: student.user.id },
    });

    const finalProgress = (
        await get(
            `/campaigns/enrollments/${enrollment.id}/progress`
        ).expect(200)
    ).body.data;

    const finalQuizActivity = finalProgress.nodes
        .find((n: { id: string }) => n.id === n1.id)
        .activities.find(
            (a: { type: string }) => a.type === 'QUIZ'
        );

    expect(finalQuizActivity.reviewAttemptId)
        .toBe(start.attemptId);

    expect(await db.quizAttempt.count({
        where: { userId: student.user.id },
    })).toBe(attemptsBeforeReview);

    expect(await db.expTransaction.count({
        where: { userId: student.user.id },
    })).toBe(rewardCount);
  }, 60000);
});
