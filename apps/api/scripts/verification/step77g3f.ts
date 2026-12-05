import { resolveActivityConfig } from '../src/campaign/activity-config';
import { verifyPassingEvidence } from '../src/campaign/timed-activity-evidence';
import assert from 'node:assert/strict';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { publishDraftRelease } from '../src/campaign/campaign-release-publish';
const url = process.env.DATABASE_URL!;
const u = new URL(url);
assert(process.env.HL_E2E_ALLOW_TEST === 'YES' && u.protocol === 'postgresql:' && u.hostname === 'localhost' && u.port === '5432' && u.pathname === '/history_learning_test' && u.username === 'history' && u.search === '?schema=public');
const tag = process.env.HL_E2E_RUN_ID!;
assert(/^hl-e2e-g3f-[a-f0-9]{32}$/.test(tag));
const db = new PrismaService({getOrThrow: () => url} as any);
const id = (suffix: string) => `${tag}-${suffix}`;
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
 for(const [i,n] of ['a','b','c'].entries()){
 await tx.campaignNodeIdentity.create({data:{id:id('identity-'+n),campaignId:id('campaign'),stableKey:n}});
 await tx.campaignNode.create({data:{id:id('node-'+n),campaignId:id('campaign'),releaseId:id('release'),identityId:id('identity-'+n),title:'E2E Node '+n,displayOrder:i+1}});
 if(i>0) await tx.nodePrerequisite.create({data:{releaseId:id('release'),nodeId:id('node-'+n),prerequisiteNodeId:id('node-'+['a','b'][i-1])}});
 await tx.rewardPolicy.create({data:{releaseId:id('release'),nodeId:id('node-'+n),scope:'NODE',expAmount:[30,50,20][i]}});
 }
 await tx.historyCard.create({data:{id:id('card'),slug:id('card'),name:'E2E History Card',type:'ARTIFACT'}});
 await tx.rewardPolicy.create({data:{releaseId:id('release'),scope:'CAMPAIGN',expAmount:100,cardId:id('card')}});
 for(const [n,keys] of [['a',['a1','a2','a3']],['b',['b1']],['c',['c1']]] as const){
 for(const [i,k] of keys.entries()){
 const config=k==='b1'?{schemaVersion:1,kind:'timed_interaction',instructions:'E2E exercise',payload:{durationMs:20000,targetCount:1,minActionIntervalMs:200,actions:[{id:'plant',label:'Plant'},{id:'skip',label:'Skip'}]},validation:{acceptedActionIds:['plant'],explanation:'Fixture answer'}}:{schemaVersion:1,kind:'decision',instructions:'E2E exercise',payload:{question:'Choose',options:[{id:'a',label:'Item A'},{id:'b',label:'Item B'}]},validation:{correctOptionId:'a',explanation:'Fixture answer'}};
 assert(resolveActivityConfig({type:'MINIGAME',config}));
 await tx.nodeActivity.create({data:{id:id(k),nodeId:id('node-'+n),stableKey:k,type:'MINIGAME',title:'E2E '+k,displayOrder:i+1,isRequired:k!=='a3',config}});
 }}
 await publishDraftRelease(tx,id('release'));
 },{timeout:30000}); console.log('FIXTURE PUBLISHED',tag);
 }else if(process.argv[2]==='audit'){
 const users=await db.user.findMany({where:{gradeId:id('grade')}});assert.equal(users.length,6);assert(users.every(u=>u.email.startsWith(tag+'-')));
 const enrollments=await db.campaignEnrollment.findMany({where:{campaignId:id('campaign')}});assert.equal(enrollments.length,6);
 const nodes=await db.campaignNode.findMany({where:{releaseId:id('release')}});assert.equal(nodes.length,3);
 const progress=await db.nodeProgress.findMany({where:{nodeId:{in:nodes.map(n=>n.id)}}});assert.equal(progress.length,18);
 const attempts=await db.activityAttempt.findMany({where:{nodeId:{in:nodes.map(n=>n.id)}}});assert.equal(attempts.length,30);
 const evidence=await db.nodeActivityProgress.findMany({where:{nodeId:{in:nodes.map(n=>n.id)}}});assert.equal(evidence.length,24);
 for(const user of users){const enrollment=enrollments.find(e=>e.userId===user.id);assert(enrollment);assert.equal(enrollment.status,'COMPLETED');assert(enrollment.completedAt);assert.equal(enrollment.releaseId,id('release'));
 for(const n of ['a','b','c']){const p=progress.find(p=>p.userId===user.id&&p.nodeId===id('node-'+n));assert(p);assert.equal(p.enrollmentId,enrollment.id);assert.equal(p.status,'COMPLETED');assert(p.completedAt);
 for(const k of n==='a'?['a1','a2']:n==='b'?['b1']:['c1']){const activity=await db.nodeActivity.findUniqueOrThrow({where:{id:id(k)}});const resolved=resolveActivityConfig(activity)!;assert(resolved);const own: typeof attempts=attempts.filter(a=>a.nodeProgressId===p.id&&a.activityId===activity.id);assert.equal(own.length,k==='b1'?2:1);assert.equal(own.filter(a=>!a.passed&&a.score===0).length,k==='b1'?1:0);const pass=own.filter(a=>a.passed&&a.score===100);assert.equal(pass.length,1);assert.equal(pass[0].userId,user.id);assert(await verifyPassingEvidence(db,resolved,pass[0]));assert(evidence.some(e=>e.nodeProgressId===p.id&&e.userId===user.id&&e.activityId===activity.id&&e.status==='COMPLETED'&&e.activityAttemptId===pass[0].id));}}
 const sessions=await db.timedActivitySession.findMany({where:{userId:user.id,activityId:id('b1')}});assert.equal(sessions.length,3);
 for(const status of ['CANCELLED','EXPIRED','COMPLETED']){const rows=sessions.filter(s=>s.status===status);assert.equal(rows.length,1);const session=rows[0];assert(session.finalizedAt);const mappings=await db.timedActivityStartRequest.findMany({where:{sessionId:session.id}});assert.equal(mappings.length,1);assert.equal(mappings[0].requestKey,session.startRequestKey);const events=await db.timedActivityEvent.findMany({where:{sessionId:session.id}});assert.equal(events.length,status==='COMPLETED'?1:0);if(status==='CANCELLED')assert.equal(session.attemptId,null);else {const attempt=attempts.find(a=>a.id===session.attemptId);assert(attempt);assert.equal(attempt.userId,user.id);assert.equal(attempt.passed,status==='COMPLETED');}}
 }
 const grants=await db.rewardGrant.findMany({where:{campaignId:id('campaign')}});assert.equal(grants.length,24);
 for(const user of users){
 assert.equal(user.totalExp,200);
 const ledger=await db.expTransaction.findMany({where:{userId:user.id}});assert.equal(ledger.length,4);
 const cards=await db.userCard.findMany({where:{userId:user.id}});assert.equal(cards.length,1);assert.equal(cards[0].cardId,id('card'));
 for(const [n,amount] of [['a',30],['b',50],['c',20],['campaign',100]] as const){
 const campaign=n==='campaign';const identity=campaign?null:id('identity-'+n);
 const rows=grants.filter(g=>g.userId===user.id&&g.nodeIdentityId===identity&&g.scope===(campaign?'CAMPAIGN':'NODE'));assert.equal(rows.length,1);const grant=rows[0];
 assert.equal(grant.releaseId,id('release'));assert.equal(grant.grantedExp,amount);assert.equal(grant.cardGranted,campaign);assert.equal(grant.cardId,campaign?id('card'):null);
 const policy=await db.rewardPolicy.findUniqueOrThrow({where:{id:grant.policyId}});assert.equal(policy.releaseId,id('release'));assert.equal(policy.nodeId,campaign?null:id('node-'+n));assert.equal(policy.expAmount,amount);
 const entry=ledger.find(e=>e.id===grant.expTransactionId);assert(entry);assert.equal(entry.amount,amount);assert.equal(entry.referenceId,campaign?id('campaign'):identity);assert.equal(entry.type,campaign?'CAMPAIGN_COMPLETION':'NODE_COMPLETION');
 }
 }
 assert.equal(await db.userCard.count({where:{cardId:id('card')}}),6);
 console.log('SCOPED G3F AUDIT PASS: 6 users, 24 grants, 24 ledger entries, 1200 EXP, 6 cards');
 }else throw Error('Expected create or audit');
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.$disconnect());
