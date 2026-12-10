import { describe, expect, it, vi } from 'vitest';
import { AdminLessonRevisionsService } from '../lessons/revisions/admin-lesson-revisions.service';
import { AdminQuizRevisionsService } from '../quizzes/revisions/admin-quiz-revisions.service';

function client(tx: Record<string, unknown>) {
  return {
    $transaction: async (fn: (arg: unknown) => Promise<unknown>) => {
      return fn({
        $executeRaw: vi.fn(async () => 1),
        ...tx,
      });
    },
  } as any;
}
const lesson = {
  id: 'lesson1', title: 'History', summary: null, content: '<p>History</p>',
  contentJson: null, thumbnail: null, difficulty: 'EASY', estimatedTime: 10,
  currentRevision: null,
  topics: [{ topicId: 't1' }], periods: [{ periodId: 'p1' }],
  characters: [{ characterId: 'c1', role: 'leader' }], events: [{ eventId: 'e1' }],
  media: [{ type: 'IMAGE', url: '/a.png', title: null, description: null, displayOrder: 0 }],
};
const question = {
  id: 'q1', content: 'When?', type: 'SINGLE_CHOICE', points: 1, explanation: null,
  displayOrder: 0, answers: [
    { content: 'A', isCorrect: true, displayOrder: 0 },
    { content: 'B', isCorrect: false, displayOrder: 1 },
  ],
};

describe('Stage 28C admin revision service transaction mocks', () => {
  it('Lesson DRAFT copies taxonomy/media and computes content hash without modifying legacy lesson', async () => {
    const create = vi.fn(async ({ data }: any) => ({ id: 'lr1', ...data }));
    const tx = {
      $queryRaw: vi.fn(async () => []),
      lesson: { findUnique: vi.fn(async () => lesson), update: vi.fn() },
      lessonRevision: { findFirst: vi.fn(async () => ({ version: 2 })), create },
    };
    const result: any = await new AdminLessonRevisionsService(client(tx)).createDraft('lesson1');
    expect(result.version).toBe(3);
    expect(result.status).toBe('DRAFT');
    expect(result.contentHash).toMatch(/^[0-9a-f]{64}$/);
    expect(result.topics.create).toEqual([{ topicId: 't1' }]);
    expect(result.periods.create).toEqual([{ periodId: 'p1' }]);
    expect(result.characters.create).toEqual([{ characterId: 'c1', role: 'leader' }]);
    expect(result.events.create).toEqual([{ eventId: 'e1' }]);
    expect(result.media.create).toHaveLength(1);
    expect(tx.lesson.update).not.toHaveBeenCalled();
  });

  it('Lesson publish rejects a revision owned by another lesson without changing pointer', async () => {
    const tx = {
      $queryRaw: vi.fn(async () => []),
      lesson: { findUnique: vi.fn(async () => ({ id: 'lesson1' })), update: vi.fn() },
      lessonRevision: { findUnique: vi.fn(async () => ({ id: 'lr2', lessonId: 'other', status: 'DRAFT' })), update: vi.fn() },
    };
    await expect(new AdminLessonRevisionsService(client(tx)).publish('lesson1', 'lr2')).rejects.toThrow();
    expect(tx.lesson.update).not.toHaveBeenCalled();
    expect(tx.lessonRevision.update).not.toHaveBeenCalled();
  });

  it('Quiz DRAFT copies questions and answers, preserving version order', async () => {
    const tx = {
      $queryRaw: vi.fn(async () => []),
      quiz: { findUnique: vi.fn(async () => ({
        id: 'quiz1', title: 'History quiz', description: null, passScore: 60, timeLimit: null,
        currentRevision: null, questions: [question],
      })) },
      quizRevision: {
        findFirst: vi.fn(async () => ({ version: 1 })),
        create: vi.fn(async ({ data }: any) => ({ id: 'qr2', ...data })),
      },
    };
    const result: any = await new AdminQuizRevisionsService(client(tx)).createDraft('quiz1');
    expect(result.version).toBe(2);
    expect(result.status).toBe('DRAFT');
    expect(result.questions.create).toHaveLength(1);
    expect(result.questions.create[0].answers.create).toHaveLength(2);
  });

  it('Quiz publish validates questions before updating status or pointer', async () => {
    const tx = {
      $queryRaw: vi.fn(async () => []),
      quiz: { findUnique: vi.fn(async () => ({ id: 'quiz1' })), update: vi.fn() },
      quizRevision: {
        findUnique: vi.fn(async () => ({
          id: 'qr1', quizId: 'quiz1', status: 'DRAFT',
          questions: [{ id: 'q1', points: 1, answers: [{ isCorrect: false }] }],
        })),
        update: vi.fn(),
      },
    };
    await expect(new AdminQuizRevisionsService(client(tx)).publish('quiz1', 'qr1')).rejects.toThrow();
    expect(tx.quiz.update).not.toHaveBeenCalled();
    expect(tx.quizRevision.update).not.toHaveBeenCalled();
  });

  it('Lesson publish switches pointer after publishing revision inside transaction', async () => {
    const order: string[] = [];
    const tx = {
      $queryRaw: vi.fn(async () => []),
      lesson: {
        findUnique: vi.fn(async () => ({ id: 'lesson1' })),
        update: vi.fn(async () => { order.push('pointer'); }),
      },
      lessonRevision: {
        findUnique: vi.fn(async () => ({
          id: 'lr1', lessonId: 'lesson1', status: 'DRAFT',
          title: 'History', content: '<p>History</p>',
        })),
        update: vi.fn(async () => { order.push('publish'); return { id: 'lr1', status: 'PUBLISHED' }; }),
      },
    };
    await new AdminLessonRevisionsService(client(tx)).publish('lesson1', 'lr1');
    expect(order).toEqual(['publish', 'pointer']);
  });
});
