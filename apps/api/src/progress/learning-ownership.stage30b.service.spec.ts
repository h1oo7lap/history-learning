/** Stage 30B: service ownership contract using Prisma mocks. No database writes. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProgressService } from '../progress/progress.service';
import { QuizzesService } from '../quizzes/quizzes.service';

const owner = 'stage30b-owner';
const other = 'stage30b-other';
const attempt = (userId: string, quizId = 'quiz1') => ({
  id: 'attempt1', userId, quizId, submittedAt: null,
  quiz: { status: 'PUBLISHED', lesson: { status: 'PUBLISHED' } },
});

describe('Stage30B service ownership contract (Prisma mocks)', () => {
  let tx: any;
  let prisma: any;
  let reward: any;
  let quizzes: QuizzesService;
  let progress: ProgressService;
  beforeEach(() => {
    tx = {
      quizAttempt: { findUnique: vi.fn(), updateMany: vi.fn() },
      question: { findMany: vi.fn() },
      quizAttemptAnswer: { createMany: vi.fn() },
      lessonProgress: { createMany: vi.fn(), updateMany: vi.fn(), findUniqueOrThrow: vi.fn() },
    };
    prisma = {
      $transaction: vi.fn(async (callback: (tx: any) => unknown) => callback(tx)),
      quizAttempt: { findUnique: vi.fn() },
      lessonProgress: { findMany: vi.fn(), findUnique: vi.fn() },
      lesson: { findUnique: vi.fn() },
    };
    reward = { awardQuizReward: vi.fn(), awardLessonReward: vi.fn() };
    quizzes = new QuizzesService(prisma, reward);
    progress = new ProgressService(prisma, reward);
  });

  it('does not disclose another user\'s attempt review', async () => {
    prisma.quizAttempt.findUnique.mockResolvedValue(attempt(other));
    await expect(quizzes.getAttemptReview(owner, 'attempt1')).rejects.toMatchObject({status: 404});
    expect(prisma.quizAttempt.findUnique).toHaveBeenCalledWith(expect.objectContaining({where: {id: 'attempt1'}}));
  });

  it('does not disclose an unknown attempt', async () => {
    prisma.quizAttempt.findUnique.mockResolvedValue(null);
    await expect(quizzes.getAttemptReview(owner, 'unknown')).rejects.toMatchObject({status: 404});
  });

  it('does not submit another user\'s attempt or issue rewards', async () => {
    tx.quizAttempt.findUnique.mockResolvedValue(attempt(other));
    await expect(quizzes.submitQuiz(owner, 'quiz1', {attemptId: 'attempt1', answers: []} as any))
      .rejects.toMatchObject({status: 404});
    expect(tx.quizAttempt.updateMany).not.toHaveBeenCalled();
    expect(tx.quizAttemptAnswer.createMany).not.toHaveBeenCalled();
    expect(reward.awardQuizReward).not.toHaveBeenCalled();
  });

  it('does not submit an attempt belonging to a different quiz', async () => {
    tx.quizAttempt.findUnique.mockResolvedValue(attempt(owner, 'quiz-other'));
    await expect(quizzes.submitQuiz(owner, 'quiz1', {attemptId: 'attempt1', answers: []} as any))
      .rejects.toMatchObject({status: 404});
    expect(tx.quizAttempt.updateMany).not.toHaveBeenCalled();
    expect(reward.awardQuizReward).not.toHaveBeenCalled();
  });

  it('progress list is filtered to authenticated user at service layer', async () => {
    prisma.lessonProgress.findMany.mockResolvedValue([]);
    await progress.getMyProgress(owner);
    expect(prisma.lessonProgress.findMany).toHaveBeenCalledWith(expect.objectContaining({where: {userId: owner}}));
  });

  it('lesson completion writes progress only under authenticated user ID', async () => {
    prisma.lesson.findUnique.mockResolvedValue({id: 'lesson1', status: 'PUBLISHED'});
    tx.lessonProgress.findUniqueOrThrow.mockResolvedValue({userId: owner, lessonId: 'lesson1', status: 'COMPLETED'});
    await progress.completeLesson(owner, 'lesson1');
    expect(tx.lessonProgress.createMany).toHaveBeenCalledWith(expect.objectContaining({
      data: [expect.objectContaining({userId: owner, lessonId: 'lesson1'})],
    }));
    for (const call of tx.lessonProgress.updateMany.mock.calls) {
      expect(call[0].where).toEqual(expect.objectContaining({userId: owner, lessonId: 'lesson1'}));
    }
    expect(tx.lessonProgress.findUniqueOrThrow).toHaveBeenCalledWith(expect.objectContaining({
      where: {userId_lessonId: {userId: owner, lessonId: 'lesson1'}},
    }));
    expect(reward.awardLessonReward).toHaveBeenCalledWith(tx, owner, 'lesson1');
  });
});
