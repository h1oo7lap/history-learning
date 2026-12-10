import { resolveCampaignRevision } from '../campaign/campaign-revision-access';
import { Injectable } from '@nestjs/common';
import { ProgressStatus, PublishStatus } from '@history-learning/shared';
import { PrismaService } from '../common/prisma/prisma.service';
import { AppError } from '../common/errors/app-error';
import { ErrorCodes } from '../common/errors/error-codes';
import { GamificationService } from '../gamification/gamification.service';
import { assertLessonUnlockedForUser } from '../lessons/lesson-unlock.util';

@Injectable()
export class ProgressService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gamificationService?: GamificationService,
  ) {}

  /**
   * Start a lesson for the current user.
   * Rule P3: Creates or keeps IN_PROGRESS, never downgrades COMPLETED.
   * Only PUBLISHED lessons; throws 404 LESSON_NOT_FOUND otherwise.
   * Idempotent & race-condition safe via skipDuplicates + conditional updateMany.
   */
  async startLesson(
    userId: string,
    lessonId: string,
    user?: { id?: string; role?: string; gradeId?: string | null },
  ) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { id: true, status: true, gradeId: true },
    });

    if (!lesson || lesson.status !== PublishStatus.PUBLISHED) {
      throw new AppError(ErrorCodes.LESSON_NOT_FOUND, 404, 'Bài học không tồn tại');
    }

    await assertLessonUnlockedForUser(this.prisma, lesson, user);

    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      // 1. Create if not exists (atomic, skipDuplicates avoids 500 unique constraint error)
      await tx.lessonProgress.createMany({
        data: [
          {
            userId,
            lessonId,
            status: ProgressStatus.IN_PROGRESS,
            progress: 0,
            startedAt: now,
          },
        ],
        skipDuplicates: true,
      });

      // 2. If existed with NOT_STARTED, promote to IN_PROGRESS and set startedAt
      await tx.lessonProgress.updateMany({
        where: {
          userId,
          lessonId,
          status: ProgressStatus.NOT_STARTED,
        },
        data: {
          status: ProgressStatus.IN_PROGRESS,
          startedAt: now,
        },
      });

      // 3. If existed with IN_PROGRESS but startedAt is null, set startedAt
      await tx.lessonProgress.updateMany({
        where: {
          userId,
          lessonId,
          status: ProgressStatus.IN_PROGRESS,
          startedAt: null,
        },
        data: {
          startedAt: now,
        },
      });

      // If status is already COMPLETED, nothing above matches, so COMPLETED is never downgraded.

      // 4. Return current progress record
      return tx.lessonProgress.findUniqueOrThrow({
        where: {
          userId_lessonId: { userId, lessonId },
        },
        select: {
          id: true,
          userId: true,
          lessonId: true,
          status: true,
          progress: true,
          startedAt: true,
          completedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    });
  }

  /**
   * Complete a lesson for the current user.
   * Rule P3: Sets status to COMPLETED and progress=100.
   * completedAt is recorded only on first completion; repeated calls return the same result.
   * If startedAt is null, sets startedAt = now without overwriting if already present.
   * Only PUBLISHED lessons; throws 404 LESSON_NOT_FOUND otherwise.
   * Idempotent & race-condition safe via skipDuplicates + conditional updateMany.
   */
  async completeLesson(
    userId: string,
    lessonId: string,
    userOrCampaignNodeId?:
      | { id?: string; role?: string; gradeId?: string | null }
      | string,
  ) {
    if (typeof userOrCampaignNodeId === 'string' && userOrCampaignNodeId) {
      return this.prisma.$transaction(async (tx) => {
        const access = await resolveCampaignRevision(tx, userId, userOrCampaignNodeId, 'LESSON');
        if (access.type !== 'LESSON') throw new Error('Invalid lesson activity');
        const lesson = await tx.lesson.findUnique({ where: { id: access.lessonId } });
        if (!lesson || lesson.status !== PublishStatus.PUBLISHED) throw new AppError(ErrorCodes.LESSON_NOT_FOUND, 404, 'Bài học không tồn tại');
        return this.completeResolvedLesson(tx, userId, access.lessonId, access.revisionId);
      });
    }

    const user = typeof userOrCampaignNodeId === 'object' ? userOrCampaignNodeId : undefined;
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      select: {
        id: true,
        status: true,
        gradeId: true,
        currentRevisionId: true,
      },
    });

    if (!lesson || lesson.status !== PublishStatus.PUBLISHED) {
      throw new AppError(ErrorCodes.LESSON_NOT_FOUND, 404, 'Bài học không tồn tại');
    }

    await assertLessonUnlockedForUser(this.prisma, lesson, user);

    return this.prisma.$transaction((tx) => this.completeResolvedLesson(tx, userId, lessonId, lesson.currentRevisionId));
  }

  private async completeResolvedLesson(tx: import('../generated/prisma/client').Prisma.TransactionClient, userId: string, lessonId: string, revisionId: string | null) {
    const now = new Date();
      // 1. Create if not exists (completed directly without prior start)
      await tx.lessonProgress.createMany({
        data: [
          {
            userId,
            lessonId,
            status: ProgressStatus.COMPLETED,
            progress: 100,
            startedAt: now,
            completedAt: now,
          },
        ],
        skipDuplicates: true,
      });

      // 2. If existed and startedAt is null, set startedAt = now (do not overwrite if already set)
      await tx.lessonProgress.updateMany({
        where: {
          userId,
          lessonId,
          startedAt: null,
        },
        data: {
          startedAt: now,
        },
      });

      // 3. If existed and completedAt is null, mark COMPLETED, progress=100, completedAt = now
      await tx.lessonProgress.updateMany({
        where: {
          userId,
          lessonId,
          completedAt: null,
        },
        data: {
          status: ProgressStatus.COMPLETED,
          progress: 100,
          completedAt: now,
        },
      });

      // 4. Return current progress record
      const progressRecord = await tx.lessonProgress.findUniqueOrThrow({
        where: {
          userId_lessonId: { userId, lessonId },
        },
        select: {
          id: true,
          userId: true,
          lessonId: true,
          status: true,
          progress: true,
          startedAt: true,
          completedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      if (revisionId) {
        await tx.lessonRevisionCompletion.createMany({
          data: [
            {
              userId,
              lessonRevisionId: revisionId,
            },
          ],
          skipDuplicates: true,
        });
      }

      // 5. Award EXP and unlock cards idempotently
      let reward = null;
      if (this.gamificationService) {
        reward = await this.gamificationService.awardLessonReward(tx, userId, lessonId);
      }

      return {
        ...progressRecord,
        ...(reward ? { reward } : {}),
      };
  }

  /**
   * Get all lesson progress records for the current user.
   * Fields: lessonId, status, progress, startedAt, completedAt.
   */
  async getMyProgress(userId: string) {
    return this.prisma.lessonProgress.findMany({
      where: { userId },
      select: {
        lessonId: true,
        status: true,
        progress: true,
        startedAt: true,
        completedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
  }
}
