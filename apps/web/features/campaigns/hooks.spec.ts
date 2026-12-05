import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useClaimNodeReward, useClaimCampaignReward } from './hooks';
import { campaignsApi } from './api';

const mocks = vi.hoisted(() => ({ invalidateQueries: vi.fn(), useMutation: vi.fn() }));
vi.mock('@tanstack/react-query', () => ({
  useQuery: vi.fn(), useMutation: mocks.useMutation,
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}));
vi.mock('./api', () => ({ campaignsApi: { claimNodeReward: vi.fn(), claimCampaignReward: vi.fn() } }));
vi.mock('@/features/auth/hooks', () => ({ authKeys: { me: ['auth', 'me'] } }));
vi.mock('@/features/collection/hooks', () => ({ collectionKeys: { me: ['collection', 'me'] } }));

describe('Reward claim cache invalidation', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.invalidateQueries.mockResolvedValue(undefined); });
  it.each([
    ['node', useClaimNodeReward, campaignsApi.claimNodeReward],
    ['campaign', useClaimCampaignReward, campaignsApi.claimCampaignReward],
  ] as const)('%s claim invalidates all dependent queries', async (_name, hook, mutationFn) => {
    hook();
    const options = mocks.useMutation.mock.calls[0][0];
    expect(options.mutationFn).toBe(mutationFn);
    expect(mocks.invalidateQueries).not.toHaveBeenCalled();
    await options.onSuccess();
    for (const queryKey of [['campaigns'], ['users'], ['auth', 'me'], ['collection', 'me']]) {
      expect(mocks.invalidateQueries).toHaveBeenCalledWith({ queryKey });
    }
    expect(mocks.invalidateQueries).toHaveBeenCalledTimes(4);
  });
});
