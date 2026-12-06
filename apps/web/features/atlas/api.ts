import type {
  AtlasOverviewResponseDto,
  AtlasProfileResponseDto,
} from '@history-learning/shared';
import { api } from '@/lib/api-client';

export const atlasApi = {
  getOverview: () => api.get<AtlasOverviewResponseDto>('atlas'),

  getProfile: (params: {
    kind: 'character' | 'event' | 'period';
    name?: string;
    id?: string;
  }, signal?: AbortSignal) =>
    api.get<AtlasProfileResponseDto>('atlas/profile', params, signal),
};
