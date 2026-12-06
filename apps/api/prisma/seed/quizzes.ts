import * as fs from 'fs';
import * as path from 'path';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { collectSeedJsonFiles, readSeedJson } from './seed-utils.js';
import {
  type QuizJsonData,
  buildQuestionCreateInput,
  syncQuizQuestions,
  validateQuizPayload,
} from './quiz-utils.js';

export async function seedQuizzes(prisma: PrismaClient) {
  console.log('  Seeding lesson quizzes from JSON files...');

  const quizzesDir = path.resolve(__dirname, 'quizzes');
  if (!fs.existsSync(quizzesDir)) {
    console.log('  No quizzes directory found, skipping.');
    return;
  }

  const allLessons = await prisma.lesson.findMany({
    select: {
      id: true,
      slug: true,
      gradeId: true,
      grade: { select: { code: true } },
    },
  });

  const lessonMap = new Map(
    allLessons.map((l) => [
      l.slug,
      { id: l.id, gradeId: l.gradeId, gradeCode: l.grade.code },
    ]),
  );

  const files = collectSeedJsonFiles(quizzesDir);
  let count = 0;

  for (const file of files) {
    const label = `quizzes/${file.relativePath}`;
    const lessonSlug = file.fileSlug;
    const lesson = lessonMap.get(lessonSlug);
    if (!lesson) {
      throw new Error(
        `[Lỗi File: ${label}] Quiz theo bài học không có bài học tương ứng với slug "${lessonSlug}".`,
      );
    }

    if (file.folderGradeCode && lesson.gradeCode !== file.folderGradeCode) {
      throw new Error(
        `[Lỗi File: ${label}] Quiz nằm trong thư mục lớp "${file.folderGradeCode}" nhưng bài học "${lessonSlug}" thuộc lớp "${lesson.gradeCode}".`,
      );
    }

    const quizData = readSeedJson<QuizJsonData>(file);
    validateQuizPayload(quizData, label);

    const existingQuiz = await prisma.quiz.findFirst({
      where: {
        lessons: { some: { lessonId: lesson.id } },
      },
      select: { id: true },
    });

    if (!existingQuiz) {
      await prisma.quiz.create({
        data: {
          gradeId: lesson.gradeId,
          title: quizData.title.trim(),
          description: quizData.description?.trim() || null,
          timeLimit: quizData.timeLimit ?? null,
          passScore: quizData.passScore ?? 60,
          status: quizData.status || 'PUBLISHED',
          lessons: {
            create: [{ lessonId: lesson.id }],
          },
          questions: {
            create: quizData.questions.map(buildQuestionCreateInput),
          },
        },
      });
    } else {
      await prisma.quiz.update({
        where: { id: existingQuiz.id },
        data: {
          gradeId: lesson.gradeId,
          title: quizData.title.trim(),
          description: quizData.description?.trim() || null,
          timeLimit: quizData.timeLimit ?? null,
          passScore: quizData.passScore ?? 60,
          status: quizData.status || 'PUBLISHED',
        },
      });

      await prisma.quizLesson.upsert({
        where: { quizId_lessonId: { quizId: existingQuiz.id, lessonId: lesson.id } },
        create: { quizId: existingQuiz.id, lessonId: lesson.id },
        update: {},
      });

      await syncQuizQuestions(prisma, existingQuiz.id, quizData.questions);
    }

    count++;
  }

  console.log(`  ✓ Seeded ${count} lesson quizzes successfully`);
}
