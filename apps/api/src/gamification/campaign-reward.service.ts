import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';

export type CampaignRewardRequest =
  | { userId: string; scope: 'NODE'; nodeId: string }
  | { userId: string; scope: 'CAMPAIGN'; releaseId: string };

@Injectable()
export class CampaignRewardService {
  constructor(private readonly prisma: PrismaService) {}

  /** Atomic grant. Requires Stage 12 partial unique indexes to be installed. */
  async claim(request: CampaignRewardRequest) {
    const { userId, scope } = request;
    if (!userId) throw new BadRequestException('Missing userId');

    return this.prisma.$transaction(async (tx) => {
      let releaseId: string;
      let campaignId: string;
      let nodeIdentityId: string | null = null;
      let policyNodeId: string | null = null;

      if (scope === 'NODE') {
        const progress = await tx.nodeProgress.findFirst({
          where: { userId, nodeId: request.nodeId, status: 'COMPLETED' },
          include: { node: true, enrollment: true },
          orderBy: { completedAt: 'desc' },
        });
        if (!progress || progress.enrollment.status === 'ABANDONED') {
          throw new BadRequestException('Node has not been completed');
        }
        releaseId = progress.releaseId;
        campaignId = progress.enrollment.campaignId;
        nodeIdentityId = progress.node.identityId;
        policyNodeId = progress.nodeId;
      } else {
        const enrollment = await tx.campaignEnrollment.findFirst({
          where: { userId, releaseId: request.releaseId, status: 'COMPLETED' },
        });
        if (!enrollment) throw new BadRequestException('Campaign has not been completed');
        releaseId = enrollment.releaseId;
        campaignId = enrollment.campaignId;
      }

      // Serializes all claims by this user. A retry observes a committed prior grant.
      await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${userId} FOR UPDATE`;
      const existing = await tx.rewardGrant.findFirst({
        where: { userId, campaignId, scope, nodeIdentityId },
      });
      if (existing) return { alreadyClaimed: true, grant: existing, expGained: 0, cardGranted: false };

      const policy = await tx.rewardPolicy.findFirst({
        where: { releaseId, scope, nodeId: policyNodeId },
      });
      if (!policy) throw new NotFoundException('Reward policy not found');
      if (policy.expAmount < 0) throw new BadRequestException('Invalid EXP amount');

      if (policy.cardId) {
        // Lock the card row so its status cannot change before the grant commits.
        await tx.$queryRaw`SELECT id FROM "history_cards" WHERE id = ${policy.cardId} FOR SHARE`;
        const card = await tx.historyCard.findUnique({
          where: { id: policy.cardId }, select: { status: true },
        });
        if (!card || card.status !== 'ACTIVE') {
          throw new BadRequestException('Reward card is unavailable');
        }
      }

      const grant = await tx.rewardGrant.create({
        data: {
          userId, campaignId, releaseId, nodeIdentityId, scope, policyId: policy.id,
          grantedExp: policy.expAmount, cardId: policy.cardId, cardGranted: false,
        },
      });

      let expTransactionId: string | null = null;
      if (policy.expAmount > 0) {
        const exp = await tx.expTransaction.create({
          data: {
            userId,
            type: scope === 'NODE' ? 'NODE_COMPLETION' : 'CAMPAIGN_COMPLETION',
            referenceId: scope === 'NODE' ? nodeIdentityId! : campaignId,
            amount: policy.expAmount,
            description: scope === 'NODE' ? 'Hoàn thành chặng học' : 'Hoàn thành chiến dịch',
          },
        });
        expTransactionId = exp.id;
        await tx.user.update({ where: { id: userId }, data: { totalExp: { increment: policy.expAmount } } });
      }

      let cardGranted = false;
      if (policy.cardId) {
        const inserted = await tx.userCard.createMany({
          data: [{ userId, cardId: policy.cardId }],
          skipDuplicates: true,
        });
        cardGranted = inserted.count === 1;
      }

      const finalGrant = await tx.rewardGrant.update({
        where: { id: grant.id },
        data: { expTransactionId, cardGranted },
      });
      return { alreadyClaimed: false, grant: finalGrant, expGained: policy.expAmount, cardGranted };
    });
  }
}
