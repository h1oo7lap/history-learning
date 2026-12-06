/** Stage 28D: real Admin revision services against the isolated Stage27 disposable PostgreSQL. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../common/prisma/prisma.service';
import { AdminLessonRevisionsService } from '../lessons/revisions/admin-lesson-revisions.service';
import { AdminQuizRevisionsService } from '../quizzes/revisions/admin-quiz-revisions.service';

const url = process.env.STAGE27_DISPOSABLE_DATABASE_URL;
const enabled = process.env.STAGE27_ALLOW_DISPOSABLE_TEST === 'YES';
const allowed = (() => {
  if (!url || !enabled) return false;
  try {
    const u = new URL(url);
    return ['localhost', '127.0.0.1'].includes(u.hostname)
      && u.port === '55427' && u.pathname === '/history_stage27_test'
      && u.username === 'stage27';
  } catch { return false; }
})();
if (!allowed) throw new Error('BLOCKED Stage28D: disposable database env and exact host/port/db/user required');

const token = `s28d_${process.pid}_${Date.now().toString(36)}`;
const id = (suffix: string) => `${token}_${suffix}`;
let db: PrismaService;
let lessons: AdminLessonRevisionsService;
let quizzes: AdminQuizRevisionsService;
const lessonId = id('lesson');
const quizId = id('quiz');
const otherLessonId = id('other_lesson');
const otherQuizId = id('other_quiz');

beforeAll(async () => {
  db = new PrismaService({ getOrThrow: (key: string) => {
    if (key !== 'DATABASE_URL') throw new Error(`Unexpected config key: ${key}`);
    return url!;
  }} as any);
  await db.$connect();
  const identity = await db.$queryRaw<Array<{ db: string; usr: string }>>`
    SELECT current_database() AS db, current_user AS usr`;
  if (identity[0]?.db !== 'history_stage27_test' || identity[0]?.usr !== 'stage27') {
    throw new Error('BLOCKED: unexpected database identity');
  }
  const levelId = id('level');
  const gradeId = id('grade');
  await db.educationLevel.create({ data: { id: levelId, code: id('level_code'), name: 'Stage28D' } });
  await db.grade.create({ data: { id: gradeId, educationLevelId: levelId, code: id('grade_code'), name: 'Stage28D' } });
  for (const [lid, slug] of [[lessonId, 'primary'], [otherLessonId, 'other']] as const) {
    await db.lesson.create({ data: {
      id: lid, gradeId, slug: id(`slug_${slug}`), title: `Stage28D ${slug}`,
      content: '<p>Revision content</p>', status: 'DRAFT',
    }});
  }
  for (const [qid, lid] of [[quizId, lessonId], [otherQuizId, otherLessonId]] as const) {
    await db.quiz.create({ data: { id: qid, gradeId, title: 'Stage28D Quiz', status: 'DRAFT', lessons: { create: [{ lessonId: lid }] } } });
  }
  await db.question.create({ data: {
    id: id('question'), quizId, content: 'Which option?', type: 'SINGLE_CHOICE',
    points: 2, answers: { create: [
      { content: 'Correct', isCorrect: true, displayOrder: 0 },
      { content: 'Wrong', isCorrect: false, displayOrder: 1 },
    ] },
  }});
  lessons = new AdminLessonRevisionsService(db);
  quizzes = new AdminQuizRevisionsService(db);
}, 30000);

afterAll(async () => { if (db) await db.$disconnect(); }, 30000);

describe.sequential('Stage 28D real Admin revision services / disposable PostgreSQL', () => {
  it('Lesson DRAFT -> publish pins pointer; wrong-owner publish rejected', async () => {
    const draft = await lessons.createDraft(lessonId);
    expect(draft.version).toBe(1);
    expect(draft.status).toBe('DRAFT');
    expect(draft.contentHash).toMatch(/^[a-f0-9]{64}$/);
    await expect(lessons.publish(otherLessonId, draft.id)).rejects.toThrow();
    expect((await db.lesson.findUniqueOrThrow({ where: { id: lessonId } })).currentRevisionId).toBeNull();
    const published = await lessons.publish(lessonId, draft.id);
    expect(published.status).toBe('PUBLISHED');
    expect((await db.lesson.findUniqueOrThrow({ where: { id: lessonId } })).currentRevisionId).toBe(draft.id);
    await expect(lessons.publish(lessonId, draft.id)).rejects.toThrow();
  }, 30000);

  it('Quiz DRAFT copies questions/answers; publish pins pointer; wrong-owner rejected', async () => {
    const draft = await quizzes.createDraft(quizId);
    expect(draft.version).toBe(1);
    expect(draft.questions).toHaveLength(1);
    expect(draft.questions[0].answers).toHaveLength(2);
    await expect(quizzes.publish(otherQuizId, draft.id)).rejects.toThrow();
    expect((await db.quiz.findUniqueOrThrow({ where: { id: quizId } })).currentRevisionId).toBeNull();
    const published = await quizzes.publish(quizId, draft.id);
    expect(published.status).toBe('PUBLISHED');
    expect((await db.quiz.findUniqueOrThrow({ where: { id: quizId } })).currentRevisionId).toBe(draft.id);
    await expect(quizzes.publish(quizId, draft.id)).rejects.toThrow();
  }, 30000);

  it('concurrent Lesson DRAFT creation serializes version allocation', async () => {
    const settled = await Promise.allSettled([lessons.createDraft(lessonId), lessons.createDraft(lessonId)]);
    const fulfilled = settled.filter((x): x is PromiseFulfilledResult<Awaited<ReturnType<typeof lessons.createDraft>>> => x.status === 'fulfilled');
    // Some Prisma/Pg adapters may abort a concurrent transaction rather than retry it.
    // If one aborts, assert no duplicate version was committed; do not claim both succeeded.
    expect(fulfilled.length).toBeGreaterThanOrEqual(1);
    const revisions = await db.lessonRevision.findMany({ where: { lessonId }, select: { version: true } });
    expect(new Set(revisions.map(r => r.version)).size).toBe(revisions.length);
  }, 30000);

  it('PostgreSQL guards reject mutation of published Quiz revision question', async () => {
    const published = await db.quizRevision.findFirstOrThrow({ where: { quizId, status: 'PUBLISHED' }, include: { questions: true } });
    const question = published.questions[0];
    expect(question).toBeDefined();
    await expect(db.revisionQuestion.update({ where: { id: question.id }, data: { content: 'MUTATED' } })).rejects.toThrow();
    expect((await db.revisionQuestion.findUniqueOrThrow({ where: { id: question.id } })).content).toBe(question.content);
  }, 30000);
});
