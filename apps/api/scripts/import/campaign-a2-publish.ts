/** A2.3 selective revision publication. Run from apps/api. */
import 'dotenv/config';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../src/common/prisma/prisma.service';
import { AdminLessonRevisionsService } from '../../src/lessons/revisions/admin-lesson-revisions.service';
import { AdminQuizRevisionsService } from '../../src/quizzes/revisions/admin-quiz-revisions.service';

const apply = process.argv.includes('--apply');
const unknown = process.argv.filter((a) => a.startsWith('--') && a !== '--apply');
if (unknown.length) throw new Error(`Unknown arguments: ${unknown.join(', ')}`);
const url = process.env.DATABASE_URL;
if (!url) throw new Error('Missing DATABASE_URL');
const dbName = new URL(url).pathname.replace(/^\//, '');
if (dbName !== 'history_learning') throw new Error(`Unexpected database ${dbName}; expected history_learning`);
const config = { getOrThrow: (key: string) => {
  if (key !== 'DATABASE_URL') throw new Error(`Unexpected config key ${key}`);
  return url;
}} as ConfigService;
const prisma = new PrismaService(config);
const lessonService = new AdminLessonRevisionsService(prisma);
const quizService = new AdminQuizRevisionsService(prisma);

async function main() {
  console.log(`Database: ${dbName}; A2.3 ${apply ? 'APPLY PUBLISH' : 'DRY RUN'}`);
  await prisma.$connect();
  const lessons = await prisma.lesson.findMany({
    include: { revisions: { select: { id: true, version: true, status: true, title: true, content: true, publishedAt: true } } },
    orderBy: { slug: 'asc' },
  });
  const quizzes = await prisma.quiz.findMany({
    include: { lesson: { select: { slug: true, status: true } }, revisions: {
      include: { questions: { include: { answers: true } } },
    } },
    orderBy: { title: 'asc' },
  });
  const readyLessons: { id: string; revisionId: string; slug: string }[] = [];
  const readyQuizzes: { id: string; revisionId: string; title: string }[] = [];
  const problems: string[] = [];
  let skipped = 0;

  for (const l of lessons) {
    if (l.status !== 'PUBLISHED') { console.log(`SKIP lesson [${l.status}] ${l.slug}`); skipped++; continue; }
    if (l.currentRevisionId) { console.log(`SKIP lesson [CURRENT EXISTS] ${l.slug}`); skipped++; continue; }
    if (l.revisions.length !== 1) { problems.push(`LESSON ${l.slug}: expected exactly 1 revision, found ${l.revisions.length}`); continue; }
    const r = l.revisions[0];
    if (r.version !== 1 || r.status !== 'DRAFT' || r.publishedAt !== null || !r.title.trim() || !r.content.trim()) {
      problems.push(`LESSON ${l.slug}: v1 draft/title/content/publishedAt precondition failed`); continue;
    }
    readyLessons.push({ id: l.id, revisionId: r.id, slug: l.slug });
    console.log(`READY lesson ${l.slug} v1`);
  }
  for (const q of quizzes) {
    if (q.status !== 'PUBLISHED') { console.log(`SKIP quiz [${q.status}] ${q.title}`); skipped++; continue; }
    if (q.lesson.status !== 'PUBLISHED') { problems.push(`QUIZ ${q.title}: parent lesson is ${q.lesson.status}`); continue; }
    if (q.currentRevisionId) { console.log(`SKIP quiz [CURRENT EXISTS] ${q.title}`); skipped++; continue; }
    if (q.revisions.length !== 1) { problems.push(`QUIZ ${q.title}: expected exactly 1 revision, found ${q.revisions.length}`); continue; }
    const r = q.revisions[0];
    if (r.version !== 1 || r.status !== 'DRAFT' || r.publishedAt !== null || r.questions.length === 0 ||
      r.questions.some((question) => question.points <= 0 || question.answers.length === 0 || !question.answers.some((a) => a.isCorrect))) {
      problems.push(`QUIZ ${q.title}: v1 draft/questions/answers/publishedAt precondition failed`); continue;
    }
    readyQuizzes.push({ id: q.id, revisionId: r.id, title: q.title });
    console.log(`READY quiz ${q.title} v1`);
  }
  console.log(`Ready: ${readyLessons.length} lessons, ${readyQuizzes.length} quizzes; skipped: ${skipped}; problems: ${problems.length}`);
  if (problems.length) {
    for (const p of problems) console.error(`BLOCKED ${p}`);
    throw new Error('Preflight failed. No writes performed by this script.');
  }
  if (!apply) { console.log('No writes. Review the list before running --apply.'); return; }
  // Re-check state inside each service transaction. This script is intended for a quiet maintenance window.
  for (const l of readyLessons) {
    const published = await lessonService.publish(l.id, l.revisionId);
    console.log(`PUBLISHED lesson ${l.slug} v${published.version}`);
  }
  for (const q of readyQuizzes) {
    const published = await quizService.publish(q.id, q.revisionId);
    console.log(`PUBLISHED quiz ${q.title} v${published.version}`);
  }
  console.log('A2.3 complete. Campaign releases and NodeActivities were not changed by this script.');
}
main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect(); });
