import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ProgressStatus } from '@history-learning/shared';
import {
  computeGradeLessonUnlockMap,
  assertLessonUnlockedForUser,
} from './lesson-unlock.util';
import { ErrorCodes } from '../common/errors/error-codes';

function createMockPrisma() {
  return {
    lesson: {
      findMany: vi.fn(),
    },
    lessonProgress: {
      findMany: vi.fn(),
    },
    quizAttempt: {
      findMany: vi.fn(),
    },
  } as any;
}

describe('lesson-unlock.util', () => {
  let prisma: ReturnType<typeof createMockPrisma>;

  beforeEach(() => {
    prisma = createMockPrisma();
  });

  it('unlocks first lesson and locks subsequent lessons until previous lesson & all its quizzes are passed', async () => {
    prisma.lesson.findMany.mockResolvedValue([
      {
        id: 'l1',
        title: 'Bài 1',
        slug: 'bai-1',
        displayOrder: 1,
        quizzes: [
          { quiz: { id: 'q1', title: 'Quiz 1A' } },
          { quiz: { id: 'q2', title: 'Quiz 1B' } },
        ],
      },
      {
        id: 'l2',
        title: 'Bài 2',
        slug: 'bai-2',
        displayOrder: 2,
        quizzes: [],
      },
      {
        id: 'l3',
        title: 'Bài 3',
        slug: 'bai-3',
        displayOrder: 3,
        quizzes: [],
      },
    ]);

    // Lesson 1 is COMPLETED, but only q1 is passed (q2 is not passed yet)
    prisma.lessonProgress.findMany.mockResolvedValue([
      { lessonId: 'l1', status: ProgressStatus.COMPLETED },
    ]);
    prisma.quizAttempt.findMany.mockResolvedValue([{ quizId: 'q1' }]);

    const map = await computeGradeLessonUnlockMap(prisma, 'u1', 'g4');

    expect(map.get('l1')).toEqual({
      unlockStatus: 'COMPLETED',
      unlockRequirement: null,
    });
    expect(map.get('l2')).toEqual({
      unlockStatus: 'LOCKED',
      unlockRequirement: {
        reason: 'PASS_PREV_QUIZ',
        prevLesson: { id: 'l1', title: 'Bài 1', slug: 'bai-1', displayOrder: 1 },
        pendingQuizzes: [{ id: 'q2', title: 'Quiz 1B' }],
      },
    });
    expect(map.get('l3')).toEqual({
      unlockStatus: 'LOCKED',
      unlockRequirement: {
        reason: 'COMPLETE_PREV_LESSON',
        prevLesson: { id: 'l2', title: 'Bài 2', slug: 'bai-2', displayOrder: 2 },
      },
    });
  });

  it('unlocks lesson k+1 when lesson k is completed and all linked quizzes are passed', async () => {
    prisma.lesson.findMany.mockResolvedValue([
      {
        id: 'l1',
        title: 'Bài 1',
        slug: 'bai-1',
        displayOrder: 1,
        quizzes: [
          { quiz: { id: 'q1', title: 'Quiz 1A' } },
          { quiz: { id: 'q2', title: 'Quiz 1B' } },
        ],
      },
      {
        id: 'l2',
        title: 'Bài 2',
        slug: 'bai-2',
        displayOrder: 2,
        quizzes: [],
      },
    ]);

    prisma.lessonProgress.findMany.mockResolvedValue([
      { lessonId: 'l1', status: ProgressStatus.COMPLETED },
    ]);
    prisma.quizAttempt.findMany.mockResolvedValue([{ quizId: 'q1' }, { quizId: 'q2' }]);

    const map = await computeGradeLessonUnlockMap(prisma, 'u1', 'g4');

    expect(map.get('l2')).toEqual({
      unlockStatus: 'AVAILABLE',
      unlockRequirement: null,
    });
  });

  it('unlocks lesson k+1 immediately when lesson k is completed and has no linked quizzes', async () => {
    prisma.lesson.findMany.mockResolvedValue([
      { id: 'l1', title: 'Bài 1', slug: 'bai-1', displayOrder: 1, quizzes: [] },
      { id: 'l2', title: 'Bài 2', slug: 'bai-2', displayOrder: 2, quizzes: [] },
    ]);
    prisma.lessonProgress.findMany.mockResolvedValue([
      { lessonId: 'l1', status: ProgressStatus.COMPLETED },
    ]);

    const map = await computeGradeLessonUnlockMap(prisma, 'u1', 'g4');

    expect(map.get('l2')).toEqual({
      unlockStatus: 'AVAILABLE',
      unlockRequirement: null,
    });
  });

  it('assertLessonUnlockedForUser throws 403 LESSON_LOCKED for locked lesson in student grade', async () => {
    prisma.lesson.findMany.mockResolvedValue([
      { id: 'l1', title: 'Bài 1', slug: 'bai-1', displayOrder: 1, quizzes: [] },
      { id: 'l2', title: 'Bài 2', slug: 'bai-2', displayOrder: 2, quizzes: [] },
    ]);
    prisma.lessonProgress.findMany.mockResolvedValue([]);

    await expect(
      assertLessonUnlockedForUser(
        prisma,
        { id: 'l2', gradeId: 'g4' },
        { id: 'u1', role: 'USER', gradeId: 'g4' },
      ),
    ).rejects.toMatchObject({
      code: ErrorCodes.LESSON_LOCKED,
      status: 403,
    });
  });

  it('assertLessonUnlockedForUser skips lock for ADMIN, guests, and lower-grade lessons', async () => {
    await expect(
      assertLessonUnlockedForUser(
        prisma,
        { id: 'l2', gradeId: 'g4' },
        { id: 'admin-1', role: 'ADMIN', gradeId: 'g4' },
      ),
    ).resolves.toBeUndefined();

    await expect(
      assertLessonUnlockedForUser(prisma, { id: 'l2', gradeId: 'g4' }, undefined),
    ).resolves.toBeUndefined();

    await expect(
      assertLessonUnlockedForUser(
        prisma,
        { id: 'l2', gradeId: 'g4' },
        { id: 'u1', role: 'USER', gradeId: 'g5' },
      ),
    ).resolves.toBeUndefined();

    expect(prisma.lesson.findMany).not.toHaveBeenCalled();
  });
});
