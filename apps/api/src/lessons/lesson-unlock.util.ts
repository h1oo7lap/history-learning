import { ProgressStatus, PublishStatus } from '@history-learning/shared';
import { PrismaService } from '../common/prisma/prisma.service';
import { AppError } from '../common/errors/app-error';
import { ErrorCodes } from '../common/errors/error-codes';

export type LessonUnlockStatus = 'LOCKED' | 'AVAILABLE' | 'IN_PROGRESS' | 'COMPLETED';

export interface LessonUnlockRequirement {
  reason: 'COMPLETE_PREV_LESSON' | 'PASS_PREV_QUIZ';
  prevLesson: {
    id: string;
    title: string;
    slug: string;
    displayOrder: number;
  };
  pendingQuizzes?: { id: string; title: string }[];
}

export interface LessonUnlockInfo {
  unlockStatus: LessonUnlockStatus;
  unlockRequirement: LessonUnlockRequirement | null;
}

/**
 * Computes sequential unlock status for all PUBLISHED lessons in a student's grade.
 * Rules:
 * - First lesson in grade is always unlocked.
 * - Lesson k+1 unlocks only when lesson k is COMPLETED and all PUBLISHED quizzes
 *   linked to lesson k have at least one passed attempt.
 * - If lesson k has no linked PUBLISHED quizzes, completing lesson k unlocks lesson k+1.
 */
export async function computeGradeLessonUnlockMap(
  prisma: PrismaService,
  userId: string,
  gradeId: string,
): Promise<Map<string, LessonUnlockInfo>> {
  const result = new Map<string, LessonUnlockInfo>();

  const gradeLessons = await prisma.lesson.findMany({
    where: { gradeId, status: PublishStatus.PUBLISHED },
    orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
    select: {
      id: true,
      title: true,
      slug: true,
      displayOrder: true,
      quizzes: {
        where: { quiz: { status: PublishStatus.PUBLISHED } },
        select: {
          quiz: {
            select: { id: true, title: true },
          },
        },
      },
    },
  });

  if (gradeLessons.length === 0) {
    return result;
  }

  const lessonIds = gradeLessons.map((l) => l.id);
  const progressRecords = await prisma.lessonProgress.findMany({
    where: { userId, lessonId: { in: lessonIds } },
    select: { lessonId: true, status: true },
  });
  const progressMap = new Map(progressRecords.map((p) => [p.lessonId, p.status]));

  const allQuizIds = Array.from(
    new Set(
      gradeLessons.flatMap((l) => (l.quizzes ?? []).map((ql) => ql.quiz.id)),
    ),
  );
  const passedAttempts =
    allQuizIds.length > 0
      ? await prisma.quizAttempt.findMany({
          where: {
            userId,
            quizId: { in: allQuizIds },
            passed: true,
            submittedAt: { not: null },
          },
          select: { quizId: true },
        })
      : [];
  const passedQuizIdSet = new Set(passedAttempts.map((a) => a.quizId));

  let prevUnlocked: boolean = true;

  for (let i = 0; i < gradeLessons.length; i++) {
    const lesson = gradeLessons[i];
    let isUnlocked: boolean = true;
    let unlockRequirement: LessonUnlockRequirement | null = null;

    if (i > 0) {
      const prev = gradeLessons[i - 1];
      const prevCompleted = progressMap.get(prev.id) === ProgressStatus.COMPLETED;
      const prevQuizzes = (prev.quizzes ?? []).map((ql) => ql.quiz);
      const pendingQuizzes = prevQuizzes.filter((q) => !passedQuizIdSet.has(q.id));

      isUnlocked = prevUnlocked && prevCompleted && pendingQuizzes.length === 0;

      if (!isUnlocked) {
        unlockRequirement = {
          reason: prevCompleted ? 'PASS_PREV_QUIZ' : 'COMPLETE_PREV_LESSON',
          prevLesson: {
            id: prev.id,
            title: prev.title,
            slug: prev.slug,
            displayOrder: prev.displayOrder,
          },
          ...(prevCompleted && pendingQuizzes.length > 0 ? { pendingQuizzes } : {}),
        };
      }
    }

    const progress = progressMap.get(lesson.id);
    const effectiveUnlocked: boolean =
      isUnlocked || progress === ProgressStatus.COMPLETED;

    let unlockStatus: LessonUnlockStatus;
    if (!effectiveUnlocked) {
      unlockStatus = 'LOCKED';
    } else if (progress === ProgressStatus.COMPLETED) {
      unlockStatus = 'COMPLETED';
    } else if (progress === ProgressStatus.IN_PROGRESS) {
      unlockStatus = 'IN_PROGRESS';
    } else {
      unlockStatus = 'AVAILABLE';
    }

    result.set(lesson.id, {
      unlockStatus,
      unlockRequirement: effectiveUnlocked ? null : unlockRequirement,
    });

    prevUnlocked = effectiveUnlocked;
  }

  return result;
}

/**
 * Throws 403 LESSON_LOCKED if the lesson is in the student's current grade and locked.
 * Admin, guests, and lower-grade lessons are never blocked by sequential lock.
 */
export async function assertLessonUnlockedForUser(
  prisma: PrismaService,
  lesson: { id: string; gradeId?: string | null },
  user?: { id?: string; role?: string; gradeId?: string | null },
): Promise<void> {
  if (
    !user?.id ||
    user.role === 'ADMIN' ||
    !user.gradeId ||
    !lesson.gradeId ||
    lesson.gradeId !== user.gradeId
  ) {
    return;
  }

  const unlockMap = await computeGradeLessonUnlockMap(prisma, user.id, user.gradeId);
  const info = unlockMap.get(lesson.id);

  if (info?.unlockStatus === 'LOCKED') {
    const message =
      info.unlockRequirement?.reason === 'PASS_PREV_QUIZ'
        ? 'Bạn cần đạt các bài quiz của bài học trước để mở khóa bài học này'
        : 'Bạn cần hoàn thành bài học trước để mở khóa bài học này';
    throw new AppError(ErrorCodes.LESSON_LOCKED, 403, message);
  }
}
