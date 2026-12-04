import { Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user';
import type { User } from '../generated/prisma/client';
import { CampaignService } from './campaign.service';

@ApiTags('Campaigns')
@Controller('campaigns')
export class CampaignController {
  constructor(private readonly campaigns: CampaignService) {}

  @Get()
  list() { return this.campaigns.list(); }

  // Static route MUST precede :campaignId
  @Get('enrollments/me')
  mine(@CurrentUser() user: User) { return this.campaigns.mine(user.id); }

  @Get('enrollments/:enrollmentId/progress')
  progress(@CurrentUser() user: User, @Param('enrollmentId') id: string) {
    return this.campaigns.progress(user.id, id);
  }

  @Post('nodes/:nodeId/start')
  startNode(@CurrentUser() user: User, @Param('nodeId') id: string) {
    return this.campaigns.startNode(user.id, id);
  }

  @Get(':campaignId')
  detail(@Param('campaignId') id: string) { return this.campaigns.detail(id); }

  @Post(':campaignId/enroll')
  enroll(@CurrentUser() user: User, @Param('campaignId') id: string) {
    return this.campaigns.enroll(user.id, id);
  }
}
