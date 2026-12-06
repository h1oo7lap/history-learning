'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { campaignKeys } from '@/features/campaigns/hooks';
import { api } from '@/lib/api-client';
import { runActivityRequest } from './network';
import { activitiesApi } from './api';
import type { KeyedSubmission, SubmissionParser } from './submission';
export const activityKeys = {
  all: ['activities'] as const,
  detail: (userId: string, nodeId: string, activityId: string) => ['activities', userId, 'detail', nodeId, activityId] as const,
  attempt: (userId: string, attemptId: string) => ['activities', userId, 'attempt', attemptId] as const,
};
export function useActivity(userId: string, nodeId: string, activityId: string) {
  return useQuery({queryKey: activityKeys.detail(userId, nodeId, activityId), queryFn: () => activitiesApi.get(nodeId, activityId), enabled: !!(userId && nodeId && activityId), retry: false, staleTime: 0});
}
export function useActivityAttempt(userId: string, attemptId: string) {
  return useQuery({queryKey: activityKeys.attempt(userId, attemptId), queryFn: () => activitiesApi.review(attemptId), enabled: !!(userId && attemptId), retry: false});
}
export function useSubmitActivity<T extends KeyedSubmission>(userId: string, nodeId: string, activityId: string, parser: SubmissionParser<T>) {
  const client = useQueryClient();
  return useMutation({networkMode: 'always', retry: false, mutationFn: (body: T) => {
    if (!userId || !nodeId || !activityId) throw new Error('Thiếu thông tin Activity');
    return activitiesApi.submit(nodeId, activityId, body, parser);
  }, onSuccess: result => {
    client.setQueryData(activityKeys.attempt(userId, result.attemptId), result);
    void client.invalidateQueries({queryKey: activityKeys.detail(userId, nodeId, activityId)});
    void client.invalidateQueries({queryKey: campaignKeys.all});
  }});
}
export function useSyncActivityNode(nodeId: string) {
  const client = useQueryClient();
  return useMutation({networkMode: 'always', retry: false, mutationFn: async () => {
    if (!nodeId) return false;
    await runActivityRequest(signal => api.post(`campaigns/nodes/${encodeURIComponent(nodeId)}/sync`, undefined, signal));
    void client.invalidateQueries({queryKey: campaignKeys.all});
    return true;
  }});
}
