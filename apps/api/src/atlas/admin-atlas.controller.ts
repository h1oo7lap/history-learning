import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import { UpsertAtlasAliasSchema, type UpsertAtlasAliasDto } from '@history-learning/shared';
import { Roles } from '../common/decorators/roles';
import { AtlasService } from './atlas.service';

@ApiTags('Admin Atlas')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/atlas')
export class AdminAtlasController {
  constructor(private readonly atlasService: AtlasService) {}

  @Get()
  @ApiOperation({ summary: 'Admin: list taxonomy entities and Atlas alias overrides' })
  async list() {
    return this.atlasService.adminList();
  }

  @Put('aliases')
  @ApiOperation({ summary: 'Admin: create or update an Atlas alias override' })
  async save(
    @Body(new ZodValidationPipe(UpsertAtlasAliasSchema)) dto: UpsertAtlasAliasDto,
  ) {
    return this.atlasService.adminUpsertAlias(dto);
  }
}
