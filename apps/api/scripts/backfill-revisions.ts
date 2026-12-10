import 'dotenv/config';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { AdminLessonRevisionsService } from '../src/lessons/revisions/admin-lesson-revisions.service';
import { AdminQuizRevisionsService } from '../src/quizzes/revisions/admin-quiz-revisions.service';
import { ConfigModule, ConfigService } from '@nestjs/config';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
  ],
  providers: [
    {
      provide: PrismaService,
      useFactory: (config: ConfigService) => {
        return new PrismaService(config);
      },
      inject: [ConfigService],
    },
    {
      provide: AdminLessonRevisionsService,
      useFactory: (prisma: PrismaService) => {
        return new AdminLessonRevisionsService(prisma);
      },
      inject: [PrismaService],
    },
    {
      provide: AdminQuizRevisionsService,
      useFactory: (prisma: PrismaService) => {
        return new AdminQuizRevisionsService(prisma);
      },
      inject: [PrismaService],
    },
  ],
})
class BackfillModule {}

async function main() {
  const url = process.env.DATABASE_URL ?? '';

  const dbName = new URL(process.env.DATABASE_URL ?? '').pathname.slice(1);

  if (dbName !== 'history_learning_backfill_test') {
    throw new Error(
      `REFUSED: Database "${dbName}" is not the approved test database.`,
    );
  }

  const app = await NestFactory.createApplicationContext(BackfillModule, {
    logger: ['error', 'warn'],
  });

  try {
    const prisma = app.get(PrismaService);
    const lessonService = app.get(AdminLessonRevisionsService);
    const quizService = app.get(AdminQuizRevisionsService);

    const lessons = await prisma.lesson.findMany({
      select: {
        id: true,
        title: true,
        currentRevisionId: true,
        status: true,
      },
      orderBy: { id: 'asc' },
    });

    const quizzes = await prisma.quiz.findMany({
      select: {
        id: true,
        title: true,
        currentRevisionId: true,
        status: true,
        questions: {
          select: {
            id: true,
            points: true,
            answers: {
              select: { isCorrect: true },
            },
          },
        },
      },
      orderBy: { id: 'asc' },
    });

    console.log(`Lessons: ${lessons.length}`);
    console.log(`Quizzes: ${quizzes.length}`);

    // Kiểm tra trước khi thay đổi dữ liệu.
    for (const quiz of quizzes) {
      if (quiz.currentRevisionId) continue;

      if (
        quiz.questions.length === 0 ||
        quiz.questions.some(
          (q) =>
            q.points <= 0 ||
            q.answers.length === 0 ||
            !q.answers.some((a) => a.isCorrect),
        )
      ) {
        throw new Error(
          `Quiz "${quiz.title}" has invalid questions or answers.`,
        );
      }
    }

    
    for (const lesson of lessons) {
        if (lesson.currentRevisionId) {
            console.log(`SKIP linked lesson: ${lesson.title}`);
            continue;
        }

        const existing = await prisma.lessonRevision.findFirst({
            where: { lessonId: lesson.id },
            orderBy: { version: 'asc' },
        });

        // Bài DRAFT/ARCHIVED có thể đã có revision
        // nhưng chưa có currentRevisionId.
        if (lesson.status !== 'PUBLISHED' && existing) {
            console.log(`SKIP existing ${lesson.status}: ${lesson.title}`);
            continue;
        }

        if (existing && existing.status !== 'DRAFT') {
            throw new Error(
            `Lesson "${lesson.title}" has an unexpected existing revision: ${existing.status}`,
            );
        }

        const revision =
            existing ?? (await lessonService.createDraft(lesson.id));

        if (lesson.status === 'PUBLISHED') {
            await lessonService.publish(lesson.id, revision.id);
            console.log(`PUBLISHED lesson: ${lesson.title}`);
        } else {
            console.log(`KEEP ${lesson.status}: ${lesson.title}`);
        }
    }


    for (const quiz of quizzes) {
      if (quiz.currentRevisionId) {
        console.log(`SKIP quiz: ${quiz.title}`);
        continue;
      }

      const existing = await prisma.quizRevision.findFirst({
        where: { quizId: quiz.id },
        orderBy: { version: 'asc' },
      });

      const revision =
        existing ?? (await quizService.createDraft(quiz.id));

      if (revision.status === 'DRAFT') {
        await quizService.publish(quiz.id, revision.id);
      } else {
        throw new Error(
          `Quiz "${quiz.title}" has an existing non-draft revision. Manual review required.`,
        );
      }

      console.log(`OK quiz: ${quiz.title}`);
    }

    console.log('Backfill completed.');
  } finally {
    await app.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
