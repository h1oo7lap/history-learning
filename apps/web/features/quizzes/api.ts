import { api } from '@/lib/api-client';
import type {
  StudentQuizItemDto,
  StartQuizResponseDto,
  SubmitQuizDto,
  SubmitAnswerDto,
  QuizSubmitResponseDto,
  QuizRewardResultDto,
  QuizAttemptReviewDto,
  QuizAttemptReviewQuestionDto,
  QuizAttemptAiFeedbackDto,
  PracticeWrongQuestionsResponseDto,
  SubmitPracticeWrongDto,
  PracticeWrongResultDto,
} from '@history-learning/shared';

export type {
  StudentQuizItemDto,
  StartQuizResponseDto,
  SubmitQuizDto,
  SubmitAnswerDto,
  QuizSubmitResponseDto,
  QuizRewardResultDto,
  QuizAttemptReviewDto,
  QuizAttemptReviewQuestionDto,
  QuizAttemptAiFeedbackDto,
  PracticeWrongQuestionsResponseDto,
  SubmitPracticeWrongDto,
  PracticeWrongResultDto,
};

export interface StudentQuizzesQuery {
  gradeId?: string;
  type?: 'ALL' | 'LESSON' | 'PRACTICE';
}

export const quizzesApi = {
  /** Lấy danh sách quiz cho học sinh kèm trạng thái LOCKED, AVAILABLE, DONE (Q13) */
  getQuizzes: (params?: string | StudentQuizzesQuery) => {
    const query = typeof params === 'string' ? { gradeId: params } : (params ?? {});
    return api.get<StudentQuizItemDto[]>('quizzes', {
      ...(query.gradeId ? { gradeId: query.gradeId } : {}),
      ...(query.type && query.type !== 'ALL' ? { type: query.type } : {}),
    });
  },

  /** Bắt đầu hoặc tái sử dụng attempt đang mở chưa hết hạn (Q3) */
  startQuiz: (quizId: string, nodeId?: string) =>
    api.post<StartQuizResponseDto>(nodeId ? `campaigns/nodes/${encodeURIComponent(nodeId)}/quiz/start` : `quizzes/${quizId}/start`),

  /** Nộp bài làm chấm điểm trên server (Q4, Q5, Q6) */
  submitQuiz: (quizId: string, dto: SubmitQuizDto) =>
    api.post<QuizSubmitResponseDto>(`quizzes/${quizId}/submit`, dto),

  /** Xem lại kết quả và đáp án chi tiết sau khi nộp (Q10) */
  getAttemptReview: (attemptId: string) =>
    api.get<QuizAttemptReviewDto>(`quizzes/attempts/${attemptId}`),

  /** Lấy hoặc sinh nhận xét bài làm bằng AI (idempotent) */
  getAiFeedback: (attemptId: string) =>
    api.post<QuizAttemptAiFeedbackDto>(`quizzes/attempts/${attemptId}/ai-feedback`),

  /** Lấy danh sách câu hỏi làm sai để ôn tập (không kèm đáp án đúng) */
  getPracticeWrongQuestions: (attemptId: string) =>
    api.get<PracticeWrongQuestionsResponseDto>(`quizzes/attempts/${attemptId}/practice-wrong`),

  /** Nộp bài làm ôn tập câu sai và chấm điểm trên server */
  submitPracticeWrong: (attemptId: string, dto: SubmitPracticeWrongDto) =>
    api.post<PracticeWrongResultDto>(`quizzes/attempts/${attemptId}/practice-wrong`, dto),
};
