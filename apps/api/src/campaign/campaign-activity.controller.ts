import { TimedActivityService } from './timed-activity.service';
import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user';
import type { User } from '../generated/prisma/client';
import { CampaignActivityService } from './campaign-activity.service';
@ApiTags('Campaign Activity')
@Controller('campaigns')
export class CampaignActivityController {
  constructor(private readonly service: CampaignActivityService, private readonly timed: TimedActivityService) {}
  @Get('nodes/:nodeId/activities/:activityId')
  get(@CurrentUser() user: User, @Param('nodeId') nodeId: string, @Param('activityId') activityId: string) { return this.service.get(user.id, nodeId, activityId); }
  @Post('nodes/:nodeId/activities/:activityId/submit')
  submit(@CurrentUser() user: User, @Param('nodeId') nodeId: string, @Param('activityId') activityId: string, @Body() body: unknown) { return this.service.submit(user.id, nodeId, activityId, body); }
  @Post('nodes/:nodeId/activities/:activityId/timed/start')
  startTimed(@CurrentUser() user: User, @Param('nodeId') nodeId: string, @Param('activityId') activityId: string, @Body() body: unknown) { return this.timed.start(user.id,nodeId,activityId,body); }
  @Get('nodes/:nodeId/activities/:activityId/timed/active')
  activeTimed(@CurrentUser() user: User, @Param('nodeId') nodeId: string, @Param('activityId') activityId: string) { return this.timed.active(user.id,nodeId,activityId); }
  @Get('nodes/:nodeId/activities/:activityId/timed/:sessionId')
  getTimed(@CurrentUser() user: User, @Param('nodeId') nodeId: string, @Param('activityId') activityId: string, @Param('sessionId') sessionId: string) { return this.timed.getSession(user.id,nodeId,activityId,sessionId); }
  @Post('nodes/:nodeId/activities/:activityId/timed/:sessionId/events')
  eventTimed(@CurrentUser() user: User, @Param('nodeId') nodeId: string, @Param('activityId') activityId: string, @Param('sessionId') sessionId: string, @Body() body: unknown) { return this.timed.event(user.id,nodeId,activityId,sessionId,body); }
  @Post('nodes/:nodeId/activities/:activityId/timed/:sessionId/finalize')
  finalizeTimed(@CurrentUser() user: User, @Param('nodeId') nodeId: string, @Param('activityId') activityId: string, @Param('sessionId') sessionId: string) { return this.timed.finalize(user.id,nodeId,activityId,sessionId); }
  @Post('nodes/:nodeId/activities/:activityId/timed/:sessionId/cancel')
  cancelTimed(@CurrentUser() user: User, @Param('nodeId') nodeId: string, @Param('activityId') activityId: string, @Param('sessionId') sessionId: string) { return this.timed.cancel(user.id,nodeId,activityId,sessionId); }
  @Get('activities/attempts/:attemptId')
  review(@CurrentUser() user: User, @Param('attemptId') attemptId: string) { return this.service.review(user.id, attemptId); }
}
