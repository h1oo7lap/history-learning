import { Controller, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user';
import type { User } from '../generated/prisma/client';
import { CampaignCompletionService } from './campaign-completion.service';

@ApiTags('Campaign Progress')
@Controller('campaigns')
export class CampaignCompletionController {
  constructor(private readonly completion: CampaignCompletionService) {}

  @Post('nodes/:nodeId/sync')
  syncNode(@CurrentUser() user: User, @Param('nodeId') nodeId: string) {
    return this.completion.syncNode(user.id, nodeId);
  }
}
