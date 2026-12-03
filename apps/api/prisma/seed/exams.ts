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

export async function seedExams(prisma: PrismaClient) {
  console.log('  Seeding standalone exam quizzes ("Luyện đề") from JSON files...');

  const examsDir = path.resolve(__dirname, 'exams');
  if (!fs.existsSync(examsDir)) {
    console.log('  No exams directory found, skipping.');
    return;
  }

  const allGrades = await prisma.grade.findMany({
    select: { id: true, code: true },
  });
  const gradeMap = new Map(allGrades.map((g) => [g.code, g.id]));

  const files = collectSeedJsonFiles(examsDir);
  const seenExamTitles = new Set<string>();
  let count = 0;

  for (const file of files) {
    const label = `exams/${file.relativePath}`;
    const examData = readSeedJson<QuizJsonData>(file);
    validateQuizPayload(examData, label);

    const gradeCode = examData.grade || file.folderGradeCode;
    if (!gradeCode) {
      throw new Error(
        `[Lỗi File: ${label}] Đề luyện thi phải khai báo trường "grade" hoặc đặt trong thư mục grade-4..grade-12.`,
      );
    }

    if (file.folderGradeCode && gradeCode !== file.folderGradeCode) {
      throw new Error(
        `[Lỗi File: ${label}] File nằm trong thư mục lớp "${file.folderGradeCode}" nhưng trường "grade" lại là "${gradeCode}".`,
      );
    }

    const gradeId = gradeMap.get(gradeCode);
    if (!gradeId) {
      throw new Error(
        `[Lỗi File: ${label}] Tham chiếu gradeCode không tồn tại: "${gradeCode}".`,
      );
    }

    const titleTrimmed = examData.title.trim();
    const titleKey = `${gradeCode}:${titleTrimmed.toLowerCase()}`;
    if (seenExamTitles.has(titleKey)) {
      throw new Error(
        `[Lỗi File: ${label}] Trùng tiêu đề đề thi "${titleTrimmed}" trong lớp "${gradeCode}".`,
      );
    }
    seenExamTitles.add(titleKey);

    const existingExam = await prisma.quiz.findFirst({
      where: {
        gradeId,
        title: titleTrimmed,
        lessons: { none: {} },
      },
      select: { id: true },
    });

    if (!existingExam) {
      await prisma.quiz.create({
        data: {
          gradeId,
          title: titleTrimmed,
          description: examData.description?.trim() || null,
          timeLimit: examData.timeLimit ?? null,
          passScore: examData.passScore ?? 60,
          status: examData.status || 'PUBLISHED',
          questions: {
            create: examData.questions.map(buildQuestionCreateInput),
          },
        },
      });
    } else {
      await prisma.quiz.update({
        where: { id: existingExam.id },
        data: {
          description: examData.description?.trim() || null,
          timeLimit: examData.timeLimit ?? null,
          passScore: examData.passScore ?? 60,
          status: examData.status || 'PUBLISHED',
        },
      });

      await syncQuizQuestions(prisma, existingExam.id, examData.questions);
    }

    count++;
  }

  console.log(`  ✓ Seeded ${count} standalone exam quizzes successfully`);
}
