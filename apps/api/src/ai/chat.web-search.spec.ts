import { describe, it, expect, vi } from 'vitest';
import { ChatService } from './chat.service';
import { AI } from '@history-learning/shared';

function setup(enabled = true) {
  const retrieve = vi.fn().mockResolvedValue({ accepted: false, segments: [], sources: [] });
  const searchHistory = vi.fn().mockResolvedValue({ answer: 'Lịch sử', sources: [{ title: 'Nguồn', uri: 'https://example.org/history', index: 0 }], searchQueries: ['lịch sử'] });
  const chat = vi.fn();
  const prisma = { grade: { findUnique: vi.fn().mockResolvedValue({ code: 'GRADE_7', displayOrder: 7, educationLevel: { displayOrder: 2 } }) }, lesson: { findUnique: vi.fn().mockResolvedValue({ status: 'PUBLISHED', grade: { displayOrder: 7, educationLevel: { displayOrder: 2 } } }), findMany: vi.fn().mockResolvedValue([]) } };
  const service = new ChatService({ retrieve }, { chat, searchHistory }, prisma as any, undefined, { get: () => enabled ? 'true' : 'false' } as any);
  const dto = { question: 'Lịch sử thời Trần', history: [], allowWebSearch: true };
  const user = { id: 'u', gradeId: 'g', role: 'USER' };
  return { service, dto, user, searchHistory, retrieve, chat };
}
describe('A212C opt-in web search', () => {
  it('returns distinct web sources and sends only question and grade', async () => {
    const x = setup();
    expect(await x.service.chat(x.dto, x.user)).toMatchObject({ answerMode: 'WEB', sources: [], webSources: [{ index: 0 }] });
    expect(x.searchHistory).toHaveBeenCalledWith(x.dto.question, 7);
    expect(x.chat).not.toHaveBeenCalled();
  });
  it('defaults to internal only', async () => { const x = setup(); await x.service.chat({ ...x.dto, allowWebSearch: undefined }, x.user); expect(x.searchHistory).not.toHaveBeenCalled(); });
  it('honors disabled flag', async () => { const x = setup(false); await x.service.chat(x.dto, x.user); expect(x.searchHistory).not.toHaveBeenCalled(); });
  it('blocks guests', async () => { const x = setup(); await x.service.chat(x.dto); expect(x.searchHistory).not.toHaveBeenCalled(); });
  it('blocks lesson-scoped fallback', async () => { const x = setup(); await x.service.chat({ ...x.dto, lessonId: 'l' }, x.user); expect(x.searchHistory).not.toHaveBeenCalled(); });
  it('rejects invalid evidence', async () => { const x = setup(); x.searchHistory.mockResolvedValue({ answer: 'Unverified', sources: [{ title: 'x', uri: 'javascript:alert(1)', index: 0 }], searchQueries: ['x'] }); expect(await x.service.chat(x.dto, x.user)).toEqual({ answer: AI.NO_CONTEXT_REFUSAL_MESSAGE, sources: [] }); });
  it('does not fabricate an answer on upstream failure', async () => { const x = setup(); x.searchHistory.mockRejectedValue(new Error('quota')); await expect(x.service.chat(x.dto, x.user)).rejects.toThrow('quota'); });
});
