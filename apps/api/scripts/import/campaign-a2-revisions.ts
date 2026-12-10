import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { AdminLessonRevisionsService } from '../../src/lessons/revisions/admin-lesson-revisions.service.js';
import { AdminQuizRevisionsService } from '../../src/quizzes/revisions/admin-quiz-revisions.service.js';
import type { PrismaService } from '../../src/common/prisma/prisma.service.js';

const args = process.argv.slice(2);
if (args.some(a => a !== '--apply')) throw new Error('Only --apply is supported');
const apply = args.includes('--apply');
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is missing');
const dbName = new URL(url).pathname.replace(/^\//, '');
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

async function main() {
  console.log(`Database: ${dbName}; A2.2 ${apply ? 'APPLY DRAFTS' : 'DRY RUN'}`);
  const lessons = await prisma.lesson.findMany({
    select: { id: true, slug: true, title: true, status: true, currentRevisionId: true, content: true, revisions: { select: { id: true, version: true, status: true } } },
    orderBy: { slug: 'asc' },
  });
  const quizzes = await prisma.quiz.findMany({
    select: { id: true, title: true, status: true, currentRevisionId: true, revisions: { select: { id: true, version: true, status: true } }, questions: { select: { id: true, answers: { select: { id: true, isCorrect: true } } } } },
    orderBy: { id: 'asc' },
  });
  const lessonCandidates = lessons.filter(x => x.revisions.length === 0);
  const quizCandidates = quizzes.filter(x => x.revisions.length === 0);
  console.log(`Lessons: ${lessons.length}; no revisions: ${lessonCandidates.length}; existing revisions: ${lessons.length - lessonCandidates.length}`);
  console.log(`Quizzes: ${quizzes.length}; no revisions: ${quizCandidates.length}; existing revisions: ${quizzes.length - quizCandidates.length}`);
  for (const x of lessons) console.log(`LESSON [${x.status}] ${x.slug} | revisions=${x.revisions.length} | content=${x.content.trim().length ? 'yes' : 'EMPTY'}`);
  for (const x of quizzes) console.log(`QUIZ [${x.status}] ${x.title} | revisions=${x.revisions.length} | questions=${x.questions.length} | validAnswers=${x.questions.every(q => q.answers.some(a => a.isCorrect))}`);
  if (!apply) { console.log('No writes. Add --apply to create first DRAFT revisions only.'); return; }
  // Services require only PrismaService's inherited PrismaClient methods; no Nest server startup needed.
  const lessonService = new AdminLessonRevisionsService(prisma as unknown as PrismaService);
  const quizService = new AdminQuizRevisionsService(prisma as unknown as PrismaService);
  for (const x of lessonCandidates) {
    const existing = await prisma.lessonRevision.count({ where: { lessonId: x.id } });
    if (existing) { console.log(`SKIP lesson ${x.slug}: revision now exists`); continue; }
    const rev = await lessonService.createDraft(x.id);
    console.log(`CREATED lesson DRAFT ${x.slug} v${rev.version}`);
  }
  for (const x of quizCandidates) {
    const existing = await prisma.quizRevision.count({ where: { quizId: x.id } });
    if (existing) { console.log(`SKIP quiz ${x.title}: revision now exists`); continue; }
    const rev = await quizService.createDraft(x.id);
    console.log(`CREATED quiz DRAFT ${x.title} v${rev.version}`);
  }
  console.log('A2.2 complete: created drafts only. No publishing, no campaign changes.');
}
main().catch(err => { console.error(err); process.exitCode = 1; }).finally(async () => prisma.$disconnect());
