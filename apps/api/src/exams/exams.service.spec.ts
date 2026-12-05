import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PublishStatus, QuestionType } from '@history-learning/shared';
import { ExamsService } from './exams.service';
import { ErrorCodes } from '../common/errors/error-codes';

function createMockPrisma() {
  const mock: any = {
    grade: { findUnique: vi.fn() },
    user: { findUnique: vi.fn() },
    lesson: { findMany: vi.fn() },
    exam: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    examQuestion: {
      findMany: vi.fn(),
      create: vi.fn(),
      deleteMany: vi.fn(),
    },
    examAttempt: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    examAttemptAnswer: {
      createMany: vi.fn(),
    },
    $transaction: vi.fn(),
  };
  mock.$transaction.mockImplementation(async (cb: any) => cb(mock));
  return mock;
}

describe('ExamsService', () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let gamification: { awardQuizReward: ReturnType<typeof vi.fn> };
  let service: ExamsService;

  beforeEach(() => {
    prisma = createMockPrisma();
    gamification = {
      awardQuizReward: vi.fn().mockResolvedValue({ expGained: 40, levelUp: false }),
    };
    service = new ExamsService(prisma, gamification as any);
  });

  describe('adminCreate', () => {
    it('creates a draft exam', async () => {
      prisma.grade.findUnique.mockResolvedValue({ id: 'g-9' });
      prisma.exam.create.mockResolvedValue({ id: 'e-1', title: 'Đề lớp 9', status: PublishStatus.DRAFT });

      const res = await service.adminCreate({
        gradeId: 'g-9',
        title: 'Đề lớp 9',
        timeLimit: 3000,
        passScore: 60,
        status: PublishStatus.DRAFT,
      });

      expect(res.id).toBe('e-1');
      expect(prisma.exam.create).toHaveBeenCalled();
    });

    it('throws 422 EXAM_NO_QUESTIONS when creating with PUBLISHED status', async () => {
      await expect(
        service.adminCreate({
          gradeId: 'g-9',
          title: 'Đề lớp 9',
          status: PublishStatus.PUBLISHED,
        }),
      ).rejects.toMatchObject({ status: 422, code: ErrorCodes.EXAM_NO_QUESTIONS });
    });
  });

  describe('adminSetQuestions & adminPublish & adminDelete', () => {
    it('throws 409 EXAM_HAS_ATTEMPTS when replacing questions of an exam with attempts', async () => {
      prisma.exam.findUnique.mockResolvedValue({ id: 'e-1' });
      prisma.examAttempt.count.mockResolvedValue(2);

      await expect(
        service.adminSetQuestions('e-1', [
          {
            content: 'Câu 1?',
            type: QuestionType.SINGLE_CHOICE,
            points: 1,
            displayOrder: 1,
            answers: [
              { content: 'A', isCorrect: true, displayOrder: 1 },
              { content: 'B', isCorrect: false, displayOrder: 2 },
            ],
          },
        ]),
      ).rejects.toMatchObject({ status: 409, code: ErrorCodes.EXAM_HAS_ATTEMPTS });
    });

    it('throws 422 EXAM_NO_QUESTIONS when publishing an exam without questions', async () => {
      prisma.exam.findUnique
        .mockResolvedValueOnce({ id: 'e-1' })
        .mockResolvedValueOnce({ id: 'e-1', questions: [] });

      await expect(service.adminPublish('e-1')).rejects.toMatchObject({
        status: 422,
        code: ErrorCodes.EXAM_NO_QUESTIONS,
      });
    });

    it('throws 409 EXAM_HAS_ATTEMPTS when deleting an exam with attempts', async () => {
      prisma.exam.findUnique.mockResolvedValue({ id: 'e-1' });
      prisma.examAttempt.count.mockResolvedValue(1);

      await expect(service.adminDelete('e-1')).rejects.toMatchObject({
        status: 409,
        code: ErrorCodes.EXAM_HAS_ATTEMPTS,
      });
    });
  });

  describe('findStudentExams & findStudentOne', () => {
    it('returns AVAILABLE and DONE exams for student', async () => {
      prisma.user.findUnique.mockResolvedValue({ gradeId: 'g-9' });
      prisma.exam.findMany.mockResolvedValue([
        {
          id: 'e-1',
          gradeId: 'g-9',
          title: 'Đề 1',
          description: null,
          timeLimit: 3000,
          passScore: 60,
          createdAt: new Date(),
          grade: { id: 'g-9', name: 'Lớp 9', code: 'GRADE_9' },
          _count: { questions: 50 },
        },
        {
          id: 'e-2',
          gradeId: 'g-9',
          title: 'Đề 2',
          description: null,
          timeLimit: 3000,
          passScore: 60,
          createdAt: new Date(),
          grade: { id: 'g-9', name: 'Lớp 9', code: 'GRADE_9' },
          _count: { questions: 50 },
        },
      ]);
      prisma.examAttempt.findMany.mockResolvedValue([
        { examId: 'e-1', score: 40, totalScore: 50, passed: true, submittedAt: new Date() },
      ]);

      const res = await service.findStudentExams('u-1');
      expect(res).toHaveLength(2);
      expect(res[0]!.status).toBe('DONE');
      expect(res[1]!.status).toBe('AVAILABLE');
    });

    it('findStudentOne returns published exam regardless of user grade', async () => {
      prisma.exam.findUnique.mockResolvedValue({
        id: 'e-12',
        gradeId: 'g-12',
        title: 'Đề lớp 12',
        description: null,
        timeLimit: 3000,
        passScore: 60,
        status: PublishStatus.PUBLISHED,
        grade: { id: 'g-12', name: 'Lớp 12', code: 'GRADE_12' },
        _count: { questions: 50 },
      });
      prisma.examAttempt.findFirst.mockResolvedValue(null);

      const res = await service.findStudentOne('u-grade9', 'e-12');
      expect(res.id).toBe('e-12');
      expect(res.status).toBe('AVAILABLE');
    });

    it('findStudentOne throws 404 when exam is not published', async () => {
      prisma.exam.findUnique.mockResolvedValue({
        id: 'e-draft',
        status: PublishStatus.DRAFT,
      });

      await expect(service.findStudentOne('u-1', 'e-draft')).rejects.toMatchObject({
        status: 404,
        code: ErrorCodes.EXAM_NOT_FOUND,
      });
    });
  });

  describe('startExam & submitExam & getAttemptReview', () => {
    it('startExam creates attempt and strips isCorrect/explanation', async () => {
      prisma.exam.findUnique.mockResolvedValue({
        id: 'e-1',
        status: PublishStatus.PUBLISHED,
        timeLimit: 3000,
        questions: [
          {
            id: 'q-1',
            content: 'Câu 1?',
            type: QuestionType.SINGLE_CHOICE,
            points: 1,
            explanation: 'Giải thích bí mật',
            displayOrder: 1,
            answers: [
              { id: 'a-1', content: 'Đúng', isCorrect: true, displayOrder: 1 },
              { id: 'a-2', content: 'Sai', isCorrect: false, displayOrder: 2 },
            ],
          },
        ],
      });
      prisma.examAttempt.findFirst.mockResolvedValue(null);
      prisma.examAttempt.create.mockResolvedValue({
        id: 'att-1',
        startedAt: new Date(),
      });

      const res = await service.startExam('u-1', 'e-1');
      expect(res.attemptId).toBe('att-1');
      expect(res.questions[0]).not.toHaveProperty('explanation');
      expect(res.questions[0]!.answers[0]).not.toHaveProperty('isCorrect');
    });

    it('submitExam grades answers, locks attempt, and awards gamification', async () => {
      const now = new Date();
      prisma.examAttempt.findUnique.mockResolvedValue({
        id: 'att-1',
        userId: 'u-1',
        examId: 'e-1',
        startedAt: now,
        submittedAt: null,
        exam: { id: 'e-1', status: PublishStatus.PUBLISHED, timeLimit: 3000, passScore: 60 },
      });
      prisma.examQuestion.findMany.mockResolvedValue([
        {
          id: 'q-1',
          type: QuestionType.SINGLE_CHOICE,
          points: 2,
          answers: [
            { id: 'a-1', isCorrect: true },
            { id: 'a-2', isCorrect: false },
          ],
        },
      ]);
      prisma.examAttempt.updateMany.mockResolvedValue({ count: 1 });
      prisma.examAttemptAnswer.createMany.mockResolvedValue({ count: 1 });

      const res = await service.submitExam('u-1', 'e-1', {
        attemptId: 'att-1',
        answers: [{ questionId: 'q-1', answerIds: ['a-1'] }],
      });

      expect(res.score).toBe(2);
      expect(res.totalScore).toBe(2);
      expect(res.passed).toBe(true);
      expect(gamification.awardQuizReward).toHaveBeenCalledWith(prisma, 'u-1', 'e-1', true);
    });

    it('getAttemptReview throws 400 when attempt is not yet submitted', async () => {
      prisma.examAttempt.findUnique.mockResolvedValue({
        id: 'att-1',
        userId: 'u-1',
        submittedAt: null,
        exam: { grade: {}, questions: [] },
        answers: [],
      });

      await expect(service.getAttemptReview('u-1', 'att-1')).rejects.toMatchObject({
        status: 400,
        code: ErrorCodes.ATTEMPT_NOT_SUBMITTED,
      });
    });
  });
});
