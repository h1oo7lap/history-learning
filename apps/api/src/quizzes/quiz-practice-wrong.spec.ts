import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QuestionType } from '@history-learning/shared';
import { QuizzesService } from './quizzes.service';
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

describe('Practice Wrong Questions Service (Unit)', () => {
  let quizzesService: QuizzesService;
  let mockPrisma: any;
  let mockGamification: any;

  const mockAttempt = {
    id: 'attempt-101',
    userId: 'student-1',
    quizId: 'quiz-202',
    startedAt: new Date('2026-11-28T10:00:00Z'),
    submittedAt: new Date('2026-11-28T10:15:00Z'),
    score: 1,
    totalScore: 3,
    correctAnswers: 1,
    totalQuestions: 3,
    passed: false,
    quiz: {
      id: 'quiz-202',
      title: 'Khởi nghĩa Lam Sơn',
      questions: [
        {
          id: 'q-1',
          content: 'Ai là người lãnh đạo cuộc khởi nghĩa Lam Sơn?',
          type: QuestionType.SINGLE_CHOICE,
          points: 1,
          displayOrder: 1,
          explanation: 'Lê Lợi là người dựng cờ khởi nghĩa.',
          answers: [
            { id: 'ans-1', content: 'Lê Lợi', isCorrect: true, displayOrder: 1 },
            { id: 'ans-2', content: 'Nguyễn Trãi', isCorrect: false, displayOrder: 2 },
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
            { id: 'ans-3', content: '1416', isCorrect: true, displayOrder: 1 },
            { id: 'ans-4', content: '1427', isCorrect: false, displayOrder: 2 },
          ],
        },
        {
          id: 'q-3',
          content: 'Những nhân vật nào tham gia khởi nghĩa Lam Sơn?',
          type: QuestionType.MULTIPLE_CHOICE,
          points: 1,
          displayOrder: 3,
          explanation: 'Lê Lợi và Nguyễn Trãi đều tham gia khởi nghĩa Lam Sơn.',
          answers: [
            { id: 'ans-5', content: 'Lê Lợi', isCorrect: true, displayOrder: 1 },
            { id: 'ans-6', content: 'Nguyễn Trãi', isCorrect: true, displayOrder: 2 },
            { id: 'ans-7', content: 'Trần Hưng Đạo', isCorrect: false, displayOrder: 3 },
          ],
        },
      ],
    },
    // Ban đầu: q-1 đúng (ans-1), q-2 sai (ans-4), q-3 sai (chỉ chọn ans-5 thiếu ans-6)
    answers: [
      { questionId: 'q-1', answerId: 'ans-1', isCorrect: true },
      { questionId: 'q-2', answerId: 'ans-4', isCorrect: false },
      { questionId: 'q-3', answerId: 'ans-5', isCorrect: true },
    ],
  };

  beforeEach(() => {
    mockPrisma = createMockPrisma();
    mockGamification = {
      awardExp: vi.fn(),
    };
    quizzesService = new QuizzesService(mockPrisma as any, mockGamification as any, undefined, undefined);
  });

  describe('getWrongQuestions', () => {
    it('1. Bị từ chối 403 nếu không phải chủ sở hữu attempt', async () => {
      mockPrisma.quizAttempt.findUnique.mockResolvedValue({
        ...mockAttempt,
        userId: 'other-student',
      });

      await expect(
        quizzesService.getWrongQuestions('student-1', 'attempt-101'),
      ).rejects.toMatchObject({
        code: ErrorCodes.FORBIDDEN,
        status: 403,
      });
    });

    it('2. Bị từ chối 400 nếu attempt chưa nộp bài', async () => {
      mockPrisma.quizAttempt.findUnique.mockResolvedValue({
        ...mockAttempt,
        submittedAt: null,
      });

      await expect(
        quizzesService.getWrongQuestions('student-1', 'attempt-101'),
      ).rejects.toMatchObject({
        code: ErrorCodes.ATTEMPT_NOT_SUBMITTED,
        status: 400,
      });
    });

    it('3. Bị từ chối 404 nếu không tìm thấy attempt', async () => {
      mockPrisma.quizAttempt.findUnique.mockResolvedValue(null);

      await expect(
        quizzesService.getWrongQuestions('student-1', 'non-existing'),
      ).rejects.toMatchObject({
        code: ErrorCodes.ATTEMPT_NOT_FOUND,
        status: 404,
      });
    });

    it('4. Lọc đúng các câu hỏi làm sai và ẩn hoàn toàn isCorrect/explanation', async () => {
      mockPrisma.quizAttempt.findUnique.mockResolvedValue(mockAttempt);

      const result = await quizzesService.getWrongQuestions('student-1', 'attempt-101');

      expect(result.attemptId).toBe('attempt-101');
      expect(result.quizTitle).toBe('Khởi nghĩa Lam Sơn');
      expect(result.totalWrongQuestions).toBe(2);
      expect(result.questions).toHaveLength(2);

      // q-1 làm đúng nên không có trong danh sách
      expect(result.questions.some((q) => q.id === 'q-1')).toBe(false);

      // q-2 và q-3 có trong danh sách
      const q2 = result.questions.find((q) => q.id === 'q-2');
      expect(q2).toBeDefined();
      expect(q2).not.toHaveProperty('explanation');
      expect(q2?.answers[0]).not.toHaveProperty('isCorrect');
      expect(q2?.answers[0]).toHaveProperty('id');
      expect(q2?.answers[0]).toHaveProperty('content');

      const q3 = result.questions.find((q) => q.id === 'q-3');
      expect(q3).toBeDefined();
      expect(q3?.type).toBe(QuestionType.MULTIPLE_CHOICE);
    });

    it('5. Nếu học sinh làm đúng 100%, trả về danh sách rỗng', async () => {
      mockPrisma.quizAttempt.findUnique.mockResolvedValue({
        ...mockAttempt,
        // Cả 3 câu đều làm đúng
        answers: [
          { questionId: 'q-1', answerId: 'ans-1', isCorrect: true },
          { questionId: 'q-2', answerId: 'ans-3', isCorrect: true },
          { questionId: 'q-3', answerId: 'ans-5', isCorrect: true },
          { questionId: 'q-3', answerId: 'ans-6', isCorrect: true },
        ],
      });

      const result = await quizzesService.getWrongQuestions('student-1', 'attempt-101');

      expect(result.totalWrongQuestions).toBe(0);
      expect(result.questions).toHaveLength(0);
    });

    it('6. Câu hỏi bỏ trống ở lượt thi trước (không có trong answers) vẫn được tính là câu sai và có trong danh sách ôn tập', async () => {
      mockPrisma.quizAttempt.findUnique.mockResolvedValue({
        ...mockAttempt,
        // q-1 làm đúng, q-2 bỏ trống (không có bản ghi trong answers), q-3 bỏ trống
        answers: [
          { questionId: 'q-1', answerId: 'ans-1', isCorrect: true },
        ],
      });

      const result = await quizzesService.getWrongQuestions('student-1', 'attempt-101');

      expect(result.totalWrongQuestions).toBe(2);
      expect(result.questions.map((q) => q.id)).toEqual(['q-2', 'q-3']);
    });

    it('7. Câu hỏi cũ trong attempt đã bị Admin xóa khỏi Quiz trong DB được tự động bỏ qua an toàn, không báo lỗi', async () => {
      mockPrisma.quizAttempt.findUnique.mockResolvedValue({
        ...mockAttempt,
        quiz: {
          ...mockAttempt.quiz,
          // Admin đã xóa q-2 khỏi quiz, chỉ còn q-1 và q-3
          questions: [mockAttempt.quiz.questions[0], mockAttempt.quiz.questions[2]],
        },
        // Attempt answers vẫn còn câu trả lời của q-2 cũ
        answers: [
          { questionId: 'q-1', answerId: 'ans-1', isCorrect: true },
          { questionId: 'q-2', answerId: 'ans-4', isCorrect: false },
          { questionId: 'q-3', answerId: 'ans-5', isCorrect: true },
        ],
      });

      const result = await quizzesService.getWrongQuestions('student-1', 'attempt-101');

      // Chỉ còn q-3 là câu sai tồn tại trong quiz hiện tại
      expect(result.totalWrongQuestions).toBe(1);
      expect(result.questions[0]?.id).toBe('q-3');
      expect(result.questions.some((q) => q.id === 'q-2')).toBe(false);
    });
  });

  describe('gradePracticeWrong', () => {
    it('1. Bị từ chối 403 nếu không phải chủ sở hữu attempt', async () => {
      mockPrisma.quizAttempt.findUnique.mockResolvedValue({
        ...mockAttempt,
        userId: 'other-student',
      });

      await expect(
        quizzesService.gradePracticeWrong('student-1', 'attempt-101', { answers: [] }),
      ).rejects.toMatchObject({
        code: ErrorCodes.FORBIDDEN,
        status: 403,
      });
    });

    it('2. Chấm điểm chính xác: sửa đúng toàn bộ câu sai -> passed: true', async () => {
      mockPrisma.quizAttempt.findUnique.mockResolvedValue(mockAttempt);

      const result = await quizzesService.gradePracticeWrong('student-1', 'attempt-101', {
        answers: [
          { questionId: 'q-2', answerIds: ['ans-3'] }, // q-2 sửa thành 1416 (Đúng)
          { questionId: 'q-3', answerIds: ['ans-5', 'ans-6'] }, // q-3 chọn đủ cả 2 đáp án (Đúng)
        ],
      });

      expect(result.attemptId).toBe('attempt-101');
      expect(result.totalQuestions).toBe(2);
      expect(result.correctAnswers).toBe(2);
      expect(result.passed).toBe(true);

      // Kết quả trả về có giải thích chi tiết và cờ isUserCorrect
      const q2 = result.questions.find((q) => q.id === 'q-2');
      expect(q2?.isUserCorrect).toBe(true);
      expect(q2?.explanation).toBe('Hội thề Lũng Nhai diễn ra năm 1416 tại Thanh Hóa.');
      expect(q2?.answers[0]).toHaveProperty('isCorrect', true);

      const q3 = result.questions.find((q) => q.id === 'q-3');
      expect(q3?.isUserCorrect).toBe(true);
    });

    it('3. Chấm điểm chính xác: sửa đúng 1 câu, vẫn sai 1 câu -> passed: false', async () => {
      mockPrisma.quizAttempt.findUnique.mockResolvedValue(mockAttempt);

      const result = await quizzesService.gradePracticeWrong('student-1', 'attempt-101', {
        answers: [
          { questionId: 'q-2', answerIds: ['ans-3'] }, // q-2 sửa đúng
          { questionId: 'q-3', answerIds: ['ans-5'] }, // q-3 vẫn chọn thiếu -> Sai
        ],
      });

      expect(result.totalQuestions).toBe(2);
      expect(result.correctAnswers).toBe(1);
      expect(result.passed).toBe(false);

      const q2 = result.questions.find((q) => q.id === 'q-2');
      expect(q2?.isUserCorrect).toBe(true);

      const q3 = result.questions.find((q) => q.id === 'q-3');
      expect(q3?.isUserCorrect).toBe(false);
    });

    it('4. Không ghi DB, EXP và điểm attempt không đổi khi chấm điểm ôn tập', async () => {
      const attemptCopy = { ...mockAttempt, score: 1, totalScore: 3 };
      mockPrisma.quizAttempt.findUnique.mockResolvedValue(attemptCopy);

      await quizzesService.gradePracticeWrong('student-1', 'attempt-101', {
        answers: [
          { questionId: 'q-2', answerIds: ['ans-3'] },
          { questionId: 'q-3', answerIds: ['ans-5', 'ans-6'] },
        ],
      });

      // Tuyệt đối không ghi đè hay cập nhật attempt trong DB
      expect(mockPrisma.quizAttempt.update).not.toHaveBeenCalled();
      expect(mockPrisma.quizAttempt.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();

      // Không thưởng thêm EXP cho lượt ôn tập
      expect(mockGamification.awardExp).not.toHaveBeenCalled();

      // Điểm số và thông số của attempt gốc không bị thay đổi
      expect(attemptCopy.score).toBe(1);
      expect(attemptCopy.totalScore).toBe(3);
      expect(attemptCopy.correctAnswers).toBe(1);
    });

    it('5. Câu hỏi đã bị xóa khỏi quiz hoặc dto.answers gửi questionId lạ/không tồn tại thì bỏ qua an toàn, không báo lỗi', async () => {
      mockPrisma.quizAttempt.findUnique.mockResolvedValue({
        ...mockAttempt,
        quiz: {
          ...mockAttempt.quiz,
          // Admin đã xóa q-2 khỏi quiz, chỉ còn q-1 và q-3
          questions: [mockAttempt.quiz.questions[0], mockAttempt.quiz.questions[2]],
        },
      });

      // Học sinh gửi cả q-2 (đã xóa) và một câu lạ 'q-ghost'
      const result = await quizzesService.gradePracticeWrong('student-1', 'attempt-101', {
        answers: [
          { questionId: 'q-2', answerIds: ['ans-3'] },
          { questionId: 'q-ghost', answerIds: ['ans-random'] },
          { questionId: 'q-3', answerIds: ['ans-5', 'ans-6'] },
        ],
      });

      // Chỉ có q-3 được xử lý
      expect(result.totalQuestions).toBe(1);
      expect(result.correctAnswers).toBe(1);
      expect(result.passed).toBe(true);
      expect(result.questions).toHaveLength(1);
      expect(result.questions[0]?.id).toBe('q-3');
    });

    it('6. Đáp án gửi lên không còn tồn tại trong câu hỏi (do admin sửa) thì chấm sai bình thường, không crash', async () => {
      mockPrisma.quizAttempt.findUnique.mockResolvedValue(mockAttempt);

      // Học sinh gửi answerId cũ 'ans-legacy' không có trong q-2
      const result = await quizzesService.gradePracticeWrong('student-1', 'attempt-101', {
        answers: [
          { questionId: 'q-2', answerIds: ['ans-legacy'] },
          { questionId: 'q-3', answerIds: ['ans-5', 'ans-6'] },
        ],
      });

      expect(result.totalQuestions).toBe(2);
      expect(result.correctAnswers).toBe(1);

      const q2 = result.questions.find((q) => q.id === 'q-2');
      expect(q2?.isUserCorrect).toBe(false);
    });

    it('7. Làm lại câu hỏi trước đó bị bỏ trống: chấm điểm chính xác và công nhận kết quả', async () => {
      mockPrisma.quizAttempt.findUnique.mockResolvedValue({
        ...mockAttempt,
        // q-2 và q-3 trước đó bị bỏ trống
        answers: [
          { questionId: 'q-1', answerId: 'ans-1', isCorrect: true },
        ],
      });

      const result = await quizzesService.gradePracticeWrong('student-1', 'attempt-101', {
        answers: [
          { questionId: 'q-2', answerIds: ['ans-3'] }, // Trả lời đúng cho câu trước đó bỏ trống
        ],
      });

      expect(result.totalQuestions).toBe(2);
      expect(result.correctAnswers).toBe(1);

      const q2 = result.questions.find((q) => q.id === 'q-2');
      expect(q2?.isUserCorrect).toBe(true);
    });
  });
});
