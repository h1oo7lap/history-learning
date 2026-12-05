'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  examsApi,
  type StudentExamQueryDto,
  type SubmitExamDto,
  type SubmitExamPracticeWrongDto,
} from './api';
import type { QuizRewardResultDto } from '@/features/quizzes/api';
import { authKeys } from '@/features/auth/hooks';

export const examsKeys = {
  all: ['exams'] as const,
  list: (query?: StudentExamQueryDto) => [...examsKeys.all, 'list', query ?? {}] as const,
  detail: (examId: string) => [...examsKeys.all, 'detail', examId] as const,
  attempt: (attemptId: string) => [...examsKeys.all, 'attempt', attemptId] as const,
  practiceWrong: (attemptId: string) => [...examsKeys.all, 'practice-wrong', attemptId] as const,
};

export function useExams(query?: StudentExamQueryDto) {
  return useQuery({
    queryKey: examsKeys.list(query),
    queryFn: () => examsApi.getExams(query),
  });
}

export function useExam(examId: string) {
  return useQuery({
    queryKey: examsKeys.detail(examId),
    queryFn: () => examsApi.getExam(examId),
    enabled: Boolean(examId),
  });
}

export function useStartExam(examId: string) {
  return useMutation({
    mutationFn: () => examsApi.startExam(examId),
  });
}

export function useSubmitExam(examId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dto: SubmitExamDto) => examsApi.submitExam(examId, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: examsKeys.all });
      queryClient.invalidateQueries({ queryKey: authKeys.me });
    },
  });
}

export function useExamAttemptReview(attemptId: string) {
  return useQuery({
    queryKey: examsKeys.attempt(attemptId),
    queryFn: () => examsApi.getAttemptReview(attemptId),
    enabled: Boolean(attemptId),
  });
}

export function useExamAiFeedback(attemptId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => examsApi.getAiFeedback(attemptId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: examsKeys.attempt(attemptId) });
    },
  });
}

export function useExamPracticeWrongQuestions(attemptId: string) {
  return useQuery({
    queryKey: examsKeys.practiceWrong(attemptId),
    queryFn: () => examsApi.getWrongQuestions(attemptId),
    enabled: Boolean(attemptId),
  });
}

export function useSubmitExamPracticeWrong(attemptId: string) {
  return useMutation({
    mutationFn: (dto: SubmitExamPracticeWrongDto) =>
      examsApi.submitPracticeWrong(attemptId, dto),
  });
}

const EXAM_REWARD_KEY_PREFIX = 'hl_exam_reward_';

export function saveExamReward(attemptId: string, reward: QuizRewardResultDto): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(`${EXAM_REWARD_KEY_PREFIX}${attemptId}`, JSON.stringify(reward));
  } catch {
    // Bỏ qua lỗi quota
  }
}

export function getExamReward(attemptId: string): QuizRewardResultDto | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(`${EXAM_REWARD_KEY_PREFIX}${attemptId}`);
    if (!raw) return null;
    return JSON.parse(raw) as QuizRewardResultDto;
  } catch {
    return null;
  }
}
