import { describe, it, expect, vi } from 'vitest';
import { TimedActivityService } from '../timed-activity.service';
vi.mock('../activity-access',()=>({resolveActivityAccess:vi.fn(async()=>({progress:{id:'p'},resolved:{configHash:'hash',config:{kind:'timed_interaction',payload:{targetCount:3}}}}))}));
function fixture(status='ACTIVE',missing=false,hash='hash') {
 const now=new Date('2026-01-01T00:00:01Z');
 const session={id:'s',status,configHash:hash,startedAt:new Date('2026-01-01T00:00:00Z'),expiresAt:new Date('2026-01-01T00:00:02Z'),attemptId:['COMPLETED','EXPIRED'].includes(status)?'attempt':null};
 const tx={$queryRaw:vi.fn().mockResolvedValue([{now}]),timedActivitySession:{findFirst:vi.fn().mockResolvedValue(missing?null:session),create:vi.fn(),update:vi.fn()},timedActivityEvent:{count:vi.fn().mockResolvedValue(status==='COMPLETED'?3:1),create:vi.fn()},activityAttempt:{create:vi.fn()}};
 const prisma={$transaction:vi.fn(async(cb:(t:typeof tx)=>Promise<unknown>)=>cb(tx))};
 const service=new TimedActivityService(prisma as unknown as ConstructorParameters<typeof TimedActivityService>[0]);
 return {tx,run:()=>service.getSession('u','n','a','s')};
}
describe('Timed session snapshot',()=>{
 it.each(['ACTIVE','COMPLETED','EXPIRED','CANCELLED'])('returns %s without writes',async status=>{
  const f=fixture(status); const result=await f.run();
  expect(result).toMatchObject({sessionId:'s',status,targetCount:3,attemptId:['COMPLETED','EXPIRED'].includes(status)?'attempt':null});
  expect(Object.keys(result).sort()).toEqual(['sessionId','status','startedAt','expiresAt','serverNow','acceptedCount','targetCount','attemptId'].sort());
  expect(f.tx.timedActivitySession.findFirst).toHaveBeenCalledWith({where:{id:'s',userId:'u',nodeId:'n',activityId:'a',nodeProgressId:'p'}});
  await f.run();
  expect(f.tx.timedActivitySession.create).not.toHaveBeenCalled(); expect(f.tx.timedActivitySession.update).not.toHaveBeenCalled(); expect(f.tx.timedActivityEvent.create).not.toHaveBeenCalled(); expect(f.tx.activityAttempt.create).not.toHaveBeenCalled();
 });
 it('rejects missing or out-of-scope session',async()=>{const f=fixture('ACTIVE',true);await expect(f.run()).rejects.toMatchObject({status:404});expect(f.tx.timedActivityEvent.count).not.toHaveBeenCalled();});
 it('rejects changed config',async()=>{await expect(fixture('ACTIVE',false,'other').run()).rejects.toMatchObject({status:409});});
});
