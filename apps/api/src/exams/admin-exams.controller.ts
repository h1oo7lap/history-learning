import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  HttpCode,
  HttpStatus,
  Put,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import {
  CreateExamSchema,
  type CreateExamDto,
  UpdateExamSchema,
  type UpdateExamDto,
  SetQuestionsSchema,
  type SetQuestionsDto,
  IdParamSchema,
  type IdParamDto,
} from '@history-learning/shared';
import { Roles } from '../common/decorators/roles';
import { ExamsService } from './exams.service';

@ApiTags('Admin / Exams')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/exams')
export class AdminExamsController {
  constructor(private readonly examsService: ExamsService) {}

  @Get()
  @ApiOperation({ summary: 'Admin: list all exams (any status, paginated)' })
  async findAll(@Query() query: Record<string, string>) {
    return this.examsService.adminFindAll({
      page: query['page'] ? Number(query['page']) : undefined,
      pageSize: query['pageSize'] ? Number(query['pageSize']) : undefined,
      search: query['search'],
      status: query['status'],
      gradeId: query['gradeId'],
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Admin: get exam by ID (with questions + answers)' })
  async findOne(
    @Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto,
  ) {
    return this.examsService.adminFindOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Admin: create standalone exam' })
  async create(
    @Body(new ZodValidationPipe(CreateExamSchema)) dto: CreateExamDto,
  ) {
    return this.examsService.adminCreate(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Admin: update exam metadata' })
  async update(
    @Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto,
    @Body(new ZodValidationPipe(UpdateExamSchema)) dto: UpdateExamDto,
  ) {
    return this.examsService.adminUpdate(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Admin: delete exam (hard delete)' })
  async remove(
    @Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto,
  ) {
    await this.examsService.adminDelete(id);
  }

  @Put(':id/questions')
  @ApiOperation({ summary: 'Admin: atomically replace all questions for an exam' })
  async setQuestions(
    @Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto,
    @Body(new ZodValidationPipe(SetQuestionsSchema)) body: SetQuestionsDto,
  ) {
    return this.examsService.adminSetQuestions(id, body.questions);
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin: publish exam' })
  async publish(
    @Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto,
  ) {
    return this.examsService.adminPublish(id);
  }
}
