import { publishDraftRelease } from '../../src/campaign/campaign-release-publish';
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';

// Standalone test-data seed. Do not import it into the existing lesson/quiz seed.
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is missing');
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const SLUG = 'campaign-e2e-smoke-v1';

async function main() {
  const database = new URL(url!);
  const name = database.pathname.replace(/^\//, '');
  if (name !== 'history_learning_backfill_test') {
    throw new Error(`Safety stop: expected history_learning_backfill_test, got ${name}`);
  }
  const prior = await db.campaign.findUnique({ where: { slug: SLUG }, include: { releases: true } });
  if (prior) {
    console.log('Existing test campaign:', prior.id, 'releases:', prior.releases.map(x => `${x.id}:${x.status}`).join(', '));
    return;
  }
  const published = await db.lessonRevision.findMany({
    where: { status: 'PUBLISHED', lesson: { status: 'PUBLISHED' } },
    include: { lesson: { select: { gradeId: true, slug: true, currentRevisionId: true } } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
  const current = published.filter(x => x.lesson.currentRevisionId === x.id);
  const byGrade = new Map<string, typeof current>();
  for (const r of current) byGrade.set(r.lesson.gradeId, [...(byGrade.get(r.lesson.gradeId) ?? []), r]);
  const group = [...byGrade.entries()].find(([, rows]) => new Set(rows.map(x => x.lessonId)).size >= 2);
  if (!group) {
    throw new Error('Need at least TWO distinct lessons with current PUBLISHED LessonRevisions in the same grade. Publish revisions first; no data written.');
  }
  const [gradeId, revisions] = group;
  const selected = [...new Map(revisions.map(r => [r.lessonId, r])).values()].slice(0, 3);
  // Two or three nodes. A quiz activity is optional and only used when a matching published revision exists.
  const quizRevisions = await db.quizRevision.findMany({
    where: { status: 'PUBLISHED', quiz: { lessonId: { in: selected.map(r => r.lessonId) } } },
    include: { quiz: { select: { lessonId: true, currentRevisionId: true } } },
  });
  const quizByLesson = new Map(quizRevisions.filter(q => q.quiz.currentRevisionId === q.id).map(q => [q.quiz.lessonId, q]));
  const result = await db.$transaction(async tx => {
    const campaign = await tx.campaign.create({ data: { slug: SLUG, gradeId, status: 'ACTIVE' } });
    const release = await tx.campaignRelease.create({
      data: { campaignId: campaign.id, version: 1, title: 'Campaign kiểm thử hành trình lịch sử', description: 'Dữ liệu thử nghiệm cho Enrollment, Node, Activity và Reward', status: 'DRAFT' },
    });
    const nodes: Array<{ id: string; title: string }> = [];
    for (const [i, lesson] of selected.entries()) {
      const identity = await tx.campaignNodeIdentity.create({ data: { campaignId: campaign.id, stableKey: `smoke-node-${i + 1}` } });
      const node = await tx.campaignNode.create({ data: {
        campaignId: campaign.id, releaseId: release.id, identityId: identity.id,
        title: lesson.title, nodeType: 'LEARNING', displayOrder: i + 1,
      } });
      nodes.push({ id: node.id, title: node.title });
      await tx.nodeActivity.create({ data: {
        nodeId: node.id, stableKey: 'lesson', type: 'LESSON', title: `Đọc: ${lesson.title}`,
        displayOrder: 1, isRequired: true, lessonRevisionId: lesson.id,
      } });
      const quiz = quizByLesson.get(lesson.lessonId);
      if (quiz) await tx.nodeActivity.create({ data: {
        nodeId: node.id, stableKey: 'quiz', type: 'QUIZ', title: `Quiz: ${quiz.title}`,
        displayOrder: 2, isRequired: true, quizRevisionId: quiz.id,
      } });
      if (i > 0) await tx.nodePrerequisite.create({ data: {
        releaseId: release.id, nodeId: node.id, prerequisiteNodeId: nodes[i - 1].id,
      } });
      await tx.rewardPolicy.create({ data: { releaseId: release.id, nodeId: node.id, scope: 'NODE', expAmount: 10 } });
    }
    await tx.rewardPolicy.create({ data: { releaseId: release.id, scope: 'CAMPAIGN', expAmount: 30 } });
    await publishDraftRelease(tx, release.id);
    return { campaignId: campaign.id, releaseId: release.id, gradeId, nodes };
  });
  console.log(JSON.stringify(result, null, 2));
}

main().catch(err => { console.error(err); process.exitCode = 1; }).finally(async () => { await db.$disconnect(); });
