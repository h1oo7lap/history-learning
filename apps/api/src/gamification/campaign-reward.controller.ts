import { Controller, HttpCode, Param, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user';
import type { User } from '../generated/prisma/client';
import { CampaignRewardService } from './campaign-reward.service';

@ApiTags('Campaign Rewards')
@ApiCookieAuth('access_token')
@Controller('campaigns')
export class CampaignRewardController {
  constructor(private readonly rewards: CampaignRewardService) {}

  @Post('nodes/:nodeId/rewards/claim')
  @HttpCode(200)
  @ApiOperation({ summary: 'Claim reward for a completed campaign node' })
  claimNode(@CurrentUser() user: User, @Param('nodeId') nodeId: string) {
    return this.rewards.claim({ userId: user.id, scope: 'NODE', nodeId });
  }

  @Post('releases/:releaseId/rewards/claim')
  @HttpCode(200)
  @ApiOperation({ summary: 'Claim reward for a completed campaign release' })
  claimCampaign(@CurrentUser() user: User, @Param('releaseId') releaseId: string) {
    return this.rewards.claim({ userId: user.id, scope: 'CAMPAIGN', releaseId });
  }
}
