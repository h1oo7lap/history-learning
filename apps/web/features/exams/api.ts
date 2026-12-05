import { api } from '@/lib/api-client';
import type {
  StartQuizResponseDto,
  SubmitQuizDto,
  QuizSubmitResponseDto,
  QuizAttemptReviewDto,
  QuizAttemptAiFeedbackDto,
  PracticeWrongQuestionsResponseDto,
  SubmitPracticeWrongDto,
  PracticeWrongResultDto,
} from '@/features/quizzes/api';

export interface StudentExamGradeDto {
  id: string;
  name: string;
  code: string;
}

export interface StudentExamLastAttemptDto {
  id: string;
  score: number;
  totalScore: number;
  percentage: number;
  passed: boolean;
  submittedAt: string;
}

export interface StudentExamItemDto {
  id: string;
  gradeId: string;
  title: string;
  description: string | null;
  timeLimit: number | null;
  passScore: number;
  questionCount: number;
  grade: StudentExamGradeDto;
  status: 'AVAILABLE' | 'DONE';
  lastAttempt: StudentExamLastAttemptDto | null;
}

export interface StudentExamQueryDto {
  gradeId?: string;
}

export type StartExamResponseDto = StartQuizResponseDto;
export type SubmitExamDto = SubmitQuizDto;
export type ExamSubmitResponseDto = QuizSubmitResponseDto;
export type ExamAttemptAiFeedbackDto = QuizAttemptAiFeedbackDto;
export type SubmitExamPracticeWrongDto = SubmitPracticeWrongDto;
export type ExamPracticeWrongResultDto = PracticeWrongResultDto;

export interface ExamAttemptReviewDto {
  attempt: QuizAttemptReviewDto['attempt'];
  exam: {
    id: string;
    title: string;
    passScore: number;
    timeLimit: number | null;
    grade: StudentExamGradeDto;
  };
  questions: QuizAttemptReviewDto['questions'];
}

export interface ExamPracticeWrongQuestionsResponseDto {
  attemptId: string;
  examId: string;
  examTitle: string;
  totalWrongQuestions: number;
  questions: PracticeWrongQuestionsResponseDto['questions'];
}

export const examsApi = {
  getExams: (query?: StudentExamQueryDto) =>
    api.get<StudentExamItemDto[]>('exams', query as Record<string, string> | undefined),

  getExam: (examId: string) =>
    api.get<StudentExamItemDto>(`exams/${examId}`),

  startExam: (examId: string) =>
    api.post<StartExamResponseDto>(`exams/${examId}/start`),

  submitExam: (examId: string, dto: SubmitExamDto) =>
    api.post<ExamSubmitResponseDto>(`exams/${examId}/submit`, dto),

  getAttemptReview: (attemptId: string) =>
    api.get<ExamAttemptReviewDto>(`exams/attempts/${attemptId}`),

  getAiFeedback: (attemptId: string) =>
    api.post<ExamAttemptAiFeedbackDto>(`exams/attempts/${attemptId}/ai-feedback`),

  getWrongQuestions: (attemptId: string) =>
    api.get<ExamPracticeWrongQuestionsResponseDto>(`exams/attempts/${attemptId}/practice-wrong`),

  submitPracticeWrong: (attemptId: string, dto: SubmitExamPracticeWrongDto) =>
    api.post<ExamPracticeWrongResultDto>(`exams/attempts/${attemptId}/practice-wrong`, dto),
};
