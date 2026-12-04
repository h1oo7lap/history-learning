import { Controller, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user';
import type { User } from '../generated/prisma/client';
import { CampaignRewardService } from './campaign-reward.service';

/** Authenticated endpoints: global JwtAuthGuard applies; never trust body.userId. */
@ApiTags('Rewards')
@Controller('rewards')
export class RewardClaimsController {
  constructor(private readonly rewards: CampaignRewardService) {}

  @Post('nodes/:nodeId/claim')
  @ApiOperation({ summary: 'Claim completed node reward (idempotent)' })
  claimNode(@CurrentUser() user: User, @Param('nodeId') nodeId: string) {
    return this.rewards.claim({ userId: user.id, scope: 'NODE', nodeId });
  }

  @Post('campaigns/:releaseId/claim')
  @ApiOperation({ summary: 'Claim completed campaign reward (idempotent)' })
  claimCampaign(@CurrentUser() user: User, @Param('releaseId') releaseId: string) {
    return this.rewards.claim({ userId: user.id, scope: 'CAMPAIGN', releaseId });
  }
}
