import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { canEnrollCampaign, canContinueEnrollment } from './campaign-policy';

@Injectable()
export class CampaignService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.campaign.findMany({
      where: { status: 'ACTIVE', releases: { some: { status: 'PUBLISHED' } } },
      select: {
        id: true, slug: true, gradeId: true,
        releases: {
          where: { status: 'PUBLISHED' },
          orderBy: { version: 'desc' }, take: 1,
          select: { id: true, version: true, title: true, description: true, thumbnail: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async detail(campaignId: string) {
    const campaign = await this.prisma.campaign.findFirst({
      where: { id: campaignId, status: 'ACTIVE' },
      select: {
        id: true, slug: true, gradeId: true,
        releases: {
          where: { status: 'PUBLISHED' }, orderBy: { version: 'desc' }, take: 1,
          select: {
            id: true, version: true, title: true, description: true, thumbnail: true,
            nodes: {
              orderBy: { displayOrder: 'asc' },
              select: {
                id: true, title: true, description: true, nodeType: true, displayOrder: true,
                prerequisites: { select: { prerequisiteNodeId: true } },
                activities: {
                  orderBy: { displayOrder: 'asc' },
                  select: { id: true, type: true, title: true, isRequired: true, displayOrder: true },
                },
              },
            },
          },
        },
      },
    });
    if (!campaign || campaign.releases.length === 0) throw new NotFoundException('Campaign chưa được xuất bản');
    return campaign;
  }

  mine(userId: string) {
    return this.prisma.campaignEnrollment.findMany({
      where: { userId },
      include: { release: { select: { title: true, version: true, status: true } }, campaign: { select: { slug: true } } },
      orderBy: { startedAt: 'desc' },
    });
  }

  async enroll(userId: string, campaignId: string) {
    return this.prisma.$transaction(async (tx) => {
      // Serialize enrollments for the same user; avoid competing active releases.
      const users = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
      if (users.length === 0) throw new NotFoundException('User không tồn tại');
      const campaign = await tx.campaign.findUnique({
        where: { id: campaignId },
        include: { releases: { where: { status: 'PUBLISHED' }, orderBy: { version: 'desc' }, take: 1 } },
      });
      const release = campaign?.releases[0];
      if (!campaign || !release || !canEnrollCampaign(campaign.status, release.status)) {
        throw new NotFoundException('Campaign chưa mở đăng ký');
      }
      const existing = await tx.campaignEnrollment.findFirst({
        where: { userId, campaignId, status: { in: ['IN_PROGRESS', 'COMPLETED'] } },
        orderBy: { startedAt: 'desc' },
      });
      if (existing) return existing; // keep the original release pinned
      return tx.campaignEnrollment.upsert({
        where: { userId_releaseId: { userId, releaseId: release.id } },
        create: { userId, campaignId, releaseId: release.id },
        update: {},
      });
    });
  }

  async progress(userId: string, enrollmentId: string) {
    const enrollment = await this.prisma.campaignEnrollment.findFirst({
      where: { id: enrollmentId, userId },
      include: {
        release: {
          include: {
            nodes: {
              orderBy: { displayOrder: 'asc' },
              include: {
                prerequisites: { select: { prerequisiteNodeId: true } },
                activities: {
                  orderBy: { displayOrder: 'asc' },
                  select: {
                    id: true,
                    title: true,
                    type: true,
                    isRequired: true,
                    video: { select: { slug: true } },
                    lessonRevision: {
                      select: {
                        lesson: {
                          select: {
                            id: true,
                            slug: true,
                          },
                        },
                      },
                    },
                    quizRevision: {
                      select: {
                        id: true,
                        quizId: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        nodes: { include: { activities: { include: { quizAttempt: { select: { id: true, userId: true, quizRevisionId: true, submittedAt: true, passed: true } } } } } },
      },
    });
    if (!enrollment) throw new NotFoundException('Không tìm thấy lượt tham gia');

    const rewardGrants = await this.prisma.rewardGrant.findMany({
      where: {
        userId,
        campaignId: enrollment.campaignId,
        scope: { in: ['NODE', 'CAMPAIGN'] },
      },
      select: {
        scope: true,
        nodeIdentityId: true,
      },
    });

    const claimedNodeIdentities = new Set(
      rewardGrants
        .filter(
          (grant) =>
            grant.scope === 'NODE' &&
            grant.nodeIdentityId !== null,
        )
        .map((grant) => grant.nodeIdentityId),
    );

    const campaignRewardClaimed = rewardGrants.some(
      (grant) => grant.scope === 'CAMPAIGN',
    );

    const policies = await this.prisma.rewardPolicy.findMany({
      where: { releaseId: enrollment.releaseId },
      select: {
        scope: true, nodeId: true, expAmount: true,
        card: { select: { id: true, slug: true, name: true, type: true, rarity: true, image: true, status: true } },
      },
    });
    const preview = (policy: (typeof policies)[number] | undefined) =>
      policy ? { expAmount: policy.expAmount, card: policy.card } : null;
    const nodePolicies = new Map(policies.filter(p => p.scope === 'NODE').map(p => [p.nodeId, p]));
    const campaignPolicy = policies.find(p => p.scope === 'CAMPAIGN');

    const progressByNode = new Map(enrollment.nodes.map((p) => [p.nodeId, p]));
    return {     
      enrollmentId: enrollment.id,
      releaseId: enrollment.releaseId,
      status: enrollment.status,
      campaignRewardClaimed,
      campaignReward: preview(campaignPolicy),
      nodes: enrollment.release.nodes.map((node) => {
        const record = progressByNode.get(node.id);
        const unlocked = node.prerequisites.every((prereq) =>
          progressByNode.get(prereq.prerequisiteNodeId)?.status === 'COMPLETED',
        );
        return {
          id: node.id,
          title: node.title,
          nodeType: node.nodeType,
          displayOrder: node.displayOrder,
          unlocked,
          status: record?.status ?? 'NOT_STARTED',
          rewardClaimed: claimedNodeIdentities.has(node.identityId),
          reward: preview(nodePolicies.get(node.id)),
         
          activities: node.activities.map((activity) => {
            const evidence = record?.activities.find(p => p.activityId === activity.id);
            const attempt = evidence?.quizAttempt;
            const reviewAttemptId = enrollment.status !== 'ABANDONED' && enrollment.release.status !== 'DRAFT' &&
              activity.type === 'QUIZ' && evidence?.status === 'COMPLETED' && attempt &&
              attempt.userId === userId && attempt.quizRevisionId === activity.quizRevision?.id &&
              attempt.submittedAt && attempt.passed === true ? attempt.id : null;
            return {
            reviewAttemptId,
            ...(activity.type === 'VIDEO' ? { videoSlug: activity.video?.slug ?? null } : {}),
            id: activity.id,
            title: activity.title,
            type: activity.type,
            isRequired: activity.isRequired,
            lessonSlug:
              activity.lessonRevision?.lesson.slug ?? null,
            lessonId:
              activity.lessonRevision?.lesson.id ?? null,
            quizId:
              activity.quizRevision?.quizId ?? null,
            status:
              record?.activities.find(
                (p) => p.activityId === activity.id,
              )?.status ?? 'NOT_STARTED',
          }; }),
        };
      }),
    };
  }

  async startNode(userId: string, nodeId: string) {
    return this.prisma.$transaction(async (tx) => {
      // Lock user to serialize starts with concurrent progress changes for that user.
      const users = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
      if (users.length === 0) throw new NotFoundException('User không tồn tại');
      const node = await tx.campaignNode.findUnique({
        where: { id: nodeId },
        include: { prerequisites: { select: { prerequisiteNodeId: true } } },
      });
      if (!node) throw new NotFoundException('Node không tồn tại');
      const enrollment = await tx.campaignEnrollment.findUnique({
        where: { userId_releaseId: { userId, releaseId: node.releaseId } },
        include: { release: { select: { status: true } } },
      });
      if (!enrollment) throw new NotFoundException('Bạn chưa tham gia Release này');
      if (!canContinueEnrollment(enrollment.status, enrollment.release.status)) {
        throw new ConflictException('Enrollment không thể tiếp tục');
      }
      const prerequisites = await tx.nodeProgress.findMany({
        where: {
          enrollmentId: enrollment.id,
          nodeId: { in: node.prerequisites.map((p) => p.prerequisiteNodeId) },
          status: 'COMPLETED',
        },
        select: { nodeId: true },
      });
      if (prerequisites.length !== node.prerequisites.length) {
        throw new ConflictException('Chưa hoàn thành các Node tiên quyết');
      }
      return tx.nodeProgress.upsert({
        where: { enrollmentId_nodeId: { enrollmentId: enrollment.id, nodeId } },
        create: { enrollmentId: enrollment.id, userId, releaseId: node.releaseId, nodeId },
        update: {},
      });
    });
  }
}
