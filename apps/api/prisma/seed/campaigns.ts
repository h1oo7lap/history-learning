import * as fs from 'fs';
import * as path from 'path';
import type {
  CampaignNodeType,
  CampaignStatus,
  NodeActivityType,
  Prisma,
  PrismaClient,
} from '../../src/generated/prisma/client.js';
import { publishDraftRelease } from '../../src/campaign/campaign-release-publish.js';
import { collectSeedJsonFiles } from './seed-utils.js';

interface CampaignActivitySeed {
  stableKey: string;
  type: NodeActivityType;
  title: string;
  isRequired: boolean;
  displayOrder: number;
  lessonSlug?: string;
  quizTitle?: string;
  videoSlug?: string;
  config?: Prisma.InputJsonValue;
}

interface CampaignNodeSeed {
  stableKey: string;
  title: string;
  description?: string | null;
  nodeType: CampaignNodeType;
  positionX?: number | null;
  positionY?: number | null;
  displayOrder: number;
  prerequisiteKeys?: string[];
  activities: CampaignActivitySeed[];
}

interface CampaignSeedJson {
  slug: string;
  grade: string;
  status: CampaignStatus;
  title: string;
  description?: string | null;
  thumbnail?: string | null;
  version: number;
  nodes: CampaignNodeSeed[];
}

export async function seedCampaigns(prisma: PrismaClient) {
  console.log('🗺️ Seeding campaigns from JSON...');

  const campaignsDir = path.resolve(__dirname, 'campaigns');
  const files = collectSeedJsonFiles(campaignsDir);

  if (files.length === 0) {
    console.log('  ⚠️ No campaign seed files found.');
    return;
  }

  const [grades, lessons, quizzes, videos] = await Promise.all([
    prisma.grade.findMany({ select: { id: true, code: true } }),
    prisma.lesson.findMany({ select: { slug: true, currentRevisionId: true } }),
    prisma.quiz.findMany({ select: { title: true, currentRevisionId: true } }),
    prisma.historicalVideo.findMany({ select: { id: true, slug: true } }),
  ]);

  const gradeMap = new Map(grades.map((g) => [g.code, g.id]));
  const lessonRevMap = new Map(
    lessons
      .filter((l): l is { slug: string; currentRevisionId: string } => Boolean(l.currentRevisionId))
      .map((l) => [l.slug, l.currentRevisionId]),
  );
  const quizRevMap = new Map(
    quizzes
      .filter((q): q is { title: string; currentRevisionId: string } => Boolean(q.currentRevisionId))
      .map((q) => [q.title, q.currentRevisionId]),
  );
  const videoMap = new Map(videos.map((v) => [v.slug, v.id]));

  let seededCount = 0;

  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(file.filePath, 'utf-8')) as CampaignSeedJson;
    const gradeId = gradeMap.get(data.grade);
    if (!gradeId) {
      throw new Error(`Unknown grade "${data.grade}" in ${file.relativePath}`);
    }

    const hasInvalidNode = data.nodes.some((nodeSeed) => {
      const validRequiredCount = nodeSeed.activities.filter((actSeed) => {
        if (!actSeed.isRequired) return false;
        if (actSeed.type === 'LESSON') {
          return Boolean(actSeed.lessonSlug && lessonRevMap.has(actSeed.lessonSlug));
        }
        if (actSeed.type === 'QUIZ') {
          return Boolean(actSeed.quizTitle && quizRevMap.has(actSeed.quizTitle));
        }
        if (actSeed.type === 'VIDEO') {
          return Boolean(actSeed.videoSlug && videoMap.has(actSeed.videoSlug));
        }
        return true;
      }).length;
      return validRequiredCount === 0;
    });

    if (hasInvalidNode) {
      console.warn(
        `  ⚠️ Skipping campaign "${data.slug}": at least one node has no valid required activities`,
      );
      continue;
    }

    const campaign = await prisma.campaign.upsert({
      where: { slug: data.slug },
      update: { gradeId, status: data.status },
      create: {
        slug: data.slug,
        gradeId,
        status: data.status,
      },
    });

    const existingRelease = await prisma.campaignRelease.findUnique({
      where: {
        campaignId_version: {
          campaignId: campaign.id,
          version: data.version,
        },
      },
    });

    if (existingRelease) {
      if (existingRelease.status === 'PUBLISHED') {
        seededCount += 1;
        continue;
      }
      // Clean up incomplete DRAFT release from a previous failed seed
      await prisma.nodePrerequisite.deleteMany({ where: { releaseId: existingRelease.id } });
      await prisma.nodeActivity.deleteMany({
        where: { node: { releaseId: existingRelease.id } },
      });
      await prisma.campaignNode.deleteMany({ where: { releaseId: existingRelease.id } });
      await prisma.campaignRelease.delete({ where: { id: existingRelease.id } });
    }

    const release = await prisma.campaignRelease.create({
      data: {
        campaignId: campaign.id,
        version: data.version,
        title: data.title,
        description: data.description ?? null,
        thumbnail: data.thumbnail ?? null,
        status: 'DRAFT',
      },
    });

    const nodeIdByKey = new Map<string, string>();

    for (const nodeSeed of data.nodes) {
      const identity = await prisma.campaignNodeIdentity.upsert({
        where: {
          campaignId_stableKey: {
            campaignId: campaign.id,
            stableKey: nodeSeed.stableKey,
          },
        },
        update: {},
        create: {
          campaignId: campaign.id,
          stableKey: nodeSeed.stableKey,
        },
      });

      const node = await prisma.campaignNode.create({
        data: {
          campaignId: campaign.id,
          releaseId: release.id,
          identityId: identity.id,
          title: nodeSeed.title,
          description: nodeSeed.description ?? null,
          nodeType: nodeSeed.nodeType,
          displayOrder: nodeSeed.displayOrder,
          positionX: nodeSeed.positionX ?? null,
          positionY: nodeSeed.positionY ?? null,
        },
      });

      nodeIdByKey.set(nodeSeed.stableKey, node.id);

      for (const actSeed of nodeSeed.activities) {
        const lessonRevisionId = actSeed.lessonSlug
          ? (lessonRevMap.get(actSeed.lessonSlug) ?? null)
          : null;
        const quizRevisionId = actSeed.quizTitle
          ? (quizRevMap.get(actSeed.quizTitle) ?? null)
          : null;
        const videoId = actSeed.videoSlug ? (videoMap.get(actSeed.videoSlug) ?? null) : null;

        if (
          (actSeed.type === 'LESSON' && !lessonRevisionId) ||
          (actSeed.type === 'QUIZ' && !quizRevisionId) ||
          (actSeed.type === 'VIDEO' && !videoId)
        ) {
          console.warn(
            `  ⚠️ Skipping activity "${actSeed.stableKey}" (${actSeed.type}) in ${data.slug}: target revision/video not found`,
          );
          continue;
        }

        await prisma.nodeActivity.create({
          data: {
            nodeId: node.id,
            stableKey: actSeed.stableKey,
            type: actSeed.type,
            title: actSeed.title,
            displayOrder: actSeed.displayOrder,
            isRequired: actSeed.isRequired,
            lessonRevisionId,
            quizRevisionId,
            videoId,
            config: actSeed.config ?? undefined,
          },
        });
      }
    }

    for (const nodeSeed of data.nodes) {
      const nodeId = nodeIdByKey.get(nodeSeed.stableKey);
      if (!nodeId || !nodeSeed.prerequisiteKeys?.length) continue;

      for (const prereqKey of nodeSeed.prerequisiteKeys) {
        const prereqNodeId = nodeIdByKey.get(prereqKey);
        if (!prereqNodeId) continue;

        await prisma.nodePrerequisite.create({
          data: {
            releaseId: release.id,
            nodeId,
            prerequisiteNodeId: prereqNodeId,
          },
        });
      }
    }

    await prisma.$transaction((tx) => publishDraftRelease(tx, release.id));
    seededCount += 1;
  }

  console.log(`  ✓ Seeded ${seededCount} campaigns`);
}
