import { Module } from '@nestjs/common';
import { GamificationService } from './gamification.service';
import { LeaderboardController } from './leaderboard.controller';
import { CampaignRewardService } from './campaign-reward.service';
import { RewardClaimsController } from './reward-claims.controller';

@Module({
  controllers: [LeaderboardController, RewardClaimsController],
  providers: [GamificationService, CampaignRewardService],
  exports: [GamificationService, CampaignRewardService],
})
export class GamificationModule {}
