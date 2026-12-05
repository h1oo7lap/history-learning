import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { z } from 'zod';
import { ContentJsonSchema, CreateQuizSchema, validateQuizQuestions } from '@history-learning/shared';
import { Prisma, PrismaClient } from '../../src/generated/prisma/client';
import type { PrismaService } from '../../src/common/prisma/prisma.service';
import { blocksToHtml } from '../../src/common/utils/html';
import { AdminLessonRevisionsService } from '../../src/lessons/revisions/admin-lesson-revisions.service';
import { AdminQuizRevisionsService } from '../../src/quizzes/revisions/admin-quiz-revisions.service';
import { GeminiEmbeddingProvider } from '../../src/ai/gemini-embedding.provider';
import { FakeEmbeddingProvider } from '../../src/ai/fake-embedding.provider';
import { LessonIndexingService } from '../../src/ai/lesson-indexing.service';

const TEST_DATABASE = 'history_learning_backfill_test';
const operation = process.argv[2] ?? '--validate';
const operations = ['--validate', '--preflight', '--apply-test', '--index-fake-test', '--index-gemini-test'];
const nonblank = z.string().trim().min(1);
const factSchema = z.object({
  id: nonblank,
  text: nonblank,
  status: z.literal('VERIFIED_SOURCE'),
  evidence: z.object({ file: nonblank, page: z.string().regex(/^[1-9]\d*(?:–[1-9]\d*)?$/u), note: nonblank }),
});
const releaseSchema = z.array(z.object({
  mode: z.enum(['UPDATE_P02', 'CREATE']),
  lesson: z.object({
    slug: z.string().regex(/^(primary-g0[45]-sgk-\d{2}|a212c-g\d{2}-[a-z0-9-]+)$/),
    title: nonblank,
    grade: z.enum(['GRADE_4', 'GRADE_5', 'GRADE_9', 'GRADE_12']),
    difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']),
    estimatedTime: z.number().int().positive(),
    displayOrder: z.number().int().nonnegative(),
  }),
  facts: z.array(factSchema).min(1),
  quiz: z.object({ questions: z.unknown() }).passthrough(),
})).min(1);

function loadRelease() {
  const data = releaseSchema.parse(JSON.parse(readFileSync(join(__dirname, 'a212c-p04c', 'release.json'), 'utf8')));
  const kb = z.array(z.object({ lessonSlug: nonblank, facts: z.array(z.unknown()) }))
    .parse(JSON.parse(readFileSync(join(__dirname, 'a212c-p04c', 'historical-knowledge-base.json'), 'utf8')));
  if (new Set(data.map((row) => row.lesson.slug)).size !== data.length) throw new Error('Duplicate lesson slug');
  const factIds = new Set<string>();
  return data.map(({ mode, lesson, facts, quiz }) => {
    const { slug, grade, ...fields } = lesson;
    const scope = mode === 'UPDATE_P02' ? /^primary-g0[45]-/ : /^a212c-g(?:09|12)-/;
    if (!scope.test(slug) || !slug.includes(`-g${grade.slice(6).padStart(2, '0')}-`)) throw new Error(`Scope mismatch: ${slug}`);
    const source = kb.filter((row) => row.lessonSlug === slug);
    if (source.length !== 1 || JSON.stringify(source[0]!.facts.map((f) => factSchema.parse(f))) !== JSON.stringify(facts)) {
      throw new Error(`KB facts differ from release: ${slug}`);
    }
    for (const fact of facts) {
      if (!fact.id.startsWith(`${slug}-fact-`) || factIds.has(fact.id)) throw new Error(`Invalid fact ID: ${fact.id}`);
      factIds.add(fact.id);
    }
    const validatedQuiz = CreateQuizSchema.parse({ ...quiz, lessonId: slug });
    const validatedQuestions = validateQuizQuestions(quiz.questions);
    if (!validatedQuestions.success) throw new Error(`${slug}: ${validatedQuestions.errors.join(', ')}`);
    const { lessonId: _slug, status: _status, ...quizFields } = validatedQuiz;
    const blocks = ContentJsonSchema.parse({
      version: 1,
      blocks: [
        { id: `${slug}-facts`, type: 'text', text: `## Kiến thức chính\n\n${facts.map((fact) => fact.text).join('\n\n')}` },
        { id: `${slug}-sources`, type: 'text', text: `## Nguồn đối chiếu\n\n${[...new Set(facts.map(({ evidence }) => `${evidence.file.replace(/\.pdf$/i, '')}, tr. ${evidence.page}.`))].join('\n\n')}` },
      ],
    });
    return {
      mode, slug, grade, facts, quizFields, questions: validatedQuestions.data,
      lessonFields: { ...fields, summary: facts[0]!.text, content: blocksToHtml(blocks), contentJson: blocks as unknown as Prisma.InputJsonValue },
    };
  });
}
type ReleaseRow = ReturnType<typeof loadRelease>[number];
const include = {
  grade: true,
  currentRevision: true,
  quiz: { include: { questions: { include: { answers: true } }, currentRevision: { include: { questions: { include: { answers: true } } } }, _count: { select: { attempts: true } } } },
} satisfies Prisma.LessonInclude;
type LessonState = Prisma.LessonGetPayload<{ include: typeof include }>;
const ordered = <T extends { displayOrder: number }>(rows: T[]) => [...rows].sort((a, b) => a.displayOrder - b.displayOrder);
const questionData = (rows: ReleaseRow['questions']) => ordered(rows).map(
  ({ content, type, points, explanation, displayOrder, answers }) => ({
    content, type, points, explanation: explanation ?? null, displayOrder,
    answers: ordered(answers).map(({ content, isCorrect, displayOrder }) => ({ content, isCorrect, displayOrder })),
  }),
);

function matchesRelease(row: ReleaseRow, lesson: LessonState) {
  const revision = lesson.currentRevision;
  const quizRevision = lesson.quiz?.currentRevision;
  if (lesson.status !== 'PUBLISHED' || revision?.status !== 'PUBLISHED' ||
      lesson.quiz?.status !== 'PUBLISHED' || quizRevision?.status !== 'PUBLISHED') return false;
  const expectedBlocks = ContentJsonSchema.parse(row.lessonFields.contentJson);
  const matchesLesson = (value: LessonState | NonNullable<LessonState['currentRevision']>) =>
    value.title === row.lessonFields.title && value.summary === row.lessonFields.summary &&
    value.content === row.lessonFields.content && value.difficulty === row.lessonFields.difficulty &&
    value.estimatedTime === row.lessonFields.estimatedTime &&
    JSON.stringify(ContentJsonSchema.safeParse(value.contentJson).data) === JSON.stringify(expectedBlocks);
  return matchesLesson(lesson) && matchesLesson(revision) &&
    JSON.stringify(questionData(lesson.quiz.questions)) === JSON.stringify(questionData(row.questions)) &&
    quizRevision.title === row.quizFields.title &&
    quizRevision.description === (row.quizFields.description ?? null) &&
    quizRevision.passScore === row.quizFields.passScore &&
    quizRevision.timeLimit === (row.quizFields.timeLimit ?? null) &&
    JSON.stringify(questionData(quizRevision.questions)) === JSON.stringify(questionData(row.questions));
}

function classify(row: ReleaseRow, state: LessonState | null) {
  if (!state) {
    if (row.mode === 'CREATE') return 'READY';
    throw new Error(`P02 lesson missing: ${row.slug}`);
  }
  if (state.grade.code !== row.grade || !state.quiz) throw new Error(`Grade or quiz mismatch: ${row.slug}`);
  if (matchesRelease(row, state)) return 'APPLIED';
  if (row.mode === 'CREATE' || state.status !== 'DRAFT' || state.currentRevisionId ||
      state.quiz.status !== 'DRAFT' || state.quiz.currentRevisionId || state.quiz._count.attempts) {
    throw new Error(`Unexpected live data for ${row.slug}; inspect before retrying`);
  }
  return 'READY';
}

async function applyPair(prisma: PrismaClient, row: ReleaseRow) {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${'a212c-p04:' + row.slug}, 0))`;
    const existing = await tx.lesson.findUnique({ where: { slug: row.slug }, include });
    if (classify(row, existing) === 'APPLIED') return;
    if (existing?.quiz) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${'lesson-revision:' + existing.id}, 0))`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${'quiz-revision:' + existing.quiz.id}, 0))`;
      if (classify(row, await tx.lesson.findUnique({ where: { slug: row.slug }, include })) === 'APPLIED') return;
    }

    const grade = await tx.grade.findUniqueOrThrow({ where: { code: row.grade } });
    const lesson = existing
      ? await tx.lesson.update({ where: { id: existing.id }, data: row.lessonFields })
      : await tx.lesson.create({ data: { ...row.lessonFields, slug: row.slug, gradeId: grade.id } });
    const questions = questionData(row.questions).map(({ answers, ...question }) => ({
      ...question, answers: { create: answers },
    }));
    const quiz = existing?.quiz
      ? await tx.quiz.update({ where: { id: existing.quiz.id }, data: {
          ...row.quizFields,
          questions: { deleteMany: {}, create: questions },
        } })
      : await tx.quiz.create({ data: {
          ...row.quizFields, lessonId: lesson.id, questions: { create: questions },
        } });

    // Both existing services use callback transactions. Bind their callbacks to this
    // outer transaction so the lesson, quiz, snapshots and pointers commit together.
    const scopedPrisma = {
      $transaction: (callback: (client: Prisma.TransactionClient) => unknown) => callback(tx),
    } as unknown as PrismaService;
    const lessons = new AdminLessonRevisionsService(scopedPrisma);
    const quizzes = new AdminQuizRevisionsService(scopedPrisma);
    const lessonDraft = await lessons.createDraft(lesson.id);
    const quizDraft = await quizzes.createDraft(quiz.id);
    await quizzes.publish(quiz.id, quizDraft.id);
    await lessons.publish(lesson.id, lessonDraft.id);
    const final = await tx.lesson.findUniqueOrThrow({ where: { id: lesson.id }, include });
    if (!matchesRelease(row, final)) throw new Error(`Readback differs from release: ${row.slug}`);
  }, { timeout: 30000 });
}

async function main() {
  if (!operations.includes(operation) || process.argv.length > 3) throw new Error('Use ' + operations.join(' | '));
  const rows = loadRelease();
  console.log(`DATA: ${rows.length} lesson/quiz pairs, ${rows.reduce((n, row) => n + row.questions.length, 0)} questions`);
  if (operation === '--validate') return;

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  const target = new URL(url);
  if (!['postgres:', 'postgresql:'].includes(target.protocol) || decodeURIComponent(target.pathname) !== '/' + TEST_DATABASE) {
    throw new Error(`DATABASE_URL must target ${TEST_DATABASE}`);
  }
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    const identity = await prisma.$queryRaw<Array<{ name: string }>>`SELECT current_database()::text AS name`;
    if (identity.length !== 1 || identity[0]?.name !== TEST_DATABASE) throw new Error('Actual database identity mismatch');
    const grades = new Set((await prisma.grade.findMany({ select: { code: true } })).map(({ code }) => code));
    const states = [];
    for (const row of rows) {
      if (!grades.has(row.grade)) throw new Error(`Missing grade ${row.grade}`);
      const lesson = await prisma.lesson.findUnique({ where: { slug: row.slug }, include });
      const state = classify(row, lesson);
      states.push({ row, state, lesson });
      console.log(`${state} ${row.slug}`);
    }
    if (operation === '--preflight') return;
    if (operation === '--apply-test') {
      for (const { row, state } of states) {
        if (state === 'APPLIED') continue;
        await applyPair(prisma, row);
        console.log(`VERIFIED_PUBLISHED ${row.slug}`);
      }
      return;
    }
    if (states.some(({ state }) => state !== 'APPLIED')) throw new Error('Apply release before indexing');
    const config = new ConfigService();
    const provider = operation === '--index-fake-test' ? new FakeEmbeddingProvider() : new GeminiEmbeddingProvider(config);
    const indexing = new LessonIndexingService(prisma as unknown as PrismaService, provider, config);
    for (const { lesson, row } of states) {
      if (!lesson?.currentRevisionId) throw new Error(`Missing published revision: ${row.slug}`);
      const result = await indexing.reindexLesson(lesson.id);
      const [verified] = await prisma.$queryRaw<Array<{ count: number }>>`
        SELECT COUNT(*)::int AS count FROM lesson_revision_chunks
        WHERE "lessonRevisionId" = ${lesson.currentRevisionId}
          AND "embeddingModel" = ${provider.modelIdentifier} AND embedding IS NOT NULL
      `;
      if (!result.chunkCount || verified?.count !== result.chunkCount) throw new Error(`Index readback failed: ${row.slug}`);
      console.log(`VERIFIED_INDEX ${row.slug} ${result.chunkCount} ${provider.modelIdentifier}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown error';
  console.error(message.replace(/postgres(?:ql)?:\/\/[^\s"'\u0060]+/gi, '[DATABASE_URL]'));
  process.exitCode = 1;
});
