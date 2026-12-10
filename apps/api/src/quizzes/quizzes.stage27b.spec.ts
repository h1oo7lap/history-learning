import { describe, it, expect, vi } from 'vitest';
import { QuizzesService } from './quizzes.service';
import { PublishStatus, QuestionType } from '@history-learning/shared';

const now = new Date('2026-11-17T07:00:00.000Z');
const question = { id: 'rq1', content: 'Question', type: QuestionType.SINGLE_CHOICE, points: 2, displayOrder: 0,
  answers: [{ id: 'ra1', content: 'Yes', isCorrect: true, displayOrder: 0 }, { id: 'ra2', content: 'No', isCorrect: false, displayOrder: 1 }] };
const revision = { id: 'rev1', quizId: 'quiz1', status: 'PUBLISHED', passScore: 60, timeLimit: null, questions: [question] };
const quiz = { id: 'quiz1', lessonId: 'lesson1', currentRevisionId: 'rev1', status: PublishStatus.PUBLISHED,
  timeLimit: null, lesson: { status: PublishStatus.PUBLISHED }, questions: [] };
function mockDb() {
  const db: any = {
    quiz: { findUnique: vi.fn().mockResolvedValue(quiz) },
    quizRevision: { findFirst: vi.fn().mockResolvedValue(revision) },
    lessonProgress: { findUnique: vi.fn() },
    quizAttempt: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn(), findUniqueOrThrow: vi.fn() },
    revisionAttemptAnswer: { createMany: vi.fn() },
  };
  db.$transaction = vi.fn(async (callback: any) => callback(db));
  return db;
}
describe('Stage 27B revision-aware runtime (mock transaction)', () => {
  it('pins published revision and hides correct answer flags when starting', async () => {
    const db = mockDb();
    db.quizAttempt.create.mockImplementation(async ({data}: any) => ({id:'attempt1', ...data}));
    const result = await new QuizzesService(db).startQuiz('user1','ADMIN','quiz1');
    expect(db.quizAttempt.create).toHaveBeenCalledWith({data: expect.objectContaining({quizRevisionId:'rev1'})});
    expect(result.questions[0].answers[0]).not.toHaveProperty('isCorrect');
    expect(result.questions[0].id).toBe('rq1');
  });
  it('grades against pinned revision and saves revision answer rows', async () => {
    const db = mockDb();
    db.quizAttempt.findUnique.mockResolvedValue({ id:'attempt1', userId:'user1', quizId:'quiz1', quizRevisionId:'rev1', startedAt:now,
      submittedAt:null, quiz });
    db.quizAttempt.updateMany.mockResolvedValue({count:1});
    const result = await new QuizzesService(db).submitQuiz('user1','quiz1',
      {attemptId:'attempt1', answers:[{questionId:'rq1', answerIds:['ra1']}]} as any);
    expect(result.passed).toBe(true);
    expect(result.score).toBe(2);
    expect(db.revisionAttemptAnswer.createMany).toHaveBeenCalledWith({data:[expect.objectContaining({
      attemptId:'attempt1', quizRevisionId:'rev1', revisionQuestionId:'rq1', revisionAnswerId:'ra1', isCorrect:true
    })]});
  });
  it('losing concurrent submit does not award reward or create answers', async () => {
    const db = mockDb();
    const winnerTime = new Date('2026-11-17T07:00:05.000Z');
    db.quizAttempt.findUnique.mockResolvedValue({ id:'attempt1', userId:'user1', quizId:'quiz1', quizRevisionId:'rev1', startedAt:now,
      submittedAt:null, quiz });
    db.quizAttempt.updateMany.mockResolvedValue({count:0});
    db.quizAttempt.findUniqueOrThrow.mockResolvedValue({id:'attempt1', submittedAt:winnerTime, score:0,
      totalScore:2, correctAnswers:0, totalQuestions:1, passed:false});
    const reward = {awardQuizReward:vi.fn()};
    const result = await new QuizzesService(db,reward as any).submitQuiz('user1','quiz1',
      {attemptId:'attempt1', answers:[{questionId:'rq1', answerIds:['ra1']}]} as any);
    expect(result.score).toBe(0); // winner's persisted result, not losing request's grade
    expect(reward.awardQuizReward).not.toHaveBeenCalled();
    expect(db.revisionAttemptAnswer.createMany).not.toHaveBeenCalled();
  });
});
