import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { validateQuizQuestions } from '@history-learning/shared';
import type { QuestionDto } from '@history-learning/shared';
import { z } from 'zod';
import { scopeFilters } from '../../src/common/admin-scope';
import type { PrismaService } from '../../src/common/prisma/prisma.service';
import { PrismaClient } from '../../src/generated/prisma/client';
import type { Prisma } from '../../src/generated/prisma/client';
import type { QuestionType } from '../../src/generated/prisma/enums';
import { AdminQuizRevisionsService } from '../../src/quizzes/revisions/admin-quiz-revisions.service';

const TEST_DATABASE = 'history_learning_backfill_test';
const MIN_QUESTIONS = 10;
const gradeCodes = Array.from({ length: 9 }, (_, i) => `GRADE_${i + 4}`);
const targetSchema = z.array(z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  grade: z.enum(['GRADE_4', 'GRADE_5', 'GRADE_6', 'GRADE_7', 'GRADE_8', 'GRADE_9']),
  title: z.string().min(1),
  source: z.array(z.string().min(1)).min(1),
  mode: z.enum(['EXTEND', 'ENABLE']),
  baseline: z.array(z.unknown()),
  additional: z.array(z.unknown()).min(1),
})).length(34);

type Question = Omit<QuestionDto, 'type'> & { type: QuestionType };
const ordered = <T extends { displayOrder: number }>(items: T[]) =>
  [...items].sort((a, b) => a.displayOrder - b.displayOrder);

function questionData(questions: Question[]) {
  return ordered(questions).map(({ content, type, points, explanation, answers }, displayOrder) => ({
    content, type, points, explanation: explanation ?? null, displayOrder,
    answers: ordered(answers).map(({ content, isCorrect }, displayOrder) => ({ content, isCorrect, displayOrder })),
  }));
}

const questionSignature = (questions: Question[]) => JSON.stringify(questionData(questions));
const key = (text: string) => text.trim().normalize('NFC').toLowerCase();

function parseQuestions(raw: unknown[], slug: string) {
  const validation = validateQuizQuestions(raw);
  if (!validation.success) throw new Error(`${slug}: ${validation.errors.join('; ')}`);
  if (new Set(validation.data.map(({ content }) => key(content))).size !== validation.data.length ||
      validation.data.some(({ answers }) => new Set(answers.map(({ content }) => key(content))).size !== answers.length)) {
    throw new Error(`Duplicate question or answer text for ${slug}`);
  }
  return questionData(validation.data);
}

function loadTargets() {
  const input = targetSchema.parse(JSON.parse(readFileSync(join(__dirname, 'a212c-p06d', 'quiz-backfill.json'), 'utf8')));
  if (new Set(input.map(({ slug }) => slug)).size !== input.length ||
      input.filter(({ mode }) => mode === 'EXTEND').length !== 28) {
    throw new Error('Expected 28 unique short quizzes and 6 unique unavailable quizzes');
  }
  return input.map(({ baseline, additional, slug, grade, mode }) => {
    if (baseline.length + additional.length !== MIN_QUESTIONS ||
        (mode === 'ENABLE' ? baseline.length !== 0 : ![2, 3].includes(baseline.length))) {
      throw new Error(`Unexpected baseline size for ${slug}`);
    }
    const previous = baseline.length ? parseQuestions(baseline, slug) : [];
    // Source seed files use both 0-based and 1-based display orders.
    // Put baseline questions first before validating and numbering the new revision.
    const questions = parseQuestions([...previous, ...additional], slug);
    return { slug, grade, mode, questions, baseline: questionSignature(previous), additionalCount: additional.length };
  });
}

type Target = ReturnType<typeof loadTargets>[number];
const lessonInclude = {
  grade: { select: { code: true } },
  quiz: { include: {
    questions: { include: { answers: true } },
    currentRevision: { include: { questions: { include: { answers: true } } } },
  } },
} satisfies Prisma.LessonInclude;
type LessonState = Prisma.LessonGetPayload<{ include: typeof lessonInclude }>;
const quizAvailable = (quiz: LessonState['quiz']) =>
  quiz?.status === 'PUBLISHED' &&
  (quiz.currentRevisionId == null || quiz.currentRevision?.status === 'PUBLISHED');

function classify(target: Target, lesson: LessonState | null) {
  if (!lesson || lesson.status !== 'PUBLISHED' || lesson.grade.code !== target.grade) {
    throw new Error(`Expected published ${target.grade} lesson: ${target.slug}`);
  }
  const quiz = lesson.quiz;
  const revision = quiz?.currentRevision;
  const questions = revision?.questions ?? quiz?.questions ?? [];
  if (quizAvailable(quiz)) {
    if (questions.length >= MIN_QUESTIONS) {
      return revision?.status === 'PUBLISHED' && questionSignature(questions) === questionSignature(target.questions)
        ? 'APPLIED' : revision ? 'ALREADY_READY' : 'SNAPSHOT_READY';
    }
    if (target.mode === 'EXTEND' && questionSignature(questions) === target.baseline) return 'EXTEND';
    throw new Error(`Published quiz differs from expected baseline: ${target.slug}`);
  }
  if (target.mode !== 'ENABLE') throw new Error(`Expected a published quiz: ${target.slug}`);
  if (!quiz) return 'CREATE';
  if (quiz.status !== 'PUBLISHED') return quiz.status === 'DRAFT' ? 'PUBLISH_FROM_DRAFT' : 'PUBLISH_FROM_ARCHIVED';
  return 'REPAIR_REVISION';
}

const shouldWrite = (action: ReturnType<typeof classify>) => action !== 'APPLIED' && action !== 'ALREADY_READY';

function nestedQuestions(questions: Target['questions']) {
  return questions.map(({ answers, ...fields }) => ({ ...fields, answers: { create: answers } }));
}

async function apply(prisma: PrismaClient, target: Target) {
  const slug = target.slug;
  const where = { slug };
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${'a212c-quiz-backfill:' + slug}, 0))`;
    const before = await tx.lesson.findUniqueOrThrow({ where, include: lessonInclude });
    if (before.quiz) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${'quiz-revision:' + before.quiz.id}, 0))`;
    }
    const lesson = await tx.lesson.findUniqueOrThrow({ where, include: lessonInclude });
    if (lesson.quiz?.id !== before.quiz?.id) throw new Error(`Quiz was changed concurrently: ${slug}`);
    const action = classify(target, lesson);
    if (!shouldWrite(action)) return action;

    const quiz = lesson.quiz ?? await tx.quiz.create({
      data: {
        lessonId: lesson.id,
        title: `Ôn tập: ${lesson.title}`,
        description: '10 câu trắc nghiệm dựa trên nội dung bài học.',
        passScore: 60,
        timeLimit: 600,
        questions: { create: nestedQuestions(target.questions) },
      },
    });
    const scoped = { $transaction: (callback: (client: Prisma.TransactionClient) => unknown) => callback(tx) };
    const revisions = new AdminQuizRevisionsService(scoped as unknown as PrismaService);
    const draft = await revisions.createDraft(quiz.id);
    const expected = action === 'SNAPSHOT_READY' ? questionSignature(draft.questions) : questionSignature(target.questions);
    if (action !== 'SNAPSHOT_READY') {
      await revisions.edit(quiz.id, draft.id, { title: draft.title, questions: target.questions });
    }
    await revisions.publish(quiz.id, draft.id);

    const result = await tx.lesson.findUniqueOrThrow({ where, include: lessonInclude });
    if (!quizAvailable(result.quiz) || result.quiz?.currentRevision?.id !== draft.id ||
        result.quiz.currentRevision.questions.length < MIN_QUESTIONS ||
        questionSignature(result.quiz.currentRevision.questions) !== expected) {
      throw new Error(`Quiz revision readback failed: ${slug}`);
    }
    return action;
  }, { timeout: 30000 });
}

async function preflight(prisma: PrismaClient, targets: Target[]) {
  return Promise.all(targets.map(async (target) => {
    const lesson = await prisma.lesson.findUnique({ where: { slug: target.slug }, include: lessonInclude });
    const action = classify(target, lesson);
    console.log(`QUIZ_${action} ${target.grade} ${target.slug}`);
    return { target, action } as const;
  }));
}

async function audit(prisma: PrismaClient) {
  const lessons = await prisma.lesson.findMany({
    where: { status: 'PUBLISHED', AND: [scopeFilters('official').lesson] },
    orderBy: { slug: 'asc' },
    select: {
      slug: true, grade: { select: { code: true } },
      quiz: { select: {
        status: true, currentRevisionId: true, _count: { select: { questions: true } },
        currentRevision: { select: { status: true, _count: { select: { questions: true } } } },
      } },
    },
  });
  const coverage = new Map(gradeCodes.map((grade) => [grade, { lessons: 0, ready: 0, short: 0, missing: 0 }]));
  for (const { slug, grade: { code }, quiz } of lessons) {
    const totals = coverage.get(code)!;
    totals.lessons++;
    if (quiz?.status !== 'PUBLISHED' ||
        (quiz.currentRevisionId && quiz.currentRevision?.status !== 'PUBLISHED')) {
      totals.missing++;
      console.log(`QUIZ_UNAVAILABLE ${code} ${slug}`);
      continue;
    }
    const count = quiz.currentRevision?._count.questions ?? quiz._count.questions;
    if (count < MIN_QUESTIONS) {
      totals.short++;
      console.log(`QUIZ_SHORT ${code} ${slug} ${count}`);
    } else {
      totals.ready++;
    }
  }
  for (const [code, totals] of coverage) console.log(`QUIZ_COVERAGE ${code} ${JSON.stringify(totals)}`);
}

async function main() {
  const operation = process.argv[2] ?? '--validate';
  if (!['--validate', '--preflight', '--apply-test', '--verify-test'].includes(operation)) {
    throw new Error(`Unsupported operation: ${operation}`);
  }
  const targets = loadTargets();
  console.log(`QUIZ_BACKFILL_DATA ${targets.length} quizzes, ${targets.reduce((n, t) => n + t.additionalCount, 0)} new questions`);
  if (operation === '--validate') return;

  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('DATABASE_URL is required');
  const url = new URL(raw);
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || decodeURIComponent(url.pathname) !== `/${TEST_DATABASE}`) {
    throw new Error(`DATABASE_URL must target ${TEST_DATABASE}`);
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: raw }) });
  try {
    const result = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database()::text AS name`;
    if (result[0]?.name !== TEST_DATABASE) throw new Error(`Connected database is not ${TEST_DATABASE}`);
    const plan = await preflight(prisma, targets);
    if (operation === '--apply-test') {
      for (const { target, action } of plan) {
        if (!shouldWrite(action)) continue;
        const applied = await apply(prisma, target);
        console.log(`QUIZ_BACKFILL_RESULT ${applied} ${target.slug}`);
      }
    }
    if (operation === '--verify-test') {
      await audit(prisma);
      if (plan.some(({ action }) => shouldWrite(action))) throw new Error('One or more scoped quizzes are still pending');
      console.log(`QUIZ_BACKFILL_VERIFIED ${targets.length}/${targets.length}`);
    }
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

export { apply, classify, loadTargets, questionSignature };
