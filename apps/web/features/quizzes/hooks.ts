
'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { quizzesApi, type StudentQuizzesQuery } from './api';
import type {
  SubmitQuizDto,
  QuizRewardResultDto,
  QuizAttemptReviewDto,
  SubmitPracticeWrongDto,
} from './api';
import { useIsAuthenticated, authKeys } from '@/features/auth/hooks';
import { syncCampaignAfterActivity } from '@/features/campaigns/sync';

// ─── Query keys ──────────────────────────────────────────────

export const quizzesKeys = {
  all: ['quizzes'] as const,
  lists: () => [...quizzesKeys.all, 'list'] as const,
  list: (params?: string | StudentQuizzesQuery) => {
    const normalized = typeof params === 'string' ? { gradeId: params } : (params ?? {});
    return [...quizzesKeys.lists(), normalized] as const;
  },
  reviews: () => [...quizzesKeys.all, 'review'] as const,
  review: (attemptId: string) => [...quizzesKeys.reviews(), attemptId] as const,
  practiceWrong: (attemptId: string) => [...quizzesKeys.reviews(), attemptId, 'practice-wrong'] as const,
};

// ─── Danh sách quiz học sinh (Q13) ────────────────────────────
export function useQuizzes(params?: string | StudentQuizzesQuery) {
  const { isAuthenticated } = useIsAuthenticated();

  return useQuery({
    queryKey: quizzesKeys.list(params),
    queryFn: () => quizzesApi.getQuizzes(params),
    enabled: isAuthenticated,
    staleTime: 30 * 1000,
  });
}

// ─── Bắt đầu Quiz ────────────────────────────────────────────

export function useStartQuiz() {
  return useMutation({
    mutationFn: (input: string | { quizId: string; nodeId: string }) =>
      typeof input === 'string' ? quizzesApi.startQuiz(input) : quizzesApi.startQuiz(input.quizId, input.nodeId),
  });
}

// ─── Submit Quiz + Campaign Sync ─────────────────────────────

type SubmitQuizInput = {
  quizId: string;
  dto: SubmitQuizDto;
  nodeId?: string;
};

export function useSubmitQuiz() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      quizId,
      dto,
    }: SubmitQuizInput) =>
      quizzesApi.submitQuiz(quizId, dto),

    onSuccess: async (_result, variables) => {
      // Cập nhật trạng thái Quiz
      void queryClient.invalidateQueries({
        queryKey: quizzesKeys.lists(),
      });

      void queryClient.invalidateQueries({
        queryKey: authKeys.me,
      });

      // Chỉ Sync khi Quiz thuộc Campaign
      if (variables.nodeId) {
        const synced = await syncCampaignAfterActivity(
          queryClient,
          variables.nodeId,
        );

        if (!synced) {
          toast.warning(
            'Quiz đã được nộp nhưng chưa đồng bộ Campaign.',
          );
        }
      }
    },
  });
}

// ─── Lưu phần thưởng Quiz vào sessionStorage ────────────────

export function saveQuizReward(
  attemptId: string,
  reward: QuizRewardResultDto,
) {
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.setItem(
        `quiz_reward_${attemptId}`,
        JSON.stringify(reward),
      );
    } catch {
      // Bỏ qua lỗi hạn chế quota
    }
  }
}

// ─── Đọc phần thưởng Quiz ────────────────────────────────────

export function getQuizReward(
  attemptId: string,
): QuizRewardResultDto | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const raw = sessionStorage.getItem(
      `quiz_reward_${attemptId}`,
    );

    return raw
      ? (JSON.parse(raw) as QuizRewardResultDto)
      : null;
  } catch {
    return null;
  }
}

// ─── Xem kết quả Quiz ────────────────────────────────────────

export function useAttemptReview(attemptId: string) {
  const { isAuthenticated } = useIsAuthenticated();

  return useQuery({
    queryKey: quizzesKeys.review(attemptId),
    queryFn: () =>
      quizzesApi.getAttemptReview(attemptId),
    enabled:
      isAuthenticated && Boolean(attemptId),
    staleTime: 5 * 60 * 1000,
  });
}

// ─── Lấy hoặc sinh nhận xét bài làm bằng AI (idempotent) ───────
export function useQuizAiFeedback(attemptId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => quizzesApi.getAiFeedback(attemptId),
    onSuccess: (feedback) => {
      // Cập nhật ngay cache review attempt với feedback mới
      queryClient.setQueryData<QuizAttemptReviewDto>(
        quizzesKeys.review(attemptId),
        (oldData) => {
          if (!oldData) return oldData;
          return {
            ...oldData,
            attempt: {
              ...oldData.attempt,
              aiFeedback: feedback,
            },
          };
        },
      );
      queryClient.invalidateQueries({ queryKey: quizzesKeys.review(attemptId) });
    },
  });
}

// ─── Luyện tập câu hỏi sai (Practice Wrong Questions) ──────────
export function usePracticeWrongQuestions(attemptId: string) {
  const { isAuthenticated } = useIsAuthenticated();

  return useQuery({
    queryKey: quizzesKeys.practiceWrong(attemptId),
    queryFn: () => quizzesApi.getPracticeWrongQuestions(attemptId),
    enabled: isAuthenticated && Boolean(attemptId),
  });
}

export function useSubmitPracticeWrong(attemptId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dto: SubmitPracticeWrongDto) =>
      quizzesApi.submitPracticeWrong(attemptId, dto),
    onSuccess: () => {
      // Invalidate cache câu sai để có thể cập nhật lại nếu cần
      queryClient.invalidateQueries({ queryKey: quizzesKeys.practiceWrong(attemptId) });
    },
  });
}
