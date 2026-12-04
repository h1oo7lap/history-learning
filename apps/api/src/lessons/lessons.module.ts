import { Module, forwardRef } from '@nestjs/common';
import { LessonsController } from './lessons.controller';
import { AdminLessonsController } from './admin-lessons.controller';
import { LessonsService } from './lessons.service';
import { AiModule } from '../ai/ai.module';
import { AdminLessonRevisionsController } from './revisions/admin-lesson-revisions.controller';
import { AdminLessonRevisionsService } from './revisions/admin-lesson-revisions.service';

@Module({
  imports: [forwardRef(() => AiModule)],
  controllers: [LessonsController, AdminLessonsController, AdminLessonRevisionsController],
  providers: [LessonsService, AdminLessonRevisionsService],
  exports: [LessonsService],
})
export class LessonsModule {}
