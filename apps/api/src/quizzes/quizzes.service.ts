import { Injectable, Optional, Inject, HttpStatus } from '@nestjs/common';
import { scopeFilters } from '../common/admin-scope';
import { resolveCampaignRevision } from '../campaign/campaign-revision-access';
import {
  PublishStatus,
  ProgressStatus,
  QuestionType,
  PAGINATION,
  validateQuizQuestions,
  QuizAttemptAiFeedbackSchema,
} from '@history-learning/shared';
import type {
  CreateQuizDto,
  UpdateQuizDto,
  QuestionDto,
  SubmitQuizDto,
  QuizAttemptAiFeedbackDto,
  PracticeWrongQuestionsResponseDto,
  SubmitPracticeWrongDto,
  PracticeWrongResultDto,
} from '@history-learning/shared';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { AppError } from '../common/errors/app-error';
import { ErrorCodes } from '../common/errors/error-codes';
import { paginate } from '../common/pagination/paginate';
import { GamificationService } from '../gamification/gamification.service';
import { AI_PROVIDER, type AiProvider } from '../ai/ai.provider';
import { AiQuotaService } from '../ai/ai-quota.service';
import {
  buildQuizAiFeedbackSystemPrompt,
  buildQuizAiFeedbackUserMessage,
  cleanAndParseQuizAiFeedbackJson,
  type WrongQuestionDetail,
  type AvailableLessonDetail,
} from './quiz-ai-feedback.util';

const QUIZ_INCLUDE = {
  questions: {
    include: { answers: { orderBy: { displayOrder: 'asc' as const } } },
    orderBy: { displayOrder: 'asc' as const },
  },
  grade: { select: { id: true, name: true, code: true } },
  lessons: {
    include: {
      lesson: {
        select: {
          id: true,
          title: true,
          slug: true,
          displayOrder: true,
          gradeId: true,
          grade: { select: { id: true, name: true, code: true } },
        },
      },
    },
  },
} as const;

const QUIZ_LIST_SELECT = {
  id: true,
  gradeId: true,
  title: true,
  description: true,
  timeLimit: true,
  passScore: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  grade: { select: { id: true, name: true, code: true } },
  lessons: {
    include: {
      lesson: { select: { id: true, title: true, slug: true, displayOrder: true } },
    },
    orderBy: { lesson: { displayOrder: 'asc' as const } },
  },
  currentRevision: { select: { _count: { select: { questions: true } } } },
  _count: { select: { questions: true } },
} as const;

interface QuizWithLinkedLessons {
  createdAt?: Date;
  lessons?: Array<{ lesson: { displayOrder?: number | null } }>;
}

function getMinLinkedLessonOrder(quiz: QuizWithLinkedLessons): number {
  const orders = (quiz.lessons ?? [])
    .map((ql) => ql.lesson?.displayOrder)
    .filter((order): order is number => typeof order === 'number');
  return orders.length > 0 ? Math.min(...orders) : Number.POSITIVE_INFINITY;
}

function sortQuizzesByLinkedLessonOrder<T extends QuizWithLinkedLessons>(
  quizzes: T[],
): T[] {
  return [...quizzes].sort((a, b) => {
    const orderDiff = getMinLinkedLessonOrder(a) - getMinLinkedLessonOrder(b);
    if (orderDiff !== 0) return orderDiff;
    const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return bTime - aTime;
  });
}

function buildQuizCategoryWhere(type?: string) {
  if (type === 'LESSON') {
    return { lessons: { some: {} } };
  }
  if (type === 'PRACTICE') {
    return { lessons: { none: {} } };
  }
  return {};
}

@Injectable()
export class QuizzesService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly gamificationService?: GamificationService,
    @Optional() @Inject(AI_PROVIDER) private readonly aiProvider?: AiProvider,
    @Optional() private readonly aiQuotaService?: AiQuotaService,
  ) {}

  // =========================================================================
  // Admin methods (unchanged)
  // =========================================================================

  async adminFindAll(query: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: string;
    gradeId?: string;
    type?: string;
    scope?: string;
  }) {
    const pageSize = Math.min(query.pageSize ?? PAGINATION.DEFAULT_PAGE_SIZE, PAGINATION.MAX_PAGE_SIZE);
    const page = Math.max(query.page ?? 1, 1);
    const skip = (page - 1) * pageSize;
    const take = pageSize;

    const where = {
      AND: [scopeFilters(query.scope).quiz],
      ...(query.status && query.status !== '' ? { status: query.status as PublishStatus } : {}),
      ...(query.search
        ? { title: { contains: query.search, mode: 'insensitive' as const } }
        : {}),
      ...(query.gradeId ? { gradeId: query.gradeId } : {}),
      ...buildQuizCategoryWhere(query.type),
    };

    const matched = await this.prisma.quiz.findMany({
      where,
      select: QUIZ_LIST_SELECT,
      orderBy: [{ createdAt: 'desc' }],
    });
    const sorted = sortQuizzesByLinkedLessonOrder(matched);
    const total = sorted.length;
    const items = sorted.slice(skip, skip + take);

    const quizzes = items.map(({ currentRevision, ...quiz }) => ({
      ...quiz,
      _count: currentRevision?._count ?? quiz._count,
    }));

    return paginate(quizzes, total, { page, pageSize });
  }

  async adminFindOne(id: string) {
    const quiz = await this.prisma.quiz.findUnique({ where: { id }, include: QUIZ_INCLUDE });
    if (!quiz) throw new AppError(ErrorCodes.QUIZ_NOT_FOUND, 404, 'Quiz khong ton tai');
    return quiz;
  }

  async adminCreate(dto: CreateQuizDto) {
    if (dto.status === PublishStatus.PUBLISHED) {
      throw new AppError(
        ErrorCodes.QUIZ_NO_QUESTIONS,
        422,
        'Quiz phải có ít nhất 1 câu hỏi hợp lệ để xuất bản',
      );
    }

    const grade = await this.prisma.grade.findUnique({ where: { id: dto.gradeId } });
    if (!grade) throw new AppError(ErrorCodes.VALIDATION_ERROR, 404, 'Khối lớp không tồn tại');

    const lessonIds = dto.lessonIds ? Array.from(new Set(dto.lessonIds)) : [];
    if (lessonIds.length === 0) {
      throw new AppError(
        ErrorCodes.VALIDATION_ERROR,
        400,
        'Mỗi quiz phải liên kết với ít nhất 1 bài học',
      );
    }
    const lessons = await this.prisma.lesson.findMany({
      where: { id: { in: lessonIds } },
      select: { id: true, gradeId: true },
    });
    if (lessons.length !== lessonIds.length) {
      throw new AppError(ErrorCodes.LESSON_NOT_FOUND, 404, 'Một hoặc nhiều bài học liên kết không tồn tại');
    }
    const invalidGradeLessons = lessons.filter((l) => l.gradeId !== dto.gradeId);
    if (invalidGradeLessons.length > 0) {
      throw new AppError(
        ErrorCodes.VALIDATION_ERROR,
        400,
        'Tất cả các bài học liên kết phải thuộc khối lớp của quiz',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const quiz = await tx.quiz.create({
        data: {
          gradeId: dto.gradeId,
          title: dto.title,
          description: dto.description ?? null,
          timeLimit: dto.timeLimit ?? null,
          passScore: dto.passScore ?? 60,
          status: dto.status ?? PublishStatus.DRAFT,
          ...(lessonIds.length > 0
            ? {
                lessons: {
                  create: lessonIds.map((lessonId) => ({ lessonId })),
                },
              }
            : {}),
        },
        include: QUIZ_INCLUDE,
      });
      return quiz;
    });
  }

  async adminUpdate(id: string, dto: UpdateQuizDto) {
    const existing = await this.prisma.quiz.findUnique({
      where: { id },
      include: { lessons: true },
    });
    if (!existing) throw new AppError(ErrorCodes.QUIZ_NOT_FOUND, 404, 'Quiz khong ton tai');

    const targetGradeId = dto.gradeId ?? existing.gradeId;
    if (dto.gradeId !== undefined) {
      const grade = await this.prisma.grade.findUnique({ where: { id: dto.gradeId } });
      if (!grade) throw new AppError(ErrorCodes.VALIDATION_ERROR, 404, 'Khối lớp không tồn tại');
    }

    const lessonIds =
      dto.lessonIds !== undefined
        ? Array.from(new Set(dto.lessonIds))
        : (existing.lessons?.map((l) => l.lessonId) ?? []);

    if (dto.lessonIds !== undefined && lessonIds.length === 0) {
      throw new AppError(
        ErrorCodes.VALIDATION_ERROR,
        400,
        'Mỗi quiz phải liên kết với ít nhất 1 bài học',
      );
    }

    if (lessonIds.length > 0) {
      const lessons = await this.prisma.lesson.findMany({
        where: { id: { in: lessonIds } },
        select: { id: true, gradeId: true },
      });
      if (lessons.length !== lessonIds.length) {
        throw new AppError(ErrorCodes.LESSON_NOT_FOUND, 404, 'Một hoặc nhiều bài học liên kết không tồn tại');
      }
      const invalidGradeLessons = lessons.filter((l) => l.gradeId !== targetGradeId);
      if (invalidGradeLessons.length > 0) {
        throw new AppError(
          ErrorCodes.VALIDATION_ERROR,
          400,
          'Tất cả các bài học liên kết phải thuộc khối lớp của quiz',
        );
      }
    }

    if (dto.status === PublishStatus.PUBLISHED) {
      await this.validatePublish(id);
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.lessonIds !== undefined) {
        await tx.quizLesson.deleteMany({ where: { quizId: id } });
        if (lessonIds.length > 0) {
          await tx.quizLesson.createMany({
            data: lessonIds.map((lessonId) => ({ quizId: id, lessonId })),
          });
        }
      }

      return tx.quiz.update({
        where: { id },
        data: {
          ...(dto.gradeId !== undefined && { gradeId: dto.gradeId }),
          ...(dto.title !== undefined && { title: dto.title }),
          ...(dto.description !== undefined && { description: dto.description }),
          ...(dto.timeLimit !== undefined && { timeLimit: dto.timeLimit }),
          ...(dto.passScore !== undefined && { passScore: dto.passScore }),
          ...(dto.status !== undefined && { status: dto.status }),
        },
        include: QUIZ_INCLUDE,
      });
    });
  }

  async adminDelete(id: string) {
    await this.ensureExists(id);
    try {
      await this.prisma.$transaction(async (tx) => {
        const attemptCount = tx.quizAttempt?.count
          ? await tx.quizAttempt.count({ where: { quizId: id } })
          : 0;
        if (attemptCount > 0) {
          throw new AppError(
            ErrorCodes.QUIZ_HAS_ATTEMPTS,
            409,
            'Không thể xóa quiz đã có lượt làm bài',
          );
        }
        await tx.quiz.delete({ where: { id } });
      });
    } catch (err: any) {
      if (err?.code === 'P2003') {
        throw new AppError(
          ErrorCodes.QUIZ_HAS_ATTEMPTS,
          409,
          'Không thể xóa quiz đã có lượt làm bài',
        );
      }
      throw err;
    }
  }

  async adminPublish(id: string) {
    await this.ensureExists(id);
    await this.validatePublish(id);
    return this.prisma.quiz.update({
      where: { id },
      data: { status: PublishStatus.PUBLISHED },
      include: QUIZ_INCLUDE,
    });
  }

  async adminSetQuestions(quizId: string, questions: QuestionDto[]) {
    await this.ensureExists(quizId);

    const valResult = validateQuizQuestions(questions);
    if (!valResult.success) {
      throw new AppError(
        ErrorCodes.VALIDATION_ERROR,
        400,
        valResult.errors.join('; '),
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const attemptCount = tx.quizAttempt?.count
          ? await tx.quizAttempt.count({ where: { quizId } })
          : 0;
        if (attemptCount > 0) {
          throw new AppError(
            ErrorCodes.QUIZ_HAS_ATTEMPTS,
            409,
            'Không thể thay đổi câu hỏi của quiz đã có lượt làm bài',
          );
        }

        await tx.question.deleteMany({ where: { quizId } });
        for (let qi = 0; qi < questions.length; qi++) {
          const q = questions[qi]!;
          await tx.question.create({
            data: {
              quizId,
              content: q.content,
              type: q.type,
              points: q.points ?? 1,
              explanation: q.explanation ?? null,
              displayOrder: q.displayOrder ?? qi,
              answers: {
                create: q.answers.map((a, ai) => ({
                  content: a.content,
                  isCorrect: a.isCorrect,
                  displayOrder: a.displayOrder ?? ai,
                })),
              },
            },
          });
        }
        return tx.quiz.findUnique({ where: { id: quizId }, include: QUIZ_INCLUDE });
      });
    } catch (err: any) {
      if (err?.code === 'P2003') {
        throw new AppError(
          ErrorCodes.QUIZ_HAS_ATTEMPTS,
          409,
          'Không thể thay đổi câu hỏi của quiz đã có lượt làm bài',
        );
      }
      throw err;
    }
  }

  async findPublishedByLessonId(lessonId: string) {
    const quizLesson = await this.prisma.quizLesson.findFirst({
      where: {
        lessonId,
        quiz: { status: PublishStatus.PUBLISHED },
      },
      include: {
        quiz: { include: QUIZ_INCLUDE },
      },
    });
    if (!quizLesson || !quizLesson.quiz) {
      throw new AppError(ErrorCodes.QUIZ_NOT_FOUND, 404, 'Quiz khong ton tai hoac chua xuat ban');
    }
    return quizLesson.quiz;
  }

  private async validatePublish(quizId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        questions: {
          include: { answers: true },
          orderBy: { displayOrder: 'asc' },
        },
      },
    });
    if (!quiz) {
      throw new AppError(ErrorCodes.QUIZ_NOT_FOUND, 404, 'Quiz khong ton tai');
    }

    if (!quiz.questions || quiz.questions.length === 0) {
      throw new AppError(
        ErrorCodes.QUIZ_NO_QUESTIONS,
        422,
        'Quiz phải có ít nhất 1 câu hỏi hợp lệ để xuất bản',
      );
    }

    const valResult = validateQuizQuestions(quiz.questions);
    if (!valResult.success) {
      throw new AppError(
        ErrorCodes.QUIZ_NO_QUESTIONS,
        422,
        `Quiz chưa thể xuất bản vì câu hỏi không hợp lệ: ${valResult.errors.join('; ')}`,
      );
    }
  }

  private async ensureExists(id: string) {
    const quiz = await this.prisma.quiz.findUnique({ where: { id }, select: { id: true } });
    if (!quiz) throw new AppError(ErrorCodes.QUIZ_NOT_FOUND, 404, 'Quiz khong ton tai');
  }

  // =========================================================================
  // Student Quiz Methods (Q1 - Q15)
  // =========================================================================

  /**
   * Q13 & Q15: List published quizzes for students with LOCKED / AVAILABLE / DONE status.
   * Filters by user's grade from DB if queryGradeId is omitted, ?gradeId overrides,
   * returns all published if user has no grade and queryGradeId is omitted.
   * Avoids N+1 query via 3 batch queries.
   */
  async findStudentQuizzes(
    userId: string,
    userRole: string,
    queryGradeId?: string,
    type?: 'ALL' | 'LESSON' | 'PRACTICE',
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { gradeId: true },
    });
    const effectiveGradeId =
      queryGradeId === 'ALL'
        ? undefined
        : queryGradeId
          ? queryGradeId
          : (user?.gradeId ?? undefined);

    const quizzes = await this.prisma.quiz.findMany({
      where: {
        status: PublishStatus.PUBLISHED,
        ...(effectiveGradeId ? { gradeId: effectiveGradeId } : {}),
        ...buildQuizCategoryWhere(type),
      },
      select: {
        id: true,
        gradeId: true,
        title: true,
        description: true,
        timeLimit: true,
        createdAt: true,
        grade: { select: { id: true, name: true, code: true } },
        lessons: {
          select: {
            lesson: {
              select: {
                id: true,
                title: true,
                slug: true,
                displayOrder: true,
                status: true,
              },
            },
          },
          orderBy: { lesson: { displayOrder: 'asc' } },
        },
        currentRevision: { select: { _count: { select: { questions: true } } } },
        _count: { select: { questions: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (quizzes.length === 0) {
      return [];
    }

    const sortedQuizzes = sortQuizzesByLinkedLessonOrder(quizzes);

    const allLessonIds = Array.from(
      new Set(quizzes.flatMap((q) => q.lessons.map((ql) => ql.lesson.id))),
    );
    const progressList =
      allLessonIds.length > 0
        ? await this.prisma.lessonProgress.findMany({
            where: { userId, lessonId: { in: allLessonIds } },
            select: { lessonId: true, status: true },
          })
        : [];
    const completedLessonIdSet = new Set(
      progressList.filter((p) => p.status === ProgressStatus.COMPLETED).map((p) => p.lessonId),
    );

    const quizIds = quizzes.map((q) => q.id);
    const attempts = await this.prisma.quizAttempt.findMany({
      where: { userId, quizId: { in: quizIds }, submittedAt: { not: null } },
      orderBy: { submittedAt: 'desc' },
      select: { id: true, quizId: true, score: true, totalScore: true, passed: true, submittedAt: true },
    });
    const latestAttemptMap = new Map<string, (typeof attempts)[0]>();
    for (const att of attempts) {
      if (!latestAttemptMap.has(att.quizId)) {
        latestAttemptMap.set(att.quizId, att);
      }
    }

    return sortedQuizzes.map((q) => {
      const latest = latestAttemptMap.get(q.id);
      let status: 'LOCKED' | 'AVAILABLE' | 'DONE';
      let lastAttempt: {
        id: string;
        score: number;
        totalScore: number;
        percentage: number;
        passed: boolean;
        submittedAt: string;
      } | null = null;

      const sortedLessons = [...q.lessons].sort(
        (a, b) => (a.lesson.displayOrder ?? 0) - (b.lesson.displayOrder ?? 0),
      );
      const quizLessonIds = sortedLessons.map((ql) => ql.lesson.id);
      const allLessonsCompleted =
        quizLessonIds.length === 0 ||
        quizLessonIds.every((lid) => completedLessonIdSet.has(lid));

      if (latest) {
        status = 'DONE';
        const score = latest.score ?? 0;
        const totalScore = latest.totalScore ?? 0;
        lastAttempt = {
          id: latest.id,
          score,
          totalScore,
          percentage: totalScore > 0 ? Math.round((score / totalScore) * 100) : 0,
          passed: latest.passed ?? false,
          submittedAt: latest.submittedAt?.toISOString() ?? '',
        };
      } else if (userRole === 'ADMIN' || allLessonsCompleted) {
        status = 'AVAILABLE';
      } else {
        status = 'LOCKED';
      }

      return {
        id: q.id,
        title: q.title,
        description: q.description,
        timeLimit: q.timeLimit,
        questionCount: q.currentRevision?._count.questions ?? q._count.questions,
        gradeId: q.gradeId,
        grade: q.grade,
        lessons: sortedLessons.map((ql) => ({
          id: ql.lesson.id,
          title: ql.lesson.title,
          slug: ql.lesson.slug,
          ...(ql.lesson.displayOrder !== undefined
            ? { displayOrder: ql.lesson.displayOrder }
            : {}),
        })),
        status,
        lastAttempt,
      };
    });
  }

  /**
   * Q1, Q2, Q3, Q12: Start or reuse an open unexpired quiz attempt.
   */
  async startQuiz(userId: string, userRole: string, quizId: string, campaignNodeId?: string) {
    if (!campaignNodeId) return this.startResolvedQuiz(this.prisma, userId, userRole, quizId);
    return this.prisma.$transaction(async (tx) => {
      const access = await resolveCampaignRevision(tx, userId, campaignNodeId, 'QUIZ');
      if (access.type !== 'QUIZ') throw new Error('Invalid quiz activity');
      const lessonActivity = await tx.nodeActivity.findMany({ where: { nodeId: campaignNodeId, type: 'LESSON', isRequired: true }, select: { lessonRevisionId: true } });
      for (const activity of lessonActivity) {
        if (!activity.lessonRevisionId || !await tx.lessonRevisionCompletion.findUnique({ where: { userId_lessonRevisionId: { userId, lessonRevisionId: activity.lessonRevisionId } } })) {
          throw new AppError(ErrorCodes.LESSON_NOT_COMPLETED, 403, 'Bạn cần hoàn thành đúng phiên bản bài học trước khi làm quiz');
        }
      }
      return this.startResolvedQuiz(tx, userId, userRole, access.quizId, access.revisionId);
    });
  }

  async recoverAttempt(userId: string, userRole: string, attemptId: string, quizId: string, nodeId?: string) {
    return this.prisma.$transaction(async (tx) => {
      const attempt = await tx.quizAttempt.findFirst({ where: { id: attemptId, userId, quizId, submittedAt: null } });
      if (!attempt) return null;
      if (nodeId) {
        const access = await resolveCampaignRevision(tx, userId, nodeId, 'QUIZ');
        if (access.type !== 'QUIZ' || access.quizId !== quizId || access.revisionId !== attempt.quizRevisionId) return null;
        const lessons = await tx.nodeActivity.findMany({ where: { nodeId, type: 'LESSON', isRequired: true }, select: { lessonRevisionId: true } });
        for (const lesson of lessons) {
          if (!lesson.lessonRevisionId || !await tx.lessonRevisionCompletion.findUnique({ where: { userId_lessonRevisionId: { userId, lessonRevisionId: lesson.lessonRevisionId } } })) return null;
        }
      }
      const quiz = await tx.quiz.findUnique({ where: { id: quizId }, include: { lessons: { include: { lesson: true } }, questions: QUIZ_INCLUDE.questions } });
      if (!quiz || quiz.status !== PublishStatus.PUBLISHED) return null;
      if (userRole !== 'ADMIN') {
        const requiredLessonIds = quiz.lessons.map((ql) => ql.lessonId);
        if (requiredLessonIds.length > 0) {
          const completed = await tx.lessonProgress.findMany({
            where: { userId, lessonId: { in: requiredLessonIds }, status: ProgressStatus.COMPLETED },
            select: { lessonId: true },
          });
          if (completed.length < requiredLessonIds.length) return null;
        }
      }
      const revision = attempt.quizRevisionId ? await tx.quizRevision.findFirst({ where: { id: attempt.quizRevisionId, quizId, status: 'PUBLISHED' }, include: { questions: QUIZ_INCLUDE.questions } }) : null;
      if (attempt.quizRevisionId && !revision) return null;
      const timeLimit = revision ? revision.timeLimit : quiz.timeLimit;
      const serverTime = new Date();
      const expiresAt = timeLimit ? new Date(attempt.startedAt.getTime() + timeLimit * 1000) : null;
      if (expiresAt && expiresAt <= serverTime) return null;
      const questions = revision?.questions ?? quiz.questions;
      if (!questions.length) return null;
      return { attemptId: attempt.id, startedAt: attempt.startedAt, serverTime, expiresAt, timeLimit,
        questions: questions.map(q => ({ id: q.id, content: q.content, type: q.type, points: q.points, displayOrder: q.displayOrder,
          answers: q.answers.map(a => ({ id: a.id, content: a.content, displayOrder: a.displayOrder })) })) };
    });
  }

  private async startResolvedQuiz(db: import('../generated/prisma/client').Prisma.TransactionClient, userId: string, userRole: string, quizId: string, revisionId?: string) {
    const quiz = await db.quiz.findUnique({
      where: { id: quizId },
      include: {
        grade: true,
        lessons: {
          include: {
            lesson: true,
          },
        },
        questions: {
          include: { answers: { orderBy: { displayOrder: 'asc' } } },
          orderBy: { displayOrder: 'asc' },
        },
      },
    });

    if (!quiz || quiz.status !== PublishStatus.PUBLISHED) {
      throw new AppError(ErrorCodes.QUIZ_NOT_PUBLISHED, 400, 'Quiz không tồn tại hoặc chưa xuất bản');
    }

    // Revision pointer is authoritative when present. Legacy quizzes remain on legacy path.
    const selectedRevisionId = revisionId ?? quiz.currentRevisionId;
    let currentRevision = selectedRevisionId
      ? await db.quizRevision.findFirst({
          where: { id: selectedRevisionId, quizId, status: 'PUBLISHED' },
          include: { questions: { include: { answers: { orderBy: { displayOrder: 'asc' } } }, orderBy: { displayOrder: 'asc' } } },
        })
      : null;
    if (selectedRevisionId && !currentRevision) {
      throw new AppError(ErrorCodes.QUIZ_NOT_PUBLISHED, 400, 'Current quiz revision chưa được publish');
    }
    if (currentRevision && currentRevision.questions.length === 0) {
      if (quiz.questions.length === 0) {
        throw new AppError(ErrorCodes.QUIZ_NO_QUESTIONS, 422, 'Revision chưa có câu hỏi');
      }
      // Fallback to live quiz questions when revision snapshot has no questions
      currentRevision = null;
    }

    if (userRole !== 'ADMIN') {
      const requiredLessonIds = quiz.lessons.map((ql) => ql.lessonId);
      if (requiredLessonIds.length > 0) {
        const completedProgress = await db.lessonProgress.findMany({
          where: {
            userId,
            lessonId: { in: requiredLessonIds },
            status: ProgressStatus.COMPLETED,
          },
          select: { lessonId: true },
        });
        const completedSet = new Set((completedProgress ?? []).map((p) => p.lessonId));
        const allCompleted = requiredLessonIds.every((lid) => completedSet.has(lid));
        if (!allCompleted) {
          throw new AppError(
            ErrorCodes.LESSON_NOT_COMPLETED,
            403,
            'Bạn cần hoàn thành các bài học liên kết trước khi làm quiz',
          );
        }
      }
    }

    const serverTime = new Date();
    const openAttempt = await db.quizAttempt.findFirst({
      where: { userId, quizId, submittedAt: null, ...(revisionId ? { quizRevisionId: revisionId } : {}) },
      orderBy: { startedAt: 'desc' },
    });

    let attempt = openAttempt;
    let isExpired = false;
    if (attempt) {
      const openRevision = attempt.quizRevisionId
        ? await db.quizRevision.findFirst({ where: { id: attempt.quizRevisionId, quizId }, select: { timeLimit: true } })
        : null;
      const openLimit = openRevision ? openRevision.timeLimit : quiz.timeLimit;
      const maxDurationMs = openLimit ? openLimit * 1000 : null;
      if (maxDurationMs !== null && serverTime.getTime() - attempt.startedAt.getTime() > maxDurationMs) {
        isExpired = true;
      }
    }

    if (!attempt || isExpired) {
      attempt = await db.quizAttempt.create({
        data: {
          userId,
          quizId,
          ...(currentRevision ? { quizRevisionId: currentRevision.id } : {}),
          startedAt: serverTime,
        },
      });
    }

    // Reused attempts must always render their originally pinned revision.
    const pinnedRevision = attempt.quizRevisionId
      ? (currentRevision?.id === attempt.quizRevisionId ? currentRevision :
          await db.quizRevision.findFirst({
            where: { id: attempt.quizRevisionId, quizId },
            include: { questions: { include: { answers: { orderBy: { displayOrder: 'asc' } } }, orderBy: { displayOrder: 'asc' } } },
          }))
      : null;
    if (attempt.quizRevisionId && !pinnedRevision) {
      throw new AppError(ErrorCodes.QUIZ_NOT_FOUND, 404, 'Attempt revision không tồn tại');
    }
    const effectiveTimeLimit = pinnedRevision ? pinnedRevision.timeLimit : quiz.timeLimit;
    const expiresAt = effectiveTimeLimit ? new Date(attempt.startedAt.getTime() + effectiveTimeLimit * 1000) : null;

    return {
      attemptId: attempt.id,
      startedAt: attempt.startedAt,
      expiresAt,
      serverTime,
      timeLimit: effectiveTimeLimit,
      questions: (pinnedRevision?.questions ?? quiz.questions).map((q) => ({
        id: q.id,
        content: q.content,
        type: q.type,
        points: q.points,
        displayOrder: q.displayOrder,
        answers: q.answers.map((a) => ({
          id: a.id,
          content: a.content,
          displayOrder: a.displayOrder,
        })),
      })),
    };
  }

  /**
   * Q4, Q5, Q6, Q7, Q8, Q9: Submit a quiz attempt with atomic lock and grading.
   */
  async submitQuiz(userId: string, quizId: string, dto: SubmitQuizDto) {
    // 1. Validation check for duplicate questionId or duplicate answerIds (Addition 1 / Q8)
    const seenQuestionIds = new Set<string>();
    for (const ans of dto.answers) {
      if (seenQuestionIds.has(ans.questionId)) {
        throw new AppError(ErrorCodes.VALIDATION_ERROR, 400, 'Không được có câu hỏi trùng lặp trong danh sách trả lời');
      }
      seenQuestionIds.add(ans.questionId);

      const seenAnswerIds = new Set<string>();
      for (const aId of ans.answerIds) {
        if (seenAnswerIds.has(aId)) {
          throw new AppError(ErrorCodes.VALIDATION_ERROR, 400, 'Không được có đáp án trùng lặp trong một câu');
        }
        seenAnswerIds.add(aId);
      }
    }

    return await this.prisma.$transaction(async (tx) => {
      const attempt = await tx.quizAttempt.findUnique({
        where: { id: dto.attemptId },
        include: { quiz: true },
      });

      if (!attempt || attempt.userId !== userId || attempt.quizId !== quizId) {
        throw new AppError(ErrorCodes.ATTEMPT_NOT_FOUND, 404, 'Lượt làm bài không tồn tại');
      }

      if (attempt.quiz.status !== PublishStatus.PUBLISHED) {
        throw new AppError(ErrorCodes.QUIZ_NOT_PUBLISHED, 400, 'Quiz không tồn tại hoặc chưa xuất bản');
      }

      // Idempotent return (Q5)
      if (attempt.submittedAt !== null) {
        return {
          attemptId: attempt.id,
          score: attempt.score!,
          totalScore: attempt.totalScore!,
          correctAnswers: attempt.correctAnswers!,
          totalQuestions: attempt.totalQuestions!,
          passed: attempt.passed!,
          submittedAt: attempt.submittedAt,
        };
      }

      const now = new Date(); // ONE now variable (Addition 4)

      const pinnedRevision = attempt.quizRevisionId
        ? await tx.quizRevision.findFirst({ where: { id: attempt.quizRevisionId, quizId } })
        : null;
      if (attempt.quizRevisionId && !pinnedRevision) {
        throw new AppError(ErrorCodes.ATTEMPT_NOT_FOUND, 404, 'Attempt revision không tồn tại');
      }
      // Q6: Time expired check (+10s grace period); pinned revision owns its limit.
      const effectiveTimeLimit = pinnedRevision ? pinnedRevision.timeLimit : attempt.quiz.timeLimit;
      if (effectiveTimeLimit) {
        const maxAllowedMs = attempt.startedAt.getTime() + (effectiveTimeLimit + 10) * 1000;
        if (now.getTime() > maxAllowedMs) {
          throw new AppError(ErrorCodes.QUIZ_TIME_EXPIRED, 400, 'Thời gian làm bài đã kết thúc');
        }
      }

      // Grade attempt (Q7-Q9)
      const grading = attempt.quizRevisionId
        ? await this.gradeRevisionSubmission(tx, quizId, attempt.quizRevisionId, dto.answers)
        : await this.gradeSubmission(tx, quizId, dto.answers);

      // Atomic lock (Q5)
      const updateRes = await tx.quizAttempt.updateMany({
        where: { id: dto.attemptId, submittedAt: null },
        data: {
          submittedAt: now,
          score: grading.score,
          totalScore: grading.totalScore,
          correctAnswers: grading.correctAnswers,
          totalQuestions: grading.totalQuestions,
          passed: grading.passed,
        },
      });

      // Losing a concurrent submit must never issue rewards or write answers.
      // Return only the committed winner's persisted result.
      if (updateRes.count === 0) {
        const alreadySubmitted = await tx.quizAttempt.findUniqueOrThrow({
          where: { id: dto.attemptId },
        });
        if (alreadySubmitted.submittedAt === null) {
          throw new AppError(ErrorCodes.VALIDATION_ERROR, 409, 'Concurrent submit chưa hoàn tất; vui lòng thử lại');
        }
        return {
          attemptId: alreadySubmitted.id,
          score: alreadySubmitted.score!,
          totalScore: alreadySubmitted.totalScore!,
          correctAnswers: alreadySubmitted.correctAnswers!,
          totalQuestions: alreadySubmitted.totalQuestions!,
          passed: alreadySubmitted.passed!,
          submittedAt: alreadySubmitted.submittedAt,
        };
      }

      let reward = null;
      if (this.gamificationService) {
        reward = await this.gamificationService.awardQuizReward(
          tx,
          userId,
          quizId,
          grading.passed,
        );
      }

      // Insert attempt answers in same transaction
      if (grading.attemptAnswersToInsert.length > 0) {
        if (attempt.quizRevisionId) {
          await tx.revisionAttemptAnswer.createMany({
            data: grading.attemptAnswersToInsert.map((a) => ({
              attemptId: dto.attemptId,
              quizRevisionId: attempt.quizRevisionId!,
              revisionQuestionId: a.questionId,
              revisionAnswerId: a.answerId,
              isCorrect: a.isCorrect,
            })),
          });
        } else {
          await tx.quizAttemptAnswer.createMany({
            data: grading.attemptAnswersToInsert.map((a) => ({
              attemptId: dto.attemptId,
              questionId: a.questionId,
              answerId: a.answerId,
              isCorrect: a.isCorrect,
            })),
          });
        }
      }

      return {
        attemptId: attempt.id,
        score: grading.score,
        totalScore: grading.totalScore,
        correctAnswers: grading.correctAnswers,
        totalQuestions: grading.totalQuestions,
        passed: grading.passed,
        submittedAt: now, // using same now variable
        ...(reward ? { reward } : {}),
      };
    });
  }

  /**
   * Helper: Grade quiz questions and answers against database source of truth.
   */
  private async gradeSubmission(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    quizId: string,
    answers: SubmitQuizDto['answers'],
  ) {
    const questions = await tx.question.findMany({
      where: { quizId },
      include: { answers: true },
      orderBy: { displayOrder: 'asc' },
    });

    const questionMap = new Map(questions.map((q) => [q.id, q]));
    const answerToQuestionMap = new Map<string, string>();
    const answerIsCorrectMap = new Map<string, boolean>();

    for (const q of questions) {
      for (const a of q.answers) {
        answerToQuestionMap.set(a.id, q.id);
        answerIsCorrectMap.set(a.id, a.isCorrect);
      }
    }

    // Q8: Verify that submitted questionIds and answerIds belong to the quiz
    for (const ans of answers) {
      if (!questionMap.has(ans.questionId)) {
        throw new AppError(ErrorCodes.VALIDATION_ERROR, 400, `Câu hỏi ${ans.questionId} không thuộc quiz`);
      }
      for (const aId of ans.answerIds) {
        if (!answerToQuestionMap.has(aId) || answerToQuestionMap.get(aId) !== ans.questionId) {
          throw new AppError(ErrorCodes.VALIDATION_ERROR, 400, `Đáp án ${aId} không thuộc câu hỏi`);
        }
      }
    }

    const submittedAnswersMap = new Map(answers.map((a) => [a.questionId, a.answerIds]));
    const totalScore = questions.reduce((sum, q) => sum + q.points, 0);
    const totalQuestions = questions.length;
    let score = 0;
    let correctAnswers = 0;
    const attemptAnswersToInsert: { questionId: string; answerId: string; isCorrect: boolean }[] = [];

    for (const q of questions) {
      const selected = submittedAnswersMap.get(q.id);
      if (!selected || selected.length === 0) {
        // Empty question: scores 0 points (Q8)
        continue;
      }

      for (const aId of selected) {
        attemptAnswersToInsert.push({
          questionId: q.id,
          answerId: aId,
          isCorrect: answerIsCorrectMap.get(aId) ?? false,
        });
      }

      let isCorrectQuestion = false;
      if (q.type === QuestionType.SINGLE_CHOICE || q.type === QuestionType.TRUE_FALSE) {
        // Q7: SINGLE_CHOICE / TRUE_FALSE chọn đúng 1 đáp án
        if (selected.length === 1 && answerIsCorrectMap.get(selected[0]!)) {
          isCorrectQuestion = true;
        }
      } else if (q.type === QuestionType.MULTIPLE_CHOICE) {
        // Q7: MULTIPLE_CHOICE đúng khi chọn đủ và không thừa (tất cả hoặc không)
        const correctIds = q.answers.filter((a) => a.isCorrect).map((a) => a.id);
        if (selected.length === correctIds.length && selected.every((id) => correctIds.includes(id))) {
          isCorrectQuestion = true;
        }
      }

      if (isCorrectQuestion) {
        score += q.points;
        correctAnswers += 1;
      }
    }

    const percentage = totalScore > 0 ? (score / totalScore) * 100 : 0;
    const quiz = await tx.quiz.findUniqueOrThrow({
      where: { id: quizId },
      select: { passScore: true },
    });
    const passed = percentage >= quiz.passScore;

    return {
      score,
      totalScore,
      correctAnswers,
      totalQuestions,
      passed,
      attemptAnswersToInsert,
    };
  }

  /** Grade exclusively against the revision pinned when the attempt started. */
  private async gradeRevisionSubmission(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    quizId: string,
    quizRevisionId: string,
    answers: SubmitQuizDto['answers'],
  ) {
    const revision = await tx.quizRevision.findFirst({
      where: { id: quizRevisionId, quizId },
      include: { questions: { include: { answers: true }, orderBy: { displayOrder: 'asc' } } },
    });
    if (!revision || revision.questions.length === 0) {
      throw new AppError(ErrorCodes.QUIZ_NO_QUESTIONS, 422, 'Revision không có câu hỏi');
    }
    const questionMap = new Map(revision.questions.map((q) => [q.id, q]));
    const answerMap = new Map<string, { questionId: string; isCorrect: boolean }>();
    for (const q of revision.questions) {
      for (const a of q.answers) answerMap.set(a.id, { questionId: q.id, isCorrect: a.isCorrect });
    }
    for (const submitted of answers) {
      if (!questionMap.has(submitted.questionId)) {
        throw new AppError(ErrorCodes.VALIDATION_ERROR, 400, 'Câu hỏi không thuộc revision');
      }
      for (const id of submitted.answerIds) {
        if (answerMap.get(id)?.questionId !== submitted.questionId) {
          throw new AppError(ErrorCodes.VALIDATION_ERROR, 400, 'Đáp án không thuộc revision question');
        }
      }
    }
    const submittedMap = new Map(answers.map((a) => [a.questionId, a.answerIds]));
    const totalScore = revision.questions.reduce((sum, q) => sum + q.points, 0);
    let score = 0;
    let correctAnswers = 0;
    const attemptAnswersToInsert: { questionId: string; answerId: string; isCorrect: boolean }[] = [];
    for (const q of revision.questions) {
      const selected = submittedMap.get(q.id) ?? [];
      for (const id of selected) {
        attemptAnswersToInsert.push({ questionId: q.id, answerId: id, isCorrect: answerMap.get(id)!.isCorrect });
      }
      const correctIds = q.answers.filter((a) => a.isCorrect).map((a) => a.id);
      const correct = q.type === QuestionType.MULTIPLE_CHOICE
        ? selected.length === correctIds.length && selected.every((id) => correctIds.includes(id))
        : selected.length === 1 && correctIds.includes(selected[0]!);
      if (correct && selected.length > 0) { score += q.points; correctAnswers++; }
    }
    return {
      score, totalScore, correctAnswers, totalQuestions: revision.questions.length,
      passed: totalScore > 0 && (score / totalScore) * 100 >= revision.passScore,
      attemptAnswersToInsert,
    };
  }

  /**
   * Q10: Review attempt with answers and explanations only after submission.
   */
  async getAttemptReview(userId: string, attemptId: string) {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        quiz: {
          include: {
            grade: { select: { id: true, name: true, code: true } },
            lessons: {
              include: {
                lesson: { select: { id: true, title: true, slug: true } },
              },
            },
            questions: {
              include: { answers: { orderBy: { displayOrder: 'asc' } } },
              orderBy: { displayOrder: 'asc' },
            },
          },
        },
        answers: true,
        revisionAnswers: true,
      },
    });

    if (!attempt || attempt.userId !== userId) {
      throw new AppError(ErrorCodes.ATTEMPT_NOT_FOUND, 404, 'Lượt làm bài không tồn tại');
    }

    if (attempt.submittedAt === null) {
      throw new AppError(ErrorCodes.ATTEMPT_NOT_SUBMITTED, 400, 'Lượt làm bài chưa được nộp');
    }

    const pinnedRevision = attempt.quizRevisionId
      ? await this.prisma.quizRevision.findFirst({
          where: { id: attempt.quizRevisionId, quizId: attempt.quizId },
          include: { questions: { include: { answers: { orderBy: { displayOrder: 'asc' } } }, orderBy: { displayOrder: 'asc' } } },
        })
      : null;
    if (attempt.quizRevisionId && !pinnedRevision) {
      throw new AppError(ErrorCodes.ATTEMPT_NOT_FOUND, 404, 'Revision không tồn tại');
    }
    const userAnswersByQuestion = new Map<string, string[]>();
    for (const ans of (pinnedRevision
      ? attempt.revisionAnswers.map((a) => ({ questionId: a.revisionQuestionId, answerId: a.revisionAnswerId }))
      : attempt.answers)) {
      const list = userAnswersByQuestion.get(ans.questionId) ?? [];
      list.push(ans.answerId);
      userAnswersByQuestion.set(ans.questionId, list);
    }

    const reviewQuestions = (pinnedRevision?.questions ?? attempt.quiz.questions).map((q) => {
      const selectedAnswerIds = userAnswersByQuestion.get(q.id) ?? [];
      const correctAnswers = q.answers.filter((a) => a.isCorrect).map((a) => a.id);
      let isUserCorrect = false;

      if (q.type === QuestionType.SINGLE_CHOICE || q.type === QuestionType.TRUE_FALSE) {
        isUserCorrect = selectedAnswerIds.length === 1 && correctAnswers.includes(selectedAnswerIds[0]!);
      } else if (q.type === QuestionType.MULTIPLE_CHOICE) {
        isUserCorrect =
          selectedAnswerIds.length === correctAnswers.length &&
          selectedAnswerIds.every((id) => correctAnswers.includes(id));
      }

      return {
        id: q.id,
        content: q.content,
        type: q.type as unknown as QuestionType,
        points: q.points,
        explanation: q.explanation,
        displayOrder: q.displayOrder,
        answers: q.answers.map((a) => ({
          id: a.id,
          content: a.content,
          isCorrect: a.isCorrect,
          displayOrder: a.displayOrder,
        })),
        selectedAnswerIds,
        isUserCorrect,
      };
    });

    return {
      attempt: {
        id: attempt.id,
        quizId: attempt.quizId,
        score: attempt.score ?? 0,
        totalScore: attempt.totalScore ?? 0,
        correctAnswers: attempt.correctAnswers ?? 0,
        totalQuestions: attempt.totalQuestions ?? 0,
        passed: attempt.passed ?? false,
        startedAt: attempt.startedAt,
        submittedAt: attempt.submittedAt,
        aiFeedback: (attempt.aiFeedback as unknown as QuizAttemptAiFeedbackDto) ?? null,
      },
      quiz: {
        id: attempt.quiz.id,
        title: pinnedRevision?.title ?? attempt.quiz.title,
        passScore: pinnedRevision?.passScore ?? attempt.quiz.passScore,
        timeLimit: pinnedRevision ? pinnedRevision.timeLimit : attempt.quiz.timeLimit,
        grade: attempt.quiz.grade,
        lessons: attempt.quiz.lessons.map((ql) => ql.lesson),
      },
      questions: reviewQuestions,
    };
  }

  /**
   * Sinh hoặc lấy nhận xét bài làm bằng AI (idempotent, conditional update, quota limited).
   */
  async getOrGenerateAiFeedback(userId: string, attemptId: string): Promise<QuizAttemptAiFeedbackDto> {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        quiz: {
          include: {
            grade: { select: { id: true, name: true, code: true } },
            lessons: {
              include: {
                lesson: { select: { id: true, title: true, slug: true } },
              },
            },
            questions: {
              include: { answers: { orderBy: { displayOrder: 'asc' } } },
              orderBy: { displayOrder: 'asc' },
            },
          },
        },
        answers: true,
      },
    });

    if (!attempt) {
      throw new AppError(ErrorCodes.ATTEMPT_NOT_FOUND, HttpStatus.NOT_FOUND, 'Lượt làm bài không tồn tại');
    }

    if (attempt.userId !== userId) {
      throw new AppError(ErrorCodes.FORBIDDEN, HttpStatus.FORBIDDEN, 'Bạn không có quyền truy cập lượt làm bài này');
    }

    if (attempt.submittedAt === null) {
      throw new AppError(ErrorCodes.ATTEMPT_NOT_SUBMITTED, HttpStatus.BAD_REQUEST, 'Lượt làm bài chưa được nộp');
    }

    // 1. Kiểm tra cache đã lưu trong DB (an toàn qua safeParse)
    let isCorruptedFeedback = false;
    if (attempt.aiFeedback) {
      const parsed = QuizAttemptAiFeedbackSchema.safeParse(attempt.aiFeedback);
      if (parsed.success) {
        return parsed.data;
      }
      // Dữ liệu hỏng trong DB -> coi như chưa có, tạo lại và sẽ ghi đè không điều kiện
      isCorruptedFeedback = true;
    }

    // 2. Kiểm tra trường hợp 100% điểm (không gọi AI, không ghi DB, không tính quota)
    const totalQuestions = attempt.totalQuestions ?? attempt.quiz.questions.length;
    const correctAnswers = attempt.correctAnswers ?? 0;
    const totalScore = attempt.totalScore ?? 0;
    const score = attempt.score ?? 0;
    const isPerfect =
      (totalScore > 0 && score === totalScore) ||
      (totalQuestions > 0 && correctAnswers === totalQuestions);

    if (isPerfect) {
      return {
        strengths: 'Xuất sắc! Em đã trả lời chính xác tất cả các câu hỏi và nắm rất vững kiến thức bài học.',
        weaknesses: 'Không có điểm nào cần củng cố ở bài thi này.',
        recommendations: [],
        generatedAt: new Date().toISOString(),
      };
    }

    // 3. Kiểm tra tính khả dụng của AI và trừ quota hệ thống / user
    if (!this.aiProvider) {
      throw new AppError(
        ErrorCodes.AI_UNAVAILABLE,
        HttpStatus.SERVICE_UNAVAILABLE,
        'Dịch vụ trợ lý AI chưa sẵn sàng. Vui lòng thử lại sau.',
      );
    }

    if (this.aiQuotaService) {
      this.aiQuotaService.checkQuota('quiz_feedback', userId);
    }

    // 4. Tổng hợp các câu học sinh làm sai / chưa đạt
    const userAnswersByQuestion = new Map<string, string[]>();
    for (const ans of attempt.answers) {
      const list = userAnswersByQuestion.get(ans.questionId) ?? [];
      list.push(ans.answerId);
      userAnswersByQuestion.set(ans.questionId, list);
    }

    const wrongQuestions: WrongQuestionDetail[] = [];

    for (const q of attempt.quiz.questions) {
      const selectedAnswerIds = userAnswersByQuestion.get(q.id) ?? [];
      const correctAnswersList = q.answers.filter((a) => a.isCorrect);
      const correctAnswerIds = correctAnswersList.map((a) => a.id);
      let isUserCorrect = false;

      if (q.type === QuestionType.SINGLE_CHOICE || q.type === QuestionType.TRUE_FALSE) {
        isUserCorrect = selectedAnswerIds.length === 1 && correctAnswerIds.includes(selectedAnswerIds[0]!);
      } else if (q.type === QuestionType.MULTIPLE_CHOICE) {
        isUserCorrect =
          selectedAnswerIds.length === correctAnswerIds.length &&
          selectedAnswerIds.every((id) => correctAnswerIds.includes(id));
      }

      if (!isUserCorrect) {
        const studentSelectedAnswers = q.answers
          .filter((a) => selectedAnswerIds.includes(a.id))
          .map((a) => a.content);
        const correctAnswersContent = correctAnswersList.map((a) => a.content);

        wrongQuestions.push({
          displayOrder: q.displayOrder,
          content: q.content,
          studentSelectedAnswers,
          correctAnswers: correctAnswersContent,
          explanation: q.explanation,
        });
      }
    }

    const availableLessons: AvailableLessonDetail[] = attempt.quiz.lessons.map((ql) => ({
      slug: ql.lesson.slug,
      title: ql.lesson.title,
    }));
    const lessonMap = new Map(availableLessons.map((l) => [l.slug, l.title]));

    const systemPrompt = buildQuizAiFeedbackSystemPrompt(attempt.quiz.grade?.name);
    const userMessage = buildQuizAiFeedbackUserMessage({
      gradeName: attempt.quiz.grade?.name,
      totalQuestions,
      correctAnswers,
      wrongQuestions,
      availableLessons,
    });

    // 5. Gọi AI sinh phản hồi (thử lại tối đa 1 lần nếu JSON sai schema)
    let rawResponse: string;
    try {
      rawResponse = await this.aiProvider.chat({
        systemPrompt,
        userMessage,
      });
    } catch (err: any) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        ErrorCodes.AI_BUSY,
        HttpStatus.SERVICE_UNAVAILABLE,
        'Trợ lý AI đang bận, vui lòng thử lại sau ít phút.',
      );
    }

    let parsedOutput = cleanAndParseQuizAiFeedbackJson(rawResponse);

    if (!parsedOutput) {
      try {
        const retryUserMessage = `${userMessage}\n\nLƯU Ý QUAN TRỌNG: Lần phản hồi trước không đúng chuẩn JSON. Bạn bắt buộc CHỈ trả về duy nhất chuỗi JSON hợp lệ theo đúng cấu trúc yêu cầu, không thêm văn bản nào khác.`;
        const retryResponse = await this.aiProvider.chat({
          systemPrompt,
          userMessage: retryUserMessage,
        });
        parsedOutput = cleanAndParseQuizAiFeedbackJson(retryResponse);
      } catch (err: any) {
        if (err instanceof AppError) throw err;
        throw new AppError(
          ErrorCodes.AI_BUSY,
          HttpStatus.SERVICE_UNAVAILABLE,
          'Trợ lý AI đang bận, vui lòng thử lại sau ít phút.',
        );
      }
    }

    if (!parsedOutput) {
      throw new AppError(
        ErrorCodes.AI_BUSY,
        HttpStatus.SERVICE_UNAVAILABLE,
        'Trợ lý AI đang bận hoặc phản hồi chưa đúng định dạng. Vui lòng thử lại sau ít phút.',
      );
    }

    // AI sinh phản hồi hợp lệ thành công -> chính thức trừ quota
    if (this.aiQuotaService) {
      this.aiQuotaService.consumeQuota('quiz_feedback', userId);
    }

    // 6. Lọc whitelist: chỉ giữ slug bài học của quiz, lấy title từ DB
    const validRecommendations = parsedOutput.recommendations
      .filter((r) => lessonMap.has(r.lessonSlug))
      .map((r) => ({
        lessonSlug: r.lessonSlug,
        lessonTitle: lessonMap.get(r.lessonSlug)!,
        reason: r.reason,
      }));

    const finalFeedback: QuizAttemptAiFeedbackDto = {
      strengths: parsedOutput.strengths,
      weaknesses: parsedOutput.weaknesses,
      recommendations: validRecommendations,
      generatedAt: new Date().toISOString(),
    };

    // 7. Lưu kết quả:
    // Nếu dữ liệu cũ trong DB bị hỏng (safeParse fail) -> ghi đè không điều kiện
    // Nếu dữ liệu ban đầu là null -> ghi có điều kiện để chống race condition
    if (isCorruptedFeedback) {
      await this.prisma.quizAttempt.update({
        where: { id: attemptId },
        data: {
          aiFeedback: finalFeedback as unknown as Prisma.InputJsonValue,
        },
      });
    } else {
      const updateResult = await this.prisma.quizAttempt.updateMany({
        where: {
          id: attemptId,
          aiFeedback: { equals: Prisma.AnyNull },
        },
        data: {
          aiFeedback: finalFeedback as unknown as Prisma.InputJsonValue,
        },
      });

      if (updateResult.count === 0) {
        const freshAttempt = await this.prisma.quizAttempt.findUnique({
          where: { id: attemptId },
          select: { aiFeedback: true },
        });
        const parsedFresh = QuizAttemptAiFeedbackSchema.safeParse(freshAttempt?.aiFeedback);
        if (parsedFresh.success) {
          return parsedFresh.data;
        }
      }
    }

    return finalFeedback;
  }

  /**
   * Lấy danh sách các câu hỏi học sinh đã làm sai trong một attempt (không kèm isCorrect và explanation) để ôn tập.
   */
  async getWrongQuestions(userId: string, attemptId: string): Promise<PracticeWrongQuestionsResponseDto> {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        quiz: {
          select: {
            id: true,
            title: true,
            questions: {
              include: {
                answers: { orderBy: { displayOrder: 'asc' } },
              },
              orderBy: { displayOrder: 'asc' },
            },
          },
        },
        answers: true,
      },
    });

    if (!attempt) {
      throw new AppError(ErrorCodes.ATTEMPT_NOT_FOUND, 404, 'Lượt làm bài không tồn tại');
    }

    if (attempt.userId !== userId) {
      throw new AppError(ErrorCodes.FORBIDDEN, 403, 'Bạn không có quyền truy cập lượt làm bài này');
    }

    if (attempt.submittedAt === null) {
      throw new AppError(ErrorCodes.ATTEMPT_NOT_SUBMITTED, 400, 'Lượt làm bài chưa được nộp');
    }

    const userAnswersByQuestion = new Map<string, string[]>();
    for (const ans of attempt.answers) {
      const list = userAnswersByQuestion.get(ans.questionId) ?? [];
      list.push(ans.answerId);
      userAnswersByQuestion.set(ans.questionId, list);
    }

    const wrongQuestions = attempt.quiz.questions.filter((q) => {
      const selectedAnswerIds = userAnswersByQuestion.get(q.id) ?? [];
      const correctAnswers = q.answers.filter((a) => a.isCorrect).map((a) => a.id);
      let isUserCorrect = false;

      if (q.type === QuestionType.SINGLE_CHOICE || q.type === QuestionType.TRUE_FALSE) {
        isUserCorrect = selectedAnswerIds.length === 1 && correctAnswers.includes(selectedAnswerIds[0]!);
      } else if (q.type === QuestionType.MULTIPLE_CHOICE) {
        isUserCorrect =
          selectedAnswerIds.length === correctAnswers.length &&
          selectedAnswerIds.every((id) => correctAnswers.includes(id));
      }

      return !isUserCorrect;
    });

    return {
      attemptId: attempt.id,
      quizId: attempt.quiz.id,
      quizTitle: attempt.quiz.title,
      totalWrongQuestions: wrongQuestions.length,
      questions: wrongQuestions.map((q) => ({
        id: q.id,
        content: q.content,
        type: q.type as unknown as QuestionType,
        points: q.points,
        displayOrder: q.displayOrder,
        answers: q.answers.map((a) => ({
          id: a.id,
          content: a.content,
          displayOrder: a.displayOrder,
        })),
      })),
    };
  }

  /**
   * Chấm điểm bài làm ôn tập các câu sai. Trả về kết quả kèm lời giải chi tiết.
   */
  async gradePracticeWrong(
    userId: string,
    attemptId: string,
    dto: SubmitPracticeWrongDto,
  ): Promise<PracticeWrongResultDto> {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        quiz: {
          select: {
            id: true,
            title: true,
            questions: {
              include: {
                answers: { orderBy: { displayOrder: 'asc' } },
              },
              orderBy: { displayOrder: 'asc' },
            },
          },
        },
        answers: true,
      },
    });

    if (!attempt) {
      throw new AppError(ErrorCodes.ATTEMPT_NOT_FOUND, 404, 'Lượt làm bài không tồn tại');
    }

    if (attempt.userId !== userId) {
      throw new AppError(ErrorCodes.FORBIDDEN, 403, 'Bạn không có quyền truy cập lượt làm bài này');
    }

    if (attempt.submittedAt === null) {
      throw new AppError(ErrorCodes.ATTEMPT_NOT_SUBMITTED, 400, 'Lượt làm bài chưa được nộp');
    }

    // 1. Xác định danh sách các câu hỏi đã làm sai ở attempt gốc
    const initialAnswersByQuestion = new Map<string, string[]>();
    for (const ans of attempt.answers) {
      const list = initialAnswersByQuestion.get(ans.questionId) ?? [];
      list.push(ans.answerId);
      initialAnswersByQuestion.set(ans.questionId, list);
    }

    const wrongQuestions = attempt.quiz.questions.filter((q) => {
      const selected = initialAnswersByQuestion.get(q.id) ?? [];
      const correct = q.answers.filter((a) => a.isCorrect).map((a) => a.id);
      if (q.type === QuestionType.SINGLE_CHOICE || q.type === QuestionType.TRUE_FALSE) {
        return !(selected.length === 1 && correct.includes(selected[0]!));
      }
      if (q.type === QuestionType.MULTIPLE_CHOICE) {
        return !(selected.length === correct.length && selected.every((id) => correct.includes(id)));
      }
      return true;
    });

    // 2. Chấm điểm các câu trả lời học sinh nộp trong phiên ôn tập
    const submittedAnswersMap = new Map<string, string[]>();
    for (const ans of dto.answers) {
      submittedAnswersMap.set(ans.questionId, ans.answerIds);
    }

    let correctCount = 0;
    const reviewedQuestions = wrongQuestions.map((q) => {
      const selectedAnswerIds = submittedAnswersMap.get(q.id) ?? [];
      const correctAnswers = q.answers.filter((a) => a.isCorrect).map((a) => a.id);
      let isUserCorrect = false;

      if (q.type === QuestionType.SINGLE_CHOICE || q.type === QuestionType.TRUE_FALSE) {
        isUserCorrect = selectedAnswerIds.length === 1 && correctAnswers.includes(selectedAnswerIds[0]!);
      } else if (q.type === QuestionType.MULTIPLE_CHOICE) {
        isUserCorrect =
          selectedAnswerIds.length === correctAnswers.length &&
          selectedAnswerIds.every((id) => correctAnswers.includes(id));
      }

      if (isUserCorrect) {
        correctCount++;
      }

      return {
        id: q.id,
        content: q.content,
        type: q.type as unknown as QuestionType,
        points: q.points,
        explanation: q.explanation,
        displayOrder: q.displayOrder,
        answers: q.answers.map((a) => ({
          id: a.id,
          content: a.content,
          isCorrect: a.isCorrect,
          displayOrder: a.displayOrder,
        })),
        selectedAnswerIds,
        isUserCorrect,
      };
    });

    return {
      attemptId: attempt.id,
      totalQuestions: wrongQuestions.length,
      correctAnswers: correctCount,
      passed: wrongQuestions.length > 0 && correctCount === wrongQuestions.length,
      questions: reviewedQuestions,
    };
  }
}