import { publishDraftRelease } from '../src/campaign/campaign-release-publish';
import { INestApplication } from '@nestjs/common';
import { randomUUID, createHash } from 'node:crypto';
import request from './web-request';
import { createTestApp } from './setup';
import { PrismaService } from '../src/common/prisma/prisma.service';

describe('Special mixed activity (e2e)', () => {
  let app: INestApplication;
  let db: PrismaService;
  beforeAll(async () => { ({ app, prisma: db } = await createTestApp()); }, 30000);
  afterAll(async () => { if (app) await app.close(); });

  it('Ten activity kinds coexistence, timed lifecycle and rewards', async () => {
    const target = await db.$queryRaw<Array<{name:string}>>`SELECT current_database() AS name`;
    expect(target[0]?.name).toBe('history_learning_test');
    const tag = `a266f-${randomUUID()}`;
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
    const correctPairs = [{ leftId: 'l1', rightId: 'r2' }, { leftId: 'l2', rightId: 'r1' }];
    const wrongPairs = [{ leftId: 'l1', rightId: 'r1' }, { leftId: 'l2', rightId: 'r2' }];
    const matching = await db.nodeActivity.create({ data: {
      nodeId: n1.id, stableKey: 'matching', title: 'Matching', type: 'MATCHING', displayOrder: 4, isRequired: true,
      config: { schemaVersion: 1, kind: 'matching', instructions: 'Ghép nhân vật với sự kiện', payload: {
        leftItems: [{ id: 'l1', label: 'Ngô Quyền' }, { id: 'l2', label: 'Trần Hưng Đạo' }],
        rightItems: [{ id: 'r1', label: 'Bạch Đằng 1288' }, { id: 'r2', label: 'Bạch Đằng 938' }],
      }, validation: { correctPairs, explanation: 'Ngô Quyền năm 938, Trần Hưng Đạo năm 1288.' } },
    } });
    const correctOrder = ['e1', 'e2', 'e3'];
    const wrongOrder = ['e3', 'e1', 'e2'];
    const ordering = await db.nodeActivity.create({ data: {
      nodeId: n1.id, stableKey: 'ordering', title: 'Ordering', type: 'TIMELINE', displayOrder: 5, isRequired: true,
      config: { schemaVersion: 1, kind: 'ordering', instructions: 'Sắp xếp sự kiện theo thời gian', payload: {
        items: [{ id: 'e3', label: 'Chiến thắng Bạch Đằng thời Trần' }, { id: 'e1', label: 'Chiến thắng Bạch Đằng thời Ngô Quyền' }, { id: 'e2', label: 'Lý Công Uẩn dời đô về Thăng Long' }],
      }, validation: { correctOrder, explanation: '938, 1010, 1288.' } },
    } });
    const identification = await db.nodeActivity.create({ data: {
      nodeId: n1.id, stableKey: 'identification', title: 'Identification', type: 'IDENTIFICATION', displayOrder: 6, isRequired: true,
      config: { schemaVersion: 1, kind: 'identification', instructions: 'Nhận diện nhân vật', payload: {
        question: 'Ai lãnh đạo chiến thắng Bạch Đằng năm 938?', clue: 'Chiến thắng năm 938', options: [{ id: 'a', label: 'Ngô Quyền' }, { id: 'b', label: 'Trần Hưng Đạo' }],
      }, validation: { correctOptionId: 'a', explanation: 'Ngô Quyền năm 938.' } },
    } });
    const correctAssignments = [{ itemId: 'i1', groupId: 'ly' }, { itemId: 'i2', groupId: 'tran' }, { itemId: 'i3', groupId: 'ly' }];
    const wrongAssignments = [{ itemId: 'i1', groupId: 'tran' }, ...correctAssignments.slice(1)];
    const classification = await db.nodeActivity.create({ data: {
      nodeId: n1.id, stableKey: 'classification', title: 'Classification', type: 'MINIGAME', displayOrder: 7, isRequired: true,
      config: { schemaVersion: 1, kind: 'classification', instructions: 'Phân loại theo triều đại', payload: {
        items: [{ id: 'i1', label: 'Lý Thái Tổ' }, { id: 'i2', label: 'Trần Hưng Đạo' }, { id: 'i3', label: 'Lý Thường Kiệt' }],
        groups: [{ id: 'ly', label: 'Thời Lý' }, { id: 'tran', label: 'Thời Trần' }],
      }, validation: { correctAssignments, explanation: 'Phân loại theo triều đại.' } },
    } });
    const exploration = await db.nodeActivity.create({ data: {
      nodeId: n1.id, stableKey: 'exploration', title: 'Exploration', type: 'EXPLORATION', displayOrder: 8, isRequired: true,
      config: { schemaVersion: 1, kind: 'exploration', instructions: 'Khám phá tất cả điểm thông tin', payload: {
        imageUrl: '/images/a266e-fixture-map.png', imageAlt: 'Sơ đồ minh họa Bạch Đằng',
        points: [{ id: 'p1', label: 'Bãi cọc', description: 'Vai trò của bãi cọc.', hotspot: { x: 25, y: 35 } }, { id: 'p2', label: 'Thủy triều', description: 'Vai trò của thủy triều.', hotspot: { x: 75, y: 65 } }, { id: 'p3', label: 'Ý nghĩa', description: 'Ý nghĩa chiến thắng.' }],
      }, validation: { completionRule: 'ALL_POINTS', explanation: 'Đã khám phá đầy đủ.' } },
    } });
    const placements = [{itemId:'a',slotId:'s1'},{itemId:'b',slotId:'s2'}];
    const placement = await db.nodeActivity.create({data:{nodeId:n1.id,stableKey:'placement',title:'Placement',type:'MINIGAME',displayOrder:9,isRequired:true,config:{schemaVersion:1,kind:'placement',instructions:'Place items',payload:{items:[{id:'a',label:'A'},{id:'b',label:'B'}],slots:[{id:'s1',label:'First',x:25,y:50},{id:'s2',label:'Second',x:75,y:50}]},validation:{correctPlacements:placements,explanation:'Done'}}}});
    const sequence = await db.nodeActivity.create({data:{nodeId:n1.id,stableKey:'sequence',title:'Sequence Action',type:'MINIGAME',displayOrder:10,isRequired:true,config:{schemaVersion:1,kind:'sequence_action',instructions:'Act',payload:{states:['start','ready','done','failed'].map(id=>({id,label:id,description:id})),actions:['prepare','finish','skip','wait'].map(id=>({id,label:id})),transitions:[{fromStateId:'start',actionId:'prepare',toStateId:'ready'},{fromStateId:'start',actionId:'skip',toStateId:'failed'},{fromStateId:'ready',actionId:'wait',toStateId:'ready'},{fromStateId:'ready',actionId:'finish',toStateId:'done'}],initialStateId:'start',maxActions:4},validation:{goalStateIds:['done'],explanation:'Done'}}}});
    const grid = await db.nodeActivity.create({data:{nodeId:n1.id,stableKey:'grid',title:'Grid Navigation',type:'MINIGAME',displayOrder:11,isRequired:true,config:{schemaVersion:1,kind:'grid_navigation',instructions:'Navigate',payload:{width:3,height:3,start:{x:0,y:0},goal:{x:2,y:2},obstacles:[{x:1,y:1}],collectibles:[{id:'c',label:'Item',x:2,y:0}],maxMoves:8},validation:{completionRule:'GOAL_AND_ALL_COLLECTIBLES',explanation:'Done'}}}});
    const timed = await db.nodeActivity.create({data:{nodeId:n1.id,stableKey:'timed',title:'Timed Interaction',type:'MINIGAME',displayOrder:12,isRequired:true,config:{schemaVersion:1,kind:'timed_interaction',instructions:'Plant two stakes',payload:{durationMs:15000,targetCount:2,minActionIntervalMs:300,actions:[{id:'plant',label:'Plant'},{id:'wait',label:'Wait'}]},validation:{acceptedActionIds:['plant'],explanation:'Done'}}}});
    const explorationPath = `${p1}/activities/${exploration.id}`;
    const identificationPath = `${p1}/activities/${identification.id}`;
    const classificationPath = `${p1}/activities/${classification.id}`;
    const orderPath = `${p1}/activities/${ordering.id}`;
    const matchPath = `${p1}/activities/${matching.id}`;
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
    expect((await post(`${p1}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
    await post(`${p2}/start`).expect(409);
    await post(claim).expect(400);
    const publicActivity = (await get(matchPath).expect(200)).body.data;
    expect(publicActivity.config.kind).toBe('matching');
    expect(publicActivity.config).not.toHaveProperty('validation');
    await get(matchPath, other.cookie).expect(409);
    const submitMatch = (body: object) => post(`${matchPath}/submit`).send(body);
    await submitMatch({ requestKey: randomUUID(), pairs: [correctPairs[0]] }).expect(400);
    await submitMatch({ requestKey: randomUUID(), pairs: [{ leftId: 'missing', rightId: 'r2' }, correctPairs[1]] }).expect(400);
    await submitMatch({ requestKey: randomUUID(), pairs: correctPairs, score: 100 }).expect(400);
    const wrong = { requestKey: randomUUID(), pairs: wrongPairs };
    const wrongResult = (await submitMatch(wrong).expect(201)).body.data;
    expect(wrongResult).toMatchObject({ score: 0, passed: false });
    expect((await submitMatch({ ...wrong, pairs: [...wrongPairs].reverse() }).expect(201)).body.data.attemptId).toBe(wrongResult.attemptId);
    await submitMatch({ ...wrong, pairs: correctPairs }).expect(409);
    expect((await post(`${p1}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
    const correct = { requestKey: randomUUID(), pairs: correctPairs };
    const responses = await Promise.all([submitMatch(correct).expect(201), submitMatch({ ...correct, pairs: [...correctPairs].reverse() }).expect(201)]);
    const matchPassed = responses[0].body.data;
    expect(matchPassed).toMatchObject({ score: 100, passed: true });
    expect(responses[1].body.data.attemptId).toBe(matchPassed.attemptId);
    expect(await db.activityAttempt.count({ where: { userId: student.user.id, activityId: matching.id } })).toBe(2);
    await get(`/campaigns/activities/attempts/${matchPassed.attemptId}`, other.cookie).expect(404);
    expect((await get(`/campaigns/activities/attempts/${matchPassed.attemptId}`).expect(200)).body.data).toMatchObject({ score: 100, passed: true });
    await submitMatch({ ...correct, requestKey: randomUUID() }).expect(409);
    expect((await post(`${p1}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
    await post(`${p2}/start`).expect(409);
    await post(claim).expect(400);
    const orderPublic = (await get(orderPath).expect(200)).body.data;
    expect(orderPublic.config.kind).toBe('ordering');
    expect(orderPublic.config).not.toHaveProperty('validation');
    expect(orderPublic.config.payload.items.map((item: { id: string }) => item.id)).toEqual(wrongOrder);
    await get(orderPath, other.cookie).expect(409);
    const submitOrder = (body: object) => post(`${orderPath}/submit`).send(body);
    await submitOrder({ requestKey: randomUUID(), orderedItemIds: ['e1', 'e2'] }).expect(400);
    await submitOrder({ requestKey: randomUUID(), orderedItemIds: ['e1', 'e1', 'e3'] }).expect(400);
    await submitOrder({ requestKey: randomUUID(), orderedItemIds: ['e1', 'e2', 'missing'] }).expect(400);
    await submitOrder({ requestKey: randomUUID(), orderedItemIds: correctOrder, score: 100 }).expect(400);
    expect(await db.activityAttempt.count({ where: { userId: student.user.id, activityId: ordering.id } })).toBe(0);
    const wrongOrdering = { requestKey: randomUUID(), orderedItemIds: wrongOrder };
    const orderFailed = (await submitOrder(wrongOrdering).expect(201)).body.data;
    expect(orderFailed).toMatchObject({ score: 0, passed: false });
    expect((await submitOrder(wrongOrdering).expect(201)).body.data.attemptId).toBe(orderFailed.attemptId);
    await submitOrder({ ...wrongOrdering, orderedItemIds: correctOrder }).expect(409);
    expect((await post(`${p1}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
    await post(`${p2}/start`).expect(409);
    const correctOrdering = { requestKey: randomUUID(), orderedItemIds: correctOrder };
    const orderResponses = await Promise.all([submitOrder(correctOrdering).expect(201), submitOrder(correctOrdering).expect(201)]);
    const orderPassed = orderResponses[0].body.data;
    expect(orderPassed).toMatchObject({ score: 100, passed: true });
    expect(orderResponses[1].body.data.attemptId).toBe(orderPassed.attemptId);
    expect(await db.activityAttempt.count({ where: { userId: student.user.id, activityId: ordering.id } })).toBe(2);
    const savedOrder = await db.activityAttempt.findUniqueOrThrow({ where: { id: orderPassed.attemptId } });
    expect(savedOrder.submission).toEqual(correctOrdering);
    await get(`/campaigns/activities/attempts/${orderPassed.attemptId}`, other.cookie).expect(404);
    expect((await get(`/campaigns/activities/attempts/${orderPassed.attemptId}`).expect(200)).body.data).toMatchObject({ score: 100, passed: true });
    await submitOrder({ ...correctOrdering, requestKey: randomUUID() }).expect(409);
    expect((await post(`${p1}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
    await post(`${p2}/start`).expect(409);
    await post(claim).expect(400);
    const idPublic = (await get(identificationPath).expect(200)).body.data;
    expect(idPublic.config.kind).toBe('identification');
    expect(idPublic.config).not.toHaveProperty('validation');
    expect(idPublic.config.payload.clue).toBe('Chiến thắng năm 938');
    await get(identificationPath, other.cookie).expect(409);
    const submitId = (body: object) => post(`${identificationPath}/submit`).send(body);
    await post(`${identificationPath}/submit`, other.cookie).send({ requestKey: randomUUID(), optionId: 'a' }).expect(409);
    await submitId({ requestKey: randomUUID(), optionId: 'missing' }).expect(400);
    await submitId({ requestKey: randomUUID(), optionId: 'a', score: 100 }).expect(400);
    expect(await db.activityAttempt.count({ where: { userId: student.user.id, activityId: identification.id } })).toBe(0);
    const wrongId = { requestKey: randomUUID(), optionId: 'b' };
    const idFailed = (await submitId(wrongId).expect(201)).body.data;
    expect(idFailed).toMatchObject({ score: 0, passed: false });
    expect((await submitId(wrongId).expect(201)).body.data.attemptId).toBe(idFailed.attemptId);
    await submitId({ ...wrongId, optionId: 'a' }).expect(409);
    expect((await post(`${p1}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
    const correctId = { requestKey: randomUUID(), optionId: 'a' };
    const idResponses = await Promise.all([submitId(correctId).expect(201), submitId(correctId).expect(201)]);
    const idPassed = idResponses[0].body.data;
    expect(idPassed).toMatchObject({ score: 100, passed: true });
    expect(idResponses[1].body.data.attemptId).toBe(idPassed.attemptId);
    await submitId({ ...correctId, requestKey: randomUUID() }).expect(409);
    expect(await db.activityAttempt.count({ where: { userId: student.user.id, activityId: identification.id } })).toBe(2);
    await get(`/campaigns/activities/attempts/${idPassed.attemptId}`, other.cookie).expect(404);
    expect((await get(`/campaigns/activities/attempts/${idPassed.attemptId}`).expect(200)).body.data).toMatchObject({ score: 100, passed: true });
    expect((await post(`${p1}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
    await post(`${p2}/start`).expect(409);
    await post(claim).expect(400);
    const classPublic = (await get(classificationPath).expect(200)).body.data;
    expect(classPublic.config.kind).toBe('classification');
    expect(classPublic.config).not.toHaveProperty('validation');
    await get(classificationPath, other.cookie).expect(409);
    await post(`${classificationPath}/submit`, other.cookie).send({ requestKey: randomUUID(), assignments: correctAssignments }).expect(409);
    const submitClass = (body: object) => post(`${classificationPath}/submit`).send(body);
    for (const assignments of [correctAssignments.slice(0, 2), [correctAssignments[0], correctAssignments[0], correctAssignments[2]], [{ itemId: 'missing', groupId: 'ly' }, ...correctAssignments.slice(1)], [{ itemId: 'i1', groupId: 'missing' }, ...correctAssignments.slice(1)]]) {
      await submitClass({ requestKey: randomUUID(), assignments }).expect(400);
    }
    await submitClass({ requestKey: randomUUID(), assignments: correctAssignments, score: 100 }).expect(400);
    expect(await db.activityAttempt.count({ where: { userId: student.user.id, activityId: classification.id } })).toBe(0);
    const wrongClass = { requestKey: randomUUID(), assignments: wrongAssignments };
    const classFailed = (await submitClass(wrongClass).expect(201)).body.data;
    expect(classFailed).toMatchObject({ score: 0, passed: false });
    expect((await submitClass({ ...wrongClass, assignments: [...wrongAssignments].reverse() }).expect(201)).body.data.attemptId).toBe(classFailed.attemptId);
    await submitClass({ ...wrongClass, assignments: correctAssignments }).expect(409);
    expect((await post(`${p1}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
    await post(`${p2}/start`).expect(409);
    const correctClass = { requestKey: randomUUID(), assignments: correctAssignments };
    const classResponses = await Promise.all([submitClass(correctClass).expect(201), submitClass({ ...correctClass, assignments: [...correctAssignments].reverse() }).expect(201)]);
    const classPassed = classResponses[0].body.data;
    expect(classPassed).toMatchObject({ score: 100, passed: true });
    expect(classResponses[1].body.data.attemptId).toBe(classPassed.attemptId);
    expect(await db.activityAttempt.count({ where: { userId: student.user.id, activityId: classification.id } })).toBe(2);
    expect((await db.activityAttempt.findUniqueOrThrow({ where: { id: classPassed.attemptId } })).submission).toEqual(correctClass);
    await submitClass({ ...correctClass, requestKey: randomUUID() }).expect(409);
    await get(`/campaigns/activities/attempts/${classPassed.attemptId}`, other.cookie).expect(404);
    expect((await get(`/campaigns/activities/attempts/${classPassed.attemptId}`).expect(200)).body.data).toMatchObject({ score: 100, passed: true });
    expect((await post(`${p1}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
    await post(`${p2}/start`).expect(409);
    await post(claim).expect(400);
    const explorationPublic = (await get(explorationPath).expect(200)).body.data;
    expect(explorationPublic.config.kind).toBe('exploration');
    expect(explorationPublic.config).not.toHaveProperty('validation');
    expect(explorationPublic.config.payload.points).toHaveLength(3);
    expect(explorationPublic.config.payload.points[0].hotspot).toEqual({ x: 25, y: 35 });
    await get(explorationPath, other.cookie).expect(409);
    const submitExplore = (body: object) => post(`${explorationPath}/submit`).send(body);
    const allPoints = ['p1', 'p2', 'p3'];
    await post(`${explorationPath}/submit`, other.cookie).send({ requestKey: randomUUID(), visitedPointIds: allPoints }).expect(409);
    for (const visitedPointIds of [['p1', 'missing'], ['p1', 'p1']]) {
      await submitExplore({ requestKey: randomUUID(), visitedPointIds }).expect(400);
    }
    await submitExplore({ requestKey: randomUUID(), visitedPointIds: allPoints, score: 100 }).expect(400);
    expect(await db.activityAttempt.count({ where: { userId: student.user.id, activityId: exploration.id } })).toBe(0);
    const partial = { requestKey: randomUUID(), visitedPointIds: ['p1'] };
    const explorationFailed = (await submitExplore(partial).expect(201)).body.data;
    expect(explorationFailed).toMatchObject({ score: 0, passed: false });
    expect((await submitExplore(partial).expect(201)).body.data.attemptId).toBe(explorationFailed.attemptId);
    await submitExplore({ ...partial, visitedPointIds: allPoints }).expect(409);
    expect((await post(`${p1}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
    await post(`${p2}/start`).expect(409);
    const complete = { requestKey: randomUUID(), visitedPointIds: allPoints };
    const exploreResponses = await Promise.all([submitExplore(complete).expect(201), submitExplore({ ...complete, visitedPointIds: [...allPoints].reverse() }).expect(201)]);
    const explorationPassed = exploreResponses[0].body.data;
    expect(explorationPassed).toMatchObject({ score: 100, passed: true });
    expect(exploreResponses[1].body.data.attemptId).toBe(explorationPassed.attemptId);
    expect(await db.activityAttempt.count({ where: { userId: student.user.id, activityId: exploration.id } })).toBe(2);
    expect((await db.activityAttempt.findUniqueOrThrow({ where: { id: explorationPassed.attemptId } })).submission).toEqual(complete);
    await submitExplore({ ...complete, requestKey: randomUUID() }).expect(409);
    await get(`/campaigns/activities/attempts/${explorationPassed.attemptId}`, other.cookie).expect(404);
    expect((await get(`/campaigns/activities/attempts/${explorationPassed.attemptId}`).expect(200)).body.data).toMatchObject({ score: 100, passed: true });
    const special = [
      {activity:placement,wrong:{placements:[{itemId:'a',slotId:'s2'},{itemId:'b',slotId:'s1'}]},right:{placements},invalid:{placements:[]}},
      {activity:sequence,wrong:{actionIds:['skip']},right:{actionIds:['prepare','finish']},invalid:{actionIds:['finish']}},
      {activity:grid,wrong:{moves:['DOWN','DOWN','RIGHT','RIGHT']},right:{moves:['RIGHT','RIGHT','DOWN','DOWN']},invalid:{moves:['RIGHT','DOWN']}},
    ];
    for(const {activity,wrong,right,invalid} of special) {
      const route=`${p1}/activities/${activity.id}`;
      expect((await get(route).expect(200)).body.data.config).not.toHaveProperty('validation');
      await post(`${route}/submit`).send({requestKey:randomUUID(),...invalid}).expect(400);
      await post(`${route}/submit`).send({requestKey:randomUUID(),...right,score:100}).expect(400);
      const bad={requestKey:randomUUID(),...wrong};
      const failed=(await post(`${route}/submit`).send(bad).expect(201)).body.data;
      expect(failed).toMatchObject({score:0,passed:false});
      expect((await post(`${route}/submit`).send(bad).expect(201)).body.data.attemptId).toBe(failed.attemptId);
      await post(`${route}/submit`).send({...right,requestKey:bad.requestKey}).expect(409);
      const good={requestKey:randomUUID(),...right};
      const results=await Promise.all([post(`${route}/submit`).send(good).expect(201),post(`${route}/submit`).send(good).expect(201)]);
      expect(results[0].body.data).toMatchObject({score:100,passed:true});
      expect(results[1].body.data.attemptId).toBe(results[0].body.data.attemptId);
      expect(await db.activityAttempt.count({where:{userId:student.user.id,activityId:activity.id}})).toBe(2);
      expect((await post(`${p1}/sync`).expect(201)).body.data.nodeCompleted).toBe(false);
      await post(`${p2}/start`).expect(409);
    }
    const timedPath=`${p1}/activities/${timed.id}`;
    const t=`${timedPath}/timed`;
    const pause=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
    expect((await get(timedPath).expect(200)).body.data.config).not.toHaveProperty('validation');
    await post(`${timedPath}/submit`).send({requestKey:randomUUID(),score:100}).expect(409);
    await post(`${t}/start`).send({requestKey:randomUUID(),startedAt:Date.now()}).expect(400);
    const begin=async()=> (await post(`${t}/start`).send({requestKey:randomUUID()}).expect(201)).body.data;
    const cancelled=await begin();
    expect((await post(`${t}/${cancelled.sessionId}/cancel`).expect(201)).body.data).toMatchObject({status:'CANCELLED',attemptId:null});
    expect((await post(`${t}/${cancelled.sessionId}/cancel`).expect(201)).body.data.status).toBe('CANCELLED');
    const expired=await begin();
    expect((await post(`${t}/${expired.sessionId}/finalize`).expect(201)).body.data.status).toBe('ACTIVE');
    await pause(15300);
    expect((await post(`${t}/${expired.sessionId}/events`).send({requestKey:randomUUID(),actionId:'plant'}).expect(201)).body.data.eventResult).toBe('EXPIRED');
    const failure=(await post(`${t}/${expired.sessionId}/finalize`).expect(201)).body.data;
    expect(failure.status).toBe('EXPIRED');
    expect(await db.activityAttempt.findUniqueOrThrow({where:{id:failure.attemptId}})).toMatchObject({score:0,passed:false});
    expect((await post(`${t}/${expired.sessionId}/finalize`).expect(201)).body.data.attemptId).toBe(failure.attemptId);
    const starts=await Promise.all([begin(),begin()]);
    const sid=starts[0].sessionId;
    expect(starts[1].sessionId).toBe(sid);
    expect((await get(`${t}/active`).expect(200)).body.data.sessionId).toBe(sid);
    await post(`${t}/${sid}/events`).send({requestKey:randomUUID(),actionId:'missing'}).expect(400);
    await post(`${t}/${sid}/events`).send({requestKey:randomUUID(),actionId:'plant',receivedAt:Date.now()}).expect(400);
    const event={requestKey:randomUUID(),actionId:'plant'};
    const events=await Promise.all([post(`${t}/${sid}/events`).send(event).expect(201),post(`${t}/${sid}/events`).send(event).expect(201)]);
    expect(events.map(r=>r.body.data.duplicate).sort()).toEqual([false,true]);
    expect(events.every(r=>r.body.data.acceptedCount===1)).toBe(true);
    await post(`${t}/${sid}/events`).send({...event,actionId:'wait'}).expect(409);
    await pause(350);
    expect((await post(`${t}/${sid}/events`).send({requestKey:randomUUID(),actionId:'plant'}).expect(201)).body.data.acceptedCount).toBe(2);
    const finishes=await Promise.all([post(`${t}/${sid}/finalize`).expect(201),post(`${t}/${sid}/finalize`).expect(201)]);
    const success=finishes[0].body.data;
    expect(success.status).toBe('COMPLETED');
    expect(finishes[1].body.data.attemptId).toBe(success.attemptId);
    expect(await db.activityAttempt.findUniqueOrThrow({where:{id:success.attemptId}})).toMatchObject({score:100,passed:true});
    expect(await db.timedActivityEvent.count({where:{sessionId:sid}})).toBe(2);
    expect(await db.timedActivitySession.count({where:{userId:student.user.id,activityId:timed.id}})).toBe(3);
    expect((await get(timedPath).expect(200)).body.data).toMatchObject({completed:true,canSubmit:false,reviewAttemptId:success.attemptId});
    await get(`/campaigns/activities/attempts/${success.attemptId}`,other.cookie).expect(404);
    expect((await post(`${p1}/sync`).expect(201)).body.data).toMatchObject({ nodeCompleted: true, campaignCompleted: false });
    const evidence = await db.nodeActivityProgress.findMany({ where: { nodeId: n1.id, userId: student.user.id } });
    expect(evidence).toHaveLength(12);
    expect(evidence.find(e => e.activityId === exploration.id)?.activityAttemptId).toBe(explorationPassed.attemptId);
    expect((await get(explorationPath).expect(200)).body.data).toMatchObject({ completed: true, canSubmit: false, reviewAttemptId: explorationPassed.attemptId });
    expect((await submitExplore(complete).expect(201)).body.data.attemptId).toBe(explorationPassed.attemptId);
    for (const [activity, activityPath, result] of [[identification, identificationPath, idPassed], [classification, classificationPath, classPassed]] as const) {
      expect(evidence.find(e => e.activityId === activity.id)?.activityAttemptId).toBe(result.attemptId);
      expect((await get(activityPath).expect(200)).body.data).toMatchObject({ completed: true, canSubmit: false, reviewAttemptId: result.attemptId });
    }
    expect((await submitId(correctId).expect(201)).body.data.attemptId).toBe(idPassed.attemptId);
    expect((await submitClass(correctClass).expect(201)).body.data.attemptId).toBe(classPassed.attemptId);
    expect(evidence.find(e => e.activityId === ordering.id)?.activityAttemptId).toBe(orderPassed.attemptId);
    expect((await get(orderPath).expect(200)).body.data).toMatchObject({ completed: true, canSubmit: false, reviewAttemptId: orderPassed.attemptId });
    expect((await submitOrder(correctOrdering).expect(201)).body.data.attemptId).toBe(orderPassed.attemptId);
    expect(evidence.find(e => e.activityId === matching.id)?.activityAttemptId).toBe(matchPassed.attemptId);
    expect(evidence.every(e => e.status === 'COMPLETED')).toBe(true);
    expect(evidence.find(e => e.activityId === decision.id)?.activityAttemptId).toBe(passed.attemptId);
    expect((await get(matchPath).expect(200)).body.data).toMatchObject({ completed: true, canSubmit: false, reviewAttemptId: matchPassed.attemptId });
    expect((await submitMatch(correct).expect(201)).body.data.attemptId).toBe(matchPassed.attemptId);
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
    expect(await db.activityAttempt.count({ where: { userId: student.user.id } })).toBe(20);
    expect(await db.activityAttempt.count({ where: { userId: student.user.id, passed: true } })).toBe(10);
    expect(await db.activityAttempt.count({ where: { userId: other.user.id } })).toBe(0);
    expect(await db.rewardGrant.count({ where: { userId: other.user.id } })).toBe(0);
    expect((await db.user.findUniqueOrThrow({ where: { id: student.user.id } })).totalExp).toBe(135);
    console.log("[A266f fixture]", JSON.stringify({ campaignId: campaign.id, gradeId: grade.id, releaseId: release.id, node1Id: n1.id, node2Id: n2.id, decisionId: decision.id, matchingId: matching.id, orderingId: ordering.id, identificationId: identification.id, classificationId: classification.id, explorationId: exploration.id, placementId: placement.id, sequenceId: sequence.id, gridId: grid.id, timedId: timed.id, tag }));
  }, 180000);
});
