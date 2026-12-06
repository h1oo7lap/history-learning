
'use client';

import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { campaignsApi } from './api';
import { authKeys } from '@/features/auth/hooks';
import { collectionKeys } from '@/features/collection/hooks';

export const campaignKeys = {
  all: ['campaigns'] as const,
  list: () => [...campaignKeys.all, 'list'] as const,
  detail: (id: string) =>
    [...campaignKeys.all, 'detail', id] as const,
  enrollments: () =>
    [...campaignKeys.all, 'enrollments'] as const,
  progress: (id: string) =>
    [...campaignKeys.all, 'progress', id] as const,
};

export function useCampaigns() {
  return useQuery({
    queryKey: campaignKeys.list(),
    queryFn: campaignsApi.list,
  });
}

export function useCampaign(id: string) {
  return useQuery({
    queryKey: campaignKeys.detail(id),
    queryFn: () => campaignsApi.detail(id),
    enabled: Boolean(id),
  });
}

export function useMyEnrollments() {
  return useQuery({
    queryKey: campaignKeys.enrollments(),
    queryFn: campaignsApi.myEnrollments,
  });
}

export function useEnrollmentProgress(id: string) {
  return useQuery({
    queryKey: campaignKeys.progress(id),
    queryFn: () => campaignsApi.enrollmentProgress(id),
    enabled: Boolean(id),
  });
}

export function useEnrollCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: campaignsApi.enroll,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: campaignKeys.all,
      });
    },
  });
}

export function useStartCampaignNode() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: campaignsApi.startNode,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: campaignKeys.all,
      });
    },
  });
}

export function useSyncCampaignNode() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: campaignsApi.syncNode,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: campaignKeys.all,
      });
    },
  });
}

export function useClaimNodeReward() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: campaignsApi.claimNodeReward,
    onSuccess: async () => {
        await Promise.all([
            queryClient.invalidateQueries({
                queryKey: campaignKeys.all,
            }),
            queryClient.invalidateQueries({
                queryKey: ['users'],
            }),
            queryClient.invalidateQueries({ queryKey: authKeys.me }),
            queryClient.invalidateQueries({ queryKey: collectionKeys.me }),
        ]);
    },
  });
}

export function useClaimCampaignReward() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: campaignsApi.claimCampaignReward,
    onSuccess: async () => {
        await Promise.all([
            queryClient.invalidateQueries({
                queryKey: campaignKeys.all,
            }),
            queryClient.invalidateQueries({
                queryKey: ['users'],
            }),
            queryClient.invalidateQueries({ queryKey: authKeys.me }),
            queryClient.invalidateQueries({ queryKey: collectionKeys.me }),
        ]);
    },
  });
}
