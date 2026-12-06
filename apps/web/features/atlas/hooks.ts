'use client';

import { useQuery } from '@tanstack/react-query';
import { atlasApi } from './api';

export const atlasKeys = {
  all: ['atlas'] as const,
  overview: () => [...atlasKeys.all, 'overview'] as const,
};

export function useAtlasOverview() {
  return useQuery({
    queryKey: atlasKeys.overview(),
    queryFn: () => atlasApi.getOverview(),
    staleTime: 5 * 60 * 1000,
  });
}
