import { evaluateTimedEvent, TimedEventRequestSchema, type TimedInteractionConfig } from '@history-learning/shared';
import type { Prisma, ActivityAttempt, TimedActivitySession, TimedActivityEvent } from '../generated/prisma/client';
import { isPassingEvidence, type resolveActivityConfig } from './activity-config';

export function replayTimedEvents(config: TimedInteractionConfig, session: Pick<TimedActivitySession,'id'|'startedAt'|'expiresAt'>, events: TimedActivityEvent[], now: Date): number | null {
  const startedAtMs=session.startedAt.getTime(), expiresAtMs=session.expiresAt.getTime();
  if (!Number.isSafeInteger(now.getTime()) || !Number.isSafeInteger(startedAtMs) || expiresAtMs-startedAtMs!==config.payload.durationMs || now.getTime()<startedAtMs || events.length>config.payload.targetCount) return null;
  let lastAcceptedAtMs: number|null=null;
  const keys=new Set<string>();
  for (const [acceptedCount,event] of events.entries()) {
    const nowMs=event.receivedAt.getTime();
    if(event.sessionId!==session.id || keys.has(event.requestKey) || nowMs>now.getTime() || !TimedEventRequestSchema.safeParse({requestKey:event.requestKey,actionId:event.actionId}).success || evaluateTimedEvent(config,{startedAtMs,expiresAtMs,nowMs,lastAcceptedAtMs,acceptedCount},event.actionId)!=='ACCEPTED') return null;
    keys.add(event.requestKey); lastAcceptedAtMs=nowMs;
  }
  return events.length;
}
export function timedOutcome(count:number,target:number,now:Date,expires:Date,cancel:boolean) {
  if(count===target) return 'COMPLETED' as const;
  if(now.getTime()>=expires.getTime()) return 'EXPIRED' as const;
  return cancel?'CANCELLED' as const:'ACTIVE' as const;
}
export async function verifyPassingEvidence(tx:Prisma.TransactionClient,resolved:NonNullable<ReturnType<typeof resolveActivityConfig>>,attempt:ActivityAttempt) {
  if(resolved.config.kind!=='timed_interaction') return isPassingEvidence(resolved,attempt);
  if(!attempt.passed || attempt.score!==100 || attempt.configHash!==resolved.configHash) return false;
  const session=await tx.timedActivitySession.findUnique({where:{attemptId:attempt.id}});
  if(!session || session.status!=='COMPLETED' || !session.finalizedAt || session.configHash!==resolved.configHash || session.startRequestKey!==attempt.requestKey || session.userId!==attempt.userId || session.nodeId!==attempt.nodeId || session.activityId!==attempt.activityId || session.nodeProgressId!==attempt.nodeProgressId || session.finalizedAt.getTime()!==attempt.submittedAt.getTime()) return false;
  const submission=attempt.submission;
  if(!submission || typeof submission!=='object' || Array.isArray(submission) || Object.keys(submission).length!==2 || submission.sessionId!==session.id || submission.requestKey!==attempt.requestKey) return false;
  const events=await tx.timedActivityEvent.findMany({where:{sessionId:session.id},orderBy:{receivedAt:'asc'},take:resolved.config.payload.targetCount+1});
  return replayTimedEvents(resolved.config,session,events,session.finalizedAt)===resolved.config.payload.targetCount;
}
