
'use client';

import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { toast } from 'sonner';

import { progressApi } from './api';
import { ApiClientError } from '@/lib/api-client';
import {
  useIsAuthenticated,
  authKeys,
} from '@/features/auth/hooks';
import { collectionKeys } from '@/features/collection/hooks';
import { syncCampaignAfterActivity } from '@/features/campaigns/sync';

// ─── Query keys ──────────────────────────────────────────────

export const progressKeys = {
  all: ['progress'] as const,
  me: ['progress', 'me'] as const,
};

// ─── Get current user's progress ─────────────────────────────

export function useMyProgress() {
  const { isAuthenticated } = useIsAuthenticated();

  return useQuery({
    queryKey: progressKeys.me,
    queryFn: () => progressApi.getMyProgress(),
    enabled: isAuthenticated,
    staleTime: 60 * 1000,
  });
}

// ─── Start a lesson ──────────────────────────────────────────

export function useStartLesson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (lessonId: string) =>
      progressApi.startLesson(lessonId),

    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: progressKeys.me,
      });

      void queryClient.invalidateQueries({
        queryKey: authKeys.me,
      });

      void queryClient.invalidateQueries({
        queryKey: collectionKeys.all,
      });
    },

    onError: (err: unknown) => {
      if (err instanceof ApiClientError) {
        toast.error(err.message);
      } else {
        toast.error(
          'Không thể cập nhật trạng thái bài học.',
        );
      }
    },
  });
}

// ─── Complete a lesson ───────────────────────────────────────

type CompleteLessonInput =
  | string
  | {
      lessonId: string;
      nodeId?: string;
    };

export function useCompleteLesson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CompleteLessonInput) => {
      const lessonId =
        typeof input === 'string'
          ? input
          : input.lessonId;

      return progressApi.completeLesson(lessonId, typeof input === 'string' ? undefined : input.nodeId);
    },

    onSuccess: async (_result, variables) => {
      const nodeId =
        typeof variables === 'string'
          ? undefined
          : variables.nodeId;

      // Cập nhật các dữ liệu liên quan đến Lesson
      void queryClient.invalidateQueries({
        queryKey: progressKeys.me,
      });

      void queryClient.invalidateQueries({
        queryKey: authKeys.me,
      });

      void queryClient.invalidateQueries({
        queryKey: collectionKeys.all,
      });

      toast.success('Đã hoàn thành bài học!');

      // Chỉ Sync khi học trong Campaign
      if (nodeId) {
        const synced = await syncCampaignAfterActivity(
          queryClient,
          nodeId,
        );

        if (!synced) {
          toast.warning(
            'Bài học đã hoàn thành nhưng chưa đồng bộ Campaign.',
          );
        }
      }
    },

    onError: (err: unknown) => {
      if (err instanceof ApiClientError) {
        toast.error(err.message);
      } else {
        toast.error(
          'Không thể đánh dấu hoàn thành bài học.',
        );
      }
    },
  });
}
