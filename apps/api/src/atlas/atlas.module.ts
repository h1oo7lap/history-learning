import { Module, Controller, Get, Query, BadRequestException, Body, Put } from '@nestjs/common';
import { Roles } from '../common/decorators/roles';
import { z } from 'zod';
import { Public } from '../common/decorators/public';
import { PrismaService } from '../common/prisma/prisma.service';

const aliases: Record<string, string> = {
      'period:nhà trần': 'trieu-tran', 'period:nhà lý': 'trieu-ly', 'period:nhà lê sơ': 'trieu-le-so',
      'character:quang trung': 'quang-trung-nguyen-hue', 'character:nguyễn huệ': 'quang-trung-nguyen-hue',
      'character:trần quốc tuấn': 'tran-hung-dao', 'character:lý thái tổ': 'ly-cong-uan',
    };

const excluded = ['hl-e2e-', 'rc_', 's29d_', 's29bc_'].map(prefix => ({slug:{startsWith:prefix,mode:'insensitive' as const}}));
const base = {status:'ACTIVE' as const, NOT:excluded};

@Public()
@Controller('atlas')
export class AtlasController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('profile')
  async profile(@Query('kind') kind: string, @Query('name') name?: string, @Query('id') idQuery?: string) {
    if (!['character', 'event', 'period'].includes(kind) || (idQuery !== undefined ? typeof idQuery !== 'string' || !idQuery.trim() || idQuery.length > 160 : typeof name !== 'string' || !name.trim() || name.length > 160)) throw new BadRequestException('Invalid Atlas selection');
    const lookup = async (selector: {id?:string;slug?:string;name?:{equals:string;mode:'insensitive'}}) => {
      const where = {...base,...selector};
      return kind === 'character' ? this.prisma.historicalCharacter.findMany({where,take:2}) : kind === 'event' ? this.prisma.historicalEvent.findMany({where,take:2}) : this.prisma.historicalPeriod.findMany({where,take:2});
    };
    const key = kind+':'+(name??'').trim().normalize('NFC').toLowerCase();
    const override = idQuery === undefined ? await this.prisma.atlasAlias.findUnique({where:{key}}) : null;
    const alias = aliases[key];
    const candidates = idQuery !== undefined ? await lookup({id:idQuery.trim()}) : override ? (override.enabled ? await lookup({id:override.targetId}) : await lookup({name:{equals:name!.trim(),mode:'insensitive'}})) : alias ? await lookup({slug:alias}) : await lookup({name:{equals:name!.trim(),mode:'insensitive'}});
    if (candidates.length !== 1) return { profile: null, lessons: [], related: [] };
    const profile = candidates[0]!;
    const id = profile.id;
    const relation = kind === 'character' ? {characters:{some:{characterId:id}}} : kind === 'event' ? {events:{some:{eventId:id}}} : {periods:{some:{periodId:id}}};
    const lessons = await this.prisma.lesson.findMany({where:{status:'PUBLISHED', NOT:excluded, grade:{status:'ACTIVE',code:{in:Array.from({length:9},(_,i)=>`GRADE_${i+4}`)}}, currentRevision:{is:{status:'PUBLISHED',...relation}}}, take:20, orderBy:{slug:'asc'}, select:{slug:true,currentRevision:{select:{title:true,characters:{where:{character:{status:'ACTIVE'}},select:{character:{select:{id:true,name:true,slug:true}}}},events:{where:{event:{status:'ACTIVE'}},select:{event:{select:{id:true,name:true,slug:true}}}},periods:{where:{period:{status:'ACTIVE'}},select:{period:{select:{id:true,name:true,slug:true}}}}}}}});
    const related = new Map<string,{kind:string;id:string;name:string;slug:string}>();
    for(const lesson of lessons){const r=lesson.currentRevision;if(!r)continue;for(const [k,items] of [['character',r.characters.map(x=>x.character)],['event',r.events.map(x=>x.event)],['period',r.periods.map(x=>x.period)]] as const){for(const item of items){if(k===kind&&item.slug===profile.slug)continue;if(/^(hl-e2e-|rc_|s29d_|s29bc_)/i.test(item.slug))continue;related.set(k+':'+item.slug,{kind:k,...item});}}}
    return {profile, lessons:lessons.filter(x=>!/^(hl-e2e-|rc_|s29d_|s29bc_)/i.test(x.slug)).map(x=>({slug:x.slug,title:x.currentRevision?.title??x.slug})),related:[...related.values()]};
  }
}
const aliasInput = z.object({kind:z.enum(['character','event','period']),name:z.string().trim().min(1).max(160),targetId:z.string().trim().min(1).max(160),enabled:z.boolean()}).strict();
@Roles('ADMIN')
@Controller('admin/atlas')
export class AdminAtlasController {
  constructor(private readonly prisma: PrismaService) {}
  @Get()
  async list() {
    const select = {id:true,name:true,slug:true} as const;
    const [characters,events,periods,overrides] = await Promise.all([
      this.prisma.historicalCharacter.findMany({where:base,select,orderBy:{name:'asc'}}),
      this.prisma.historicalEvent.findMany({where:base,select,orderBy:{name:'asc'}}),
      this.prisma.historicalPeriod.findMany({where:base,select,orderBy:{name:'asc'}}),
      this.prisma.atlasAlias.findMany({orderBy:{key:'asc'}}),
    ]);
    return {characters,events,periods,overrides,defaults:aliases};
  }
  @Put('aliases')
  async save(@Body() body:unknown) {
    const parsed=aliasInput.safeParse(body);
    if(!parsed.success) throw new BadRequestException('Invalid alias');
    const {kind,name,targetId,enabled}=parsed.data;
    const where={...base,id:targetId};
    const target=kind==='character'?await this.prisma.historicalCharacter.findFirst({where}):kind==='event'?await this.prisma.historicalEvent.findFirst({where}):await this.prisma.historicalPeriod.findFirst({where});
    if(!target) throw new BadRequestException('Invalid target');
    const key=kind+':'+name.normalize('NFC').toLowerCase();
    const data={kind,name,targetId,enabled};
    return this.prisma.atlasAlias.upsert({where:{key},create:{key,...data},update:data});
  }
}
@Module({controllers:[AtlasController,AdminAtlasController]})
export class AtlasModule {}
