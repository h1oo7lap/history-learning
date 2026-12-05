import { Body, Controller, Get, Post, Patch, Delete, Param, Query, BadRequestException, ConflictException } from '@nestjs/common';
import { scopeFilters } from '../common/admin-scope';
import { z } from 'zod';
import { Roles } from '../common/decorators/roles';
import { PrismaService } from '../common/prisma/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { publishDraftRelease } from './campaign-release-publish';
import { resolveActivityConfig } from './activity-config';
const text = z.string().trim().min(1).max(200);
const order = z.number().int().min(0).max(10000);
function parse<T>(schema: z.ZodType<T>, body: unknown): T { const result = schema.safeParse(body); if (!result.success) throw new BadRequestException(result.error.message); return result.data; }
@Roles('ADMIN')
@Controller('admin/campaigns')
export class AdminCampaignController {
  constructor(private readonly db: PrismaService) {}
  @Post('releases/:id/clone') clone(@Param('id') id:string) {
    return this.db.$transaction(async tx=>{
      await tx.$executeRaw`LOCK TABLE campaign_releases, campaign_nodes, node_prerequisites, node_activities, lesson_revisions, quiz_revisions, lessons, quizzes, reward_policies IN SHARE ROW EXCLUSIVE MODE`;
      const source=await tx.campaignRelease.findUniqueOrThrow({where:{id},include:{nodes:{include:{activities:true,prerequisites:true}},policies:true}});
      if(source.status!=='PUBLISHED') throw new ConflictException('Expected PUBLISHED release');
      const last=await tx.campaignRelease.findFirstOrThrow({where:{campaignId:source.campaignId},orderBy:{version:'desc'}});
      if(last.status==='DRAFT') throw new ConflictException('Existing draft');
      const target=await tx.campaignRelease.create({data:{campaignId:source.campaignId,version:last.version+1,title:source.title,description:source.description,thumbnail:source.thumbnail}});
      const ids=new Map<string,string>();
      for(const n of source.nodes){const copy=await tx.campaignNode.create({data:{campaignId:n.campaignId,releaseId:target.id,identityId:n.identityId,title:n.title,description:n.description,nodeType:n.nodeType,displayOrder:n.displayOrder,positionX:n.positionX,positionY:n.positionY}});ids.set(n.id,copy.id);for(const a of n.activities){const {id:oldId,nodeId,...fields}=a; void oldId; void nodeId;await tx.nodeActivity.create({data:{...fields,nodeId:copy.id,config:a.config===null?Prisma.DbNull:a.config as Prisma.InputJsonValue}});}}
      const mapped=(key:string)=>{const value=ids.get(key);if(!value)throw new ConflictException('Missing node mapping');return value;};
      for(const n of source.nodes)for(const p of n.prerequisites)await tx.nodePrerequisite.create({data:{releaseId:target.id,nodeId:mapped(p.nodeId),prerequisiteNodeId:mapped(p.prerequisiteNodeId)}});
      for(const p of source.policies)await tx.rewardPolicy.create({data:{releaseId:target.id,nodeId:p.nodeId?mapped(p.nodeId):null,scope:p.scope,expAmount:p.expAmount,cardId:p.cardId}});
      return target;
    },{timeout:30000});
  }
  @Delete('releases/:id/nodes/:nodeId') deleteNode(@Param('id') id:string,@Param('nodeId') nodeId:string){return this.draft(id,async tx=>{await tx.campaignNode.findFirstOrThrow({where:{id:nodeId,releaseId:id}});await tx.nodePrerequisite.deleteMany({where:{releaseId:id,OR:[{nodeId},{prerequisiteNodeId:nodeId}]}});await tx.rewardPolicy.deleteMany({where:{releaseId:id,nodeId}});await tx.nodeActivity.deleteMany({where:{nodeId}});return tx.campaignNode.delete({where:{id:nodeId}});});}
  @Patch('releases/:id/activities/:activityId') editActivity(@Param('id') id:string,@Param('activityId') activityId:string,@Body() body:unknown){const d=parse(z.object({title:text,displayOrder:order,isRequired:z.boolean()}).strict(),body);return this.draft(id,async tx=>{await tx.nodeActivity.findFirstOrThrow({where:{id:activityId,node:{releaseId:id}}});return tx.nodeActivity.update({where:{id:activityId},data:d});});}
  @Patch('cards/:id') editCard(@Param('id') id:string,@Body() body:unknown){const d=parse(z.object({name:text,description:z.string().max(10000).nullable(),image:z.string().max(2000).nullable()}).strict(),body);return this.db.historyCard.update({where:{id},data:d});}
  @Get('cards') cards() { return this.db.historyCard.findMany({orderBy:{name:'asc'}}); }
  @Post('cards') createCard(@Body() body:unknown) { const d=parse(z.object({name:text,slug:text.regex(/^[a-z0-9-]+$/),type:z.enum(['CHARACTER','EVENT','ARTIFACT','LOCATION']),rarity:z.enum(['COMMON','RARE','EPIC','LEGENDARY']),description:z.string().max(10000).optional()}).strict(),body); return this.db.historyCard.create({data:d}); }
  @Get('revision-library') async revisionLibrary() { const [lessons,quizzes]=await Promise.all([this.db.lesson.findMany({select:{id:true,title:true,slug:true,grade:{select:{code:true}},revisions:{select:{id:true,title:true,version:true,status:true},orderBy:{version:'desc'}}}}),this.db.quiz.findMany({select:{id:true,title:true,grade:{select:{code:true}},lessons:{select:{lesson:{select:{slug:true,grade:{select:{code:true}}}}}},revisions:{select:{id:true,title:true,version:true,status:true},orderBy:{version:'desc'}}}})]); return {lessons,quizzes}; }
  @Patch('releases/:id/nodes/:nodeId') updateNode(@Param('id') id:string,@Param('nodeId') nodeId:string,@Body() body:unknown) { const d=parse(z.object({title:text,displayOrder:order}).strict(),body); return this.draft(id,async tx=>{await tx.campaignNode.findFirstOrThrow({where:{id:nodeId,releaseId:id}});return tx.campaignNode.update({where:{id:nodeId},data:d});}); }
  @Delete('releases/:id/activities/:activityId') deleteActivity(@Param('id') id:string,@Param('activityId') activityId:string) { return this.draft(id,async tx=>{await tx.nodeActivity.findFirstOrThrow({where:{id:activityId,node:{releaseId:id}}});return tx.nodeActivity.delete({where:{id:activityId}});}); }
  @Get('dashboard') async dashboard(@Query('scope') scope?: string) {
    const f=scopeFilters(scope);
    const [users, lessons, quizzes, campaigns, cards, enrollments] = await Promise.all([this.db.user.count({where:f.user}), this.db.lesson.count({where:f.lesson}), this.db.quiz.count({where:f.quiz}), this.db.campaign.count({where:f.campaign}), this.db.historyCard.count({where:f.card}), this.db.campaignEnrollment.count({where:f.enrollment})]);
    return {users, lessons, quizzes, campaigns, cards, enrollments};
  }
  @Get() list() { return this.db.campaign.findMany({orderBy:{createdAt:'desc'},include:{grade:true,releases:{orderBy:{version:'desc'}}}}); }
  @Get('options') async options() {
    const [grades, lessons, quizzes, cards, videos] = await Promise.all([this.db.grade.findMany({orderBy:{displayOrder:'asc'}}),this.db.lessonRevision.findMany({where:{status:'PUBLISHED',lesson:{status:'PUBLISHED'}},select:{id:true,title:true,version:true,lesson:{select:{gradeId:true}}}}),this.db.quizRevision.findMany({where:{status:'PUBLISHED',quiz:{status:'PUBLISHED',lessons:{some:{lesson:{status:'PUBLISHED'}}}}},select:{id:true,title:true,version:true,quiz:{select:{lessons:{select:{lesson:{select:{gradeId:true}}}}}}}}),this.db.historyCard.findMany({where:{status:'ACTIVE'},select:{id:true,name:true}}), this.db.historicalVideo.findMany({ where: { status: 'PUBLISHED' }, select: { id: true, title: true, gradeId: true, slug: true }, orderBy: { title: 'asc' } })]); return {grades,lessons,quizzes,cards,videos};
  }
  @Get('releases/:id') detail(@Param('id') id:string) { return this.db.campaignRelease.findUniqueOrThrow({where:{id},include:{nodes:{orderBy:{displayOrder:'asc'},include:{identity:true,activities:true,prerequisites:true}},policies:true}}); }
  private async draft<T>(id:string, work:(tx:Prisma.TransactionClient, campaignId:string)=>Promise<T>) {
    return this.db.$transaction(async tx=>{
      await tx.$executeRaw`LOCK TABLE campaign_releases, campaign_nodes, node_prerequisites, node_activities, lesson_revisions, quiz_revisions, lessons, quizzes, reward_policies IN SHARE ROW EXCLUSIVE MODE`;
      const release=await tx.campaignRelease.findUnique({where:{id}});
      if (!release || release.status!=='DRAFT') throw new ConflictException('Expected DRAFT release');
      return work(tx,release.campaignId);
    });
  }
  @Post() create(@Body() body:unknown) { const d=parse(z.object({slug:text.regex(/^[a-z0-9-]+$/),gradeId:text,title:text}).strict(),body); return this.db.campaign.create({data:{slug:d.slug,gradeId:d.gradeId,releases:{create:{version:1,title:d.title}}}}); }
  @Post('releases/:id/nodes') node(@Param('id') id:string,@Body() body:unknown) {
    const d=parse(z.object({stableKey:text,title:text,displayOrder:order,nodeType:z.enum(['LEARNING','CHALLENGE','BOSS'])}).strict(),body);
    return this.draft(id,async(tx,campaignId)=>{const identity=await tx.campaignNodeIdentity.upsert({where:{campaignId_stableKey:{campaignId,stableKey:d.stableKey}},create:{campaignId,stableKey:d.stableKey},update:{}});return tx.campaignNode.create({data:{campaignId,releaseId:id,identityId:identity.id,title:d.title,displayOrder:d.displayOrder,nodeType:d.nodeType}});});
  }
  @Post('releases/:id/activities') activity(@Param('id') id:string,@Body() body:unknown) {
    const d=parse(z.object({nodeId:text,stableKey:text,title:text,displayOrder:order,isRequired:z.boolean(),type:z.enum(['LESSON','QUIZ','VIDEO','TIMELINE','MATCHING','IDENTIFICATION','EXPLORATION','REFLECTION','MINIGAME','SIMULATION']),revisionId:text.optional(),videoId:text.optional(),config:z.unknown().optional()}).strict(),body);
    return this.draft(id, async tx => {
      const node = await tx.campaignNode.findFirstOrThrow({ where: { id: d.nodeId, releaseId: id }, include: { release: { select: { campaign: { select: { gradeId: true } } } } } });
      const revisionActivity = d.type === 'LESSON' || d.type === 'QUIZ';
      const videoActivity = d.type === 'VIDEO';
      const valid = videoActivity ? !!d.videoId && !d.revisionId && d.config == null
        : !d.videoId && (revisionActivity ? !!d.revisionId && d.config == null : !d.revisionId && !!resolveActivityConfig(d));
      if (!valid) throw new BadRequestException('Invalid activity configuration');
      if (videoActivity && !await tx.historicalVideo.count({ where: { id: d.videoId, gradeId: node.release.campaign.gradeId, status: 'PUBLISHED' } })) {
        throw new BadRequestException('Chọn video đã xuất bản thuộc cùng khối lớp với Hành trình');
      }
      return tx.nodeActivity.create({ data: {
        nodeId: d.nodeId, stableKey: d.stableKey, title: d.title, displayOrder: d.displayOrder, isRequired: d.isRequired, type: d.type,
        lessonRevisionId: d.type === 'LESSON' ? d.revisionId : null, quizRevisionId: d.type === 'QUIZ' ? d.revisionId : null,
        videoId: d.videoId ?? null, config: videoActivity || revisionActivity ? Prisma.DbNull : d.config as Prisma.InputJsonValue,
      } });
    });
  }
  @Post('releases/:id/prerequisites') prerequisite(@Param('id') id:string,@Body() body:unknown) { const d=parse(z.object({nodeId:text,prerequisiteNodeId:text}).strict(),body); if(d.nodeId===d.prerequisiteNodeId) throw new BadRequestException('Self dependency'); return this.draft(id,tx=>tx.nodePrerequisite.create({data:{releaseId:id,...d}})); }
  @Post('releases/:id/rewards') reward(@Param('id') id:string,@Body() body:unknown) { const d=parse(z.object({nodeId:text.optional(),expAmount:z.number().int().min(0).max(100000),cardId:text.optional()}).strict(),body); return this.draft(id,async tx=>{const scope=d.nodeId?'NODE':'CAMPAIGN';const existing=await tx.rewardPolicy.findFirst({where:{releaseId:id,nodeId:d.nodeId??null,scope}});const data={expAmount:d.expAmount,cardId:d.cardId??null};return existing?tx.rewardPolicy.update({where:{id:existing.id},data}):tx.rewardPolicy.create({data:{releaseId:id,nodeId:d.nodeId??null,scope,...data}});}); }
  @Post('releases/:id/publish') publish(@Param('id') id:string) { return this.draft(id,async tx=>{try{return await publishDraftRelease(tx,id);}catch(e){throw new BadRequestException(e instanceof Error?e.message:'Publish failed');}}); }
}
