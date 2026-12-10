/** Stage 27E: real QuizzesService + Prisma + disposable PostgreSQL only. */
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../common/prisma/prisma.service';
import { QuizzesService } from './quizzes.service';

const url = process.env.STAGE27_DISPOSABLE_DATABASE_URL;
const enabled = process.env.STAGE27_ALLOW_DISPOSABLE_TEST === 'YES';
// Fail closed: even a user typo cannot redirect this test to an existing application DB.
const allowed = (() => {
  if (!url || !enabled) return false;
  try {
    const u = new URL(url);
    return ['127.0.0.1', 'localhost'].includes(u.hostname)
      && u.port === '55427'
      && u.pathname === '/history_stage27_test'
      && u.username === 'stage27';
  } catch { return false; }
})();
if (!allowed) {
  throw new Error('BLOCKED Stage27E: expected STAGE27_ALLOW_DISPOSABLE_TEST=YES and stage27@localhost:55427/history_stage27_test only');
}

const token = `s27e_${process.pid}_${Date.now().toString(36)}`;
const id = (suffix: string) => `${token}_${suffix}`;
let db: PrismaService;
let service: QuizzesService;
const userId = id('user');
const quizId = id('quiz');
const rev1 = id('rev1');
const rev2 = id('rev2');
const q1 = id('q1');
const q2 = id('q2');
const a1 = id('a1');
const a2 = id('a2');
const b1 = id('b1');
const b2 = id('b2');
const lessonId = id('lesson');
const gradeId = id('grade');
const levelId = id('level');
const createdAttempts: string[] = [];

async function addRevision(revId: string, version: number, questionId: string, yesId: string, noId: string) {
  await db.quizRevision.create({data: {id: revId, quizId, version, title: `Revision ${version}`, status: 'DRAFT', passScore: 60}});
  await db.revisionQuestion.create({data: {id: questionId, quizRevisionId: revId, content: `Question ${version}`, type: 'SINGLE_CHOICE', points: 2}});
  await db.revisionAnswer.createMany({data: [
    {id: yesId, revisionQuestionId: questionId, content: 'Yes', isCorrect: true, displayOrder: 0},
    {id: noId, revisionQuestionId: questionId, content: 'No', isCorrect: false, displayOrder: 1},
  ]});
  await db.quizRevision.update({where:{id:revId}, data:{status:'PUBLISHED', publishedAt:new Date()}});
}

async function newAttempt() {
  const result = await service.startQuiz(userId, 'ADMIN', quizId);
  createdAttempts.push(result.attemptId);
  return result;
}

beforeAll(async () => {
  db = new PrismaService({getOrThrow: (key:string) => {
    if (key !== 'DATABASE_URL') throw new Error(`Unexpected config ${key}`);
    return url!;
  }} as any);
  await db.$connect();
  const dbIdentity = await db.$queryRaw<Array<{db:string; usr:string; port:number}>>`
    SELECT current_database() AS db, current_user AS usr, inet_server_port() AS port`;
  if (dbIdentity[0]?.db !== 'history_stage27_test' || dbIdentity[0]?.usr !== 'stage27') {
    throw new Error('BLOCKED: unexpected PostgreSQL database/user');
  }
  service = new QuizzesService(db); // No reward service: reward integration is a separate gate.
  await db.educationLevel.create({data:{id:levelId, code:id('levelcode'), name:'Stage27E'}});
  await db.grade.create({data:{id:gradeId, educationLevelId:levelId, code:id('gradecode'), name:'Stage27E'}});
  await db.user.create({data:{id:userId, email:`${token}@example.invalid`, passwordHash:'test-only', fullName:'Stage27E'}});
  await db.lesson.create({data:{id:lessonId, gradeId, title:'Stage27E', slug:id('lesson-slug'), content:'test', status:'PUBLISHED'}});
  await db.quiz.create({data:{id:quizId, gradeId, title:'Stage27E', status:'PUBLISHED', lessons:{create:[{lessonId}]}}});
  await addRevision(rev1, 1, q1, a1, a2);
  await db.quiz.update({where:{id:quizId}, data:{currentRevisionId:rev1}});
}, 30000);

afterAll(async () => {
  if (!db) return;
  try {
    // Stage13 intentionally forbids deletion of published revisions and their children.
    // Preserve tagged immutable fixture rows; clean only attempts/answers created here.
    await db.revisionAttemptAnswer.deleteMany({where:{attemptId:{in:createdAttempts}}});
    await db.quizAttemptAnswer.deleteMany({where:{attemptId:{in:createdAttempts}}});
    await db.quizAttempt.deleteMany({where:{id:{in:createdAttempts}}});
  } finally { await db.$disconnect(); }
}, 30000);

describe.sequential('Stage 27E real service / PostgreSQL disposable', () => {
  it('pins V1, then V2 publishes without changing V1 grading or stored answer FK', async () => {
    const start = await newAttempt();
    expect(start.questions.map(q=>q.id)).toEqual([q1]);
    expect(start.questions[0]?.answers[0]).not.toHaveProperty('isCorrect');
    expect((await db.quizAttempt.findUniqueOrThrow({where:{id:start.attemptId}})).quizRevisionId).toBe(rev1);
    await addRevision(rev2, 2, q2, b1, b2);
    await db.quiz.update({where:{id:quizId}, data:{currentRevisionId:rev2}});
    const result = await service.submitQuiz(userId, quizId, {attemptId:start.attemptId, answers:[{questionId:q1,answerIds:[a1]}]} as any);
    expect(result).toMatchObject({score:2,totalScore:2,passed:true});
    const rows = await db.revisionAttemptAnswer.findMany({where:{attemptId:start.attemptId}});
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({quizRevisionId:rev1,revisionQuestionId:q1,revisionAnswerId:a1,isCorrect:true});
    const repeat = await service.submitQuiz(userId,quizId,{attemptId:start.attemptId,answers:[{questionId:q1,answerIds:[a2]}]} as any);
    expect(repeat.score).toBe(2);
    expect(await db.revisionAttemptAnswer.count({where:{attemptId:start.attemptId}})).toBe(1);
    const next = await newAttempt();
    expect(next.questions.map(q=>q.id)).toEqual([q2]);
    expect((await db.quizAttempt.findUniqueOrThrow({where:{id:next.attemptId}})).quizRevisionId).toBe(rev2);
  },30000);

  it('two real simultaneous submits result in one persisted answer set', async () => {
    // Reuse the open V2 attempt created by the preceding test.
    const start = await service.startQuiz(userId,'ADMIN',quizId);
    const answer = {attemptId:start.attemptId,answers:[{questionId:q2,answerIds:[b1]}]} as any;
    const results = await Promise.allSettled([
      service.submitQuiz(userId,quizId,answer),
      service.submitQuiz(userId,quizId,answer),
    ]);
    const stored = await db.quizAttempt.findUniqueOrThrow({where:{id:start.attemptId}});
    expect(stored.submittedAt).not.toBeNull();
    expect(stored.score).toBe(2);
    expect(await db.revisionAttemptAnswer.count({where:{attemptId:start.attemptId}})).toBe(1);
    expect(results.some(r=>r.status==='fulfilled')).toBe(true);
    // A loser may reject with a transaction conflict; it must not create duplicates.
  },30000);

  it('transaction rollback on failed reward leaves attempt unsubmitted and answers absent', async () => {
    const start = await newAttempt();
    const failureService = new QuizzesService(db, {awardQuizReward: async () => {throw new Error('STAGE27E_INJECTED_REWARD_FAILURE');}} as any);
    await expect(failureService.submitQuiz(userId,quizId,{attemptId:start.attemptId,answers:[{questionId:q2,answerIds:[b1]}]} as any)).rejects.toThrow('STAGE27E_INJECTED_REWARD_FAILURE');
    expect((await db.quizAttempt.findUniqueOrThrow({where:{id:start.attemptId}})).submittedAt).toBeNull();
    expect(await db.revisionAttemptAnswer.count({where:{attemptId:start.attemptId}})).toBe(0);
    const retry = await service.submitQuiz(userId,quizId,{attemptId:start.attemptId,answers:[{questionId:q2,answerIds:[b1]}]} as any);
    expect(retry.score).toBe(2);
  },30000);
});
