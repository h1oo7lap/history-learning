import { Body, Controller, Delete, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import {
  CreateAtlasEntrySchema,
  CreateAtlasFamilyTreeSchema,
  CreateAtlasRelationSchema,
  CreateAtlasSceneSchema,
  IdParamSchema,
  UpdateAtlasEntrySchema,
  UpdateAtlasFamilyTreeSchema,
  UpdateAtlasRelationSchema,
  UpdateAtlasSceneSchema,
  UpsertAtlasAliasSchema,
  type CreateAtlasEntryDto,
  type CreateAtlasFamilyTreeDto,
  type CreateAtlasRelationDto,
  type CreateAtlasSceneDto,
  type IdParamDto,
  type UpdateAtlasEntryDto,
  type UpdateAtlasFamilyTreeDto,
  type UpdateAtlasRelationDto,
  type UpdateAtlasSceneDto,
  type UpsertAtlasAliasDto,
} from '@history-learning/shared';
import { Roles } from '../common/decorators/roles';
import { AtlasService } from './atlas.service';

@ApiTags('Admin Atlas')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/atlas')
export class AdminAtlasController {
  constructor(private readonly atlasService: AtlasService) {}

  @Get()
  @ApiOperation({ summary: 'Admin: list all Atlas data, taxonomy targets and alias overrides' })
  async list() {
    return this.atlasService.adminList();
  }

  @Post('entries')
  @ApiOperation({ summary: 'Admin: create an Atlas timeline entry' })
  async createEntry(
    @Body(new ZodValidationPipe(CreateAtlasEntrySchema)) dto: CreateAtlasEntryDto,
  ) {
    return this.atlasService.adminCreateEntry(dto);
  }

  @Patch('entries/:id')
  @ApiOperation({ summary: 'Admin: update an Atlas timeline entry' })
  async updateEntry(
    @Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto,
    @Body(new ZodValidationPipe(UpdateAtlasEntrySchema)) dto: UpdateAtlasEntryDto,
  ) {
    return this.atlasService.adminUpdateEntry(id, dto);
  }

  @Delete('entries/:id')
  @ApiOperation({ summary: 'Admin: delete an Atlas timeline entry' })
  async deleteEntry(@Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto) {
    return this.atlasService.adminDeleteEntry(id);
  }

  @Post('relations')
  @ApiOperation({ summary: 'Admin: create an Atlas character relation' })
  async createRelation(
    @Body(new ZodValidationPipe(CreateAtlasRelationSchema)) dto: CreateAtlasRelationDto,
  ) {
    return this.atlasService.adminCreateRelation(dto);
  }

  @Patch('relations/:id')
  @ApiOperation({ summary: 'Admin: update an Atlas character relation' })
  async updateRelation(
    @Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto,
    @Body(new ZodValidationPipe(UpdateAtlasRelationSchema)) dto: UpdateAtlasRelationDto,
  ) {
    return this.atlasService.adminUpdateRelation(id, dto);
  }

  @Delete('relations/:id')
  @ApiOperation({ summary: 'Admin: delete an Atlas character relation' })
  async deleteRelation(@Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto) {
    return this.atlasService.adminDeleteRelation(id);
  }

  @Post('scenes')
  @ApiOperation({ summary: 'Admin: create an Atlas background scene' })
  async createScene(
    @Body(new ZodValidationPipe(CreateAtlasSceneSchema)) dto: CreateAtlasSceneDto,
  ) {
    return this.atlasService.adminCreateScene(dto);
  }

  @Patch('scenes/:id')
  @ApiOperation({ summary: 'Admin: update an Atlas background scene' })
  async updateScene(
    @Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto,
    @Body(new ZodValidationPipe(UpdateAtlasSceneSchema)) dto: UpdateAtlasSceneDto,
  ) {
    return this.atlasService.adminUpdateScene(id, dto);
  }

  @Delete('scenes/:id')
  @ApiOperation({ summary: 'Admin: delete an Atlas background scene' })
  async deleteScene(@Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto) {
    return this.atlasService.adminDeleteScene(id);
  }

  @Post('family-trees')
  @ApiOperation({ summary: 'Admin: create an Atlas family tree' })
  async createFamilyTree(
    @Body(new ZodValidationPipe(CreateAtlasFamilyTreeSchema)) dto: CreateAtlasFamilyTreeDto,
  ) {
    return this.atlasService.adminCreateFamilyTree(dto);
  }

  @Patch('family-trees/:id')
  @ApiOperation({ summary: 'Admin: update an Atlas family tree' })
  async updateFamilyTree(
    @Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto,
    @Body(new ZodValidationPipe(UpdateAtlasFamilyTreeSchema)) dto: UpdateAtlasFamilyTreeDto,
  ) {
    return this.atlasService.adminUpdateFamilyTree(id, dto);
  }

  @Delete('family-trees/:id')
  @ApiOperation({ summary: 'Admin: delete an Atlas family tree' })
  async deleteFamilyTree(@Param(new ZodValidationPipe(IdParamSchema)) { id }: IdParamDto) {
    return this.atlasService.adminDeleteFamilyTree(id);
  }

  @Put('aliases')
  @ApiOperation({ summary: 'Admin: create or update an Atlas alias override' })
  async saveAlias(
    @Body(new ZodValidationPipe(UpsertAtlasAliasSchema)) dto: UpsertAtlasAliasDto,
  ) {
    return this.atlasService.adminUpsertAlias(dto);
  }

  @Delete('aliases/:key')
  @ApiOperation({ summary: 'Admin: delete an Atlas alias override' })
  async deleteAlias(@Param('key') key: string) {
    return this.atlasService.adminDeleteAlias(key);
  }
}
