import { Module } from '@nestjs/common';
import { CampaignModule } from '../campaign/campaign.module';
import { AiModule } from '../ai/ai.module';
import { PrismaModule } from '../common/prisma/prisma.module';
import { AdminVideoController, VideoController } from './video.controller';
import { VideoService } from './video.service';

@Module({
  imports: [PrismaModule, AiModule, CampaignModule],
  controllers: [VideoController, AdminVideoController],
  providers: [VideoService],
})
export class VideoModule {}
