import { describe, it, expect, vi, beforeEach } from 'vitest';
import { HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChatService, buildChatSystemPrompt } from './chat.service';
import { FakeAiProvider } from './fake-ai.provider';
import { AiQuotaService } from './ai-quota.service';
import { AI } from '@history-learning/shared';
import { AppError } from '../common/errors/app-error';
import { ErrorCodes } from '../common/errors/error-codes';
import type { Retriever } from './retriever.interface';

describe('ChatService (Unit)', () => {
  let chatService: ChatService;
  let mockRetriever: Retriever;
  let fakeAi: FakeAiProvider;
  let mockPrisma: any;

  beforeEach(() => {
    fakeAi = new FakeAiProvider();
    mockRetriever = {
      retrieve: vi.fn(),
    };
    mockPrisma = {
      lesson: {
        findUnique: vi.fn(),
      },
      grade: {
        findUnique: vi.fn(),
      },
    };
    chatService = new ChatService(mockRetriever, fakeAi, mockPrisma);
  });

  it('answers greetings without calling retrieval or the AI model', async () => {
    const chatSpy = vi.spyOn(fakeAi, 'chat');

    const result = await chatService.chat({
      question: 'Xin chào',
      history: [],
    });

    expect(result.answer).toContain(AI.CHAT_GREETING_MESSAGE);
    expect(result.sources).toEqual([]);
    expect(mockRetriever.retrieve).not.toHaveBeenCalled();
    expect(chatSpy).not.toHaveBeenCalled();
  });

  it('introduces itself and explains what it can help with', async () => {
    const result = await chatService.chat({
      question: 'Bạn là ai?',
      history: [],
    });

    expect(result.answer).toBe(AI.CHAT_IDENTITY_MESSAGE);
    expect(result.sources).toEqual([]);
    expect(mockRetriever.retrieve).not.toHaveBeenCalled();
  });

  it('provides app usage guidance', async () => {
    const result = await chatService.chat({
      question: 'Hướng dẫn mình sử dụng ứng dụng',
      history: [],
    });

    expect(result.answer).toBe(AI.CHAT_USAGE_MESSAGE);
    expect(result.sources).toEqual([]);
    expect(mockRetriever.retrieve).not.toHaveBeenCalled();
  });

  it('I2: under threshold returns refusal and DOES NOT call chat model', async () => {
    const chatSpy = vi.spyOn(fakeAi, 'chat');

    vi.mocked(mockRetriever.retrieve).mockResolvedValue({
      accepted: false,
      effectiveQuery: 'Thủ đô của nước Pháp là gì?',
      segments: [],
      sources: [],
    });

    const result = await chatService.chat({
      question: 'Thủ đô của nước Pháp là gì?',
      history: [],
    });

    expect(result.answer).toBe(AI.NO_CONTEXT_REFUSAL_MESSAGE);
    expect(result.sources).toEqual([]);
    expect(chatSpy).not.toHaveBeenCalled();
  });

  it('I1: above threshold returns answer with server-attached sources', async () => {
    vi.mocked(mockRetriever.retrieve).mockResolvedValue({
      accepted: true,
      effectiveQuery: 'Chiến thắng Bạch Đằng năm 938',
      segments: [
        {
          lessonId: 'lesson-bach-dang',
          slug: 'chien-thang-bach-dang-nam-938',
          title: 'Chiến thắng Bạch Đằng năm 938',
          heading: 'Diễn biến',
          content: 'Năm 938, Ngô Quyền lãnh đạo quân dân đánh tan quân Nam Hán.',
          score: 0.88,
        },
      ],
      sources: [
        {
          lessonId: 'lesson-bach-dang',
          title: 'Chiến thắng Bạch Đằng năm 938',
          slug: 'chien-thang-bach-dang-nam-938',
        },
      ],
    });

    fakeAi.setMockAnswer('Ngô Quyền đã lãnh đạo trận đánh lịch sử trên sông Bạch Đằng.');

    const result = await chatService.chat({
      question: 'Ai chỉ huy trận Bạch Đằng năm 938?',
      history: [],
    });

    expect(result.answer).toBe('Ngô Quyền đã lãnh đạo trận đánh lịch sử trên sông Bạch Đằng.');
    expect(result.sources).toEqual([
      {
        lessonId: 'lesson-bach-dang',
        title: 'Chiến thắng Bạch Đằng năm 938',
        slug: 'chien-thang-bach-dang-nam-938',
      },
    ]);
  });

  it('I1: returns sources=[] when model refuses to answer based on context', async () => {
    vi.mocked(mockRetriever.retrieve).mockResolvedValue({
      accepted: true,
      effectiveQuery: 'Chi tiết vũ khí cọc ngầm',
      segments: [
        {
          lessonId: 'lesson-bach-dang',
          slug: 'chien-thang-bach-dang-nam-938',
          title: 'Chiến thắng Bạch Đằng năm 938',
          content: 'Trận chiến trên sông Bạch Đằng.',
          score: 0.75,
        },
      ],
      sources: [
        {
          lessonId: 'lesson-bach-dang',
          title: 'Chiến thắng Bạch Đằng năm 938',
          slug: 'chien-thang-bach-dang-nam-938',
        },
      ],
    });

    fakeAi.setMockAnswer(AI.MODEL_REFUSAL_MESSAGE);

    const result = await chatService.chat({
      question: 'Cọc gỗ nặng bao nhiêu kg?',
      history: [],
    });

    expect(result.answer).toBe(AI.MODEL_REFUSAL_MESSAGE);
    expect(result.sources).toEqual([]);
  });

  it('I1: returns sources=[] and normalizes answer when model refusal has quotes, trailing punctuation, or markdown', async () => {
    vi.mocked(mockRetriever.retrieve).mockResolvedValue({
      accepted: true,
      effectiveQuery: 'Hỏi ngoài bài',
      segments: [
        {
          lessonId: 'lesson-bach-dang',
          slug: 'chien-thang-bach-dang-nam-938',
          title: 'Chiến thắng Bạch Đằng năm 938',
          content: 'Trận chiến trên sông Bạch Đằng.',
          score: 0.75,
        },
      ],
      sources: [
        {
          lessonId: 'lesson-bach-dang',
          title: 'Chiến thắng Bạch Đằng năm 938',
          slug: 'chien-thang-bach-dang-nam-938',
        },
      ],
    });

    // Variations of refusal formatting produced by LLMs
    const refusalVariations = [
      `"${AI.MODEL_REFUSAL_MESSAGE}"`,
      `*${AI.MODEL_REFUSAL_MESSAGE}.*`,
      `  "${AI.MODEL_REFUSAL_MESSAGE}."  `,
      `mình chưa tìm thấy đủ thông tin trong các bài học hiện có.`,
      `«${AI.MODEL_REFUSAL_MESSAGE}»`,
    ];

    for (const variation of refusalVariations) {
      fakeAi.setMockAnswer(variation);
      const res = await chatService.chat({ question: 'Chi tiết khác', history: [] });
      expect(res.answer).toBe(AI.MODEL_REFUSAL_MESSAGE);
      expect(res.sources).toEqual([]);
    }
  });

  it('I1: does NOT treat valid long answer containing refusal phrase in the middle as refusal', async () => {
    vi.mocked(mockRetriever.retrieve).mockResolvedValue({
      accepted: true,
      effectiveQuery: 'Số lượng cọc gỗ Bạch Đằng',
      segments: [
        {
          lessonId: 'lesson-bach-dang',
          slug: 'chien-thang-bach-dang-nam-938',
          title: 'Chiến thắng Bạch Đằng năm 938',
          content: 'Trận chiến trên sông Bạch Đằng năm 938.',
          score: 0.85,
        },
      ],
      sources: [
        {
          lessonId: 'lesson-bach-dang',
          title: 'Chiến thắng Bạch Đằng năm 938',
          slug: 'chien-thang-bach-dang-nam-938',
        },
      ],
    });

    const validLongAnswer =
      'Theo tài liệu lịch sử, hiện nay mình chưa tìm thấy đủ thông tin trong các bài học hiện có để xác định số lượng chính xác từng cây cọc gỗ lim, tuy nhiên tài liệu xác nhận Ngô Quyền đã cho đẵn gỗ rừng và đóng cọc vót nhọn bịt sắt tại cửa sông hiểm yếu.';
    fakeAi.setMockAnswer(validLongAnswer);

    const res = await chatService.chat({ question: 'Có bao nhiêu cây cọc gỗ?', history: [] });

    expect(res.answer).toBe(validLongAnswer);
    expect(res.sources).toHaveLength(1);
    expect(res.sources[0]?.slug).toBe('chien-thang-bach-dang-nam-938');
  });

  it('I5: scopes retrieval to maxGradeRank for student, isFeatured for guest, and all for admin', async () => {
    vi.mocked(mockRetriever.retrieve).mockResolvedValue({
      accepted: false,
      effectiveQuery: 'Test',
      segments: [],
      sources: [],
    });

    vi.mocked(mockPrisma.grade.findUnique).mockResolvedValue({
      id: 'grade-4',
      name: 'Lớp 4',
      code: 'GRADE_4',
      educationLevelId: 'edu-1',
      displayOrder: 1,
      educationLevel: { displayOrder: 1 },
    } as any);

    // Case 1: Student with gradeId -> maxGradeRank = 101
    await chatService.chat(
      { question: 'Câu hỏi của học sinh', history: [] },
      { id: 'student-1', gradeId: 'grade-4', role: 'USER' },
    );
    expect(mockRetriever.retrieve).toHaveBeenLastCalledWith(
      expect.objectContaining({ maxGradeRank: 101, isFeatured: undefined }),
    );

    // Case 2: Admin with gradeId -> maxGradeRank = undefined, isFeatured = undefined (all grades)
    await chatService.chat(
      { question: 'Câu hỏi của admin', history: [] },
      { id: 'admin-1', gradeId: 'grade-4', role: 'ADMIN' },
    );
    expect(mockRetriever.retrieve).toHaveBeenLastCalledWith(
      expect.objectContaining({ maxGradeRank: undefined, isFeatured: undefined }),
    );

    // Case 3: User without gradeId -> isFeatured = true
    await chatService.chat(
      { question: 'Câu hỏi của khách', history: [] },
      { id: 'user-no-grade', gradeId: null, role: 'USER' },
    );
    expect(mockRetriever.retrieve).toHaveBeenLastCalledWith(
      expect.objectContaining({ maxGradeRank: undefined, isFeatured: true }),
    );
  });

  it('I5: chat throws 403 LESSON_GRADE_RESTRICTED when lessonId belongs to higher grade for student', async () => {
    vi.mocked(mockPrisma.grade.findUnique).mockResolvedValue({
      id: 'grade-4',
      displayOrder: 1,
    } as any);

    vi.mocked(mockPrisma.lesson.findUnique).mockResolvedValue({
      id: 'lesson-grade-5',
      status: 'PUBLISHED',
      isFeatured: false,
      grade: { displayOrder: 2 },
    } as any);

    await expect(
      chatService.chat(
        { question: 'Chi tiết bài lớp 5', history: [], lessonId: 'lesson-grade-5' },
        { id: 'student-1', gradeId: 'grade-4', role: 'USER' },
      ),
    ).rejects.toMatchObject({
      code: ErrorCodes.LESSON_GRADE_RESTRICTED,
      status: 403,
    });
  });

  it('I5: chat throws 403 LESSON_GRADE_RESTRICTED when guest asks about non-featured lesson', async () => {
    vi.mocked(mockPrisma.lesson.findUnique).mockResolvedValue({
      id: 'lesson-not-featured',
      status: 'PUBLISHED',
      isFeatured: false,
      grade: { displayOrder: 1 },
    } as any);

    await expect(
      chatService.chat(
        { question: 'Chi tiết bài', history: [], lessonId: 'lesson-not-featured' },
        undefined,
      ),
    ).rejects.toMatchObject({
      code: ErrorCodes.LESSON_GRADE_RESTRICTED,
      status: 403,
    });
  });

  it('I3: propagates error when retrieval or embedding fails', async () => {
    vi.mocked(mockRetriever.retrieve).mockRejectedValue(
      new Error('AI embedding service failure'),
    );

    await expect(
      chatService.chat({ question: 'Chiến thắng Bạch Đằng', history: [] }),
    ).rejects.toThrow('AI embedding service failure');
  });

  it('maps 429 rate limit error to AI_BUSY with status 503 and friendly Vietnamese message', async () => {
    vi.mocked(mockRetriever.retrieve).mockResolvedValue({
      accepted: true,
      effectiveQuery: 'Chiến thắng Bạch Đằng',
      segments: [
        {
          lessonId: 'lesson-bach-dang',
          slug: 'chien-thang-bach-dang-nam-938',
          title: 'Chiến thắng Bạch Đằng năm 938',
          content: 'Năm 938, Ngô Quyền lãnh đạo đánh tan quân Nam Hán.',
          score: 0.9,
        },
      ],
      sources: [
        {
          lessonId: 'lesson-bach-dang',
          title: 'Chiến thắng Bạch Đằng năm 938',
          slug: 'chien-thang-bach-dang-nam-938',
        },
      ],
    });

    // Case 1: Provider throws error with status 429
    const err429 = new Error('Resource has been exhausted (e.g. check quota)');
    (err429 as any).status = 429;
    fakeAi.setMockError(err429);

    await expect(
      chatService.chat({ question: 'Ngô Quyền là ai?', history: [] }),
    ).rejects.toMatchObject({
      code: ErrorCodes.AI_BUSY,
      status: HttpStatus.SERVICE_UNAVAILABLE,
      message: 'Hệ thống đang bận, vui lòng thử lại sau ít phút',
    });

    // Case 2: Provider throws error with RESOURCE_EXHAUSTED in message
    const exhaustedErr = new Error('429 RESOURCE_EXHAUSTED: rate limit exceeded');
    fakeAi.setMockError(exhaustedErr);

    await expect(
      chatService.chat({ question: 'Ngô Quyền là ai?', history: [] }),
    ).rejects.toMatchObject({
      code: ErrorCodes.AI_BUSY,
      status: HttpStatus.SERVICE_UNAVAILABLE,
      message: 'Hệ thống đang bận, vui lòng thử lại sau ít phút',
    });

    // Case 3: Provider throws AppError with AI_BUSY directly
    fakeAi.setMockError(
      new AppError(
        ErrorCodes.AI_BUSY,
        HttpStatus.SERVICE_UNAVAILABLE,
        'Hệ thống đang bận, vui lòng thử lại sau ít phút',
      ),
    );

    await expect(
      chatService.chat({ question: 'Ngô Quyền là ai?', history: [] }),
    ).rejects.toMatchObject({
      code: ErrorCodes.AI_BUSY,
      status: HttpStatus.SERVICE_UNAVAILABLE,
      message: 'Hệ thống đang bận, vui lòng thử lại sau ít phút',
    });
  });

  it('maps 429 rate limit error during retrieval to AI_BUSY with status 503', async () => {
    const rateLimitRetrievalErr = new Error('429 Quota exceeded');
    (rateLimitRetrievalErr as any).status = 429;
    vi.mocked(mockRetriever.retrieve).mockRejectedValue(rateLimitRetrievalErr);

    await expect(
      chatService.chat({ question: 'Chiến thắng Bạch Đằng', history: [] }),
    ).rejects.toMatchObject({
      code: ErrorCodes.AI_BUSY,
      status: HttpStatus.SERVICE_UNAVAILABLE,
      message: 'Hệ thống đang bận, vui lòng thử lại sau ít phút',
    });
  });

  it('throws 404 LESSON_NOT_FOUND if requested lessonId does not exist', async () => {
    mockPrisma.lesson.findUnique.mockResolvedValue(null);

    await expect(
      chatService.chat({
        question: 'Chiến thắng Bạch Đằng',
        history: [],
        lessonId: 'unknown-id',
      }),
    ).rejects.toMatchObject({
      code: ErrorCodes.LESSON_NOT_FOUND,
      status: 404,
    });
  });

  it('throws 404 LESSON_NOT_PUBLISHED if requested lessonId is in DRAFT', async () => {
    mockPrisma.lesson.findUnique.mockResolvedValue({
      id: 'lesson-draft',
      status: 'DRAFT',
    });

    await expect(
      chatService.chat({
        question: 'Chiến thắng Bạch Đằng',
        history: [],
        lessonId: 'lesson-draft',
      }),
    ).rejects.toMatchObject({
      code: ErrorCodes.LESSON_NOT_PUBLISHED,
      status: 404,
    });
  });

  it('returns no sources for an empty model answer and personalizes the prompt', async () => {
    vi.mocked(mockPrisma.grade.findUnique).mockResolvedValue({
      code: 'GRADE_4', displayOrder: 1, educationLevel: { displayOrder: 1 },
    });
    vi.mocked(mockRetriever.retrieve).mockResolvedValue({
      accepted: true, effectiveQuery: 'Bạch Đằng',
      segments: [{ lessonId: 'l1', slug: 'bach-dang', title: 'Bạch Đằng', content: 'Năm 938', score: 0.9 }],
      sources: [{ lessonId: 'l1', slug: 'bach-dang', title: 'Bạch Đằng' }],
    });
    fakeAi.setMockAnswer('   ');
    const result = await chatService.chat({ question: 'Bạch Đằng?', history: [] },
      { gradeId: 'g4', role: 'USER' });
    expect(result).toEqual({ answer: AI.MODEL_REFUSAL_MESSAGE, sources: [] });
    expect(fakeAi.lastChatParams?.systemPrompt).toContain('học sinh lớp 4');
    expect(mockRetriever.retrieve).toHaveBeenCalledWith(expect.objectContaining({ maxGradeRank: 101 }));
  });

  describe('buildChatSystemPrompt', () => {
    it('instructs model to answer concisely, use simple format (- and **), and omit greetings', () => {
      const prompt = buildChatSystemPrompt('Ngữ cảnh mẫu');
      expect(prompt).toContain('ngắn gọn');
      expect(prompt).toContain('KHÔNG mở đầu bằng lời chào');
      expect(prompt).toContain('**đậm**');
      expect(prompt).toContain(AI.MODEL_REFUSAL_MESSAGE);
      expect(prompt).toContain('NGỮ CẢNH BÀI HỌC:\nNgữ cảnh mẫu');
    });
  });

  describe('Chat Quota', () => {
    let quotaService: AiQuotaService;
    let mockConfig: any;
    let quotaChatService: ChatService;

    beforeEach(() => {
      mockConfig = {
        get: vi.fn((key: string) => {
          if (key === 'AI_ENABLED') return true;
          if (key === 'AI_DAILY_SYSTEM_LIMIT') return 300;
          if (key === 'AI_CHAT_USER_LIMIT') return 2;
          if (key === 'NODE_ENV') return 'test';
          return undefined;
        }),
      };
      quotaService = new AiQuotaService(mockConfig as unknown as ConfigService);
      quotaChatService = new ChatService(mockRetriever, fakeAi, mockPrisma, quotaService);
    });

    it('dưới giới hạn thì hoạt động bình thường và trừ quota', async () => {
      vi.mocked(mockRetriever.retrieve).mockResolvedValue({
        accepted: true,
        effectiveQuery: 'Chiến thắng Bạch Đằng',
        segments: [
          {
            lessonId: 'lesson-1',
            slug: 'chien-thang-bach-dang',
            title: 'Chiến thắng Bạch Đằng',
            heading: 'Diễn biến',
            content: 'Năm 938, Ngô Quyền đánh tan quân Nam Hán.',
            score: 0.9,
          },
        ],
        sources: [
          {
            lessonId: 'lesson-1',
            title: 'Chiến thắng Bạch Đằng',
            slug: 'chien-thang-bach-dang',
          },
        ],
      });
      fakeAi.setMockAnswer('Ngô Quyền lãnh đạo đánh tan quân Nam Hán.');

      const result = await quotaChatService.chat(
        { question: 'Chiến thắng Bạch Đằng diễn ra thế nào?', history: [] },
        { id: 'student-1' },
      );

      expect(result.answer).toContain('Ngô Quyền');
      expect(quotaService.getUserTodayUsage('student-1', 'chat')).toBe(1);
      expect(quotaService.getTodayUsage()).toBe(1);
    });

    it('vượt AI_CHAT_USER_LIMIT thì ném AI_RATE_LIMITED (429)', async () => {
      vi.mocked(mockRetriever.retrieve).mockResolvedValue({
        accepted: true,
        effectiveQuery: 'Chiến thắng Bạch Đằng',
        segments: [
          {
            lessonId: 'lesson-1',
            slug: 'chien-thang-bach-dang',
            title: 'Chiến thắng Bạch Đằng',
            heading: 'Diễn biến',
            content: 'Năm 938, Ngô Quyền đánh tan quân Nam Hán.',
            score: 0.9,
          },
        ],
        sources: [],
      });
      fakeAi.setMockAnswer('Câu trả lời mẫu.');

      // Gọi 2 lần (hạn mức AI_CHAT_USER_LIMIT = 2)
      await quotaChatService.chat({ question: 'Câu 1?', history: [] }, { id: 'student-1' });
      await quotaChatService.chat({ question: 'Câu 2?', history: [] }, { id: 'student-1' });

      expect(quotaService.getUserTodayUsage('student-1', 'chat')).toBe(2);

      // Gọi lần 3: Vượt hạn mức
      await expect(
        quotaChatService.chat({ question: 'Câu 3?', history: [] }, { id: 'student-1' }),
      ).rejects.toMatchObject({
        code: ErrorCodes.AI_RATE_LIMITED,
        status: HttpStatus.TOO_MANY_REQUESTS,
      });

      // Lượt không tăng thêm
      expect(quotaService.getUserTodayUsage('student-1', 'chat')).toBe(2);
    });

    it('câu hỏi không đủ dữ liệu (dưới ngưỡng retriever) không tính lượt', async () => {
      vi.mocked(mockRetriever.retrieve).mockResolvedValue({
        accepted: false,
        effectiveQuery: 'Thủ đô nước Pháp là gì?',
        segments: [],
        sources: [],
      });

      const result = await quotaChatService.chat(
        { question: 'Thủ đô nước Pháp là gì?', history: [] },
        { id: 'student-1' },
      );

      expect(result.answer).toBe(AI.NO_CONTEXT_REFUSAL_MESSAGE);
      expect(quotaService.getUserTodayUsage('student-1', 'chat')).toBe(0);
      expect(quotaService.getTodayUsage()).toBe(0);
    });

    it('câu hỏi không đủ dữ liệu (model refusal) không tính lượt', async () => {
      vi.mocked(mockRetriever.retrieve).mockResolvedValue({
        accepted: true,
        effectiveQuery: 'Vũ khí tàu ngầm năm 938',
        segments: [
          {
            lessonId: 'lesson-1',
            slug: 'chien-thang-bach-dang',
            title: 'Chiến thắng Bạch Đằng',
            heading: 'Diễn biến',
            content: 'Năm 938, Ngô Quyền đánh tan quân Nam Hán.',
            score: 0.85,
          },
        ],
        sources: [],
      });
      fakeAi.setMockAnswer(AI.MODEL_REFUSAL_MESSAGE);

      const result = await quotaChatService.chat(
        { question: 'Năm 938 có tàu ngầm không?', history: [] },
        { id: 'student-1' },
      );

      expect(result.answer).toBe(AI.MODEL_REFUSAL_MESSAGE);
      expect(result.sources).toEqual([]);
      expect(quotaService.getUserTodayUsage('student-1', 'chat')).toBe(0);
      expect(quotaService.getTodayUsage()).toBe(0);
    });
  });
});
