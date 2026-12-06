import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { resolveActivityConfig } from './activity-config';

export async function resolveStartedActivity(tx: Prisma.TransactionClient, userId: string, nodeId: string, activityId: string) {
  const users = await tx.$queryRaw<Array<{id: string}>>`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
  if (!users.length) throw new NotFoundException('User không tồn tại');
  const node = await tx.campaignNode.findUnique({where: {id: nodeId}, include: {prerequisites: true}});
  if (!node) throw new NotFoundException('Node không tồn tại');
  const enrollment = await tx.campaignEnrollment.findUnique({where: {userId_releaseId: {userId, releaseId: node.releaseId}}, include: {release: true}});
  if (!enrollment) throw new NotFoundException('Chưa tham gia Release');
  if (enrollment.status === 'ABANDONED' || enrollment.release.status === 'DRAFT') throw new ConflictException('Enrollment không thể tiếp tục');
  const progress = await tx.nodeProgress.findUnique({where: {enrollmentId_nodeId: {enrollmentId: enrollment.id, nodeId}}});
  if (!progress || progress.userId !== userId) throw new ConflictException('Cần bắt đầu Node');
  if (enrollment.status === 'COMPLETED' && progress.status !== 'COMPLETED') throw new ConflictException('Node chưa hoàn thành');
  const count = await tx.nodeProgress.count({where: {enrollmentId: enrollment.id, nodeId: {in: node.prerequisites.map(p => p.prerequisiteNodeId)}, status: 'COMPLETED'}});
  if (count !== node.prerequisites.length) throw new ConflictException('Chưa hoàn thành Node tiên quyết');
  // Keep configuration stable for the duration of the transaction.
  await tx.$queryRaw`SELECT id FROM node_activities WHERE id = ${activityId} AND "nodeId" = ${nodeId} FOR SHARE`;
  const activity = await tx.nodeActivity.findUnique({where: {id: activityId}});
  if (!activity || activity.nodeId !== nodeId) throw new NotFoundException('Activity không tồn tại');
  return {activity, progress, enrollment};
}

export async function resolveActivityAccess(tx: Prisma.TransactionClient, userId: string, nodeId: string, activityId: string) {
  const {activity, progress, enrollment} = await resolveStartedActivity(tx, userId, nodeId, activityId);
  const resolved = resolveActivityConfig(activity);
  if (!resolved) throw new ConflictException('Activity chưa được hỗ trợ hoặc config không hợp lệ');
  return {activity, progress, enrollment, resolved};
}
