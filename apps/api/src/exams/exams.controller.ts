import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ZodValidationPipe } from 'nestjs-zod';
import {
  IdParamSchema,
  type IdParamDto,
  AttemptIdParamSchema,
  type AttemptIdParamDto,
  SubmitQuizSchema,
  type SubmitQuizDto,
  StudentExamListQuerySchema,
  type StudentExamListQueryDto,
  SubmitPracticeWrongSchema,
  type SubmitPracticeWrongDto,
} from '@history-learning/shared';
import { CurrentUser } from '../common/decorators/current-user';
import { UserThrottlerGuard } from '../common/guards/user-throttler.guard';
import type { User } from '../generated/prisma/client';
import { ExamsService } from './exams.service';

@ApiTags('Exams')
@ApiBearerAuth()
@Controller('exams')
export class ExamsController {
  constructor(private readonly examsService: ExamsService) {}

  @Get()
  @ApiOperation({
    summary: 'List published standalone exams for student',
    description:
      'Returns published exams with status AVAILABLE or DONE. Defaults to user grade or ?gradeId (pass ALL for all grades).',
  })
  async findAll(
    @CurrentUser() user: User,
    @Query(new ZodValidationPipe(StudentExamListQuerySchema)) query: StudentExamListQueryDto,
  ) {
    return this.examsService.findStudentExams(user.id, query.gradeId);
  }

  @Get('attempts/:attemptId')
  @ApiOperation({
    summary: 'Get exam attempt review with explanations',
    description: 'Only accessible by the attempt owner and only after submission.',
  })
  async getAttemptReview(
    @CurrentUser() user: User,
    @Param(new ZodValidationPipe(AttemptIdParamSchema)) { attemptId }: AttemptIdParamDto,
  ) {
    return this.examsService.getAttemptReview(user.id, attemptId);
  }

  @Post('attempts/:attemptId/ai-feedback')
  @HttpCode(HttpStatus.OK)
  @UseGuards(UserThrottlerGuard)
  @Throttle({
    default: { limit: 10, ttl: 60000 },
  })
  @ApiOperation({
    summary: 'Get or generate AI feedback for a submitted exam attempt',
    description:
      'Only accessible by the attempt owner and only after submission. Idempotent on repeated calls.',
  })
  async getAiFeedback(
    @CurrentUser() user: User,
    @Param(new ZodValidationPipe(AttemptIdParamSchema)) { attemptId }: AttemptIdParamDto,
  ) {
    return this.examsService.getOrGenerateAiFeedback(user.id, attemptId);
  }

  @Get('attempts/:attemptId/practice-wrong')
  @ApiOperation({
    summary: 'Get wrong questions from an exam attempt for practice',
    description: 'Returns only the questions the student got wrong, without isCorrect or explanations.',
  })
  async getPracticeWrongQuestions(
    @CurrentUser() user: User,
    @Param(new ZodValidationPipe(AttemptIdParamSchema)) { attemptId }: AttemptIdParamDto,
  ) {
    return this.examsService.getWrongQuestions(user.id, attemptId);
  }

  @Post('attempts/:attemptId/practice-wrong')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Submit answers for wrong questions practice and get graded review',
    description: 'Grades the practice answers on server and returns review with explanations.',
  })
  async submitPracticeWrong(
    @CurrentUser() user: User,
    @Param(new ZodValidationPipe(AttemptIdParamSchema)) { attemptId }: AttemptIdParamDto,
    @Body(new ZodValidationPipe(SubmitPracticeWrongSchema)) dto: SubmitPracticeWrongDto,
  ) {
    return this.examsService.gradePracticeWrong(user.id, attemptId, dto);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get single published exam detail for student',
    description: 'Returns exam metadata regardless of user default grade.',
  })
  async findOne(
    @CurrentUser() user: User,
    @Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto,
  ) {
    return this.examsService.findStudentOne(user.id, id);
  }

  @Post(':id/start')
  @ApiOperation({
    summary: 'Start or reuse an open exam attempt',
    description:
      'Creates a new attempt or reuses an existing unexpired attempt. Returns questions without answers.',
  })
  async startExam(
    @CurrentUser() user: User,
    @Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto,
  ) {
    return this.examsService.startExam(user.id, id);
  }

  @Post(':id/submit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Submit an exam attempt for grading',
    description: 'Grades the attempt on server. Idempotent on repeated submissions.',
  })
  async submitExam(
    @CurrentUser() user: User,
    @Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto,
    @Body(new ZodValidationPipe(SubmitQuizSchema)) dto: SubmitQuizDto,
  ) {
    return this.examsService.submitExam(user.id, id, dto);
  }
}
