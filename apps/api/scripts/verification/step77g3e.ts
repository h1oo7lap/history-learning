import { resolveActivityConfig } from '../src/campaign/activity-config';
import { verifyPassingEvidence } from '../src/campaign/timed-activity-evidence';
import assert from 'node:assert/strict';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { publishDraftRelease } from '../src/campaign/campaign-release-publish';
const url = process.env.DATABASE_URL!;
const u = new URL(url);
assert(process.env.HL_E2E_ALLOW_TEST === 'YES' && u.protocol === 'postgresql:' && u.hostname === 'localhost' && u.port === '5432' && u.pathname === '/history_learning_test' && u.username === 'history' && u.search === '?schema=public');
const tag = process.env.HL_E2E_RUN_ID!;
assert(/^hl-e2e-g3e-[a-f0-9]{32}$/.test(tag));
const db = new PrismaService({getOrThrow: () => url} as any);
const id = (suffix: string) => `${tag}-${suffix}`;
const items=[{id:'a',label:'Item A'},{id:'b',label:'Item B'}];
const groups=[{id:'x',label:'Group X'},{id:'y',label:'Group Y'}];
const choice={question:'Choose',options:items};
const configs: Array<[string,any,any]> = [
 ['timed_interaction',{durationMs:20000,targetCount:1,minActionIntervalMs:200,actions:[{id:'plant',label:'Plant'},{id:'skip',label:'Skip'}]},{acceptedActionIds:['plant']}],
 ['sentinel',choice,{correctOptionId:'a'}],
];

async function main() {
 await db.$connect();
 const identity = await db.$queryRaw<Array<{db:string; usr:string}>>`SELECT current_database()::text AS db, current_user::text AS usr`;
 assert.deepEqual(identity, [{db:'history_learning_test',usr:'history'}]);
 const migrations = await db.$queryRaw<Array<{applied:number;unfinished:number}>>`SELECT count(*) FILTER (WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL)::int AS applied, count(*) FILTER (WHERE finished_at IS NULL AND rolled_back_at IS NULL)::int AS unfinished FROM "_prisma_migrations"`;
 assert.deepEqual(migrations,[{applied:15,unfinished:0}]);
 if(process.argv[2]==='create') {
 await db.$transaction(async tx => {
 await tx.educationLevel.create({data:{id:id('level'),code:id('level'),name:'E2E Level'}});
 await tx.grade.create({data:{id:id('grade'),code:id('grade'),name:'E2E Grade',educationLevelId:id('level')}});
 await tx.campaign.create({data:{id:id('campaign'),slug:id('campaign'),gradeId:id('grade')}});
 await tx.campaignRelease.create({data:{id:id('release'),campaignId:id('campaign'),version:1,title:'E2E Navigation Campaign'}});
 await tx.campaignNodeIdentity.create({data:{id:id('identity'),campaignId:id('campaign'),stableKey:'navigation'}});
 await tx.campaignNode.create({data:{id:id('node'),campaignId:id('campaign'),releaseId:id('release'),identityId:id('identity'),title:'E2E Navigation Node',displayOrder:1}});
 for (const [i, entry] of configs.entries()) {
 const [kind,payload,validation]=entry;
 const config={schemaVersion:1,kind:kind==='sentinel'?'decision':kind,instructions:'E2E exercise',payload,validation:{...validation,explanation:'Fixture answer'}};
 const type=kind==='exploration'?'EXPLORATION':'MINIGAME';
 assert(resolveActivityConfig({type,config}),kind);
 await tx.nodeActivity.create({data:{id:id(kind),nodeId:id('node'),stableKey:kind,type,title:`E2E ${kind}`,displayOrder:i+1,isRequired:true,config}});
 }
 await publishDraftRelease(tx,id('release'));
 },{timeout:30000});
 console.log('FIXTURE PUBLISHED',tag);
 } else if(process.argv[2]==='audit') {
 const release=await db.campaignRelease.findUniqueOrThrow({where:{id:id('release')}}); assert.equal(release.status,'PUBLISHED');
 const users=await db.user.findMany({where:{gradeId:id('grade')},select:{id:true,email:true}});
 assert.equal(users.length,12); assert(users.every(x=>x.email.startsWith(tag+'-')));
 const enrollments=await db.campaignEnrollment.findMany({where:{campaignId:id('campaign')}});
 assert.equal(enrollments.length,12); assert(enrollments.every(e=>e.releaseId===id('release') && e.status==='IN_PROGRESS' && users.some(u=>u.id===e.userId)));
 const progress=await db.nodeProgress.findMany({where:{nodeId:id('node')}});
 assert.equal(progress.length,12); assert(progress.every(p=>p.status==='IN_PROGRESS' && enrollments.some(e=>e.id===p.enrollmentId && e.userId===p.userId)));
 const activity=await db.nodeActivity.findUniqueOrThrow({where:{id:id('timed_interaction')}});
 const resolved=resolveActivityConfig(activity)!; assert(resolved);
 const sessions=await db.timedActivitySession.findMany({where:{activityId:activity.id}});
 const attempts=await db.activityAttempt.findMany({where:{activityId:activity.id}});
 const evidence=await db.nodeActivityProgress.findMany({where:{activityId:activity.id}});
 assert.equal(sessions.length,18); assert.equal(attempts.length,12); assert.equal(evidence.length,6);
 assert.equal(new Set(sessions.map(s=>s.userId)).size,6);
 for(const user of users){
 const own=sessions.filter(x=>x.userId===user.id); if(own.length===0) continue; assert.equal(own.length,3);
 for(const status of ['CANCELLED','EXPIRED','COMPLETED']){
 const rows=own.filter(x=>x.status===status); assert.equal(rows.length,1); const session=rows[0];
 assert(session.finalizedAt); assert.equal(session.configHash,resolved.configHash);
 const mappings=await db.timedActivityStartRequest.findMany({where:{sessionId:session.id}});
 assert.equal(mappings.length,1); assert(mappings.some(m=>m.requestKey===session.startRequestKey));
 const events=await db.timedActivityEvent.findMany({where:{sessionId:session.id}});
 assert.equal(events.length,status==='COMPLETED'?1:0);
 if(status==='COMPLETED') assert.equal(events[0].actionId,'plant');
 if(status==='CANCELLED') assert.equal(session.attemptId,null);
 else {const attempt=attempts.find(x=>x.id===session.attemptId); assert(attempt); assert.equal(attempt.userId,user.id); assert.equal(attempt.passed,status==='COMPLETED'); assert.equal(attempt.score,status==='COMPLETED'?100:0); assert.equal(attempt.requestKey,session.startRequestKey); assert.equal(attempt.configHash,session.configHash);
 if(status==='COMPLETED'){assert(await verifyPassingEvidence(db,resolved,attempt), `Invalid timed passing evidence: ${attempt.id}`); assert(evidence.some(e=>e.userId===user.id&&e.activityAttemptId===attempt.id&&e.status==='COMPLETED'), `Missing completion evidence: ${attempt.id}`);}}
 }
 }
 assert.equal(await db.activityAttempt.count({where:{activityId:id('sentinel')}}),0);
 assert.equal(await db.rewardGrant.count({where:{campaignId:id('campaign')}}),0);
 console.log('SCOPED AUDIT PASS: 18 sessions, 18 mappings, 6 events, 12 attempts, 6 evidence, 0 rewards');
 } else throw Error('Expected create or audit');
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.$disconnect());
