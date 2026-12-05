import { z } from 'zod';
import { QuestionType, PublishStatus } from '../enums';
import { QUIZ } from '../constants';
import { QuizRewardResultSchema } from './gamification';

export const AnswerSchema = z.object({
  content: z.string().min(1, 'Nội dung đáp án không được để trống'),
  isCorrect: z.boolean(),
  displayOrder: z.number().int().default(0),
});
export type AnswerDto = z.infer<typeof AnswerSchema>;

export const QuestionSchema = z
  .object({
    content: z.string().min(1, 'Nội dung câu hỏi không được để trống'),
    type: z.nativeEnum(QuestionType),
    points: z.number().int().positive().default(1),
    explanation: z.string().optional().nullable(),
    displayOrder: z.number().int().default(0),
    answers: z
      .array(AnswerSchema)
      .min(QUIZ.ANSWERS_MIN, `Mỗi câu hỏi phải có từ ${QUIZ.ANSWERS_MIN} đến ${QUIZ.ANSWERS_MAX} đáp án`)
      .max(QUIZ.ANSWERS_MAX, `Mỗi câu hỏi phải có từ ${QUIZ.ANSWERS_MIN} đến ${QUIZ.ANSWERS_MAX} đáp án`),
  })
  .superRefine((q, ctx) => {
    const correctCount = q.answers.filter((a) => a.isCorrect).length;

    if (q.type === QuestionType.SINGLE_CHOICE) {
      if (correctCount !== 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Câu hỏi một lựa chọn (SINGLE_CHOICE) phải có đúng 1 đáp án đúng',
          path: ['answers'],
        });
      }
    } else if (q.type === QuestionType.TRUE_FALSE) {
      if (q.answers.length !== 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Câu hỏi Đúng/Sai (TRUE_FALSE) phải có đúng 2 đáp án',
          path: ['answers'],
        });
      }
      if (correctCount !== 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Câu hỏi Đúng/Sai (TRUE_FALSE) phải có đúng 1 đáp án đúng',
          path: ['answers'],
        });
      }
    } else if (q.type === QuestionType.MULTIPLE_CHOICE) {
      if (correctCount < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Câu hỏi nhiều lựa chọn (MULTIPLE_CHOICE) phải có ít nhất 1 đáp án đúng',
          path: ['answers'],
        });
      }
    }
  });
export type QuestionDto = z.infer<typeof QuestionSchema>;

export const SetQuestionsSchema = z.object({
  questions: z
    .array(QuestionSchema)
    .min(QUIZ.QUESTIONS_MIN, `Quiz phải có từ ${QUIZ.QUESTIONS_MIN} đến ${QUIZ.QUESTIONS_MAX} câu hỏi`)
    .max(QUIZ.QUESTIONS_MAX, `Quiz phải có từ ${QUIZ.QUESTIONS_MIN} đến ${QUIZ.QUESTIONS_MAX} câu hỏi`),
});
export type SetQuestionsDto = z.infer<typeof SetQuestionsSchema>;

export function validateQuizQuestions(questions: unknown):
  | { success: true; data: QuestionDto[] }
  | { success: false; errors: string[] } {
  const result = SetQuestionsSchema.safeParse({ questions });
  if (result.success) {
    return { success: true, data: result.data.questions };
  }
  const errors = result.error.issues.map((i) => i.message);
  return { success: false, errors };
}

export const CreateQuizSchema = z.object({
  gradeId: z.string().min(1, 'Khối lớp là bắt buộc'),
  lessonIds: z
    .array(z.string().min(1))
    .min(1, 'Mỗi quiz phải liên kết với ít nhất 1 bài học'),
  title: z.string().min(1).max(200),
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
export type CreateQuizDto = z.input<typeof CreateQuizSchema>;
export const UpdateQuizSchema = CreateQuizSchema.partial();

export type UpdateQuizDto = z.infer<typeof UpdateQuizSchema>;

export const SubmitAnswerSchema = z.object({
  questionId: z.string().min(1),
  answerIds: z.array(z.string().min(1)).min(1),
});
export type SubmitAnswerDto = z.infer<typeof SubmitAnswerSchema>;

export const SubmitQuizSchema = z
  .object({
    attemptId: z.string().min(1, 'attemptId là bắt buộc'),
    answers: z.array(SubmitAnswerSchema),
  })
  .refine(
    (data) => {
      const questionIds = new Set<string>();
      for (const ans of data.answers) {
        if (questionIds.has(ans.questionId)) return false;
        questionIds.add(ans.questionId);
        const answerIds = new Set<string>();
        for (const aId of ans.answerIds) {
          if (answerIds.has(aId)) return false;
          answerIds.add(aId);
        }
      }
      return true;
    },
    {
      message: 'Không được có câu hỏi trùng lặp hoặc đáp án trùng lặp trong một câu',
    },
  );
export type SubmitQuizDto = z.infer<typeof SubmitQuizSchema>;

// ---- Student Quiz Schemas ----
export const AttemptIdParamSchema = z.object({
  attemptId: z.string().trim().min(1, 'Attempt ID không được để trống'),
});
export type AttemptIdParamDto = z.infer<typeof AttemptIdParamSchema>;

export const QuizCategoryFilterEnum = z.enum(['ALL', 'LESSON', 'PRACTICE']);
export type QuizCategoryFilter = z.infer<typeof QuizCategoryFilterEnum>;

export const StudentQuizListQuerySchema = z.object({
  gradeId: z.string().optional(),
  type: QuizCategoryFilterEnum.optional(),
});
export type StudentQuizListQueryDto = z.infer<typeof StudentQuizListQuerySchema>;

export const StudentQuizItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  timeLimit: z.number().nullable(),
  questionCount: z.number(),
  gradeId: z.string(),
  grade: z.object({
    id: z.string(),
    name: z.string(),
    code: z.string(),
  }),
  lessons: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      slug: z.string(),
      displayOrder: z.number().int().optional(),
    }),
  ),
  status: z.enum(['LOCKED', 'AVAILABLE', 'DONE']),
  lastAttempt: z
    .object({
      id: z.string(),
      score: z.number(),
      totalScore: z.number(),
      percentage: z.number(),
      passed: z.boolean(),
      submittedAt: z.string(),
    })
    .nullable(),
});
export type StudentQuizItemDto = z.infer<typeof StudentQuizItemSchema>;

export const StartQuizAnswerSchema = z.object({
  id: z.string(),
  content: z.string(),
  displayOrder: z.number(),
});
export type StartQuizAnswerDto = z.infer<typeof StartQuizAnswerSchema>;

export const StartQuizQuestionSchema = z.object({
  id: z.string(),
  content: z.string(),
  type: z.nativeEnum(QuestionType),
  points: z.number(),
  displayOrder: z.number(),
  answers: z.array(StartQuizAnswerSchema),
});
export type StartQuizQuestionDto = z.infer<typeof StartQuizQuestionSchema>;

export const StartQuizResponseSchema = z.object({
  attemptId: z.string(),
  startedAt: z.coerce.date(),
  expiresAt: z.coerce.date().nullable(),
  serverTime: z.coerce.date(),
  timeLimit: z.number().nullable(),
  questions: z.array(StartQuizQuestionSchema),
});
export type StartQuizResponseDto = z.infer<typeof StartQuizResponseSchema>;

export const QuizSubmitResponseSchema = z.object({
  attemptId: z.string(),
  score: z.number(),
  totalScore: z.number(),
  correctAnswers: z.number(),
  totalQuestions: z.number(),
  passed: z.boolean(),
  submittedAt: z.coerce.date(),
  reward: QuizRewardResultSchema.nullable().optional(),
});
export type QuizSubmitResponseDto = z.infer<typeof QuizSubmitResponseSchema>;

export const QuizAttemptReviewAnswerSchema = z.object({
  id: z.string(),
  content: z.string(),
  isCorrect: z.boolean(),
  displayOrder: z.number(),
});
export type QuizAttemptReviewAnswerDto = z.infer<typeof QuizAttemptReviewAnswerSchema>;

export const QuizAttemptReviewQuestionSchema = z.object({
  id: z.string(),
  content: z.string(),
  type: z.nativeEnum(QuestionType),
  points: z.number(),
  explanation: z.string().nullable(),
  displayOrder: z.number(),
  answers: z.array(QuizAttemptReviewAnswerSchema),
  selectedAnswerIds: z.array(z.string()),
  isUserCorrect: z.boolean(),
});
export type QuizAttemptReviewQuestionDto = z.infer<typeof QuizAttemptReviewQuestionSchema>;

export const QuizAttemptReviewSchema = z.object({
  attempt: z.object({
    id: z.string(),
    quizId: z.string(),
    score: z.number(),
    totalScore: z.number(),
    correctAnswers: z.number(),
    totalQuestions: z.number(),
    passed: z.boolean(),
    startedAt: z.coerce.date(),
    submittedAt: z.coerce.date(),
    aiFeedback: z.lazy(() => QuizAttemptAiFeedbackSchema).nullable().optional(),
  }),
  quiz: z.object({
    id: z.string(),
    title: z.string(),
    passScore: z.number(),
    timeLimit: z.number().nullable(),
    grade: z.object({
      id: z.string(),
      name: z.string(),
      code: z.string(),
    }),
    lessons: z.array(
      z.object({
        id: z.string(),
        title: z.string(),
        slug: z.string(),
      }),
    ),
  }),
  questions: z.array(QuizAttemptReviewQuestionSchema),
});
export type QuizAttemptReviewDto = z.infer<typeof QuizAttemptReviewSchema>;

// Recommendation in Quiz AI feedback (enriched with title by backend from whitelist)
export const QuizAiRecommendationSchema = z.object({
  lessonTitle: z.string(),
  lessonSlug: z.string(),
  reason: z.string(),
});
export type QuizAiRecommendationDto = z.infer<typeof QuizAiRecommendationSchema>;

// Saved in DB (QuizAttempt.aiFeedback) and returned to client
export const QuizAttemptAiFeedbackSchema = z.object({
  strengths: z.string(),
  weaknesses: z.string(),
  recommendations: z.array(QuizAiRecommendationSchema),
  generatedAt: z.string(),
});
export type QuizAttemptAiFeedbackDto = z.infer<typeof QuizAttemptAiFeedbackSchema>;

// Raw output from AI (before backend whitelist filtering and DB title lookup)
export const AiQuizRecommendationOutputSchema = z.object({
  lessonSlug: z.string(),
  reason: z.string(),
});
export type AiQuizRecommendationOutput = z.infer<typeof AiQuizRecommendationOutputSchema>;

export const AiQuizFeedbackOutputSchema = z.object({
  strengths: z.string(),
  weaknesses: z.string(),
  recommendations: z.array(AiQuizRecommendationOutputSchema),
});
export type AiQuizFeedbackOutput = z.infer<typeof AiQuizFeedbackOutputSchema>;

// ---- Practice Wrong Questions Schemas ----
export const PracticeWrongQuestionsResponseSchema = z.object({
  attemptId: z.string(),
  quizId: z.string(),
  quizTitle: z.string(),
  totalWrongQuestions: z.number().int(),
  questions: z.array(StartQuizQuestionSchema),
});
export type PracticeWrongQuestionsResponseDto = z.infer<
  typeof PracticeWrongQuestionsResponseSchema
>;

export const SubmitPracticeWrongSchema = z
  .object({
    answers: z.array(SubmitAnswerSchema),
  })
  .refine(
    (data) => {
      const questionIds = new Set<string>();
      for (const ans of data.answers) {
        if (questionIds.has(ans.questionId)) return false;
        questionIds.add(ans.questionId);
        const answerIds = new Set<string>();
        for (const aId of ans.answerIds) {
          if (answerIds.has(aId)) return false;
          answerIds.add(aId);
        }
      }
      return true;
    },
    {
      message: 'Không được có câu hỏi trùng lặp hoặc đáp án trùng lặp trong một câu',
    },
  );
export type SubmitPracticeWrongDto = z.infer<typeof SubmitPracticeWrongSchema>;

export const PracticeWrongResultSchema = z.object({
  attemptId: z.string(),
  totalQuestions: z.number().int(),
  correctAnswers: z.number().int(),
  passed: z.boolean(),
  questions: z.array(QuizAttemptReviewQuestionSchema),
});
export type PracticeWrongResultDto = z.infer<typeof PracticeWrongResultSchema>;


