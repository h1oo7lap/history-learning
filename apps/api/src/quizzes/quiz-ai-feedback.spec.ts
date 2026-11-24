import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { QuestionType } from '@history-learning/shared';
import { QuizzesService } from './quizzes.service';
import { FakeAiProvider } from '../ai/fake-ai.provider';
import { AiQuotaService } from '../ai/ai-quota.service';
import { ErrorCodes } from '../common/errors/error-codes';

function createMockPrisma() {
  return {
    quiz: {
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
    quizAttempt: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  };
}

describe('Quiz AI Feedback Service (Unit)', () => {
  let quizzesService: QuizzesService;
  let mockPrisma: any;
  let fakeAi: FakeAiProvider;
  let quotaService: AiQuotaService;
  let mockConfig: any;

  const validAiResponseJson = JSON.stringify({
    strengths: 'Em đã nắm vững người lãnh đạo cuộc khởi nghĩa Lam Sơn.',
    weaknesses: 'Em còn nhầm lẫn mốc thời gian diễn ra Hội thề Lũng Nhai.',
    recommendations: [
      {
        lessonSlug: 'khoi-nghia-lam-son',
        reason: 'Cần ôn lại bối cảnh và mốc thời gian năm 1416.',
      },
      {
        lessonSlug: 'bai-hoc-la-bi-bip',
        reason: 'Slug này không có trong danh sách quiz.',
      },
    ],
  });

  const baseAttempt = {
    id: 'attempt-101',
    userId: 'student-1',
    quizId: 'quiz-202',
    startedAt: new Date('2026-11-23T10:00:00Z'),
    submittedAt: new Date('2026-11-23T10:15:00Z'),
    score: 1,
    totalScore: 2,
    correctAnswers: 1,
    totalQuestions: 2,
    passed: false,
    aiFeedback: null,
    quiz: {
      id: 'quiz-202',
      title: 'Khởi nghĩa Lam Sơn',
      passScore: 60,
      timeLimit: 900,
      grade: { id: 'g-7', name: 'Lớp 7', code: 'LOP_7' },
      lessons: [
        {
          lesson: {
            id: 'l-1',
            title: 'Bài 1: Khởi nghĩa Lam Sơn toàn thắng',
            slug: 'khoi-nghia-lam-son',
          },
        },
      ],
      questions: [
        {
          id: 'q-1',
          content: 'Ai là người lãnh đạo cuộc khởi nghĩa Lam Sơn?',
          type: QuestionType.SINGLE_CHOICE,
          points: 1,
          displayOrder: 1,
          explanation: 'Lê Lợi dựng cờ khởi nghĩa Lam Sơn năm 1418.',
          answers: [
            { id: 'ans-1', content: 'Lê Lợi', isCorrect: true },
            { id: 'ans-2', content: 'Nguyễn Trãi', isCorrect: false },
          ],
        },
        {
          id: 'q-2',
          content: 'Hội thề Lũng Nhai diễn ra vào năm nào?',
          type: QuestionType.SINGLE_CHOICE,
          points: 1,
          displayOrder: 2,
          explanation: 'Hội thề Lũng Nhai diễn ra năm 1416 tại Thanh Hóa.',
          answers: [
            { id: 'ans-3', content: '1416', isCorrect: true },
            { id: 'ans-4', content: '1427', isCorrect: false },
          ],
        },
      ],
    },
    answers: [
      { questionId: 'q-1', answerId: 'ans-1', isCorrect: true },
      { questionId: 'q-2', answerId: 'ans-4', isCorrect: false },
    ],
  };

  beforeEach(() => {
    mockPrisma = createMockPrisma();
    fakeAi = new FakeAiProvider();
    fakeAi.setMockAnswer(validAiResponseJson);

    mockConfig = {
      get: vi.fn((key: string) => {
        if (key === 'AI_ENABLED') return true;
        if (key === 'AI_API_KEY') return 'test-key';
        if (key === 'AI_MODEL') return 'gemini-1.5-flash';
        if (key === 'AI_DAILY_SYSTEM_LIMIT') return 30;
        if (key === 'AI_QUIZ_FEEDBACK_USER_LIMIT') return 5;
        if (key === 'AI_CHAT_USER_LIMIT') return 30;
        if (key === 'NODE_ENV') return 'test';
        return undefined;
      }),
    };

    quotaService = new AiQuotaService(mockConfig as unknown as ConfigService);
    quizzesService = new QuizzesService(mockPrisma, undefined, fakeAi, quotaService);
  });

  it('1. Phân quyền: Người khác không phải chủ attempt bị từ chối 403 FORBIDDEN', async () => {
    mockPrisma.quizAttempt.findUnique.mockResolvedValue({
      ...baseAttempt,
      userId: 'other-student',
    });

    await expect(
      quizzesService.getOrGenerateAiFeedback('student-1', 'attempt-101'),
    ).rejects.toThrow(
      expect.objectContaining({
        code: ErrorCodes.FORBIDDEN,
        status: 403,
      }),
    );
    expect(fakeAi.callCount).toBe(0);
  });

  it('2. Chưa nộp: Attempt chưa submit bị từ chối 400 ATTEMPT_NOT_SUBMITTED', async () => {
    mockPrisma.quizAttempt.findUnique.mockResolvedValue({
      ...baseAttempt,
      submittedAt: null,
    });

    await expect(
      quizzesService.getOrGenerateAiFeedback('student-1', 'attempt-101'),
    ).rejects.toThrow(
      expect.objectContaining({
        code: ErrorCodes.ATTEMPT_NOT_SUBMITTED,
        status: 400,
      }),
    );
    expect(fakeAi.callCount).toBe(0);
  });

  it('3. Không tìm thấy attempt: Trả về lỗi 404 ATTEMPT_NOT_FOUND', async () => {
    mockPrisma.quizAttempt.findUnique.mockResolvedValue(null);

    await expect(
      quizzesService.getOrGenerateAiFeedback('student-1', 'attempt-non-exist'),
    ).rejects.toThrow(
      expect.objectContaining({
        code: ErrorCodes.ATTEMPT_NOT_FOUND,
        status: 404,
      }),
    );
  });

  it('4. Idempotent: Đã có aiFeedback hợp lệ trong DB thì trả kết quả cũ, KHÔNG gọi AI và KHÔNG tính quota', async () => {
    const existingFeedback = {
      strengths: 'Nắm chắc kiến thức cũ.',
      weaknesses: 'Cần chú ý mốc sự kiện.',
      recommendations: [
        {
          lessonTitle: 'Bài 1: Khởi nghĩa Lam Sơn toàn thắng',
          lessonSlug: 'khoi-nghia-lam-son',
          reason: 'Ôn lại.',
        },
      ],
      generatedAt: '2026-11-23T10:20:00.000Z',
    };

    mockPrisma.quizAttempt.findUnique.mockResolvedValue({
      ...baseAttempt,
      aiFeedback: existingFeedback,
    });

    const result = await quizzesService.getOrGenerateAiFeedback('student-1', 'attempt-101');

    expect(result).toEqual(existingFeedback);
    expect(fakeAi.callCount).toBe(0);
    expect(mockPrisma.quizAttempt.updateMany).not.toHaveBeenCalled();
    expect(quotaService.getTodayUsage()).toBe(0);
  });

  it('5. Nếu aiFeedback trong DB bị hỏng (schema fail): Coi như chưa có, sinh mới và GHI ĐÈ KHÔNG ĐIỀU KIỆN (prisma.quizAttempt.update)', async () => {
    mockPrisma.quizAttempt.findUnique.mockResolvedValue({
      ...baseAttempt,
      aiFeedback: { corruptData: true }, // Không đúng QuizAttemptAiFeedbackSchema
    });
    mockPrisma.quizAttempt.update.mockResolvedValue({ id: 'attempt-101' });

    const result = await quizzesService.getOrGenerateAiFeedback('student-1', 'attempt-101');

    expect(result.strengths).toContain('Lam Sơn');
    expect(fakeAi.callCount).toBe(1);
    expect(mockPrisma.quizAttempt.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'attempt-101' },
        data: expect.objectContaining({
          aiFeedback: expect.objectContaining({
            strengths: expect.any(String),
            weaknesses: expect.any(String),
            recommendations: expect.any(Array),
          }),
        }),
      }),
    );
    // Không dùng updateMany có điều kiện null khi ghi đè dữ liệu hỏng
    expect(mockPrisma.quizAttempt.updateMany).not.toHaveBeenCalled();
  });

  it('6. 100% điểm: Trả về nhận xét chúc mừng cố định, KHÔNG gọi AI, KHÔNG ghi DB và KHÔNG tốn quota', async () => {
    mockPrisma.quizAttempt.findUnique.mockResolvedValue({
      ...baseAttempt,
      score: 2,
      totalScore: 2,
      correctAnswers: 2,
      totalQuestions: 2,
    });

    const result = await quizzesService.getOrGenerateAiFeedback('student-1', 'attempt-101');

    expect(result.strengths).toContain('Xuất sắc');
    expect(result.recommendations).toEqual([]);
    expect(fakeAi.callCount).toBe(0);
    expect(mockPrisma.quizAttempt.updateMany).not.toHaveBeenCalled();
    expect(quotaService.getTodayUsage()).toBe(0);
  });

  it('7. Lọc whitelist bài học: Bỏ slug không hợp lệ, lấy lessonTitle chính thức từ DB', async () => {
    mockPrisma.quizAttempt.findUnique.mockResolvedValue({
      ...baseAttempt,
      aiFeedback: null,
    });
    mockPrisma.quizAttempt.updateMany.mockResolvedValue({ count: 1 });

    const result = await quizzesService.getOrGenerateAiFeedback('student-1', 'attempt-101');

    expect(result.recommendations).toHaveLength(1);
    expect(result.recommendations[0]).toEqual({
      lessonSlug: 'khoi-nghia-lam-son',
      lessonTitle: 'Bài 1: Khởi nghĩa Lam Sơn toàn thắng',
      reason: 'Cần ôn lại bối cảnh và mốc thời gian năm 1416.',
    });
    // 'bai-hoc-la-bi-bip' bị loại bỏ hoàn toàn
    expect(result.recommendations.some((r) => r.lessonSlug === 'bai-hoc-la-bi-bip')).toBe(false);
  });

  it('8. JSON sai schema: Thử lại tối đa 1 lần, nếu lần 2 thành công thì tiếp tục lưu và trả kết quả', async () => {
    fakeAi.queueMockAnswer('Đây là văn bản thuần không phải JSON');
    fakeAi.queueMockAnswer(validAiResponseJson);

    mockPrisma.quizAttempt.findUnique.mockResolvedValue({
      ...baseAttempt,
      aiFeedback: null,
    });
    mockPrisma.quizAttempt.updateMany.mockResolvedValue({ count: 1 });

    const result = await quizzesService.getOrGenerateAiFeedback('student-1', 'attempt-101');

    expect(fakeAi.callCount).toBe(2);
    expect(result.strengths).toBeDefined();
    expect(mockPrisma.quizAttempt.updateMany).toHaveBeenCalled();
  });

  it('9. JSON sai schema cả 2 lần: Ném AI_BUSY (503) và KHÔNG lưu gì vào DB', async () => {
    fakeAi.queueMockAnswer('Văn bản hỏng lần 1');
    fakeAi.queueMockAnswer('Văn bản hỏng lần 2');

    mockPrisma.quizAttempt.findUnique.mockResolvedValue({
      ...baseAttempt,
      aiFeedback: null,
    });

    await expect(
      quizzesService.getOrGenerateAiFeedback('student-1', 'attempt-101'),
    ).rejects.toThrow(
      expect.objectContaining({
        code: ErrorCodes.AI_BUSY,
        status: 503,
      }),
    );

    expect(fakeAi.callCount).toBe(2);
    expect(mockPrisma.quizAttempt.updateMany).not.toHaveBeenCalled();
  });

  it('10. AI_ENABLED=false: Bị từ chối bằng AI_UNAVAILABLE (503)', async () => {
    mockConfig.get.mockImplementation((key: string) => {
      if (key === 'AI_ENABLED') return false;
      return undefined;
    });

    mockPrisma.quizAttempt.findUnique.mockResolvedValue({
      ...baseAttempt,
      aiFeedback: null,
    });

    await expect(
      quizzesService.getOrGenerateAiFeedback('student-1', 'attempt-101'),
    ).rejects.toThrow(
      expect.objectContaining({
        code: ErrorCodes.AI_UNAVAILABLE,
        status: 503,
      }),
    );
    expect(fakeAi.callCount).toBe(0);
  });

  it('11. Quá giới hạn toàn hệ thống trong ngày: Ném AI_RATE_LIMITED (429)', async () => {
    mockConfig.get.mockImplementation((key: string) => {
      if (key === 'AI_ENABLED') return true;
      if (key === 'AI_DAILY_SYSTEM_LIMIT') return 1;
      if (key === 'NODE_ENV') return 'test';
      return undefined;
    });

    mockPrisma.quizAttempt.findUnique.mockResolvedValue({
      ...baseAttempt,
      aiFeedback: null,
    });
    mockPrisma.quizAttempt.updateMany.mockResolvedValue({ count: 1 });

    // Lần 1: Thành công
    await quizzesService.getOrGenerateAiFeedback('student-1', 'attempt-101');

    mockPrisma.quizAttempt.findUnique.mockResolvedValue({
      ...baseAttempt,
      id: 'attempt-102',
      userId: 'student-2',
      aiFeedback: null,
    });

    // Lần 2: Quá giới hạn hệ thống
    await expect(
      quizzesService.getOrGenerateAiFeedback('student-2', 'attempt-102'),
    ).rejects.toThrow(
      expect.objectContaining({
        code: ErrorCodes.AI_RATE_LIMITED,
        status: 429,
      }),
    );
  });

  it('12. Quá giới hạn cá nhân người dùng: Ném AI_RATE_LIMITED (429)', async () => {
    mockConfig.get.mockImplementation((key: string) => {
      if (key === 'AI_ENABLED') return true;
      if (key === 'AI_DAILY_SYSTEM_LIMIT') return 100;
      if (key === 'AI_QUIZ_FEEDBACK_USER_LIMIT') return 2;
      if (key === 'NODE_ENV') return 'test';
      return undefined;
    });

    mockPrisma.quizAttempt.findUnique.mockResolvedValue({
      ...baseAttempt,
      aiFeedback: null,
    });
    mockPrisma.quizAttempt.updateMany.mockResolvedValue({ count: 1 });

    // Lần 1 và 2: Thành công
    await quizzesService.getOrGenerateAiFeedback('student-1', 'attempt-101');
    await quizzesService.getOrGenerateAiFeedback('student-1', 'attempt-102');

    // Lần 3: Vượt quota 2 lượt/ngày của student-1
    await expect(
      quizzesService.getOrGenerateAiFeedback('student-1', 'attempt-103'),
    ).rejects.toThrow(
      expect.objectContaining({
        code: ErrorCodes.AI_RATE_LIMITED,
        status: 429,
      }),
    );
  });

  it('13. Ghi có điều kiện: Khi updateMany trả về count=0 (đã có request song song ghi trước), trả về dữ liệu DB mới nhất', async () => {
    const concurrentSavedFeedback = {
      strengths: 'Nhận xét từ request song song.',
      weaknesses: 'Không có.',
      recommendations: [],
      generatedAt: '2026-11-23T10:25:00.000Z',
    };

    mockPrisma.quizAttempt.findUnique
      .mockResolvedValueOnce({
        ...baseAttempt,
        aiFeedback: null,
      })
      .mockResolvedValueOnce({
        aiFeedback: concurrentSavedFeedback,
      });

    // Mô phỏng race condition: updateMany không khớp do aiFeedback đã bị đổi bởi request khác
    mockPrisma.quizAttempt.updateMany.mockResolvedValue({ count: 0 });

    const result = await quizzesService.getOrGenerateAiFeedback('student-1', 'attempt-101');

    expect(result).toEqual(concurrentSavedFeedback);
  });

  it('14. AI lỗi: Quota KHÔNG bị trừ khi AI thất bại (cả user lẫn hệ thống)', async () => {
    fakeAi.queueMockAnswer('Văn bản hỏng 1');
    fakeAi.queueMockAnswer('Văn bản hỏng 2');

    mockPrisma.quizAttempt.findUnique.mockResolvedValue({
      ...baseAttempt,
      aiFeedback: null,
    });

    await expect(
      quizzesService.getOrGenerateAiFeedback('student-1', 'attempt-101'),
    ).rejects.toThrow();

    expect(quotaService.getTodayUsage()).toBe(0);
    expect(quotaService.getUserTodayUsage('student-1', 'quiz_feedback')).toBe(0);
  });
});
