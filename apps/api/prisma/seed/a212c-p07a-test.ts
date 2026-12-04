import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { z } from 'zod';
import { PrismaClient } from '../../src/generated/prisma/client';
import type { Prisma } from '../../src/generated/prisma/client';
import { publishDraftRelease } from '../../src/campaign/campaign-release-publish';

const TEST_DATABASE = 'history_learning_backfill_test';
const MIN_QUESTIONS = 10;
const key = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const manifest = z.array(z.object({
  slug: key,
  grade: z.enum(['GRADE_5', 'GRADE_9', 'GRADE_11']),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  lessonSlugs: z.array(key).length(3),
})).length(3);

function loadJourneys() {
  const journeys = manifest.parse(JSON.parse(readFileSync(join(__dirname, 'a212c-p07a-journeys.json'), 'utf8')));
  if (new Set(journeys.map(item => item.grade)).size !== 3 ||
      new Set(journeys.map(item => item.slug)).size !== 3 ||
      new Set(journeys.flatMap(item => item.lessonSlugs)).size !== 9 ||
      journeys.some(item => !item.slug.startsWith(`a212c-p07a-g${item.grade.slice(6).padStart(2, '0')}-`))) {
    throw new Error('Expected three distinct pilot journeys and nine distinct lessons');
  }
  return journeys;
}

type Journey = ReturnType<typeof loadJourneys>[number];

const campaignInclude = {
  grade: { select: { code: true } },
  releases: { include: {
    nodes: {
      orderBy: { displayOrder: 'asc' },
      include: {
        identity: { select: { stableKey: true } },
        prerequisites: { select: { prerequisiteNodeId: true } },
        activities: { orderBy: { displayOrder: 'asc' }, include: {
          lessonRevision: { include: { lesson: { select: { id: true, slug: true, gradeId: true, status: true } } } },
          quizRevision: { include: {
            _count: { select: { questions: true } },
            quiz: { select: { lessonId: true, status: true } },
          } },
        } },
      },
    },
  } },
} satisfies Prisma.CampaignInclude;

type CampaignState = Prisma.CampaignGetPayload<{ include: typeof campaignInclude }>;

function verifyExisting(journey: Journey, campaign: CampaignState) {
  const release = campaign.releases[0];
  if (campaign.grade.code !== journey.grade || campaign.status !== 'ACTIVE' ||
      campaign.releases.length !== 1 || release?.version !== 1 || release.status !== 'PUBLISHED' ||
      !release.publishedAt || release.title !== journey.title || release.description !== journey.description ||
      release.nodes.length !== journey.lessonSlugs.length) {
    throw new Error(`Existing journey has a different release: ${journey.slug}`);
  }

  for (const [index, node] of release.nodes.entries()) {
    const slug = journey.lessonSlugs[index]!;
    const previous = release.nodes[index - 1];
    const [lessonActivity, quizActivity] = node.activities;
    const lesson = lessonActivity?.lessonRevision?.lesson;
    const quiz = quizActivity?.quizRevision?.quiz;
    if (node.identity.stableKey !== slug || node.displayOrder !== index + 1 || node.nodeType !== 'LEARNING' ||
        node.prerequisites.length !== (previous ? 1 : 0) ||
        (previous && node.prerequisites[0]?.prerequisiteNodeId !== previous.id) ||
        node.activities.length !== 2 || lessonActivity?.type !== 'LESSON' || quizActivity?.type !== 'QUIZ' ||
        lessonActivity.displayOrder !== 1 || quizActivity.displayOrder !== 2 ||
        lessonActivity.stableKey !== 'lesson' || quizActivity.stableKey !== 'quiz' ||
        !lessonActivity.isRequired || !quizActivity.isRequired ||
        lessonActivity.config !== null || quizActivity.config !== null ||
        lessonActivity.quizRevisionId !== null || quizActivity.lessonRevisionId !== null ||
        lessonActivity.lessonRevision?.status !== 'PUBLISHED' || quizActivity.quizRevision?.status !== 'PUBLISHED' ||
        lesson?.slug !== slug || lesson.gradeId !== campaign.gradeId || lesson.status !== 'PUBLISHED' ||
        quiz?.lessonId !== lesson.id || quiz.status !== 'PUBLISHED' ||
        quizActivity.quizRevision._count.questions < MIN_QUESTIONS) {
      throw new Error(`Unexpected published activities or prerequisites: ${journey.slug}/${slug}`);
    }
  }
  return release;
}

async function resolveContent(tx: Prisma.TransactionClient, journey: Journey) {
  const lessons = await tx.lesson.findMany({
    where: { slug: { in: journey.lessonSlugs } },
    select: {
      slug: true, gradeId: true, status: true,
      grade: { select: { code: true } },
      currentRevision: { select: { id: true, title: true, status: true } },
      quiz: { select: { status: true, currentRevision: { select: {
        id: true, title: true, status: true, _count: { select: { questions: true } },
      } } } },
    },
  });
  const bySlug = new Map(lessons.map(lesson => [lesson.slug, lesson]));
  return journey.lessonSlugs.map(slug => {
    const lesson = bySlug.get(slug);
    const lr = lesson?.currentRevision;
    const qr = lesson?.quiz?.currentRevision;
    if (lesson?.grade.code !== journey.grade || lesson.status !== 'PUBLISHED' ||
        lr?.status !== 'PUBLISHED' || !lr.title.trim() || lesson.quiz?.status !== 'PUBLISHED' ||
        qr?.status !== 'PUBLISHED' || !qr.title.trim() || qr._count.questions < MIN_QUESTIONS) {
      throw new Error(`Expected matching published lesson and current quiz with at least 10 questions: ${journey.grade}/${slug}`);
    }
    return { slug, gradeId: lesson.gradeId, lesson: lr, quiz: qr };
  });
}

type Content = Awaited<ReturnType<typeof resolveContent>>;

async function createJourney(tx: Prisma.TransactionClient, journey: Journey, content: Content) {
  const campaign = await tx.campaign.create({ data: { slug: journey.slug, gradeId: content[0]!.gradeId } });
  const release = await tx.campaignRelease.create({ data: {
    campaignId: campaign.id, version: 1, title: journey.title, description: journey.description,
  } });
  let previousNodeId: string | undefined;
  for (const [index, item] of content.entries()) {
    const identity = await tx.campaignNodeIdentity.create({
      data: { campaignId: campaign.id, stableKey: item.slug },
    });
    const node = await tx.campaignNode.create({ data: {
      campaignId: campaign.id, releaseId: release.id, identityId: identity.id,
      title: item.lesson.title, displayOrder: index + 1,
      activities: { create: [
        { stableKey: 'lesson', type: 'LESSON', title: item.lesson.title, displayOrder: 1, isRequired: true, lessonRevisionId: item.lesson.id },
        { stableKey: 'quiz', type: 'QUIZ', title: item.quiz.title, displayOrder: 2, isRequired: true, quizRevisionId: item.quiz.id },
      ] },
    } });
    if (previousNodeId) await tx.nodePrerequisite.create({ data: { releaseId: release.id, nodeId: node.id, prerequisiteNodeId: previousNodeId } });
    previousNodeId = node.id;
  }
  await publishDraftRelease(tx, release.id);
  const stored = await tx.campaign.findUniqueOrThrow({ where: { id: campaign.id }, include: campaignInclude });
  const verified = verifyExisting(journey, stored);
  for (const [index, node] of verified.nodes.entries()) {
    if (node.activities[0]?.lessonRevisionId !== content[index]?.lesson.id ||
        node.activities[1]?.quizRevisionId !== content[index]?.quiz.id) {
      throw new Error(`Revision readback mismatch: ${journey.slug}/${node.identity.stableKey}`);
    }
  }
  return { id: campaign.id, releaseId: verified.id };
}

async function deploy(tx: Prisma.TransactionClient, journeys: Journey[], mode: string) {
  const backfill = mode === '--apply-test';
  if (backfill) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('a212c-p07a-journeys', 0))`;
    // Acquire the publication locks before inserting any node or release.
    await tx.$executeRaw`LOCK TABLE campaign_releases, campaign_nodes, node_prerequisites, node_activities, lesson_revisions, quiz_revisions, lessons, quizzes IN SHARE ROW EXCLUSIVE MODE`;
  } else {
    await tx.$executeRaw`SET TRANSACTION READ ONLY`;
  }

  const pending: { journey: Journey; content: Content }[] = [];
  const results: string[] = [];
  for (const journey of journeys) {
    const stored = await tx.campaign.findUnique({ where: { slug: journey.slug }, include: campaignInclude });
    if (stored) {
      const release = verifyExisting(journey, stored);
      results.push(`JOURNEY_VERIFIED ${journey.grade} ${journey.slug} campaignId=${stored.id} releaseId=${release.id} nodes=3 quizzes=3`);
    } else if (mode === '--verify-test') {
      throw new Error(`Journey has not been published: ${journey.slug}`);
    } else {
      const content = await resolveContent(tx, journey);
      pending.push({ journey, content });
      if (!backfill) results.push(`JOURNEY_READY ${journey.grade} ${journey.slug} nodes=3 quizzes=3`);
    }
  }
  if (backfill) {
    for (const { journey, content } of pending) {
      const result = await createJourney(tx, journey, content);
      results.push(`JOURNEY_PUBLISHED ${journey.grade} ${journey.slug} campaignId=${result.id} releaseId=${result.releaseId}`);
    }
  }
  return results;
}

async function main() {
  const mode = process.argv[2] ?? '--validate';
  if (!['--validate', '--preflight', '--apply-test', '--verify-test'].includes(mode)) {
    throw new Error('Expected --validate, --preflight, --apply-test or --verify-test');
  }
  const journeys = loadJourneys();
  console.log('JOURNEY_DATA 3 journeys, 9 nodes, 9 lessons, 9 quizzes');
  if (mode === '--validate') return;

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error(`Set DATABASE_URL to ${TEST_DATABASE}`);
  const parsed = new URL(url);
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol) || decodeURIComponent(parsed.pathname) !== `/${TEST_DATABASE}`) {
    throw new Error(`DATABASE_URL must target ${TEST_DATABASE}`);
  }
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    const result = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database()::text AS name`;
    if (result[0]?.name !== TEST_DATABASE) throw new Error(`Connected database is not ${TEST_DATABASE}`);
    const messages = await prisma.$transaction(tx => deploy(tx, journeys, mode), { timeout: 90000 });
    messages.forEach(message => console.log(message));
    if (mode === '--verify-test') console.log('JOURNEY_PILOT_VERIFIED 3/3 nodes=9 activities=18');
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message.replace(/postgres(?:ql)?:\/\/[^\s"'\u0060]+/gi, '[DATABASE_URL]'));
    process.exitCode = 1;
  });
}

export { loadJourneys, verifyExisting };
