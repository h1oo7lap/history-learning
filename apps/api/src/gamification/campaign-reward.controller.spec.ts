import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { RequestMethod } from '@nestjs/common';
import {
  PATH_METADATA,
  METHOD_METADATA,
  HTTP_CODE_METADATA,
} from '@nestjs/common/constants';
import { IS_PUBLIC_KEY } from '../common/decorators/public';
import { CampaignRewardController } from './campaign-reward.controller';
import { CampaignRewardService } from './campaign-reward.service';

describe('CampaignRewardController', () => {
  const claim = vi.fn().mockResolvedValue({ alreadyClaimed: false });
  const controller = new CampaignRewardController({ claim } as unknown as CampaignRewardService);
  const user = { id: 'authenticated-user' } as Parameters<typeof controller.claimNode>[0];

  it('uses authenticated user ID for NODE reward', async () => {
    claim.mockClear();
    await controller.claimNode(user, 'node-123');
    expect(claim).toHaveBeenCalledExactlyOnceWith({ userId: 'authenticated-user', scope: 'NODE', nodeId: 'node-123' });
  });

  it('uses authenticated user ID for CAMPAIGN reward', async () => {
    claim.mockClear();
    await controller.claimCampaign(user, 'release-123');
    expect(claim).toHaveBeenCalledExactlyOnceWith({ userId: 'authenticated-user', scope: 'CAMPAIGN', releaseId: 'release-123' });
  });

  it('registers POST endpoints with HTTP 200 and without @Public', () => {
    expect(Reflect.getMetadata(PATH_METADATA, CampaignRewardController)).toBe('campaigns');
    for (const [handler, path] of [
      [controller.claimNode, 'nodes/:nodeId/rewards/claim'],
      [controller.claimCampaign, 'releases/:releaseId/rewards/claim'],
    ] as const) {
      expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(path);
      expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(RequestMethod.POST);
      expect(Reflect.getMetadata(HTTP_CODE_METADATA, handler)).toBe(200);
      expect(Reflect.getMetadata(IS_PUBLIC_KEY, handler)).not.toBe(true);
    }
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, CampaignRewardController)).not.toBe(true);
  });
});
