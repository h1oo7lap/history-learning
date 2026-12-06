'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { atlasAdminApi, atlasApi } from './api';

export const atlasKeys = {
  all: ['atlas'] as const,
  overview: () => [...atlasKeys.all, 'overview'] as const,
  admin: () => ['admin', 'atlas'] as const,
};

export function useAtlasOverview() {
  return useQuery({
    queryKey: atlasKeys.overview(),
    queryFn: () => atlasApi.getOverview(),
    staleTime: 5 * 60 * 1000,
  });
}

export function useAdminAtlas() {
  return useQuery({
    queryKey: atlasKeys.admin(),
    queryFn: () => atlasAdminApi.list(),
  });
}

export function useAtlasAdminMutation<TArgs, TResult>(
  mutationFn: (args: TArgs) => Promise<TResult>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: atlasKeys.admin() }),
        queryClient.invalidateQueries({ queryKey: atlasKeys.all }),
      ]);
    },
  });
}
