import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { resolveActivityAccess } from './activity-access';
import { verifyPassingEvidence } from './timed-activity-evidence';
import { activityPublicConfig, parseActivitySubmission, sameActivitySubmission, gradeActivitySubmission } from './activity-submission';

function result(attempt: {id: string; activityId: string; nodeId: string; score: number; passed: boolean; submittedAt: Date}) {
  return {attemptId: attempt.id, activityId: attempt.activityId, nodeId: attempt.nodeId, score: attempt.score, passed: attempt.passed, submittedAt: attempt.submittedAt};
}
@Injectable()
export class CampaignActivityService {
  constructor(private readonly prisma: PrismaService) {}
  get(userId: string, nodeId: string, activityId: string) {
    return this.prisma.$transaction(async tx => {
      const {activity, resolved, progress, enrollment} = await resolveActivityAccess(tx, userId, nodeId, activityId);
      const evidence = await tx.nodeActivityProgress.findUnique({where: {nodeProgressId_activityId: {nodeProgressId: progress.id, activityId}}, include: {activityAttempt: true}});
      const completed = !!(evidence?.status === 'COMPLETED' && evidence.activityAttempt && await verifyPassingEvidence(tx,resolved, evidence.activityAttempt));
      return {activityId, type: activity.type, title: activity.title, config: activityPublicConfig(resolved), completed, canSubmit: !completed && progress.status === 'IN_PROGRESS' && enrollment.status === 'IN_PROGRESS', reviewAttemptId: completed ? evidence?.activityAttemptId : null};
    });
  }
  submit(userId: string, nodeId: string, activityId: string, body: unknown) {
    return this.prisma.$transaction(async tx => {
      const {progress, enrollment, resolved} = await resolveActivityAccess(tx, userId, nodeId, activityId);
      if (resolved.config.kind === 'timed_interaction') throw new ConflictException('Timed Activity yêu cầu Session');
      const submission = parseActivitySubmission(resolved, body);
      const key = {nodeProgressId: progress.id, activityId};
      const previous = await tx.activityAttempt.findUnique({where: {nodeProgressId_activityId_requestKey: {...key, requestKey: submission.requestKey}}});
      if (previous) {
        if (previous.configHash !== resolved.configHash || !sameActivitySubmission(resolved, previous.submission, submission)) throw new ConflictException('requestKey đã được sử dụng với nội dung khác');
        return result(previous);
      }
      if (progress.status !== 'IN_PROGRESS' || enrollment.status !== 'IN_PROGRESS') throw new ConflictException('Node không thể tiếp tục');
      const evidence = await tx.nodeActivityProgress.findUnique({where: {nodeProgressId_activityId: key}, include: {activityAttempt: true}});
      if (evidence?.status === 'COMPLETED') throw new ConflictException('Activity đã hoàn thành');
      if (evidence?.lessonCompletionId || evidence?.quizAttemptId || evidence?.activityAttemptId) throw new ConflictException('Evidence không hợp lệ');
      const grade = gradeActivitySubmission(resolved, submission);
      const attempt = await tx.activityAttempt.create({data: {...key, nodeId, userId, requestKey: submission.requestKey, configHash: resolved.configHash, submission, ...grade}});
      if (grade.passed) {
        const completion = {status: 'COMPLETED' as const, completedAt: attempt.submittedAt, activityAttemptId: attempt.id};
        await tx.nodeActivityProgress.upsert({where: {nodeProgressId_activityId: key}, create: {...key, nodeId, userId, ...completion}, update: completion});
      } else {
        await tx.nodeActivityProgress.upsert({where: {nodeProgressId_activityId: key}, create: {...key, nodeId, userId}, update: {}});
      }
      return result(attempt);
    });
  }
  review(userId: string, attemptId: string) {
    return this.prisma.$transaction(async tx => {
      const attempt = await tx.activityAttempt.findFirst({where: {id: attemptId, userId}});
      if (!attempt) throw new NotFoundException('Attempt không tồn tại');
      await resolveActivityAccess(tx, userId, attempt.nodeId, attempt.activityId);
      return result(attempt);
    });
  }
}
