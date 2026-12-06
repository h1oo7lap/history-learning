import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles';
import { AdminLessonRevisionsService } from './admin-lesson-revisions.service';

@ApiTags('Admin / Lesson Revisions')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/lessons/:lessonId/revisions')
export class AdminLessonRevisionsController {
  constructor(private readonly revisions: AdminLessonRevisionsService) {}

  @Get(':revisionId')
  detail(@Param('lessonId') lessonId: string, @Param('revisionId') revisionId: string) {
    return this.revisions.detail(lessonId, revisionId);
  }

  @Patch(':revisionId')
  edit(@Param('lessonId') lessonId: string, @Param('revisionId') revisionId: string, @Body() body: unknown) {
    return this.revisions.edit(lessonId, revisionId, body);
  }

  @Post('draft')
  createDraft(@Param('lessonId') lessonId: string) {
    return this.revisions.createDraft(lessonId);
  }

  @Post(':revisionId/publish')
  publish(@Param('lessonId') lessonId: string, @Param('revisionId') revisionId: string) {
    return this.revisions.publish(lessonId, revisionId);
  }
}
