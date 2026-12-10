import { Module } from '@nestjs/common';
import { QuizzesService } from './quizzes.service';
import { AdminQuizzesController } from './admin-quizzes.controller';
import { QuizzesController } from './quizzes.controller';
import { GamificationModule } from '../gamification/gamification.module';
import { AiModule } from '../ai/ai.module';
import { AdminQuizRevisionsController } from './revisions/admin-quiz-revisions.controller';
import { AdminQuizRevisionsService } from './revisions/admin-quiz-revisions.service';

@Module({
  imports: [GamificationModule, AiModule],
  controllers: [AdminQuizzesController, QuizzesController, AdminQuizRevisionsController],
  providers: [QuizzesService, AdminQuizRevisionsService],
  exports: [QuizzesService],
})
export class QuizzesModule {}
