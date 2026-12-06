import { resolveActivityConfig, isPassingEvidence } from '../src/campaign/activity-config';
import assert from 'node:assert/strict';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { publishDraftRelease } from '../src/campaign/campaign-release-publish';
const url = process.env.DATABASE_URL!;
const u = new URL(url);
assert(process.env.HL_E2E_ALLOW_TEST === 'YES' && u.protocol === 'postgresql:' && u.hostname === 'localhost' && u.port === '5432' && u.pathname === '/history_learning_test' && u.username === 'history' && u.search === '?schema=public');
const tag = process.env.HL_E2E_RUN_ID!;
assert(/^hl-e2e-g3cd-[a-f0-9]{32}$/.test(tag));
const db = new PrismaService({getOrThrow: () => url} as any);
const id = (suffix: string) => `${tag}-${suffix}`;
const items=[{id:'a',label:'Item A'},{id:'b',label:'Item B'}];
const groups=[{id:'x',label:'Group X'},{id:'y',label:'Group Y'}];
const choice={question:'Choose',options:items};
const configs: Array<[string,any,any]> = [
 ['identification',choice,{correctOptionId:'a'}],
 ['classification',{items,groups},{correctAssignments:[{itemId:'a',groupId:'x'},{itemId:'b',groupId:'y'}]}],
 ['matching',{leftItems:items,rightItems:groups},{correctPairs:[{leftId:'a',rightId:'x'},{leftId:'b',rightId:'y'}]}],
 ['ordering',{items:[...items].reverse()},{correctOrder:['a','b']}],
 ['decision',choice,{correctOptionId:'a'}],
 ['exploration',{points:items.map(x=>({...x,description:x.label}))},{completionRule:'ALL_POINTS'}],
 ['placement',{items,slots:groups.map((x,i)=>({...x,x:20+i*60,y:50}))},{correctPlacements:[{itemId:'a',slotId:'x'},{itemId:'b',slotId:'y'}]}],
 ['sequence_action',{states:['start','done','failed'].map(id=>({id,label:id,description:id})),actions:[{id:'good',label:'Good action'},{id:'bad',label:'Bad action'}],transitions:[{fromStateId:'start',actionId:'good',toStateId:'done'},{fromStateId:'start',actionId:'bad',toStateId:'failed'}],initialStateId:'start',maxActions:2},{goalStateIds:['done']}],
 ['grid_navigation',{width:3,height:3,start:{x:0,y:0},goal:{x:2,y:2},obstacles:[{x:1,y:1}],collectibles:[{id:'c',label:'Collect',x:2,y:0}],maxMoves:8},{completionRule:'GOAL_AND_ALL_COLLECTIBLES'}],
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
 assert.equal(users.length,6); assert(users.every(x=>x.email.startsWith('hl-e2e-')));
 const enrollments=await db.campaignEnrollment.findMany({where:{campaignId:id('campaign')}});
 assert.equal(enrollments.length,6); assert(enrollments.every(e=>e.releaseId===id('release') && e.status==='IN_PROGRESS' && users.some(u=>u.id===e.userId)));
 const progress=await db.nodeProgress.findMany({where:{nodeId:id('node')}});
 assert.equal(progress.length,6); assert(progress.every(p=>p.status==='IN_PROGRESS' && enrollments.some(e=>e.id===p.enrollmentId && e.userId===p.userId)));
 for(const [kind] of configs) {
 const activity=await db.nodeActivity.findUniqueOrThrow({where:{id:id(kind)}});
 const resolved=resolveActivityConfig(activity)!; assert(resolved);
 const attempts=await db.activityAttempt.findMany({where:{activityId:activity.id}});
 const evidence=await db.nodeActivityProgress.findMany({where:{activityId:activity.id}});
 if(kind==='sentinel') {assert.equal(attempts.length,0);continue;}
 assert.equal(attempts.length,kind==='exploration'?6:12,kind);
 assert.equal(evidence.length,6,kind);
 for(const user of users){
 const own=attempts.filter(a=>a.userId===user.id);
 const good=own.filter(a=>a.passed); assert.equal(good.length,1,kind);
 assert(isPassingEvidence(resolved,good[0]),kind);
 assert.equal(own.filter(a=>!a.passed && a.score===0).length,kind==='exploration'?0:1,kind);
 assert(evidence.some(e=>e.userId===user.id && e.status==='COMPLETED' && e.activityAttemptId===good[0].id && e.nodeProgressId===good[0].nodeProgressId),kind);
 }
 console.log('ENGINE AUDIT PASS',kind);
 }
 assert.equal(await db.rewardGrant.count({where:{campaignId:id('campaign')}}),0);
 console.log('SCOPED AUDIT PASS: 54 passing attempts, 48 failed attempts, 54 evidence rows, 0 rewards');
 } else throw Error('Expected create or audit');
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.$disconnect());
