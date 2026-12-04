import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { canContinueEnrollment } from './campaign-policy';

/** Call inside the same transaction as the protected operation. */
export async function resolveCampaignRevision(
  tx: Prisma.TransactionClient, userId: string, nodeId: string,
  type: 'LESSON' | 'QUIZ', mode: 'EXECUTE' | 'READ' = 'EXECUTE',
) {
  const users = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
  if (!users.length) throw new NotFoundException('User không tồn tại');
  const node = await tx.campaignNode.findUnique({
    where: { id: nodeId },
    include: { prerequisites: { select: { prerequisiteNodeId: true } }, activities: {
      where: { type }, include: { lessonRevision: true, quizRevision: true },
    } },
  });
  if (!node) throw new NotFoundException('Node không tồn tại');
  const enrollment = await tx.campaignEnrollment.findUnique({
    where: { userId_releaseId: { userId, releaseId: node.releaseId } },
    include: { release: { select: { status: true } } },
  });
  if (!enrollment) throw new NotFoundException('Chưa tham gia Release');
  const review = mode === 'READ' && enrollment.status === 'COMPLETED' && enrollment.release.status !== 'DRAFT';
  if (!review && !canContinueEnrollment(enrollment.status, enrollment.release.status)) throw new ConflictException('Enrollment không thể tiếp tục');
  const progress = await tx.nodeProgress.findUnique({ where: { enrollmentId_nodeId: { enrollmentId: enrollment.id, nodeId } } });
  if (!progress) throw new ConflictException('Cần bắt đầu Node');
  if (review && progress.status !== 'COMPLETED') throw new ConflictException('Node chưa hoàn thành');
  if (mode === 'EXECUTE' && type === 'QUIZ' && progress.status === 'COMPLETED') throw new ConflictException('Node đã hoàn thành');
  const count = await tx.nodeProgress.count({ where: { enrollmentId: enrollment.id, nodeId: { in: node.prerequisites.map(p => p.prerequisiteNodeId) }, status: 'COMPLETED' } });
  if (count !== node.prerequisites.length) throw new ConflictException('Chưa hoàn thành Node tiên quyết');
  if (node.activities.length !== 1) throw new ConflictException('Node phải có đúng một Activity thuộc loại yêu cầu');
  const activity = node.activities[0]!;
  if (type === 'LESSON') {
    const revision = activity.lessonRevision;
    if (!revision || revision.status !== 'PUBLISHED' || activity.quizRevisionId) throw new ConflictException('LessonRevision không hợp lệ hoặc chưa publish');
    if (review && !await tx.lessonRevisionCompletion.findUnique({ where: { userId_lessonRevisionId: { userId, lessonRevisionId: revision.id } } })) throw new ConflictException('Lesson chưa hoàn thành');
    return { type: 'LESSON' as const, activityId: activity.id, revisionId: revision.id, lessonId: revision.lessonId };
  }
  const revision = activity.quizRevision;
  if (!revision || revision.status !== 'PUBLISHED' || activity.lessonRevisionId) throw new ConflictException('QuizRevision không hợp lệ hoặc chưa publish');
  return { type: 'QUIZ' as const, activityId: activity.id, revisionId: revision.id, quizId: revision.quizId };
}
