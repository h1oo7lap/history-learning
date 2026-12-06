import { describe, it, expect, vi } from 'vitest';
import { TimedActivityService } from '../timed-activity.service';
vi.mock('../activity-access',()=>({resolveActivityAccess:vi.fn(async()=>({progress:{id:'p',status:'IN_PROGRESS'},enrollment:{status:'IN_PROGRESS'},resolved:{configHash:'hash',config:{kind:'timed_interaction',payload:{targetCount:3,durationMs:2000}}}}))}));
const requestKey='123e4567-e89b-42d3-a456-426614174000';
function fixture(status='ACTIVE') {
 const now=new Date('2026-01-01T00:00:01Z');
 const session={id:'s',status,configHash:'hash',startedAt:new Date('2026-01-01T00:00:00Z'),expiresAt:new Date('2026-01-01T00:00:02Z'),attemptId:['COMPLETED','EXPIRED'].includes(status)?'attempt':null};
 const tx={$queryRaw:vi.fn().mockResolvedValue([{now}]),timedActivityStartRequest:{findUnique:vi.fn().mockResolvedValue(null),create:vi.fn()},timedActivitySession:{findFirst:vi.fn().mockResolvedValue(null),create:vi.fn().mockResolvedValue(session),update:vi.fn()},nodeActivityProgress:{findUnique:vi.fn().mockResolvedValue(null)},timedActivityEvent:{count:vi.fn().mockResolvedValue(1),findUnique:vi.fn().mockResolvedValue({actionId:'a'}),create:vi.fn()},activityAttempt:{create:vi.fn()}};
 const prisma={$transaction:vi.fn(async(cb:(t:typeof tx)=>Promise<unknown>)=>cb(tx))};
 const service=new TimedActivityService(prisma as unknown as ConstructorParameters<typeof TimedActivityService>[0]);
 return {tx,session,service,start:()=>service.start('u','n','a',{requestKey})};
}
describe('Timed request idempotency',()=>{
 it('maps newly created session',async()=>{const f=fixture();await f.start();expect(f.tx.timedActivitySession.create).toHaveBeenCalledTimes(1);expect(f.tx.timedActivityStartRequest.create).toHaveBeenCalledWith({data:{nodeProgressId:'p',activityId:'a',requestKey,sessionId:'s'}});});
 it('maps new key to existing active session',async()=>{const f=fixture();f.tx.timedActivitySession.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(f.session);await f.start();expect(f.tx.timedActivitySession.create).not.toHaveBeenCalled();expect(f.tx.timedActivityStartRequest.create).toHaveBeenCalledWith({data:{nodeProgressId:'p',activityId:'a',requestKey,sessionId:'s'}});});
 it.each(['ACTIVE','CANCELLED','EXPIRED','COMPLETED'])('replays mapped %s session',async status=>{const f=fixture(status);f.tx.timedActivityStartRequest.findUnique.mockResolvedValue({sessionId:'s'});f.tx.timedActivitySession.findFirst.mockResolvedValue(f.session);expect(await f.start()).toMatchObject({sessionId:'s',status});expect(f.tx.timedActivitySession.findFirst).toHaveBeenCalledWith({where:{nodeProgressId:'p',activityId:'a',nodeId:'n',userId:'u',id:'s'}});expect(f.tx.timedActivitySession.create).not.toHaveBeenCalled();expect(f.tx.timedActivityStartRequest.create).not.toHaveBeenCalled();});
 it('maps legacy key',async()=>{const f=fixture('CANCELLED');f.tx.timedActivitySession.findFirst.mockResolvedValue(f.session);await f.start();expect(f.tx.timedActivityStartRequest.create).toHaveBeenCalledTimes(1);});
 it('rejects out of scope mapping',async()=>{const f=fixture();f.tx.timedActivityStartRequest.findUnique.mockResolvedValue({sessionId:'other'});await expect(f.start()).rejects.toMatchObject({status:409});expect(f.tx.timedActivitySession.create).not.toHaveBeenCalled();});
 it('replays accepted event after completion',async()=>{const f=fixture('COMPLETED');f.tx.timedActivitySession.findFirst.mockResolvedValue(f.session);expect(await f.service.event('u','n','a','s',{requestKey,actionId:'a'})).toMatchObject({duplicate:true,eventResult:'ACCEPTED'});expect(f.tx.timedActivityEvent.create).not.toHaveBeenCalled();});
 it('rejects changed event payload',async()=>{const f=fixture('COMPLETED');f.tx.timedActivitySession.findFirst.mockResolvedValue(f.session);await expect(f.service.event('u','n','a','s',{requestKey,actionId:'b'})).rejects.toMatchObject({status:409});});
 it.each(['COMPLETED','EXPIRED','CANCELLED'])('does not finalize %s twice',async status=>{const f=fixture(status);f.tx.timedActivitySession.findFirst.mockResolvedValue(f.session);expect(await f.service.finalize('u','n','a','s')).toMatchObject({status});expect(await f.service.cancel('u','n','a','s')).toMatchObject({status});expect(f.tx.activityAttempt.create).not.toHaveBeenCalled();expect(f.tx.timedActivitySession.update).not.toHaveBeenCalled();});
});
