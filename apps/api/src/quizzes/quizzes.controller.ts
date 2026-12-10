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
  StudentQuizListQuerySchema,
  type StudentQuizListQueryDto,
  SubmitPracticeWrongSchema,
  type SubmitPracticeWrongDto,
} from '@history-learning/shared';
import { CurrentUser } from '../common/decorators/current-user';
import { UserThrottlerGuard } from '../common/guards/user-throttler.guard';
import type { User } from '../generated/prisma/client';
import { QuizzesService } from './quizzes.service';

@ApiTags('Quizzes')
@ApiBearerAuth()
@Controller('quizzes')
export class QuizzesController {
  constructor(private readonly quizzesService: QuizzesService) {}

  @Get()
  @ApiOperation({
    summary: 'List available quizzes for student',
    description:
      'Returns published quizzes with status LOCKED, AVAILABLE, or DONE. Defaults to user grade or ?gradeId.',
  })
  async findAll(
    @CurrentUser() user: User,
    @Query(new ZodValidationPipe(StudentQuizListQuerySchema)) query: StudentQuizListQueryDto,
  ) {
    return query.type !== undefined
      ? this.quizzesService.findStudentQuizzes(user.id, user.role, query.gradeId, query.type)
      : this.quizzesService.findStudentQuizzes(user.id, user.role, query.gradeId);
  }

  @Post(':id/start')
  @ApiOperation({
    summary: 'Start or reuse an open quiz attempt',
    description:
      'Creates a new attempt or reuses an existing unexpired attempt. Returns questions without answers.',
  })
  async startQuiz(
    @CurrentUser() user: User,
    @Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto,
  ) {
    return this.quizzesService.startQuiz(user.id, user.role, id);
  }

  @Post(':id/submit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Submit a quiz attempt for grading',
    description: 'Grades the attempt on server. Idempotent on repeated submissions.',
  })
  async submitQuiz(
    @CurrentUser() user: User,
    @Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto,
    @Body(new ZodValidationPipe(SubmitQuizSchema)) dto: SubmitQuizDto,
  ) {
    return this.quizzesService.submitQuiz(user.id, id, dto);
  }

  @Get('attempts/:attemptId/recovery')
  async recoverAttempt(
    @CurrentUser() user: User,
    @Param(new ZodValidationPipe(AttemptIdParamSchema)) { attemptId }: AttemptIdParamDto,
    @Query('quizId') quizId: string,
    @Query('nodeId') nodeId?: string,
  ) {
    if (typeof quizId !== 'string' || !quizId || (nodeId !== undefined && typeof nodeId !== 'string')) return null;
    return this.quizzesService.recoverAttempt(user.id, user.role, attemptId, quizId, nodeId);
  }

  @Get('attempts/:attemptId')
  @ApiOperation({
    summary: 'Get attempt review with explanations',
    description: 'Only accessible by the attempt owner and only after submission.',
  })
  async getAttemptReview(
    @CurrentUser() user: User,
    @Param(new ZodValidationPipe(AttemptIdParamSchema)) { attemptId }: AttemptIdParamDto,
  ) {
    return this.quizzesService.getAttemptReview(user.id, attemptId);
  }

  @Post('attempts/:attemptId/ai-feedback')
  @HttpCode(HttpStatus.OK)
  @UseGuards(UserThrottlerGuard)
  @Throttle({
    default: { limit: 10, ttl: 60000 },
  })
  @ApiOperation({
    summary: 'Get or generate AI feedback for a submitted quiz attempt',
    description:
      'Only accessible by the attempt owner and only after submission. Idempotent on repeated calls.',
  })
  async getAiFeedback(
    @CurrentUser() user: User,
    @Param(new ZodValidationPipe(AttemptIdParamSchema)) { attemptId }: AttemptIdParamDto,
  ) {
    return this.quizzesService.getOrGenerateAiFeedback(user.id, attemptId);
  }

  @Get('attempts/:attemptId/practice-wrong')
  @ApiOperation({
    summary: 'Get wrong questions from an attempt for practice',
    description: 'Returns only the questions the student got wrong, without isCorrect or explanations.',
  })
  async getPracticeWrongQuestions(
    @CurrentUser() user: User,
    @Param(new ZodValidationPipe(AttemptIdParamSchema)) { attemptId }: AttemptIdParamDto,
  ) {
    return this.quizzesService.getWrongQuestions(user.id, attemptId);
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
    return this.quizzesService.gradePracticeWrong(user.id, attemptId, dto);
  }
}
