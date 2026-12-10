import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles';
import { AdminQuizRevisionsService } from './admin-quiz-revisions.service';

@ApiTags('Admin / Quiz Revisions')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/quizzes/:quizId/revisions')
export class AdminQuizRevisionsController {
  constructor(private readonly service: AdminQuizRevisionsService) {}

  @Get(':revisionId')
  detail(@Param('quizId') quizId: string, @Param('revisionId') revisionId: string) {
    return this.service.detail(quizId, revisionId);
  }

  @Patch(':revisionId')
  edit(@Param('quizId') quizId: string, @Param('revisionId') revisionId: string, @Body() body: unknown) {
    return this.service.edit(quizId, revisionId, body);
  }

  @Post('draft')
  @ApiOperation({ summary: 'Create a new DRAFT snapshot of the current quiz' })
  createDraft(@Param('quizId') quizId: string) {
    return this.service.createDraft(quizId);
  }

  @Post(':revisionId/publish')
  @ApiOperation({ summary: 'Publish a DRAFT quiz revision and atomically update the current pointer' })
  publish(@Param('quizId') quizId: string, @Param('revisionId') revisionId: string) {
    return this.service.publish(quizId, revisionId);
  }
}
