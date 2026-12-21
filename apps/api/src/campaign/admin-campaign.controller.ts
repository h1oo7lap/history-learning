import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Roles } from '../common/decorators/roles';
import { AdminCampaignService } from './admin-campaign.service';

const text = z.string().trim().min(1).max(200);
const order = z.number().int().min(0).max(10000);

function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) throw new BadRequestException(result.error.message);
  return result.data;
}

const CreateCampaignBodySchema = z
  .object({ slug: text.regex(/^[a-z0-9-]+$/), gradeId: text, title: text })
  .strict();

const CreateNodeBodySchema = z
  .object({
    stableKey: text,
    title: text,
    displayOrder: order,
    nodeType: z.enum(['LEARNING', 'CHALLENGE', 'BOSS']),
  })
  .strict();

const UpdateNodeBodySchema = z.object({ title: text, displayOrder: order }).strict();

const CreateActivityBodySchema = z
  .object({
    nodeId: text,
    stableKey: text,
    title: text,
    displayOrder: order,
    isRequired: z.boolean(),
    type: z.enum([
      'LESSON',
      'QUIZ',
      'VIDEO',
      'TIMELINE',
      'MATCHING',
      'IDENTIFICATION',
      'EXPLORATION',
      'REFLECTION',
      'MINIGAME',
      'SIMULATION',
    ]),
    revisionId: text.optional(),
    videoId: text.optional(),
    config: z.unknown().optional(),
  })
  .strict();

const UpdateActivityBodySchema = z
  .object({
    title: text,
    displayOrder: order,
    isRequired: z.boolean(),
    config: z.unknown().optional(),
  })
  .strict();

const PrerequisiteBodySchema = z
  .object({ nodeId: text, prerequisiteNodeId: text })
  .strict();

const RewardBodySchema = z
  .object({
    nodeId: text.optional(),
    expAmount: z.number().int().min(0).max(100000),
    cardId: text.optional(),
  })
  .strict();

const CreateCardBodySchema = z
  .object({
    name: text,
    slug: text.regex(/^[a-z0-9-]+$/),
    type: z.enum(['CHARACTER', 'EVENT', 'ARTIFACT', 'LOCATION']),
    rarity: z.enum(['COMMON', 'RARE', 'EPIC', 'LEGENDARY']),
    description: z.string().max(10000).optional(),
  })
  .strict();

const EditCardBodySchema = z
  .object({
    name: text,
    description: z.string().max(10000).nullable(),
    image: z.string().max(2000).nullable(),
  })
  .strict();

@ApiTags('Admin Campaigns')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/campaigns')
export class AdminCampaignController {
  constructor(private readonly adminCampaignService: AdminCampaignService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Admin: campaign dashboard counters' })
  dashboard(@Query('scope') scope?: string) {
    return this.adminCampaignService.dashboard(scope);
  }

  @Get()
  @ApiOperation({ summary: 'Admin: list all campaigns and releases' })
  list() {
    return this.adminCampaignService.listCampaigns();
  }

  @Post()
  @ApiOperation({ summary: 'Admin: create a campaign with initial DRAFT release' })
  create(@Body() body: unknown) {
    return this.adminCampaignService.createCampaign(parse(CreateCampaignBodySchema, body));
  }

  @Get('options')
  @ApiOperation({ summary: 'Admin: get grades, revisions, cards and videos options' })
  options() {
    return this.adminCampaignService.options();
  }

  @Get('revision-library')
  @ApiOperation({ summary: 'Admin: list lessons and quizzes with revision history' })
  revisionLibrary() {
    return this.adminCampaignService.revisionLibrary();
  }

  @Get('cards')
  @ApiOperation({ summary: 'Admin: list history cards' })
  cards() {
    return this.adminCampaignService.listCards();
  }

  @Post('cards')
  @ApiOperation({ summary: 'Admin: create history card' })
  createCard(@Body() body: unknown) {
    return this.adminCampaignService.createCard(parse(CreateCardBodySchema, body));
  }

  @Patch('cards/:id')
  @ApiOperation({ summary: 'Admin: edit history card' })
  editCard(@Param('id') id: string, @Body() body: unknown) {
    return this.adminCampaignService.editCard(id, parse(EditCardBodySchema, body));
  }

  @Get('releases/:id')
  @ApiOperation({ summary: 'Admin: get release detail' })
  detail(@Param('id') id: string) {
    return this.adminCampaignService.getReleaseDetail(id);
  }

  @Post('releases/:id/clone')
  @ApiOperation({ summary: 'Admin: clone published release into new DRAFT' })
  clone(@Param('id') id: string) {
    return this.adminCampaignService.cloneRelease(id);
  }

  @Post('releases/:id/publish')
  @ApiOperation({ summary: 'Admin: publish DRAFT release' })
  publish(@Param('id') id: string) {
    return this.adminCampaignService.publishRelease(id);
  }

  @Post('releases/:id/nodes')
  @ApiOperation({ summary: 'Admin: add node to DRAFT release' })
  createNode(@Param('id') id: string, @Body() body: unknown) {
    return this.adminCampaignService.createNode(id, parse(CreateNodeBodySchema, body));
  }

  @Patch('releases/:id/nodes/:nodeId')
  @ApiOperation({ summary: 'Admin: update node in DRAFT release' })
  updateNode(@Param('id') id: string, @Param('nodeId') nodeId: string, @Body() body: unknown) {
    return this.adminCampaignService.updateNode(id, nodeId, parse(UpdateNodeBodySchema, body));
  }

  @Delete('releases/:id/nodes/:nodeId')
  @ApiOperation({ summary: 'Admin: delete node from DRAFT release' })
  deleteNode(@Param('id') id: string, @Param('nodeId') nodeId: string) {
    return this.adminCampaignService.deleteNode(id, nodeId);
  }

  @Post('releases/:id/activities')
  @ApiOperation({ summary: 'Admin: add activity to node in DRAFT release' })
  createActivity(@Param('id') id: string, @Body() body: unknown) {
    return this.adminCampaignService.createActivity(id, parse(CreateActivityBodySchema, body));
  }

  @Patch('releases/:id/activities/:activityId')
  @ApiOperation({ summary: 'Admin: update activity in DRAFT release' })
  editActivity(
    @Param('id') id: string,
    @Param('activityId') activityId: string,
    @Body() body: unknown,
  ) {
    return this.adminCampaignService.updateActivity(
      id,
      activityId,
      parse(UpdateActivityBodySchema, body),
    );
  }

  @Delete('releases/:id/activities/:activityId')
  @ApiOperation({ summary: 'Admin: delete activity from DRAFT release' })
  deleteActivity(@Param('id') id: string, @Param('activityId') activityId: string) {
    return this.adminCampaignService.deleteActivity(id, activityId);
  }

  @Post('releases/:id/prerequisites')
  @ApiOperation({ summary: 'Admin: add prerequisite edge between nodes' })
  prerequisite(@Param('id') id: string, @Body() body: unknown) {
    return this.adminCampaignService.addPrerequisite(id, parse(PrerequisiteBodySchema, body));
  }

  @Post('releases/:id/rewards')
  @ApiOperation({ summary: 'Admin: configure node or campaign reward policy' })
  reward(@Param('id') id: string, @Body() body: unknown) {
    return this.adminCampaignService.upsertReward(id, parse(RewardBodySchema, body));
  }
}
