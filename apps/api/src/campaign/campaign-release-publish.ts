import type { Prisma } from '../generated/prisma/client';
import { validateDraftRelease } from './campaign-release-validator';

/** Call inside a transaction. Locks serialize publication with ordinary table writes. */
export async function publishDraftRelease(tx: Prisma.TransactionClient, releaseId: string) {
  await tx.$executeRaw`LOCK TABLE historical_videos IN SHARE ROW EXCLUSIVE MODE`;
  await tx.$executeRaw`LOCK TABLE campaign_releases, campaign_nodes, node_prerequisites, node_activities, lesson_revisions, quiz_revisions, lessons, quizzes IN SHARE ROW EXCLUSIVE MODE`;
  const release = await tx.campaignRelease.findUnique({ where: { id: releaseId }, include: {
    campaign: true,
    nodes: { include: { prerequisites: true, activities: { include: {
      video: true,
      lessonRevision: { include: { lesson: true } },
      quizRevision: { include: { quiz: { include: { lessons: { include: { lesson: true } } } } } },
    } } } },
  } });
  if (!release || release.status !== 'DRAFT') throw new Error('Expected DRAFT release');
  if (!release.nodes.length) throw new Error('Release has no nodes');
  const issues = validateDraftRelease(release.nodes.map(n => ({
    id: n.id, identityId: n.identityId, displayOrder: n.displayOrder,
    prerequisites: n.prerequisites.map(p => p.prerequisiteNodeId),
    activities: n.activities.map(a => ({ id: a.id, type: a.type, required: a.isRequired,
      videoId: a.videoId ?? undefined, revisionId: a.lessonRevisionId ?? a.quizRevisionId ?? undefined, config: a.config })),
  })));
  if (issues.length) throw new Error(`Invalid release: ${JSON.stringify(issues)}`);
  for (const n of release.nodes) {
    for (const type of ['LESSON', 'QUIZ'] as const) {
      if (n.activities.filter(a => a.type === type).length > 1) throw new Error(`Multiple ${type} activities: ${n.id}`);
    }
    for (const a of n.activities) {
      if (a.type === 'VIDEO') {
        const video = a.video;
        if (!video || video.gradeId !== release.campaign.gradeId || video.status !== 'PUBLISHED' ||
            !video.durationSeconds || !video.embedReviewed || !video.rightsNote) throw new Error(`Invalid video: ${a.id}`);
      } else if (a.type === 'LESSON') {
        const r = a.lessonRevision;
        if (a.quizRevisionId || a.config !== null || !r || r.status !== 'PUBLISHED' || r.lesson.status !== 'PUBLISHED' || r.lesson.gradeId !== release.campaign.gradeId) throw new Error(`Invalid lesson revision: ${a.id}`);
      } else if (a.type === 'QUIZ') {
        const r = a.quizRevision;
        if (a.lessonRevisionId || a.config !== null || !r || r.status !== 'PUBLISHED' || r.quiz.status !== 'PUBLISHED' || r.quiz.gradeId !== release.campaign.gradeId || r.quiz.lessons.length === 0 || r.quiz.lessons.some(ql => ql.lesson.status !== 'PUBLISHED' || ql.lesson.gradeId !== release.campaign.gradeId)) throw new Error(`Invalid quiz revision: ${a.id}`);
      }
    }
  }
  return tx.campaignRelease.update({ where: { id: releaseId }, data: { status: 'PUBLISHED', publishedAt: new Date() } });
}
