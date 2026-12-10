import { replayTimedEvents, timedOutcome } from './timed-activity-evidence';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { TimedStartRequestSchema, TimedEventRequestSchema, evaluateTimedEvent } from '@history-learning/shared';
import { PrismaService } from '../common/prisma/prisma.service';
import { resolveActivityAccess } from './activity-access';
import type { Prisma, TimedActivitySession } from '../generated/prisma/client';

async function clock(tx: Prisma.TransactionClient) {
  const rows = await tx.$queryRaw<Array<{now: Date}>>`SELECT clock_timestamp() AS now`;
  const now = rows[0]?.now;
  if (!now) throw new ConflictException('Server clock unavailable');
  return now;
}
@Injectable()
export class TimedActivityService {
  constructor(private readonly prisma: PrismaService) {}
  private async access(tx: Prisma.TransactionClient, userId: string, nodeId: string, activityId: string) {
    const access = await resolveActivityAccess(tx, userId, nodeId, activityId);
    if (access.resolved.config.kind !== 'timed_interaction') throw new ConflictException('Not a timed activity');
    return {...access, config: access.resolved.config, key: {nodeProgressId: access.progress.id, activityId, nodeId, userId}};
  }
  private async snapshot(tx: Prisma.TransactionClient, session: TimedActivitySession, now: Date, targetCount: number) {
    const acceptedCount = await tx.timedActivityEvent.count({where: {sessionId: session.id}});
    return {sessionId: session.id, status: session.status, startedAt: session.startedAt, expiresAt: session.expiresAt, serverNow: now, acceptedCount, targetCount, attemptId: session.attemptId};
  }
  private verifyHash(session: TimedActivitySession, hash: string) {
    if (session.configHash !== hash) throw new ConflictException('Session config changed');
  }
  start(userId: string, nodeId: string, activityId: string, body: unknown) {
    const parsed = TimedStartRequestSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid start request');
    return this.prisma.$transaction(async tx => {
      const a = await this.access(tx,userId,nodeId,activityId);
      const now = await clock(tx);
      const requestKey = parsed.data.requestKey;
      const mappingKey = {nodeProgressId:a.progress.id,activityId,requestKey};
      const mapping = await tx.timedActivityStartRequest.findUnique({where:{nodeProgressId_activityId_requestKey:mappingKey}});
      const previous = await tx.timedActivitySession.findFirst({where: mapping ? {...a.key,id:mapping.sessionId} : {...a.key,startRequestKey:requestKey}});
      if (mapping && !previous) throw new ConflictException('Invalid start request mapping');
      if (previous) {
        this.verifyHash(previous,a.resolved.configHash);
        if (!mapping) await tx.timedActivityStartRequest.create({data:{...mappingKey,sessionId:previous.id}});
        return this.snapshot(tx,previous,now,a.config.payload.targetCount);
      }
      if (a.progress.status !== 'IN_PROGRESS' || a.enrollment.status !== 'IN_PROGRESS') throw new ConflictException('Node cannot continue');
      const evidence = await tx.nodeActivityProgress.findUnique({where:{nodeProgressId_activityId:{nodeProgressId:a.progress.id,activityId}}});
      if (evidence?.status === 'COMPLETED' || evidence?.activityAttemptId || evidence?.lessonCompletionId || evidence?.quizAttemptId) throw new ConflictException('Activity already has evidence');
      const active = await tx.timedActivitySession.findFirst({where:{...a.key,status:'ACTIVE'}});
      if (active) {
        this.verifyHash(active,a.resolved.configHash);
        await tx.timedActivityStartRequest.create({data:{...mappingKey,sessionId:active.id}});
        return this.snapshot(tx,active,now,a.config.payload.targetCount);
      }
      const session = await tx.timedActivitySession.create({data:{...a.key,configHash:a.resolved.configHash,startRequestKey:parsed.data.requestKey,startedAt:now,expiresAt:new Date(now.getTime()+a.config.payload.durationMs)}});
      await tx.timedActivityStartRequest.create({data:{...mappingKey,sessionId:session.id}});
      return this.snapshot(tx,session,now,a.config.payload.targetCount);
    });
  }
  active(userId: string,nodeId: string,activityId: string) {
    return this.prisma.$transaction(async tx=>{
      const a=await this.access(tx,userId,nodeId,activityId);
      const session=await tx.timedActivitySession.findFirst({where:{...a.key,status:'ACTIVE'}});
      if (!session) return null;
      this.verifyHash(session,a.resolved.configHash);
      return this.snapshot(tx,session,await clock(tx),a.config.payload.targetCount);
    });
  }
  getSession(userId: string,nodeId: string,activityId: string,sessionId: string) {
    return this.prisma.$transaction(async tx=>{
      const a=await this.access(tx,userId,nodeId,activityId);
      const session=await tx.timedActivitySession.findFirst({where:{...a.key,id:sessionId}});
      if (!session) throw new NotFoundException('Session not found');
      this.verifyHash(session,a.resolved.configHash);
      return this.snapshot(tx,session,await clock(tx),a.config.payload.targetCount);
    });
  }
  event(userId: string,nodeId: string,activityId: string,sessionId: string,body: unknown) {
    const parsed=TimedEventRequestSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid event request');
    return this.prisma.$transaction(async tx=>{
      const a=await this.access(tx,userId,nodeId,activityId);
      const session=await tx.timedActivitySession.findFirst({where:{...a.key,id:sessionId}});
      if (!session) throw new NotFoundException('Session not found');
      this.verifyHash(session,a.resolved.configHash);
      const now=await clock(tx);
      const previous=await tx.timedActivityEvent.findUnique({where:{sessionId_requestKey:{sessionId,requestKey:parsed.data.requestKey}}});
      if (previous) {
        if (previous.actionId!==parsed.data.actionId) throw new ConflictException('requestKey conflict');
        return {...await this.snapshot(tx,session,now,a.config.payload.targetCount),eventResult:'ACCEPTED',duplicate:true};
      }
      if (session.status!=='ACTIVE'||a.progress.status!=='IN_PROGRESS'||a.enrollment.status!=='IN_PROGRESS') throw new ConflictException('Session cannot continue');
      const count=await tx.timedActivityEvent.count({where:{sessionId}});
      const last=await tx.timedActivityEvent.findFirst({where:{sessionId},orderBy:{receivedAt:'desc'}});
      const eventResult=evaluateTimedEvent(a.config,{startedAtMs:session.startedAt.getTime(),expiresAtMs:session.expiresAt.getTime(),nowMs:now.getTime(),lastAcceptedAtMs:last?.receivedAt.getTime()??null,acceptedCount:count},parsed.data.actionId);
      if(eventResult==='UNKNOWN_ACTION') throw new BadRequestException('Unknown action');
      if(eventResult==='INVALID_STATE') throw new ConflictException('Invalid session state');
      if(eventResult==='ACCEPTED') await tx.timedActivityEvent.create({data:{sessionId,...parsed.data,receivedAt:now}});
      return {...await this.snapshot(tx,session,now,a.config.payload.targetCount),eventResult,duplicate:false};
    });
  }
  finalize(userId:string,nodeId:string,activityId:string,sessionId:string) {
    return this.finish(userId,nodeId,activityId,sessionId,false);
  }
  cancel(userId:string,nodeId:string,activityId:string,sessionId:string) {
    return this.finish(userId,nodeId,activityId,sessionId,true);
  }
  private finish(userId:string,nodeId:string,activityId:string,sessionId:string,cancel:boolean) {
    return this.prisma.$transaction(async tx=>{
      const a=await this.access(tx,userId,nodeId,activityId);
      const session=await tx.timedActivitySession.findFirst({where:{...a.key,id:sessionId}});
      if(!session) throw new NotFoundException('Session not found');
      this.verifyHash(session,a.resolved.configHash);
      const now=await clock(tx);
      const target=a.config.payload.targetCount;
      if(session.status!=='ACTIVE') return this.snapshot(tx,session,now,target);
      if(a.progress.status!=='IN_PROGRESS'||a.enrollment.status!=='IN_PROGRESS') throw new ConflictException('Session cannot continue');
      const events=await tx.timedActivityEvent.findMany({where:{sessionId},orderBy:{receivedAt:'asc'},take:target+1});
      const count=replayTimedEvents(a.config,session,events,now);
      if(count===null) throw new ConflictException('Invalid persisted events');
      const status=timedOutcome(count,target,now,session.expiresAt,cancel);
      if(status==='ACTIVE') return this.snapshot(tx,session,now,target);
      if(status==='CANCELLED') {
        const updated=await tx.timedActivitySession.update({where:{id:sessionId},data:{status,finalizedAt:now}});
        return this.snapshot(tx,updated,now,target);
      }
      const key={nodeProgressId:a.progress.id,activityId};
      const evidence=await tx.nodeActivityProgress.findUnique({where:{nodeProgressId_activityId:key}});
      if(evidence?.status==='COMPLETED'||evidence?.activityAttemptId||evidence?.lessonCompletionId||evidence?.quizAttemptId) throw new ConflictException('Activity already has evidence');
      const passed=status==='COMPLETED';
      const attempt=await tx.activityAttempt.create({data:{...a.key,requestKey:session.startRequestKey,configHash:session.configHash,submission:{sessionId,requestKey:session.startRequestKey},score:passed?100:0,passed,submittedAt:now}});
      const updated=await tx.timedActivitySession.update({where:{id:sessionId},data:{status,finalizedAt:now,attemptId:attempt.id}});
      if(passed) {
        const completion={status:'COMPLETED' as const,completedAt:now,activityAttemptId:attempt.id};
        await tx.nodeActivityProgress.upsert({where:{nodeProgressId_activityId:key},create:{...a.key,...completion},update:completion});
      } else {
        await tx.nodeActivityProgress.upsert({where:{nodeProgressId_activityId:key},create:a.key,update:{}});
      }
      return this.snapshot(tx,updated,now,target);
    });
  }
}
