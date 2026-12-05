import * as fs from 'fs';
import * as path from 'path';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { collectSeedJsonFiles, readSeedJson } from './seed-utils.js';
import {
  type QuizJsonData,
  type QuizQuestionJsonData,
  buildQuestionCreateInput,
  validateQuizPayload,
} from './quiz-utils.js';

async function syncExamQuestions(
  prisma: PrismaClient,
  examId: string,
  questions: QuizQuestionJsonData[],
) {
  const existingExam = await prisma.exam.findUniqueOrThrow({
    where: { id: examId },
    include: {
      questions: {
        include: { answers: true },
      },
    },
  });

  const attemptCount = await prisma.examAttempt.count({
    where: { examId },
  });

  if (attemptCount === 0) {
    await prisma.examQuestion.deleteMany({ where: { examId } });
    for (const q of questions) {
      await prisma.examQuestion.create({
        data: {
          examId,
          ...buildQuestionCreateInput(q),
        },
      });
    }
    return;
  }

  for (const q of questions) {
    const existingQ = existingExam.questions.find(
      (eq) => eq.displayOrder === q.displayOrder,
    );
    if (existingQ) {
      await prisma.examQuestion.update({
        where: { id: existingQ.id },
        data: {
          content: q.content.trim(),
          type: q.type,
          points: q.points ?? 1,
          explanation: q.explanation?.trim() || null,
        },
      });

      for (const a of q.answers) {
        const existingA = existingQ.answers.find(
          (ea) => ea.displayOrder === a.displayOrder,
        );
        if (existingA) {
          await prisma.examAnswer.update({
            where: { id: existingA.id },
            data: {
              content: a.content.trim(),
              isCorrect: Boolean(a.isCorrect),
            },
          });
        } else {
          await prisma.examAnswer.create({
            data: {
              questionId: existingQ.id,
              content: a.content.trim(),
              isCorrect: Boolean(a.isCorrect),
              displayOrder: a.displayOrder,
            },
          });
        }
      }
    } else {
      await prisma.examQuestion.create({
        data: {
          examId,
          ...buildQuestionCreateInput(q),
        },
      });
    }
  }
}

export async function seedExams(prisma: PrismaClient) {
  console.log('  Seeding standalone exams ("Luyện đề") from JSON files...');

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

    const existingExam = await prisma.exam.findFirst({
      where: {
        gradeId,
        title: titleTrimmed,
      },
      select: { id: true },
    });

    if (!existingExam) {
      await prisma.exam.create({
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
      await prisma.exam.update({
        where: { id: existingExam.id },
        data: {
          description: examData.description?.trim() || null,
          timeLimit: examData.timeLimit ?? null,
          passScore: examData.passScore ?? 60,
          status: examData.status || 'PUBLISHED',
        },
      });

      await syncExamQuestions(prisma, existingExam.id, examData.questions);
    }

    count++;
  }

  console.log(`  ✓ Seeded ${count} standalone exams successfully`);
}
