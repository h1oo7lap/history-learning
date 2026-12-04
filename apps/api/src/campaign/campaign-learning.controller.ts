import { Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user';
import type { User } from '../generated/prisma/client';
import { CampaignLearningService } from './campaign-learning.service';

@ApiTags('Campaign Learning')
@Controller('campaigns/nodes/:nodeId')
export class CampaignLearningController {
  constructor(private readonly learning: CampaignLearningService) {}

  @Get('lesson')
  getLesson(@CurrentUser() user: User, @Param('nodeId') nodeId: string) {
    return this.learning.getLesson(user.id, nodeId);
  }

  @Post('lesson/complete')
  completeLesson(@CurrentUser() user: User, @Param('nodeId') nodeId: string) {
    return this.learning.completeLesson(user.id, nodeId);
  }

  @Post('quiz/start')
  startQuiz(@CurrentUser() user: User, @Param('nodeId') nodeId: string) {
    return this.learning.startQuiz(user.id, user.role, nodeId);
  }
}
