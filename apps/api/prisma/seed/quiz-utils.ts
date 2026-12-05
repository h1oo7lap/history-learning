import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { validateQuizQuestions } from '@history-learning/shared';

export interface QuizAnswerJsonData {
  content: string;
  isCorrect: boolean;
  displayOrder: number;
}

export interface QuizQuestionJsonData {
  content: string;
  type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TRUE_FALSE';
  points?: number;
  explanation?: string | null;
  displayOrder: number;
  answers: QuizAnswerJsonData[];
}

export interface QuizJsonData {
  title: string;
  description?: string | null;
  grade?: string;
  timeLimit?: number | null;
  passScore?: number | null;
  status?: 'PUBLISHED' | 'DRAFT' | 'ARCHIVED';
  questions: QuizQuestionJsonData[];
}

export function buildQuestionCreateInput(q: QuizQuestionJsonData) {
  return {
    content: q.content.trim(),
    type: q.type,
    points: q.points ?? 1,
    explanation: q.explanation?.trim() || null,
    displayOrder: q.displayOrder,
    answers: {
      create: q.answers.map((a) => ({
        content: a.content.trim(),
        isCorrect: Boolean(a.isCorrect),
        displayOrder: a.displayOrder,
      })),
    },
  };
}

export function validateQuizPayload(quizData: QuizJsonData, label: string) {
  if (!quizData.title || typeof quizData.title !== 'string' || !quizData.title.trim()) {
    throw new Error(`[Lỗi File: ${label}] Thiếu trường bắt buộc "title".`);
  }

  if (
    quizData.passScore != null &&
    (typeof quizData.passScore !== 'number' ||
      quizData.passScore < 0 ||
      quizData.passScore > 100)
  ) {
    throw new Error(
      `[Lỗi File: ${label}] Trường "passScore" phải là số trong khoảng từ 0 đến 100.`,
    );
  }

  if (
    quizData.timeLimit != null &&
    (typeof quizData.timeLimit !== 'number' || quizData.timeLimit <= 0)
  ) {
    throw new Error(
      `[Lỗi File: ${label}] Trường "timeLimit" phải là số giây nguyên dương hoặc null.`,
    );
  }

  if (
    quizData.status &&
    !['PUBLISHED', 'DRAFT', 'ARCHIVED'].includes(quizData.status)
  ) {
    throw new Error(
      `[Lỗi File: ${label}] Trường "status" không hợp lệ (phải là PUBLISHED, DRAFT hoặc ARCHIVED).`,
    );
  }

  if (!Array.isArray(quizData.questions) || quizData.questions.length === 0) {
    throw new Error(
      `[Lỗi File: ${label}] Trường "questions" phải là mảng câu hỏi không rỗng.`,
    );
  }

  const qValidation = validateQuizQuestions(quizData.questions);
  if (!qValidation.success) {
    throw new Error(
      `[Lỗi File: ${label}] Lỗi ràng buộc ở trường "questions": ${qValidation.errors.join('; ')}`,
    );
  }
}

export async function syncQuizQuestions(
  prisma: PrismaClient,
  quizId: string,
  questions: QuizQuestionJsonData[],
) {
  const existingQuiz = await prisma.quiz.findUniqueOrThrow({
    where: { id: quizId },
    include: {
      questions: {
        include: { answers: true },
      },
    },
  });

  const attemptCount = await prisma.quizAttempt.count({
    where: { quizId },
  });

  if (attemptCount === 0) {
    await prisma.question.deleteMany({ where: { quizId } });
    for (const q of questions) {
      await prisma.question.create({
        data: {
          quizId,
          ...buildQuestionCreateInput(q),
        },
      });
    }
    return;
  }

  // Preserve user attempts by updating questions & answers in-place
  for (const q of questions) {
    const existingQ = existingQuiz.questions.find(
      (eq) => eq.displayOrder === q.displayOrder,
    );
    if (existingQ) {
      await prisma.question.update({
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
          await prisma.answer.update({
            where: { id: existingA.id },
            data: {
              content: a.content.trim(),
              isCorrect: Boolean(a.isCorrect),
            },
          });
        } else {
          await prisma.answer.create({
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
      await prisma.question.create({
        data: {
          quizId,
          ...buildQuestionCreateInput(q),
        },
      });
    }
  }
}
