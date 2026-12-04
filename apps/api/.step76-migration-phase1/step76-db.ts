import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { resolveActivityConfig } from '../src/campaign/activity-config';
import { TimedActivityService } from '../src/campaign/timed-activity.service';
const url=process.env.STAGE27_DISPOSABLE_DATABASE_URL!;
const u=new URL(url);
assert(process.env.STAGE27_ALLOW_DISPOSABLE_TEST==='YES' && u.protocol==='postgresql:' && u.hostname==='localhost' && u.port==='55427' && u.pathname==='/history_stage27_test' && u.username==='stage27');
const db=new PrismaService({getOrThrow:()=>url} as any);
const svc=new TimedActivityService(db);
const config={schemaVersion:1,kind:'timed_interaction',instructions:'Plant',payload:{durationMs:60000,targetCount:1,minActionIntervalMs:200,actions:[{id:'plant',label:'Plant'},{id:'skip',label:'Skip'}]},validation:{acceptedActionIds:['plant'],explanation:'Done'}};
const hash=resolveActivityConfig({type:'MINIGAME',config})!.configHash;
const id=(s:string)=>'s76_'+s;
const key=(i:number)=>`123e4567-e89b-42d3-a456-${String(i).padStart(12,'0')}`;
async function fixture(s:string){
 const userId=id(s+'_u'),nodeId=id(s+'_n'),activityId=id(s+'_a'),nodeProgressId=id(s+'_p');
 const campaignId=id(s+'_c'),releaseId=id(s+'_r'),identityId=id(s+'_i'),enrollmentId=id(s+'_e');
 await db.$transaction(async t=>{
 await t.user.create({data:{id:userId,email:userId+'@example.invalid',passwordHash:'test-only',fullName:'Step76'}});
 await t.campaign.create({data:{id:campaignId,gradeId:id('grade'),slug:campaignId}});
 await t.campaignRelease.create({data:{id:releaseId,campaignId,version:1,title:'Step76'}});
 await t.campaignNodeIdentity.create({data:{id:identityId,campaignId,stableKey:identityId}});
 await t.campaignNode.create({data:{id:nodeId,campaignId,releaseId,identityId,title:'Step76',displayOrder:1}});
 await t.nodeActivity.create({data:{id:activityId,nodeId,stableKey:activityId,type:'MINIGAME',title:'Timed',displayOrder:1,config}});
 await t.campaignRelease.update({where:{id:releaseId},data:{status:'PUBLISHED',publishedAt:new Date()}});
 await t.campaignEnrollment.create({data:{id:enrollmentId,userId,campaignId,releaseId}});
 await t.nodeProgress.create({data:{id:nodeProgressId,userId,releaseId,enrollmentId,nodeId}});
 }); return {userId,nodeId,activityId,nodeProgressId};
}
async function main(){
 await db.$connect();
 const rows=await db.$queryRaw<Array<{db:string;usr:string;port:number}>>`SELECT current_database() AS db,current_user AS usr,inet_server_port() AS port`;
 assert.deepEqual(rows[0],{db:'history_stage27_test',usr:'stage27',port:5432});
 const phase=process.argv[2];
 const migrations=await db.$queryRaw<Array<{n:number}>>`SELECT count(*)::int AS n FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`;
 if(phase==='before'){
 assert.equal(migrations[0].n,13);
 await db.educationLevel.create({data:{id:id('level'),code:id('level'),name:'Step76'}});
 await db.grade.create({data:{id:id('grade'),educationLevelId:id('level'),code:id('grade'),name:'Step76'}});
 for(const [i,status] of ['ACTIVE','CANCELLED','EXPIRED','COMPLETED'].entries()){
 const f=await fixture('bf'+i);const sessionId=id('session'+i), requestKey=key(i+1),startedAt=new Date(Date.now()-120000),expiresAt=new Date(startedAt.getTime()+60000);
 const attemptId=i>=2?id('attempt'+i):null;
 if(attemptId) await db.activityAttempt.create({data:{...f,id:attemptId,requestKey,configHash:hash,submission:{sessionId,requestKey},score:i===3?100:0,passed:i===3}});
 await db.timedActivitySession.create({data:{...f,id:sessionId,configHash:hash,startRequestKey:requestKey,status:status as any,startedAt,expiresAt,finalizedAt:i?new Date(startedAt.getTime()+(i===2?60000:1000)):null,attemptId}});
 if(i===3) await db.timedActivityEvent.create({data:{id:id('event'),sessionId,requestKey:key(10),actionId:'plant',receivedAt:new Date(startedAt.getTime()+100)}});
 console.log('FIXTURE PASS',status,sessionId);
 }
 }else if(phase==='after'){
 assert.equal(migrations[0].n,14);
 for(const [i,status] of ['ACTIVE','CANCELLED','EXPIRED','COMPLETED'].entries()){
 const s=await db.timedActivitySession.findUniqueOrThrow({where:{id:id('session'+i)}});assert.equal(s.status,status);assert.equal(s.startRequestKey,key(i+1));assert.equal(s.attemptId,i>=2?id('attempt'+i):null);
 const m=await db.timedActivityStartRequest.findUniqueOrThrow({where:{nodeProgressId_activityId_requestKey:{nodeProgressId:s.nodeProgressId,activityId:s.activityId,requestKey:s.startRequestKey}}});assert.equal(m.sessionId,s.id);
 const replay=await svc.start(s.userId,s.nodeId,s.activityId,{requestKey:s.startRequestKey});assert.equal(replay.sessionId,s.id);assert.equal(replay.status,status);console.log('BACKFILL PASS',status);
 }
 assert.equal(await db.activityAttempt.count({where:{id:{startsWith:'s76_attempt'}}}),2);assert.equal(await db.timedActivityEvent.count({where:{id:id('event')}}),1);
 const m=await db.timedActivityStartRequest.findFirstOrThrow({where:{sessionId:id('session0')}});
 await assert.rejects(db.timedActivityStartRequest.create({data:m}), (e:any)=>e.code==='P2002');
 await assert.rejects(db.timedActivityStartRequest.create({data:{...m,requestKey:randomUUID(),sessionId:id('session1')}}),(e:any)=>e.code==='P2003');console.log('CONSTRAINTS PASS');
 const f=await fixture('race');const args=[f.userId,f.nodeId,f.activityId] as const;const a=randomUUID(),b=randomUUID();
 const [s,t]=await Promise.all([svc.start(...args,{requestKey:a}),svc.start(...args,{requestKey:b})]);assert.equal(s.sessionId,t.sessionId);assert.equal(await db.timedActivitySession.count({where:{nodeProgressId:f.nodeProgressId}}),1);assert.equal(await db.timedActivityStartRequest.count({where:{nodeProgressId:f.nodeProgressId}}),2);console.log('CONCURRENT START PASS');
 const event={requestKey:randomUUID(),actionId:'plant'};const ev=await Promise.all([svc.event(...args,s.sessionId,event),svc.event(...args,s.sessionId,event)]);assert(ev.every(x=>x.eventResult==='ACCEPTED'));assert.equal(ev.filter(x=>x.duplicate).length,1);
 const done=await Promise.all([svc.finalize(...args,s.sessionId),svc.finalize(...args,s.sessionId)]);assert(done.every(x=>x.status==='COMPLETED'));assert.equal(done[0].attemptId,done[1].attemptId);assert.equal(await db.activityAttempt.count({where:{nodeProgressId:f.nodeProgressId}}),1);assert.equal(await db.nodeActivityProgress.count({where:{nodeProgressId:f.nodeProgressId,status:'COMPLETED',activityAttemptId:done[0].attemptId}}),1);
 assert.equal((await svc.start(...args,{requestKey:b})).status,'COMPLETED');assert.equal((await svc.event(...args,s.sessionId,event)).duplicate,true);await assert.rejects(svc.event(...args,s.sessionId,{...event,actionId:'skip'}),(e:any)=>e.status===409);await assert.rejects(svc.getSession(id('bf0_u'),f.nodeId,f.activityId,s.sessionId),(e:any)=>e.status===404);console.log('EVENT FINALIZE OWNERSHIP PASS');
 }else throw Error('Invalid phase');
 console.log('STEP76 '+phase+' PASS');
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.$disconnect());
