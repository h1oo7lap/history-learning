import { createHash } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { scopeFilters } from '../common/admin-scope';
import { resolveActivityConfig } from './activity-config';
import { publishDraftRelease } from './campaign-release-publish';

@Injectable()
export class AdminCampaignService {
  constructor(private readonly db: PrismaService) {}

  private async runInDraft<T>(
    releaseId: string,
    work: (tx: Prisma.TransactionClient, campaignId: string) => Promise<T>,
  ): Promise<T> {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`LOCK TABLE campaign_releases, campaign_nodes, node_prerequisites, node_activities, lesson_revisions, quiz_revisions, lessons, quizzes, reward_policies IN SHARE ROW EXCLUSIVE MODE`;
      const release = await tx.campaignRelease.findUnique({ where: { id: releaseId } });
      if (!release || release.status !== 'DRAFT') {
        throw new ConflictException('Expected DRAFT release');
      }
      return work(tx, release.campaignId);
    });
  }

  async dashboard(scope?: string) {
    const f = scopeFilters(scope);
    const [users, lessons, quizzes, campaigns, cards, enrollments] = await Promise.all([
      this.db.user.count({ where: f.user }),
      this.db.lesson.count({ where: f.lesson }),
      this.db.quiz.count({ where: f.quiz }),
      this.db.campaign.count({ where: f.campaign }),
      this.db.historyCard.count({ where: f.card }),
      this.db.campaignEnrollment.count({ where: f.enrollment }),
    ]);
    return { users, lessons, quizzes, campaigns, cards, enrollments };
  }

  listCampaigns() {
    return this.db.campaign.findMany({
      orderBy: { createdAt: 'desc' },
      include: { grade: true, releases: { orderBy: { version: 'desc' } } },
    });
  }

  createCampaign(dto: { slug: string; gradeId: string; title: string }) {
    return this.db.campaign.create({
      data: {
        slug: dto.slug,
        gradeId: dto.gradeId,
        releases: { create: { version: 1, title: dto.title } },
      },
    });
  }

  async options() {
    const [grades, lessons, quizzes, cards, videos] = await Promise.all([
      this.db.grade.findMany({ orderBy: { displayOrder: 'asc' } }),
      this.db.lesson.findMany({
        where: { status: 'PUBLISHED' },
        select: {
          id: true,
          slug: true,
          title: true,
          gradeId: true,
          grade: { select: { name: true } },
          revisions: {
            where: { status: 'PUBLISHED' },
            orderBy: { version: 'desc' },
            take: 1,
            select: { id: true, version: true },
          },
        },
        orderBy: { title: 'asc' },
      }),
      this.db.quiz.findMany({
        where: { status: 'PUBLISHED' },
        select: {
          id: true,
          title: true,
          lessons: { select: { lesson: { select: { gradeId: true } } } },
          revisions: {
            where: { status: 'PUBLISHED' },
            orderBy: { version: 'desc' },
            take: 1,
            select: { id: true, version: true },
          },
        },
        orderBy: { title: 'asc' },
      }),
      this.db.historyCard.findMany({ where: { status: 'ACTIVE' }, select: { id: true, name: true } }),
      this.db.historicalVideo.findMany({
        where: { status: 'PUBLISHED' },
        select: { id: true, title: true, gradeId: true, slug: true },
        orderBy: { title: 'asc' },
      }),
    ]);
    return {
      grades,
      lessons: lessons.map((l) => ({
        id: l.revisions[0]?.id ?? l.id,
        lessonId: l.id,
        slug: l.slug,
        title: l.title,
        version: l.revisions[0]?.version ?? 1,
        lesson: { gradeId: l.gradeId, gradeName: l.grade?.name },
      })),
      quizzes: quizzes.map((q) => ({
        id: q.revisions[0]?.id ?? q.id,
        quizId: q.id,
        title: q.title,
        version: q.revisions[0]?.version ?? 1,
        quiz: { lessons: q.lessons },
      })),
      cards,
      videos,
    };
  }

  async revisionLibrary() {
    const [lessons, quizzes] = await Promise.all([
      this.db.lesson.findMany({
        select: {
          id: true,
          title: true,
          slug: true,
          grade: { select: { code: true } },
          revisions: {
            select: { id: true, title: true, version: true, status: true },
            orderBy: { version: 'desc' },
          },
        },
      }),
      this.db.quiz.findMany({
        select: {
          id: true,
          title: true,
          grade: { select: { code: true } },
          lessons: { select: { lesson: { select: { slug: true, grade: { select: { code: true } } } } } },
          revisions: {
            select: { id: true, title: true, version: true, status: true },
            orderBy: { version: 'desc' },
          },
        },
      }),
    ]);
    return { lessons, quizzes };
  }

  getReleaseDetail(id: string) {
    return this.db.campaignRelease.findUniqueOrThrow({
      where: { id },
      include: {
        nodes: {
          orderBy: { displayOrder: 'asc' },
          include: { identity: true, activities: true, prerequisites: true },
        },
        policies: true,
      },
    });
  }

  cloneRelease(id: string) {
    return this.db.$transaction(
      async (tx) => {
        await tx.$executeRaw`LOCK TABLE campaign_releases, campaign_nodes, node_prerequisites, node_activities, lesson_revisions, quiz_revisions, lessons, quizzes, reward_policies IN SHARE ROW EXCLUSIVE MODE`;
        const source = await tx.campaignRelease.findUniqueOrThrow({
          where: { id },
          include: {
            nodes: { include: { activities: true, prerequisites: true } },
            policies: true,
          },
        });
        if (source.status !== 'PUBLISHED') throw new ConflictException('Expected PUBLISHED release');

        const last = await tx.campaignRelease.findFirstOrThrow({
          where: { campaignId: source.campaignId },
          orderBy: { version: 'desc' },
        });
        if (last.status === 'DRAFT') throw new ConflictException('Existing draft');

        const target = await tx.campaignRelease.create({
          data: {
            campaignId: source.campaignId,
            version: last.version + 1,
            title: source.title,
            description: source.description,
            thumbnail: source.thumbnail,
          },
        });

        const ids = new Map<string, string>();
        for (const n of source.nodes) {
          const copy = await tx.campaignNode.create({
            data: {
              campaignId: n.campaignId,
              releaseId: target.id,
              identityId: n.identityId,
              title: n.title,
              description: n.description,
              nodeType: n.nodeType,
              displayOrder: n.displayOrder,
              positionX: n.positionX,
              positionY: n.positionY,
            },
          });
          ids.set(n.id, copy.id);
          for (const a of n.activities) {
            const { id: oldId, nodeId, ...fields } = a;
            void oldId;
            void nodeId;
            await tx.nodeActivity.create({
              data: {
                ...fields,
                nodeId: copy.id,
                config:
                  a.config === null ? Prisma.DbNull : (a.config as Prisma.InputJsonValue),
              },
            });
          }
        }

        const mapped = (key: string) => {
          const value = ids.get(key);
          if (!value) throw new ConflictException('Missing node mapping');
          return value;
        };

        for (const n of source.nodes) {
          for (const p of n.prerequisites) {
            await tx.nodePrerequisite.create({
              data: {
                releaseId: target.id,
                nodeId: mapped(p.nodeId),
                prerequisiteNodeId: mapped(p.prerequisiteNodeId),
              },
            });
          }
        }

        for (const p of source.policies) {
          await tx.rewardPolicy.create({
            data: {
              releaseId: target.id,
              nodeId: p.nodeId ? mapped(p.nodeId) : null,
              scope: p.scope,
              expAmount: p.expAmount,
              cardId: p.cardId,
            },
          });
        }

        return target;
      },
      { timeout: 30000 },
    );
  }

  publishRelease(id: string) {
    return this.runInDraft(id, async (tx) => {
      try {
        return await publishDraftRelease(tx, id);
      } catch (e) {
        throw new BadRequestException(e instanceof Error ? e.message : 'Publish failed');
      }
    });
  }

  createNode(
    releaseId: string,
    dto: {
      stableKey: string;
      title: string;
      displayOrder: number;
      nodeType: 'LEARNING' | 'CHALLENGE' | 'BOSS';
    },
  ) {
    return this.runInDraft(releaseId, async (tx, campaignId) => {
      const identity = await tx.campaignNodeIdentity.upsert({
        where: { campaignId_stableKey: { campaignId, stableKey: dto.stableKey } },
        create: { campaignId, stableKey: dto.stableKey },
        update: {},
      });
      return tx.campaignNode.create({
        data: {
          campaignId,
          releaseId,
          identityId: identity.id,
          title: dto.title,
          displayOrder: dto.displayOrder,
          nodeType: dto.nodeType,
        },
      });
    });
  }

  updateNode(releaseId: string, nodeId: string, dto: { title: string; displayOrder: number }) {
    return this.runInDraft(releaseId, async (tx) => {
      await tx.campaignNode.findFirstOrThrow({ where: { id: nodeId, releaseId } });
      return tx.campaignNode.update({ where: { id: nodeId }, data: dto });
    });
  }

  deleteNode(releaseId: string, nodeId: string) {
    return this.runInDraft(releaseId, async (tx) => {
      await tx.campaignNode.findFirstOrThrow({ where: { id: nodeId, releaseId } });
      await tx.nodePrerequisite.deleteMany({
        where: { releaseId, OR: [{ nodeId }, { prerequisiteNodeId: nodeId }] },
      });
      await tx.rewardPolicy.deleteMany({ where: { releaseId, nodeId } });
      await tx.nodeActivity.deleteMany({ where: { nodeId } });
      return tx.campaignNode.delete({ where: { id: nodeId } });
    });
  }

  createActivity(
    releaseId: string,
    dto: {
      nodeId: string;
      stableKey: string;
      title: string;
      displayOrder: number;
      isRequired: boolean;
      type:
        | 'LESSON'
        | 'QUIZ'
        | 'VIDEO'
        | 'TIMELINE'
        | 'MATCHING'
        | 'IDENTIFICATION'
        | 'EXPLORATION'
        | 'REFLECTION'
        | 'MINIGAME'
        | 'SIMULATION';
      revisionId?: string;
      videoId?: string;
      config?: unknown;
    },
  ) {
    return this.runInDraft(releaseId, async (tx) => {
      const node = await tx.campaignNode.findFirstOrThrow({
        where: { id: dto.nodeId, releaseId },
        include: { release: { select: { campaign: { select: { gradeId: true } } } } },
      });
      const revisionActivity = dto.type === 'LESSON' || dto.type === 'QUIZ';
      const videoActivity = dto.type === 'VIDEO';
      const valid = videoActivity
        ? !!dto.videoId && !dto.revisionId && dto.config == null
        : !dto.videoId &&
          (revisionActivity
            ? !!dto.revisionId && dto.config == null
            : !dto.revisionId && !!resolveActivityConfig(dto));
      if (!valid) throw new BadRequestException('Invalid activity configuration');

      if (
        videoActivity &&
        !(await tx.historicalVideo.count({
          where: {
            id: dto.videoId,
            gradeId: node.release.campaign.gradeId,
            status: 'PUBLISHED',
          },
        }))
      ) {
        throw new BadRequestException('Chọn video đã xuất bản thuộc cùng khối lớp với Hành trình');
      }

      let lessonRevisionId: string | null = dto.type === 'LESSON' ? (dto.revisionId ?? null) : null;
      if (dto.type === 'LESSON' && lessonRevisionId) {
        const existingRev = await tx.lessonRevision.findUnique({
          where: { id: lessonRevisionId },
          select: { id: true },
        });
        if (!existingRev) {
          const lesson = await tx.lesson.findFirst({
            where: { id: lessonRevisionId, status: 'PUBLISHED' },
            select: { id: true, title: true, summary: true, content: true },
          });
          if (!lesson) throw new BadRequestException('Bài học không tồn tại hoặc chưa xuất bản');
          const latest = await tx.lessonRevision.findFirst({
            where: { lessonId: lesson.id },
            orderBy: { version: 'desc' },
            select: { version: true },
          });
          const created = await tx.lessonRevision.create({
            data: {
              lessonId: lesson.id,
              version: (latest?.version ?? 0) + 1,
              title: lesson.title,
              summary: lesson.summary,
              content: lesson.content,
              contentHash: createHash('sha256').update(lesson.content).digest('hex'),
              status: 'PUBLISHED',
              publishedAt: new Date(),
            },
            select: { id: true },
          });
          lessonRevisionId = created.id;
        }
      }

      let quizRevisionId = dto.type === 'QUIZ' ? (dto.revisionId ?? null) : null;
      if (dto.type === 'QUIZ' && quizRevisionId) {
        const existingRev = await tx.quizRevision.findUnique({
          where: { id: quizRevisionId },
          select: { id: true },
        });
        if (!existingRev) {
          const quiz = await tx.quiz.findUniqueOrThrow({
            where: { id: quizRevisionId },
            select: { id: true, title: true },
          });
          const latest = await tx.quizRevision.findFirst({
            where: { quizId: quiz.id },
            orderBy: { version: 'desc' },
            select: { version: true },
          });
          const created = await tx.quizRevision.create({
            data: {
              quizId: quiz.id,
              version: (latest?.version ?? 0) + 1,
              title: quiz.title,
              status: 'PUBLISHED',
              publishedAt: new Date(),
            },
            select: { id: true },
          });
          quizRevisionId = created.id;
        }
      }

      return tx.nodeActivity.create({
        data: {
          nodeId: dto.nodeId,
          stableKey: dto.stableKey,
          title: dto.title,
          displayOrder: dto.displayOrder,
          isRequired: dto.isRequired,
          type: dto.type,
          lessonRevisionId,
          quizRevisionId,
          videoId: dto.videoId ?? null,
          config:
            videoActivity || revisionActivity
              ? Prisma.DbNull
              : (dto.config as Prisma.InputJsonValue),
        },
      });
    });
  }

  updateActivity(
    releaseId: string,
    activityId: string,
    dto: { title: string; displayOrder: number; isRequired: boolean; config?: unknown },
  ) {
    return this.runInDraft(releaseId, async (tx) => {
      await tx.nodeActivity.findFirstOrThrow({
        where: { id: activityId, node: { releaseId } },
      });
      const data: {
        title: string;
        displayOrder: number;
        isRequired: boolean;
        config?: Prisma.InputJsonValue;
      } = {
        title: dto.title,
        displayOrder: dto.displayOrder,
        isRequired: dto.isRequired,
      };
      if (dto.config !== undefined) {
        data.config = dto.config as Prisma.InputJsonValue;
      }
      return tx.nodeActivity.update({ where: { id: activityId }, data });
    });
  }

  deleteActivity(releaseId: string, activityId: string) {
    return this.runInDraft(releaseId, async (tx) => {
      await tx.nodeActivity.findFirstOrThrow({
        where: { id: activityId, node: { releaseId } },
      });
      return tx.nodeActivity.delete({ where: { id: activityId } });
    });
  }

  addPrerequisite(releaseId: string, dto: { nodeId: string; prerequisiteNodeId: string }) {
    if (dto.nodeId === dto.prerequisiteNodeId) {
      throw new BadRequestException('Self dependency');
    }
    return this.runInDraft(releaseId, (tx) =>
      tx.nodePrerequisite.create({ data: { releaseId, ...dto } }),
    );
  }

  upsertReward(
    releaseId: string,
    dto: { nodeId?: string; expAmount: number; cardId?: string },
  ) {
    return this.runInDraft(releaseId, async (tx) => {
      const scope = dto.nodeId ? 'NODE' : 'CAMPAIGN';
      const existing = await tx.rewardPolicy.findFirst({
        where: { releaseId, nodeId: dto.nodeId ?? null, scope },
      });
      const data = { expAmount: dto.expAmount, cardId: dto.cardId ?? null };
      return existing
        ? tx.rewardPolicy.update({ where: { id: existing.id }, data })
        : tx.rewardPolicy.create({ data: { releaseId, nodeId: dto.nodeId ?? null, scope, ...data } });
    });
  }

  listCards() {
    return this.db.historyCard.findMany({ orderBy: { name: 'asc' } });
  }

  createCard(dto: {
    name: string;
    slug: string;
    type: 'CHARACTER' | 'EVENT' | 'ARTIFACT' | 'LOCATION';
    rarity: 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';
    description?: string;
  }) {
    return this.db.historyCard.create({ data: dto });
  }

  editCard(id: string, dto: { name: string; description: string | null; image: string | null }) {
    return this.db.historyCard.update({ where: { id }, data: dto });
  }
}
