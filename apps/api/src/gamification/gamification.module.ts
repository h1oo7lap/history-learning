import { Module } from '@nestjs/common';
import { GamificationService } from './gamification.service';
import { CampaignRewardService } from './campaign-reward.service';
import { RewardClaimsController } from './reward-claims.controller';

@Module({
  controllers: [RewardClaimsController],
  providers: [GamificationService, CampaignRewardService],
  exports: [GamificationService, CampaignRewardService],
})
export class GamificationModule {}
