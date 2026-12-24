import { resolveActivityConfig } from './activity-config';
import { verifyPassingEvidence } from './timed-activity-evidence';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { areRequiredActivitiesComplete, canContinueEnrollment, canReuseLessonCompletion, canReuseQuizAttempt } from './campaign-policy';

/** Syncs only server-verified revision evidence. Client never supplies completion status. */
@Injectable()
export class CampaignCompletionService {
  constructor(private readonly prisma: PrismaService) {}

  async syncNode(userId: string, nodeId: string) {
    return this.prisma.$transaction(async (tx) => {
      // Serialize all campaign progress mutations for a user (also used by B1 startNode).
      const users = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
      if (!users.length) throw new NotFoundException('User không tồn tại');

      const node = await tx.campaignNode.findUnique({
        where: { id: nodeId },
        include: {
          activities: { orderBy: { displayOrder: 'asc' }, include: { quizRevision: { select: { quizId: true, passScore: true, _count: { select: { questions: true } } } } } },
          prerequisites: { select: { prerequisiteNodeId: true } },
        },
      });
      if (!node) throw new NotFoundException('Node không tồn tại');

      const enrollment = await tx.campaignEnrollment.findUnique({
        where: { userId_releaseId: { userId, releaseId: node.releaseId } },
        include: { release: { select: { status: true } } },
      });
      if (!enrollment) throw new NotFoundException('Chưa tham gia Release');
      if (enrollment.status === 'ABANDONED' || enrollment.release.status === 'DRAFT') {
        throw new ConflictException('Enrollment không thể tiếp tục');
      }

      const progress = await tx.nodeProgress.findUnique({
        where: { enrollmentId_nodeId: { enrollmentId: enrollment.id, nodeId } },
      });
      if (!progress) throw new ConflictException('Cần bắt đầu Node trước khi đồng bộ');
      if (progress.status === 'COMPLETED') {
        return { nodeId, nodeCompleted: true, alreadyCompleted: true, campaignCompleted: enrollment.status === 'COMPLETED' };
      }

      if (!canContinueEnrollment(enrollment.status, enrollment.release.status)) {
        throw new ConflictException('Enrollment không thể tiếp tục');
      }

      const completedPrerequisites = await tx.nodeProgress.count({
        where: {
          enrollmentId: enrollment.id,
          nodeId: { in: node.prerequisites.map((p) => p.prerequisiteNodeId) },
          status: 'COMPLETED',
        },
      });
      if (completedPrerequisites !== node.prerequisites.length) {
        throw new ConflictException('Chưa hoàn thành Node tiên quyết');
      }

      const results: Array<{ activityId: string; required: boolean; completed: boolean }> = [];
      for (const activity of node.activities) {
        if (activity.type === 'VIDEO') {
          const evidence = activity.videoId && await tx.videoProgress.findUnique({
            where: { userId_videoId_scopeKey: { userId, videoId: activity.videoId, scopeKey: activity.id } },
            select: { completedAt: true, activityId: true },
          });
          results.push({ activityId: activity.id, required: activity.isRequired,
            completed: !!(evidence && evidence.activityId === activity.id && evidence.completedAt) });
          continue;
        }
        if (activity.type !== 'LESSON' && activity.type !== 'QUIZ') {
          await tx.$queryRaw`SELECT id FROM node_activities WHERE id = ${activity.id} FOR SHARE`;
          const current = await tx.nodeActivity.findUnique({where: {id: activity.id}});
          const resolved = current && resolveActivityConfig(current);
          if (!resolved) {
            if (activity.isRequired) throw new ConflictException(`Activity ${activity.id} chưa được hỗ trợ`);
            results.push({activityId: activity.id, required: false, completed: false});
            continue;
          }
          const evidence = await tx.nodeActivityProgress.findUnique({where: {nodeProgressId_activityId: {nodeProgressId: progress.id, activityId: activity.id}}, include: {activityAttempt: true}});
          const attempt = evidence?.activityAttempt;
          const completed = !!(evidence?.status === 'COMPLETED' && attempt && attempt.userId === userId && attempt.nodeId === nodeId && attempt.activityId === activity.id && attempt.nodeProgressId === progress.id && await verifyPassingEvidence(tx,resolved, attempt));
          results.push({activityId: activity.id, required: activity.isRequired, completed});
          continue;
        }

        let lessonCompletionId: string | null = null;
        let quizAttemptId: string | null = null;
        if (activity.type === 'LESSON' && activity.lessonRevisionId) {
          const evidence = await tx.lessonRevisionCompletion.findUnique({
            where: { userId_lessonRevisionId: { userId, lessonRevisionId: activity.lessonRevisionId } },
            select: { id: true, lessonRevisionId: true },
          });
          if (evidence && canReuseLessonCompletion(evidence.lessonRevisionId, activity.lessonRevisionId)) {
            lessonCompletionId = evidence.id;
          }
        }
        if (activity.type === 'QUIZ' && activity.quizRevisionId && activity.quizRevision) {
          const isFallbackRevision = activity.quizRevision._count?.questions === 0;
          const attempts = await tx.quizAttempt.findMany({
            where: isFallbackRevision && activity.quizRevision.quizId
              ? { userId, quizId: activity.quizRevision.quizId, quizRevisionId: null, submittedAt: { not: null }, passed: true }
              : { userId, quizRevisionId: activity.quizRevisionId, submittedAt: { not: null }, passed: true },
            orderBy: { submittedAt: 'desc' },
            select: { id: true, quizRevisionId: true, submittedAt: true, passed: true, score: true, totalScore: true },
          });
          const evidence = attempts.find((attempt) =>
            canReuseQuizAttempt({
              attemptedRevisionId: attempt.quizRevisionId ?? (isFallbackRevision ? activity.quizRevisionId! : ''),
              requiredRevisionId: activity.quizRevisionId!,
              submitted: !!attempt.submittedAt,
              passed: attempt.passed === true,
              score: attempt.score !== null && attempt.totalScore !== null && attempt.totalScore > 0
                ? (attempt.score / attempt.totalScore) * 100 : null,
              requiredPassScore: activity.quizRevision!.passScore,
            }),
          );
          quizAttemptId = evidence?.id ?? null;
        }
        const completed = lessonCompletionId !== null || quizAttemptId !== null;
        if (completed) {
          await tx.nodeActivityProgress.upsert({
            where: { nodeProgressId_activityId: { nodeProgressId: progress.id, activityId: activity.id } },
            create: {
              nodeProgressId: progress.id, nodeId, userId, activityId: activity.id,
              status: 'COMPLETED', completedAt: new Date(), lessonCompletionId, quizAttemptId,
            },
            update: { status: 'COMPLETED', completedAt: new Date(), lessonCompletionId, quizAttemptId },
          });
        }
        results.push({ activityId: activity.id, required: activity.isRequired, completed });
      }

      const nodeCompleted = areRequiredActivitiesComplete(results.map((r) => ({ required: r.required, completed: r.completed })));
      if (nodeCompleted) {
        await tx.nodeProgress.update({ where: { id: progress.id }, data: { status: 'COMPLETED', completedAt: new Date() } });
      }

      let campaignCompleted = false;
      if (nodeCompleted) {
        const totalNodes = await tx.campaignNode.count({ where: { releaseId: enrollment.releaseId } });
        const completedNodes = await tx.nodeProgress.count({
          where: { enrollmentId: enrollment.id, status: 'COMPLETED' },
        });
        campaignCompleted = totalNodes > 0 && totalNodes === completedNodes;
        if (campaignCompleted) {
          await tx.campaignEnrollment.update({
            where: { id: enrollment.id }, data: { status: 'COMPLETED', completedAt: new Date() },
          });
        }
      }
      return { nodeId, nodeCompleted, campaignCompleted, activities: results };
    });
  }
}
