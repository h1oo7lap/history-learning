import { describe, it, expect, vi } from 'vitest';
import { CampaignActivityService } from '../campaign-activity.service';
import { resolveActivityAccess } from '../activity-access';
import { resolveActivityConfig } from '../activity-config';
vi.mock('../activity-access',()=>({resolveActivityAccess:vi.fn()}));
const resolved=resolveActivityConfig({type:'MINIGAME',config:{schemaVersion:1,kind:'decision',instructions:'Choose',payload:{question:'Q',options:[{id:'a',label:'A'},{id:'b',label:'B'}]},validation:{correctOptionId:'a',explanation:'E'}}})!;
const requestKey='123e4567-e89b-42d3-a456-426614174000';
const answer={requestKey,optionId:'a'};
function fixture(){
 const access={progress:{id:'p',status:'IN_PROGRESS'},enrollment:{status:'IN_PROGRESS'},resolved};
 vi.mocked(resolveActivityAccess).mockResolvedValue(access as unknown as Awaited<ReturnType<typeof resolveActivityAccess>>);
 const attempt={id:'attempt',activityId:'a',nodeId:'n',score:100,passed:true,submittedAt:new Date(),configHash:resolved.configHash,submission:answer};
 const tx={activityAttempt:{findUnique:vi.fn().mockResolvedValue(null),create:vi.fn().mockResolvedValue(attempt)},nodeActivityProgress:{findUnique:vi.fn().mockResolvedValue(null),upsert:vi.fn()}};
 const prisma={$transaction:vi.fn(async(cb:(t:typeof tx)=>Promise<unknown>)=>cb(tx))};
 const service=new CampaignActivityService(prisma as unknown as ConstructorParameters<typeof CampaignActivityService>[0]);
 return {access,attempt,tx,submit:(body:unknown=answer)=>service.submit('u','n','a',body)};
}
describe('Generic submission integrity',()=>{
 it('writes passing attempt and completion',async()=>{const f=fixture();expect(await f.submit()).toMatchObject({attemptId:'attempt',passed:true});expect(f.tx.activityAttempt.create).toHaveBeenCalledTimes(1);expect(f.tx.nodeActivityProgress.upsert).toHaveBeenCalledWith(expect.objectContaining({update:expect.objectContaining({status:'COMPLETED',activityAttemptId:'attempt'})}));});
 it('replays same request without writes',async()=>{const f=fixture();f.tx.activityAttempt.findUnique.mockResolvedValue(f.attempt);expect(await f.submit()).toMatchObject({attemptId:'attempt'});expect(f.tx.activityAttempt.create).not.toHaveBeenCalled();expect(f.tx.nodeActivityProgress.upsert).not.toHaveBeenCalled();});
 it('rejects changed payload',async()=>{const f=fixture();f.tx.activityAttempt.findUnique.mockResolvedValue(f.attempt);await expect(f.submit({...answer,optionId:'b'})).rejects.toMatchObject({status:409});expect(f.tx.activityAttempt.create).not.toHaveBeenCalled();});
 it('rejects changed config hash',async()=>{const f=fixture();f.tx.activityAttempt.findUnique.mockResolvedValue({...f.attempt,configHash:'old'});await expect(f.submit()).rejects.toMatchObject({status:409});});
 it('rejects completed progress',async()=>{const f=fixture();f.access.progress.status='COMPLETED';await expect(f.submit()).rejects.toMatchObject({status:409});expect(f.tx.activityAttempt.create).not.toHaveBeenCalled();});
 it('rejects completed activity',async()=>{const f=fixture();f.tx.nodeActivityProgress.findUnique.mockResolvedValue({status:'COMPLETED'});await expect(f.submit()).rejects.toMatchObject({status:409});});
 it('rejects injected score',async()=>{const f=fixture();await expect(f.submit({...answer,score:100})).rejects.toMatchObject({status:400});expect(f.tx.activityAttempt.create).not.toHaveBeenCalled();});
 it('rejects timed generic submission',async()=>{const f=fixture();vi.mocked(resolveActivityAccess).mockResolvedValue({...f.access,resolved:{config:{kind:'timed_interaction'}}} as unknown as Awaited<ReturnType<typeof resolveActivityAccess>>);await expect(f.submit()).rejects.toMatchObject({status:409});expect(f.tx.activityAttempt.findUnique).not.toHaveBeenCalled();});
});
