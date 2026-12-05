import { z } from 'zod';
import { PublishStatus } from '../enums';
import { QUIZ } from '../constants';
import {
  StartQuizQuestionSchema,
  QuizAttemptReviewQuestionSchema,
  QuizAttemptAiFeedbackSchema,
} from './quiz';

export const CreateExamSchema = z.object({
  gradeId: z.string().min(1, 'Khối lớp là bắt buộc'),
  title: z.string().min(1, 'Tiêu đề đề thi là bắt buộc').max(200),
  description: z.string().max(1000).optional().nullable(),
  timeLimit: z.number().int().positive().optional().nullable(),
  passScore: z
    .number()
    .int()
    .min(QUIZ.PASS_SCORE_MIN)
    .max(QUIZ.PASS_SCORE_MAX)
    .default(QUIZ.PASS_SCORE_DEFAULT),
  status: z.nativeEnum(PublishStatus).default(PublishStatus.DRAFT),
});
export type CreateExamDto = z.input<typeof CreateExamSchema>;
export const UpdateExamSchema = CreateExamSchema.partial();
export type UpdateExamDto = z.infer<typeof UpdateExamSchema>;

export const StudentExamListQuerySchema = z.object({
  gradeId: z.string().optional(),
});
export type StudentExamListQueryDto = z.infer<typeof StudentExamListQuerySchema>;

export const StudentExamItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  timeLimit: z.number().nullable(),
  passScore: z.number(),
  questionCount: z.number(),
  gradeId: z.string(),
  grade: z.object({
    id: z.string(),
    name: z.string(),
    code: z.string(),
  }),
  status: z.enum(['AVAILABLE', 'DONE']),
  lastAttempt: z
    .object({
      score: z.number(),
      totalScore: z.number(),
      passed: z.boolean(),
    })
    .nullable(),
});
export type StudentExamItemDto = z.infer<typeof StudentExamItemSchema>;

export const ExamAttemptReviewSchema = z.object({
  attempt: z.object({
    id: z.string(),
    examId: z.string(),
    score: z.number(),
    totalScore: z.number(),
    correctAnswers: z.number(),
    totalQuestions: z.number(),
    passed: z.boolean(),
    startedAt: z.coerce.date(),
    submittedAt: z.coerce.date(),
    aiFeedback: z.lazy(() => QuizAttemptAiFeedbackSchema).nullable().optional(),
  }),
  exam: z.object({
    id: z.string(),
    title: z.string(),
    passScore: z.number(),
    timeLimit: z.number().nullable(),
    grade: z.object({
      id: z.string(),
      name: z.string(),
      code: z.string(),
    }),
  }),
  questions: z.array(QuizAttemptReviewQuestionSchema),
});
export type ExamAttemptReviewDto = z.infer<typeof ExamAttemptReviewSchema>;

export const ExamPracticeWrongQuestionsResponseSchema = z.object({
  attemptId: z.string(),
  examId: z.string(),
  examTitle: z.string(),
  totalWrongQuestions: z.number().int(),
  questions: z.array(StartQuizQuestionSchema),
});
export type ExamPracticeWrongQuestionsResponseDto = z.infer<
  typeof ExamPracticeWrongQuestionsResponseSchema
>;
