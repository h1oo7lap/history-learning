import { describe, it, expect, vi } from 'vitest';
import { CampaignCompletionService } from './campaign-completion.service';

function fixture() {
  const lesson = { id: 'a1', type: 'LESSON', isRequired: true, lessonRevisionId: 'l1', quizRevisionId: null, quizRevision: null };
  const quiz = { id: 'a2', type: 'QUIZ', isRequired: true, lessonRevisionId: null, quizRevisionId: 'q1', quizRevision: { passScore: 60 } };
  const node = { id: 'n1', releaseId: 'r1', activities: [lesson, quiz], prerequisites: [] as { prerequisiteNodeId: string }[] };
  const enrollment = { id: 'e1', releaseId: 'r1', status: 'IN_PROGRESS', release: { status: 'PUBLISHED' } };
  const progress = { id: 'p1', status: 'IN_PROGRESS' };
  const attempt = { id: 'qa1', quizRevisionId: 'q1', submittedAt: new Date(), passed: true, score: 3, totalScore: 5 };
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([{ id: 'u1' }]),
    campaignNode: { findUnique: vi.fn().mockResolvedValue(node), count: vi.fn().mockResolvedValue(2) },
    campaignEnrollment: { findUnique: vi.fn().mockResolvedValue(enrollment), update: vi.fn() },
    nodeProgress: { findUnique: vi.fn().mockResolvedValue(progress), count: vi.fn().mockResolvedValueOnce(0).mockResolvedValue(1), update: vi.fn() },
    lessonRevisionCompletion: { findUnique: vi.fn().mockResolvedValue({ id: 'lc1', lessonRevisionId: 'l1' }) },
    quizAttempt: { findMany: vi.fn().mockResolvedValue([attempt]) },
    nodeActivityProgress: { upsert: vi.fn() },
  };
  const prisma = { $transaction: vi.fn(async (cb: (t: typeof tx) => Promise<unknown>) => cb(tx)) };
  const service = new CampaignCompletionService(prisma as unknown as ConstructorParameters<typeof CampaignCompletionService>[0]);
  return { tx, node, enrollment, progress, attempt, run: () => service.syncNode('u1', 'n1') };
}

describe('CampaignCompletionService — exact revision evidence', () => {
  it('completes node using exact lesson and quiz evidence at pass threshold', async () => {
    const f = fixture();
    expect(await f.run()).toMatchObject({ nodeCompleted: true, campaignCompleted: false });
    expect(f.tx.lessonRevisionCompletion.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { userId_lessonRevisionId: { userId: 'u1', lessonRevisionId: 'l1' } } }));
    expect(f.tx.quizAttempt.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'u1', quizRevisionId: 'q1', submittedAt: { not: null }, passed: true } }));
    expect(f.tx.nodeActivityProgress.upsert).toHaveBeenCalledTimes(2);
    expect(f.tx.nodeActivityProgress.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ activityId: 'a1', lessonCompletionId: 'lc1', quizAttemptId: null }) }));
    expect(f.tx.nodeActivityProgress.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ activityId: 'a2', quizAttemptId: 'qa1', lessonCompletionId: null }) }));
    expect(f.tx.nodeProgress.update).toHaveBeenCalledTimes(1);
  });
  it('rejects mismatched lesson evidence', async () => {
    const f = fixture(); f.tx.lessonRevisionCompletion.findUnique.mockResolvedValue({ id: 'lc2', lessonRevisionId: 'l2' });
    expect(await f.run()).toMatchObject({ nodeCompleted: false });
    expect(f.tx.nodeActivityProgress.upsert).toHaveBeenCalledTimes(1);
    expect(f.tx.nodeProgress.update).not.toHaveBeenCalled();
  });
  it.each([
    ['wrong revision', { quizRevisionId: 'q2' }],
    ['below threshold', { score: 2 }],
    ['failed', { passed: false }],
    ['unsubmitted', { submittedAt: null }],
    ['zero total', { totalScore: 0 }],
    ['missing score', { score: null }],
  ])('rejects quiz evidence: %s', async (_label, patch) => {
    const f = fixture(); f.tx.quizAttempt.findMany.mockResolvedValue([{ ...f.attempt, ...patch }]);
    expect(await f.run()).toMatchObject({ nodeCompleted: false });
    expect(f.tx.nodeActivityProgress.upsert).toHaveBeenCalledTimes(1);
    expect(f.tx.nodeProgress.update).not.toHaveBeenCalled();
  });
  it('does not complete when lesson evidence is absent', async () => {
    const f = fixture(); f.tx.lessonRevisionCompletion.findUnique.mockResolvedValue(null);
    expect(await f.run()).toMatchObject({ nodeCompleted: false });
    expect(f.tx.nodeProgress.update).not.toHaveBeenCalled();
  });
  it('blocks unmet prerequisites', async () => {
    const f = fixture(); f.node.prerequisites.push({ prerequisiteNodeId: 'n0' });
    await expect(f.run()).rejects.toThrow('Chưa hoàn thành Node tiên quyết');
    expect(f.tx.nodeActivityProgress.upsert).not.toHaveBeenCalled();
  });
  it('blocks DRAFT release', async () => {
    const f = fixture(); f.enrollment.release.status = 'DRAFT';
    await expect(f.run()).rejects.toThrow('Enrollment không thể tiếp tục');
    expect(f.tx.nodeActivityProgress.upsert).not.toHaveBeenCalled();
  });
  it('blocks sync before node start', async () => {
    const f = fixture(); f.tx.nodeProgress.findUnique.mockResolvedValue(null);
    await expect(f.run()).rejects.toThrow('Cần bắt đầu Node trước khi đồng bộ');
  });
  it('does not rewrite completed node in ongoing enrollment', async () => {
    const f = fixture(); f.progress.status = 'COMPLETED';
    expect(await f.run()).toMatchObject({ nodeCompleted: true, alreadyCompleted: true });
    expect(f.tx.nodeActivityProgress.upsert).not.toHaveBeenCalled();
    expect(f.tx.nodeProgress.update).not.toHaveBeenCalled();
  });
  it('completes enrollment when all nodes are complete', async () => {
    const f = fixture(); f.tx.campaignNode.count.mockResolvedValue(1);
    expect(await f.run()).toMatchObject({ nodeCompleted: true, campaignCompleted: true });
    expect(f.tx.campaignEnrollment.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'e1' }, data: expect.objectContaining({ status: 'COMPLETED' }) }));
  });
});

describe('Completed enrollment sync', () => {
  it('returns completed state without writes', async () => { const f=fixture(); f.enrollment.status='COMPLETED'; f.progress.status='COMPLETED'; expect(await f.run()).toMatchObject({alreadyCompleted:true,campaignCompleted:true}); expect(f.tx.nodeActivityProgress.upsert).not.toHaveBeenCalled(); expect(f.tx.nodeProgress.update).not.toHaveBeenCalled(); expect(f.tx.campaignEnrollment.update).not.toHaveBeenCalled(); });
  it('rejects inconsistent incomplete node', async () => { const f=fixture(); f.enrollment.status='COMPLETED'; await expect(f.run()).rejects.toThrow('Enrollment'); });
  it('rejects abandoned completed node', async () => { const f=fixture(); f.enrollment.status='ABANDONED'; f.progress.status='COMPLETED'; await expect(f.run()).rejects.toThrow('Enrollment'); });
});
