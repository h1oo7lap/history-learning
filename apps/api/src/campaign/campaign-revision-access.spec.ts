import { describe, expect, it, vi } from 'vitest';
import { resolveCampaignRevision } from './campaign-revision-access';
function fixture() {
  const activity = { id: 'a', lessonRevisionId: 'v1', quizRevisionId: null as string | null, lessonRevision: { id: 'v1', lessonId: 'l', status: 'PUBLISHED' }, quizRevision: null };
  const node = { releaseId: 'r', prerequisites: [{ prerequisiteNodeId: 'prev' }], activities: [activity] };
  const enrollment = { id: 'e', status: 'IN_PROGRESS', release: { status: 'PUBLISHED' } };
  const tx = { lessonRevisionCompletion: { findUnique: vi.fn().mockResolvedValue({id:'lc'}) }, $queryRaw: vi.fn().mockResolvedValue([{id:'u'}]), campaignNode: {findUnique: vi.fn().mockResolvedValue(node)}, campaignEnrollment: {findUnique: vi.fn().mockResolvedValue(enrollment)}, nodeProgress: {findUnique: vi.fn().mockResolvedValue({id:'p'}), count: vi.fn().mockResolvedValue(1)} };
  return { activity, node, enrollment, tx, run: (type: 'LESSON' | 'QUIZ' = 'LESSON', mode: 'READ' | 'EXECUTE' = 'EXECUTE') => resolveCampaignRevision(tx as unknown as Parameters<typeof resolveCampaignRevision>[0], 'u', 'n', type, mode) };
}
describe('Campaign revision access', () => {
  it('returns pinned lesson', async () => { const f=fixture(); expect(await f.run()).toEqual({type:'LESSON', activityId:'a', revisionId:'v1', lessonId:'l'}); });
  it('returns pinned quiz', async () => { const f=fixture(); f.tx.campaignNode.findUnique.mockResolvedValue({...f.node, activities:[{id:'q', lessonRevisionId:null, quizRevisionId:'q1', quizRevision:{id:'q1',quizId:'quiz',status:'PUBLISHED'}}]}); expect(await f.run('QUIZ')).toEqual({type:'QUIZ',activityId:'q',revisionId:'q1',quizId:'quiz'}); });
  it('rejects missing user', async () => {const f=fixture(); f.tx.$queryRaw.mockResolvedValue([]); await expect(f.run()).rejects.toThrow('User');});
  it('rejects missing node', async () => {const f=fixture(); f.tx.campaignNode.findUnique.mockResolvedValue(null); await expect(f.run()).rejects.toThrow('Node không tồn tại');});
  it('rejects missing enrollment', async () => {const f=fixture(); f.tx.campaignEnrollment.findUnique.mockResolvedValue(null); await expect(f.run()).rejects.toThrow('Chưa tham gia');});
  it('rejects draft release', async () => {const f=fixture(); f.enrollment.release.status='DRAFT'; await expect(f.run()).rejects.toThrow('Enrollment');});
  it('rejects abandoned enrollment', async () => {const f=fixture(); f.enrollment.status='ABANDONED'; await expect(f.run()).rejects.toThrow('Enrollment');});
  it('rejects unstarted node', async () => {const f=fixture(); f.tx.nodeProgress.findUnique.mockResolvedValue(null); await expect(f.run()).rejects.toThrow('Cần bắt đầu');});
  it('rejects unmet prerequisite', async () => {const f=fixture(); f.tx.nodeProgress.count.mockResolvedValue(0); await expect(f.run()).rejects.toThrow('tiên quyết');});
  it('rejects ambiguous activities', async () => {const f=fixture(); f.node.activities.push(f.activity); await expect(f.run()).rejects.toThrow('đúng một');});
  it('rejects draft revision', async () => {const f=fixture(); f.activity.lessonRevision.status='DRAFT'; await expect(f.run()).rejects.toThrow('chưa publish');});
  it('allows retired release for active enrollment', async () => {const f=fixture(); f.enrollment.release.status='RETIRED'; expect(await f.run()).toMatchObject({revisionId:'v1'});});
});

describe('Completed enrollment review', () => {
  it('allows exact completed lesson read', async () => { const f=fixture(); f.enrollment.status='COMPLETED'; f.tx.nodeProgress.findUnique.mockResolvedValue({id:'p',status:'COMPLETED'}); expect(await f.run('LESSON','READ')).toMatchObject({revisionId:'v1'}); });
  it('rejects missing lesson evidence', async () => { const f=fixture(); f.enrollment.status='COMPLETED'; f.tx.nodeProgress.findUnique.mockResolvedValue({id:'p',status:'COMPLETED'}); f.tx.lessonRevisionCompletion.findUnique.mockResolvedValue(null); await expect(f.run('LESSON','READ')).rejects.toThrow('Lesson chưa hoàn thành'); });
  it('rejects execution after enrollment completion', async () => { const f=fixture(); f.enrollment.status='COMPLETED'; await expect(f.run()).rejects.toThrow('Enrollment'); });
  it('rejects abandoned review', async () => { const f=fixture(); f.enrollment.status='ABANDONED'; await expect(f.run('LESSON','READ')).rejects.toThrow('Enrollment'); });
  it('rejects completed node quiz start', async () => { const f=fixture(); f.tx.nodeProgress.findUnique.mockResolvedValue({id:'p',status:'COMPLETED'}); await expect(f.run('QUIZ')).rejects.toThrow('Node đã hoàn thành'); });
});
