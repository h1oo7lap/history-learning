import { Injectable, Optional, Inject, HttpStatus } from '@nestjs/common';
import {
  PublishStatus,
  QuestionType,
  PAGINATION,
  validateQuizQuestions,
  QuizAttemptAiFeedbackSchema,
} from '@history-learning/shared';
import type {
  CreateExamDto,
  UpdateExamDto,
  QuestionDto,
  SubmitQuizDto,
  QuizAttemptAiFeedbackDto,
  ExamPracticeWrongQuestionsResponseDto,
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
} from '../quizzes/quiz-ai-feedback.util';

const EXAM_INCLUDE = {
  questions: {
    include: { answers: { orderBy: { displayOrder: 'asc' as const } } },
    orderBy: { displayOrder: 'asc' as const },
  },
  grade: { select: { id: true, name: true, code: true } },
} as const;

const EXAM_LIST_SELECT = {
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
  _count: { select: { questions: true } },
} as const;

function isQuestionAnsweredCorrectly(
  type: string,
  correctIds: string[],
  selectedIds: string[],
): boolean {
  if (type === QuestionType.SINGLE_CHOICE || type === QuestionType.TRUE_FALSE) {
    return selectedIds.length === 1 && correctIds.includes(selectedIds[0]!);
  }
  if (type === QuestionType.MULTIPLE_CHOICE) {
    return (
      selectedIds.length === correctIds.length &&
      selectedIds.every((id) => correctIds.includes(id))
    );
  }
  return false;
}

@Injectable()
export class ExamsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly gamificationService?: GamificationService,
    @Optional() @Inject(AI_PROVIDER) private readonly aiProvider?: AiProvider,
    @Optional() private readonly aiQuotaService?: AiQuotaService,
  ) {}

  // =========================================================================
  // Admin methods
  // =========================================================================

  async adminFindAll(query: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: string;
    gradeId?: string;
  }) {
    const pageSize = Math.min(
      query.pageSize ?? PAGINATION.DEFAULT_PAGE_SIZE,
      PAGINATION.MAX_PAGE_SIZE,
    );
    const page = Math.max(query.page ?? 1, 1);
    const skip = (page - 1) * pageSize;

    const where = {
      ...(query.status && query.status !== '' ? { status: query.status as PublishStatus } : {}),
      ...(query.search
        ? { title: { contains: query.search, mode: 'insensitive' as const } }
        : {}),
      ...(query.gradeId ? { gradeId: query.gradeId } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.exam.findMany({
        where,
        select: EXAM_LIST_SELECT,
        orderBy: [{ createdAt: 'desc' }],
        skip,
        take: pageSize,
      }),
      this.prisma.exam.count({ where }),
    ]);

    return paginate(items, total, { page, pageSize });
  }

  async adminFindOne(id: string) {
    const exam = await this.prisma.exam.findUnique({ where: { id }, include: EXAM_INCLUDE });
    if (!exam) {
      throw new AppError(ErrorCodes.EXAM_NOT_FOUND, 404, 'Đề luyện thi không tồn tại');
    }
    return exam;
  }

  async adminCreate(dto: CreateExamDto) {
    if (dto.status === PublishStatus.PUBLISHED) {
      throw new AppError(
        ErrorCodes.EXAM_NO_QUESTIONS,
        422,
        'Đề luyện thi phải có ít nhất 1 câu hỏi hợp lệ để xuất bản',
      );
    }

    const grade = await this.prisma.grade.findUnique({ where: { id: dto.gradeId } });
    if (!grade) {
      throw new AppError(ErrorCodes.VALIDATION_ERROR, 404, 'Khối lớp không tồn tại');
    }

    return this.prisma.exam.create({
      data: {
        gradeId: dto.gradeId,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        timeLimit: dto.timeLimit ?? null,
        passScore: dto.passScore ?? 60,
        status: dto.status ?? PublishStatus.DRAFT,
      },
      include: EXAM_INCLUDE,
    });
  }

  async adminUpdate(id: string, dto: UpdateExamDto) {
    await this.ensureExists(id);

    if (dto.gradeId !== undefined) {
      const grade = await this.prisma.grade.findUnique({ where: { id: dto.gradeId } });
      if (!grade) {
        throw new AppError(ErrorCodes.VALIDATION_ERROR, 404, 'Khối lớp không tồn tại');
      }
    }

    if (dto.status === PublishStatus.PUBLISHED) {
      await this.validatePublish(id);
    }

    return this.prisma.exam.update({
      where: { id },
      data: {
        ...(dto.gradeId !== undefined && { gradeId: dto.gradeId }),
        ...(dto.title !== undefined && { title: dto.title.trim() }),
        ...(dto.description !== undefined && { description: dto.description?.trim() || null }),
        ...(dto.timeLimit !== undefined && { timeLimit: dto.timeLimit }),
        ...(dto.passScore !== undefined && { passScore: dto.passScore }),
        ...(dto.status !== undefined && { status: dto.status }),
      },
      include: EXAM_INCLUDE,
    });
  }

  async adminDelete(id: string) {
    await this.ensureExists(id);
    try {
      await this.prisma.$transaction(async (tx) => {
        const attemptCount = await tx.examAttempt.count({ where: { examId: id } });
        if (attemptCount > 0) {
          throw new AppError(
            ErrorCodes.EXAM_HAS_ATTEMPTS,
            409,
            'Không thể xóa đề luyện thi đã có lượt làm bài',
          );
        }
        await tx.exam.delete({ where: { id } });
      });
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === 'P2003') {
        throw new AppError(
          ErrorCodes.EXAM_HAS_ATTEMPTS,
          409,
          'Không thể xóa đề luyện thi đã có lượt làm bài',
        );
      }
      throw err;
    }
  }

  async adminPublish(id: string) {
    await this.ensureExists(id);
    await this.validatePublish(id);
    return this.prisma.exam.update({
      where: { id },
      data: { status: PublishStatus.PUBLISHED },
      include: EXAM_INCLUDE,
    });
  }

  async adminSetQuestions(examId: string, questions: QuestionDto[]) {
    await this.ensureExists(examId);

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
        const attemptCount = await tx.examAttempt.count({ where: { examId } });
        if (attemptCount > 0) {
          throw new AppError(
            ErrorCodes.EXAM_HAS_ATTEMPTS,
            409,
            'Không thể thay đổi câu hỏi của đề luyện thi đã có lượt làm bài',
          );
        }

        await tx.examQuestion.deleteMany({ where: { examId } });
        for (let qi = 0; qi < questions.length; qi++) {
          const q = questions[qi]!;
          await tx.examQuestion.create({
            data: {
              examId,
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
        return tx.exam.findUnique({ where: { id: examId }, include: EXAM_INCLUDE });
      });
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === 'P2003') {
        throw new AppError(
          ErrorCodes.EXAM_HAS_ATTEMPTS,
          409,
          'Không thể thay đổi câu hỏi của đề luyện thi đã có lượt làm bài',
        );
      }
      throw err;
    }
  }

  private async validatePublish(examId: string) {
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      include: {
        questions: {
          include: { answers: true },
          orderBy: { displayOrder: 'asc' },
        },
      },
    });
    if (!exam) {
      throw new AppError(ErrorCodes.EXAM_NOT_FOUND, 404, 'Đề luyện thi không tồn tại');
    }

    if (exam.questions.length < 1) {
      throw new AppError(
        ErrorCodes.EXAM_NO_QUESTIONS,
        422,
        'Đề luyện thi phải có ít nhất 1 câu hỏi để xuất bản',
      );
    }

    const qValidation = validateQuizQuestions(
      exam.questions.map((q) => ({
        content: q.content,
        type: q.type,
        points: q.points,
        explanation: q.explanation,
        displayOrder: q.displayOrder,
        answers: q.answers.map((a) => ({
          content: a.content,
          isCorrect: a.isCorrect,
          displayOrder: a.displayOrder,
        })),
      })),
    );
    if (!qValidation.success) {
      throw new AppError(
        ErrorCodes.PUBLISH_VALIDATION_FAILED,
        422,
        `Dữ liệu câu hỏi không hợp lệ: ${qValidation.errors.join('; ')}`,
      );
    }
  }

  private async ensureExists(id: string) {
    const exists = await this.prisma.exam.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) {
      throw new AppError(ErrorCodes.EXAM_NOT_FOUND, 404, 'Đề luyện thi không tồn tại');
    }
  }

  // =========================================================================
  // Student Exam Methods
  // =========================================================================

  async findStudentExams(userId: string, queryGradeId?: string) {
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

    const exams = await this.prisma.exam.findMany({
      where: {
        status: PublishStatus.PUBLISHED,
        ...(effectiveGradeId ? { gradeId: effectiveGradeId } : {}),
      },
      select: {
        id: true,
        gradeId: true,
        title: true,
        description: true,
        timeLimit: true,
        passScore: true,
        createdAt: true,
        grade: { select: { id: true, name: true, code: true } },
        _count: { select: { questions: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (exams.length === 0) {
      return [];
    }

    const examIds = exams.map((e) => e.id);
    const attempts = await this.prisma.examAttempt.findMany({
      where: { userId, examId: { in: examIds }, submittedAt: { not: null } },
      orderBy: { submittedAt: 'desc' },
      select: { id: true, examId: true, score: true, totalScore: true, passed: true, submittedAt: true },
    });
    const latestAttemptMap = new Map<string, (typeof attempts)[0]>();
    for (const att of attempts) {
      if (!latestAttemptMap.has(att.examId)) {
        latestAttemptMap.set(att.examId, att);
      }
    }

    return exams.map((e) => {
      const latest = latestAttemptMap.get(e.id);
      const score = latest?.score ?? 0;
      const totalScore = latest?.totalScore ?? 0;
      return {
        id: e.id,
        title: e.title,
        description: e.description,
        timeLimit: e.timeLimit,
        passScore: e.passScore,
        questionCount: e._count.questions,
        gradeId: e.gradeId,
        grade: e.grade,
        status: latest ? ('DONE' as const) : ('AVAILABLE' as const),
        lastAttempt: latest
          ? {
              id: latest.id,
              score,
              totalScore,
              percentage: totalScore > 0 ? Math.round((score / totalScore) * 100) : 0,
              passed: latest.passed ?? false,
              submittedAt: latest.submittedAt?.toISOString() ?? '',
            }
          : null,
      };
    });
  }

  async findStudentOne(userId: string, examId: string) {
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      select: {
        id: true,
        gradeId: true,
        title: true,
        description: true,
        timeLimit: true,
        passScore: true,
        status: true,
        grade: { select: { id: true, name: true, code: true } },
        _count: { select: { questions: true } },
      },
    });

    if (!exam || exam.status !== PublishStatus.PUBLISHED) {
      throw new AppError(
        ErrorCodes.EXAM_NOT_FOUND,
        404,
        'Đề luyện thi không tồn tại hoặc chưa xuất bản',
      );
    }

    const latest = await this.prisma.examAttempt.findFirst({
      where: { userId, examId, submittedAt: { not: null } },
      orderBy: { submittedAt: 'desc' },
      select: { id: true, score: true, totalScore: true, passed: true, submittedAt: true },
    });

    const score = latest?.score ?? 0;
    const totalScore = latest?.totalScore ?? 0;

    return {
      id: exam.id,
      title: exam.title,
      description: exam.description,
      timeLimit: exam.timeLimit,
      passScore: exam.passScore,
      questionCount: exam._count.questions,
      gradeId: exam.gradeId,
      grade: exam.grade,
      status: latest ? ('DONE' as const) : ('AVAILABLE' as const),
      lastAttempt: latest
        ? {
            id: latest.id,
            score,
            totalScore,
            percentage: totalScore > 0 ? Math.round((score / totalScore) * 100) : 0,
            passed: latest.passed ?? false,
            submittedAt: latest.submittedAt?.toISOString() ?? '',
          }
        : null,
    };
  }

  async startExam(userId: string, examId: string) {
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      include: {
        questions: {
          include: { answers: { orderBy: { displayOrder: 'asc' } } },
          orderBy: { displayOrder: 'asc' },
        },
      },
    });

    if (!exam || exam.status !== PublishStatus.PUBLISHED) {
      throw new AppError(
        ErrorCodes.EXAM_NOT_PUBLISHED,
        400,
        'Đề luyện thi không tồn tại hoặc chưa xuất bản',
      );
    }

    const serverTime = new Date();
    const openAttempt = await this.prisma.examAttempt.findFirst({
      where: { userId, examId, submittedAt: null },
      orderBy: { startedAt: 'desc' },
    });

    let attempt = openAttempt;
    let isExpired = false;

    if (attempt && exam.timeLimit) {
      const expiresAt = new Date(attempt.startedAt.getTime() + exam.timeLimit * 1000);
      if (serverTime > expiresAt) {
        isExpired = true;
      }
    }

    if (!attempt || isExpired) {
      if (attempt && isExpired) {
        await this.prisma.examAttempt.update({
          where: { id: attempt.id },
          data: {
            submittedAt: serverTime,
            score: 0,
            totalScore: exam.questions.reduce((acc, q) => acc + q.points, 0),
            correctAnswers: 0,
            totalQuestions: exam.questions.length,
            passed: false,
          },
        });
      }

      attempt = await this.prisma.examAttempt.create({
        data: {
          userId,
          examId,
          startedAt: serverTime,
        },
      });
    }

    const expiresAt = exam.timeLimit
      ? new Date(attempt.startedAt.getTime() + exam.timeLimit * 1000)
      : null;

    return {
      attemptId: attempt.id,
      startedAt: attempt.startedAt,
      expiresAt,
      serverTime,
      timeLimit: exam.timeLimit,
      questions: exam.questions.map((q) => ({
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

  async submitExam(userId: string, examId: string, dto: SubmitQuizDto) {
    const seenQuestionIds = new Set<string>();
    for (const ans of dto.answers) {
      if (seenQuestionIds.has(ans.questionId)) {
        throw new AppError(
          ErrorCodes.VALIDATION_ERROR,
          400,
          'Không được có câu hỏi trùng lặp trong danh sách trả lời',
        );
      }
      seenQuestionIds.add(ans.questionId);

      const seenAnswerIds = new Set<string>();
      for (const aId of ans.answerIds) {
        if (seenAnswerIds.has(aId)) {
          throw new AppError(
            ErrorCodes.VALIDATION_ERROR,
            400,
            'Không được có đáp án trùng lặp trong một câu',
          );
        }
        seenAnswerIds.add(aId);
      }
    }

    return await this.prisma.$transaction(async (tx) => {
      const attempt = await tx.examAttempt.findUnique({
        where: { id: dto.attemptId },
        include: { exam: true },
      });

      if (!attempt || attempt.userId !== userId || attempt.examId !== examId) {
        throw new AppError(ErrorCodes.ATTEMPT_NOT_FOUND, 404, 'Lượt làm bài không tồn tại');
      }

      if (attempt.exam.status !== PublishStatus.PUBLISHED) {
        throw new AppError(
          ErrorCodes.EXAM_NOT_PUBLISHED,
          400,
          'Đề luyện thi không tồn tại hoặc chưa xuất bản',
        );
      }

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

      const now = new Date();

      if (attempt.exam.timeLimit) {
        const maxAllowedMs = attempt.startedAt.getTime() + (attempt.exam.timeLimit + 10) * 1000;
        if (now.getTime() > maxAllowedMs) {
          throw new AppError(ErrorCodes.EXAM_TIME_EXPIRED, 400, 'Thời gian làm bài đã kết thúc');
        }
      }

      const grading = await this.gradeSubmission(tx, examId, attempt.exam.passScore, dto.answers);

      const updateRes = await tx.examAttempt.updateMany({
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

      if (updateRes.count === 0) {
        const alreadySubmitted = await tx.examAttempt.findUniqueOrThrow({
          where: { id: dto.attemptId },
        });
        return {
          attemptId: alreadySubmitted.id,
          score: alreadySubmitted.score!,
          totalScore: alreadySubmitted.totalScore!,
          correctAnswers: alreadySubmitted.correctAnswers!,
          totalQuestions: alreadySubmitted.totalQuestions!,
          passed: alreadySubmitted.passed!,
          submittedAt: alreadySubmitted.submittedAt!,
        };
      }

      let reward = null;
      if (this.gamificationService) {
        reward = await this.gamificationService.awardQuizReward(
          tx,
          userId,
          examId,
          grading.passed,
        );
      }

      if (grading.attemptAnswersToInsert.length > 0) {
        await tx.examAttemptAnswer.createMany({
          data: grading.attemptAnswersToInsert.map((a) => ({
            attemptId: dto.attemptId,
            questionId: a.questionId,
            answerId: a.answerId,
            isCorrect: a.isCorrect,
          })),
        });
      }

      return {
        attemptId: attempt.id,
        score: grading.score,
        totalScore: grading.totalScore,
        correctAnswers: grading.correctAnswers,
        totalQuestions: grading.totalQuestions,
        passed: grading.passed,
        submittedAt: now,
        ...(reward ? { reward } : {}),
      };
    });
  }

  private async gradeSubmission(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    examId: string,
    passScore: number,
    answers: SubmitQuizDto['answers'],
  ) {
    const questions = await tx.examQuestion.findMany({
      where: { examId },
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

    for (const ans of answers) {
      if (!questionMap.has(ans.questionId)) {
        throw new AppError(
          ErrorCodes.VALIDATION_ERROR,
          400,
          `Câu hỏi ${ans.questionId} không thuộc đề thi`,
        );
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
    const attemptAnswersToInsert: { questionId: string; answerId: string; isCorrect: boolean }[] =
      [];

    for (const q of questions) {
      const selected = submittedAnswersMap.get(q.id);
      if (!selected || selected.length === 0) {
        continue;
      }

      for (const aId of selected) {
        attemptAnswersToInsert.push({
          questionId: q.id,
          answerId: aId,
          isCorrect: answerIsCorrectMap.get(aId) ?? false,
        });
      }

      const correctIds = q.answers.filter((a) => a.isCorrect).map((a) => a.id);
      if (isQuestionAnsweredCorrectly(q.type, correctIds, selected)) {
        score += q.points;
        correctAnswers += 1;
      }
    }

    const percentage = totalScore > 0 ? (score / totalScore) * 100 : 0;
    const passed = percentage >= passScore;

    return {
      score,
      totalScore,
      correctAnswers,
      totalQuestions,
      passed,
      attemptAnswersToInsert,
    };
  }

  async getAttemptReview(userId: string, attemptId: string) {
    const attempt = await this.prisma.examAttempt.findUnique({
      where: { id: attemptId },
      include: {
        exam: {
          include: {
            grade: { select: { id: true, name: true, code: true } },
            questions: {
              include: { answers: { orderBy: { displayOrder: 'asc' } } },
              orderBy: { displayOrder: 'asc' },
            },
          },
        },
        answers: true,
      },
    });

    if (!attempt || attempt.userId !== userId) {
      throw new AppError(ErrorCodes.ATTEMPT_NOT_FOUND, 404, 'Lượt làm bài không tồn tại');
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

    const reviewQuestions = attempt.exam.questions.map((q) => {
      const selectedAnswerIds = userAnswersByQuestion.get(q.id) ?? [];
      const correctIds = q.answers.filter((a) => a.isCorrect).map((a) => a.id);
      const isUserCorrect = isQuestionAnsweredCorrectly(q.type, correctIds, selectedAnswerIds);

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
        examId: attempt.examId,
        score: attempt.score ?? 0,
        totalScore: attempt.totalScore ?? 0,
        correctAnswers: attempt.correctAnswers ?? 0,
        totalQuestions: attempt.totalQuestions ?? 0,
        passed: attempt.passed ?? false,
        startedAt: attempt.startedAt,
        submittedAt: attempt.submittedAt,
        aiFeedback: (attempt.aiFeedback as unknown as QuizAttemptAiFeedbackDto) ?? null,
      },
      exam: {
        id: attempt.exam.id,
        title: attempt.exam.title,
        passScore: attempt.exam.passScore,
        timeLimit: attempt.exam.timeLimit,
        grade: attempt.exam.grade,
      },
      questions: reviewQuestions,
    };
  }

  async getOrGenerateAiFeedback(
    userId: string,
    attemptId: string,
  ): Promise<QuizAttemptAiFeedbackDto> {
    const attempt = await this.prisma.examAttempt.findUnique({
      where: { id: attemptId },
      include: {
        exam: {
          include: {
            grade: { select: { id: true, name: true, code: true } },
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
      throw new AppError(
        ErrorCodes.ATTEMPT_NOT_FOUND,
        HttpStatus.NOT_FOUND,
        'Lượt làm bài không tồn tại',
      );
    }

    if (attempt.userId !== userId) {
      throw new AppError(
        ErrorCodes.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        'Bạn không có quyền truy cập lượt làm bài này',
      );
    }

    if (attempt.submittedAt === null) {
      throw new AppError(
        ErrorCodes.ATTEMPT_NOT_SUBMITTED,
        HttpStatus.BAD_REQUEST,
        'Lượt làm bài chưa được nộp',
      );
    }

    let isCorruptedFeedback = false;
    if (attempt.aiFeedback) {
      const parsed = QuizAttemptAiFeedbackSchema.safeParse(attempt.aiFeedback);
      if (parsed.success) {
        return parsed.data;
      }
      isCorruptedFeedback = true;
    }

    const totalQuestions = attempt.totalQuestions ?? attempt.exam.questions.length;
    const correctAnswers = attempt.correctAnswers ?? 0;
    const totalScore = attempt.totalScore ?? 0;
    const score = attempt.score ?? 0;
    const isPerfect =
      (totalScore > 0 && score === totalScore) ||
      (totalQuestions > 0 && correctAnswers === totalQuestions);

    if (isPerfect) {
      return {
        strengths:
          'Xuất sắc! Em đã trả lời chính xác tất cả các câu hỏi và nắm rất vững kiến thức đề luyện thi.',
        weaknesses: 'Không có điểm nào cần củng cố ở bài thi này.',
        recommendations: [],
        generatedAt: new Date().toISOString(),
      };
    }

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

    const userAnswersByQuestion = new Map<string, string[]>();
    for (const ans of attempt.answers) {
      const list = userAnswersByQuestion.get(ans.questionId) ?? [];
      list.push(ans.answerId);
      userAnswersByQuestion.set(ans.questionId, list);
    }

    const wrongQuestions: WrongQuestionDetail[] = [];
    for (const q of attempt.exam.questions) {
      const selectedAnswerIds = userAnswersByQuestion.get(q.id) ?? [];
      const correctAnswersList = q.answers.filter((a) => a.isCorrect);
      const correctAnswerIds = correctAnswersList.map((a) => a.id);
      if (!isQuestionAnsweredCorrectly(q.type, correctAnswerIds, selectedAnswerIds)) {
        wrongQuestions.push({
          displayOrder: q.displayOrder,
          content: q.content,
          studentSelectedAnswers: q.answers
            .filter((a) => selectedAnswerIds.includes(a.id))
            .map((a) => a.content),
          correctAnswers: correctAnswersList.map((a) => a.content),
          explanation: q.explanation,
        });
      }
    }

    const gradeLessons = await this.prisma.lesson.findMany({
      where: {
        gradeId: attempt.exam.gradeId,
        status: PublishStatus.PUBLISHED,
      },
      select: { slug: true, title: true },
      orderBy: { displayOrder: 'asc' },
      take: 30,
    });
    const availableLessons: AvailableLessonDetail[] = gradeLessons.map((l) => ({
      slug: l.slug,
      title: l.title,
    }));
    const lessonMap = new Map(availableLessons.map((l) => [l.slug, l.title]));

    const systemPrompt = buildQuizAiFeedbackSystemPrompt(attempt.exam.grade?.name);
    const userMessage = buildQuizAiFeedbackUserMessage({
      gradeName: attempt.exam.grade?.name,
      totalQuestions,
      correctAnswers,
      wrongQuestions,
      availableLessons,
    });

    let rawResponse: string;
    try {
      rawResponse = await this.aiProvider.chat({
        systemPrompt,
        userMessage,
      });
    } catch (err: unknown) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        ErrorCodes.AI_BUSY,
        HttpStatus.SERVICE_UNAVAILABLE,
        'Trợ lý AI đang bận, vui lòng thử lại sau ít phút.',
      );
    }

    let parsedAi = cleanAndParseQuizAiFeedbackJson(rawResponse);
    if (!parsedAi) {
      try {
        const retryUserMessage = `${userMessage}\n\nLƯU Ý QUAN TRỌNG: Lần phản hồi trước không đúng chuẩn JSON. Bạn bắt buộc CHỈ trả về duy nhất chuỗi JSON hợp lệ theo đúng cấu trúc yêu cầu, không thêm văn bản nào khác.`;
        const retryResponse = await this.aiProvider.chat({
          systemPrompt,
          userMessage: retryUserMessage,
        });
        parsedAi = cleanAndParseQuizAiFeedbackJson(retryResponse);
      } catch (err: unknown) {
        if (err instanceof AppError) throw err;
        throw new AppError(
          ErrorCodes.AI_BUSY,
          HttpStatus.SERVICE_UNAVAILABLE,
          'Trợ lý AI đang bận, vui lòng thử lại sau ít phút.',
        );
      }
    }

    if (!parsedAi) {
      throw new AppError(
        ErrorCodes.AI_BUSY,
        HttpStatus.SERVICE_UNAVAILABLE,
        'Trợ lý AI đang bận hoặc phản hồi chưa đúng định dạng. Vui lòng thử lại sau ít phút.',
      );
    }

    if (this.aiQuotaService) {
      this.aiQuotaService.consumeQuota('quiz_feedback', userId);
    }

    const validRecommendations = parsedAi.recommendations
      .filter((rec) => lessonMap.has(rec.lessonSlug))
      .map((rec) => ({
        lessonSlug: rec.lessonSlug,
        lessonTitle: lessonMap.get(rec.lessonSlug)!,
        reason: rec.reason,
      }));

    const feedback: QuizAttemptAiFeedbackDto = {
      strengths: parsedAi.strengths,
      weaknesses: parsedAi.weaknesses,
      recommendations: validRecommendations,
      generatedAt: new Date().toISOString(),
    };

    if (isCorruptedFeedback) {
      await this.prisma.examAttempt.update({
        where: { id: attemptId },
        data: { aiFeedback: feedback as unknown as Prisma.InputJsonValue },
      });
    } else {
      const updateResult = await this.prisma.examAttempt.updateMany({
        where: { id: attemptId, aiFeedback: { equals: Prisma.DbNull } },
        data: { aiFeedback: feedback as unknown as Prisma.InputJsonValue },
      });
      if (updateResult.count === 0) {
        const refreshed = await this.prisma.examAttempt.findUnique({
          where: { id: attemptId },
          select: { aiFeedback: true },
        });
        const existingParsed = QuizAttemptAiFeedbackSchema.safeParse(refreshed?.aiFeedback);
        if (existingParsed.success) {
          return existingParsed.data;
        }
      }
    }

    return feedback;
  }

  async getWrongQuestions(
    userId: string,
    attemptId: string,
  ): Promise<ExamPracticeWrongQuestionsResponseDto> {
    const attempt = await this.prisma.examAttempt.findUnique({
      where: { id: attemptId },
      include: {
        exam: {
          select: {
            id: true,
            title: true,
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
      throw new AppError(ErrorCodes.ATTEMPT_NOT_FOUND, 404, 'Lượt làm bài không tồn tại');
    }
    if (attempt.userId !== userId) {
      throw new AppError(
        ErrorCodes.FORBIDDEN,
        403,
        'Bạn không có quyền truy cập lượt làm bài này',
      );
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

    const wrongQuestions = attempt.exam.questions.filter((q) => {
      const selectedAnswerIds = userAnswersByQuestion.get(q.id) ?? [];
      const correctIds = q.answers.filter((a) => a.isCorrect).map((a) => a.id);
      return !isQuestionAnsweredCorrectly(q.type, correctIds, selectedAnswerIds);
    });

    return {
      attemptId: attempt.id,
      examId: attempt.exam.id,
      examTitle: attempt.exam.title,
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

  async gradePracticeWrong(
    userId: string,
    attemptId: string,
    dto: SubmitPracticeWrongDto,
  ): Promise<PracticeWrongResultDto> {
    const attempt = await this.prisma.examAttempt.findUnique({
      where: { id: attemptId },
      include: {
        exam: {
          select: {
            id: true,
            title: true,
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
      throw new AppError(ErrorCodes.ATTEMPT_NOT_FOUND, 404, 'Lượt làm bài không tồn tại');
    }
    if (attempt.userId !== userId) {
      throw new AppError(
        ErrorCodes.FORBIDDEN,
        403,
        'Bạn không có quyền truy cập lượt làm bài này',
      );
    }
    if (attempt.submittedAt === null) {
      throw new AppError(ErrorCodes.ATTEMPT_NOT_SUBMITTED, 400, 'Lượt làm bài chưa được nộp');
    }

    const initialAnswersByQuestion = new Map<string, string[]>();
    for (const ans of attempt.answers) {
      const list = initialAnswersByQuestion.get(ans.questionId) ?? [];
      list.push(ans.answerId);
      initialAnswersByQuestion.set(ans.questionId, list);
    }

    const wrongQuestions = attempt.exam.questions.filter((q) => {
      const selected = initialAnswersByQuestion.get(q.id) ?? [];
      const correct = q.answers.filter((a) => a.isCorrect).map((a) => a.id);
      return !isQuestionAnsweredCorrectly(q.type, correct, selected);
    });

    const submittedAnswersMap = new Map<string, string[]>();
    for (const ans of dto.answers) {
      submittedAnswersMap.set(ans.questionId, ans.answerIds);
    }

    let correctCount = 0;
    const reviewedQuestions = wrongQuestions.map((q) => {
      const selectedAnswerIds = submittedAnswersMap.get(q.id) ?? [];
      const correctIds = q.answers.filter((a) => a.isCorrect).map((a) => a.id);
      const isUserCorrect = isQuestionAnsweredCorrectly(q.type, correctIds, selectedAnswerIds);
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
