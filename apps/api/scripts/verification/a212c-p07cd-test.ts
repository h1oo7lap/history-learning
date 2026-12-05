import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { z } from 'zod';
import { PrismaClient } from '../../src/generated/prisma/client';
import type { Prisma } from '../../src/generated/prisma/client';
import { publishDraftRelease } from '../../src/campaign/campaign-release-publish';

import { resolveActivityConfig } from '../../src/campaign/activity-config';

const TEST_DATABASE = 'history_learning_backfill_test';
const MIN_QUESTIONS = 10;
const key = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const manifest = z.array(z.object({
  slug: key,
  grade: z.enum(['GRADE_4', 'GRADE_5', 'GRADE_6', 'GRADE_7', 'GRADE_8', 'GRADE_9', 'GRADE_10', 'GRADE_11', 'GRADE_12']),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  nodes: z.array(z.object({
    lessonSlug: key,
    nodeType: z.enum(['LEARNING','CHALLENGE','BOSS']),
    events: z.array(z.object({
      type: z.enum(['MINIGAME','TIMELINE','EXPLORATION','MATCHING','IDENTIFICATION']),
      title: z.string().trim().min(1),
      config: z.record(z.string(), z.unknown()),
    })).min(1),
  })).length(3),
})).length(12);

function loadJourneys() {
  const journeys = manifest.parse(JSON.parse(readFileSync(join(__dirname, 'a212c-p07cd-journeys.json'), 'utf8')));
  const c = journeys.filter(item => item.slug.startsWith('a212c-p07c-'));
  const d = journeys.filter(item => item.slug.startsWith('a212c-p07d-'));
  if (c.length !== 3 || c.map(item => item.grade).sort().join(',') !== 'GRADE_10,GRADE_6,GRADE_8' ||
      d.length !== 9 || new Set(d.map(item => item.grade)).size !== 9 ||
      new Set(journeys.map(item => item.slug)).size !== journeys.length ||
      journeys.some(item => !item.slug.match(new RegExp(`^a212c-p07[cd]-g${item.grade.slice(6).padStart(2, '0')}-`)) ||
        new Set(item.nodes.map(node => node.lessonSlug)).size !== item.nodes.length)) {
    throw new Error('Expected three P07C journeys and one P07D journey per grade');
  }
  const kinds = new Set<string>();
  let eventCount = 0;
  for (const journey of journeys) for (const [index, node] of journey.nodes.entries()) {
    if (node.nodeType !== ['LEARNING','CHALLENGE','BOSS'][index]) throw new Error(`Invalid node order: ${node.lessonSlug}`);
    for (const event of node.events) {
      const resolved = resolveActivityConfig(event);
      if (!resolved) throw new Error(`Invalid event config: ${node.lessonSlug}/${event.title}`);
      kinds.add(resolved.config.kind);
      eventCount++;
    }
  }
  if (kinds.size !== 10 || eventCount !== 36) throw new Error('Expected 36 events covering 10 engines');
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
      release.nodes.length !== journey.nodes.length) {
    throw new Error(`Existing journey has a different release: ${journey.slug}`);
  }

  for (const [index, node] of release.nodes.entries()) {
    const spec = journey.nodes[index]!;
    const slug = spec.lessonSlug;
    const previous = release.nodes[index - 1];
    const [lessonActivity, quizActivity, ...events] = node.activities;
    const lesson = lessonActivity?.lessonRevision?.lesson;
    const quiz = quizActivity?.quizRevision?.quiz;
    if (node.identity.stableKey !== slug || node.displayOrder !== index + 1 || node.nodeType !== spec.nodeType ||
        node.prerequisites.length !== (previous ? 1 : 0) ||
        (previous && node.prerequisites[0]?.prerequisiteNodeId !== previous.id) ||
        events.length !== spec.events.length || lessonActivity?.type !== 'LESSON' || quizActivity?.type !== 'QUIZ' ||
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
    for (const [order, activity] of events.entries()) {
      const expected = spec.events[order]!;
      if (activity.displayOrder !== order + 3 || activity.stableKey !== `event-${order + 1}` ||
          activity.type !== expected.type || activity.title !== expected.title || !activity.isRequired ||
          resolveActivityConfig(activity)?.configHash !== resolveActivityConfig(expected)!.configHash) {
        throw new Error(`Event readback mismatch: ${journey.slug}/${slug}/${order + 1}`);
      }
    }
  }
  return release;
}

async function resolveContent(tx: Prisma.TransactionClient, journey: Journey) {
  const lessons = await tx.lesson.findMany({
    where: { slug: { in: journey.nodes.map(n => n.lessonSlug) } },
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
  return journey.nodes.map(spec => {
    const slug = spec.lessonSlug;
    const lesson = bySlug.get(slug);
    const lr = lesson?.currentRevision;
    const qr = lesson?.quiz?.currentRevision;
    if (lesson?.grade.code !== journey.grade || lesson.status !== 'PUBLISHED' ||
        lr?.status !== 'PUBLISHED' || !lr.title.trim() || lesson.quiz?.status !== 'PUBLISHED' ||
        qr?.status !== 'PUBLISHED' || !qr.title.trim() || qr._count.questions < MIN_QUESTIONS) {
      throw new Error(`Expected matching published lesson and current quiz with at least 10 questions: ${journey.grade}/${slug}`);
    }
    return { slug, spec, gradeId: lesson.gradeId, lesson: lr, quiz: qr };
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
      title: item.lesson.title, nodeType: item.spec.nodeType, displayOrder: index + 1,
      activities: { create: [
        { stableKey: 'lesson', type: 'LESSON', title: item.lesson.title, displayOrder: 1, isRequired: true, lessonRevisionId: item.lesson.id },
        { stableKey: 'quiz', type: 'QUIZ', title: item.quiz.title, displayOrder: 2, isRequired: true, quizRevisionId: item.quiz.id },
        ...item.spec.events.map((event, index) => ({
          stableKey: `event-${index + 1}`, type: event.type, title: event.title,
          displayOrder: index + 3, isRequired: true, config: event.config as Prisma.InputJsonObject,
        })),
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

async function verifyInteractiveSchema(tx: Prisma.TransactionClient) {
  // Explicit reads validate the operational schema before publishing required events.
  await tx.nodeActivityProgress.findFirst({ select: { activityAttemptId: true } });
  await tx.activityAttempt.findFirst();
  await tx.timedActivitySession.findFirst();
  await tx.timedActivityEvent.findFirst();
  await tx.timedActivityStartRequest.findFirst();
  const [checks] = await tx.$queryRaw<{ minigame: boolean; oneActiveSession: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM pg_enum entry JOIN pg_type t ON t.oid = entry.enumtypid
      JOIN pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = 'public' AND t.typname = 'NodeActivityType' AND entry.enumlabel = 'MINIGAME'
    ) AS minigame, to_regclass('public.timed_sessions_one_active_key') IS NOT NULL AS "oneActiveSession"
  `;
  if (!checks?.minigame || !checks.oneActiveSession) throw new Error('INTERACTIVE_SCHEMA_INCOMPLETE');
}

async function deploy(tx: Prisma.TransactionClient, journeys: Journey[], mode: string) {
  const backfill = mode === '--apply-test';
  if (backfill) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('a212c-p07cd-journeys', 0))`;
    await tx.$executeRaw`SET LOCAL lock_timeout TO '5s'`;
    // Acquire the publication locks before inserting any node or release.
    await tx.$executeRaw`LOCK TABLE campaign_releases, campaign_nodes, node_prerequisites, node_activities, lesson_revisions, quiz_revisions, lessons, quizzes IN SHARE ROW EXCLUSIVE MODE`;
  } else {
    await tx.$executeRaw`SET TRANSACTION READ ONLY`;
  }

  await tx.$executeRaw`SET LOCAL search_path TO public`;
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
  await verifyInteractiveSchema(tx);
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
  console.log('JOURNEY_DATA 12 journeys, 36 nodes, 36 lesson links, 36 quiz links, 36 interactive events');
  if (mode === '--validate') return;

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error(`Set DATABASE_URL to ${TEST_DATABASE}`);
  const parsed = new URL(url);
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol) || decodeURIComponent(parsed.pathname) !== `/${TEST_DATABASE}` || (parsed.searchParams.get('schema') ?? 'public') !== 'public') {
    throw new Error(`DATABASE_URL must target ${TEST_DATABASE}`);
  }
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    const result = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database()::text AS name`;
    if (result[0]?.name !== TEST_DATABASE) throw new Error(`Connected database is not ${TEST_DATABASE}`);
    const messages = await prisma.$transaction(tx => deploy(tx, journeys, mode), { timeout: 90000 });
    messages.forEach(message => console.log(message));
    if (mode === '--verify-test') console.log('JOURNEY_P07CD_VERIFIED 12/12 nodes=36 activities=108 engines=10');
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
