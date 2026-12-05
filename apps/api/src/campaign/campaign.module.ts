import { AdminCampaignController } from './admin-campaign.controller';
import { TimedActivityService } from './timed-activity.service';
import { CampaignActivityController } from './campaign-activity.controller';
import { CampaignActivityService } from './campaign-activity.service';
import { ProgressModule } from '../progress/progress.module';
import { QuizzesModule } from '../quizzes/quizzes.module';
import { CampaignLearningController } from './campaign-learning.controller';
import { CampaignLearningService } from './campaign-learning.service';
import { Module } from '@nestjs/common';
import { CampaignController } from './campaign.controller';
import { CampaignService } from './campaign.service';
import { CampaignCompletionController } from './campaign-completion.controller';
import { CampaignCompletionService } from './campaign-completion.service';

@Module({
  imports: [ProgressModule, QuizzesModule],
  controllers: [AdminCampaignController, CampaignActivityController, CampaignController, CampaignCompletionController, CampaignLearningController],
  providers: [TimedActivityService, CampaignActivityService, CampaignService, CampaignCompletionService, CampaignLearningService],
  exports: [CampaignService, CampaignCompletionService],
})
export class CampaignModule {}
