import { Module } from '@nestjs/common';
import { ExamsService } from './exams.service';
import { AdminExamsController } from './admin-exams.controller';
import { ExamsController } from './exams.controller';
import { GamificationModule } from '../gamification/gamification.module';
import { AiModule } from '../ai/ai.module';

@Module({
  imports: [GamificationModule, AiModule],
  controllers: [AdminExamsController, ExamsController],
  providers: [ExamsService],
  exports: [ExamsService],
})
export class ExamsModule {}
